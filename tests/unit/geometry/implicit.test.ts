import { describe, expect, it } from 'vitest';
import { marchImplicit, samplePolylines, niceLevels, type Polyline } from '@core/geometry';
import { fn2, shoelace } from './helpers';

const W = { xmin: -3, xmax: 3, ymin: -3, ymax: 3 };
const pts = (p: Polyline): [number, number][] =>
  Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i] as number, p[2 * i + 1] as number]);
const closed = (p: Polyline) => p[0] === p[p.length - 2] && p[1] === p[p.length - 1];

describe('marching squares adattivo', () => {
  it('cerchio x^2+y^2=1: una curva chiusa, punti sul cerchio, area π', () => {
    const r = marchImplicit(fn2('x^2+y^2-1'), W);
    expect(r.polylines.length).toBe(1);
    const p = r.polylines[0]!;
    expect(closed(p)).toBe(true);
    for (const [x, y] of pts(p)) expect(Math.abs(Math.hypot(x, y) - 1)).toBeLessThan(2e-4);
    expect(Math.abs(shoelace(p))).toBeCloseTo(Math.PI, 2);
  });

  it('iperbole x^2-y^2=1: due rami aperti', () => {
    const r = marchImplicit(fn2('x^2-y^2-1'), W);
    expect(r.polylines.length).toBe(2);
    expect(r.polylines.every((p) => !closed(p))).toBe(true);
    for (const p of r.polylines)
      for (const [x, y] of pts(p)) expect(Math.abs(x * x - y * y - 1)).toBeLessThan(2e-3);
  });

  it('curva a 8 (Gerono, lez. 08/10): passa per l’origine con un solo componente connesso', () => {
    const f = fn2('x^2*(1-x^2)-y^2');
    const r = marchImplicit(f, W);
    // il punto doppio sta sull’origine: le due metà si toccano, i pezzi possono essere 1 o 2
    expect(r.polylines.length).toBeGreaterThanOrEqual(1);
    expect(r.polylines.length).toBeLessThanOrEqual(2);
    for (const p of r.polylines)
      for (const [x, y] of pts(p)) expect(Math.abs(f(x, y))).toBeLessThan(5e-3);
    // simmetria: bounding box ≈ [-1,1] x [-1/2,1/2]
    const all = r.polylines.flatMap(pts);
    expect(Math.max(...all.map((q) => q[0]))).toBeCloseTo(1, 2);
    expect(Math.max(...all.map((q) => q[1]))).toBeCloseTo(0.5, 2);
  });

  it('lemniscata: sul luogo, estremi in x = ±1', () => {
    const f = fn2('(x^2+y^2)^2-(x^2-y^2)');
    const r = marchImplicit(f, W);
    const all = r.polylines.flatMap(pts);
    for (const [x, y] of all) expect(Math.abs(f(x, y))).toBeLessThan(5e-3);
    expect(Math.max(...all.map((q) => q[0]))).toBeCloseTo(1, 2);
    expect(Math.min(...all.map((q) => q[0]))).toBeCloseTo(-1, 2);
  });

  it('curve piccole rispetto alla cella grossa non si perdono (adattività)', () => {
    // cerchio di raggio 0.03 in una finestra di 6: la cella grossa è 0.094
    const r = marchImplicit(fn2('x^2+y^2-0.0009'), W);
    expect(r.polylines.length).toBe(1);
  });

  it('nessuna curva se il livello non è raggiunto', () => {
    expect(marchImplicit(fn2('x^2+y^2+1'), W).polylines.length).toBe(0);
  });

  it('retta y=x: una polilinea aperta, costo ridotto grazie all’adattività', () => {
    const r = marchImplicit(fn2('y-x'), W);
    expect(r.polylines.length).toBe(1);
    expect(r.evals).toBeLessThan(0.25 * (64 * 8) ** 2);
  });

  it('funzione con NaN (sqrt di negativo) non genera errori', () => {
    expect(() => marchImplicit(fn2('sqrt(x)-y'), W)).not.toThrow();
  });

  it('punto isolato x^2+y^2=0: nessun segmento (nessun cambio di segno), niente errori', () => {
    expect(marchImplicit(fn2('x^2+y^2'), W).polylines.length).toBe(0);
  });
});

