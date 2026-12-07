// In the estate stands on a run as Maintenance reads it (js/reads.js runRead, circuitRead), over the retained API evidence of
// run 321bffd5 (docs/capability-experience/evidence/321bffd5, answered through the client's workspace adapter by
// experience-kept.mjs keptReads): every circuit the run reached is drawn from its declaration (js/circuit-of.js) and holds
// the circuit contract; the run holds the run contract (js/run-of.js runOf); and the result it is lit by (resultOf) places
// every execution once, under the step that made it, each lit by the variant it returned as its circuit declares it.
// Nothing expected is typed here: each expectation is read from the timeline and the declarations themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keptReads, RUNS } from '../experience-kept.mjs';
import { capabilitiesOf } from '../experience-timeline.js';
import { runRead, circuitRead } from './js/reads.js';
import { circuitOf } from './js/circuit-of.js';
import { runOf, resultOf } from './js/run-of.js';
import { W, contracts, holds } from './js/data.js';

const R = RUNS.find((r) => r.id.startsWith('321bffd5'));
const read = await keptReads(R);
const { run, built } = await runRead(read, R.id);
const T = built.timeline;
/** @type {Record<string, any>} */
const circuits = {};
for (const c of capabilitiesOf(built)) circuits[c.capability] = circuitOf(await circuitRead(read, c, built.run), { checks: W['review-checks'] });

test('the run is read whole, and every capability it reached is read from its declaration', () => {
  assert(run && !built.refused);
  assert(T.executions.length > 1);
  assert.deepEqual(Object.keys(circuits).sort(), [...new Set(T.executions.map((x) => x.capability))].sort());
});

test('every circuit the run reached holds the circuit contract, its steps those its declaration names', () => {
  for (const [id, c] of Object.entries(circuits)) {
    assert.deepEqual(holds(contracts, id, c), [], id);
    assert.equal(c.id, id);
    assert(c.operations.length, `${id} draws no step`);
  }
});

test('the run holds the run contract, every execution with its parent and the step that made it', () => {
  const doc = runOf(T, { file: `GET /sfx/v1/runs/${R.id}/events`, through: 'live-circuit/circuit/experience-timeline.js', state: String(run.state ?? 'completed') });
  assert.deepEqual(holds(contracts, 'run', doc), []);
  assert.equal(doc.root, T.executions[0].capability);
  assert.deepEqual(doc.executions.map((x) => [x.key, x.parent, x.by]), T.executions.map((x) => [x.key, x.parent, x.by]));
});

test('the result places every execution once, under the step that made it, lit by the variant it returned', () => {
  const r = resultOf(T, circuits), seen = [];
  const walk = (/** @type {any} */ node) => {
    seen.push(node.key);
    const x = T.executions.find((y) => y.key === node.key), c = circuits[x.capability];
    const declared = c.then.variants.find((v) => v.id === (x.variant ?? x.disposition));
    assert.equal(node.outcome.id, x.variant ?? x.disposition ?? 'RUNNING', node.key);
    assert.equal(node.outcome.classification, declared?.classification ?? 'unmatched', node.key);
    assert.deepEqual(node.steps.map((s) => s.op), c.operations.map((o) => o.name), node.key);
    for (const s of node.steps) for (const child of s.children) {
      assert.equal(T.executions.find((y) => y.key === child.key).by, s.op, child.key);
      walk(child);
    }
  };
  walk(r);
  assert.deepEqual(seen.sort(), T.executions.map((x) => x.key).sort());
});
