// The estate's declaration of the language service holds the canonical feature's own rules and contracts.
//
// The feature (live-circuit/circuit/agent/frontend/data/interface/resolve-language-service.v1.feature) is the
// first upstream contract. Two things run its rules: the frontend kernel, on the circuit the feature compiles
// to, and the estate, on the declaration in resolve-language-service.capability. They are in step only when
// the declaration is the feature's circuit moved onto the two names a pipeline sees, with the one deviation
// declaration.mjs states — and when the answers agree on every case the feature declares.
//
// Structure is checked as well as behaviour, because nine cases do not tell every rule apart: a step that
// carried the wrong name forward, or read a request field off its predecessor, would answer the same on
// every case whose value happened not to depend on it. A rule that differs fails here whether or not a case
// catches it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
// The operators the capability is written in beyond the engine's own — `matches-all` here — are registered with
// the one evaluator by importing this, exactly as the page registers them before it runs the circuit.
import '../../../live-circuit/circuit/agent/js/operators.js';
import { declared, expected, ID } from './declaration.mjs';

const declaration = await declared();
const feature = await expected();
const names = feature.circuit.steps.map((/** @type {{ name: string }} */ s) => s.name);

test('the declared request contract is the one the feature generated', () => {
  assert.deepEqual(declaration.request, feature.request);
});

test('the declared result contract is the one the feature answers with', () => {
  assert.deepEqual(declaration.result, feature.result);
});

test('every step of the feature is one operation of the pipeline, in the feature\'s order', () => {
  assert.deepEqual(declaration.operations, feature.operations);
});

// The document route derives an outcome's classification from where its status stands in the contract's enum:
// the first a success, every later one a failure. This feature declares two successes, so the document leaves
// the classifications out and the change beside it declares them, through the estate's own variant writer.
test('the document names no classification, because the document route would derive it', () => {
  assert.equal(declaration.variants, false);
});

test('the change beside it declares the feature\'s own outcomes, with its classifications', () => {
  assert.deepEqual(declaration.reconciliation, feature.reconciliation);
  const said = declaration.reconciliation.payload.variants.map((/** @type {any} */ v) => [v.variantId, v.classification]);
  assert.deepEqual(said, feature.circuit.outcomes.map((/** @type {any} */ o) => [o.id, o.classification]));
  assert.deepEqual(said.filter((/** @type {any[]} */ v) => v[1] === 'success').map((/** @type {any[]} */ v) => v[0]), ['READ', 'FOLLOWED']);
});

for (const name of names) {
  test(`the ${name} transformation is the feature's own rules, on the two names a pipeline sees`, () => {
    assert.deepEqual(declaration.steps[name], feature.steps[name]);
  });
}

test('nothing it declares names a provider: it reads what it is handed and calls nothing', () => {
  assert.equal(/"providerId"|"dependency"|kind for-each|kind invoke-capability/.test(declaration.text), false);
});

/** The estate's pipeline: each operation in turn, handed its predecessor's value and the request. */
const pipeline = (/** @type {any} */ root) => {
  let input = root;
  for (const name of names) input = evaluate(declaration.steps[name], { input, root });
  return input;
};

for (const one of feature.cases) {
  test(`the declaration answers the feature's case: ${one.label}`, () => {
    const answer = pipeline({ contractId: `${ID}-request.v1`, ...one.given });
    for (const [path, value] of Object.entries(one.check)) assert.deepEqual(answer[path], value, path);
    assert.equal(answer.status, one.check.status);
  });
}

test('the answer holds the text of no file it read', () => {
  const one = feature.cases.find((/** @type {{ label: string }} */ c) => c.label === 'A Java file');
  const answer = pipeline({ contractId: `${ID}-request.v1`, ...one.given });
  for (const file of one.given.files) assert.equal(JSON.stringify(answer).includes(JSON.stringify(file.text).slice(1, -1)), false, file.path);
});
