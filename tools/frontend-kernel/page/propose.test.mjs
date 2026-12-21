// The agent's proposal of a page project's scenarios (docs/frontend-kernel/project-scenarios.md, the agent's proposal), held against the
// editable drawing project's real revision: the request the page sends, the command's steps as the kernels' evaluator runs them
// (docs/coding-agent/propose-project-scenarios/form.mjs), what its rules derive from the revision's SEJ, and what its answer comes to once
// the page puts it in a scenarios document. The model's answer here is the one the test writes; the twin's is a recorded run's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parameters, entry } from './project.mjs';
import { readPageProject } from '../../../live-circuit/circuit/agent/js/page-project.js';
import { problems } from '../../../live-circuit/circuit/contract-check.js';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { SCENARIOS, proposalOf, proposalRequestOf, readScenarios } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { authoredOf } from '../../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { answerForm, form, ports, run, twinOf, ID } from '../../../docs/coding-agent/propose-project-scenarios/form.mjs';

const schema = async (/** @type {string} */ name) => JSON.parse(await readFile(new URL(`../../../live-circuit/circuit/agent/frontend/contracts/${name}.schema.json`, import.meta.url), 'utf8'));
const scenariosSchema = await schema('project-scenarios'), requestSchema = await schema('propose-project-scenarios-request'), resultSchema = await schema('propose-project-scenarios-result');
const options = await parameters();
const text = await readFile(new URL('editor/main.js', import.meta.url), 'utf8');
const files = { ...options.files, [entry]: text };
const answer = await readPageProject({ ...options, files });
// The revision as the board holds it (agent/js/project.js readProject).
const revision = { digest: sha256(canonical(answer.page)), sources: { ...(answer.linked?.sources ?? {}), ...answer.written.sources }, page: answer.page };
const request = proposalRequestOf({ requestId: '0f8e6c1a-3b2d-4c5e-9f70-8a1b2c3d4e5f', project: 'f6180f81-a232-3d96-fcf1-87a678e95529', entry, revision, files });

/** The step the request asks the model from: derive, as the kernel runs it. */
const derive = (/** @type {any} */ r) => run(ports.slice(0, 1), r, () => assert.fail('derive asks nothing itself'));
/** What ask-model answers, in its contract's form, for a value the model gave. @param {any} structuredValue @param {string} [disposition] */
const evidence = (structuredValue, disposition = 'MODEL_RESPONSE_OBTAINED') => ({ contractId: 'model-ask-evidence.v1', payload: {
  carrierType: 'governed-model-response-evidence.v1', disposition, requestId: `${ID}-${request.requestId}`, resolvedModel: 'a-model',
  response: { format: 'json', text: JSON.stringify(structuredValue), structuredValue } } });

/** Rows openDrawing takes: n rectangles, the first selected. @param {number} n */
const rows = (n) => Array.from({ length: n }, (_, i) => ['Rectangle', `Rectangle ${i + 1}`, '', 84, 85, 'steelblue', i === 0]);
const saved = { call: 'saveDrawing' };
/** A model's answer, in the form asked: one scenario about the + Circle press, an operation over a circuit it doesn't reach among them. */
const told = {
  scenarios: [{
    port: 'on-line-225', id: 'add-item', label: 'Add an item', obligation: 'Add one item of the requested kind to the drawing and select it.',
    input: [{ name: 'drawing', says: 'The items drawn now.' }], event: 'The person presses + Circle.',
    outcomes: [
      { id: 'added', label: 'Added', says: 'One new circle is drawn and selected.', classification: 'success' },
      { id: 'at-capacity', label: 'At capacity', says: 'The drawing holds 64 items, so it stays as it was.', classification: 'refusal' },
    ],
    operations: [
      { id: 'receive', label: 'Receive the request', does: 'Hands the kind the control asks for to the shape command.', at: [{ circuit: 'src-main-on-line-225' }] },
      { id: 'check-room', label: 'Check for room', does: 'Refuses while the drawing holds 64 items.', at: [{ circuit: 'src-main-full' }] },
      { id: 'make', label: 'Make the item', does: 'Builds the circle.', at: [{ circuit: 'src-main-shape', from: 'raise-1', to: 'completion-9' }, { circuit: 'src-main-make-shape' }] },
      { id: 'start-up', label: 'Start up', does: 'Not this event\'s.', at: [{ circuit: 'src-main-initialize' }] },
    ],
    fixtures: [
      { id: 'add-64th', label: 'The 64th item is added', outcome: 'added', given: [{ call: 'openDrawing', args: [rows(63)] }], do: [{ press: { text: '+ Circle' } }],
        expect: [{ of: saved, at: ['length'], equals: 64, says: 'The drawing holds 64 items.' }] },
      { id: 'refuse-65th', label: 'The 65th item is refused', outcome: 'at-capacity', given: [{ call: 'openDrawing', args: [rows(64)] }], do: [{ press: { text: '+ Circle' } }],
        expect: [{ of: saved, unchanged: true, says: 'The drawing is as it was.' }] },
    ],
  }],
};

