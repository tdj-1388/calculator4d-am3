import { describe, expect, it } from 'vitest';
import { ESEMPI_SINTASSI } from '../../../src/examples/sintassi';
import { analyzeRows } from '@core/objects';
import { ESEMPI_CAS } from '../../../src/examples/cas';
import { parseRow } from '@core/expr';

describe('libreria esempi: sintassi', () => {
  it.each(ESEMPI_SINTASSI.map((e) => [e.titolo, e] as const))('%s', (_t, e) => {
    const a = analyzeRows(e.righe.map((source, i) => ({ id: String(i), source })));
    expect(a.rows.every((r) => r.kind !== 'invalid')).toBe(true);
    expect(a.rows[0]!.kind).toBe(e.kind);
  });
});

describe('libreria esempi: calcolatore simbolico', () => {
  it.each(ESEMPI_CAS.map((e) => [e.titolo, e] as const))('%s: sintassi valida', (_t, e) => {
    for (const src of [e.expr, e.atteso]) expect(parseRow(src).ok, src).toBe(true);
  });
});
