import { formatTick, ticks } from './grid';
import type { RowGeometry, SceneResult } from './protocol';
import { boundsOf, worldToScreen, type Viewport } from './viewport';

export interface DrawOptions {
  /** Row id → color. */
  colors: Map<string, string>;
  /** Pre-rendered region masks (row id → canvas). */
  regionImages: Map<string, HTMLCanvasElement>;
  /** Row id → point position overridden while dragging. */
  dragPoint?: { id: string; x: number; y: number } | undefined;
}

const GRID_MINOR = '#eef0f3';
const GRID_MAJOR = '#d9dde3';
const AXIS = '#4b5563';
const SINGULAR = '#d62728';

function path(ctx: CanvasRenderingContext2D, vp: Viewport, p: Float64Array) {
  const [x0, y0] = worldToScreen(vp, p[0] as number, p[1] as number);
  ctx.moveTo(x0, y0);
  for (let i = 2; i < p.length; i += 2) {
    const [x, y] = worldToScreen(vp, p[i] as number, p[i + 1] as number);
    ctx.lineTo(x, y);
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, vp: Viewport) {
  const b = boundsOf(vp);
  const tx = ticks(b.xmin, b.xmax, vp.width);
  const ty = ticks(b.ymin, b.ymax, vp.height);
  const lines = (xs: number[], ys: number[], color: string) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (const x of xs) {
      const [px] = worldToScreen(vp, x, 0);
      const s = Math.round(px) + 0.5;
      ctx.moveTo(s, 0);
      ctx.lineTo(s, vp.height);
    }
    for (const y of ys) {
      const [, py] = worldToScreen(vp, 0, y);
      const s = Math.round(py) + 0.5;
      ctx.moveTo(0, s);
      ctx.lineTo(vp.width, s);
    }
    ctx.stroke();
  };
  lines(tx.minor, ty.minor, GRID_MINOR);
  lines(tx.major, ty.major, GRID_MAJOR);

  // axes
  const [ox, oy] = worldToScreen(vp, 0, 0);
  ctx.strokeStyle = AXIS;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (oy >= 0 && oy <= vp.height) {
    ctx.moveTo(0, Math.round(oy) + 0.5);
    ctx.lineTo(vp.width, Math.round(oy) + 0.5);
  }
  if (ox >= 0 && ox <= vp.width) {
    ctx.moveTo(Math.round(ox) + 0.5, 0);
    ctx.lineTo(Math.round(ox) + 0.5, vp.height);
  }
  ctx.stroke();

  // labels (kept on screen)
  ctx.fillStyle = '#374151';
  ctx.font = '12px system-ui, sans-serif';
  const ay = Math.min(Math.max(oy, 14), vp.height - 6);
  const ax = Math.min(Math.max(ox, 6), vp.width - 34);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const x of tx.major) {
    if (Math.abs(x) < tx.step * 1e-9) continue;
    const [px] = worldToScreen(vp, x, 0);
    const text = formatTick(x, tx.step);
    // a label that would be cut by the canvas edge reads wrongly ("-10" as "10"): skip it
    const half = ctx.measureText(text).width / 2 + 2;
    if (px - half < 0 || px + half > vp.width) continue;
    ctx.fillText(text, px, Math.min(ay + 4, vp.height - 16));
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const y of ty.major) {
    if (Math.abs(y) < ty.step * 1e-9) continue;
    const [, py] = worldToScreen(vp, 0, y);
    if (py < 8 || py > vp.height - 8) continue;
    const text = formatTick(y, ty.step);
    // keep the label inside the canvas when the axis is near the right edge
    const x0 = Math.min(ax + 6, vp.width - ctx.measureText(text).width - 4);
    ctx.fillText(text, x0, py);
  }
}

