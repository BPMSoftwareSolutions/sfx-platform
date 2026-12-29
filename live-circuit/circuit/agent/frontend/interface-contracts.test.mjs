// @ts-check
// Every canonical feature Project code registers names a request and an outcome contract, and each one is a schema of its own
// (frontend/contracts/flow/<id>.schema.json), registered and served. Each is written from its feature by rule, never beside it: the
// request's properties are exactly the feature's input fields, each held to the schema the feature's Background declares, and the
// outcome's statuses are exactly the feature's outcomes in order. The feature settles it, so a field or an outcome added to the
// Gherkin fails here until its contract says the same. Every range of the coding agent's page therefore binds, through the scenario
// the line map names, to contracts that exist and that say what the feature says.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/interface-contracts.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { unknown } from '../../contract-check.js';
import { coverageOf, inputWords } from '../../sej/js/coverage.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import registry from '../registry.json' with { type: 'json' };

const AGENT = 'live-circuit/circuit/agent/', at = (/** @type {string} */ file) => new URL('../' + file, import.meta.url);
const FLOW = 'frontend/contracts/flow/', ID = 'https://www.sidefx.io/contracts/sfx-platform/agent/frontend/flow/';
const DIR = new URL('./contracts/flow/', import.meta.url);
const flow = new Map(readdirSync(DIR).map((f) => [f.replace(/\.schema\.json$/, ''), JSON.parse(readFileSync(new URL(f, DIR), 'utf8'))]));
/** Each registered feature, by the path the registry and the line map name it with. @type {Map<string, any>} */
const features = new Map([...registry.features, ...registry.interface].map((file) => [AGENT + file, featureOfGherkin(readFileSync(at(file), 'utf8')).spec]));
/** Project code's own interface features, the ones whose outcomes this holds to a decision. @type {Map<string, any>} */
const iface = new Map(/** @type {string[]} */ (registry.interface).map((file) => [AGENT + file, featureOfGherkin(readFileSync(at(file), 'utf8')).spec]));
/** A schema compared without the words it is annotated with, so only what it asserts is held. @param {any} x */
const bare = (x) => JSON.stringify(x, (k, v) => (k === 'description' || k === 'title' ? undefined : v));
/** The circuit the compiler writes from a feature, as Build writes it. @param {any} spec */
const circuitOf = (spec) => applySejEdits({}, [{ source: spec.id, feature: spec }])[spec.id];

test('every feature Project code registers names a request and an outcome contract, each a schema of its own, registered and served', () => {
  for (const [file, spec] of features) for (const id of [spec.input.contract, spec.outcomeContract]) {
    assert.ok(flow.has(id), `${file} names ${id} and there is no ${FLOW}${id}.schema.json`);
    const s = flow.get(id), parts = [s, ...(s.allOf ?? [])];
    assert.equal(s.$id, `${ID}${id}.json`, `${FLOW}${id}.schema.json names another contract`);
    assert.deepEqual(unknown(s), [], `${FLOW}${id}.schema.json`);
    assert.ok(registry.contracts.includes(`${FLOW}${id}.schema.json`), `${FLOW}${id}.schema.json is not registered`);
    assert.equal(CIRCUIT_FILES.get(`/circuit/agent/${FLOW}${id}.schema.json`)?.[0], `agent/${FLOW}${id}.schema.json`, `${FLOW}${id}.schema.json is not served`);
    if (/\.v\d+$/.test(id)) assert.ok(parts.some((x) => x.properties?.contractId?.const === id) && parts.some((x) => x.required?.includes('contractId')), `${id} must require its own contractId`);
    assert.equal(s.examples, undefined, `${FLOW}${id}.schema.json carries examples into the client`);
  }
});

