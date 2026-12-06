/// CAS worker: loads Pyodide + SymPy lazily (from the CDN, on the first `init`) and answers requests in order.
import { createEngine, type PyodideLike } from './engine';
import type { CasReply, CasRequest } from './protocol';
import { PYODIDE_BASE } from './version';

const ctx = self as unknown as { postMessage(m: unknown): void };
let booting: ReturnType<typeof createEngine> | undefined;

function boot() {
  booting ??= (async () => {
    ctx.postMessage({ type: 'status', state: 'loading' });
    const mod = (await import(/* @vite-ignore */ `${PYODIDE_BASE}pyodide.mjs`)) as {
      loadPyodide(opts: { indexURL: string }): Promise<PyodideLike>;
    };
    const py = await mod.loadPyodide({ indexURL: PYODIDE_BASE });
    const engine = await createEngine(py);
    ctx.postMessage({ type: 'status', state: 'ready' });
    return engine;
  })();
  return booting;
}

self.onmessage = async (e: MessageEvent<CasRequest>) => {
  const req = e.data;
  try {
    const engine = await boot();
    ctx.postMessage(engine.run(req));
  } catch (err) {
    const reply: CasReply & { error: string } = {
      seq: req.seq,
      ok: false,
      error: `CAS non disponibile: ${(err as Error).message}`,
      ms: 0,
    };
    booting = undefined; // allow a retry (e.g. network came back)
    ctx.postMessage(reply);
  }
};
