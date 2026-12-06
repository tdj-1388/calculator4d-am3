import { compileScalar, inlineCalls, type FnDef, type Node, type ScalarFn } from '@core/expr';
import type { Range } from '@core/objects';

/** Shared by the 2D and 3D scene builders: compilation context and small AST helpers. */
export interface CompileCtx {
  defs: Map<string, FnDef>;
  paramNames: string[];
  paramValues: number[];
}

export class RowError extends Error {}

export const dummy = [0, 0] as const;
export const sym = (name: string): Node => ({ type: 'Sym', name, span: dummy });
export const sub = (a: Node, b: Node): Node => ({
  type: 'BinOp',
  op: '-',
  left: a,
  right: b,
  span: dummy,
});

export function inline(n: Node, c: CompileCtx): Node {
  try {
    return inlineCalls(n, c.defs);
  } catch (e) {
    throw new RowError((e as Error).message);
  }
}

export function compile(n: Node, vars: string[], c: CompileCtx): ScalarFn {
  const r = compileScalar(inline(n, c), { vars, params: c.paramNames });
  if (!r.ok) throw new RowError(r.error.message);
  return r.value;
}

export function fn1(n: Node, name: string, c: CompileCtx): (t: number) => number {
  const f = compile(n, [name], c);
  const v = [0];
  return (t) => {
    v[0] = t;
    return f(v, c.paramValues);
  };
}

export function constValue(n: Node, c: CompileCtx): number {
  try {
    return fn1(n, '_', c)(0);
  } catch {
    return NaN;
  }
}

/** Parameter interval from the row's range clauses, intersected with `def`. */
export function rangeFor(
  ranges: Range[],
  name: string,
  def: [number, number],
  c: CompileCtx,
  /**
   * `clip`: the user's bounds are intersected with `def` (e.g. a graph is limited to the view).
   * `default`: `def` only fills in a missing bound; explicit bounds win (parameter intervals).
   */
  mode: 'clip' | 'default' = 'clip',
): [number, number] {
  let [lo, hi] = def;
  let userLo = -Infinity;
  let userHi = Infinity;
  for (const r of ranges) {
    if (r.variable !== name) continue;
    if (r.lo) {
      const v = constValue(r.lo, c);
      if (Number.isFinite(v)) userLo = Math.max(userLo, v);
    }
    if (r.hi) {
      const v = constValue(r.hi, c);
      if (Number.isFinite(v)) userHi = Math.min(userHi, v);
    }
  }
  if (mode === 'clip') return [Math.max(lo, userLo), Math.min(hi, userHi)];
  if (Number.isFinite(userLo)) lo = userLo;
  if (Number.isFinite(userHi)) hi = userHi;
  return [lo, hi];
}

/** Atomic comparisons of a (possibly chained) relation as `d ⋈ 0` with d = lhs − rhs. */
export interface Atom {
  /** lhs − rhs */
  d: Node;
  op: '<' | '<=' | '>' | '>=';
  l: Node;
  r: Node;
}
export function atoms(clauses: Node[]): Atom[] {
  const out: Atom[] = [];
  for (const cl of clauses) {
    if (cl.type !== 'Relation') continue;
    cl.ops.forEach((op, i) => {
      if (op !== '=') {
        const l = cl.operands[i] as Node;
        const r = cl.operands[i + 1] as Node;
        out.push({ d: sub(l, r), op, l, r });
      }
    });
  }
  return out;
}
