/**
 * 3D mesh generation (pure, runs in Node).
 *
 * - `marchTets`: isosurface {f = 0} by marching tetrahedra (6 tets per cube sharing the 0–6 diagonal;
 *   the split is face-consistent between neighbours, so the mesh is watertight and edge-welded).
 *   Triangles are oriented so that the normal points towards f > 0 (outward for {f ≤ 0}).
 * - `parametricSurface`: grid mesh of γ(u,v) with normals ∂uγ × ∂vγ (never flipped).
 * - `sampleCurve3`: polylines of γ(t), split at non-finite values.
 */

export type Scalar3 = (x: number, y: number, z: number) => number;
export interface Box3 {
  lo: [number, number, number];
  hi: [number, number, number];
}

export interface Mesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

export interface LabelledMesh extends Mesh {
  /** One label per triangle (e.g. which constraint is active). */
  labels: Uint8Array;
}

const CUBE: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
];
const TETS: readonly (readonly [number, number, number, number])[] = [
  [0, 1, 2, 6],
  [0, 2, 3, 6],
  [0, 3, 7, 6],
  [0, 7, 4, 6],
  [0, 4, 5, 6],
  [0, 5, 1, 6],
];

/**
 * Isosurface of f = 0 over `box` on an (nx × ny × nz)-cell grid. `label(x,y,z)` (optional) is
 * evaluated at triangle centroids and stored per triangle. `normal(x,y,z)` (optional) gives vertex
 * normals (default: area-weighted face normals).
 */
