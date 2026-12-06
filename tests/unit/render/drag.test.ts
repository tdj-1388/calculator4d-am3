import { describe, expect, it } from 'vitest';
import { pointSource, sceneIsFresh } from '../../../src/render/view2d/drag';
import { boundsOf, defaultViewport } from '../../../src/render/view2d/viewport';

describe('pointSource: sorgente del punto trascinato', () => {
  it.each([
    ['P', 1.23456, -0.00001, 50, 'P=(1.23, 0)'],
    ['P', 1.5, 2, 50, 'P=(1.5, 2)'],
    [undefined, 3, -4, 50, '(3, -4)'],
    ['Q', 0.123456, 0.5, 5000, 'Q=(0.1235, 0.5)'],
    ['P', 12345.678, 1, 0.5, 'P=(12346, 1)'],
  ])('%s %s %s @%s px/u', (label, x, y, s, expected) => {
    expect(pointSource(label, x, y, s)).toBe(expected);
  });
  it('si rilegge come punto trascinabile', async () => {
    const { analyzeRows } = await import('@core/objects');
    const a = analyzeRows([{ id: '1', source: pointSource('P', -2.75, 1.5, 80) }]);
    expect(a.rows[0]!.kind).toBe('point');
    expect(a.rows[0]!.defines).toBe('P');
  });
});

describe('sceneIsFresh: quando ricalcolare la geometria', () => {
  const vp = defaultViewport(800, 600);
  const scene = { bounds: boundsOf(vp, 0.5), sx: vp.sx, sy: vp.sy };
  it('vista invariata: fresca', () => expect(sceneIsFresh(boundsOf(vp), scene, vp)).toBe(true));
  it('piccolo pan dentro il margine: fresca', () => {
    const v = { ...vp, cx: vp.cx + 3 };
    expect(sceneIsFresh(boundsOf(v), scene, v)).toBe(true);
  });
  it('pan oltre il margine: da ricalcolare', () => {
    const v = { ...vp, cx: vp.cx + 20 };
    expect(sceneIsFresh(boundsOf(v), scene, v)).toBe(false);
  });
  it('zoom oltre ×1.6 o sotto ×0.6: da ricalcolare', () => {
    const z = { ...vp, sx: vp.sx * 1.7, sy: vp.sy * 1.7 };
    expect(sceneIsFresh(boundsOf(z), scene, z)).toBe(false);
    const o = { ...vp, sx: vp.sx * 0.5, sy: vp.sy * 0.5 };
    expect(sceneIsFresh(boundsOf(o), scene, o)).toBe(false);
  });
  it('zoom moderato: fresca', () => {
    const z = { ...vp, sx: vp.sx * 1.3, sy: vp.sy * 1.3 };
    expect(sceneIsFresh(boundsOf(z), scene, z)).toBe(true);
  });
});
