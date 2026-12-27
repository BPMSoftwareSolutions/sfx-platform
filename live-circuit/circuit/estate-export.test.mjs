// The estate playback export and its tie-out, held to retained API evidence: run ebf2933f of the objective "What's MSFT
// market price today?" (docs/estate-playback-export/evidence), its records and every scenario read its twelve executions
// ran, each read through the client's own workspace adapter and each run event made the console's record, exactly as
// both clients receive them. Each rule is shown holding where the layers agree, and finding each departure a changed
// source or layer makes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { apiRecord, inlineGraph } from './observe-panel.js';
import { estateExport, verifyExport, RULES } from './estate-export.js';
import { contracts, C } from './console-data.js';
import { problems } from './contract-check.js';
import * as layout from './console-layout.js';
import * as scene from './console-scene.js';
import { observeRecord } from './deck-trace.js';
import { createExecutionPrefix, invokingNode, runExecutions } from './nested-execution.js';

const retained = new URL('../../docs/estate-playback-export/evidence/ebf2933f/', import.meta.url);
const json = async url => JSON.parse(await readFile(url, 'utf8'));
const AT = '2026-12-03T23:59:00.000Z';
const ROOT = 'request-capability-from-objective-v3';

// The retained run as the console receives it.
async function retainedRun() {
  const index = await json(new URL('reads.json', retained)), bodies = new Map();
  for (const r of index) bodies.set(r.path, await json(new URL(r.file, retained)));
  const forward = async path => bodies.has(path) ? Response.json(bodies.get(path)) : Response.json({ error: 'NOT_RETAINED' }, { status: 404 });
  const reads = [];
  for (const r of index) {
    const q = new URLSearchParams({ ...(r.namespaceId ? { namespaceId: r.namespaceId } : {}), ...(r.scenarioId ? { scenarioId: r.scenarioId } : {}) });
    const response = await declaredWorkspaceResponse(new URL('http://client/workspace/circuits/' + encodeURIComponent(r.capabilityId) + '/scenario?' + q), 'GET', forward, {});
    assert(response.ok, r.path);
    reads.push(await response.json());
  }
  const events = await json(new URL('events.json', retained));
  return { records: events.map(e => apiRecord(e, inlineGraph(e))).filter(Boolean), api: (await json(new URL('run.json', retained))).run, reads };
}
const source = retainedRun();
let built;
const exported = async () => built ??= estateExport({ ...(await source), at: AT });
const copy = v => JSON.parse(JSON.stringify(v));
// An export of the retained run with its sources changed first.
const changed = async change => { const s = copy(await source); change(s); return estateExport({ ...s, at: AT }); };
const rule = (doc, id) => doc.tieOut.rules.find(r => r.id === id);
const found = (doc, id) => doc.tieOut.findings.filter(f => f.rule === id);
const keyOf = (doc, capability, n = 0) => doc.layers.evidence.executions.filter(x => x.capability === capability)[n].key;
const payloads = (s, type) => s.records.map(r => r.payload).filter(p => p?.observationType === type || p?.testimonyType === type);

// replay-estate-run.feature · replay-children / complete-history. Keep the
// recorded invocations, clocks and declarations. Withhold only the root graph.
test('an omitted root graph never promotes the first child or loses repeated provider calls', async () => {
  const expected = await exported();
  const doc = await changed(s => {
    const root = s.records.find(r => r.payload?.graphId === 'graph:' + ROOT);
    delete root.payload;
  });
  const { evidence, playback } = doc.layers;
  assert.equal(doc.run.capability, ROOT);
  assert.deepEqual(evidence.executions.map(x => [x.key,x.parent,x.capability,x.returned]),
    expected.layers.evidence.executions.map(x => [x.key,x.parent,x.capability,x.returned]));
  assert.equal(evidence.run.graphs, 11, 'the missing capture stays missing');
  assert.equal(playback.executions.length, 12);
  for (const chip of playback.drawing.chips) {
    const last = evidence.executions.findLast(x => x.capability === playback.cards.find(c => c.card === chip.card).capability);
    assert(!chip.words.some(w => w.text.includes('Unobserved')));
    assert(chip.words.some(w => w.text.endsWith(' · ' + last.outcome.variant)), last.capability);
  }
  assert.deepEqual(playback.cards, expected.layers.playback.cards);
  assert.equal(verifyExport(doc).reproduces, true);
});

