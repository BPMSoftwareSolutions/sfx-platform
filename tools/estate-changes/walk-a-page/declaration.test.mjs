// The estate's declaration of Walk A Page holds the canonical feature's own rules and contracts.
//
// The feature (tools/page-circuits/features/walk-a-page.feature) is the first upstream contract. Two
// things run its rules: the frontend kernel, on the circuit the feature compiles to, and the estate, on
// the declaration in walk-a-page.capability. They are in step only when the declaration is the feature's
// circuit moved onto the two names a pipeline sees, with the two deviations declaration.mjs states — and
// when the answers agree on every case the feature declares.
//
// Structure is checked as well as behaviour because the twelve cases do not tell every rule apart: before
// this, `answer` matched each press to the walk by the control's name rather than by its place in the
// order, and no case presses one control twice, so both answered the same. A rule that differs fails here
// whether or not a case catches it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { declared, expected } from './declaration.mjs';

const declaration = await declared();
const feature = await expected();

test('the declared request contract is the one the Background names', () => {
  assert.deepEqual(declaration.request, feature.request);
});

test('the declared result contract is the one the feature answers with', () => {
  assert.deepEqual(declaration.result, feature.result);
});

test('the asked transformation is the feature\'s own rules, read off the request', () => {
  assert.deepEqual(declaration.asked, feature.asked);
});

test('the answer transformation is the feature\'s own rules, over the walk the estate hands it', () => {
  assert.deepEqual(declaration.answer, feature.answer);
});

test('the walk is asked for once when the request is admitted, and not at all when it is refused', () => {
  assert.equal(declaration.walked, 'operation walk-a-page.walked kind for-each port walk-a-page-walked over opens max 1');
});

// The estate's pipeline: asked, then the for-each over the list asked opens, then answer over its answers.
const walk = (/** @type {any} */ one) => {
  const root = { contractId: 'walk-a-page-request.v1', ...one.given };
  const asked = evaluate(declaration.asked, { input: root, root });
  assert.ok(Array.isArray(asked.opens), 'asked.opens is the for-each\'s list: ' + JSON.stringify(asked.opens));
  const ran = asked.opens.map(() => one.answers?.walked ?? null);
  return { reached: asked.opens.length > 0, answer: evaluate(declaration.answer, { input: ran, root }) };
};

for (const one of feature.cases) {
  test(`the declaration answers the feature's case: ${one.label}`, () => {
    const { reached, answer } = walk(one);
    assert.equal(reached, one.outcome !== 'REFUSED', 'the walk ran');
    // A case names what it checks by path, as the kernel reads it.
    const valueAt = (/** @type {string} */ path) => path.split('.').reduce((/** @type {any} */ v, k) => (v == null ? v : v[k]), answer);
    for (const [path, value] of Object.entries(one.check)) assert.deepEqual(valueAt(path), value, path);
    assert.equal(answer.status, one.check.status);
  });
}

// Shapes no fixture covers. The twelve cases cannot tell every rule apart: each press in them names its own
// control, so a rule that matches a press to the walk by the control's name answers exactly as the
// feature's rule does, which matches it by its place in the order. These pin the feature's rule.
const AT = 'https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project';
const press = (/** @type {string} */ control, /** @type {boolean} */ offered, /** @type {string} */ words, /** @type {string[]} */ controls) =>
  ({ control, does: 'press', offered, done: offered, at: AT, controls, words, text: null });
const opened = { answered: true, ready: true, at: AT, opened: { controls: ['act:new-project'], words: 'Project code' }, code: null };
const given = (/** @type {any[]} */ presses) => ({ address: '/circuit/agent?frontend=project', ready: '[data-form="projectName"]', presses, settle: 2 });
const TWICE = given(['act:new-project', 'act:cancel-project', 'act:new-project']);
const walkedTwice = (/** @type {boolean} */ lastOffered) => ({
  ...opened,
  steps: [
    press('act:new-project', true, 'Name it', ['act:cancel-project']),
    press('act:cancel-project', true, 'Project code', ['act:new-project']),
    lastOffered ? press('act:new-project', true, 'Name it', ['act:cancel-project']) : press('act:new-project', false, 'Signed out', ['act:sign-in']),
  ],
});

test('a control pressed twice is answered twice, each at its own place in the order', () => {
  const { reached, answer } = walk({ given: TWICE, answers: { walked: walkedTwice(true) }, outcome: 'WALKED', check: {} });
  assert.equal(reached, true);
  assert.equal(answer.status, 'WALKED');
  assert.deepEqual(answer.presses.map((/** @type {any} */ p) => [p.control, p.words]), [
    ['act:new-project', 'Name it'], ['act:cancel-project', 'Project code'], ['act:new-project', 'Name it'],
  ]);
});

test('a control pressed twice stops the walk at the press that failed', () => {
  const { answer } = walk({ given: TWICE, answers: { walked: walkedTwice(false) }, outcome: 'NOT_OFFERED', check: {} });
  assert.equal(answer.status, 'NOT_OFFERED');
  // Named by its place in the order: the third press, which did not land, not the first of that name, which did.
  assert.equal(answer.notOffered.control, 'act:new-project');
  assert.equal(answer.notOffered.words, 'Signed out');
  assert.deepEqual(answer.presses.map((/** @type {any} */ p) => p.offered), [true, true, false]);
});

test('a step is held to what its own press asked for, not to what some press of that name asked for', () => {
  // Two fills of one field, answered in the other order: each text is somewhere in the walk, neither at its
  // own press. A rule that looks the control up by name finds both and says the walk was made.
  const fill = (/** @type {string} */ text) => ({ control: 'input:project', does: 'fill', offered: true, done: true, at: AT, controls: ['act:create'], words: 'Name it', text });
  const asked = given([{ does: 'fill', name: 'input:project', text: 'one' }, { does: 'fill', name: 'input:project', text: 'two' }]);
  const { answer } = walk({ given: asked, answers: { walked: { ...opened, steps: [fill('two'), fill('one')] } }, outcome: 'NOT_OFFERED', check: {} });
  assert.equal(answer.status, 'NOT_OFFERED');
  assert.equal(answer.notOffered.control, 'input:project');
});
