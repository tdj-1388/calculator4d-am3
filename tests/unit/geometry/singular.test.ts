import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findCriticalPoints } from '@core/geometry';
import { criticalFns } from './helpers';

interface Caso {
  nome: string;
  expr: string;
  level: number;
  singolari: [number, number][];
}
const casi: Caso[] = JSON.parse(
  readFileSync(new URL('../../golden/singolari_attesi.json', import.meta.url), 'utf8'),
);

const WINDOW = { xmin: -3, xmax: 3, ymin: -3, ymax: 3 };

describe('punti singolari vs oracolo SymPy (tests/golden/singolari.py)', () => {
  it('ha i casi attesi', () => {
    expect(casi.length).toBeGreaterThanOrEqual(13);
  });

  it.each(casi.map((c) => [c.nome, c] as const))('%s', (_n, c) => {
    const pts = findCriticalPoints(criticalFns(c.expr), WINDOW, { level: c.level });
    const got = pts.map((p) => [p.x, p.y] as [number, number]).sort();
    expect(got.length).toBe(c.singolari.length);
    c.singolari.forEach((e, i) => {
      expect(got[i]![0]).toBeCloseTo(e[0], 5);
      expect(got[i]![1]).toBeCloseTo(e[1], 5);
    });
  });

  it('trova gli stessi punti con finestre diverse (non dipende dalla scala)', () => {
    for (const half of [0.5, 2, 10]) {
      const w = { xmin: -half, xmax: half, ymin: -half, ymax: half };
      const lem = findCriticalPoints(criticalFns('(x^2+y^2)^2-(x^2-y^2)'), w, { level: 0 });
      expect(lem.length).toBe(1);
      expect(Math.hypot(lem[0]!.x, lem[0]!.y)).toBeLessThan(1e-4);
    }
  });

  it('senza livello: tutti i punti critici (sella di x^2-y^2 e i 3 di x^3-3x+y^2)', () => {
    expect(findCriticalPoints(criticalFns('x^2-y^2'), WINDOW).length).toBe(1);
    const pts = findCriticalPoints(criticalFns('x^3-3*x+y^2'), WINDOW);
    expect(pts.map((p) => [Math.round(p.x) + 0, Math.round(p.y) + 0]).sort()).toEqual([
      [-1, 0],
      [1, 0],
    ]);
    // valori: f(-1,0)=2, f(1,0)=-2
    expect(pts.map((p) => Math.round(p.value)).sort()).toEqual([-2, 2]);
  });

  it('limite documentato: zero set senza cambio di segno, (x^2+y^2-1)^2=0, ha ∇F=0 su tutta la curva', () => {
    // la curva è tutta singolare in senso algebrico; non si richiede di segnalarla
    expect(() =>
      findCriticalPoints(criticalFns('(x^2+y^2-1)^2'), WINDOW, { level: 0 }),
    ).not.toThrow();
  });
});
