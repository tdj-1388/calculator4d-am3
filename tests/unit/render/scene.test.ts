import { describe, expect, it } from 'vitest';
import { analyzeRows, evaluateParams } from '@core/objects';
import { buildScene } from '../../../src/render/view2d/scene';
import { makeSceneRequest } from '../../../src/render/view2d/request';
import { defaultViewport } from '../../../src/render/view2d/viewport';
import type { RowGeometry } from '../../../src/render/view2d/protocol';

/** Builds the scene for the given rows (ASCII) in a window of half-size `half`. */
function scene(
  sources: string[],
  opts: { half?: number; sliders?: Record<string, number>; time?: number } = {},
) {
  const half = opts.half ?? 3;
  const analysis = analyzeRows(sources.map((source, i) => ({ id: `r${i}`, source })));
  const params = evaluateParams(analysis, opts.sliders ?? {});
  const vp = { ...defaultViewport(800, 800), sx: 400 / half, sy: 400 / half };
  const req = makeSceneRequest(1, analysis, () => true, params, opts.time ?? 0, vp, 0);
  return buildScene(req).geometry as RowGeometry[];
}
const first = (g: RowGeometry[]) => g[0]!;
const allPts = (g: RowGeometry) =>
  g.polylines.flatMap((p) =>
    Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i]!, p[2 * i + 1]!] as const),
  );

describe('T1 (appello 24/01/2025): curva polare r = 3 − 2 sin 2θ, 0 ≤ θ ≤ π', () => {
  const g = first(scene(['r=3-2sin(2theta), 0<=theta<=pi'], { half: 5 }));

  it('una polilinea, estremi in (3,0) per θ=0 e (−3,0) per θ=π', () => {
    expect(g.error).toBeUndefined();
    expect(g.polylines.length).toBe(1);
    const p = g.polylines[0]!;
    expect(p[0]).toBeCloseTo(3, 9);
    expect(p[1]).toBeCloseTo(0, 9);
    expect(p[p.length - 2]).toBeCloseTo(-3, 9);
    expect(p[p.length - 1]).toBeCloseTo(0, 9);
  });

  it('area racchiusa (origine + curva) = 11π/2, valore dell’oracolo SymPy', () => {
    const p = g.polylines[0]!;
    // poligono: origine, poi i punti campionati
    let a = 0;
    let px = 0;
    let py = 0;
    const n = p.length / 2;
    for (let i = 0; i <= n; i++) {
      const x = i < n ? p[2 * i]! : 0;
      const y = i < n ? p[2 * i + 1]! : 0;
      a += px * y - x * py;
      px = x;
      py = y;
    }
    expect(Math.abs(a / 2)).toBeCloseTo((11 * Math.PI) / 2, 2);
  });

  it('il valore ρ(π/2) = 3: la curva passa per (0,3)', () => {
    const near = allPts(g).reduce((m, [x, y]) => Math.min(m, Math.hypot(x, y - 3)), Infinity);
    expect(near).toBeLessThan(5e-3);
  });
});

describe('curve implicite e punti singolari', () => {
  it('cerchio: una curva, nessun punto singolare', () => {
    const g = first(scene(['x^2+y^2=1']));
    expect(g.polylines.length).toBe(1);
    expect(g.singular).toEqual([]);
  });
  it('iperbole: due rami, nessun punto singolare', () => {
    const g = first(scene(['x^2-y^2=1']));
    expect(g.polylines.length).toBe(2);
    expect(g.singular).toEqual([]);
  });
  it.each([
    ['lemniscata', '(x^2+y^2)^2=x^2-y^2'],
    ['curva a 8 (lez. 08/10)', 'x^2*(1-x^2)=y^2'],
    ['curva a 8 di Gerono x^4=x^2-y^2', 'x^4=x^2-y^2'],
    ['cuspide', 'y^2=x^3'],
    ['punto isolato', 'x^2+y^2=0'],
  ])('%s: un punto singolare nell’origine', (_n, src) => {
    const g = first(scene([src]));
    expect(g.singular.length).toBe(1);
    expect(Math.hypot(g.singular[0]![0], g.singular[0]![1])).toBeLessThan(1e-4);
  });
  it('con parametro: x^2+y^2=a^2 segue lo slider', () => {
    const g = first(scene(['x^2+y^2=a^2'], { sliders: { a: 2 } }));
    const r = allPts(g).map(([x, y]) => Math.hypot(x, y));
    expect(Math.max(...r)).toBeCloseTo(2, 2);
    expect(Math.min(...r)).toBeCloseTo(2, 2);
  });
  it('simboli nominati: dopo h=y^2, la riga y=h+x è una curva implicita disegnata (parabola x=y-y^2)', () => {
    const g = scene(['h=y^2', 'y=h+x']).find((r) => r.id === 'r1')!;
    expect(g.kind).toBe('implicit2d');
    for (const [x, y] of allPts(g)) expect(Math.abs(y - y * y - x)).toBeLessThan(2e-2);
  });
});

