// Every circuit written from a feature, checked from its own documents. No circuit is named here and none has a test file of its own: a new one is
// checked because it stands beside the rest. Each document names its feature. The feature holds the rules and the cases, and names the contracts.
//   - The circuit is what the compiler writes from the feature.
//   - Each case runs on the frontend kernel. Its input holds to the contract the feature takes, it ends at the outcome it expects, and what it
//     answers holds to the contract the feature ends in.
//   - A scenario with no case is named as not proven. It is never counted as passed.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/circuits.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { inlined, problems } from '../contract-check.js';
import { fixtureRun } from '../kernel/js/kernel.js';
import { matchesResult } from '../sej/js/feature-rules.js';
import { applySejEdits } from '../sej/js/from-sej.js';
import { kept, schemaOf } from './frontend/interface-binding.mjs';
import { compileOf } from './js/build.js';

const CIRCUIT = new URL('../', import.meta.url), TOOLS = 'tools/page-circuits/';
/** A document names what stands in the client from the client, and what stands with the tools from the repository. */
const read = (/** @type {string} */ file) => readFileSync(new URL((file.startsWith('tools/') ? '../../' : '') + file, CIRCUIT), 'utf8').replaceAll('\r\n', '\n');
const all = [...kept.keys()].map((id) => /** @type {any} */ (schemaOf(id)).schema);
/** What a document departs from in the contract it is held to, which the client registers or a tool keeps beside it. @param {string} id @param {any} value */
const departs = (id, value) => problems(inlined(/** @type {any} */ (schemaOf(id))?.schema ?? JSON.parse(read(`${TOOLS}contracts/${id}.schema.json`)), all), value);
// A page's part names the feature it serves too, and is the page's: page-sej.test.mjs has the rule write it again.
const circuits = ['agent/js/', TOOLS].flatMap((dir) => readdirSync(new URL((dir === TOOLS ? '../../' : '') + dir, CIRCUIT)).filter((f) => f.endsWith('.sej.json')).map((f) => JSON.parse(read(dir + f)))).filter((d) => d.feature && !d.of);
assert.ok(circuits.length, 'no circuit names a feature');

for (const doc of circuits) test(`${doc.file}: written from its feature, and every case holds to the feature's contracts`, async (t) => {
  const { spec, refused } = /** @type {any} */ (compileOf({ build: { words: {} } }, read(doc.feature)));
  assert.equal(refused, undefined);
  const [port] = Object.values(doc.module.original.out), source = doc.module.sources[port], { feature, ...compiled } = applySejEdits({}, [{ source: spec.id, feature: spec }])[spec.id];
  assert.deepEqual(source, { ...compiled, id: port });
  // One recorded run can prove several scenarios. Every case proves at least one.
  const cases = source.examples ?? [];
  assert.deepEqual(cases.map((/** @type {any} */ f) => f.label).sort(), [...new Set(spec.scenarios.flatMap((/** @type {any} */ s) => s.fixtures ?? []))].sort());
  for (const f of cases) {
    assert.deepEqual(departs(spec.input.contract, { contractId: spec.input.contract, ...f.given }), [], `${f.label}: its input`);
    const run = /** @type {any} */ (await fixtureRun(source, f, { world: doc.module.sources }));
    assert.equal(run.outcome, f.expect.outcome, f.label);
    assert.ok(matchesResult(run.result, f.expect.check), f.label);
    assert.deepEqual(departs(spec.outcomeContract, run.result), [], `${f.label}: what it answers`);
  }
  const unproven = spec.scenarios.filter((/** @type {any} */ s) => !s.fixtures?.length).map((/** @type {any} */ s) => s.id);
  t.diagnostic(`${cases.length} cases hold${unproven.length ? `; not proven, no case: ${unproven.join(', ')}` : ''}`);
});