export function marchTets(
  f: Scalar3,
  box: Box3,
  n: [number, number, number],
  opts: { label?: Scalar3; normal?: (x: number, y: number, z: number, out: number[]) => void } = {},
): LabelledMesh {
  const [nx, ny, nz] = n;
  const px = nx + 1;
  const py = ny + 1;
  const pz = nz + 1;
  const total = px * py * pz;
  const hx = (box.hi[0] - box.lo[0]) / nx;
  const hy = (box.hi[1] - box.lo[1]) / ny;
  const hz = (box.hi[2] - box.lo[2]) / nz;
  const val = new Float64Array(total);
  const gid = (i: number, j: number, k: number) => (k * py + j) * px + i;
  for (let k = 0; k < pz; k++) {
    for (let j = 0; j < py; j++) {
      for (let i = 0; i < px; i++) {
        val[gid(i, j, k)] = f(box.lo[0] + i * hx, box.lo[1] + j * hy, box.lo[2] + k * hz);
      }
    }
  }

  const pos: number[] = [];
  const idx: number[] = [];
  const lab: number[] = [];
  const welded = new Map<number, number>();
  const cornerId = new Int32Array(8);

  const gx = (g: number) => box.lo[0] + (g % px) * hx;
  const gy = (g: number) => box.lo[1] + (Math.floor(g / px) % py) * hy;
  const gz = (g: number) => box.lo[2] + Math.floor(g / (px * py)) * hz;

  /** Vertex on the edge between grid points a (inside) and b (outside). */
  const edgeVertex = (a: number, b: number): number => {
    const lo = a < b ? a : b;
    const hi = a < b ? b : a;
    const key = lo * total + hi;
    const hit = welded.get(key);
    if (hit !== undefined) return hit;
    const fa = val[a] as number;
    const fb = val[b] as number;
    const t = fa / (fa - fb);
    const id = pos.length / 3;
    pos.push(gx(a) + (gx(b) - gx(a)) * t, gy(a) + (gy(b) - gy(a)) * t, gz(a) + (gz(b) - gz(a)) * t);
    welded.set(key, id);
    return id;
  };

  type Edge = readonly [number, number]; // (inside grid point, outside grid point)

  /**
   * Emits the triangle through three tet edges. Orientation is decided from the edge midpoints
   * (never degenerate), not from the interpolated vertices, which may coincide with grid nodes.
   */
  const emit = (ea: Edge, eb: Edge, ec: Edge, inC: number[], outC: number[]) => {
    const a = edgeVertex(ea[0], ea[1]);
    const b = edgeVertex(eb[0], eb[1]);
    const c = edgeVertex(ec[0], ec[1]);
    if (a === b || b === c || a === c) return;
    const mid = (e: Edge, axis: (g: number) => number) => (axis(e[0]) + axis(e[1])) / 2;
    const ux = mid(eb, gx) - mid(ea, gx),
      uy = mid(eb, gy) - mid(ea, gy),
      uz = mid(eb, gz) - mid(ea, gz);
    const vx = mid(ec, gx) - mid(ea, gx),
      vy = mid(ec, gy) - mid(ea, gy),
      vz = mid(ec, gz) - mid(ea, gz);
    const nxv = uy * vz - uz * vy;
    const nyv = uz * vx - ux * vz;
    const nzv = ux * vy - uy * vx;
    let dx = 0,
      dy = 0,
      dz = 0;
    for (const o of outC) {
      dx += gx(o) / outC.length;
      dy += gy(o) / outC.length;
      dz += gz(o) / outC.length;
    }
    for (const i of inC) {
      dx -= gx(i) / inC.length;
      dy -= gy(i) / inC.length;
      dz -= gz(i) / inC.length;
    }
    if (nxv * dx + nyv * dy + nzv * dz >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
    if (opts.label) {
      const cx = (pos[3 * a]! + pos[3 * b]! + pos[3 * c]!) / 3;
      const cy = (pos[3 * a + 1]! + pos[3 * b + 1]! + pos[3 * c + 1]!) / 3;
      const cz = (pos[3 * a + 2]! + pos[3 * b + 2]! + pos[3 * c + 2]!) / 3;
      lab.push(opts.label(cx, cy, cz));
    }
  };

  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        let neg = 0;
        for (let c = 0; c < 8; c++) {
          const o = CUBE[c] as readonly [number, number, number];
          const g = gid(i + o[0], j + o[1], k + o[2]);
          cornerId[c] = g;
          if ((val[g] as number) < 0) neg++;
          else if (Number.isNaN(val[g] as number)) neg = -100;
        }
        if (neg <= 0 || neg === 8) continue;
        for (const tet of TETS) {
          const ins: number[] = [];
          const outs: number[] = [];
          for (const c of tet) {
            const g = cornerId[c] as number;
            if ((val[g] as number) < 0) ins.push(g);
            else outs.push(g);
          }
          if (ins.length === 0 || outs.length === 0) continue;
          if (ins.length === 1) {
            const a = ins[0] as number;
            emit([a, outs[0] as number], [a, outs[1] as number], [a, outs[2] as number], ins, outs);
          } else if (ins.length === 3) {
            const o = outs[0] as number;
            emit([ins[0] as number, o], [ins[1] as number, o], [ins[2] as number, o], ins, outs);
          } else {
            const [i1, i2] = ins as [number, number];
            const [o1, o2] = outs as [number, number];
            emit([i1, o1], [i1, o2], [i2, o2], ins, outs);
            emit([i1, o1], [i2, o2], [i2, o1], ins, outs);
          }
        }
      }
    }
  }

  const positions = Float32Array.from(pos);
  const indices = Uint32Array.from(idx);
  const normals = new Float32Array(positions.length);
  if (opts.normal) {
    const out = [0, 0, 0];
    for (let v = 0; v < positions.length; v += 3) {
      opts.normal(positions[v]!, positions[v + 1]!, positions[v + 2]!, out);
      normals[v] = out[0]!;
      normals[v + 1] = out[1]!;
      normals[v + 2] = out[2]!;
    }
  } else {
    faceNormals(positions, indices, normals);
  }
  return { positions, normals, indices, labels: Uint8Array.from(lab) };
}

/** Area-weighted vertex normals from faces. */
export function faceNormals(
  positions: Float32Array,
  indices: Uint32Array,
  out: Float32Array,
): void {
  out.fill(0);
  for (let t = 0; t < indices.length; t += 3) {
    const a = 3 * (indices[t] as number);
    const b = 3 * (indices[t + 1] as number);
    const c = 3 * (indices[t + 2] as number);
    const ux = positions[b]! - positions[a]!,
      uy = positions[b + 1]! - positions[a + 1]!,
      uz = positions[b + 2]! - positions[a + 2]!;
    const vx = positions[c]! - positions[a]!,
      vy = positions[c + 1]! - positions[a + 1]!,
      vz = positions[c + 2]! - positions[a + 2]!;
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      out[v] = out[v]! + nx;
      out[v + 1] = out[v + 1]! + ny;
      out[v + 2] = out[v + 2]! + nz;
    }
  }
  for (let v = 0; v < out.length; v += 3) {
    const l = Math.hypot(out[v]!, out[v + 1]!, out[v + 2]!) || 1;
    out[v] = out[v]! / l;
    out[v + 1] = out[v + 1]! / l;
    out[v + 2] = out[v + 2]! / l;
  }
}

