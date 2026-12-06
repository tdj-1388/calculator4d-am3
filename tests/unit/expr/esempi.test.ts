import { describe, expect, it } from 'vitest';
import { ESEMPI_SINTASSI } from '../../../src/examples/sintassi';
import { analyzeRows } from '@core/objects';

describe('libreria esempi: sintassi', () => {
  it.each(ESEMPI_SINTASSI.map((e) => [e.titolo, e] as const))('%s', (_t, e) => {
    const a = analyzeRows(e.righe.map((source, i) => ({ id: String(i), source })));
    expect(a.rows.every((r) => r.kind !== 'invalid')).toBe(true);
    expect(a.rows[0]!.kind).toBe(e.kind);
  });
});
