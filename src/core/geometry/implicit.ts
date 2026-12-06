import type { Bounds, Polyline, Scalar2 } from './types';

export interface ImplicitOptions {
  /** Cells per side at the coarsest level. */
  baseCells?: number;
  /** Quadtree subdivision levels below the coarse grid. */
  maxDepth?: number;
  /** Cap on function evaluations. */
  maxEvals?: number;
}

export interface ImplicitResult {
  polylines: Polyline[];
  evals: number;
}

/** Irrational lattice offset: keeps singular points and symmetric curves off exact vertices. */
const OFFSET = 0.3819660112501051;

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  ka: number;
  kb: number;
}

/**
 * Adaptive marching squares for f(x,y)=0 on `b`. A coarse grid is refined (quadtree, shared vertex
 * cache) only in cells where the sign changes or where a zero may hide (|f| below the local variation).
 * Ambiguous saddle cells are resolved with the value at the cell centre. Segments are chained into
 * polylines through shared edge keys.
 */
export function marchImplicit(f: Scalar2, b: Bounds, opts: ImplicitOptions = {}): ImplicitResult {
  const base = opts.baseCells ?? 64;
  const depth = opts.maxDepth ?? 3;
  const maxEvals = opts.maxEvals ?? 400000;
  const M = base << depth; // finest cells per side
  const W = M + 2; // vertices per side (one extra on each side of the lattice)
  const dx = (b.xmax - b.xmin) / M;
  const dy = (b.ymax - b.ymin) / M;
  const X = (i: number) => b.xmin + (i - 1 + OFFSET) * dx;
  const Y = (j: number) => b.ymin + (j - 1 + OFFSET) * dy;

  const cache = new Float64Array(W * W);
  const have = new Uint8Array(W * W);
  let evals = 0;
  const val = (i: number, j: number): number => {
    const k = j * W + i;
    if (have[k]) return cache[k] as number;
    evals++;
    const v = f(X(i), Y(j));
    cache[k] = v;
    have[k] = 1;
    return v;
  };

  const segs: Seg[] = [];
  const hkey = (i: number, j: number) => j * W + i; // edge (i,j)-(i+1,j)
  const vkey = (i: number, j: number) => W * W + j * W + i; // edge (i,j)-(i,j+1)

  const emit = (i: number, j: number, s: number) => {
    // cell with lower-left vertex (i,j) and size s (in finest cells)
    const f00 = val(i, j);
    const f10 = val(i + s, j);
    const f01 = val(i, j + s);
    const f11 = val(i + s, j + s);
    if (s !== 1) return;
    const neg = (v: number) => v < 0;
    const c = (neg(f00) ? 1 : 0) | (neg(f10) ? 2 : 0) | (neg(f11) ? 4 : 0) | (neg(f01) ? 8 : 0);
    if (c === 0 || c === 15) return;
    const lerp = (a: number, bb: number, fa: number, fb: number) => a + ((bb - a) * fa) / (fa - fb);
    // crossing points on the four edges (computed lazily)
    const pb = () => ({ x: lerp(X(i), X(i + 1), f00, f10), y: Y(j), k: hkey(i, j) });
    const pt = () => ({ x: lerp(X(i), X(i + 1), f01, f11), y: Y(j + 1), k: hkey(i, j + 1) });
    const pl = () => ({ x: X(i), y: lerp(Y(j), Y(j + 1), f00, f01), k: vkey(i, j) });
    const pr = () => ({ x: X(i + 1), y: lerp(Y(j), Y(j + 1), f10, f11), k: vkey(i + 1, j) });
    const add = (p: { x: number; y: number; k: number }, q: { x: number; y: number; k: number }) =>
      segs.push({ ax: p.x, ay: p.y, bx: q.x, by: q.y, ka: p.k, kb: q.k });
    switch (c) {
      case 1:
      case 14:
        add(pb(), pl());
        break;
      case 2:
      case 13:
        add(pb(), pr());
        break;
      case 4:
      case 11:
        add(pr(), pt());
        break;
      case 8:
      case 7:
        add(pl(), pt());
        break;
      case 3:
      case 12:
        add(pl(), pr());
        break;
      case 6:
      case 9:
        add(pb(), pt());
        break;
      case 5:
      case 10: {
        // saddle: decide with the centre value
        const fc = f(0.5 * (X(i) + X(i + 1)), 0.5 * (Y(j) + Y(j + 1)));
        evals++;
        const centreNeg = neg(fc);
        // c=5: corners 00 and 11 negative; c=10: corners 10 and 01 negative
        const sameAsDiag = c === 5 ? centreNeg : !centreNeg;
        if (sameAsDiag) {
          add(pb(), pr()); // cut off corner 10
          add(pl(), pt()); // cut off corner 01
        } else {
          add(pb(), pl()); // cut off corner 00
          add(pr(), pt()); // cut off corner 11
        }
        break;
      }
    }
  };

  const visit = (i: number, j: number, s: number) => {
    if (evals > maxEvals) return;
    const f00 = val(i, j);
    const f10 = val(i + s, j);
    const f01 = val(i, j + s);
    const f11 = val(i + s, j + s);
    if (Number.isNaN(f00 + f10 + f01 + f11)) return;
    const mn = Math.min(f00, f10, f01, f11);
    const mx = Math.max(f00, f10, f01, f11);
    const signs = mn < 0 && mx >= 0;
    const variation = Math.max(
      Math.abs(f10 - f00),
      Math.abs(f11 - f01),
      Math.abs(f01 - f00),
      Math.abs(f11 - f10),
    );
    const minAbs = mn >= 0 ? mn : mx < 0 ? -mx : 0;
    const mayHideZero = minAbs <= variation;
    if (s === 1) {
      if (signs) emit(i, j, 1);
      return;
    }
    if (!signs && !mayHideZero) return;
    const h = s >> 1;
    visit(i, j, h);
    visit(i + h, j, h);
    visit(i, j + h, h);
    visit(i + h, j + h, h);
  };

  for (let j = 1; j <= M; j += M / base) {
    for (let i = 1; i <= M; i += M / base) visit(i, j, M / base);
  }

  return { polylines: chain(segs), evals };
}

/** Chains segments sharing edge keys into polylines (closed loops repeat the first point). */
function chain(segs: Seg[]): Polyline[] {
  const byKey = new Map<number, number[]>();
  segs.forEach((s, idx) => {
    for (const k of [s.ka, s.kb]) {
      const l = byKey.get(k);
      if (l) l.push(idx);
      else byKey.set(k, [idx]);
    }
  });
  const used = new Uint8Array(segs.length);
  const out: Polyline[] = [];

  const extend = (pts: number[], key: number, forward: boolean) => {
    let k = key;
    for (;;) {
      const cand = (byKey.get(k) ?? []).find((idx) => !used[idx]);
      if (cand === undefined) return;
      used[cand] = 1;
      const s = segs[cand] as Seg;
      const [nx, ny, nk] = s.ka === k ? [s.bx, s.by, s.kb] : [s.ax, s.ay, s.ka];
      if (forward) pts.push(nx, ny);
      else pts.unshift(nx, ny);
      k = nk;
    }
  };

  for (let idx = 0; idx < segs.length; idx++) {
    if (used[idx]) continue;
    used[idx] = 1;
    const s = segs[idx] as Seg;
    const pts = [s.ax, s.ay, s.bx, s.by];
    extend(pts, s.kb, true);
    extend(pts, s.ka, false);
    out.push(Float64Array.from(pts));
  }
  return out;
}