export type Surface3 = (u: number, v: number, out: number[]) => void;

/**
 * Grid mesh of γ(u,v) over [u0,u1]×[v0,v1] (nu × nv cells). Cells with a non-finite corner are
 * dropped. Normal = ∂uγ × ∂vγ (finite differences), never flipped.
 */
export function parametricSurface(
  g: Surface3,
  u: [number, number],
  v: [number, number],
  nu: number,
  nv: number,
): Mesh {
  const du = (u[1] - u[0]) / nu;
  const dv = (v[1] - v[0]) / nv;
  const W = nu + 1;
  const total = W * (nv + 1);
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const ok = new Uint8Array(total);
  const p = [0, 0, 0];
  const a = [0, 0, 0];
  const b = [0, 0, 0];
  const c = [0, 0, 0];
  const d = [0, 0, 0];
  const hu = du * 1e-3;
  const hv = dv * 1e-3;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const uu = u[0] + i * du;
      const vv = v[0] + j * dv;
      g(uu, vv, p);
      const k = j * W + i;
      if (!p.every(Number.isFinite)) continue;
      ok[k] = 1;
      positions.set(p, 3 * k);
      const ul = Math.max(u[0], uu - hu);
      const ur = Math.min(u[1], uu + hu);
      const vl = Math.max(v[0], vv - hv);
      const vr = Math.min(v[1], vv + hv);
      g(ul, vv, a);
      g(ur, vv, b);
      g(uu, vl, c);
      g(uu, vr, d);
      const tux = (b[0]! - a[0]!) / (ur - ul);
      const tuy = (b[1]! - a[1]!) / (ur - ul);
      const tuz = (b[2]! - a[2]!) / (ur - ul);
      const tvx = (d[0]! - c[0]!) / (vr - vl);
      const tvy = (d[1]! - c[1]!) / (vr - vl);
      const tvz = (d[2]! - c[2]!) / (vr - vl);
      let nx = tuy * tvz - tuz * tvy;
      let ny = tuz * tvx - tux * tvz;
      let nz = tux * tvy - tuy * tvx;
      const l = Math.hypot(nx, ny, nz);
      if (l > 0 && Number.isFinite(l)) {
        nx /= l;
        ny /= l;
        nz /= l;
      } else {
        nx = ny = nz = 0;
      }
      normals[3 * k] = nx;
      normals[3 * k + 1] = ny;
      normals[3 * k + 2] = nz;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const k00 = j * W + i;
      const k10 = k00 + 1;
      const k01 = k00 + W;
      const k11 = k01 + 1;
      if (!(ok[k00] && ok[k10] && ok[k01] && ok[k11])) continue;
      idx.push(k00, k10, k11, k00, k11, k01); // counter-clockwise in (u,v): normal along ∂u×∂v
    }
  }
  return { positions, normals, indices: Uint32Array.from(idx) };
}

/** Polylines (flat xyz) of γ(t), uniform in t, split where γ is not finite. */
export function sampleCurve3(
  g: (t: number, out: number[]) => void,
  t0: number,
  t1: number,
  n: number,
): Float64Array[] {
  const out: Float64Array[] = [];
  let cur: number[] = [];
  const p = [0, 0, 0];
  const flush = () => {
    if (cur.length >= 6) out.push(Float64Array.from(cur));
    cur = [];
  };
  for (let i = 0; i <= n; i++) {
    g(t0 + ((t1 - t0) * i) / n, p);
    if (p.every(Number.isFinite)) cur.push(p[0]!, p[1]!, p[2]!);
    else flush();
  }
  flush();
  return out;
}

// ---- mesh measurements (used by tests and later by the area/volume tools) -------------------------

export function meshArea(m: Mesh, labels?: { labels: Uint8Array; which: number }): number {
  let s = 0;
  const { positions: P, indices: I } = m;
  for (let t = 0; t < I.length; t += 3) {
    if (labels && labels.labels[t / 3] !== labels.which) continue;
    const a = 3 * (I[t] as number);
    const b = 3 * (I[t + 1] as number);
    const c = 3 * (I[t + 2] as number);
    const ux = P[b]! - P[a]!,
      uy = P[b + 1]! - P[a + 1]!,
      uz = P[b + 2]! - P[a + 2]!;
    const vx = P[c]! - P[a]!,
      vy = P[c + 1]! - P[a + 1]!,
      vz = P[c + 2]! - P[a + 2]!;
    s += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  }
  return s;
}

