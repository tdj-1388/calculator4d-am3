/** Minimal worker surface (so tests can inject a fake). */
export interface WorkerLike {
  postMessage(message: unknown): void;
  terminate(): void;
  onmessage: ((e: MessageEvent) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  onmessageerror: ((e: MessageEvent) => void) | null;
}

export interface WorkerClientOptions {
  /** Per-request timeout in ms (default 30 s). On timeout the worker is terminated and restarted. */
  timeoutMs?: number;
  /** Called when a request fails (worker error, bad message, timeout) with a user-facing reason. */
  onFailure?: (reason: string) => void;
  /**
   * `true` (default, geometry): only the newest request is delivered, older ones resolve to `null`.
   * `false` (CAS): every request is delivered, in order.
   */
  latestOnly?: boolean;
  /** Messages without a `seq` (status events such as «CAS caricato»). */
  onEvent?: (data: unknown) => void;
}

/** Replies of a worker may carry an error string instead of a result. */
export type WithError<T> = T & { error?: string };

/**
 * Main-thread side of a worker. Each request gets a sequence number; a reply is delivered only if no
 * newer request has been issued since (stale replies resolve to `null`). Every request settles:
 * worker errors, malformed messages and timeouts resolve to `null`, report through `onFailure`, and
 * restart the worker, so a failure can never wedge the caller.
 */
export class WorkerClient<Req extends { seq: number }, Res extends { seq: number }> {
  private worker: WorkerLike;
  private latest = 0;
  private pending = new Map<
    number,
    { resolve: (r: Res | null) => void; timer: ReturnType<typeof setTimeout> }
  >();
  private readonly timeoutMs: number;
  private readonly onFailure: ((reason: string) => void) | undefined;
  private readonly latestOnly: boolean;
  private readonly onEvent: ((data: unknown) => void) | undefined;

  constructor(
    private readonly make: () => WorkerLike,
    opts: WorkerClientOptions = {},
  ) {
    this.timeoutMs = opts.timeoutMs ?? 30_000;
    this.onFailure = opts.onFailure;
    this.latestOnly = opts.latestOnly ?? true;
    this.onEvent = opts.onEvent;
    this.worker = this.spawn();
  }

  private spawn(): WorkerLike {
    const w = this.make();
    w.onmessage = (e: MessageEvent) => {
      const res = e.data as WithError<Res>;
      if (res?.seq === undefined) {
        this.onEvent?.(e.data);
        return;
      }
      const p = this.pending.get(res.seq);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(res.seq);
      // `{seq, error}` = the worker itself failed; replies carrying their own `ok` flag (CAS) are results
      if (res.error && typeof (res as { ok?: unknown }).ok !== 'boolean') {
        this.onFailure?.(res.error);
        p.resolve(null);
      } else p.resolve(!this.latestOnly || res.seq === this.latest ? res : null);
    };
    w.onerror = (e: ErrorEvent) => this.fail(`Errore nel worker: ${e.message || 'sconosciuto'}`);
    w.onmessageerror = () => this.fail('Messaggio del worker non leggibile');
    return w;
  }

  /** Settles everything in flight and replaces the worker. */
  private fail(reason: string) {
    this.onFailure?.(reason);
    this.restart();
  }

  restart() {
    this.worker.terminate();
    this.settleAll();
    this.worker = this.spawn();
  }

  private settleAll() {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.resolve(null);
    }
    this.pending.clear();
  }

  nextSeq(): number {
    return ++this.latest;
  }

  request(req: Req, timeoutMs = this.timeoutMs): Promise<Res | null> {
    // older pending requests will never be delivered
    for (const [seq, p] of this.latestOnly ? this.pending : []) {
      if (seq < req.seq) {
        clearTimeout(p.timer);
        p.resolve(null);
        this.pending.delete(seq);
      }
    }
    return new Promise((resolve) => {
      const timer = setTimeout(
        () =>
          this.fail(`Calcolo interrotto: nessuna risposta entro ${Math.round(timeoutMs / 1000)} s`),
        timeoutMs,
      );
      this.pending.set(req.seq, { resolve, timer });
      this.worker.postMessage(req);
    });
  }

  dispose() {
    this.worker.terminate();
    this.settleAll();
  }
}
