import { loadPyodide } from 'pyodide';
import { parseRow, symbolNames, toSympy, type Node } from '@core/expr';
import { createEngine, type PyodideLike } from '../../../src/cas/engine';
import type { CasOps, CasResults } from '../../../src/cas/protocol';

let cached: ReturnType<typeof createEngine> | undefined;

/** One Pyodide + SymPy per test file (loading takes a few seconds). */
export function engine() {
  cached ??= loadPyodide().then((py) => createEngine(py as unknown as PyodideLike));
  return cached;
}

let seq = 0;
export async function cas<K extends keyof CasOps>(op: K, args: CasOps[K]): Promise<CasResults[K]> {
  const e = await engine();
  const r = e.run({ seq: ++seq, op, args });
  if (!r.ok) throw new Error(r.error);
  return r.result as CasResults[K];
}

/** Our expression syntax → SymPy text + the symbols it uses. */
export function sy(src: string): { text: string; symbols: string[] } {
  const r = parseRow(src);
  if (!r.ok) throw new Error(r.error.message);
  const n = r.value.clauses[0] as Node;
  return { text: toSympy(n), symbols: [...symbolNames(n)] };
}

export const syms = (...srcs: string[]) => [...new Set(srcs.flatMap((s) => sy(s).symbols))];
