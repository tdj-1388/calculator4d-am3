import type { Polyline } from './types';

export interface SampleOptions {
  /** Max deviation of a chord from the curve, in world units (≈ 0.25–0.5 px). */
  tol: number;
  /** Segments longer than this (world units) after full refinement are treated as discontinuities. */
  jump: number;
  /** Initial uniform samples. */
  initial?: number;
  maxDepth?: number;
  /** Hard cap on emitted points. */
  maxPoints?: number;
  /** Coordinates are clamped to ±clamp (avoids huge values near poles). */
  clamp?: number;
}

/** Point function: writes (x,y) of the curve at parameter t into out[0], out[1]. */
export type CurveFn = (t: number, out: Float64Array) => void;

interface P {
  x: number;
  y: number;
  ok: boolean;
}

/**
 * Adaptive sampling of a parametric curve t ↦ (x,y) on [t0,t1]. Refines where the chord deviates from
 * the curve and around non-finite values (to locate domain boundaries); splits the result into
 * several polylines at non-finite points and at jumps (asymptotes, poles).
 */
export function samplePolylines(
  fn: CurveFn,
  t0: number,
  t1: number,
  opts: SampleOptions,
): Polyline[] {
  const initial = opts.initial ?? 256;
  const maxDepth = opts.maxDepth ?? 14;
  const maxPoints = opts.maxPoints ?? 40000;
  const clamp = opts.clamp ?? 1e9;
  const buf = new Float64Array(2);
  const eval1 = (t: number): P => {
    fn(t, buf);
    const x = buf[0] as number;
    const y = buf[1] as number;
    return { x, y, ok: Number.isFinite(x) && Number.isFinite(y) };
  };

  const pts: P[] = [];
  const refine = (ta: number, a: P, tb: number, b: P, depth: number): void => {
    if (pts.length > maxPoints) return;
    if (depth >= maxDepth || (!a.ok && !b.ok)) {
      pts.push(b);
      return;
    }
    const tm = 0.5 * (ta + tb);
    const m = eval1(tm);
    if (a.ok && b.ok && m.ok) {
      // perpendicular deviation of the midpoint from the chord a-b
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const dev =
        len > 0
          ? Math.abs((m.x - a.x) * dy - (m.y - a.y) * dx) / len
          : Math.hypot(m.x - a.x, m.y - a.y);
      // a hairpin returns near the chord: also compare with the half-chord progress
      const along = len > 0 ? ((m.x - a.x) * dx + (m.y - a.y) * dy) / (len * len) : 0.5;
      if (dev <= opts.tol && along > 0.05 && along < 0.95 && len < opts.jump) {
        pts.push(b);
        return;
      }
    }
    if (a.ok !== b.ok) {
      // bisect toward the domain boundary only; contract: push every point after a, up to and including b
      if (m.ok === a.ok) {
        pts.push(m);
        refine(tm, m, tb, b, depth + 1);
      } else {
        refine(ta, a, tm, m, depth + 1);
        pts.push(b);
      }
      return;
    }
    refine(ta, a, tm, m, depth + 1);
    refine(tm, m, tb, b, depth + 1);
  };

  let prev = eval1(t0);
  pts.push(prev);
  for (let i = 1; i <= initial; i++) {
    const t = t0 + ((t1 - t0) * i) / initial;
    const cur = eval1(t);
    const ta = t0 + ((t1 - t0) * (i - 1)) / initial;
    refine(ta, prev, t, cur, 0);
    prev = cur;
  }

  // split into polylines at invalid points and jumps
  const out: Polyline[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length >= 4) out.push(Float64Array.from(run));
    run = [];
  };
  let last: P | null = null;
  for (const p of pts) {
    if (!p.ok) {
      flush();
      last = null;
      continue;
    }
    if (last && Math.hypot(p.x - last.x, p.y - last.y) > opts.jump) flush();
    run.push(Math.max(-clamp, Math.min(clamp, p.x)), Math.max(-clamp, Math.min(clamp, p.y)));
    last = p;
  }
  flush();
  return out;
}
