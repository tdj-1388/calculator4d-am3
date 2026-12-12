import type { Bounds } from '@core/geometry';

/** Camera of the 2D view. `sx`, `sy` are pixels per world unit (equal when the aspect is locked 1:1). */
export interface Viewport {
  cx: number;
  cy: number;
  sx: number;
  sy: number;
  width: number;
  height: number;
}

export const MIN_SCALE = 1e-4;
export const MAX_SCALE = 1e7;

export const defaultViewport = (width = 800, height = 600): Viewport => ({
  cx: 0,
  cy: 0,
  sx: 50,
  sy: 50,
  width,
  height,
});

export const worldToScreen = (v: Viewport, x: number, y: number): [number, number] => [
  v.width / 2 + (x - v.cx) * v.sx,
  v.height / 2 - (y - v.cy) * v.sy,
];

export const screenToWorld = (v: Viewport, px: number, py: number): [number, number] => [
  v.cx + (px - v.width / 2) / v.sx,
  v.cy - (py - v.height / 2) / v.sy,
];

/** Visible world rectangle, optionally enlarged by `pad` times its size on each side. */
export function boundsOf(v: Viewport, pad = 0): Bounds {
  const hw = v.width / (2 * v.sx);
  const hh = v.height / (2 * v.sy);
  return {
    xmin: v.cx - hw * (1 + 2 * pad),
    xmax: v.cx + hw * (1 + 2 * pad),
    ymin: v.cy - hh * (1 + 2 * pad),
    ymax: v.cy + hh * (1 + 2 * pad),
  };
}

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** Pan by a pixel displacement (content follows the pointer). */
export function pan(v: Viewport, dxPx: number, dyPx: number): Viewport {
  return { ...v, cx: v.cx - dxPx / v.sx, cy: v.cy + dyPx / v.sy };
}

/**
 * Zoom keeping the world point under the pixel (px,py) fixed. With `lockAspect` both axes scale
 * together; otherwise `axis` can restrict the zoom to x or y.
 */
export function zoomAt(
  v: Viewport,
  px: number,
  py: number,
  factor: number,
  lockAspect = true,
  axis: 'both' | 'x' | 'y' = 'both',
): Viewport {
  const [wx, wy] = screenToWorld(v, px, py);
  const zx = lockAspect || axis !== 'y' ? factor : 1;
  const zy = lockAspect || axis !== 'x' ? factor : 1;
  const sx = clampScale(v.sx * zx);
  const sy = clampScale(v.sy * zy);
  return {
    ...v,
    sx,
    sy,
    cx: wx - (px - v.width / 2) / sx,
    cy: wy + (py - v.height / 2) / sy,
  };
}

/** Make the aspect 1:1 keeping the visible x-extent (used when the lock is switched on). */
export function lockAspect(v: Viewport): Viewport {
  return { ...v, sy: v.sx };
}

/** Viewport that fits `b` with a margin (fraction of the size), preserving 1:1 when `lock`. */
export function fit(v: Viewport, b: Bounds, margin = 0.1, lock = true): Viewport {
  const w = Math.max(b.xmax - b.xmin, 1e-12) * (1 + 2 * margin);
  const h = Math.max(b.ymax - b.ymin, 1e-12) * (1 + 2 * margin);
  let sx = clampScale(v.width / w);
  let sy = clampScale(v.height / h);
  if (lock) sx = sy = Math.min(sx, sy);
  return { ...v, cx: (b.xmin + b.xmax) / 2, cy: (b.ymin + b.ymax) / 2, sx, sy };
}

export const resize = (v: Viewport, width: number, height: number): Viewport => ({
  ...v,
  width,
  height,
});