describe('campionamento adattivo di curve', () => {
  const curve = (f: (t: number) => [number, number]) => (t: number, out: Float64Array) => {
    const [x, y] = f(t);
    out[0] = x;
    out[1] = y;
  };

  it('seno: una polilinea con punti sul grafico', () => {
    const r = samplePolylines(
      curve((t) => [t, Math.sin(t)]),
      -6,
      6,
      { tol: 0.005, jump: 24 },
    );
    expect(r.length).toBe(1);
    for (let i = 0; i < r[0]!.length; i += 2) {
      expect(Math.abs((r[0]![i + 1] as number) - Math.sin(r[0]![i] as number))).toBeLessThan(1e-12);
    }
  });

  it('tan(x): più polilinee, nessuna attraversa un asintoto', () => {
    const r = samplePolylines(
      curve((t) => [t, Math.tan(t)]),
      -6,
      6,
      { tol: 0.01, jump: 24 },
    );
    expect(r.length).toBeGreaterThanOrEqual(4); // asintoti in ±π/2, ±3π/2
    const poles = [(-3 * Math.PI) / 2, -Math.PI / 2, Math.PI / 2, (3 * Math.PI) / 2];
    for (const p of r) {
      const xs = pts(p).map((q) => q[0]);
      for (const pole of poles) {
        expect(xs.some((x) => x < pole) && xs.some((x) => x > pole)).toBe(false);
      }
    }
  });

  it('1/x: due rami', () => {
    const r = samplePolylines(
      curve((t) => [t, 1 / t]),
      -3,
      3,
      { tol: 0.01, jump: 24 },
    );
    expect(r.length).toBe(2);
  });

  it('sqrt(x) su [-2,2]: parte da x≈0 (confine del dominio localizzato)', () => {
    const r = samplePolylines(
      curve((t) => [t, Math.sqrt(t)]),
      -2,
      2,
      { tol: 0.005, jump: 24 },
    );
    expect(r.length).toBe(1);
    expect(r[0]![0]).toBeGreaterThanOrEqual(0);
    expect(r[0]![0]).toBeLessThan(1e-3);
  });

  it('circonferenza parametrica: chiusa, raggio 1', () => {
    const r = samplePolylines(
      curve((t) => [Math.cos(t), Math.sin(t)]),
      0,
      2 * Math.PI,
      {
        tol: 0.002,
        jump: 24,
      },
    );
    expect(r.length).toBe(1);
    expect(Math.abs(shoelace(r[0]!))).toBeCloseTo(Math.PI, 2);
  });

  it('tetto sui punti emessi', () => {
    const r = samplePolylines(
      curve((t) => [t, Math.sin(1 / t)]),
      -1,
      1,
      {
        tol: 1e-6,
        jump: 24,
        maxPoints: 5000,
      },
    );
    expect(r.reduce((a, p) => a + p.length / 2, 0)).toBeLessThan(6000);
  });
});

describe('livelli puliti 1-2-5', () => {
  it.each([
    [0, 10, 5, [0, 2, 4, 6, 8, 10]],
    [-1, 1, 4, [-1, -0.5, 0, 0.5, 1]],
    [0.3, 4.2, 4, [1, 2, 3, 4]],
    [-7, 13, 4, [-5, 0, 5, 10]],
  ])('niceLevels(%s,%s,%s)', (lo, hi, n, expected) => {
    expect(niceLevels(lo, hi, n)).toEqual(expected);
  });
  it('intervallo vuoto o non finito: nessun livello', () => {
    expect(niceLevels(1, 1, 5)).toEqual([]);
    expect(niceLevels(NaN, 1, 5)).toEqual([]);
  });
});
