import { WorkerClient, type WorkerClientOptions } from '../common/workerClient';
import type { SceneRequest, SceneResult } from './protocol';

export class SceneClient extends WorkerClient<SceneRequest, SceneResult> {
  constructor(opts?: WorkerClientOptions) {
    super(
      () => new Worker(new URL('./scene.worker.ts', import.meta.url), { type: 'module' }),
      opts,
    );
  }
}