test('replay-children and missing-evidence · seek across real calls and reject a mismatched caller', async () => {
  const { records, api, reads } = await source;
  const runs = [];
  for (const r of records) if (r.payload?.graphId !== 'graph:' + ROOT)
    observeRecord(runs, r, Date.parse(r.receivedAt), api.capability);
  const [run] = runs, prefix = createExecutionPrefix(run);
  const [root, first, second] = runExecutions(run);
  assert.equal(root.capability, ROOT);
  const deck = reads.find(d => d.capabilityId === ROOT && d.scenarioId === ROOT + '-turn');
  assert(invokingNode(deck, run.graph, first.invocation));
  assert.equal(invokingNode(deck, run.graph, { ...first.invocation, invokingCellExecutionId: second.invocation.invokingCellExecutionId }), null);
  assert.equal(invokingNode({ ...deck, namespaceId: null }, run.graph, first.invocation), null);
  assert.equal(runExecutions(prefix(first.admittedAt - 1)).length, 1);
  assert.equal(runExecutions(prefix(first.admittedAt))[1].key, first.key);
  assert.equal(runExecutions(prefix(first.admittedAt))[1].outcome, null);
  assert.equal(runExecutions(prefix(first.returnedAt))[1].phase, 'returned');
  assert(runExecutions(prefix(first.returnedAt))[1].outcome);
  assert.equal(runExecutions(prefix(first.admittedAt - 1)).length, 1);
  assert.equal(runExecutions(prefix(root.returnedAt)).length, 12);
});

test('the retained run exports every layer, held to its contract', async () => {
  const doc = await exported();
  assert.deepEqual(problems(contracts.get('contracts/estate-export.schema.json'), doc), []);
  assert.equal(doc.format, 'sfx-estate-playback-export.v2');
  assert.equal(doc.exported.at, AT);
  assert.equal(doc.run.id, 'ebf2933f-8545-4190-b881-f1e77325709c');
  assert.equal(doc.run.capability, ROOT);
  assert.equal(doc.run.executions, 12);
  assert.equal(doc.sources.scenarios.length, 10);
  assert(doc.sources.scenarios.every(s => s.read.slides.every(slide => !('imageUrl' in slide))), 'Each slide is kept without its image, which its svg gives again');
  assert(doc.sources.records.every(r => !('apiEvent' in r)), 'Each record is kept once, without the event it was made from');
  const { evidence, scenarios, capabilities, playback } = doc.layers;
  assert.deepEqual(evidence.executions.map(x => x.capability), [ROOT, 'ask-system-one', 'http-exchange', 'ask-model', 'http-exchange',
    'resolve-equity-market-price-evidence-v2', 'http-exchange', 'skip-provider-exchange', 'skip-provider-exchange', 'apply-declared-change',
    'read-dsl-authoring-fingerprint', 'apply-declared-change']);
  assert.deepEqual(evidence.executions[0].scenarios, [ROOT, ROOT + '-turn', ROOT + '-finish']);
  assert.equal(evidence.clock.scope, 'partial-run', 'The run read publishes no admission or completion, so the clock is the observer\'s');
  assert.equal(scenarios.length, 10);
  assert.equal(capabilities.length, 8);
  assert.equal(playback.cards.length, 8);
  assert.equal(playback.executions.length, 12);
  assert.equal(playback.look, 'estate');
  assert.deepEqual(doc.tieOut.rules.map(r => r.id), RULES.map(r => r.id));
});

