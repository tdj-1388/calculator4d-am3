import apiSource from './python/api.py?raw';
import type { CasReply, CasRequest } from './protocol';

/** The part of a Pyodide instance the engine needs (also satisfied by the Node `pyodide` package). */
export interface PyodideLike {
  loadPackage(names: string | string[]): Promise<unknown>;
  runPython(code: string, options?: { globals?: unknown }): unknown;
  globals: { get(name: string): unknown };
}

/**
 * Runs CAS requests on a loaded Pyodide. Platform independent: the browser worker and the Node tests
 * use the same code and the same Python module.
 */
export async function createEngine(py: PyodideLike) {
  await py.loadPackage('sympy');
  py.runPython(apiSource);
  const call = py.globals.get('call') as (json: string) => string;
  return {
    run(req: CasRequest): CasReply {
      const t0 = performance.now();
      if (req.op === 'init') return { seq: req.seq, ok: true, ms: performance.now() - t0 };
      const raw = JSON.parse(call(JSON.stringify({ op: req.op, args: req.args }))) as {
        ok: boolean;
        result?: unknown;
        error?: string;
      };
      const ms = performance.now() - t0;
      return raw.ok
        ? { seq: req.seq, ok: true, result: raw.result, ms }
        : { seq: req.seq, ok: false, error: raw.error ?? 'Errore sconosciuto', ms };
    },
  };
}