describe('grafici', () => {
  it('y=sin(x): una polilinea sul grafico', () => {
    const g = first(scene(['y=sin(x)']));
    expect(g.polylines.length).toBe(1);
    for (const [x, y] of allPts(g)) expect(Math.abs(y - Math.sin(x))).toBeLessThan(1e-12);
  });
  it('y=tan(x): più rami, nessuno attraversa un asintoto', () => {
    const g = first(scene(['y=tan(x)'], { half: 6 }));
    expect(g.polylines.length).toBeGreaterThanOrEqual(4);
    for (const p of g.polylines) {
      const xs = Array.from({ length: p.length / 2 }, (_, i) => p[2 * i]!);
      for (const k of [-2, -1, 0, 1, 2]) {
        const pole = (k + 0.5) * Math.PI;
        expect(xs.some((x) => x < pole) && xs.some((x) => x > pole)).toBe(false);
      }
    }
  });
  it('y=1/x: due rami; x=y^2: grafico rispetto a y', () => {
    expect(first(scene(['y=1/x'])).polylines.length).toBe(2);
    const g = first(scene(['x=y^2']));
    for (const [x, y] of allPts(g)) expect(Math.abs(x - y * y)).toBeLessThan(1e-9);
  });
  it('y=a*sin(x) con a=2: ampiezza 2', () => {
    const g = first(scene(['y=a*sin(x)'], { sliders: { a: 2 } }));
    expect(Math.max(...allPts(g).map(([, y]) => y))).toBeCloseTo(2, 3);
  });
  it('dominio ristretto: y=x^2, 0<=x<=2', () => {
    const g = first(scene(['y=x^2, 0<=x<=2']));
    const xs = allPts(g).map(([x]) => x);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeCloseTo(2, 9);
  });
  it('f(x)=x^2 è disegnata come grafico', () => {
    const g = first(scene(['f(x)=x^2']));
    expect(g.polylines.length).toBe(1);
  });
  it('dipende dal tempo T: y=sin(x+T)', () => {
    const at = (time: number) => first(scene(['y=sin(x+T)'], { time }));
    const p0 = allPts(at(0))[0]!;
    const p1 = allPts(at(1))[0]!;
    expect(p0[1]).toBeCloseTo(Math.sin(p0[0]), 12);
    expect(p1[1]).toBeCloseTo(Math.sin(p1[0] + 1), 12);
  });
  it('errore di simbolo non definito è riportato nella riga, senza eccezioni', () => {
    const g = first(scene(['y=sin(x)+foo(1)']));
    expect(typeof g.error === 'string' || g.polylines.length > 0).toBe(true);
  });
});

describe('curve parametriche e punti', () => {
  it('(cos t, sin t), 0<=t<=2pi: circonferenza', () => {
    const g = first(scene(['(cos(t), sin(t)), 0<=t<=2pi']));
    expect(g.polylines.length).toBe(1);
    for (const [x, y] of allPts(g)) expect(Math.abs(Math.hypot(x, y) - 1)).toBeLessThan(1e-12);
  });
  it('curva a 8 parametrica (r sin t, r sin t cos t): passa per l’origine, |x| ≤ r', () => {
    const g = first(scene(['(r*sin(t), r*sin(t)*cos(t)), 0<=t<=2pi'], { sliders: { r: 1 } }));
    const xs = allPts(g).map(([x]) => x);
    expect(Math.max(...xs)).toBeCloseTo(1, 3);
    const near0 = allPts(g).reduce((m, [x, y]) => Math.min(m, Math.hypot(x, y)), Infinity);
    expect(near0).toBeLessThan(2e-2);
  });
  it('punto P=(0,-1): trascinabile; con parametro non lo è', () => {
    const g = first(scene(['P=(0,-1)']));
    expect(g.points).toEqual([[0, -1]]);
    expect(g.draggable).toBe(true);
    expect(g.label).toBe('P');
    const h = first(scene(['Q=(a,2)'], { sliders: { a: 1.5 } }));
    expect(h.points).toEqual([[1.5, 2]]);
    expect(h.draggable).toBe(false);
  });
  it('punto anonimo (1,2)', () => {
    expect(first(scene(['(1,2)'])).points).toEqual([[1, 2]]);
  });
});

describe('regioni (disequazioni)', () => {
  it('x^2+y^2<=1: la frazione di area è π/36 nella finestra [-3,3]²', () => {
    const g = first(scene(['x^2+y^2<=1']));
    const r = g.region!;
    const frac = r.mask.reduce((a, v) => a + v, 0) / (r.nx * r.ny);
    expect(frac).toBeCloseTo(Math.PI / 36, 2);
    expect(g.boundaries.length).toBe(1);
    expect(g.boundaries[0]!.strict).toBe(false);
  });
  it('intersezione di più vincoli e bordo tratteggiato per le disuguaglianze strette', () => {
    const g = first(scene(['x>0, y>0, x+y<1']));
    const r = g.region!;
    const frac = r.mask.reduce((a, v) => a + v, 0) / (r.nx * r.ny);
    expect(frac).toBeCloseTo(0.5 / 36, 2);
    expect(g.boundaries.every((b) => b.strict)).toBe(true);
    expect(g.boundaries.length).toBe(3);
  });
});