// ---- The playback's alignment with the run, under the circuit contract ----
// The circuit contract is what ties a playback to its run. Every step the run ran is a mark on the dot's route, timed on
// the run clock as the evidence times that step, so a run clock binds the dot by the marks alone: to the deepest step
// under way, at the route's start before the first and at its end once the run the route draws has returned. These
// hold on every rule the platform owns. What the declarations say (outcome-declared) is the estate's to answer.
const drawingContract = () => { const c = contracts.get('contracts/circuit.schema.json'); return { ...c, ...c.$defs.drawing }; };
// The circuit contract names the execution a view is drawn for root, and every execution it called by its run key.
const markKey = x => x.depth === 0 ? 'root' : x.key;
const spanned = x => x.steps.map(s => ({ key: markKey(x), step: s.step, from: s.from, to: s.to, capability: x.capability }));
const underWay = (doc, T) => doc.layers.evidence.executions.flatMap(spanned).filter(s => s.from - 1 <= T && T <= s.to + 1);

test('the circuit contract times every mark on the run clock, and the engine draws them so', async () => {
  const doc = await exported(), drawing = doc.layers.playback.drawing;
  // Each departure is refused on its own: a form the drawing misses is named by its first problem.
  const without = change => { const bare = copy(drawing); change(bare.trace.marks); return problems(drawingContract(), bare).join('\n'); };
  assert.match(without(m => delete m.steps[0].from), /\$\.trace\.marks\.steps\[0\]: from is missing/, 'A mark says when its step started on the run clock');
  assert.match(without(m => delete m.steps[0].to), /\$\.trace\.marks\.steps\[0\]: to is missing/, 'and when it completed');
  assert.match(without(m => delete m.returned), /\$\.trace\.marks: returned is missing/, 'The route says when the execution it draws returned');
  assert.match(without(m => { m.steps[0].from = 'soon'; }), /\$\.trace\.marks\.steps\[0\]\.from: a string, where number or null is required/, 'on the run clock, in milliseconds');
  assert.deepEqual(problems(drawingContract(), drawing), [], 'The estate the engine draws holds the circuit contract');
});

