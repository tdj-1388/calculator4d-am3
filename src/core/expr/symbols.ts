/** Symbol tables shared by tokenizer, parser, inference and compiler. */

/** Built-in functions with allowed arities [min, max]. */
export const BUILTIN_FUNCTIONS: ReadonlyMap<string, readonly [number, number]> = new Map([
  ['sin', [1, 1]],
  ['cos', [1, 1]],
  ['tan', [1, 1]],
  ['cot', [1, 1]],
  ['sec', [1, 1]],
  ['csc', [1, 1]],
  ['sinh', [1, 1]],
  ['cosh', [1, 1]],
  ['tanh', [1, 1]],
  ['asin', [1, 1]],
  ['acos', [1, 1]],
  ['atan', [1, 1]],
  ['arcsin', [1, 1]],
  ['arccos', [1, 1]],
  ['arctan', [1, 1]],
  ['exp', [1, 1]],
  ['ln', [1, 1]],
  ['log', [1, 1]], // natural logarithm, as in the course
  ['sqrt', [1, 1]],
  ['cbrt', [1, 1]],
  ['abs', [1, 1]],
  ['sign', [1, 1]],
  ['atan2', [2, 2]],
  ['min', [2, 2]],
  ['max', [2, 2]],
]);

/** Constants: not assignable, not sliders. */
export const CONSTANTS: ReadonlySet<string> = new Set(['pi', 'e']);

/** Spelled-out Greek letters recognised as a single symbol (also typed as unicode). */
export const GREEK_WORDS: readonly string[] = [
  'theta',
  'rho',
  'phi',
  'alpha',
  'beta',
  'gamma',
  'delta',
  'epsilon',
  'lambda',
  'omega',
  'sigma',
];

export const GREEK_UNICODE: Readonly<Record<string, string>> = {
  π: 'pi',
  θ: 'theta',
  ρ: 'rho',
  φ: 'phi',
  α: 'alpha',
  β: 'beta',
  γ: 'gamma',
  δ: 'delta',
  ε: 'epsilon',
  λ: 'lambda',
  ω: 'omega',
  σ: 'sigma',
};

/** Reserved variables: never callable, never sliders. `T` is the global time, `t` a parameter. */
export const RESERVED_VARS: ReadonlySet<string> = new Set([
  'x',
  'y',
  'z',
  't',
  'u',
  'v',
  'T',
  'theta',
  'rho',
  'phi',
]);

/** Context for parsing a row: names of user-defined functions (from `f(x,y)=...` rows). */
export interface ParseContext {
  functions: ReadonlySet<string>;
}

export const EMPTY_CONTEXT: ParseContext = { functions: new Set() };

export function isFunctionName(name: string, ctx: ParseContext): boolean {
  return BUILTIN_FUNCTIONS.has(name) || ctx.functions.has(name);
}

const DEF_RE = /^\s*([A-Za-z]+)\s*\(\s*([A-Za-z]+(?:\s*,\s*[A-Za-z]+)*)\s*\)\s*=(?!=)/;

/**
 * First pass over all rows: collects user function names from rows of the form
 * `f(x,y)=...`. Reserved variables and built-ins are never collected.
 */
export function collectUserFunctions(sources: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const raw of sources) {
    // γ(t)=… defines the function `gamma`: map Greek letters to their names first
    const s = raw.replace(/[πθρφαβγδελωσ]/g, (c) => GREEK_UNICODE[c] ?? c);
    const m = DEF_RE.exec(s);
    const name = m?.[1];
    if (name && !RESERVED_VARS.has(name) && !CONSTANTS.has(name) && !BUILTIN_FUNCTIONS.has(name)) {
      out.add(name);
    }
  }
  return out;
}
