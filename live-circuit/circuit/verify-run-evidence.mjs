// Presentation checks against unchanged retained execution receipts. These do
// not claim a live invocation or a durable ledger installation.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { newRun, applyRecord, capturedTimestamp } from './deck-trace.js';
import { buildTraversal, traversalState } from './traversal.js';
import { onRunClock, replayPhase, evidenceModel, componentEvidence, traceCsv, runLink } from './run-evidence.mjs';
import { PlaybackClock } from './retirement/playback-clock.js';

const root = new URL('../../', import.meta.url);
const deck = JSON.parse(await readFile(new URL('docs/replay-timing-fidelity/scene.json', root), 'utf8'));
const records = (await readFile(new URL('docs/replay-timing-fidelity/capture.sse', root), 'utf8')).split(/\r?\n/).filter(l => l.startsWith('data: ')).map(l => JSON.parse(l.slice(6)));
const runs = []; let current;
for (const record of records) {
  if (record.kind === 'run-start') { current = newRun(record); runs.push(current); }
  else if (current) applyRecord(current, record);
}
const run = runs.findLast(r => r.ended && r.graph?.graphId === `graph:${deck.capabilityId}`);
assert(run);
const model = evidenceModel(deck, run);
assert.equal(model.held, null); assert.equal(model.operations.length, 11); assert.equal(model.providers.length, 3);
assert.equal(model.duration, capturedTimestamp(model.endedAt) - capturedTimestamp(run.startedAt));
assert.equal(model.terminal.variantId, 'ADMITTED');
for (const op of model.operations) {
  const evidence = componentEvidence(deck, run, model, op.nodeId);
  const expected = run.events.filter(({ record }) => {
    const p = record.payload ?? {}, from = capturedTimestamp(p.startedAt ?? p.observedAt ?? p.completedAt) - capturedTimestamp(run.startedAt);
    const to = capturedTimestamp(p.completedAt ?? p.observedAt) - capturedTimestamp(run.startedAt);
    return p.testimonyType && from >= op.from && to <= op.to;
  }).map(e => e.record.observationKey);
  assert.deepEqual(evidence.receipts.map(r => r.record.observationKey), expected);
  assert(evidence.basis.includes('NOT_VERIFIED'));
}
// Reproduce the reported boundaries independently of the older circuit fixture.
// Empty frames here represent clock markers only.
const id = '9a0d4a0d-f2a4-474a-a568-360e0b41ce5d';
const observed = { id, startedAt: '2026-12-03T15:21:20.588Z',
  events: [{ record: { kind: 'run-end', payload: { at: '2026-12-03T15:21:35.551Z' } } }] };
const stored = { runId: id, admittedAt: '2026-12-03T15:21:20.4644658Z', completedAt: '2026-12-03T15:21:40.6015194Z' };
const scenario = { start: capturedTimestamp(observed.startedAt) + 2953.757, duration: 9482.243,
  intervals: [], frames: [{ at: 0, records: [] }, { at: 9482.243, records: [] }] };
const full = onRunClock(scenario, observed, stored);
const near = (actual, expected) => assert(Math.abs(actual - expected) < .001, actual + ' vs ' + expected);
near(full.duration, 20137.0536);
near(full.window.from, 3077.2912);
near(full.window.to, 12559.5342);
assert.equal(full.coverage, '');
assert.match(replayPhase(full, 0), /Admitted/);
assert.match(replayPhase(full, 1000), /Startup/);
assert.match(replayPhase(full, 14000), /Finalization/);
assert.match(replayPhase(full, 16000), /After observer end/);
assert.equal(replayPhase(full, full.duration), 'Run complete');
const partial = onRunClock(scenario, observed, { ...stored, completedAt: undefined, endedAt: stored.completedAt });
near(partial.duration, 15086.5342);
assert.match(partial.coverage, /completion time unavailable/);
for (const invalid of [{ ...stored, runId: 'different' }, { runId: id, admittedAt: stored.completedAt, completedAt: stored.admittedAt }])
  assert.equal(onRunClock(scenario, observed, invalid).duration, 14963);
let now = 0;
const replay = new PlaybackClock(full, () => {}, () => {}, { now: () => now, set: () => null, clear: () => {} });
replay.resume();
now = full.window.to; replay.tick(); assert(!replay.done);
now = full.duration; replay.tick(); assert(replay.done);
replay.seek(0, () => {}); assert(!replay.done);

// Exercise the actual retained circuit on an expanded axis, including receipt
// containment, the idle lead-in and the unchanged final outcome.
const expanded = evidenceModel(deck, run, { runId: run.id,
  admittedAt: new Date(model.timeline.start - 500).toISOString(),
  completedAt: new Date(model.timeline.start + model.duration + 750).toISOString() });
near(expanded.duration, model.duration + 1250);
near(expanded.operations[0].from, model.operations[0].from + 500);
assert.deepEqual(componentEvidence(deck, run, expanded, expanded.operations[0].nodeId).receipts.map(r => r.record),
  componentEvidence(deck, run, model, model.operations[0].nodeId).receipts.map(r => r.record));
const traversal = buildTraversal(deck, run, expanded.timeline);
const prior = traversalState(traversal, { position: 0, run: newRun(run.startRecord) });
assert.equal(prior.tokens.length, 0); assert.equal(prior.busy.size, 0);
assert.equal(traversalState(traversal, { position: expanded.duration, run }).terminal.variantId, 'ADMITTED');
assert(expanded.timing.gaps.some(g => g.to === expanded.duration));
const broken = structuredClone(run); broken.ambiguous = true;
const held = evidenceModel(deck, broken); assert(held.held); assert.equal(held.providers.length, 0); assert.equal(held.partial, true);
const overlapped = { ...model, operations: [...model.operations, { ...model.operations[0], nodeId: 'overlapping-operation' }] };
assert(componentEvidence(deck, run, overlapped, model.operations[0].nodeId).ambiguous);
const malicious = [{ record: { observationKey: '=FORMULA()', payload: { testimonyType: '@x', cellId: '\n+bad' } }, from: 0, to: 1, candidates: [] }];
assert(traceCsv(malicious).includes('"\'=FORMULA()"')); assert(traceCsv(malicious).includes('"\'@x"'));
const link = new URL(runLink({ runId: 'id', capabilityId: 'a&b', namespaceId: 'n:x' }, 'https://example.test/circuit/explorer?detail=stale'));
const child = new URL(runLink({runId:'id',capabilityId:'child',childRoot:'execution:2/a&b'},link));
assert.equal(child.searchParams.get('child'),'execution:2/a&b');
assert.equal(child.searchParams.get('at'),'observe');
assert.equal(link.searchParams.has('child'),false);
assert.equal(link.searchParams.get('capability'), 'a&b'); assert.equal(link.searchParams.has('detail'), false);
let prefix = [], changes = 0;
const clock = new PlaybackClock(model.timeline, f => prefix.push(...f.records), () => changes++);
for (const at of [model.timeline.duration, 0, model.timeline.duration / 2, model.timeline.duration]) {
  clock.seek(at, () => { prefix = []; });
  assert.deepEqual(prefix, model.timeline.frames.filter(f => f.at <= at).flatMap(f => f.records));
  assert(clock.paused); assert.equal(clock.timer, null);
}
assert.equal(changes, 4);
console.log(JSON.stringify({ basis: 'retained capture', operations: model.operations.length, providers: model.providers.length,
  durationMs: model.duration, checks: 'report, containment, ambiguity, missing evidence, links, CSV and backwards/forwards seek', status: 'PASS' }));
