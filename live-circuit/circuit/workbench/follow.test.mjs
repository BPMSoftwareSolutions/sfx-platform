// A run the person's word starts is followed to its end (runs.js started). The host declares the run stream it serves (sfx-api
// open-api-run-stream): it can end before the run does, at its session check or with its connection, and is followed again after
// the last cursor it carried; a run the host does not hold is answered with an end frame naming the state the run store holds. After
// a live end, the run's document holds no state until the estate stores the run's completion (the CLI's "the estate has not returned
// the stored result"). Generation 30's publication completed while the page, having lost its stream, read that document once and
// told the person it did not publish.
import test from 'node:test';
import assert from 'node:assert/strict';
import { started } from './js/runs.js';

const RUN = 'b6db5e23-db46-be5b-e604-855ee95dbf6b', AT = `/workspace/runs/${RUN}`;
const event = (/** @type {string} */ kind, /** @type {number} */ cursor, payload = {}) => [kind, { kind, cursor, payload }];

/**
 * A host that admits RUN and serves its streams in turn: each one delivers its frames, then closes, or ends with `fails`.
 * @param {{ streams: { frames: any[], fails?: Error }[], documents?: any[], output?: any }} host
 */
function hosted({ streams, documents = [], output = { status: 'PUBLISHED' } }) {
  const followed = /** @type {string[]} */ ([]), read = /** @type {string[]} */ ([]);
  let next = 0, doc = 0;
  /** @param {string} path @param {any} [init] */
  const call = async (path, init) => {
    read.push(path);
    if (init?.method === 'POST') return { status: 202, body: { status: 'ADMITTED', runId: RUN } };
    if (path === AT) return { status: 200, body: documents[Math.min(doc++, documents.length - 1)] ?? {} };
    if (path === `${AT}/output`) return { status: 200, body: { output } };
    return { status: 404, body: null, code: 'HTTP_404' };
  };
  /** @param {string} path @param {(kind: string, event: any) => void} on @param {AbortSignal} signal */
  const stream = async (path, on, signal) => {
    followed.push(path);
    const s = streams[next++];
    if (!s) return;
    for (const [kind, e] of s.frames) { if (signal.aborted) return; on(kind, e); }
    if (s.fails) throw s.fails;
  };
  return { call, stream, followed, read };
}

const quick = async () => {};

test('a completed run can start its readback alongside the retained output, once, even when the output is late', async () => {
  for (const streams of [
    [{ frames: [event('run.exited', 1, { state: 'completed' })] }],
    [{ frames: [['end', { runId: RUN, state: 'completed', cursor: 1 }]] }],
    [],
  ]) {
    const h = hosted({ streams, documents: [{}, { state: 'completed' }] });
    const order = [];
    const r = await started(async (path, init) => {
      if (path === AT + '/output') {
        order.push('output');
        if (order.filter(x => x === 'output').length === 1) return { status: 200, body: { output: null } };
      }
      return h.call(path, init);
    }, h.stream, {}, () => {}, quick, id => order.push(id));
    assert.deepEqual(order, [RUN, 'output', 'output']);
    assert.equal(r.output.status, 'PUBLISHED');
    assert.equal(h.read.filter(p => p === '/workspace/runs').length, 1);
  }
});

test('a failed or unfinished run cannot trigger a completion readback', async () => {
  for (const state of ['failed', null]) {
    const h = hosted({ streams: [{ frames: [event('run.exited', 1, { state })] }] });
    const r = await started(h.call, h.stream, {}, () => {}, quick, assert.fail);
    assert.equal(r.code, state ? 'RUN_FAILED' : 'RUN_UNFINISHED');
    assert(!h.read.includes(AT + '/output'));
  }
});

