// The contract check's keywords, each held by a case that passes and one that does not: here, contains and its counts, which the
// transformation result's contract uses to require each document kind (agent/frontend/contracts/flow/repository-transformation-result.v1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, unknown } from './contract-check.js';

test('contains asks for at least one item of its form, or the counts it names', () => {
  const kinds = { type: 'array', contains: { type: 'object', required: ['kind'], properties: { kind: { const: 'feature' } } } };
  assert.deepEqual(problems(kinds, [{ kind: 'scenario' }, { kind: 'feature' }]), []);
  assert.deepEqual(problems(kinds, [{ kind: 'scenario' }]), ['$: no item holds the form it must contain']);
  assert.deepEqual(problems(kinds, []), ['$: no item holds the form it must contain']);
  const two = { type: 'array', contains: { const: 1 }, minContains: 2, maxContains: 3 };
  assert.deepEqual(problems(two, [1, 2, 1]), []);
  assert.deepEqual(problems(two, [1, 2]), ['$: only 1 of its items hold the form it must contain, where 2 are required']);
  assert.deepEqual(problems(two, [1, 1, 1, 1]), ['$: 4 items hold the form it contains, where at most 3 may']);
  // minContains 0 lets an array hold none, as JSON Schema says; contains says nothing of what isn't an array.
  assert.deepEqual(problems({ contains: { const: 1 }, minContains: 0 }, []), []);
  assert.deepEqual(problems({ contains: { const: 1 } }, 'not an array'), []);
});

test('a form under contains is read for unknown keywords as any other form is', () => {
  assert.deepEqual(unknown({ type: 'array', contains: { const: 1 }, minContains: 1, maxContains: 2 }), []);
  assert.deepEqual(unknown({ type: 'array', contains: { unevaluatedProperties: false } }), ['#/contains/unevaluatedProperties']);
});
