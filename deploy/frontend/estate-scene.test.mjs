import assert from 'node:assert/strict';
import test from 'node:test';
import { createEstateSceneCache } from '../../live-circuit/circuit/circuit-scene.js';

const capability = { namespaceId: 'estate-a', capabilityId: 'cap' };
const signal = new AbortController().signal;

test('concurrent executions share the drawing even when a card closes', async () => {
  const requests = [];
  const cache = createEstateSceneCache((selection, owner) => {
    const result = Promise.withResolvers();
    requests.push({ owner, ...result });
    return result.promise;
  });
  const card = new AbortController();
  const first = cache.read({ ...capability, runId: 'first' }, card.signal, 'v1');
  card.abort();
  const second = cache.read({ ...capability, runId: 'second' }, signal, 'v1');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].owner.aborted, false);
  const deck = { snapshotDigest: 'first-digest' };
  requests[0].resolve(deck);
  await assert.rejects(first, { name: 'AbortError' });
  assert.equal(await second, deck);
  assert.equal(await cache.read(capability, signal, 'v1'), deck);
  assert.equal(requests.length, 1);
});

test('a scope reset discards outstanding reads and a late old revision cannot replace a new one', async () => {
  const requests = [];
  const cache = createEstateSceneCache((selection, owner) => {
    const result = Promise.withResolvers();
    requests.push({ owner, ...result });
    return result.promise;
  });
  const oldSession = cache.read(capability, signal, 'v1');
  cache.clear();
  assert.equal(requests[0].owner.aborted, true);
  const oldRevision = cache.read(capability, signal, 'v1');
  const newRevision = cache.read(capability, signal, 'v2');
  const deck = { snapshotDigest: 'new-digest' };
  requests[2].resolve(deck);
  assert.equal(await newRevision, deck);
  requests[0].resolve({ snapshotDigest: 'old-session' });
  requests[1].resolve({ snapshotDigest: 'old-revision' });
  await assert.rejects(oldSession, { name: 'AbortError' });
  await oldRevision;
  assert.equal(await cache.read(capability, signal, 'v2'), deck);
  assert.equal(requests.length, 3);
});

test('namespace and scenario are distinct, recent reads survive eviction, refusals can be retried', async () => {
  let calls = 0, refused = true;
  const cache = createEstateSceneCache(async () => {
    calls++;
    if (refused) throw new Error('ACCESS_DENIED');
    return { snapshotDigest: String(calls) };
  }, 2);
  const read = selection => cache.read(selection, signal, 'v1');
  await assert.rejects(read(capability), /ACCESS_DENIED/);
  refused = false;
  const first = await read(capability);
  const alternate = { ...capability, scenarioId: 'alternate' };
  const second = await read(alternate);
  assert.notEqual(first, second);
  assert.equal(await read(capability), first);
  assert.notEqual(await read({ ...capability, namespaceId: 'estate-b' }), first);
  assert.equal(await read(capability), first);
  assert.notEqual(await read(alternate), second);
  assert.equal(calls, 5);
});