/** Signed volume by the divergence theorem (F = x/3): positive for outward-oriented closed meshes. */
export function meshVolume(m: Mesh): number {
  let s = 0;
  const { positions: P, indices: I } = m;
  for (let t = 0; t < I.length; t += 3) {
    const a = 3 * (I[t] as number);
    const b = 3 * (I[t + 1] as number);
    const c = 3 * (I[t + 2] as number);
    s +=
      (P[a]! * (P[b + 1]! * P[c + 2]! - P[b + 2]! * P[c + 1]!) -
        P[a + 1]! * (P[b]! * P[c + 2]! - P[b + 2]! * P[c]!) +
        P[a + 2]! * (P[b]! * P[c + 1]! - P[b + 1]! * P[c]!)) /
      6;
  }
  return s;
}

/** Edge statistics: every edge of a closed oriented manifold is used once in each direction. */
export function meshTopology(m: Mesh): {
  vertices: number;
  edges: number;
  faces: number;
  closed: boolean;
} {
  const dir = new Map<string, number>();
  const used = new Set<number>();
  for (let t = 0; t < m.indices.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = m.indices[t + e] as number;
      const b = m.indices[t + ((e + 1) % 3)] as number;
      used.add(a);
      used.add(b);
      const k = `${a},${b}`;
      dir.set(k, (dir.get(k) ?? 0) + 1);
    }
  }
  let closed = true;
  const undirected = new Set<string>();
  for (const [k, c] of dir) {
    const [a, b] = k.split(',');
    undirected.add(Number(a) < Number(b) ? k : `${b},${a}`);
    if (c !== 1 || dir.get(`${b},${a}`) !== 1) closed = false;
  }
  return { vertices: used.size, edges: undirected.size, faces: m.indices.length / 3, closed };
}

export function polylineLength(p: Float64Array): number {
  let s = 0;
  for (let i = 3; i < p.length; i += 3) {
    s += Math.hypot(p[i]! - p[i - 3]!, p[i + 1]! - p[i - 2]!, p[i + 2]! - p[i - 1]!);
  }
  return s;
}

/**
 * Tight box around the zero set / negative region of F inside `box`, found on a coarse grid and
 * padded by one coarse cell (so the isosurface stays strictly inside, away from grid-aligned faces).
 * Returns `null` if F is nowhere ≤ 0 or never changes sign on the coarse grid.
 */
export function fitBox(f: Scalar3, box: Box3, coarse = 40): Box3 | null {
  const n = coarse;
  const h = [0, 1, 2].map((a) => (box.hi[a]! - box.lo[a]!) / n);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const vals = new Float64Array((n + 1) ** 3);
  const at = (i: number, j: number, k: number) => (k * (n + 1) + j) * (n + 1) + i;
  for (let k = 0; k <= n; k++)
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++)
        vals[at(i, j, k)] = f(box.lo[0] + i * h[0]!, box.lo[1] + j * h[1]!, box.lo[2] + k * h[2]!);
  for (let k = 0; k < n; k++)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let neg = 0;
        for (let c = 0; c < 8; c++) {
          const v = vals[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))] as number;
          if (v < 0) neg++;
        }
        if (neg === 0 || neg === 8) continue;
        const c3 = [i, j, k];
        for (let a = 0; a < 3; a++) {
          lo[a] = Math.min(lo[a]!, box.lo[a]! + c3[a]! * h[a]!);
          hi[a] = Math.max(hi[a]!, box.lo[a]! + (c3[a]! + 1) * h[a]!);
        }
      }
  if (!Number.isFinite(lo[0]!)) return null;
  // pad by a fraction of a coarse cell, irrational so that no grid plane lands on a face of the solid
  const pad = [0, 1, 2].map((a) => h[a]! * 1.0731);
  return {
    lo: [0, 1, 2].map((a) => Math.max(box.lo[a]!, lo[a]! - pad[a]!)) as [number, number, number],
    hi: [0, 1, 2].map((a) => Math.min(box.hi[a]!, hi[a]! + pad[a]!)) as [number, number, number],
  };
}
