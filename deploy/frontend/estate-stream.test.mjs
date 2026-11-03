import assert from 'node:assert/strict';
import test from 'node:test';
import { createLiveEstate, followLiveEstate } from '../../live-circuit/circuit/estate-live.mjs';

const at = '2026-11-03T03:30:41.977Z';
const headers = { 'content-type': 'text/event-stream', 'x-observer-instance': 'estate' };
const frame = record => `id: ${record.seq}\ndata: ${JSON.stringify(record)}\n\n`;
const drawing = seq => ({ seq, kind: 'drawing-change', receivedAt: at,
  api: { kind: 'drawing.changed', eventId: 'urn:sfx-api:drawing-change:625:estate:cap:scenario', recordedAt: at } });
const run = (seq, cursor, kind) => ({ seq, kind, receivedAt: at, runId: 'sfx-api:run',
  api: { runId: 'run', cursor, eventId: `urn:sfx-api:run-event:run:${cursor}`, recordedAt: at } });

// Finite HTTP responses let the test distinguish continuing the current body
// from a fresh subscription, including the resume position on a real close.
async function follow(responses) {
  const store = createLiveEstate(), routes = [], delivered = [], states = [];
  const reasons = [];
  await followLiveEstate({ store, signal: AbortSignal.timeout(3000), retryMs: 0,
    request: async url => {
      routes.push(url);
      return responses.shift() ?? new Response(null, { status: 403 });
    },
    record: value => delivered.push(value.seq), changed: () => states.push(store.status()),
    ended: reason => reasons.push(reason)
  });
  assert.equal(reasons.length, 1);
  return { store, routes, delivered, states, reason: reasons[0] };
}

test('a stream session recheck and a resource refusal do not assert a signed-out identity', async () => {
  assert.equal((await follow([new Response(': session-ended\n\n', { headers })])).reason, 'recheck');
  assert.equal((await follow([new Response(null, { status: 403 })])).reason, 'restricted');
  assert.equal((await follow([new Response(null, { status: 401 })])).reason, 'unauthenticated');
});

test('Estate opens at the live boundary and consumes a burst of drawing changes on one subscription', async () => {
  const draws = Array.from({ length: 2574 }, (_, i) => frame(drawing(i + 1))).join('');
  const response = new Response(frame(run(1, 99, 'run-end')) + ': replay-complete\n\n' + draws + frame(run(2575, 1, 'run-start')) +
    frame(drawing(2576)) + frame(run(2577, 2, 'run-end')) + ': session-ended\n\n', { headers });
  const { store, routes, delivered, states } = await follow([response]);
  assert.deepEqual(routes, ['/workspace/estate-execution/stream']);
  assert.deepEqual(delivered, [2575, 2577]);
  assert.deepEqual(store.trace('run').records.map(r => r.kind), ['run-start', 'run-end']);
  assert.equal(store.trace('run').gap, false);
  assert.equal(store.status().cursor, 2577);
  assert.equal(store.status().lastReceivedAt, at);
  assert.equal(store.status().gap, '');
  assert.equal(store.status().connection, 'connected');
  assert(states.some(s => s.connection === 'connecting'));
});

test('bad run evidence stays out of the trace and a malformed event cannot stall resume', async () => {
  const conflict = run(2, 2, 'observation');
  Object.assign(conflict.api, { rootExecutionId: 'root', occurredAt: at });
  conflict.payload = { kind: 'failure', rootExecutionId: 'other' };
  const badId = run(3, 3, 'run-end');
  badId.api.eventId = 'wrong-run';
  const { store, routes, delivered, states } = await follow([
    new Response(': replay-complete\n\n' + frame(run(1, 1, 'run-start')) + frame(conflict) +
      frame(badId) + frame(run(4, 4, 'observation')) + 'id: 5\ndata: {broken\n\n', { headers }),
    new Response(frame(run(6, 5, 'run-end')) + ': replay-complete\n\n: session-ended\n\n', { headers })
  ]);
  assert.deepEqual(routes, ['/workspace/estate-execution/stream', '/workspace/estate-execution/stream?since=5']);
  assert.deepEqual(delivered, [1, 4, 6]);
  assert.deepEqual(store.trace('run').records.map(r => r.seq), [1, 6]);
  assert.equal(store.trace('run').gap, true);
  assert.match(store.status().gap, /cursor 5 \(LIVE_EVENT_JSON_INVALID\)/);
  assert(states.some(s => s.connection === 'disconnected' && s.interruption));
  assert.equal(store.status().interruption, '');
});

test('an oversized event is discarded through its frame boundary on the open subscription', async () => {
  const chunks = [': replay-complete\r\n\r\nid: 1\r\ndata: ' + 'x'.repeat(20 * 1024 * 1024), 'tail\r\n\r',
    '\n' + frame(run(2, 1, 'run-start')) + ': session-ended\n\n'];
  const body = new ReadableStream({ pull(controller) {
    if (chunks.length) controller.enqueue(new TextEncoder().encode(chunks.shift()));
    else controller.close();
  } });
  const { store, routes, delivered } = await follow([new Response(body, { headers })]);
  assert.equal(routes.length, 1);
  assert.deepEqual(delivered, [2]);
  assert.match(store.status().gap, /cursor 1 \(LIVE_FRAME_TOO_LARGE\)/);
});

test('a silent connection resumes at its last cursor and a changed observer starts at live', async () => {
  const routes = [], delivered = [], states = [], store = createLiveEstate();
  await followLiveEstate({ store, signal: AbortSignal.timeout(5000), idleMs: 60, retryMs: 0,
    changed: () => states.push(store.status()), record: value => delivered.push(value.seq), ended() {},
    request: async (route, { signal }) => {
      routes.push(route);
      if (routes.length === 1) return new Response(new ReadableStream({ start(out) {
        out.enqueue(new TextEncoder().encode(': replay-complete\n\n' + frame(run(8300, 1, 'run-start'))));
        signal.addEventListener('abort', () => out.error(signal.reason), { once: true });
      } }), { headers });
      if (routes.length === 2) return new Response(frame(run(8301, 2, 'run-end')) + ': replay-complete\n\n', { headers });
      const restarted = { ...headers, 'x-observer-instance': 'new-estate' };
      if (routes.length === 3) return new Response(frame(run(14, 1, 'run-start')), { headers: restarted });
      return new Response(': replay-complete\n\n' + frame(run(17, 1, 'run-start')) + ': session-ended\n\n', { headers: restarted });
    }
  });
  const stream = '/workspace/estate-execution/stream';
  assert.deepEqual(routes, [stream, stream + '?since=8300', stream + '?since=8301', stream]);
  assert.deepEqual(delivered, [8300, 8301, 17]);
  assert(states.some(s => s.connection === 'disconnected' && s.interruption.includes('keep-alive timed out')));
  assert(states.some(s => s.cursor === 8300 && s.connection === 'connected' && !s.gap));
  assert.match(store.status().gap, /restarted/);
  assert.deepEqual(store.trace('run').records.map(r => r.seq), [17]);
});