test('the request the page sends holds its contract, and carries the SEJ index, never a step\'s expression', () => {
  assert.deepEqual(problems(requestSchema, request), []);
  assert.equal(request.revision, revision.digest);
  assert.deepEqual(request.files.map((f) => f.path).sort(), Object.keys(files).filter((f) => /\.m?[jt]s$/.test(f)).sort());
  assert.equal(request.sej.sources.length, Object.keys(revision.sources).length);
  assert.ok(!JSON.stringify(request.sej).includes('"op"'), 'no expression leaves');
  const full = request.sej.sources.find((s) => s.id === 'src-main-full');
  assert.deepEqual(full.steps.filter((y) => y.guard).map((y) => y.name), ['completion-7']);
  assert.deepEqual(request.sej.sources.find((s) => s.id === 'src-main-shape').steps.find((y) => y.name === 'raise-1'), { name: 'raise-1', provider: 'embody', action: 'raise', port: 'full' });
});

test('the rules derive the events from what is bound, what each reaches from its raises, and the guards that end a reached circuit early', () => {
  const asked = derive(request);
  assert.equal(asked.executionTarget, 'ask-model');
  const [system, user] = asked.dispatchRequest.modelRequest.interaction.messages;
  assert.equal(system.role, 'system');
  assert.deepEqual(asked.dispatchRequest.modelRequest.responsePolicy, { format: 'json', temperature: 0 });
  assert.equal(asked.dispatchRequest.requestId, `${ID}-${request.requestId}`);
  const q = JSON.parse(user.content);
  assert.deepEqual(q.answer, answerForm());
  const ev = Object.fromEntries(q.events.map((/** @type {any} */ e) => [e.port, e]));
  // Every control's callback is an event; a circuit only raised (full, shape) or never handed over (initialize) is not.
  for (const p of ['on-line-224', 'on-line-225', 'on-line-229', 'nudge', 'start', 'finish', 'drag']) assert.ok(ev[p], `${p} is an event`);
  for (const p of ['full', 'shape', 'initialize', 'make-shape']) assert.equal(ev[p], undefined, `${p} is no event`);
  // + Circle reaches shape, which reaches full, make-shape, place and select.
  for (const id of ['src-main-on-line-225', 'src-main-shape', 'src-main-full', 'src-main-make-shape', 'src-main-place', 'src-main-select'])
    assert.ok(ev['on-line-225'].reaches.includes(id), `+ Circle reaches ${id}`);
  assert.ok(!ev['on-line-225'].reaches.includes('src-main-initialize'));
  assert.deepEqual(ev['on-line-225'].guards.filter((/** @type {any} */ g) => ['src-main-full', 'src-main-shape'].includes(g.circuit)),
    [{ circuit: 'src-main-full', step: 'completion-7' }, { circuit: 'src-main-shape', step: 'completion-9' }]);
  // The circuits the model may bind, by their step names.
  assert.equal(q.circuits.find((/** @type {any} */ c) => c.id === 'src-main-on-line-225').steps, 'raise-1 completion-2 answer');
});

/** What a fresh frame of the revision showed when it opened, as the preview reads it (kernel/js/project-page.js shownOf). */
const shown = [
  { tag: 'svg', attributes: { width: '640', height: '420' } },
  { tag: 'g', attributes: { 'data-kind': 'Rectangle', 'data-name': 'Rectangle 1', transform: 'translate(84, 85)' } },
  { tag: 'text', text: 'Rectangle 1  /  Canvas', attributes: { x: '20', y: '24' } },
  { tag: 'button', text: '+ Circle', attributes: {} },
];

test('what the page showed when it opened goes with the request, so the fixtures start from the page as it is', () => {
  const looked = proposalRequestOf({ requestId: request.requestId, project: request.project, entry, revision, files, shown });
  assert.deepEqual(problems(requestSchema, looked), []);
  assert.deepEqual(looked.shown, shown);
  assert.equal(proposalRequestOf({ requestId: request.requestId, project: request.project, entry, revision, files }).shown, undefined);
  const q = JSON.parse(derive(looked).dispatchRequest.modelRequest.interaction.messages[1].content);
  assert.deepEqual(q.shown, shown);
  assert.equal(JSON.parse(derive(request).dispatchRequest.modelRequest.interaction.messages[1].content).shown, null);
});

