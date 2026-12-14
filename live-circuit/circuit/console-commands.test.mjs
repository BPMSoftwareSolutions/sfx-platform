// Published catalogue commands exercise short flows and partial final pages
// that the larger estate playback circuits do not cover.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { activeRead } from './api-catalogue/js/publication.js';
import { commandScene } from './console-documents.js';
import { scenarioConsole } from './console-scene.js';
import { V } from './console-data.js';
import { circuitOf } from './workbench/js/circuit-of.js';
import { estateExamples, inspectionOf, verifyFixture } from './sej/js/inspection.js';
import { scenarioReads } from './sej/js/inspect.js';
import { boardDrafts } from './sej/js/fixture-controls.js';
import { boardExpectation, recordedExpectation } from './sej/js/fixture-agent.js';
import { boardContext, declaredOn } from './sej/js/fixture-controls.js';
import { draftFixtures } from './sej/js/fixture-author.js';
import { fixtureRunOf } from './sej/js/from-sej.js';
import { endReached, publishedSource, stepsOf } from './sej/js/published.js';
import { fixtureFromRun } from './sej/js/from-run.js';
import { fromStructure, needsOf } from './sej/js/from-structure.js';
import { targetQuestion, targetsChosen } from './sej/js/choose.js';
import WORDS from './sej/data/inspect.json' with { type: 'json' };
import { agentAddress, agentDrafts, evidenceDraft, fixtureRequest, fromTrace, runEvidence, scopeOf } from './sej/js/fixture-drafts.js';

const read = file => JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/evidence/' + file, import.meta.url))));
const active = activeRead(read('2026-12-11/fixture-twins/active-55.json.gz'), new Date().toISOString());
const scene = capabilityId => commandScene(active, { capabilityId });

test('the blueprint contains its heading, lane controls and every page caption, even for one operation', () => {
  let single = 0, partial = 0;
  for (const { id } of active.commands) {
    const board = scenarioConsole(scene(id));
    const count = board.cap.authority.operations.length;
    if (count === 1) single++;
    if (count > V.page && count % V.page) partial++;
    const d = board.drawing('wide');
    const box = name => d.nodes.find(n => n.id === name).shapes[0];
    const heading = box('boundary');
    assert.ok(heading.x + heading.w < box('legend-given').x, id + ' heading overlaps legend');
    const [, lane] = d.frames.filter(f => f.class.includes('cm-f-lane'));
    const inside = (x, w, what) => assert.ok(lane.x < x && x + w < lane.x + lane.w, id + ' protruding ' + what);
    const pages = Math.ceil(count / V.page);
    for (const name of ['event', 'authority', 'open-circuit', ...Array.from({ length: pages }, (_, i) => 'page-' + (i + 1))]) {
      const { x, w } = box(name);
      inside(x, w, name);
    }
    const instructions = d.words.filter(w => w.text === V.words.returns);
    assert.equal(instructions.length, pages);
    for (const w of instructions) {
      const width = w.text.length * V.advance * w.size;
      inside(w.x - width / 2, width, w.text);
    }
    assert.ok(box('authority').y + box('authority').h < box('op-1').y);
    const event = d.nodes.find(n => n.id === 'event');
    assert.equal(event.words[0].text, event.label, id);
  }
  assert.ok(single && partial);
});

test('only the selected reader’s typed 404 can establish that its capability is missing', async () => {
  // Retained details response for the catalogue command, 13 December.
  const refusal = {
    contractId: 'capability-details.v1', capabilityId: 'read-code-into-circuit', estateModelPk: 34, status: 'NOT_FOUND',
    readingDefinitionSha256: '8d5cc9fa1e0197428386d8725b7960a764d25bec34ccd78b59dac9249e74768d', readAt: '2026-12-13T22:40:05.5566937Z'
  };
  const read = async (id, status, body) => {
    const url = new URL('https://client.invalid/workspace/circuits/' + id + '/details');
    const response = await declaredWorkspaceResponse(url, 'GET', async () => Response.json(body, { status }), {});
    return [response.status, (await response.json()).error];
  };
  assert.deepEqual(await read(refusal.capabilityId, 404, refusal), [404, 'CAPABILITY_NOT_FOUND']);
  assert.deepEqual(await read('arrange-agent-conversation', 404, refusal), [502, 'CIRCUIT_SELECTION_MISMATCH']);
  assert.deepEqual(await read(refusal.capabilityId, 403, refusal), [403, 'CIRCUIT_READER_UNAVAILABLE']);
  assert.deepEqual(await read(refusal.capabilityId, 404, null), [404, 'CIRCUIT_READER_UNAVAILABLE']);
});

