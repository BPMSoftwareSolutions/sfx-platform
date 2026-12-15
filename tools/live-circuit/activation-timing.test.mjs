import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { activationTiming, compareReadback } from './activation-timing.mjs';

const read = path => JSON.parse(gunzipSync(readFileSync(new URL(
  '../../docs/maintenance/evidence/2026-12-07/' + path + '.json.gz', import.meta.url))));
const trace = read('api-catalogue-host/publisher-events');
const { output } = read('publish-host-capabilities/receipts').find(row => row.runId === trace.runId);

test('attribute only publisher cells and pair repeated crossings in execution order', () => {
  const t = activationTiming(trace, output);
  assert.equal(t.generation, 20);
  assert.equal(t.commands, 28);
  assert.equal(t.fixtures, 0);
  assert.equal(t.cells.select.ms, 49565);
  assert.equal(t.cells.select.cursor, 1341);
  assert.equal(t.cells.activate.ms, 822);
  assert.equal(t.runMs, 68064);
  assert.equal(t.retainedMs, null);
  assert.equal(t.postExitMs, null);
  assert.equal(t.fixtureCalls.length, 0);
});

test('a partial trace, mismatched receipt or missing crossing cannot yield a duration', () => {
  assert.throws(() => activationTiming({ ...trace, events: trace.events.slice(0, -1) }, output));
  assert.throws(() => activationTiming(trace, { ...output, runId: 'other' }));
  assert.throws(() => activationTiming(trace, { ...output, status: 'PUBLISHED' }));
  assert.throws(() => activationTiming({ ...trace, events: trace.events.filter(e => e.cursor !== 692) }, output));
  assert.throws(() => activationTiming({ ...trace, events: trace.events.filter(e => e.cursor < 669 || e.cursor > 692) }, output));
  assert.throws(() => activationTiming({ ...trace, latestCursor: trace.latestCursor + 1 }, output));
  assert.throws(() => activationTiming(trace, { ...output, fixtures: [{}] }));
});

test('count both checks but attribute each paired interval only once', () => {
  const sample = structuredClone(trace);
  const calls = sample.events.filter(e => e.kind.startsWith('crossing-')).slice(0, 2);
  for (const e of calls) e.payload.subject = 'verify-host-catalog-pair';
  const insertion = sample.events.findIndex(e => e.payload?.cellId === 'cell:mechanic:publish-host-capabilities-verify.fixtures');
  sample.events.splice(insertion, 0, ...structuredClone(calls));
  sample.events.forEach((e, i) => e.cursor = i + 1);
  sample.latestCursor = sample.events.length;
  const fixtures = ['one', 'two'].map((capabilityId, i) => ({
    capabilityId, fixtureOrdinal: i + 1, runId: output.runId, passed: true,
    authorityRevision: output.generation + '@' + output.candidateDigest,
  }));
  const timing = activationTiming(sample, { ...output, fixtures });
  assert.equal(timing.commands, 29);
  assert.equal(timing.selectionDeliveries, 28);
  assert.equal(timing.fixtures, 2);
  assert.deepEqual(timing.fixtureCalls, [{ ordinals: [1, 2], commands: ['one', 'two'], ms: 3741 }]);
  assert.throws(() => activationTiming(sample, { ...output, fixtures: fixtures.slice(1) }));
  calls[1].payload.subject = 'run-host-catalog-fixture';
  assert.throws(() => activationTiming(sample, { ...output, fixtures }));
});

test('time sequential and concurrent confirmation separately and reject a changed active digest', async () => {
  const order = [];
  const active = async () => { order.push('active'); return output.candidateDigest; };
  const receipt = async () => { order.push('receipt'); await Promise.resolve(); order.push('done'); return output; };
  const verify = (digest, r) => digest === r.candidateDigest;
  const result = await compareReadback(active, receipt, verify);
  assert.deepEqual(order, ['receipt', 'done', 'active', 'active', 'receipt', 'done']);
  assert(result.sequential.elapsedMs >= 0 && result.parallel.elapsedMs >= 0);
  await assert.rejects(compareReadback(async () => output.previousCatalogDigest, receipt, verify));
});