describe('curve di livello di f(x,y)', () => {
  it('f(x,y)=x^2-y^2: livelli puliti, livello 0 critico con punto sella nell’origine', () => {
    const g = first(scene(['f(x,y)=x^2-y^2']));
    expect(g.levels.length).toBeGreaterThanOrEqual(5);
    const zero = g.levels.find((l) => l.value === 0)!;
    expect(zero.critical).toBe(true);
    expect(g.singular.length).toBe(1);
    expect(Math.hypot(g.singular[0]![0], g.singular[0]![1])).toBeLessThan(1e-4);
  });
  it('f(x,y)=x^2+y^2: livelli circolari; il minimo (0) è critico', () => {
    const g = first(scene(['f(x,y)=x^2+y^2']));
    expect(g.singular.length).toBe(1);
    const one = g.levels.find((l) => l.value === 2); // cerchio di raggio √2
    expect(one).toBeDefined();
    for (const p of one!.polylines) {
      for (let i = 0; i < p.length; i += 2) {
        expect(Math.abs(Math.hypot(p[i]!, p[i + 1]!) - Math.SQRT2)).toBeLessThan(5e-3);
      }
    }
  });
});

describe('righe nascoste o non disegnabili', () => {
  it('3D, EDO e parametri non producono geometria 2D; il campo piano sì', () => {
    const g = scene(['z=x^2', 'F=(y,-x)', 'a=1', "y'=y"]);
    expect(g.length).toBe(1); // solo il campo F=(y,-x) è un tipo 2D disegnabile
    expect(g[0]!.arrows).toBeDefined();
  });
});

describe('explicit parameter ranges override the defaults (regression)', () => {
  it('(cos t, sin t), 0<=t<=4π is traced twice, not clipped at t = 10', () => {
    const g = scene(['(cos(t), sin(t)), 0<=t<=4pi'], { half: 3 })[0]!;
    const total = g.polylines.reduce((s, p) => {
      let l = 0;
      for (let i = 2; i < p.length; i += 2)
        l += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
      return s + l;
    }, 0);
    expect(total).toBeCloseTo(4 * Math.PI, 1);
  });
});

describe('user ranges on implicit curves', () => {
  it('x²+y²=1 with x>=0 draws only the right half (length π)', () => {
    const g = scene(['x^2+y^2=1, x>=0'], { half: 3 })[0]!;
    let len = 0;
    let minX = Infinity;
    for (const p of g.polylines) {
      for (let i = 2; i < p.length; i += 2)
        len += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
      for (let i = 0; i < p.length; i += 2) minX = Math.min(minX, p[i]!);
    }
    expect(len).toBeCloseTo(Math.PI, 1);
    expect(minX).toBeGreaterThanOrEqual(-1e-9);
  });
});

describe('2D vector fields, notes and sampling', () => {
  it('F=(y,-x): unit arrows tangent to circles, magnitude |(x,y)|', () => {
    const g = scene(['F=(y,-x)'], { half: 4 })[0]!;
    const a = g.arrows!;
    expect(a.mags.length).toBeGreaterThan(30);
    for (let i = 0; i < a.mags.length; i++) {
      const x = a.origins[2 * i]!;
      const y = a.origins[2 * i + 1]!;
      expect(a.dirs[2 * i]! * x + a.dirs[2 * i + 1]! * y).toBeCloseTo(0, 5);
      expect(a.mags[i]).toBeCloseTo(Math.hypot(x, y), 4);
    }
  });

  it('a double root (x²−... squared) gives an explanatory note, not a string of markers', () => {
    const g = scene(['x^2=x^3'], { half: 3 })[0]!;
    expect(g.singular.length).toBeLessThanOrEqual(8);
    expect(g.warning).toMatch(/non isolato/);
  });

  it('a very long parameter interval is flagged; a moderate one is sampled densely (sin t over [0,1000])', () => {
    expect(scene(['(t, sin(t)), 0<=t<=100000'], { half: 3 })[0]!.warning).toMatch(/molto lungo/);
    const g = scene(['(t, sin(t)), 0<=t<=1000'], { half: 3 })[0]!;
    expect(g.warning).toBeUndefined();
    let maxY = 0;
    for (const p of g.polylines)
      for (let i = 0; i < p.length; i += 2)
        if (Math.abs(p[i]!) <= 10) maxY = Math.max(maxY, Math.abs(p[i + 1]!));
    expect(maxY).toBeGreaterThan(0.99);
  });
});
