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

test('the retained run exports every layer, held to its contract', async () => {
  const doc = await exported();
  assert.deepEqual(problems(contracts.get('contracts/estate-export.schema.json'), doc), []);
  assert.equal(doc.format, 'sfx-estate-playback-export.v1');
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

test('the layers tie out wherever the declarations and the playback agree with the evidence', async () => {
  const doc = await exported();
  for (const r of doc.tieOut.rules) {
    assert(r.checked > 0, r.id + ' checks something');
    if (['outcome-declared', 'playback-contract', 'playback-placement'].includes(r.id)) continue;
    assert.deepEqual(found(doc, r.id), [], r.id + ' holds');
  }
  const steps = doc.layers.evidence.executions.reduce((n, x) => n + x.steps.length, 0);
  assert.equal(steps, 87, 'Every operation of every execution ran');
  assert.equal(rule(doc, 'route-order').checked, 87);
  assert.equal(doc.tieOut.tiedOut, false);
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

test('the estate links a nested capability\'s chip without the look and level its circuit contract requires', async () => {
  const doc = await exported();
  const departures = found(doc, 'playback-contract');
  const { cards, drawing } = doc.layers.playback, nodes = drawing.nodes;
  const head = card => nodes.find(n => n.id === card.card);
  assert.equal(head(cards[0]).href, '?cap=' + ROOT + '&look=estate&at=boundary', 'The root\'s chip opens its boundary, as its contract allows');
  const nested = cards.slice(1);
  assert.deepEqual(nested.map(c => head(c).href), nested.map(c => '?cap=' + c.capability), 'Each nested chip links to its console by name alone');
  assert.deepEqual(departures.map(f => f.node), nested.map(c => '$.nodes[' + nodes.indexOf(head(c)) + '].href'), 'Each nested chip head, and nothing else');
  assert(departures.every(f => /^"\?cap=[a-z0-9.-]+" does not match /.test(f.found)));
});

test('a replay binds the dot to the route\'s end once the root\'s scenario returns, ahead of the step under way', async () => {
  const doc = await exported();
  const r = rule(doc, 'playback-placement'), misses = found(doc, 'playback-placement');
  assert.equal(r.checked, 87, 'One instant for each step the run ran');
  assert.equal(misses.length, 86);
  const first = doc.layers.playback.placement[0];
  assert.deepEqual(first.bound, { key: keyOf(doc, ROOT), step: 1 }, 'While the root\'s first step runs, the dot is bound for it');
  assert(misses.every(f => f.found === 'end'), 'After the root returns LOOP, the dot is bound for the end of the route');
  const child = misses.find(f => f.capability === 'ask-system-one');
  assert.equal(child.step, 1);
  assert(child.expected.some(e => e.key === keyOf(doc, 'ask-system-one') && e.step === 1));
  assert.match(child.said, /ask-system-one/);
});

test('placement holds where the run clock binds the dot for a step under way', async () => {
  const doc = copy(await exported());
  const misses = found(doc, 'playback-placement');
  for (const p of doc.layers.playback.placement) {
    const miss = misses.find(f => f.at === p.at);
    if (miss) p.bound = { key: miss.expected[0].key, step: miss.expected[0].step };
  }
  const v = verifyExport(doc);
  assert.deepEqual(v.tieOut.findings.filter(f => f.rule === 'playback-placement'), []);
  assert.deepEqual(v.tieOut.findings.filter(f => f.rule === 'export-reproduces').map(f => f.node), ['playback'], 'The changed layer no longer comes from its sources');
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
  const marks = doc.layers.playback.route.marks, a = marks.find(m => m.key === keyOf(doc, 'ask-model') && m.step === 1), b = marks.find(m => m.key === keyOf(doc, 'ask-system-one') && m.step === 1);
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
