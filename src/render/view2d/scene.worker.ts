/// Geometry worker: a thin adapter over the pure `buildScene` (so the logic is unit-tested in Node).
import { buildScene } from './scene';
import { transferList, type SceneRequest } from './protocol';

const ctx = self as unknown as { postMessage(m: unknown, transfer: Transferable[]): void };

self.onmessage = (e: MessageEvent<SceneRequest>) => {
  const res = buildScene(e.data);
  ctx.postMessage(res, transferList(res));
};
