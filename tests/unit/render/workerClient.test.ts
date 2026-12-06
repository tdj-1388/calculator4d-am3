import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkerClient, type WorkerLike } from '../../../src/render/common/workerClient';

interface Req {
  seq: number;
}
interface Res {
  seq: number;
  value?: number;
  error?: string;
}

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  onmessageerror: WorkerLike['onmessageerror'] = null;
  terminated = false;
  constructor(public behaviour: (w: FakeWorker, req: Req) => void) {}
  postMessage(m: unknown) {
    this.behaviour(this, m as Req);
  }
  terminate() {
    this.terminated = true;
  }
  reply(r: Res) {
    this.onmessage?.({ data: r } as MessageEvent);
  }
}

afterEach(() => vi.useRealTimers());

function make(
  behaviours: ((w: FakeWorker, r: Req) => void)[],
  failures: string[] = [],
  timeoutMs = 1000,
) {
  const workers: FakeWorker[] = [];
  const client = new WorkerClient<Req, Res>(
    () => {
      const w = new FakeWorker(behaviours[Math.min(workers.length, behaviours.length - 1)]!);
      workers.push(w);
      return w;
    },
    { timeoutMs, onFailure: (r) => failures.push(r) },
  );
  return { client, workers, failures };
}

const echo = (w: FakeWorker, r: Req) => w.reply({ seq: r.seq, value: r.seq * 2 });

describe('WorkerClient', () => {
  it('delivers the reply of the latest request and drops stale ones', async () => {
    const held: Req[] = [];
    const { client, workers } = make([(_w, r) => void held.push(r)]);
    const a = client.request({ seq: client.nextSeq() });
    const b = client.request({ seq: client.nextSeq() });
    expect(await a).toBeNull(); // superseded
    workers[0]!.reply({ seq: 2, value: 4 });
    expect((await b)?.value).toBe(4);
  });

  it('a worker that throws settles the request, reports it and restarts with a working worker', async () => {
    const failures: string[] = [];
    const { client, workers } = make(
      [(w) => void w.onerror?.({ message: 'boom' } as ErrorEvent), echo],
      failures,
    );
    expect(await client.request({ seq: client.nextSeq() })).toBeNull();
    expect(failures[0]).toMatch(/boom/);
    expect(workers[0]!.terminated).toBe(true);
    expect(workers).toHaveLength(2);
    expect((await client.request({ seq: client.nextSeq() }))?.value).toBe(4);
  });

  it('an error reply (caught exception in the worker) resolves to null and is reported', async () => {
    const failures: string[] = [];
    const { client } = make(
      [(w, r) => w.reply({ seq: r.seq, error: 'Calcolo non riuscito: x' }), echo],
      failures,
    );
    expect(await client.request({ seq: client.nextSeq() })).toBeNull();
    expect(failures).toEqual(['Calcolo non riuscito: x']);
  });

  it('a worker that never answers is terminated after the timeout and the next request works', async () => {
    vi.useFakeTimers();
    const failures: string[] = [];
    const { client, workers } = make([() => undefined, echo], failures, 500);
    const p = client.request({ seq: client.nextSeq() });
    await vi.advanceTimersByTimeAsync(501);
    expect(await p).toBeNull();
    expect(failures[0]).toMatch(/nessuna risposta/);
    expect(workers[0]!.terminated).toBe(true);
    expect((await client.request({ seq: client.nextSeq() }))?.value).toBe(4);
  });

  it('dispose settles pending requests', async () => {
    const { client } = make([() => undefined]);
    const p = client.request({ seq: client.nextSeq() });
    client.dispose();
    expect(await p).toBeNull();
  });
});
