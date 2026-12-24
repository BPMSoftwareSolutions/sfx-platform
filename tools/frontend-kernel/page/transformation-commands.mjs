// Compile the adopted rule into an API catalogue transformation. Do not
// interpret its dispositions here. Only the resolver supplies those.
import assert from 'node:assert/strict';
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { fixtureRun } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { sha256, canonical } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { storedText } from '../../../live-circuit/circuit/api-catalogue/js/declaration.js';
import selection from './resolver-provider.json' with { type: 'json' };

// A source step reads the given fields and earlier steps by name. A
// transformation port uses root for the request and let for step results.
// Expand named expressions in fresh scopes, preserving every local iterator.
export function expressionOf(src) {
  const names = new Map(src.named.map(n => [n.id, n.expression]));
  const inputs = new Set(src.given.map(g => g.name)), bound = new Set();
  let sequence = 0;
  function lower(node, frame = null) {
    if (!node || typeof node !== 'object' || node.op === 'literal') return node;
    if (Array.isArray(node)) return node.map(v => lower(v, frame));
    if (node.op === 'call') {
      const name = 'invoke' + sequence++;
      assert.ok(names.has(node.target), node.target);
      return { op: 'let', bindings: { [name]: lower(node.value, frame) }, value: lower(names.get(node.target), name) };
    }
    if (node.op === 'path' && !node.from) {
      if (frame) return { ...node, from: frame };
      const [head, ...tail] = node.path.split('.');
      if (inputs.has(head)) return { ...node, from: 'root' };
      assert.ok(bound.has(head), 'Unknown step ' + head);
      return { ...node, from: head, path: tail.join('.') };
    }
    // An object's fields and a let's bindings are maps of expressions, never a node: each value is lowered, whatever its key.
    const each = (/** @type {any} */ m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, lower(v, frame)]));
    if (node.op === 'object' && node.fields) return { ...node, fields: each(node.fields) };
    if (node.op === 'let' && node.bindings) return { ...each({ ...node, bindings: null }), bindings: each(node.bindings) };
    return each(node);
  }
  const bindings = {};
  for (const step of src.steps) {
    assert.deepEqual(Object.keys(step).sort(), ['expression', 'name']);
    assert.ok(!bound.has(step.name) && !inputs.has(step.name));
    bindings[step.name] = lower(step.expression);
    bound.add(step.name);
  }
  const last = src.steps.at(-1).name;
  const value = bindings[last];
  delete bindings[last];
  return { op: 'let', bindings, value };
}

export function resolverCommand(D = bundle()) {
  const src = D.resolver, id = D.ruleset.capability;
  assert.equal(src.id, id);
  assert.equal(sha256(canonical(src)), D.ruleset.digest);
  const { address, semantics } = selection.declaration;
  assert.equal(sha256(storedText(selection.declaration)), selection.digest);
  const [binding] = semantics.capabilities;
  assert.equal(binding.provider, address.id);
  assert.equal(binding.projectionTarget, D.ruleset.kernel);
  assert.equal(binding.status, 'ADMITTED');
  const estateProvider = { providerId: address.id, declarationProfile: semantics.catalogType, capabilities: semantics.capabilities };
  const expression = expressionOf(src);
  const fixtures = D.fixtures.fixtures.map(f => {
    const run = fixtureRun(D, f);
    assert.ok(run.holds && !run.caught && run.outcome === f.expect, f.id);
    const expected = run.result;
    assert.deepEqual(evaluate(expression, { root: f.given }), expected, f.id);
    return { input: f.given, expected };
  });
  assert.ok(fixtures.some(f => f.expected.disposition === D.ruleset.proposes));
  return { id, meaning: src.intent, telemetry: 'project.resolution', output: D.ruleset.record, fixtures,
    ports: [{ name: 'resolve', platform: binding.capabilityId, configuration: { expression, providerId: address.id, estateProvider } }] };
}