test('Explorer verifies only successful wire responses, even when every fixture reaches RETURNED', () => {
  const capabilityId = 'arrange-agent-conversation';
  const view = inspectionOf(scene(capabilityId).inspect());
  const rows = view.examples.map(f => verifyFixture(view, f));
  assert.deepEqual(rows.map(r => r.run.result.status), ['KEPT', 'KEPT', 'REFUSED', 'REFUSED', 'KEPT']);
  assert.ok(rows.every(r => r.run.outcome === 'RETURNED'));
  assert.deepEqual(rows.map(r => r.state), ['success', 'success', 'failed', 'failed', 'success']);
  const reader = inspectionOf(scene('read-code-into-circuit').inspect());
  const stopped = verifyFixture(reader, reader.examples[0]);
  // The real kernel makes this fixture's calls. Nothing here answers them, and that is no failure of the circuit.
  assert.equal(stopped.state, 'notRun');
  assert.match(stopped.reason, /no answer for measure/);
  assert.throws(() => commandScene(active, { capabilityId, scenarioId: reader.doc.id }), /SCENARIO_NOT_FOUND/);
  assert.throws(() => commandScene(active, { capabilityId, namespaceId: reader.doc.id }), /CAPABILITY_NAMESPACE_MISMATCH/);
});

test('a command with no examples can accept a reviewed agent draft and execute it only on that board', () => {
  const context = scene('arrange-agent-conversation').inspect();
  const [first, second] = context.cases;
  const empty = { ...context, cases: [] };
  const v = inspectionOf(empty), scope = scopeOf(v, empty);
  assert.equal(v.examples.length, 0);
  const proposal = { scenario: v.doc.id, fixtures: [first, second].map(f => ({
    given: f.input, answers: {}, expect: { outcome: 'RETURNED', response: f.expected },
    label: JSON.stringify(f.input), evidence: f, state: 'success',
  })) };
  const drafts = agentDrafts(v, scope, proposal);
  assert.ok(drafts.every(f => !f.label && !f.evidence && !f.state));
  assert.deepEqual(drafts.map(f => verifyFixture(v, f).state), ['success', 'success']);
  assert.equal(verifyFixture(v, { ...drafts[0], expect: drafts[1].expect }).state, 'failed');
  assert.throws(() => agentDrafts(v, scope, { ...proposal, scenario: scene('read-code-into-circuit').scenarioId }));
  assert.throws(() => agentDrafts(v, scope, { ...proposal, fixtures: [first] }));
  boardDrafts(empty).push(...drafts);
  assert.equal(boardDrafts(context).length, 2);
  // The same revision read again is the same board. Another revision is not.
  const again = structuredClone(empty), other = structuredClone(empty);
  other.doc.source.definition = 'sha256:' + '0'.repeat(64);
  assert.equal(boardDrafts(again).length, 2);
  assert.equal(boardDrafts(other).length, 0);
  assert.equal(inspectionOf(context).examples.length, context.cases.length);
  boardDrafts(empty).length = 0;
});

test('a published circuit answers here what it answers in its kernel, wherever its fixture needs no call answered', () => {
  // Every fixture the catalogue published passed in the real kernel.
  let same = 0, asks = 0;
  for (const { id } of active.commands) {
    const view = inspectionOf(scene(id).inspect());
    for (const f of view.examples) {
      const run = fixtureRunOf(view.source, f, view);
      if (run.caught) { assert.ok(['unmocked', 'scenario'].includes(run.caught.side), id + ' ' + JSON.stringify(run.caught)); asks++; continue; }
      assert.deepEqual(run.result, f.expect.response, id + ' ' + f.label);
      same++;
    }
  }
  assert.ok(same >= 15 && asks >= 15, same + ' the same, ' + asks + ' that make a call');
});

