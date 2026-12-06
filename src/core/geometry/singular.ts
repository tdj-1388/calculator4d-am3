import type { Bounds, Scalar2 } from './types';

export interface CriticalFns {
  f: Scalar2;
  fx: Scalar2;
  fy: Scalar2;
  fxx: Scalar2;
  fxy: Scalar2;
  fyy: Scalar2;
}

export interface CriticalPoint {
  x: number;
  y: number;
  /** f(x,y) at the point. */
  value: number;
}

export interface CriticalOptions {
  /** If given, keep only critical points on the level set f=level (singular points of f=level). */
  level?: number;
  /** Seed grid cells per side. */
  seedCells?: number;
  maxIter?: number;
}

const OFFSET = 0.2360679774997897;

/**
 * Critical points of f in `b` (∇f=0), optionally restricted to the level set f=level, i.e. the
 * singular points of the curve f=level.
 *
 * Seeds: grid cells where each residual component (f−level if given, f_x, f_y) may vanish
 * (linear-extrapolation test: min|v| ≤ variation of v over the cell). This needs no gradient scale and
 * also catches isolated zeros such as x²+y²=0 and cusps where f_x never changes sign (y²=x³).
 * Refinement: damped Gauss–Newton (Levenberg–Marquardt) on the residual (f−level, f_x, f_y) — it
 * still converges, slowly, when the Hessian is degenerate (cusps).
 */
export function findCriticalPoints(
  c: CriticalFns,
  b: Bounds,
  opts: CriticalOptions = {},
): CriticalPoint[] {
  const n = opts.seedCells ?? 48;
  const maxIter = opts.maxIter ?? 80;
  const hasLevel = opts.level !== undefined;
  const level = opts.level ?? 0;
  const dx = (b.xmax - b.xmin) / n;
  const dy = (b.ymax - b.ymin) / n;
  const gx = (i: number) => b.xmin + (i + OFFSET) * dx;
  const gy = (j: number) => b.ymin + (j + OFFSET) * dy;
  const W = n + 1;

  const F = new Float64Array(W * W);
  const FX = new Float64Array(W * W);
  const FY = new Float64Array(W * W);
  let scaleG = 0;
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      const x = gx(i);
      const y = gy(j);
      F[k] = c.f(x, y) - level;
      FX[k] = c.fx(x, y);
      FY[k] = c.fy(x, y);
      if (Number.isFinite(FX[k] as number)) scaleG = Math.max(scaleG, Math.abs(FX[k] as number));
      if (Number.isFinite(FY[k] as number)) scaleG = Math.max(scaleG, Math.abs(FY[k] as number));
    }
  }
  scaleG = Math.max(scaleG, 1e-300);

  const mayVanish = (a: Float64Array, k0: number): boolean => {
    const v = [a[k0], a[k0 + 1], a[k0 + W], a[k0 + W + 1]] as number[];
    const mn = Math.min(...v);
    const mx = Math.max(...v);
    if (Number.isNaN(mn + mx)) return false;
    const minAbs = mn >= 0 ? mn : mx <= 0 ? -mx : 0;
    return minAbs <= mx - mn;
  };

  const found: CriticalPoint[] = [];
  const span = Math.max(b.xmax - b.xmin, b.ymax - b.ymin);
  const dedupe = 1e-4 * span;
  const pad = 0.5 * Math.max(dx, dy);

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k0 = j * W + i;
      if (!mayVanish(FX, k0) || !mayVanish(FY, k0)) continue;
      if (hasLevel && !mayVanish(F, k0)) continue;
      // scales are local to the seed cell: a window-wide scale would accept spurious points in big windows
      const cell = [k0, k0 + 1, k0 + W, k0 + W + 1];
      const localF = Math.max(...cell.map((k) => Math.abs(F[k] as number))) + Math.abs(level);
      const localG = Math.max(
        ...cell.map((k) => Math.max(Math.abs(FX[k] as number), Math.abs(FY[k] as number))),
      );
      let x = gx(i) + 0.5 * dx;
      let y = gy(j) + 0.5 * dy;
      let lambda = 1e-3;
      let r2 = Infinity;
      for (let it = 0; it < maxIter; it++) {
        const fv = c.f(x, y) - level;
        const gxv = c.fx(x, y);
        const gyv = c.fy(x, y);
        const a = c.fxx(x, y);
        const bb = c.fxy(x, y);
        const d = c.fyy(x, y);
        if (![fv, gxv, gyv, a, bb, d].every(Number.isFinite)) break;
        // residual r = (fv?, gxv, gyv); Jacobian rows: [fx,fy], [fxx,fxy], [fxy,fyy]
        const w = hasLevel ? 1 : 0;
        const cur = w * fv * fv + gxv * gxv + gyv * gyv;
        // normal equations JᵀJ δ = −Jᵀ r
        const jtj00 = w * gxv * gxv + a * a + bb * bb;
        const jtj01 = w * gxv * gyv + a * bb + bb * d;
        const jtj11 = w * gyv * gyv + bb * bb + d * d;
        const g0 = w * gxv * fv + a * gxv + bb * gyv;
        const g1 = w * gyv * fv + bb * gxv + d * gyv;
        let improved = false;
        for (let tries = 0; tries < 12; tries++) {
          const m00 = jtj00 + lambda * (jtj00 + 1e-30);
          const m11 = jtj11 + lambda * (jtj11 + 1e-30);
          const det = m00 * m11 - jtj01 * jtj01;
          if (!(Math.abs(det) > 0)) {
            lambda *= 10;
            continue;
          }
          const sx = -(g0 * m11 - g1 * jtj01) / det;
          const sy = -(m00 * g1 - jtj01 * g0) / det;
          const nx = x + sx;
          const ny = y + sy;
          const nf = c.f(nx, ny) - level;
          const nr = w * nf * nf + c.fx(nx, ny) ** 2 + c.fy(nx, ny) ** 2;
          if (nr < cur) {
            x = nx;
            y = ny;
            lambda = Math.max(lambda / 10, 1e-12);
            r2 = nr;
            improved = true;
            break;
          }
          lambda *= 10;
        }
        if (!improved || r2 < 1e-30 * scaleG * scaleG) break;
      }
      // acceptance with scale-relative tolerances
      const fin = c.f(x, y) - level;
      const gnorm = Math.hypot(c.fx(x, y), c.fy(x, y));
      const inside =
        x >= b.xmin - pad && x <= b.xmax + pad && y >= b.ymin - pad && y <= b.ymax + pad;
      const okG = gnorm <= 1e-6 * localG + 1e-300;
      const okF = !hasLevel || Math.abs(fin) <= 1e-7 * localF + 1e-300;
      if (!inside || !okG || !okF) continue;
      if (found.some((p) => Math.hypot(p.x - x, p.y - y) < Math.max(dedupe, 1e-3 * dx))) continue;
      found.push({ x, y, value: fin + level });
    }
  }
  return found;
}