// Fitted, the estate's canvas takes in everything drawn for each card shown so far (circuit contract trace fit): when it
// has glided out to a card, that card's chip, its pins and every wire shown by then stand inside the view box; once every
// card is shown, it holds the whole drawing.
const shownAt = (part, t) => { const a = part.appear; if (!a) return true; const k = a.keyTimes.split(';').map(Number); return a.values.split(';')[k.findLastIndex(x => x <= t + 1e-9)] === 'visible'; };
function extentOf(path) {
  const xs = [], ys = []; let x = 0, y = 0;
  for (const [, op, args] of path.matchAll(/([MLHV])([^MLHV]*)/g)) {
    const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (op === 'H') for (const v of n) { x = v; xs.push(x); ys.push(y); }
    else if (op === 'V') for (const v of n) { y = v; xs.push(x); ys.push(y); }
    else for (let i = 0; i + 1 < n.length; i += 2) { x = n[i]; y = n[i + 1]; xs.push(x); ys.push(y); }
  }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
test('fitted, the estate takes in everything drawn for each card shown so far, and the whole drawing once every card is shown', async () => {
  const drawing = (await exported()).layers.playback.drawing, fit = drawing.trace.fit;
  assert(fit, 'The estate glides to fit its cards');
  const boxes = fit.values.split(';').map(v => v.split(' ').map(Number)), times = fit.keyTimes.split(';').map(Number);
  assert.deepEqual(boxes.at(-1), drawing.box.split(' ').map(Number), 'With every card shown, the canvas fits the whole drawing');
  const parts = [...drawing.frames.filter(f => f.card).map(f => ({ appear: f.appear, at: [f.x, f.y, f.x + f.w, f.y + f.h], what: f.card })),
    ...drawing.wires.filter(w => w.d).map(w => ({ appear: w.appear, at: extentOf(w.d), what: w.class }))];
  // Where the glide comes to rest on a card: the first key, and the end of each glide.
  for (let k = 0; k < boxes.length; k++) {
    if (k > 0 && boxes[k].join() === boxes[k - 1].join()) continue;
    const [x, y, w, h] = boxes[k], from = k > 0 ? times[k - 1] : 0;
    for (const p of parts.filter(p => shownAt(p, from))) {
      const [x0, y0, x1, y1] = p.at;
      assert(x0 >= x - 1e-6 && y0 >= y - 1e-6 && x1 <= x + w + 1e-6 && y1 <= y + h + 1e-6,
        `At ${times[k]} the canvas (${boxes[k].join(' ')}) leaves out ${p.what} (${p.at.join(' ')}), shown since ${from}`);
    }
  }
});

test('every step the run ran is a mark on the route, timed as the evidence times it', async () => {
  const doc = await exported(), steps = doc.layers.playback.drawing.trace.marks.steps;
  const expected = doc.layers.evidence.executions.flatMap(spanned), id = m => m.key + ' ' + m.step;
  assert.equal(expected.length, 87, 'Every operation of every execution ran');
  assert.deepEqual(steps.map(id).sort(), expected.map(id).sort(), 'One mark for each step of each execution, and no other');
  assert.equal(steps.filter(m => m.key === 'root').length, doc.layers.evidence.executions[0].steps.length, 'The root\'s marks are keyed root');
  for (const e of expected) {
    const m = steps.find(m => id(m) === id(e));
    assert(Math.abs(m.from - e.from) <= 1 && Math.abs(m.to - e.to) <= 1, e.capability + ' step ' + e.step + ' is marked from ' + m.from + ' to ' + m.to + ', where the evidence has ' + e.from + ' to ' + e.to);
  }
  assert.equal(doc.layers.playback.drawing.trace.marks.returned, doc.layers.evidence.executions[0].returned, 'The route returns when the root returned');
});

test('a run clock binds the dot by the marks alone, to the deepest step under way', async () => {
  assert.equal(typeof layout.markAt, 'function', 'The console places the dot by the contract\'s marks (console-layout.js markAt)');
  const doc = await exported(), trace = doc.layers.playback.drawing.trace, X = doc.layers.evidence.executions;
  for (const s of X.flatMap(spanned)) {
    const T = (s.from + s.to) / 2, { mark } = layout.markAt(trace, T), now = underWay(doc, T);
    assert(mark && now.some(u => u.key === mark.key && u.step === mark.step), 'At ' + T + ' ms the dot is bound to ' + JSON.stringify(mark) + ', where ' + now.map(u => u.capability + ' ' + u.step).join(', ') + ' is under way');
  }
  // Where a call is under way, the dot is in it, not on the operation that made it.
  const child = X.find(x => x.capability === 'ask-system-one'), first = child.steps[0], T = (first.from + first.to) / 2;
  assert(underWay(doc, T).some(u => u.key === 'root'), 'The root\'s operation that called it is under way too');
  assert.deepEqual(layout.markAt(trace, T).mark, { key: child.key, step: 1 });
  assert.deepEqual(layout.markAt(trace, 0), { t: 0, mark: null }, 'Before the run\'s first step, the dot waits at the route\'s start');
  assert.deepEqual(layout.markAt(trace, trace.marks.returned), { t: trace.marks.end, mark: null }, 'Once the root has returned, the dot is at the route\'s end');
});

test('a run still going is timed by no run clock, so the console times no mark of it', async () => {
  // The run and its estate as the console holds them (console-scene.js runEstate), from the retained sources.
  const s = await source, decks = new Map(s.reads.map(d => [d.capabilityId + '\n' + d.scenarioId, d]));
  const read = (c, id) => { const d = id ? decks.get(c + '\n' + id) : s.reads.find(d => d.capabilityId === c && d.scenarioId === d.rootScenarioId);
    return d ? { state: 'ready', deck: d } : { state: 'error', error: 'unread' }; };
  const consoleOf = ds => scene.scenarioConsole(ds[0], ds.slice(1));
  const timed = records => { const runs = []; for (const r of records) observeRecord(runs, r, Date.parse(r.receivedAt ?? '') || 0);
    return scene.estateTiming(runs[0], scene.runEstate(runs[0], { read, consoleOf }), s.api); };
  assert.equal(timed(s.records).spans.size, 87, 'An ended run times every step it ran');
  assert.equal(timed(s.records.filter(r => r.kind !== 'run-end')), null, 'Before its end, none');
});

test('the retained run ties out on every rule the platform owns', async () => {
  const doc = await exported();
  for (const r of doc.tieOut.rules) assert(r.checked > 0, r.id + ' checks something');
  assert.equal(rule(doc, 'route-timing').checked, 87, 'Each step\'s mark is held to its evidence');
  assert.equal(rule(doc, 'playback-placement').checked, 87, 'and the dot bound at each instant a step ran');
  assert.deepEqual(doc.tieOut.findings.filter(f => f.rule !== 'outcome-declared').map(f => f.said), []);
  assert.equal(doc.layers.playback.placement, undefined, 'Placement is the contract\'s marks bound by the run clock, never a re-run of the replay');
});

test('eight executions return an outcome their scenario does not declare', async () => {
  const doc = await exported();
  const said = found(doc, 'outcome-declared').map(f => [f.capability, f.found, f.expected]);
  assert.deepEqual(said, [
    ['http-exchange', 'completed', ['EXCHANGED', 'HTTP_ERROR']],
    ['ask-model', 'MODEL_RESPONSE_OBTAINED', ['RETURNED']],
    ['http-exchange', 'completed', ['EXCHANGED', 'HTTP_ERROR']],
    ['http-exchange', 'completed', ['EXCHANGED', 'HTTP_ERROR']],
    ['skip-provider-exchange', 'skipped', ['RETURNED']],
    ['skip-provider-exchange', 'skipped', ['RETURNED']],
    ['apply-declared-change', 'COMMITTED', ['RETURNED']],
    ['apply-declared-change', 'COMMITTED', ['RETURNED']]]);
  assert.equal(rule(doc, 'outcome-declared').checked, 12);
});

test('an export verifies again from its sources alone, to the same tie-out', async () => {
  const doc = copy(await exported());
  const v = verifyExport(doc);
  assert.equal(v.reproduces, true);
  assert.equal(v.recorded, true, 'The tie-out recorded in the export is the one its sources give');
  assert.deepEqual(v.tieOut, doc.tieOut);
});

test('a run whose records name no root execution exports, held to its contract, and verifies again', async () => {
  // The retained capture that predates root execution IDs (docs/replay-timing-fidelity): its last run, with its read.
  const legacy = new URL('../../docs/replay-timing-fidelity/', import.meta.url);
  const lines = (await readFile(new URL('capture.sse', legacy), 'utf8')).split(/\r?\n/).filter(l => l.startsWith('data: ')).map(l => JSON.parse(l.slice(6)));
  const records = lines.slice(lines.findLastIndex(r => r.kind === 'run-start'));
  const doc = estateExport({ records, api: null, reads: [await json(new URL('scene.json', legacy))], at: AT });
  assert.equal(doc.layers.evidence.executions[0].key, null, 'Its root execution has no ID');
  assert.deepEqual(found(doc, 'export-contract'), []);
  assert(doc.tieOut.findings.some(f => f.execution === null), 'Its findings name the root execution by its null key');
  assert.deepEqual(found(doc, 'evidence-run').map(f => f.said), [
    'The run’s records do not hold one whole run: ' + ROOT + '’s returned is pending, where returned is required.'], 'A segment naming its capability is said where the finding holds one');
  // Its root execution has no ID, and its marks are keyed root as the contract names it: the dot follows its steps.
  assert.deepEqual(found(doc, 'playback-contract'), []);
  assert.deepEqual(found(doc, 'route-timing'), []);
  assert.deepEqual(found(doc, 'playback-placement'), []);
  const v = verifyExport(copy(doc));
  assert.equal(v.reproduces, true);
  assert.equal(v.recorded, true);
});

test('every finding is said in the console\'s words', async () => {
  const doc = await exported();
  for (const r of RULES) {
    const words = C.runs['tie-out'].rules[r.id];
    assert(words?.label && words.found, r.id + ' has its words');
  }
  for (const f of doc.tieOut.findings) assert.doesNotMatch(f.said, /\{[a-z]+\}/, f.rule + ' fills every value');
});

// Each rule finds the departure it is for.
test('export-contract: an export that departs from its contract is found', async () => {
  const doc = copy(await exported());
  doc.run.extra = true;
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'export-contract' && f.node === '$.run.extra'));
});

