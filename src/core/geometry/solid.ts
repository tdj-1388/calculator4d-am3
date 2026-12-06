import { marchTets, type Box3, type Mesh, type Scalar3 } from './mesh3d';

export interface SolidComponent {
  /** Index of the constraint g_i ≤ 0 whose boundary {g_i = 0} this piece belongs to. */
  constraint: number;
  mesh: Mesh;
}

export interface SolidMesh {
  /** The whole boundary ∂E (outward oriented), for volume/closedness checks. */
  whole: Mesh;
  /** One piece per active constraint, with outward normals ∇g_i/‖∇g_i‖. */
  components: SolidComponent[];
}

/**
 * Boundary of E = {g_i ≤ 0 for all i} by marching F = max_i g_i, each triangle labelled by the
 * active constraint at its centroid (docs/05). Near edges/corners (where two constraints meet) the
 * piece boundaries are chamfered by O(h): areas converge linearly in the grid step.
 */
export function solidMesh(
  gs: readonly Scalar3[],
  box: Box3,
  n: [number, number, number],
): SolidMesh {
  const argmax = (x: number, y: number, z: number): number => {
    let best = 0;
    let bv = -Infinity;
    for (let i = 0; i < gs.length; i++) {
      const v = (gs[i] as Scalar3)(x, y, z);
      if (v > bv || Number.isNaN(v)) {
        bv = v;
        best = i;
      }
    }
    return best;
  };
  const F: Scalar3 = (x, y, z) => {
    let m = -Infinity;
    for (const g of gs) {
      const v = g(x, y, z);
      if (Number.isNaN(v)) return NaN;
      if (v > m) m = v;
    }
    return m;
  };
  const h = [
    (box.hi[0] - box.lo[0]) / n[0],
    (box.hi[1] - box.lo[1]) / n[1],
    (box.hi[2] - box.lo[2]) / n[2],
  ].map((s) => s * 1e-3) as [number, number, number];
  const grad = (g: Scalar3, x: number, y: number, z: number, out: number[]) => {
    out[0] = (g(x + h[0], y, z) - g(x - h[0], y, z)) / (2 * h[0]);
    out[1] = (g(x, y + h[1], z) - g(x, y - h[1], z)) / (2 * h[1]);
    out[2] = (g(x, y, z + h[2]) - g(x, y, z - h[2])) / (2 * h[2]);
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l;
    out[1] /= l;
    out[2] /= l;
  };
  const whole = marchTets(F, box, n, {
    label: argmax,
    normal: (x, y, z, out) => grad(gs[argmax(x, y, z)] as Scalar3, x, y, z, out),
  });

  const components: SolidComponent[] = [];
  for (let c = 0; c < gs.length; c++) {
    const idx: number[] = [];
    for (let t = 0; t < whole.indices.length; t += 3) {
      if (whole.labels[t / 3] === c)
        idx.push(whole.indices[t]!, whole.indices[t + 1]!, whole.indices[t + 2]!);
    }
    if (idx.length === 0) continue;
    // Smooth normals of the piece: gradient of its own constraint (not of the max).
    const g = gs[c] as Scalar3;
    const normals = new Float32Array(whole.positions.length);
    const o = [0, 0, 0];
    for (let v = 0; v < normals.length; v += 3) {
      grad(g, whole.positions[v]!, whole.positions[v + 1]!, whole.positions[v + 2]!, o);
      normals[v] = o[0]!;
      normals[v + 1] = o[1]!;
      normals[v + 2] = o[2]!;
    }
    components.push({
      constraint: c,
      mesh: { positions: whole.positions, normals, indices: Uint32Array.from(idx) },
    });
  }
  return { whole, components };
}
