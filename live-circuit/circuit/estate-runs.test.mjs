import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { utc, bareRunId, liveRow, joinedRow, activityRows, mergeRuns, activityWindow, activityCoverage, retainedCapability, executed, ended, DAY } from './estate-runs.mjs';
import { newRun, observeRecord } from './deck-trace.js';

// Records in the shape the API host's channel declares (publish-estate-live-observation).
const record = (seq, kind, runId, extra = {}) => ({ seq, observationKey: 'sfx-observer:i:' + seq, receivedAt: `2026-12-03T17:51:4${seq}.000Z`, kind,
  runId: 'sfx-api:' + runId, api: { eventId: `urn:sfx-api:run-event:${runId}:${seq}`, cursor: seq, runId,
    subject: { capabilityId: 'request-capability-from-objective-v3', namespaceId: 'sidefx:capabilities' } }, payload: {}, ...extra });

test('host times keep their UTC instant with seven fractional digits or no zone', () => {
  assert.equal(utc('2026-11-26T01:44:24.7520000Z'), Date.parse('2026-11-26T01:44:24.752Z'));
  assert.equal(utc('2026-12-02T18:09:39.0240000'), Date.parse('2026-12-02T18:09:39.024Z'));
  assert.equal(utc('2026-12-03T17:51:41Z'), Date.parse('2026-12-03T17:51:41Z'));
  assert(Number.isNaN(utc('')) && Number.isNaN(utc(null)));
  assert.equal(bareRunId('sfx-api:abc-1'), 'abc-1');
  assert.equal(bareRunId('sda-api:abc-1'), 'abc-1');
});

test('a live run is named by the channel record itself, before any graph is captured', () => {
  const runs = [];
  observeRecord(runs, record(1, 'run-start', 'r-1', { payload: { kind: 'run-start', at: '2026-12-03T17:51:41.431Z', pid: 7 } }));
  const row = liveRow(runs[0]);
  assert.deepEqual([row.runId, row.capabilityId, row.namespaceId, row.state, row.source, row.held],
    ['r-1', 'request-capability-from-objective-v3', 'sidefx:capabilities', 'running', 'live', true]);
  assert.equal(row.startedAt, '2026-12-03T17:51:41.431Z');
  observeRecord(runs, record(2, 'run-end', 'r-1', { payload: { kind: 'run-end', at: '2026-12-03T17:54:07.229Z', exitCode: 0 } }));
  const done = liveRow(runs[0]);
  assert.equal(done.state, 'ended'); assert.equal(done.endedAt, '2026-12-03T17:54:07.229Z');
  assert(ended(done));
  // An ambiguous capture is listed, but is not replayed from this page's records.
  const twice = newRun(record(3, 'run-start', 'r-2')); twice.ambiguous = true;
  assert.equal(liveRow(twice).held, false);
});

test('a run joined part-way is listed by its own identity and never as held', () => {
  const row = joinedRow(record(5, 'observation', 'r-9'));
  assert.deepEqual([row.runId, row.capabilityId, row.held, row.joined, row.state], ['r-9', 'request-capability-from-objective-v3', false, true, 'running']);
  assert.equal(joinedRow(record(6, 'run-end', 'r-9')).state, 'ended');
});

test('retained activity lists one row per run, named by its independent root', async () => {
  const evidence = JSON.parse(await readFile(new URL('../../docs/analysis/ov3-authoring-history-2026-11-07/evidence.json', import.meta.url)));
  const projection = evidence.activity['drafter-nov7'].projection;
  const rows = activityRows(projection);
  assert.equal(rows.length, new Set(projection.instances.map(i => i.runId)).size);
  assert(rows.every(r => r.capabilityId === 'draft-capability-from-spec' && r.state === 'running' && r.source === 'retained' && r.rootNamed));
  // Nested instances add to the run's capabilities and never name the run.
  const nested = activityRows({ instances: [
    { runId: 'r', rootExecutionId: 'nested:x', capabilityId: 'http-exchange', admittedAt: '2026-11-26T01:44:19.2980000Z', state: 'RETURNED', rootKinds: 'nested' },
    { runId: 'r', rootExecutionId: 'execution:graph:ask-model', capabilityId: 'ask-model', admittedAt: '2026-11-26T01:44:19.1890000Z', state: 'RETURNED', rootKinds: 'independent' },
    { runId: 'bad', capabilityId: '' }, null] });
  assert.equal(nested.length, 1);
  assert.deepEqual([nested[0].capabilityId, nested[0].state, nested[0].capabilities], ['ask-model', 'returned', ['http-exchange', 'ask-model']]);
  assert(executed(nested[0], 'http-exchange') && executed(nested[0], 'ask-model') && !executed(nested[0], 'other'));
  assert.deepEqual(activityRows({ status: 'READ', note: 'no matching observations' }), []);
});

test('live and retained rows merge by run, live state first, newest first', () => {
  const retained = [{ runId: 'a', capabilityId: 'x', startedAt: '2026-11-26T01:44:19.1890000Z', state: 'running', capabilities: ['x', 'y'], source: 'retained' },
    { runId: 'b', capabilityId: 'x', startedAt: '2026-11-25T01:00:00Z', state: 'returned', capabilities: ['x'], source: 'retained' }];
  const live = [{ runId: 'a', capabilityId: 'x', startedAt: null, state: 'ended', capabilities: [], source: 'live', held: true },
    { runId: 'c', capabilityId: 'z', startedAt: null, seenAt: '2026-12-03T00:00:00Z', state: 'running', source: 'live', joined: true }];
  const rows = mergeRuns(live, retained);
  assert.deepEqual(rows.map(r => r.runId), ['c', 'a', 'b']);
  const a = rows.find(r => r.runId === 'a');
  assert.deepEqual([a.state, a.source, a.startedAt, a.capabilities], ['ended', 'live', '2026-11-26T01:44:19.1890000Z', ['x', 'y']]);
});

test('a retained window is 24 hours and its coverage is said, not inferred from an empty list', () => {
  const end = Date.parse('2026-12-03T18:00:00Z'), span = activityWindow(end);
  assert.deepEqual(span, { start: '2026-12-02T18:00:00.000Z', end: '2026-12-03T18:00:00.000Z', asOf: '2026-12-03T18:00:00.000Z' });
  assert.equal(utc(span.end) - utc(span.start), DAY);
  // The live answer of 2026-12-03: READ, no instances, coverage through 2026-11-26.
  const stale = activityCoverage({ status: 'READ', coverage: { complete: false, through: '2026-11-26T01:44:24.7520000Z' } }, span);
  assert.deepEqual(stale, { through: '2026-11-26T01:44:24.752Z', complete: false, status: 'READ', behind: true, before: true });
  assert.equal(activityCoverage({ status: 'READ', coverage: { complete: true, through: '2026-12-03T17:59:00Z' } }, span).before, false);
  assert.equal(activityCoverage({ status: 'READ' }, span).through, null);
});

test('a run ID names its capability only through its own retained record', () => {
  const body = { status: 'READ', runId: 'r-1', capabilityId: 'ask-model', namespaceId: 'sidefx:capabilities' };
  assert.deepEqual(retainedCapability(body, 'r-1'), { capabilityId: 'ask-model', namespaceId: 'sidefx:capabilities' });
  assert.equal(retainedCapability(body, 'r-2'), null);
  assert.equal(retainedCapability({ ...body, status: 'NOT_FOUND' }, 'r-1'), null);
  assert.equal(retainedCapability({ ...body, capabilityId: '' }, 'r-1'), null);
});
