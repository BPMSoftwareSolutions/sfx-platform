// @ts-check
// expressionOf lowers a source's steps into one transformation: an object's fields and a let's bindings are maps of expressions, never a node
// themselves, so a field named op or path is lowered as the expression it holds (the evaluator takes a bare value as itself, sej.js).
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/transformation-commands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { expressionOf } from './transformation-commands.mjs';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';

test('an object whose fields are named op and path is lowered field by field, and answers what the source answers', () => {
  const src = { named: [], given: [{ name: 'sku' }], steps: [{ name: 'out', expression: { op: 'object', fields: { op: 'path', path: { op: 'path', path: 'sku' } } } }] };
  const x = expressionOf(src);
  assert.deepEqual(evaluate(x, { input: { sku: 'MUG-01' }, root: { sku: 'MUG-01' } }), { op: 'path', path: 'MUG-01' });
});

test('a let binding named path is lowered as the expression it holds', () => {
  const src = { named: [], given: [{ name: 'sku' }], steps: [{ name: 'out', expression: { op: 'let', bindings: { op: 'path', path: { op: 'path', path: 'sku' } }, value: { op: 'path', path: 'sku' } } }] };
  const x = expressionOf(src);
  assert.equal(evaluate(x, { input: { sku: 'MUG-01' }, root: { sku: 'MUG-01' } }), 'MUG-01');
});
