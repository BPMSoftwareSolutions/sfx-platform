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
import { boardExpectation, fixtureMessage, recordedExpectation, returnedDrafts } from './sej/js/fixture-agent.js';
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
  assert.equal(stopped.state, 'failed');
  assert.equal(stopped.run.caught.step, 'measure');
  assert.equal(stopped.run.caught.side, 'unmocked');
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
  assert.equal(boardDrafts(structuredClone(empty)).length, 0);
  assert.equal(inspectionOf(context).examples.length, context.cases.length);
  boardDrafts(empty).length = 0;
});

test('Ask sends one scoped message and accepts only a matching completed turn with a usable draft', () => {
  const context = scene('arrange-agent-conversation').inspect();
  const view = inspectionOf({ ...context, cases: [] }), scope = scopeOf(view, context);
  const [first, , refused] = context.cases;
  const messageId = crypto.randomUUID(), request = fixtureMessage(scope, undefined, messageId);
  assert.equal(request.subject, 'send-agent-message');
  assert.equal(request.input.messageId, messageId);
  assert.equal(request.input.conversationId, null);
  assert.ok(request.input.text.includes(scope.definition) && request.input.text.includes(scope.scenario));
  assert.throws(() => fixtureMessage({ ...scope, scenario: null }, undefined, messageId));
  const answer = f => ({ given: f.input, answers: {}, expect: { outcome: 'RETURNED', response: f.expected } });
  const data = { scenario: scope.scenario, definition: scope.definition, fixtures: [answer(first)] };
  const occurrence = proposal => ({
    contractId: 'agent-occurrence.v1', command: request.subject, status: 'KEPT', conversationId: messageId, messageId,
    pursuit: { fulfillment: 'FULFILLED' },
    turn: { turnId: messageId, state: 'done', lines: [{ kind: 'say', words: JSON.stringify(proposal) }, { kind: 'done' }] },
  });
  const take = output => returnedDrafts(view, scope, output, messageId);
  const [draft] = take(occurrence(data));
  assert.equal(verifyFixture(view, draft).state, 'success');
  assert.equal(view.examples.length, 0);
  const ok = occurrence(data);
  for (const change of [{ status: 'REFUSED' }, { conversationId: crypto.randomUUID() },
    { messageId: crypto.randomUUID() }, { turn: { ...ok.turn, turnId: crypto.randomUUID() } },
    { turn: { ...ok.turn, state: 'running' } }, { pursuit: { fulfillment: 'NOT_FULFILLED' } }])
    assert.throws(() => take({ ...ok, ...change }));
  for (const change of [{ definition: undefined }, { definition: 'stale' }, { scenario: 'other' },
    { fixtures: [] }, { fixtures: [answer(refused)] }, { fixtures: [{ ...answer(first), answers: { unknown: first.expected } }] }])
    assert.throws(() => take(occurrence({ ...data, ...change })));
  assert.throws(() => take(occurrence(null)));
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
  const message = fixtureMessage({ ...scope, ...ready }, id, crypto.randomUUID()).input.text;
  assert.ok(message.includes(prompt) && !message.includes(request.inputDigest) && !message.includes(output.changeSetId));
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
