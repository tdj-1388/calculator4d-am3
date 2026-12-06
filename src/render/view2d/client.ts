import { WorkerClient } from '../common/workerClient';
import type { SceneRequest, SceneResult } from './protocol';

export class SceneClient extends WorkerClient<SceneRequest, SceneResult> {
  constructor() {
    super(() => new Worker(new URL('./scene.worker.ts', import.meta.url), { type: 'module' }));
  }
}
