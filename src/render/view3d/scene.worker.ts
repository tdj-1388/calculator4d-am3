/// 3D geometry worker: thin adapter over the pure `buildScene3`.
import { buildScene3 } from './scene';
import { transferList3, type SceneRequest3 } from './protocol';

const ctx = self as unknown as { postMessage(m: unknown, transfer: Transferable[]): void };

self.onmessage = (e: MessageEvent<SceneRequest3>) => {
  try {
    const res = buildScene3(e.data);
    ctx.postMessage(res, transferList3(res));
  } catch (err) {
    // never leave the request unanswered: the client would wait until its timeout
    ctx.postMessage(
      { seq: e.data.seq, error: `Calcolo non riuscito: ${(err as Error).message}` },
      [],
    );
  }
};