/** One circuit's board, with a model that answers as told: a value, or text that is not JSON (a reply cut off). */
function asking(id, reply) {
  const context = scene(id).inspect(), view = inspectionOf({ ...context, cases: [] }), scope = scopeOf(view, context), asked = [], seen = [];
  const ask = async (admission, watch) => {
    asked.push(admission);
    const { requestId, requestLineage } = admission.input, runId = '00000000-0000-4000-8000-00000000000' + asked.length, value = reply(admission, asked.length);
    watch?.admitted(runId);
    const cut = typeof value === 'string';
    return { runId, output: { carrierType: 'governed-model-response-evidence.v1', requestId, disposition: cut ? 'RESPONSE_FORMAT_NOT_SATISFIED' : 'MODEL_RESPONSE_OBTAINED',
      receipt: { requestId, requestLineage, httpStatus: 200 }, response: cut ? { format: 'json', text: value } : { format: 'json', structuredValue: value } } };
  };
  return { context, view, scope, asked, seen, sent: n => asked[n].input.modelRequest.interaction.messages.map(m => m.content),
    draft: () => draftFixtures({ view, scope, context, ask, observe: asks => seen.push(structuredClone(asks.map(({ check, ...one }) => ({ ...one, check: !!check })))) }) };
}

test('every ask is reported as it goes: its run, what the agent read and answered, and what running its draft found', async () => {
  const call = { capabilities: [{ capabilityId: 'a-capability', namespaceId: 'sidefx:capabilities' }] };
  const b = asking('list-ontology-declarations', (_, n) => ({ given: {}, answers: n === 1 ? {} : { read: call }, outcome: 'RETURNED', returns: { status: 'NONE' } }));
  const { asks } = await b.draft(), [first, second] = asks;
  assert.deepEqual(b.seen[0].map(x => x.state), ['asking']);
  assert.ok(b.seen.some(s => s[0].state === 'asking' && s[0].run === '00000000-0000-4000-8000-000000000001'));
  assert.equal(first.state, 'answered');
  assert.ok(first.ms >= 0 && first.read.includes('answerUnder') && JSON.parse(first.reply).answers);
  assert.equal(first.verdict, WORDS.author.verdict.missing.replace('{steps}', 'read'));
  // The draft as it stood stops where its answer is missing, as the board plays it.
  const stood = verifyFixture(b.view, first.check);
  assert.equal(stood.run.caught.step, 'read');
  assert.equal(stood.run.caught.side, 'unmocked');
  assert.match(second.verdict, /./);
});

test('an answer under the name of what a single step calls is taken as that step’s; one under no step’s name is said back', async () => {
  const call = { capabilities: [{ capabilityId: 'a-capability', namespaceId: 'sidefx:capabilities' }] };
  const by = asking('list-ontology-declarations', () => ({ given: {}, answers: { 'generic-capability-invocation.v1': call }, outcome: 'RETURNED', returns: { status: 'NONE' } }));
  const { asks } = await by.draft();
  // Taken as read's: its draft runs through, and what it expects is all that is asked again.
  assert.doesNotMatch(asks[0].verdict, /no answer/);
  assert.match(asks[0].verdict, /differs from what its own answers give/);
  const lost = asking('list-ontology-declarations', () => ({ given: {}, answers: { elsewhere: call }, outcome: 'RETURNED', returns: { status: 'NONE' } }));
  await lost.draft();
  assert.match(lost.seen.at(-1)[0].verdict, /answered under elsewhere, which no step is named/);
  assert.match(lost.sent(1)[2], /not step names\. Give each answer under the exact name of its step, one of: read/);
});

