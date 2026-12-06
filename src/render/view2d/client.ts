import type { SceneRequest, SceneResult } from './protocol';

/**
 * Main-thread side of the geometry worker. Each request gets a sequence number; a reply is delivered
 * only if no newer request has been issued since (stale replies resolve to `null`).
 */
export class SceneClient {
  private worker: Worker;
  private latest = 0;
  private pending = new Map<number, (r: SceneResult | null) => void>();

  constructor() {
    this.worker = new Worker(new URL('./scene.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<SceneResult>) => {
      const res = e.data;
      const resolve = this.pending.get(res.seq);
      this.pending.delete(res.seq);
      resolve?.(res.seq === this.latest ? res : null);
    };
  }

  nextSeq(): number {
    return ++this.latest;
  }

  request(req: SceneRequest): Promise<SceneResult | null> {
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
