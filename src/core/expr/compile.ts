import type { Node, ParseError, Result } from './ast';
import { constFold } from './build';
import { inlineCalls, InlineError, type FnDef } from './inline';
import { BUILTIN_FUNCTIONS } from './symbols';

/**
 * AST -> JS compiler.
 *
 * Safety: the generated source is built ONLY from validated nodes. Identifiers are never taken from
 * user text: variables become `v[i]`, parameters `p[j]`, functions `m.<whitelisted name>`.
 * Semantics are real-valued: out-of-domain inputs give NaN, never throw.
 *
 * Call signature (fixed, allocation-free for the render loop):
 *   scalar: (v, p) => number            vector: (v, p, out) => void
 * where `v` holds the values of `spec.vars` in order and `p` those of `spec.params`.
 */
export interface CompileSpec {
  vars: readonly string[];
  params: readonly string[];
  defs?: ReadonlyMap<string, FnDef>;
}

export type Values = ArrayLike<number>;
export type ScalarFn = (v: Values, p: Values) => number;
export type VectorFn = (v: Values, p: Values, out: Float64Array | number[]) => void;

/** Real p-th power of x^(p/q) for odd q: real root also for negative x (x^(1/3), x^(2/3), ...). */
function rpow(x: number, p: number, q: number): number {
  if (x < 0) {
    const r = Math.pow(-x, p / q);
    return p & 1 ? -r : r;
  }
  return Math.pow(x, p / q);
}

const MATH = {
  PI: Math.PI,
  E: Math.E,
  pow: Math.pow,
  rpow,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  cot: (x: number) => 1 / Math.tan(x),
  sec: (x: number) => 1 / Math.cos(x),
  csc: (x: number) => 1 / Math.sin(x),
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  exp: Math.exp,
  ln: Math.log,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  sign: Math.sign,
  atan2: Math.atan2,
  min: Math.min,
  max: Math.max,
};
const ALIAS: Record<string, keyof typeof MATH> = {
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan',
  log: 'ln',
};

class CompileError extends Error {
  constructor(
    message: string,
    public node: Node,
  ) {
    super(message);
  }
}

/** Smallest-denominator rational p/q within 1e-12 of v (q <= 99), or undefined. */
export function rationalize(v: number): [number, number] | undefined {
  if (!Number.isFinite(v)) return undefined;
  for (let q = 1; q <= 99; q++) {
    const p = Math.round(v * q);
    if (Math.abs(p / q - v) < 1e-12) return [p, q];
  }
  return undefined;
}

function gen(n: Node, vars: readonly string[], params: readonly string[]): string {
  const g = (m: Node) => gen(m, vars, params);
  switch (n.type) {
    case 'Num':
      return n.value < 0 ? `(${n.value})` : String(n.value);
    case 'Sym': {
      if (n.name === 'pi') return 'm.PI';
      if (n.name === 'e') return 'm.E';
      const vi = vars.indexOf(n.name);
      if (vi >= 0) return `v[${vi}]`;
      const pi = params.indexOf(n.name);
      if (pi >= 0) return `p[${pi}]`;
      throw new CompileError(`Simbolo sconosciuto «${n.name}»`, n);
    }
    case 'UnOp':
      return `(-${g(n.arg)})`;
    case 'BinOp': {
      if (n.op !== '^') return `(${g(n.left)}${n.op}${g(n.right)})`;
      const k = constFold(n.right);
      const r = k === undefined ? undefined : rationalize(k);
      if (r && r[1] > 1 && r[1] % 2 === 1) return `m.rpow(${g(n.left)},${r[0]},${r[1]})`;
      return `m.pow(${g(n.left)},${g(n.right)})`;
    }
    case 'Call': {
      const arity = BUILTIN_FUNCTIONS.get(n.fn);
      if (!arity) throw new CompileError(`Funzione sconosciuta «${n.fn}»`, n);
      if (n.args.length < arity[0] || n.args.length > arity[1]) {
        throw new CompileError(
          `«${n.fn}» richiede ${arity[0]} argomento/i, ne ha ${n.args.length}`,
          n,
        );
      }
      const name = ALIAS[n.fn] ?? n.fn;
      return `m.${name}(${n.args.map(g).join(',')})`;
    }
    case 'Tuple':
      throw new CompileError('Una tupla non è un valore scalare', n);
    case 'Derivative':
      throw new CompileError('Le derivate con apice non sono valutabili qui', n);
    case 'Relation':
    case 'System':
      throw new CompileError('Una relazione non è un valore numerico', n);
  }
}

function run<T>(
  node: Node,
  spec: CompileSpec,
  build: (expand: (m: Node) => string) => string,
): Result<T> {
  try {
    const expand = (m: Node) =>
      gen(spec.defs ? inlineCalls(m, spec.defs) : m, spec.vars, spec.params);
    const body = build(expand);
    // source built only from validated AST nodes (never from raw user text)
    const fn = new Function('m', `return function(v,p,out){${body}}`)(MATH) as T;
    return { ok: true, value: fn };
  } catch (e) {
    if (e instanceof CompileError) {
      const error: ParseError = { message: e.message, span: e.node.span };
      return { ok: false, error };
    }
    if (e instanceof InlineError)
      return { ok: false, error: { message: e.message, span: node.span } };
    throw e;
  }
}

export function compileScalar(node: Node, spec: CompileSpec): Result<ScalarFn> {
  return run<ScalarFn>(node, spec, (x) => `return ${x(node)};`);
}

/** Compiles components (e.g. tuple items or gradient entries) into one vector-valued function. */
export function compileVector(items: readonly Node[], spec: CompileSpec): Result<VectorFn> {
  return run<VectorFn>(items[0] ?? ({ type: 'Num', value: 0, span: [0, 0] } as Node), spec, (x) =>
    items.map((it, i) => `out[${i}]=${x(it)};`).join(''),
  );
}

/** Convenience for tests and one-off evaluation: evaluates `node` with named values. */
export function evaluate(
  node: Node,
  env: Record<string, number> = {},
  defs?: ReadonlyMap<string, FnDef>,
): number {
  const names = Object.keys(env);
  const spec: CompileSpec = defs ? { vars: names, params: [], defs } : { vars: names, params: [] };
  const r = compileScalar(node, spec);
  if (!r.ok) throw new Error(r.error.message);
  return r.value(
    names.map((k) => env[k] as number),
    [],
  );
}