test('a reply cut off before it ends is shown as it came, and asked for again shorter', async () => {
  const b = asking('list-ontology-declarations', () => '{"given":{"file":{"content":"// @ts-check');
  const { asks, drafts } = await b.draft();
  assert.equal(drafts, undefined);
  assert.equal(asks[0].verdict, WORDS.author.verdict.cutOff);
  assert.equal(asks[0].reply, '{"given":{"file":{"content":"// @ts-check');
  assert.equal(b.sent(1)[2], WORDS.author.cutOff);
});

test('the agent drafts from the circuit’s own steps, and is told which call has no answer, never what the circuit returned', async () => {
  const call = { capabilities: [{ capabilityId: 'a-capability', namespaceId: 'sidefx:capabilities' }] };
  const b = asking('list-ontology-declarations', (_, n) => ({ given: {}, answers: n === 1 ? {} : { read: call }, outcome: 'RETURNED', returns: { status: 'NONE' } }));
  const { drafts, error } = await b.draft();
  assert.equal(error, undefined);
  assert.equal(b.asked[0].subject, 'ask-model');
  assert.match(b.sent(0)[1], /read \[call .*generic-capability-invocation/);
  assert.match(b.sent(1)[2], /no answer in the form asked for: read\./);
  // What it expects is not what its answers give: it is asked again by where it differs, never told what is there, and the draft it last
  // gave is kept as it wrote it, saying so. Running it says so too.
  const run = verifyFixture(b.view, drafts[0]);
  assert.equal(run.state, 'failed');
  assert.match(b.sent(2)[2], /differs from your returns at: /);
  // The page's own words in each follow-up: the agent's reply is quoted back below them, but nothing of what the circuit gave is said.
  const truth = JSON.stringify(run.run.result), said = b.asked.slice(1).map((_, i) => b.sent(i + 1)[2].split('\n')[0]);
  assert.ok(said.length && said.every(m => !m.includes(truth) && !m.includes(truth.slice(1, -1))));
  // The same answer, expected as the circuit returns it, holds.
  const right = asking('list-ontology-declarations', () => ({ given: {}, answers: { read: call }, outcome: 'RETURNED', returns: run.run.result }));
  assert.equal(verifyFixture(right.view, (await right.draft()).drafts[0]).state, 'success');
});

test('a draft that ends in a refusal is asked for again, and is never added', async () => {
  const refused = scene('arrange-agent-conversation').inspect().cases.find(f => f.expected.status === 'REFUSED');
  const b = asking('arrange-agent-conversation', () => ({ given: refused.input, answers: {}, outcome: 'RETURNED', returns: refused.expected })), { drafts, error } = await b.draft();
  assert.equal(drafts, undefined);
  assert.equal(error, WORDS.author.onlyRefused);
  assert.match(b.sent(1)[2], /refusal or an empty answer/);
});

test('a circuit that returns what a call answers says so, and no other may expect a call’s answer', async () => {
  const id = 'describe-numbers', answered = { contractId: 'describe-numbers-result.v1', status: 'DESCRIBED', mean: 2 };
  const b = asking(id, () => ({ given: { numbers: [1, 2, 3] }, answers: { describe: answered }, outcome: 'RETURNED', returns: answered })), { drafts } = await b.draft();
  const run = verifyFixture(b.view, { given: { numbers: [1, 2, 3] }, answers: { describe: answered }, expect: { outcome: 'RETURNED' } }).run;
  if (JSON.stringify(run.result) === JSON.stringify(answered)) assert.equal(drafts[0].passes, 'describe');
  else assert.equal(drafts, undefined);
});

test('every command in the catalogue can be asked about: each call is named once, nothing is withheld, and none is too large', async () => {
  for (const { id } of active.commands) {
    const b = asking(id, () => null), calls = stepsOf(b.view.source, b.view.world).filter(x => x.step.provider);
    const { error } = await b.draft();
    if (b.view.source.unread) { assert.match(error, /leaves out/); continue; }
    assert.ok(b.asked.length, id + ': ' + error);
    const steps = JSON.parse(b.sent(0)[1]).steps;
    for (const { name } of calls) assert.equal(steps.filter(x => x.startsWith(name + ' [call')).length, 1, id + ' ' + name);
  }
});

test('run data needs matching admission, trace, request and outcome. Only identifiers enter the agent request', async () => {
  const runs = read('2026-12-07/submit-ontology-change-set/runs.json.gz');
  const inputs = JSON.parse(readFileSync(new URL('../../docs/maintenance/evidence/2026-12-07/host-capability-inputs/inputs.json', import.meta.url))).runs;
  const id = 'ebf1ac9b-2f04-1524-de34-cdd9d8153e81';
  const { run, output } = runs[id], cap = run.capability;
  const request = inputs.find(x => x.runId === id), other = inputs.find(x => x.as === 'accepted' && x.runId !== id);
  assert.equal(request.inputDigest, cap.inputDigest);
  // Capture flags and the first input testimony from the retained reads for this run.
  const row = { status: 'READ', captureStatus: 'complete', traceComplete: true, runId: id, run, output,
    namespaceId: cap.namespace, capabilityId: cap.subject };
  const trace = { runId: id, events: [{ kind: 'run.admitted', payload: { capability: cap } },
    { kind: 'observation', payload: { testimonyType: 'cell-execution-testimony.v1', inputShape: { payload: request.input } } }] };
  const context = scene(cap.subject).inspect(), view = inspectionOf(context), scope = scopeOf(view, context);
  const pending = runEvidence(scope, id, row, []);
  const draft = (evidence, given) => evidenceDraft(view, scope, evidence, 'RETURNED', given);
  assert.equal(verifyFixture(view, draft(pending)).state, 'notRun');
  assert.throws(() => draft(pending, other.input), /digest/);
  assert.throws(() => fromTrace(scope, pending, { ...trace, runId: other.runId }));
  const ready = fromTrace(scope, pending, trace);
  assert.deepEqual(draft(ready).given, request.input);
  assert.deepEqual(draft(ready).expect.response, output);
  assert.deepEqual(draft(ready).answers, {});
  assert.deepEqual(draft(pending, request.input).given, draft(ready).given);
  const auto = await recordedExpectation(view, scope, id, async path => {
    if (path === '/workspace/retained-runs/' + id) return row;
    assert.equal(path, '/workspace/runs/' + id + '/events?limit=32');
    return trace;
  });
  assert.deepEqual(auto, draft(ready));
  const list = { contractId: 'retained-run-list.v1', status: 'READ', runs: [
    { ...row, state: 'completed', runId: other.runId, namespaceId: null },
    { ...row, state: 'completed' },
  ] };
  const recent = await boardExpectation(view, scope, undefined, async path => {
    if (path.startsWith('/workspace/retained-runs?')) return list;
    if (path === '/workspace/retained-runs/' + id) return row;
    assert.equal(path, '/workspace/runs/' + id + '/events?limit=32');
    return trace;
  });
  assert.deepEqual(recent, auto);
  await assert.rejects(boardExpectation(view, scope, other.runId, async path => {
    assert.equal(path, '/workspace/retained-runs/' + other.runId);
    return row;
  }), /does not belong/);
  for (const patch of [{ namespaceId: null }, { runId: other.runId }, { traceComplete: false },
    { run: { ...run, partial: true } }, { output: inputs.find(x => x.as === 'refused').answer },
    { output: {} }, { output: { ...output, status: 'ABSENT' } }])
    assert.throws(() => runEvidence(scope, id, { ...row, ...patch }, []));
  const url = new URL(agentAddress({ ...scope, ...ready }, id), 'https://client.invalid');
  const prompt = fixtureRequest(url.searchParams);
  assert.deepEqual([...url.searchParams.keys()], ['fixture', 'definition', 'evidence']);
  for (const token of [scope.scenario, scope.definition, id]) assert.ok(prompt.includes(token));
  assert.ok(!prompt.includes(request.inputDigest) && !prompt.includes(output.changeSetId));
});

test('an estate circuit never borrows another declaration’s examples or executable steps', () => {
  const { answers } = read('2026-12-12/estate-reads/reads.json.gz');
  const get = contract => answers.find(a => a.body?.contractId === contract)?.body;
  const deck = get('live-scenario-circuit.v1');
  const doc = circuitOf(scenarioConsole(deck).cap);
  const pin = scenarioReads.get(doc.source);
  assert.equal(pin.identity.capabilityId, deck.capabilityId);
  const foreign = answers.find(a => a.body?.fixtures?.length).body;
  assert.notEqual(foreign.capabilityId, deck.capabilityId);
  const other = inspectionOf(scene('arrange-agent-conversation').inspect()).source;
  const readback = estateExamples({ doc, world: { [doc.id]: other } }, pin, foreign, get('capability-operations.v1'));
  assert.ok(readback.notice);
  const view = inspectionOf(readback);
  assert.deepEqual(view.examples, []);
  assert.ok(!view.source);
});

test('a published circuit reaches the end its answer names, as the kernel reads it', () => {
  const ends = [{ id: 'ANSWERED', classification: 'success', when: null }, { id: 'REFUSED', classification: 'failure', when: null }];
  assert.equal(endReached({ status: 'ANSWERED', answers: {} }, ends), 'ANSWERED');
  assert.equal(endReached({ outcomeVariant: 'REFUSED', status: 'ANSWERED' }, ends), 'REFUSED');
  assert.equal(endReached({ status: 'OVERLOADED' }, ends), null);
  assert.equal(endReached({ anything: 1 }, [{ id: 'RETURNED' }]), 'RETURNED');
  assert.equal(endReached(true, [{ id: 'TRUE' }, { id: 'FALSE' }]), 'TRUE');
  // One call, its answer the circuit's: the run ends where that answer says.
  const source = publishedSource({ id: 'two-ends', operations: [{ name: 'ask', kind: 'invoke-port', platform: 'a-port.v1', configuration: {} }], outcomes: ends });
  const run = answer => fixtureRunOf(source, { given: {}, answers: { ask: answer } }, {});
  assert.equal(run({ status: 'ANSWERED' }).outcome, 'ANSWERED');
  assert.equal(run({ status: 'REFUSED' }).outcome, 'REFUSED');
  assert.equal(run({ status: 'ELSEWHERE' }).outcome, null);
});

test('a board that found its declaration keeps it, and its drafts stay that board\'s however it is drawn again', () => {
  const own = { doc: { id: 'a-circuit', source: {}, operations: [] } }, declared = scene('arrange-agent-conversation').inspect();
  const now = declaredOn(own, declared);
  boardDrafts(now).push({ label: 'kept' });
  // Drawn again, the board has only its own circuit: it holds the declaration it found, and the draft.
  const again = boardContext({ ...own });
  assert.equal(again.doc, declared.doc);
  assert.deepEqual(boardDrafts(again).map(x => x.label), ['kept']);
  assert.ok(inspectionOf(again).source.carries);
  boardDrafts(now).length = 0;
});

test('a call that names what it calls says so, and a stop for want of it names the step that left the value', async () => {
  const source = publishedSource({ id: 'compose-then-call', outcomes: [{ id: 'RETURNED', classification: 'success', when: { op: 'literal', value: true } }], operations: [
    { name: 'compose', kind: 'invoke-port', platform: 'a-statement-port.v1', configuration: { statement: 'select 1' } },
    { name: 'exchange', kind: 'invoke-port', platform: 'generic-capability-invocation.v1', configuration: { capabilityIdPath: 'executionTarget', requestPath: 'dispatchRequest', resultPath: 'result' } }] });
  const view = { source, world: {}, examples: [] }, scope = { scenario: 'compose-then-call', variants: source.outcomes };
  const asked = [], ask = async admission => {
    asked.push(admission);
    const { requestId, requestLineage } = admission.input;
    return { runId: '00000000-0000-4000-8000-00000000000' + asked.length, output: { carrierType: 'governed-model-response-evidence.v1', requestId, disposition: 'MODEL_RESPONSE_OBTAINED',
      receipt: { requestId, requestLineage, httpStatus: 200 }, response: { format: 'json', structuredValue: { given: {}, answers: { compose: { body: 1 } }, outcome: 'RETURNED', returns: { status: 'OK' } } } } };
  };
  const { asks } = await draftFixtures({ view, scope, ask });
  const told = asked[0].input.modelRequest.interaction.messages[1].content;
  assert.match(told, /exchange \[call generic-capability-invocation\.v1\]: It calls the capability whose id, as text, is at value\.executionTarget/);
  assert.match(asks[0].verdict, /value\.executionTarget is missing, but must be the id of the capability it calls, as text\. That value is what compose left/);
});

test('a draft whose expectation differs from what its answers give is asked again by where, and holds once it is right', async () => {
  const call = { capabilities: [{ capabilityId: 'a-capability', namespaceId: 'sidefx:capabilities' }] };
  const view = inspectionOf({ ...scene('list-ontology-declarations').inspect(), cases: [] });
  const truth = fixtureRunOf(view.source, { given: {}, answers: { read: call } }, view).result;
  const b = asking('list-ontology-declarations', (_, n) => ({ given: {}, answers: { read: call }, outcome: 'RETURNED', returns: n === 1 ? { ...truth, status: 'WRONG' } : truth }));
  const { drafts, asks } = await b.draft();
  assert.equal(asks.length, 2);
  assert.match(asks[0].verdict, /differs from what its own answers give, at status/);
  assert.match(b.sent(1)[2], /differs from your returns at: status\./);
  assert.ok(!b.sent(1)[2].includes(JSON.stringify(truth.status)));
  assert.equal(verifyFixture(b.view, drafts[0]).state, 'success');
});

// A circuit that prepares a named call, makes it, and answers what it returned; and what a run of it recorded at each step.
const prepared = publishedSource({ id: 'read-rows', outcomes: [{ id: 'RETURNED', classification: 'success', when: { op: 'literal', value: true } }], operations: [
  { name: 'prepare', kind: 'invoke-port', platform: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'object', fields: { executionTarget: { op: 'literal', value: 'sql-reader' }, dispatchRequest: { op: 'path', path: '' } } } } },
  { name: 'read', kind: 'invoke-port', platform: 'generic-capability-invocation.v1', configuration: { capabilityIdPath: 'executionTarget', requestPath: 'dispatchRequest', resultPath: 'result' } },
  { name: 'answer', kind: 'invoke-port', platform: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'path', path: 'result' } } }] });
