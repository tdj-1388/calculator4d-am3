import type { Analysis, ParamEvaluation } from '@core/objects';
import type { SceneRequest3 } from './protocol';
import type { SceneRow } from '../view2d/protocol';

const DRAWABLE = new Set([
  'graph3d',
  'implicit3d',
  'solid',
  'parametric3d-curve',
  'parametric3d-surface',
  'field2d',
  'field3d',
  'point',
  'function',
]);

/** Cube [-R,R]³ → request. */
export function makeSceneRequest3(
  seq: number,
  analysis: Analysis,
  isVisible: (id: string) => boolean,
  params: ParamEvaluation,
  time: number,
  halfSize: number,
  quality = 56,
): SceneRequest3 {
  const rows: SceneRow[] = [];
  const defs: SceneRequest3['defs'] = [];
  for (const r of analysis.rows) {
    if (r.defines && r.fnDef) defs.push([r.defines, r.fnDef]);
    if (!r.parsed || !DRAWABLE.has(r.kind) || !isVisible(r.id)) continue;
    const row: SceneRow = {
      id: r.id,
      kind: r.kind,
      clauses: r.parsed.clauses,
      ranges: r.ranges,
      vars: r.vars,
    };
    if (r.fnDef) row.fnDef = r.fnDef;
    if (r.defines) row.defines = r.defines;
    rows.push(row);
  }
  const names: string[] = [];
  const values: number[] = [];
  for (const [k, v] of params.values) {
    if (k === 'T') continue;
    names.push(k);
    values.push(v);
  }
  names.push('T');
  values.push(time);
  const R = halfSize;
  return {
    seq,
    rows,
    defs,
    paramNames: names,
    paramValues: values,
    box: { lo: [-R, -R, -R], hi: [R, R, R] },
    quality,
  };
}
