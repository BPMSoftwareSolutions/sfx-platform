import test from 'node:test';
import assert from 'node:assert/strict';
import { utc, bareRunId, liveRow, joinedRow, mergeRuns, retainedRows, retainedCapability, executed, ended } from './estate-runs.mjs';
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

test('live and retained rows merge by run, live state first, newest first', () => {
  const retained = [{ runId: 'a', capabilityId: 'x', startedAt: '2026-11-26T01:44:19.1890000Z', state: 'running', capabilities: ['x', 'y'], source: 'retained' },
    { runId: 'b', capabilityId: 'x', startedAt: '2026-11-25T01:00:00Z', state: 'returned', capabilities: ['x'], source: 'retained' }];
  const live = [{ runId: 'a', capabilityId: 'x', startedAt: null, state: 'ended', capabilities: [], source: 'live', held: true },
    { runId: 'c', capabilityId: 'z', startedAt: null, seenAt: '2026-12-03T00:00:00Z', state: 'running', source: 'live', joined: true }];
  const rows = mergeRuns(live, retained);
  assert.deepEqual(rows.map(r => r.runId), ['c', 'a', 'b']);
  const a = rows.find(r => r.runId === 'a');
  assert.deepEqual([a.state, a.source, a.startedAt, a.capabilities], ['ended', 'live', '2026-11-26T01:44:19.1890000Z', ['x', 'y']]);
  assert(executed(a, 'x') && executed(a, 'y') && !executed(a, 'z'));
});

test('the API host list of retained runs becomes one row per run, never inferring completion', () => {
  const run = (id, more) => ({ runId: id, capabilityId: 'request-capability-from-objective-v3', namespaceId: 'sidefx:capabilities',
    admittedAt: '2026-12-03T15:21:20.4644658Z', completedAt: '2026-12-03T15:21:40.6015194Z', state: 'completed', exitCode: 0, captureStatus: 'complete', ...more });
  const rows = retainedRows({ contractId: 'retained-run-list.v1', status: 'READ', before: null, runs: [
    run('9a0d4a0d-f2a4-474a-a568-360e0b41ce5d'),
    run('lost-1', { completedAt: null, state: null, exitCode: null, captureStatus: 'capturing' }),
    run('done-no-state', { state: null }),
    { runId: '', capabilityId: 'x' }, { runId: 'y', capabilityId: null }, null] });
  assert.deepEqual(rows.map(r => [r.runId, r.state, r.source, r.held, ended(r)]), [
    ['9a0d4a0d-f2a4-474a-a568-360e0b41ce5d', 'completed', 'retained', false, true],
    ['lost-1', 'not completed', 'retained', false, false],
    ['done-no-state', 'ended', 'retained', false, true]]);
  assert.deepEqual([rows[0].startedAt, rows[0].endedAt, rows[0].capabilities], ['2026-12-03T15:21:20.4644658Z', '2026-12-03T15:21:40.6015194Z', ['request-capability-from-objective-v3']]);
  for (const body of [null, {}, { contractId: 'retained-run-list.v1', status: 'FAILED', runs: [] }, { contractId: 'other', status: 'READ', runs: [] },
    { contractId: 'retained-run-list.v1', status: 'READ', runs: 'x' }]) assert.equal(retainedRows(body), null);
  // A run held live and retained is one row, with the live state.
  const merged = mergeRuns([{ runId: 'lost-1', capabilityId: 'request-capability-from-objective-v3', startedAt: null, state: 'running', source: 'live', held: true }], rows);
  assert.deepEqual(merged.filter(r => r.runId === 'lost-1').map(r => [r.state, r.source, r.startedAt]), [['running', 'live', '2026-12-03T15:21:20.4644658Z']]);
});

test('a run ID names its capability only through its own retained record', () => {
  const body = { status: 'READ', runId: 'r-1', capabilityId: 'ask-model', namespaceId: 'sidefx:capabilities' };
  assert.deepEqual(retainedCapability(body, 'r-1'), { capabilityId: 'ask-model', namespaceId: 'sidefx:capabilities' });
  assert.equal(retainedCapability(body, 'r-2'), null);
  assert.equal(retainedCapability({ ...body, status: 'NOT_FOUND' }, 'r-1'), null);
  assert.equal(retainedCapability({ ...body, capabilityId: '' }, 'r-1'), null);
});
