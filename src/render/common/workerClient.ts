/**
 * Main-thread side of a geometry worker. Each request gets a sequence number; a reply is delivered
 * only if no newer request has been issued since (stale replies resolve to `null`).
 */
export class WorkerClient<Req extends { seq: number }, Res extends { seq: number }> {
  private worker: Worker;
  private latest = 0;
  private pending = new Map<number, (r: Res | null) => void>();

  constructor(make: () => Worker) {
    this.worker = make();
    this.worker.onmessage = (e: MessageEvent<Res>) => {
      const res = e.data;
      const resolve = this.pending.get(res.seq);
      this.pending.delete(res.seq);
      resolve?.(res.seq === this.latest ? res : null);
    };
  }

  nextSeq(): number {
    return ++this.latest;
  }

  request(req: Req): Promise<Res | null> {
    // older pending requests will never be delivered
    for (const [seq, resolve] of this.pending) {
      if (seq < req.seq) {
        resolve(null);
        this.pending.delete(seq);
      }
    }
    return new Promise((resolve) => {
      this.pending.set(req.seq, resolve);
      this.worker.postMessage(req);
    });
  }

  dispose() {
    this.worker.terminate();
    for (const resolve of this.pending.values()) resolve(null);
    this.pending.clear();
  }
}
