import { afterEach, describe, expect, it, vi } from 'vitest';
import { CasClient, type CasStatus } from '../../../src/cas/client';
import type { WorkerLike } from '../../../src/render/common/workerClient';
import type { CasRequest } from '../../../src/cas/protocol';
import { PYODIDE_VERSION } from '../../../src/cas/version';
import pkg from '../../../package.json';

class FakeCasWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  onmessageerror: WorkerLike['onmessageerror'] = null;
  terminated = false;
  constructor(private readonly handle: (w: FakeCasWorker, r: CasRequest) => void) {}
  postMessage(m: unknown) {
    this.handle(this, m as CasRequest);
  }
  terminate() {
    this.terminated = true;
  }
  send(data: unknown) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

afterEach(() => vi.useRealTimers());

/** Worker that "loads" on init and answers `echo` with the expression it was given. */
const goodHandler = (w: FakeCasWorker, r: CasRequest) => {
  if (r.op === 'init') w.send({ seq: r.seq, ok: true, ms: 1 });
  else
    w.send({
      seq: r.seq,
      ok: true,
      result: { str: (r.args as { expr: string }).expr, latex: '' },
      ms: 2,
    });
};

function setup(handlers: ((w: FakeCasWorker, r: CasRequest) => void)[], timeoutMs = 1000) {
  const workers: FakeCasWorker[] = [];
  const statuses: CasStatus[] = [];
  const client = new CasClient({
    make: () => {
      const w = new FakeCasWorker(handlers[Math.min(workers.length, handlers.length - 1)]!);
      workers.push(w);
      return w;
    },
    timeoutMs,
    initTimeoutMs: 5000,
    onStatus: (s) => statuses.push(s),
  });
  return { client, workers, statuses };
}

const args = (expr: string) => ({ expr, symbols: ['x'] });

describe('CasClient', () => {
  it('uses the same Pyodide version as the Node test dependency', () => {
    expect(pkg.devDependencies.pyodide.replace(/^[\^~]/, '')).toBe(PYODIDE_VERSION);
  });

  it('loads lazily on the first call, then answers; status goes loading → ready', async () => {
    const { client, statuses } = setup([goodHandler]);
    expect(client.getStatus()).toBe('idle');
    const r = await client.call('echo', args('x+1'));
    expect(r).toMatchObject({ ok: true, cached: false });
    expect(statuses[0]).toBe('loading');
    expect(statuses.at(-1)).toBe('ready');
  });

  it('caches results by request and shares identical in-flight calls', async () => {
    let calls = 0;
    const { client } = setup([
      (w, r) => {
        if (r.op !== 'init') calls++;
        goodHandler(w, r);
      },
    ]);
    const [a, b] = await Promise.all([
      client.call('echo', args('x')),
      client.call('echo', args('x')),
    ]);
    expect(a.ok && b.ok).toBe(true);
    const c = await client.call('echo', args('x'));
    expect(c).toMatchObject({ ok: true, cached: true });
    expect(calls).toBe(1);
  });

  it('delivers every concurrent request (no "latest only" dropping)', async () => {
    const { client } = setup([goodHandler]);
    const rs = await Promise.all(['a', 'b', 'c'].map((e) => client.call('echo', args(e))));
    expect(rs.every((r) => r.ok)).toBe(true);
  });

  it('a call that never answers times out, the worker is killed and the next call reloads and works', async () => {
    vi.useFakeTimers();
    const { client, workers, statuses } = setup(
      [
        (w, r) => {
          if (r.op === 'init') w.send({ seq: r.seq, ok: true, ms: 1 });
          // calls: no answer
        },
        goodHandler,
      ],
      500,
    );
    const p = client.call('echo', args('hang'));
    await vi.advanceTimersByTimeAsync(600);
    const r = await p;
    expect(r.ok).toBe(false);
    expect(workers[0]!.terminated).toBe(true);
    expect(statuses).toContain('error');
    const again = await client.call('echo', args('fine'));
    expect(again.ok).toBe(true);
  });

  it('a Python-side error is returned as an error, never as a result', async () => {
    const { client } = setup([
      (w, r) =>
        r.op === 'init'
          ? w.send({ seq: r.seq, ok: true, ms: 1 })
          : w.send({ seq: r.seq, ok: false, error: 'ValueError: no', ms: 1 }),
    ]);
    expect(await client.call('echo', args('x'))).toEqual({ ok: false, error: 'ValueError: no' });
  });

  it('a failed load (offline) is reported and retried on the next call', async () => {
    let n = 0;
    const { client } = setup([
      (w, r) => {
        if (r.op === 'init' && n++ === 0)
          w.send({ seq: r.seq, ok: false, error: 'CAS non disponibile: offline', ms: 0 });
        else goodHandler(w, r);
      },
    ]);
    const first = await client.call('echo', args('x'));
    expect(first.ok).toBe(false);
    expect(client.getStatus()).toBe('error');
    expect((await client.call('echo', args('x'))).ok).toBe(true);
  });
});