test('each request is exactly its feature\'s input, and each outcome states exactly its feature\'s outcomes', () => {
  for (const [file, spec] of features) {
    const r = flow.get(spec.input.contract), o = flow.get(spec.outcomeContract), fields = /** @type {any[]} */ (spec.input.fields);
    assert.equal(r.additionalProperties, false, `${spec.input.contract} admits fields ${file} does not declare`);
    assert.deepEqual(Object.keys(r.properties).filter((k) => k !== 'contractId'), fields.map((f) => f.name), `${spec.input.contract} and ${spec.id}'s input`);
    for (const f of fields) assert.equal(bare(r.properties[f.name]), bare(f.schema), `${spec.input.contract}'s ${f.name} differs from ${spec.id}'s input`);
    assert.deepEqual([...r.required].sort(), ['contractId', ...fields.filter((f) => f.required !== false).map((f) => f.name)].sort(), spec.input.contract);
    assert.deepEqual(o.properties?.status?.enum, spec.outcomes.map((/** @type {any} */ x) => x.id), `${spec.outcomeContract}'s statuses and ${spec.id}'s outcomes`);
  }
});

test('every provider step takes a contract that exists: the feature\'s own, another flow contract, or the provider\'s own request', () => {
  for (const [file, spec] of features) for (const p of spec.providers ?? []) for (const takes of p.takes ?? []) {
    const own = takes === spec.input.contract || takes === spec.outcomeContract;
    assert.ok(own || flow.has(takes) || flow.has(`${p.id}-request.v1`) && takes === `${p.id}-request.v1`,
      `${file}: step ${p.step} takes ${takes}, which is no contract`);
  }
});

test('every outcome is decided by a step its own feature declares, so the compiler leaves no condition open', () => {
  for (const [file, spec] of iface) {
    const steps = new Set(/** @type {any[]} */ (spec.providers).map((p) => p.step));
    for (const o of spec.outcomes) {
      assert.ok(o.decidedBy, `${file}: nothing decides ${o.id}, so the circuit the compiler writes leaves its condition open`);
      assert.ok(steps.has(o.decidedBy.step), `${file}: ${o.id} is decided by ${o.decidedBy.step}, which is no step of the feature`);
    }
    // The scaffold writes an open expression - a literal with no value - for an outcome nothing decides.
    for (const o of circuitOf(spec).outcomes)
      assert.notDeepEqual(o.when, { op: 'literal', value: null }, `${file}: ${o.id}'s condition is open in the circuit`);
  }
});

test('with its deciding step bound to its outcome contract, every status that contract admits reaches an outcome', () => {
  for (const [file, spec] of iface) {
    const src = circuitOf(spec), answer = flow.get(spec.outcomeContract);
    // What bind-provider-port supplies in a project: the deciding step answers the feature's own outcome contract, so the
    // verifier reads the statuses from the contract rather than guessing a domain.
    src.providers = [...new Set(spec.outcomes.map((/** @type {any} */ o) => o.decidedBy.step))]
      .map((step) => ({ id: /** @type {any[]} */ (src.steps).find((s) => s.name === step)?.provider, answer }));
    const cov = coverageOf(src);
    assert.deepEqual(cov.unbounded, [], `${file}: the verifier has no domain for ${cov.unbounded.join(', ')}`);
    assert.deepEqual(cov.reads.map((r) => r.values), src.providers.map(() => spec.outcomes.map((/** @type {any} */ o) => o.id)),
      `${file}: the statuses tried are not ${spec.outcomeContract}'s`);
    assert.deepEqual(cov.gaps.map((/** @type {any} */ g) => inputWords(g)), [], `${file}: a status its contract admits reaches no outcome`);
  }
});

test('every range of the coding agent\'s page binds to contracts that exist', () => {
  const map = JSON.parse(readFileSync(new URL('../../../../docs/frontend-kernel/agent-page-traceability-2026-12-28/map.json', import.meta.url), 'utf8'));
  const bound = new Set();
  for (const { lines: [from, to], does, scenarios } of map.units) for (const { feature, scenario } of scenarios) {
    const spec = features.get(feature);
    assert.ok(spec, `${from}-${to} ${does}: ${feature} is not a registered feature`);
    for (const id of [spec.input.contract, spec.outcomeContract]) {
      assert.ok(flow.has(id), `${from}-${to} ${does}: ${scenario} stands in ${spec.id}, which names ${id} and has no contract`);
      bound.add(id);
    }
  }
  assert.equal(map.units.reduce((/** @type {number} */ n, /** @type {any} */ u) => n + (u.lines[1] - u.lines[0] + 1), 0), map.lines,
    'every line of the page is in a range');
  assert.ok(bound.size >= 2, 'the page binds to contracts');
});
