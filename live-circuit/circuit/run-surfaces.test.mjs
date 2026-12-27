// The run surfaces' documents, held to their contracts over retained evidence only: the run strip's (player),
// the run list's and the Download evidence export, built by the adapters the clients use from the retained
// scenario read and observer capture in docs/replay-timing-fidelity. Every value a contract enumerates that a
// page looks up has its words in data/console.json; expected values come from the contracts, the data or the read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { C, contracts } from './console-data.js';
import { capabilityDocument, runFromEvidence, runReport, runsDocument, playerDocument, runListDocument, executionsOf } from './console-documents.js';
import { evidenceExport } from './run-surfaces.js';
import { admissionBody, OBJECTIVE_CONTRACT } from './objective-run.js';
import { observeRecord } from './deck-trace.js';
import { evidenceModel } from './run-evidence.mjs';
import { runExecutions } from './nested-execution.js';
import { liveRow, mergeRuns } from './estate-runs.mjs';

const retained = new URL('../../docs/replay-timing-fidelity/', import.meta.url);
const deck = JSON.parse(await readFile(new URL('scene.json', retained), 'utf8'));
const records = (await readFile(new URL('capture.sse', retained), 'utf8')).split(/\r?\n/).filter(l => l.startsWith('data: ')).map(l => JSON.parse(l.slice(6)));
const runs = [];
for (const r of records) observeRecord(runs, r, Date.parse(r.receivedAt));
const run = runs.findLast(r => r.ended && r.graph?.graphId === 'graph:' + deck.capabilityId);
const model = evidenceModel(deck, run, null);
const { document: cap, scenes } = capabilityDocument([deck]);

test('replay-estate-run.feature · root-status and missing-evidence are independent', () => {
  const held = { ...model, state: 'completed', exitCode: 0, terminal: null, held: 'No matching mapping' };
  const result = runFromEvidence(cap, scenes, held, 'observer');
  assert.equal(result.state, 'completed');
  assert.equal(result.outcome, undefined);
  assert.equal(result.failure, undefined);
  assert(runReport(held, { run, scenes }).notes.includes('held'));
  assert.equal(runFromEvidence(cap, scenes, { ...model, state: 'failed', exitCode: 1 }, 'observer').state, 'failed');
  assert.equal(runFromEvidence(cap, scenes, { ...held, state: 'running' }, 'observer').state, 'running');
});
const contract = name => contracts.get('contracts/' + name + '.schema.json');
const enumOf = (root, path, at = root) => {
  const step = s => s?.$ref?.startsWith('#/$defs/') ? step(root.$defs[s.$ref.slice(8)]) : s?.items ? step(s.items) : s?.oneOf?.find(o => o.properties || o.$ref) ? step(s.oneOf.find(o => o.properties || o.$ref)) : s;
  return step(path.reduce((s, k) => step(s)?.properties?.[k], at))?.enum;
};

test('every value the run surfaces look up has its words', () => {
  const player = contract('player'), list = contract('run-list'), runs = contract('runs');
  const reportOf = path => enumOf(runs, ['runs', 'report', ...path]);
  const sets = [
    [player.$defs.why.enum, C.runs.why], [player.properties.mode.enum, C.runs.modes], [enumOf(player, ['run', 'state']), C.runs.states],
    [enumOf(player, ['observer', 'connection']), C.runs.observer], [enumOf(player, ['objective', 'voice']), C.runs.voice],
    [enumOf(player, ['objective', 'status', 'say']), C.runs.objective],
    [enumOf(list, ['retained', 'reason']), C.runs.retained], [enumOf(list, ['days', 'runs', 'state']), C.runs.states],
    [enumOf(list, ['days', 'runs', 'open']), C.runs.opens], [enumOf(list, ['days', 'runs', 'source']), C.runs.sources],
    [reportOf(['notes']), C.runs.notes], [reportOf(['scope']), C.runs.scopes], [reportOf(['spans', 'kind']), C.runs.spans]];
  for (const [values, words] of sets) {
    assert(Array.isArray(values) && values.length, 'the contract enumerates them');
    for (const v of values) assert(words[v]?.label, 'words for ' + v);
  }
  for (const v of enumOf(list, ['opening', 'state'])) assert(C.words['list-opening-' + v], 'words for opening ' + v);
});

test('an objective needs no caller-managed retention settings', () => {
  const objective = cap.id;
  assert.deepEqual(admissionBody(' ' + objective + ' ').input, { contractId: OBJECTIVE_CONTRACT, payload: { objective } });
});