test('export-reproduces: a layer its sources do not give is found, by layer', async () => {
  const doc = copy(await exported());
  doc.layers.evidence.executions[1].returned += 5;
  const v = verifyExport(doc);
  assert.equal(v.reproduces, false);
  assert.deepEqual(v.tieOut.findings.filter(f => f.rule === 'export-reproduces').map(f => f.node), ['evidence']);
});

test('evidence-run: a run whose end is missing is found', async () => {
  const doc = await changed(s => { s.records = s.records.filter(r => r.kind !== 'run-end'); });
  const ended = found(doc, 'evidence-run').find(f => f.node === 'ended');
  assert.equal(ended?.said, 'The run’s records do not hold one whole run: ended is false, where true is required.', 'A segment whose value is not held is not said');
});

test('evidence-timing: a child admitted before the operation that invoked it started is found', async () => {
  const doc = await changed(s => {
    const call = payloads(s, 'nested-capability-invocation.v1').find(p => p.capabilityId === 'ask-system-one');
    call.observedAt = call.occurredAt = new Date(Date.parse(call.observedAt) - 50).toISOString();
  });
  const f = found(doc, 'evidence-timing').find(f => f.capability === 'ask-system-one' && f.node === 'admitted');
  assert(f, 'The early admission is found');
});