test('a completed stream waits for the retained answer without another admission', async () => {
  const h = hosted({ streams: [{ frames: [event('run.exited', 1, { state: 'completed' })] }] });
  let waiting = true;
  const r = await started(async (path, init) => {
    if (path === AT + '/output' && waiting) {
      waiting = false;
      return { status: 200, body: { status: 'READ', runId: RUN, output: null } };
    }
    return h.call(path, init);
  }, h.stream, {}, () => {}, quick);
  assert.deepEqual(r, { runId: RUN, output: { status: 'PUBLISHED' } });
  assert.equal(h.read.filter(path => path === '/workspace/runs').length, 1);
});

test('an output that stays empty cannot confirm a command', async () => {
  const h = hosted({ streams: [{ frames: [event('run.exited', 1, { state: 'completed' })] }], output: null });
  assert.deepEqual(await started(h.call, h.stream, {}, () => {}, quick), { runId: RUN, code: 'RUN_UNFINISHED' });
  assert.equal(h.read.filter(path => path === AT + '/output').length, 5);
});

test('a stream that closes before the run exits is followed again after the last cursor it carried', async () => {
  const h = hosted({ streams: [
    { frames: [event('run.admitted', 1), event('run.started', 2), event('delivery-phase', 3)] },
    { frames: [event('delivery-phase', 4), event('run.exited', 5, { state: 'completed' })] },
  ] });
  const r = await started(h.call, h.stream, {}, () => {}, quick);
  assert.deepEqual(h.followed, [`${AT}/events/stream?after=0`, `${AT}/events/stream?after=3`]);
  assert.deepEqual(r, { runId: RUN, output: { status: 'PUBLISHED' } });
});

test('a stream that ends at its session check is followed again after its last cursor', async () => {
  const h = hosted({ streams: [
    { frames: [event('run.admitted', 1), event('run.started', 2)], fails: new Error('The event stream ended during its session check.') },
    { frames: [event('run.exited', 3, { state: 'completed' })] },
  ] });
  const r = await started(h.call, h.stream, {}, () => {}, quick);
  assert.deepEqual(h.followed, [`${AT}/events/stream?after=0`, `${AT}/events/stream?after=2`]);
  assert.equal(r.output?.status, 'PUBLISHED');
});

test('an end frame names the state the run store holds, and an ended run is not followed again', async () => {
  const h = hosted({ streams: [
    { frames: [event('run.admitted', 1)] },
    { frames: [['end', { runId: RUN, state: 'completed', cursor: 1 }]] },
  ] });
  const r = await started(h.call, h.stream, {}, () => {}, quick);
  assert.equal(h.followed.length, 2);
  assert.equal(r.output?.status, 'PUBLISHED');
});

test('when the stream tells nothing more, the run is read again until its stored state is there', async () => {
  const h = hosted({
    streams: [{ frames: [event('run.admitted', 1), event('run.started', 2)] }, { frames: [] }],
    documents: [{ runId: RUN }, { runId: RUN }, { runId: RUN, state: 'completed' }],
  });
  const r = await started(h.call, h.stream, {}, () => {}, quick);
  assert.equal(h.read.filter((p) => p === AT).length, 3);
  assert.equal(r.output?.status, 'PUBLISHED');
});

test('a run whose end is never told is unfinished, after a bounded number of reads', async () => {
  const h = hosted({ streams: [{ frames: [event('run.admitted', 1)] }], documents: [{ runId: RUN }] });
  const r = await started(h.call, h.stream, {}, () => {}, quick);
  assert.deepEqual(r, { runId: RUN, code: 'RUN_UNFINISHED' });
  assert(h.followed.length <= 3, `followed ${h.followed.length} times`);
  assert(h.read.filter((p) => p === AT).length <= 6, 'read its document without bound');
});

test('a run that exits failed answers its state, without reading its output', async () => {
  const h = hosted({ streams: [{ frames: [event('run.admitted', 1), event('run.exited', 2, { state: 'failed' })] }] });
  const r = await started(h.call, h.stream, {}, () => {}, quick);
  assert.deepEqual(r, { runId: RUN, code: 'RUN_FAILED' });
  assert(!h.read.includes(`${AT}/output`));
  assert.equal(h.followed.length, 1);
});