test('the run strip document holds its contract in every state the strip passes through', () => {
  const length = model.timeline.duration, rates = deck.observationMap.flowPolicy?.replayRates ?? {};
  const steps = at => cap.authority.operations.map(o => {
    const i = model.operations.find(x => x.nodeId === scenes.get('operation-' + o.ordinal));
    return i && { n: o.ordinal, label: o.name, from: i.from, state: i.to <= at ? 'done' : i.from <= at ? 'current' : 'pending', to: 'at=operation&n=' + o.ordinal };
  }).filter(Boolean);
  const held = { id: run.id, capability: cap.id, namespace: deck.namespaceId, state: 'completed', source: 'live', pinned: false };
  const base = { rates, speed: Object.values(rates)[0] ?? null, policy: Boolean(deck.observationMap.flowPolicy), signedIn: true, held: false, estate: true,
    observer: { connection: 'open', seen: runs.length, lag: { seconds: 2, state: 'current', span: '2 s', time: '23:47:11' } }, objective: { text: '', voice: 'ready', status: null }, scenarios: [] };
  const states = [
    { mode: 'live', capability: null, run: null, clock: null, observer: { connection: 'connecting', seen: 0, lag: null } },
    { mode: 'live', capability: null, run: { ...held, capability: cap.id, state: 'ended' }, clock: { at: length, length, paused: false, steps: [] } },
    { mode: 'live', capability: cap.id, run: { ...held, state: 'running' }, clock: { at: length / 2, length: length / 2, paused: false, steps: steps(length / 2) } },
    { mode: 'replay', capability: cap.id, run: held, clock: { at: 0, length, paused: false, steps: steps(0) }, preparing: true },
    { mode: 'paused', capability: cap.id, run: held, clock: { at: length * 0.58, length, paused: true, steps: steps(length * 0.58) } },
    { mode: 'ended', capability: cap.id, run: { ...held, pinned: true }, clock: { at: length, length, paused: false, steps: steps(length) } },
    { mode: 'live', capability: cap.id, run: null, clock: null, signedIn: false, observer: { connection: 'unavailable', seen: 0, lag: null },
      objective: { text: 'x', voice: 'unsupported', status: { say: 'refused', tone: C.runs.objective.refused.tone, code: 'HTTP_503' } } }];
  for (const s of states) {
    const doc = playerDocument({ ...base, ...s });
    for (const [control, reason] of Object.entries(doc.blocked)) assert(C.runs.why[reason], control + ' says why: ' + reason);
  }
  const [opening, home, running, preparing, paused, ended] = states.map(s => playerDocument({ ...base, ...s }));
  assert.equal(opening.blocked.start, 'no-capability');
  assert.equal(home.blocked.replay, undefined, 'the estate home replays an ended run on its capability');
  assert.equal(running.blocked.replay, 'running');
  assert.equal(preparing.blocked.pause, 'not-playing');
  assert.equal(paused.blocked.pause, undefined, 'a paused clock plays on');
  assert.equal(paused.clock.paused, true);
  assert.equal(ended.blocked.step, 'at-end');
  assert.equal(ended.blocked.live, undefined, 'a run the reader chose returns to live');
  assert.equal(paused.clock.marks.length, steps(0).length);
  // The estate playback exports once the run has ended, from records that hold its complete execution graph.
  assert.equal(opening.blocked.export, 'no-run');
  assert.equal(running.blocked.export, 'ends-first');
  assert.equal(ended.blocked.export, undefined);
  assert.equal(home.blocked.export, undefined, 'the estate home exports the run it holds');
  assert.equal(playerDocument({ ...base, ...states[5], estate: false }).blocked.export, 'no-estate');
  // Speed acts on the open capability's replay rates: with none open, no flow policy, or no rates, it says why.
  assert.equal(opening.blocked.speed, 'no-capability');
  assert.equal(ended.blocked.speed, undefined);
  assert.equal(playerDocument({ ...base, ...states[5], policy: false, rates: {} }).blocked.speed, 'no-policy');
  assert.equal(playerDocument({ ...base, ...states[5], rates: {} }).blocked.speed, 'no-rates');
});

test('the run list document says what became of a run named by its ID and whether every capability is listed', () => {
  const zone = 'UTC', rows = mergeRuns(runs.map(liveRow), []);
  for (const opening of [null, { state: 'reading', id: run.id }, { state: 'unnamed', id: run.id }, { state: 'refused', id: run.id, code: 'HTTP_404' }]) {
    const doc = runListDocument({ rows, retained: { state: 'read', count: 0, more: false }, capability: cap.id, all: true, opening, zone });
    assert.deepEqual(doc.opening?.state ?? null, opening?.state ?? null);
    assert.equal(doc.scope.all, true);
  }
  assert.equal(runListDocument({ rows, retained: { state: 'reading', count: null, more: false }, zone }).scope.all, true, 'the estate home lists every capability');
});

test('a run that reached no other capability has no executions to show', () => {
  assert.equal(executionsOf(runExecutions(run), { run, runId: run.startRecord.api?.runId ?? '00000000-0000-0000-0000-000000000000' }), null);
});

test('the Runs level holds the run held, with its report, to the runs contract', () => {
  const one = runFromEvidence(cap, scenes, model, 'observer');
  const doc = runsDocument(cap.id, [{ ...one, report: runReport(model, { run, scenes }) }]);
  assert.equal(doc.runs[0].report.testimony.cells, run.cells.size);
  for (const pointer of Object.keys(doc.unread)) assert(C.unread[doc.unread[pointer]], pointer + ' is said unread in the console\'s words');
  // A looping capability's scenario returns and its run goes on: the run is running until the run ends, and a
  // run still going has no replay clock to hold. An execution the run reached ends when its scenario returns.
  assert(model.terminal, 'the retained run returned');
  const going = { ...model, state: 'running', held: 'not ended' };
  assert.equal(runFromEvidence(cap, scenes, going, 'observer').state, 'running');
  assert.equal(runFromEvidence(cap, scenes, going, 'observer', { scoped: true }).state, one.state);
  assert(!runReport(going, { run, scenes }).notes.includes('held'));
  assert(runReport({ ...model, held: 'held' }, { run, scenes }).notes.includes('held'));
});

test('Download evidence carries every list of testimony the Runs level counts', () => {
  const out = evidenceExport({ snapshot: { deck, run, api: null, output: undefined, childRoot: null }, model, testimony: null });
  assert.equal(out.format, 'sfx-run-evidence-export.v1');
  assert.equal(out.testimony.cells.length, run.cells.size);
  assert.equal(out.testimony.edges.length, run.edges.size);
  assert.equal(out.testimony.other.length, run.other.length);
  assert.equal(out.records.length, run.events.length + 1);
  assert.deepEqual(out.declaration.operationBindings, deck.operationBindings ?? []);
  assert.equal(out.timing.duration, model.timeline.duration);
});
