// Inventory the fields touched by scenario selection and document construction over retained API evidence.
// This is coverage of these runs only. Other declaration shapes can exercise other branches.
import assert from 'node:assert/strict';
import { RUNS, keptReads } from '../../live-circuit/circuit/experience-kept.mjs';
import { capabilitiesOf } from '../../live-circuit/circuit/experience-timeline.js';
import { readCircuit, ranScenarios, circuitDocument } from '../../live-circuit/circuit/experience-derive.js';
import { runRead } from '../../live-circuit/circuit/workbench/js/reads.js';

const fields = new Set();
function observe(value, path) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(item => observe(item, path + '[]'));
  return new Proxy(value, { get(target, key) {
    if (typeof key !== 'string' || !Object.hasOwn(target, key)) return target[key];
    const name = path + '.' + key;
    fields.add(name);
    return observe(target[key], name);
  } });
}
function project(value, path) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(item => project(item, path + '[]'));
  return Object.fromEntries(Object.entries(value).filter(([key]) => fields.has(path + '.' + key))
    .map(([key, v]) => [key, project(v, path + '.' + key)]));
}
const bytes = value => Buffer.byteLength(JSON.stringify(value));
const runs = [];
for (const run of RUNS.filter(r => /^(321bffd5|ebf2933f)/.test(r.id))) {
  const read = await keptReads(run), { built } = await runRead(read, run.id);
  const selections = capabilitiesOf(built);
  let fullBytes = 0, projectedBytes = 0;
  for (const c of selections) {
    const full = await readCircuit(read, c, built.run);
    const scenarios = full.scenarios.map(s => ({ ...s, body: observe(s.body, 'scenario') }));
    ranScenarios(built.run, c.capability, c.roots, scenarios[0].body);
    const details = full.details && { ...full.details, body: observe(full.details.body, 'details') };
    const expected = circuitDocument(full);
    assert.deepEqual(circuitDocument({ scenarios, details }), expected);
    const compact = {
      scenarios: full.scenarios.map(s => ({ ...s, body: project(s.body, 'scenario') })),
      details: full.details && { ...full.details, body: project(full.details.body, 'details') },
    };
    assert.deepEqual(circuitDocument(compact), expected);
    assert.deepEqual(ranScenarios(built.run, c.capability, c.roots, compact.scenarios[0].body),
      ranScenarios(built.run, c.capability, c.roots, full.scenarios[0].body));
    fullBytes += bytes(full);
    projectedBytes += bytes(compact);
  }
  runs.push({ run: run.id, capabilities: selections.length, fullBytes, projectedBytes });
}
assert.equal(runs.length, 2);
console.log(JSON.stringify({ runs, fields: [...fields].sort() }, null, 2));