const recorded = (rows, end = 'RETURNED') => {
  const given = { q: 'all' }, made = { executionTarget: 'sql-reader', dispatchRequest: given }, read = { executionTarget: 'sql-reader', disposition: 'terminated', result: rows };
  const cell = (name, input, output) => ({ payload: { testimonyType: 'cell-execution-testimony.v1', cellAltitude: 'mechanic', cellId: 'cell:mechanic:read-rows.' + name, inputShape: { contractId: 'semantic-value.v1', payload: input }, outcomeShape: { contractId: 'semantic-value.v1', payload: output } } });
  return [cell('prepare', given, made), cell('read', made, read), cell('answer', read, rows),
    { payload: { testimonyType: 'cell-execution-testimony.v1', cellAltitude: 'scenario', cellId: 'cell:scenario:read-rows', outcomeVariant: end } }];
};

test('a run\'s records make the fixture whole: its input, each call answered as it was, and its own end and answer', () => {
  const rows = { contractId: 'rows.v1', status: 'READ', rows: [{ id: 1 }] };
  const made = fixtureFromRun(prepared, {}, recorded(rows), 'run-1');
  assert.deepEqual(made.fixture.given, { q: 'all' });
  assert.deepEqual(made.fixture.answers, { read: rows });
  assert.deepEqual(made.fixture.expect, { outcome: 'RETURNED', response: rows });
  assert.deepEqual([made.steps, made.calls], [3, 1]);
  // Run through the declared steps, it reaches the run's own end with the run's own answer.
  assert.equal(verifyFixture(inspectionOf({ source: prepared, world: {} }), made.fixture).state, 'success');
});

