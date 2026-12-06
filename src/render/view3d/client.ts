import { WorkerClient } from '../common/workerClient';
import type { SceneRequest3, SceneResult3 } from './protocol';

export class SceneClient3 extends WorkerClient<SceneRequest3, SceneResult3> {
  constructor() {
    super(() => new Worker(new URL('./scene.worker.ts', import.meta.url), { type: 'module' }));
  }
}
