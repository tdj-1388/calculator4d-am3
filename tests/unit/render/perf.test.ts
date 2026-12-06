import { describe, expect, it } from 'vitest';
import { analyzeRows, evaluateParams } from '@core/objects';
import { SCENA_10_OGGETTI } from '../../../src/examples/scena2d';
import { buildScene } from '../../../src/render/view2d/scene';
import { makeSceneRequest } from '../../../src/render/view2d/request';
import { defaultViewport } from '../../../src/render/view2d/viewport';

describe('costo del calcolo geometrico (scena da 10 oggetti)', () => {
  it('nessun errore e tempi ragionevoli (il dato esatto è stampato, non è un gate stretto)', () => {
    const analysis = analyzeRows(SCENA_10_OGGETTI.map((source, i) => ({ id: `r${i}`, source })));
    expect(analysis.rows.every((r) => r.kind !== 'invalid')).toBe(true);
    const params = evaluateParams(analysis, { a: 1.5 });
    const vp = defaultViewport(1200, 800);
    const req = makeSceneRequest(1, analysis, () => true, params, 0, vp, 0.5);
    buildScene(req); // warm-up (JIT)
    const runs = Array.from({ length: 5 }, () => buildScene(req));
    const ms = runs.map((r) => r.ms).sort((a, b) => a - b);
    const per = runs[0]!.geometry.map((g) => `${g.kind}:${g.ms.toFixed(1)}`).join(' ');
    console.log(
      `scena 10 oggetti: mediana ${ms[2]!.toFixed(1)} ms (min ${ms[0]!.toFixed(1)}, max ${ms[4]!.toFixed(1)})\n  ${per}`,
    );
    expect(runs[0]!.geometry.every((g) => g.error === undefined)).toBe(true);
    expect(ms[2]!).toBeLessThan(1500);
  });
});