test('scenario-reads: an execution whose scenario read is missing is found, and the estate is not drawn', async () => {
  const doc = await changed(s => { s.reads = s.reads.filter(d => d.capabilityId !== 'ask-model'); });
  assert(found(doc, 'scenario-reads').some(f => f.capability === 'ask-model' && f.scenario === 'ask-model'));
  assert.equal(doc.layers.playback, null);
  assert(found(doc, 'playback-contract').length > 0, 'With no playback, nothing of it holds');
});

test('testimony-bound: testimony of a cell its execution did not plan is found', async () => {
  const doc = await changed(s => {
    const cell = payloads(s, 'cell-execution-testimony.v1').find(p => p.rootExecutionId?.includes('select:1') && p.cellAltitude === 'mechanic');
    cell.cellId = 'cell:mechanic:never-planned';
  });
  assert(found(doc, 'testimony-bound').some(f => f.capability === 'ask-system-one' && f.node === 'unplanned'));
});

test('invocation-bound: an invocation from a cell no operation stands for is found', async () => {
  const doc = await changed(s => {
    const call = payloads(s, 'nested-capability-invocation.v1').find(p => p.capabilityId === 'ask-model');
    call.invokingCellId = 'cell:mechanic:nowhere';
  });
  assert(found(doc, 'invocation-bound').some(f => f.capability === 'ask-model'));
});

test('outcome-declared: an outcome the scenario declares holds, one it does not is found', async () => {
  const doc = await changed(s => {
    payloads(s, 'execution-outcome-returned.v1').find(p => p.rootExecutionId?.endsWith('select:1')).outcomeVariant = 'NOT_DECLARED';
  });
  const f = found(doc, 'outcome-declared').find(f => f.capability === 'ask-system-one');
  assert.equal(f.found, 'NOT_DECLARED');
  assert(f.expected.includes('ANSWERED'));
});

test('capability-contract: a capability document that departs from its contract is found', async () => {
  const doc = copy(await exported());
  doc.layers.capabilities[1].document.id = '';
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'capability-contract' && f.capability === doc.layers.capabilities[1].capability));
});

test('capability-operations: a capability whose operations are not its reads\' is found, by step', async () => {
  const doc = copy(await exported());
  const ops = doc.layers.capabilities.find(c => c.capability === 'ask-model').document.authority.operations;
  [ops[1].name, ops[2].name] = [ops[2].name, ops[1].name];
  const fs = verifyExport(doc).tieOut.findings.filter(f => f.rule === 'capability-operations' && f.capability === 'ask-model');
  assert.deepEqual(fs.map(f => f.step), [2, 3]);
});

test('capability-boundary: outcome variants that are not the last read\'s are found', async () => {
  const doc = copy(await exported());
  doc.layers.capabilities.find(c => c.capability === 'http-exchange').document.then.variants.pop();
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'capability-boundary' && f.capability === 'http-exchange'));
});

