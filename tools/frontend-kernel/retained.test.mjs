import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bindInputs, resolveInputs } from './retained.mjs';

const installed = name => JSON.parse(readFileSync(new URL(
  '../../live-circuit/circuit/workbench/js/' + name + '.sej.json', import.meta.url))).evidence;

test('recorded inputs round trip without shipping the archive in the module', () => {
  const inline = installed('models-of');
  assert.equal(resolveInputs(inline), inline);
  const bound = installed('graph-of');
  const actual = resolveInputs(bound);
  assert.ok(bound.retained.length);
  assert.ok(JSON.stringify(actual).length > JSON.stringify(bound).length);
  assert.deepEqual(bindInputs(actual, bound.retained), bound);
});

test('replay refuses changed digests, unknown keys and paths outside evidence', () => {
  const bound = installed('graph-of');
  const first = bound.retained[0];
  const change = patch => resolveInputs({ ...bound, retained: [{ ...first, ...patch }, ...bound.retained.slice(1)] });
  assert.throws(() => change({ hash: '' }), /input changed/);
  assert.throws(() => change({ keys: ['__proto__'] }), /Missing retained/);
  assert.throws(() => change({ file: 'docs/maintenance/evidence/../test.json' }), assert.AssertionError);
});

test('a retained document and a single original line replay by content digest', () => {
  const file = 'docs/capability-experience/evidence/321bffd5/bodies/003.json';
  const keys = ['output', 'invocationResult', 'result', 'delivery', 'content'];
  const text = keys.reduce((v, k) => v[k], JSON.parse(readFileSync(new URL('../../' + file, import.meta.url))));
  const [line] = text.split(/\r?\n/);
  const example = { scenario: { calls: [{ args: [text] }, { args: [line] }] }, fixtures: [{ given: { text } }] };
  const bound = bindInputs(example, [{ file, keys }, { file, keys, slice: [0, line.length] }]);
  assert.deepEqual(resolveInputs(bound), example);
  assert.ok(bound.scenario.calls.every(c => c.args[0].$retainedInput));
  assert.throws(() => bindInputs(example, [{ file, keys, slice: [0, text.length + 1] }]), /text range/);
});
