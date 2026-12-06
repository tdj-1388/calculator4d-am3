import { WorkerClient, type WorkerLike } from '../render/common/workerClient';
import type { CasOp, CasOps, CasReply, CasRequest, CasResults } from './protocol';

export type CasStatus = 'idle' | 'loading' | 'ready' | 'busy' | 'error';

export type CasOutcome<K extends CasOp> =
  { ok: true; result: CasResults[K]; ms: number; cached: boolean } | { ok: false; error: string };

export interface CasClientOptions {
  /** Worker factory (the browser worker by default; tests inject a fake). */
  make?: () => WorkerLike;
  /** Per-call timeout, ms (default 10 s). On timeout the worker is killed and restarted. */
  timeoutMs?: number;
  /** First load of Pyodide + SymPy, ms (default 120 s). */
  initTimeoutMs?: number;
  onStatus?: (s: CasStatus, detail?: string) => void;
  /** Max cached results (default 200). */
  cacheSize?: number;
}

const defaultWorker = (): WorkerLike =>
  new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;

/**
 * Typed, queued access to the CAS worker: lazy start, per-call timeout with kill + restart, results
 * cached by request (exact results never change), identical in-flight calls shared.
 * A result is *never* invented: failures come back as `{ok:false, error}` and the caller must show a
 * declared numeric fallback or the error (CLAUDE.md rule 4).
 */
export class CasClient {
  private wc: WorkerClient<CasRequest, CasReply>;
  private ready = false;
  private initPromise: Promise<boolean> | null = null;
  private inFlight = new Map<string, Promise<CasOutcome<CasOp>>>();
  private cache = new Map<string, { result: unknown; ms: number }>();
  private status: CasStatus = 'idle';
  private active = 0;
  private readonly timeoutMs: number;
  private readonly initTimeoutMs: number;
  private readonly cacheSize: number;

  constructor(private readonly opts: CasClientOptions = {}) {
    this.timeoutMs = opts.timeoutMs ?? 10_000;
    this.initTimeoutMs = opts.initTimeoutMs ?? 120_000;
    this.cacheSize = opts.cacheSize ?? 200;
    this.wc = new WorkerClient<CasRequest, CasReply>(opts.make ?? defaultWorker, {
      latestOnly: false,
      timeoutMs: this.timeoutMs,
      onEvent: (d) => {
        const ev = d as { type?: string; state?: string };
        if (ev.type === 'status' && ev.state === 'loading') this.set('loading');
      },
      onFailure: (reason) => {
        // the worker was restarted: Pyodide must be loaded again on the next call
        this.ready = false;
        this.initPromise = null;
        this.set('error', reason);
      },
    });
  }

  getStatus(): CasStatus {
    return this.status;
  }

  private set(s: CasStatus, detail?: string) {
    this.status = s;
    this.opts.onStatus?.(s, detail);
  }

  /** Loads Pyodide + SymPy (idempotent). Resolves `false` on failure. */
  init(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    this.initPromise ??= (async () => {
      this.set('loading');
      const r = await this.wc.request({ seq: this.wc.nextSeq(), op: 'init' }, this.initTimeoutMs);
      if (r?.ok) {
        this.ready = true;
        this.set('ready');
        return true;
      }
      this.initPromise = null;
      if (this.status !== 'error')
        this.set('error', r?.error ?? 'Caricamento del CAS non riuscito');
      return false;
    })();
    return this.initPromise;
  }

  async call<K extends CasOp>(op: K, args: CasOps[K]): Promise<CasOutcome<K>> {
    const key = `${op}\u0000${JSON.stringify(args)}`;
    const hit = this.cache.get(key);
    if (hit) {
      this.cache.delete(key); // refresh LRU order
      this.cache.set(key, hit);
      return { ok: true, result: hit.result as CasResults[K], ms: 0, cached: true };
    }
    const running = this.inFlight.get(key);
    if (running) return running as Promise<CasOutcome<K>>;
    const p = this.run(op, args, key);
    this.inFlight.set(key, p as Promise<CasOutcome<CasOp>>);
    void p.finally(() => this.inFlight.delete(key));
    return p;
  }

  private async run<K extends CasOp>(op: K, args: CasOps[K], key: string): Promise<CasOutcome<K>> {
    if (!(await this.init()))
      return { ok: false, error: 'CAS non disponibile (caricamento non riuscito)' };
    this.active++;
    this.set('busy');
    try {
      const r = await this.wc.request({ seq: this.wc.nextSeq(), op, args });
      if (!r)
        return { ok: false, error: 'Calcolo simbolico interrotto (tempo scaduto o annullato)' };
      if (!r.ok) return { ok: false, error: r.error ?? 'Errore sconosciuto' };
      this.cache.set(key, { result: r.result, ms: r.ms });
      if (this.cache.size > this.cacheSize)
        this.cache.delete(this.cache.keys().next().value as string);
      return { ok: true, result: r.result as CasResults[K], ms: r.ms, cached: false };
    } finally {
      this.active--;
      if (this.active === 0 && this.ready) this.set('ready');
    }
  }

  /** Cancels everything in flight (kills the worker; it restarts on the next call). */
  cancel() {
    this.wc.restart();
    this.ready = false;
    this.initPromise = null;
    this.set('idle');
  }

  dispose() {
    this.wc.dispose();
  }
}