test('playback-contract: a drawing that departs from the circuit contract is found', async () => {
  const doc = copy(await exported());
  doc.layers.playback.drawing.nodes[0].id = 'Not An Id';
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'playback-contract' && f.node === '$.nodes[0].id'));
});

test('playback-cards: cards out of the order the run first reached them are found', async () => {
  const doc = copy(await exported());
  const cards = doc.layers.playback.cards;
  [cards[1].capability, cards[2].capability] = [cards[2].capability, cards[1].capability];
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'playback-cards' && f.card === 'card-2'));
});

test('playback-executions: an execution the playback leaves out is found', async () => {
  const doc = copy(await exported());
  const gone = doc.layers.playback.executions.splice(4, 1)[0];
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'playback-executions' && f.execution === gone.key));
});

test('route-order: a step the route takes before one that ran earlier is found', async () => {
  const doc = copy(await exported());
  const marks = doc.layers.playback.drawing.trace.marks.steps, a = marks.find(m => m.key === keyOf(doc, 'ask-model') && m.step === 1), b = marks.find(m => m.key === keyOf(doc, 'ask-system-one') && m.step === 1);
  [a.t, b.t] = [b.t, a.t];
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'route-order' && f.capability === 'ask-model'));
});

test('lights-evidence: an operation lit done that its execution did not run is found', async () => {
  const doc = await changed(s => {
    s.records = s.records.filter(r => !(r.payload?.testimonyType === 'cell-execution-testimony.v1' &&
      r.payload.rootExecutionId?.endsWith('remember:1') && r.payload.cellAltitude === 'mechanic'));
  });
  const f = found(doc, 'lights-evidence').find(f => f.capability === 'read-dsl-authoring-fingerprint');
  assert(f, 'The fingerprint read\'s one operation is lit done with no testimony that it ran');
  assert.equal(f.step, 1);
  assert.equal(f.found, 'done');
});

test('statuses-evidence: a chip saying a phase its execution did not reach is found', async () => {
  const doc = copy(await exported());
  const s = doc.layers.playback.statuses.find(s => s.capability === 'ask-model' && s.kind === 'pending');
  s.on = true;
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'statuses-evidence' && f.capability === 'ask-model'));
});

test('playback-clock: a playback clock that is not the run\'s is found', async () => {
  const doc = copy(await exported());
  doc.layers.playback.clock.length += 400;
  assert(verifyExport(doc).tieOut.findings.some(f => f.rule === 'playback-clock' && f.node === 'length'));
});

test('route-timing: a mark timed otherwise than the step it marks is found', async () => {
  const doc = copy(await exported());
  const m = doc.layers.playback.drawing.trace.marks.steps.find(m => m.key === keyOf(doc, 'ask-model') && m.step === 2);
  m.from += 250;
  const f = verifyExport(doc).tieOut.findings.find(f => f.rule === 'route-timing' && f.capability === 'ask-model');
  assert.equal(f?.step, 2);
});

test('playback-placement: a route that returns before its run did leaves the dot at the end while steps run, and is found', async () => {
  const doc = copy(await exported()), marks = doc.layers.playback.drawing.trace.marks;
  // What run 38f926d3 showed: the route ended when the root's first scenario returned, while its calls ran on.
  marks.returned = marks.steps.find(m => m.key === 'root' && m.step === 1).to;
  const placed = verifyExport(doc).tieOut.findings.filter(f => f.rule === 'playback-placement');
  assert(placed.some(f => f.capability === 'ask-model' && f.found === 'end'), 'A step run after the route returned is found with the dot at the end');
});

test('playback-placement: marks that keep the dot out of a call under way are found', async () => {
  const doc = copy(await exported());
  // The called executions' marks timed before the run began: the dot stays on the operation that made each call.
  for (const m of doc.layers.playback.drawing.trace.marks.steps) if (m.key !== 'root') { m.from = 0; m.to = 1; }
  const f = verifyExport(doc).tieOut.findings.find(f => f.rule === 'playback-placement' && f.capability === 'ask-system-one');
  assert(f, 'The dot is on the root\'s operation while ask-system-one runs');
  assert.equal(f.found.capability, doc.run.capability);
});
