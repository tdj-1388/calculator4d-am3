import type { Bounds } from '@core/geometry';
import type { Viewport } from './viewport';

/** Source text for a dragged point: coordinates rounded to about half a pixel. */
export function pointSource(
  label: string | undefined,
  x: number,
  y: number,
  sx: number,
  sy = sx,
): string {
  const dec = (s: number) => Math.min(8, Math.max(0, Math.ceil(-Math.log10(0.5 / s))));
  const f = (v: number, d: number) => {
    const t = v.toFixed(d);
    const s = d > 0 ? t.replace(/\.?0+$/, '') : t;
    return s === '-0' ? '0' : s;
  };
  const body = `(${f(x, dec(sx))}, ${f(y, dec(sy))})`;
  return label ? `${label}=${body}` : body;
}

/** True if the cached scene still covers the view at a similar scale (no recompute needed). */
export function sceneIsFresh(
  vis: Bounds,
  scene: { bounds: Bounds; sx: number; sy: number },
  vp: Viewport,
): boolean {
  const rx = vp.sx / scene.sx;
  const ry = vp.sy / scene.sy;
  if (rx < 0.6 || rx > 1.6 || ry < 0.6 || ry > 1.6) return false;
  const b = scene.bounds;
  const mx = 0.02 * (b.xmax - b.xmin);
  const my = 0.02 * (b.ymax - b.ymin);
  return (
    vis.xmin >= b.xmin + mx &&
    vis.xmax <= b.xmax - mx &&
    vis.ymin >= b.ymin + my &&
    vis.ymax <= b.ymax - my
  );
}
