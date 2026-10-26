import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createObserverPublisher } from './observer-publisher.mjs';

test('a stalled acknowledgement coalesces a 2,514-event burst in exact order without a timer', async () => {
  let release, acknowledge, active = 0, maximumActive = 0;
  const started = new Promise(resolve => { acknowledge = resolve; }), batches = [];
  const publisher = createObserverPublisher({ request: async (_url, init) => {
    active++; maximumActive = Math.max(maximumActive, active);
    batches.push(JSON.parse(init.body));
    if (batches.length === 1) { acknowledge(); await new Promise(resolve => { release = resolve; }); }
    active--;
    return Response.json({ accepted: batches.at(-1).length }, { status: 202 });
  } });
  publisher.publish({ cursor: 1, runId: 'parent' }); await started;
  for (let cursor = 2; cursor <= 2514; cursor++) publisher.publish({ cursor, runId: cursor % 2 ? 'parent' : 'concurrent' });
  release(); await publisher.flush();
  assert.equal(maximumActive, 1);
  assert.equal(batches.length, 21, 'one blocked request followed by bounded bursts, not 2,514 round trips');
  assert.deepEqual(batches.flat().map(e => e.cursor), Array.from({ length: 2514 }, (_, i) => i + 1));
});

test('UTF-8 batch bounds preserve immutable payload bytes, including an oversized single-batch record', async () => {
  const bodies = [], publisher = createObserverPublisher({ maximumBatchBytes: 90, maximumBatchEvents: 3,
    request: async (_url, init) => { bodies.push(init.body); return Response.json({ accepted: JSON.parse(init.body).length }, { status: 202 }); } });
  const input = { text: '界'.repeat(15) };
  publisher.publish(input); input.text = 'mutated';
  for (let i = 0; i < 10; i++) publisher.publish({ i, text: 'é'.repeat(10) });
  publisher.publish({ large: 'x'.repeat(120) });
  await publisher.flush();
  assert.equal(JSON.parse(bodies[0])[0].text, '界'.repeat(15));
  assert(bodies.every(body => Buffer.byteLength(body) <= 90 || JSON.parse(body).length === 1));
  assert.equal(bodies.flatMap(body => JSON.parse(body)).length, 12);
});

test('partial, refused and uncertain acknowledgements fail once and never retry or continue', async () => {
  for (const result of ['partial', 'refused', 'uncertain']) {
    let calls = 0, errors = 0;
    const publisher = createObserverPublisher({ maximumBatchEvents: 1, onError() { errors++; },
      request: async () => { calls++; if (result === 'uncertain') throw new Error('connection lost');
        return Response.json({ accepted: result === 'partial' ? 0 : 1 }, { status: result === 'refused' ? 503 : 202 }); } });
    publisher.publish({ cursor: 1 }); publisher.publish({ cursor: 2 });
    await assert.rejects(publisher.flush(), /NOT_ACKNOWLEDGED|connection lost/);
    assert.equal(publisher.publish({ cursor: 3 }), false); assert.equal(calls, 1); assert.equal(errors, 1);
  }
});

test('queue and single-record bounds fail visibly instead of silently dropping receipts', async () => {
  for (const options of [{ maximumQueuedEvents: 1 }, { maximumQueuedBytes: 25 }, { maximumRecordBytes: 10 }]) {
    let errors = 0;
    const publisher = createObserverPublisher({ ...options, onError() { errors++; }, request: () => assert.fail('Overflow cannot post a partial queue') });
    publisher.publish({ event: 'one' }); publisher.publish({ event: 'two' });
    await assert.rejects(publisher.flush(), /OBSERVATION_(QUEUE_FULL|RECORD_TOO_LARGE)/); assert.equal(errors, 1);
  }
});