test('a run that ended in a refusal makes no fixture, nor one whose records are not whole', () => {
  assert.equal(fixtureFromRun(prepared, {}, recorded({ status: 'REFUSED', code: 'NOT_FOUND' }), 'run-2').why, 'unsuccessful');
  assert.equal(fixtureFromRun(prepared, {}, recorded({ status: 'READ', rows: [] }).slice(0, 2), 'run-3').why, 'incomplete');
  assert.equal(fixtureFromRun(prepared, {}, [], 'run-4').why, 'unrecorded');
});

test('a published command\'s fixture is worked out from its own structure, and every one it reaches holds', () => {
  let reached = 0, all = 0;
  for (const { id } of active.commands) {
    const context = scene(id).inspect(), view = inspectionOf(context);
    if (view.source.unread) continue;
    all++;
    const r = fromStructure(view, context);
    if (!r.drafts) continue;
    reached++;
    for (const d of r.drafts) {
      assert.equal(verifyFixture(view, d.fixture).state, 'success', id + ' ' + d.end);
    }
  }
  assert.ok(reached / all > 0.85, reached + ' of ' + all);
});

test('what each call must answer is read off the steps after it, with the values they compare it with', () => {
  const n = needsOf(prepared);
  assert.deepEqual([...n.calls.keys()], ['read']);
  assert.equal(n.passes, 'read');
  const choosing = publishedSource({ id: 'pick', outcomes: [{ id: 'RETURNED', classification: 'success', when: { op: 'literal', value: true } }], operations: [
    { name: 'read', kind: 'invoke-port', platform: 'a-port.v1', configuration: {} },
    { name: 'answer', kind: 'invoke-port', platform: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'if', when: { op: 'equals', left: { op: 'path', path: 'state' }, right: { op: 'literal', value: 'READY' } }, then: { op: 'object', fields: { status: { op: 'literal', value: 'DONE' } } }, else: { op: 'object', fields: { status: { op: 'literal', value: 'REFUSED' } } } } } }] });
  assert.deepEqual([...needsOf(choosing).calls.get('read').get('state')], ['"READY"']);
  const r = fromStructure(inspectionOf({ source: choosing, world: {} }), {});
  assert.deepEqual(r.drafts[0].fixture.answers, { read: { state: 'READY' } });
  assert.deepEqual(r.drafts[0].fixture.expect.response, { status: 'DONE' });
});

