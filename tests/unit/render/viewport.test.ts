import { describe, expect, it } from 'vitest';
import { formatTick, niceStep, ticks } from '../../../src/render/view2d/grid';
import {
  boundsOf,
  defaultViewport,
  fit,
  lockAspect,
  MAX_SCALE,
  pan,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from '../../../src/render/view2d/viewport';

describe('viewport', () => {
  const v = { cx: 1, cy: -2, sx: 40, sy: 40, width: 800, height: 600 };

  it('worldToScreen e screenToWorld sono inverse', () => {
    for (const [x, y] of [
      [0, 0],
      [3.5, -1.25],
      [-100, 77],
    ] as const) {
      const [px, py] = worldToScreen(v, x, y);
      const [wx, wy] = screenToWorld(v, px, py);
      expect(wx).toBeCloseTo(x, 12);
      expect(wy).toBeCloseTo(y, 12);
    }
  });
  it('il centro del mondo sta al centro dello schermo, y verso l’alto', () => {
    expect(worldToScreen(v, 1, -2)).toEqual([400, 300]);
    expect(worldToScreen(v, 1, -1)[1]).toBeLessThan(300);
  });
  it('boundsOf: finestra visibile e con margine', () => {
    const b = boundsOf(v);
    expect(b.xmax - b.xmin).toBeCloseTo(800 / 40, 12);
    expect(b.ymax - b.ymin).toBeCloseTo(600 / 40, 12);
    const p = boundsOf(v, 0.5);
    expect(p.xmax - p.xmin).toBeCloseTo(2 * (b.xmax - b.xmin), 12);
  });
  it('pan: il contenuto segue il puntatore', () => {
    const w = pan(v, 100, 50);
    const [px, py] = worldToScreen(w, 1, -2);
    expect(px).toBeCloseTo(400 + 100, 9);
    expect(py).toBeCloseTo(300 + 50, 9);
  });
  it('zoomAt tiene fisso il punto sotto il cursore', () => {
    const [wx, wy] = screenToWorld(v, 123, 456);
    const z = zoomAt(v, 123, 456, 1.7);
    const [px, py] = worldToScreen(z, wx, wy);
    expect(px).toBeCloseTo(123, 9);
    expect(py).toBeCloseTo(456, 9);
    expect(z.sx).toBeCloseTo(40 * 1.7, 9);
  });
  it('zoom con aspetto libero e per asse', () => {
    const z = zoomAt(v, 400, 300, 2, false, 'x');
    expect(z.sx).toBeCloseTo(80, 9);
    expect(z.sy).toBe(40);
  });
  it('zoom limitato', () => {
    expect(zoomAt(v, 0, 0, 1e30).sx).toBe(MAX_SCALE);
  });
  it('lockAspect e fit', () => {
    expect(lockAspect({ ...v, sy: 10 }).sy).toBe(40);
    const f = fit(defaultViewport(800, 600), { xmin: -2, xmax: 2, ymin: -1, ymax: 1 }, 0, true);
    expect(f.sx).toBe(f.sy);
    expect(f.sx).toBeCloseTo(200, 9); // limitato dalla larghezza: 800/4
    expect(f.cx).toBe(0);
  });
});

describe('griglia adattiva', () => {
  it.each([
    [0.07, 0.1],
    [1, 1],
    [1.3, 2],
    [3, 5],
    [7, 10],
    [0.0031, 0.005],
    [1234, 2000],
  ])('niceStep(%s) = %s', (raw, expected) => {
    expect(niceStep(raw)).toBeCloseTo(expected, 12);
  });
  it('passo ≈ targetPx pixel, tick maggiori sono multipli del passo', () => {
    const t = ticks(-10, 10, 800, 90); // 40 px/unità → 2.25 unità → 5? raw=2.25→5
    expect(t.step).toBe(5);
    expect(t.major).toEqual([-10, -5, 0, 5, 10]);
    expect(t.minorStep).toBe(1);
    expect(t.minor).not.toContain(5);
    expect(t.minor).toContain(1);
  });
  it('lo zoom cambia il passo', () => {
    expect(ticks(-1, 1, 800, 90).step).toBe(0.5); // 2 unità su 800 px: raw 0.225 → 0.5
    expect(ticks(-0.1, 0.1, 800, 90).step).toBe(0.05); // zoom ×10 → passo ÷10
  });
  it('nessun tick duplicato e niente errori di virgola mobile', () => {
    const t = ticks(0, 1, 800, 90);
    expect(t.major.every((x) => Number.isFinite(x))).toBe(true);
    expect(new Set(t.major).size).toBe(t.major.length);
    expect(t.major).toContain(0.4); // passo 0.2
  });
  it('formatTick', () => {
    expect(formatTick(0, 1)).toBe('0');
    expect(formatTick(2, 1)).toBe('2');
    expect(formatTick(0.5, 0.5)).toBe('0.5');
    expect(formatTick(0.25, 0.05)).toBe('0.25');
    expect(formatTick(2e7, 1e7)).toBe('2e7');
    expect(formatTick(-3, 1)).toBe('-3');
  });
});