test('a request the contract does not take is refused before anything is asked', () => {
  const most = requestSchema.properties.shown.maxItems;
  for (const bad of [{ ...request, revision: 'sha256:x' }, { ...request, files: [] }, { ...request, sej: { ...request.sej, sources: [] } }, { ...request, requestId: 'press' },
    { ...request, shown: 'page' }, { ...request, shown: [{ text: 'no tag', attributes: {} }] }, { ...request, shown: [{ tag: 'g', attributes: 'x' }] },
    { ...request, shown: Array.from({ length: most + 1 }, () => shown[1]) }]) {
    assert.ok(problems(requestSchema, bad).length, JSON.stringify(bad).slice(0, 80));
    assert.throws(() => derive(bad), (/** @type {any} */ e) => e.code === 'PROPOSAL_REQUEST_INVALID');
  }
});

test('the answer holds the model to the form asked and marks each operation derived only where its event reaches every circuit it names', () => {
  assert.deepEqual(problems(answerForm(), told), [], 'the test\'s model answer is in the form asked');
  const out = run(ports, request, () => evidence(told));
  assert.deepEqual(problems(resultSchema, out), []);
  assert.equal(out.status, 'PROPOSED');
  const sc = out.scenarios[0];
  assert.equal(sc.identity, 'proposed');
  assert.equal(sc.basis, 'inferred');
  assert.equal(sc.port, undefined, 'only what the contract takes is given back');
  assert.deepEqual(Object.fromEntries(sc.operations.map((/** @type {any} */ o) => [o.id, o.basis])), { receive: 'derived', 'check-room': 'derived', make: 'derived', 'start-up': 'inferred' });
  // Every circuit no operation names is unassigned, by rule: here all but the five the scenario's operations name.
  const named = ['src-main-on-line-225', 'src-main-full', 'src-main-shape', 'src-main-make-shape', 'src-main-initialize'];
  assert.deepEqual(out.unassigned.map((/** @type {any} */ u) => u.at.circuit).sort(), Object.keys(revision.sources).filter((id) => !named.includes(id)).sort());
  const circle = out.events.find((/** @type {any} */ e) => e.port === 'on-line-225');
  assert.equal(circle.source, 'src-main-on-line-225');
  assert.ok(circle.reaches >= 6 && circle.guards >= 2, JSON.stringify(circle));
  // The page's document: proposed by the run that answered, held to the scenarios contract, every binding resolved on the revision.
  const doc = proposalOf(out, 'run-1');
  assert.deepEqual(problems(scenariosSchema, doc), []);
  const read = readScenarios({ [SCENARIOS]: JSON.stringify(doc) }, revision, scenariosSchema);
  assert.equal(read.refused, undefined, (read.refused ?? []).join('; '));
  assert.equal(read.same, true);
});

test('an answer not in the form asked, or no answer, proposes nothing and says why', () => {
  for (const [given, code] of /** @type {const} */ ([[evidence({ scenarios: [] }), 'PROPOSAL_NOT_IN_FORM'], [evidence('words'), 'PROPOSAL_NOT_IN_FORM'],
    [evidence(null, 'RESPONSE_FORMAT_NOT_SATISFIED'), 'RESPONSE_FORMAT_NOT_SATISFIED'], [{ contractId: 'model-ask-evidence.v1', payload: null }, 'MODEL_NOT_ANSWERED']])) {
    const out = run(ports, request, () => given);
    assert.deepEqual(problems(resultSchema, out), []);
    assert.deepEqual([out.status, out.code], ['NOT_PROPOSED', code]);
    assert.equal(proposalOf(out, 'run-1'), null);
  }
});

test('the form is one the API catalogue\'s New command takes, with no route', () => {
  const authored = authoredOf({ ...form, ports: JSON.stringify(form.ports) });
  assert.deepEqual(authored.ports.map((/** @type {any} */ p) => p.name), ['derive', 'ask', 'answer']);
  assert.equal(authored.output, 'propose-project-scenarios-result.v1');
  assert.equal(form.method, undefined);
});

test('the twin keeps every step but the ask, which a declared read answers, and its fixture expects what the command answers', () => {
  const recorded = { request, answered: evidence(told) };
  const twin = twinOf(recorded);
  assert.equal(twin.form.id, `${ID}-fixture`);
  assert.deepEqual(twin.form.ports.map((/** @type {any} */ p) => [p.name, p.platform]), [['derive', 'sda-authority-transformation-port.v1'], ['ask', 'sda-embodiment-plan-port.v1'], ['answer', 'sda-authority-transformation-port.v1']]);
  assert.deepEqual(twin.form.ports[0], ports[0]);
  assert.deepEqual(twin.form.ports[2], ports[2]);
  assert.deepEqual(twin.fixtures, [{ input: request, expected: run(ports, request, () => recorded.answered) }]);
  assert.equal(twin.fixtures[0].expected.status, 'PROPOSED');
  assert.throws(() => twinOf({ request, answered: evidence({ scenarios: [] }) }), /NOT_PROPOSED/);
});
