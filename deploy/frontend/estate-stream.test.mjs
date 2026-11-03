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
  let expired = 0;
  await followLiveEstate({ store, signal: AbortSignal.timeout(3000), retryMs: 0,
    request: async url => {
      routes.push(url);
      return responses.shift() ?? new Response(null, { status: 403 });
    },
    record: value => delivered.push(value.seq), changed: () => states.push(store.status()),
    expired: () => expired++
  });
  assert.equal(expired, 1);
  return { store, routes, delivered, states };
}

test('Estate consumes a replay burst of drawing changes and the next run on one subscription', async () => {
  const draws = Array.from({ length: 2574 }, (_, i) => frame(drawing(i + 1))).join('');
  const response = new Response(draws + ': replay-complete\n\n' + frame(run(2575, 1, 'run-start')) +
    frame(drawing(2576)) + frame(run(2577, 2, 'run-end')) + ': session-ended\n\n', { headers });
  const { store, routes, delivered, states } = await follow([response]);
  assert.deepEqual(routes, ['/workspace/estate-execution/stream?since=0']);
  assert.deepEqual(delivered, [2575, 2577]);
  assert.deepEqual(store.trace('run').records.map(r => r.kind), ['run-start', 'run-end']);
  assert.equal(store.trace('run').gap, false);
  assert.equal(store.status().cursor, 2577);
  assert.equal(store.status().lastReceivedAt, at);
  assert.equal(store.status().gap, '');
  assert.equal(store.status().connection, 'connected');
  assert(states.some(s => s.connection === 'replaying'));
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
    new Response(': replay-complete\n\n' + frame(run(6, 5, 'run-end')) + ': session-ended\n\n', { headers })
  ]);
  assert.deepEqual(routes, ['/workspace/estate-execution/stream?since=0', '/workspace/estate-execution/stream?since=5']);
  assert.deepEqual(delivered, [1, 4, 6]);
  assert.deepEqual(store.trace('run').records.map(r => r.seq), [1, 6]);
  assert.equal(store.trace('run').gap, true);
  assert.match(store.status().gap, /cursor 5 \(LIVE_EVENT_JSON_INVALID\)/);
  assert(states.some(s => s.connection === 'disconnected' && s.interruption));
  assert.equal(store.status().interruption, '');
});

test('an oversized event is discarded through its frame boundary on the open subscription', async () => {
  const chunks = ['id: 1\r\ndata: ' + 'x'.repeat(20 * 1024 * 1024), 'tail\r\n\r',
    '\n: replay-complete\r\n\r\n' + frame(run(2, 1, 'run-start')) + ': session-ended\n\n'];
  const body = new ReadableStream({ pull(controller) {
    if (chunks.length) controller.enqueue(new TextEncoder().encode(chunks.shift()));
    else controller.close();
  } });
  const { store, routes, delivered } = await follow([new Response(body, { headers })]);
  assert.equal(routes.length, 1);
  assert.deepEqual(delivered, [2]);
  assert.match(store.status().gap, /cursor 1 \(LIVE_FRAME_TOO_LARGE\)/);
});
