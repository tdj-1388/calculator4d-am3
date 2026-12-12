import type { Analysis, ParamEvaluation } from '@core/objects';
import { boundsOf, type Viewport } from './viewport';
import type { SceneRequest, SceneRow } from './protocol';

const DRAWABLE = new Set([
  'graph2d',
  'implicit2d',
  'region2d',
  'parametric2d',
  'polar',
  'field2d',
  'point',
  'function',
]);

/** Builds a geometry request from the analysed rows and the current view (padded beyond the screen). */
export function makeSceneRequest(
  seq: number,
  analysis: Analysis,
  isVisible: (id: string) => boolean,
  params: ParamEvaluation,
  time: number,
  vp: Viewport,
  pad = 0.5,
): SceneRequest {
  const rows: SceneRow[] = [];
  const defs: SceneRequest['defs'] = [];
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
  return {
    seq,
    rows,
    defs,
    paramNames: names,
    paramValues: values,
    bounds: boundsOf(vp, pad),
    sx: vp.sx,
    sy: vp.sy,
  };
}