function drawGeometry(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  g: RowGeometry,
  color: string,
  o: DrawOptions,
) {
  // region fill
  const img = o.regionImages.get(g.id);
  if (img && g.region) {
    const b = g.region.bounds;
    const [x0, y0] = worldToScreen(vp, b.xmin, b.ymax);
    const [x1, y1] = worldToScreen(vp, b.xmax, b.ymin);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const bd of g.boundaries) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.8;
    ctx.setLineDash(bd.strict ? [7, 5] : []);
    for (const p of bd.polylines) path(ctx, vp, p);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // level curves: critical levels stronger
  for (const lv of g.levels) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.globalAlpha = lv.critical ? 1 : 0.55;
    ctx.lineWidth = lv.critical ? 2.4 : 1.4;
    for (const p of lv.polylines) path(ctx, vp, p);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  if (g.polylines.length > 0) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    for (const p of g.polylines) path(ctx, vp, p);
    ctx.stroke();
  }

  // vector field: unit arrows of fixed length, colour by magnitude (blue → orange)
  if (g.arrows) {
    const { origins, dirs, mags } = g.arrows;
    let max = 0;
    for (const v of mags) max = Math.max(max, v);
    const len = 26;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < mags.length; i++) {
      const [px, py] = worldToScreen(vp, origins[2 * i] as number, origins[2 * i + 1] as number);
      const dx = dirs[2 * i] as number;
      const dy = -(dirs[2 * i + 1] as number); // screen y points down
      const t = max > 0 ? (mags[i] as number) / max : 0;
      ctx.strokeStyle = `rgb(${Math.round(86 + 131 * t)},${Math.round(180 - 86 * t)},${Math.round(233 - 195 * t)})`;
      const x0 = px - (dx * len) / 2;
      const y0 = py - (dy * len) / 2;
      const x1 = px + (dx * len) / 2;
      const y1 = py + (dy * len) / 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - 7 * (dx * 0.87 - dy * 0.5), y1 - 7 * (dy * 0.87 + dx * 0.5));
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - 7 * (dx * 0.87 + dy * 0.5), y1 - 7 * (dy * 0.87 - dx * 0.5));
      ctx.stroke();
    }
  }

  // singular / critical markers
  for (const [x, y] of g.singular) {
    const [px, py] = worldToScreen(vp, x, y);
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = SINGULAR;
    ctx.stroke();
  }

  // points
  g.points.forEach(([x0, y0]) => {
    const drag = o.dragPoint?.id === g.id ? o.dragPoint : undefined;
    const [px, py] = worldToScreen(vp, drag?.x ?? x0, drag?.y ?? y0);
    ctx.beginPath();
    ctx.arc(px, py, g.draggable ? 6.5 : 5, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    if (g.label) {
      ctx.fillStyle = '#111827';
      ctx.font = 'italic 14px serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(g.label, px + 9, py - 6);
    }
  });
}

/** Clears and redraws the whole view (CSS-pixel coordinates; the caller sets the DPR transform). */
export function drawView(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  scene: SceneResult | null,
  o: DrawOptions,
) {
  ctx.clearRect(0, 0, vp.width, vp.height);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, vp.width, vp.height);
  drawGrid(ctx, vp);
  if (!scene) return;
  for (const g of scene.geometry) drawGeometry(ctx, vp, g, o.colors.get(g.id) ?? '#0072B2', o);
}

/** Pre-renders a region mask to an offscreen canvas with the row color (translucent). */
export function regionToCanvas(
  mask: Uint8Array,
  nx: number,
  ny: number,
  color: string,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = nx;
  c.height = ny;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const img = ctx.createImageData(nx, ny);
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  for (let j = 0; j < ny; j++) {
    const row = ny - 1 - j; // mask j=0 is ymin (bottom)
    for (let i = 0; i < nx; i++) {
      if (!mask[j * nx + i]) continue;
      const k = 4 * (row * nx + i);
      img.data[k] = r;
      img.data[k + 1] = g;
      img.data[k + 2] = b;
      img.data[k + 3] = 55;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
