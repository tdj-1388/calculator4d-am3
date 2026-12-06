import { compileScalar, type Node } from '../expr';
import type { Analysis } from './analyze';

export interface ParamEvaluation {
  /** Value of every named parameter: automatic sliders and rows like `a=1.5`, `b=2a+1`. */
  values: Map<string, number>;
  /** Evaluation errors per row id (e.g. unknown symbol). */
  errors: Map<string, string>;
}

/**
 * Evaluates `param` rows in dependency order. `sliders` supplies the values of free symbols
 * (automatic sliders); missing ones default to 1.
 */
export function evaluateParams(
  analysis: Analysis,
  sliders: Readonly<Record<string, number>>,
): ParamEvaluation {
  const values = new Map<string, number>();
  const errors = new Map<string, string>();
  for (const name of analysis.autoSliders) values.set(name, sliders[name] ?? 1);

  const byId = new Map(analysis.rows.map((r) => [r.id, r]));
  for (const id of analysis.order) {
    const row = byId.get(id);
    if (!row || row.kind !== 'param' || !row.defines || !row.parsed) continue;
    const main = row.parsed.clauses[0] as Node;
    if (main.type !== 'Relation') continue;
    const names = [...values.keys()];
    const r = compileScalar(main.operands[1] as Node, { vars: [], params: names });
    if (!r.ok) {
      errors.set(id, r.error.message);
      values.set(row.defines, NaN);
      continue;
    }
    values.set(
      row.defines,
      r.value(
        [],
        names.map((n) => values.get(n) as number),
      ),
    );
  }
  return { values, errors };
}