test('a capability the structure leaves open is asked of System One from its statement\'s own ids, and its answer is taken only as one of them', () => {
  const source = publishedSource({ id: 'compose-then-call', outcomes: [{ id: 'RETURNED', classification: 'success', when: { op: 'literal', value: true } }], operations: [
    { name: 'compose', kind: 'invoke-port', platform: 'a-statement-port.v1', configuration: { statement: '-- The result is the dispatch envelope of generic-capability-invocation.v1 (executionTarget http-exchange).\nselect 1' } },
    { name: 'exchange', kind: 'invoke-port', platform: 'generic-capability-invocation.v1', configuration: { capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace', requestPath: 'dispatchRequest', resultPath: 'result' } }] });
  const view = inspectionOf({ source, world: {} }), first = fromStructure(view, {});
  assert.deepEqual(first.open.map(o => [o.step, o.caller]), [['exchange', 'compose']]);
  const plan = targetQuestion(source, first.open), q = plan.admission.input.questions.q0;
  assert.equal(plan.admission.subject, 'ask-system-one');
  assert.deepEqual(Object.keys(q.criteria), ['generic-capability-invocation', 'http-exchange', 'unknown']);
  const { context } = plan.admission.input, answered = choice => ({ contractId: 'system-one-answers.v1', status: 'ANSWERED', context, answers: { q0: { type: 'choice', choice, probabilities: { [choice]: 0.9 } } } });
  assert.deepEqual(targetsChosen(plan, answered('http-exchange')), { exchange: { id: 'http-exchange', p: 0.9 } });
  assert.throws(() => targetsChosen(plan, answered('elsewhere')));
  assert.throws(() => targetsChosen(plan, { ...answered('http-exchange'), context: { requestId: 'another' } }));
  const r = fromStructure(view, {}, { targets: { exchange: 'http-exchange' } });
  assert.equal(r.drafts[0].fixture.answers.compose.executionTarget, 'http-exchange');
  assert.equal(verifyFixture(view, r.drafts[0].fixture).state, 'success');
});
