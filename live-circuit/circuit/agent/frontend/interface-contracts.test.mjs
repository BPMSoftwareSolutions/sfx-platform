// @ts-check
// Every Gherkin feature behind the coding agent's page is held by JSON contracts. Its input and its outcome each name a schema that says
// exactly what the feature says, every provider holds a consumer contract, every contract id has one schema, and the flow runs from the
// input to one consumer that decides the outcome (docs/scenario-driven-architecture.md). Kept answers are held to the schemas where the
// repository keeps one. frontend/page-coverage.test.mjs binds the page's lines to the same contracts.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/interface-contracts.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { inlined, problems, unknown } from '../../contract-check.js';
import { coverageOf, inputWords } from '../../sej/js/coverage.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { contracts } from '../js/data.js';
import { featuresOf, json, kept, lawOf, registry, schemaOf } from './interface-binding.mjs';

const features = featuresOf(), REPO = new URL('../../../../', import.meta.url), AGENT = new URL('../', import.meta.url);
const OWN = 'frontend/contracts/interface/', DOCUMENTS = ['interface-experience', 'page-binding'];
const shared = (/** @type {string} */ name) => json(`../sej/contracts/${name}.schema.json`);
/** Every schema a registered one may name. */
const all = [...contracts.values(), ...['consumer-contract', 'experience-contract', 'feature-spec', 'sej-source'].map(shared), ...[...kept.keys()].map((id) => /** @type {any} */ (schemaOf(id)).schema)]
  .filter((s, i, list) => list.findIndex((x) => x.$id === s.$id) === i);
const held = (/** @type {any} */ schema, /** @type {any} */ value) => problems(inlined(schema, all), value);
const bare = (/** @type {any} */ schema) => { const { description, title, ...rest } = schema; return rest; };
/** The features one contract binds together. @param {string} by */
const service = (by) => [...features.values()].filter((F) => F.by === by).map((F) => F.spec);

test('every feature behind the page is bound by one experience contract, registered and served, and the page loads none of them at start', () => {
  assert.equal(features.size, registry.features.length + registry.interface.length);
  for (const [id, F] of features) assert.ok(F.by && F.consumers.length, `${id} has no contract`);
  const files = [...registry.interfaceBindings, ...new Set([...kept.values()].filter((f) => f.startsWith(OWN)))];
  for (const file of files) {
    assert.deepEqual(CIRCUIT_FILES.get(`/circuit/agent/${file}`), [`agent/${file}`, 'application/json; charset=utf-8'], file);
    assert.ok(!registry.contracts.includes(file) && !registry.documents.some((/** @type {any} */ d) => d.file === file), `${file} would be loaded at start`);
  }
});

test('a feature’s input is exactly what its contract carries, and its outcomes are exactly the statuses its contract allows', () => {
  for (const [id, { spec }] of features) {
    const takes = schemaOf(spec.input.contract), ends = schemaOf(spec.outcomeContract);
    assert.ok(takes, `${id}: ${spec.input.contract} has no schema`);
    assert.ok(ends, `${id}: ${spec.outcomeContract} has no schema`);
    const { contractId, ...members } = takes.schema.properties, names = spec.input.fields.map((/** @type {any} */ f) => f.name);
    assert.deepEqual(contractId, { const: spec.input.contract }, id);
    if (takes.file.startsWith(OWN)) assert.deepEqual(Object.keys(members), names, `${id}: the contract carries what the feature doesn’t say`);
    assert.equal(takes.schema.additionalProperties, false, `${id}: ${spec.input.contract} lets any member through`);
    for (const f of spec.input.fields) {
      assert.ok(members[f.name], `${id}: ${spec.input.contract} has no ${f.name}`);
      assert.ok(takes.schema.required.includes(f.name) || f.required === false, `${id}: ${f.name} may be left out unsaid`);
      if (takes.file.startsWith(OWN)) assert.deepEqual(bare(members[f.name]), bare(f.schema), `${id}: ${f.name}`);
    }
    assert.deepEqual(ends.schema.properties.contractId, { const: spec.outcomeContract }, id);
    assert.deepEqual(ends.schema.properties.status.enum, spec.outcomes.map((/** @type {any} */ o) => o.id), `${id}: ${spec.outcomeContract}`);
    assert.ok(ends.schema.required.includes('status'), id);
  }
});

test('every contract id a feature or a consumer names has one schema, and every schema kept for the interface is named', () => {
  const named = new Set();
  for (const [id, { spec, consumers }] of features) {
    for (const k of [spec.input.contract, spec.outcomeContract, ...spec.providers.flatMap((/** @type {any} */ p) => p.takes ?? []), ...consumers.flatMap((/** @type {any} */ c) => [...c.consumes, ...c.produces])]) {
      assert.ok(kept.has(k), `${id} names ${k}, which has no schema`);
      named.add(k);
    }
  }
  assert.deepEqual(Object.keys(registry.interfaceContracts).filter((k) => !named.has(k) && !DOCUMENTS.includes(k)), [], 'a schema nothing names');
  const ids = new Map();
  for (const [id, file] of kept) {
    const { schema } = /** @type {any} */ (schemaOf(id));
    assert.deepEqual(unknown(schema), [], `${file} uses a keyword the check would refuse`);
    const own = schema.$id ?? file;
    assert.ok(!ids.has(own), `${id} and ${ids.get(own)} share a schema`);
    ids.set(own, id);
    if (/\.v\d+$/.test(id) && file.startsWith(OWN) && schema.properties.contractId) assert.deepEqual(schema.properties.contractId, { const: id }, file);
  }
});

for (const [id, F] of features) {
  test(`${id}: every provider holds a consumer contract that serves its scenarios, and one consumer decides the outcome`, () => {
    assert.deepEqual(lawOf(F.spec, F.consumers, service(F.by)), []);
    for (const c of F.consumers) assert.deepEqual(held(shared('consumer-contract'), c), [], `${id}: ${c.id}`);
  });
}

test('every outcome of an interface feature is decided by one of its steps, and every status its contract allows reaches an outcome', () => {
  for (const [id, { spec, file }] of features) {
    if (!registry.interface.includes(file)) continue;
    const steps = new Map(spec.providers.map((/** @type {any} */ p) => [p.step, p.id]));
    for (const o of spec.outcomes) assert.ok(steps.has(o.decidedBy?.step), `${id}: no step of the feature decides ${o.id}`);
    // The circuit the compiler writes from the feature, with its deciding step answering the outcome contract, as Build binds it.
    const circuit = applySejEdits({}, [{ source: spec.id, feature: spec }])[spec.id], ends = /** @type {any} */ (schemaOf(spec.outcomeContract)).schema;
    for (const o of circuit.outcomes) assert.notDeepEqual(o.when, { op: 'literal', value: null }, `${id}: the compiler leaves ${o.id} open`);
    circuit.providers = [...new Set(spec.outcomes.map((/** @type {any} */ o) => o.decidedBy.step))].map((s) => ({ id: steps.get(s), answer: ends }));
    const covered = coverageOf(circuit);
    assert.deepEqual(covered.unbounded, [], id);
    assert.deepEqual(covered.reads.map((/** @type {any} */ x) => x.values), circuit.providers.map(() => ends.properties.status.enum), id);
    assert.deepEqual(covered.gaps.map((/** @type {any} */ g) => inputWords(g)), [], `${id}: a status reaches no outcome`);
  }
});

test('the law catches a provider with no contract, an outcome nothing decides, and a contract that serves what no caption names', () => {
  const F = /** @type {any} */ (features.get('start-project.v1')), off = (/** @type {(c: any[]) => any[]} */ change) => lawOf(F.spec, change(structuredClone(F.consumers)));
  assert.match(off((c) => c.filter((x) => x.id !== 'estate-circuits')).join('\n'), /estate-circuits holds no consumer contract/);
  assert.match(off((c) => c.map((x) => (x.id === 'ide-js' ? { ...x, produces: x.produces.filter((/** @type {string} */ k) => k !== F.spec.outcomeContract) } : x))).join('\n'), /decided by nothing/);
  assert.match(off((c) => c.map((x) => (x.id === 'run-reads' ? { ...x, serves: [...x.serves, 'start-empty'] } : x))).join('\n'), /run-reads serves start-empty, whose caption doesn't name it/);
  const other = structuredClone(F.spec);
  other.outcomes[0].decidedBy.step = 'reached';
  assert.match(lawOf(other, F.consumers).join('\n'), /OPENED is decided by reached, and ide-js \(form\) decides/);
  assert.match(off((c) => c.map((x) => (x.id === 'run-reads' ? { ...x, produces: [F.spec.outcomeContract] } : x))).join('\n'), /one consumer decides an outcome/);
});

test('each interface contract, composed with the feature it names, is an experience contract', () => {
  for (const file of registry.interfaceBindings.filter((/** @type {string} */ f) => f.endsWith('.contract.json'))) {
    const doc = json(file), F = [...features.values()].find((x) => x.file === doc.feature);
    assert.deepEqual(held(/** @type {any} */ (schemaOf('interface-experience')).schema, doc), [], file);
    assert.ok(F, `${file} is for ${doc.feature}, which is not registered`);
    assert.equal(file, doc.feature.replace(/\.feature$/, '.contract.json'), 'a contract stands beside its feature');
    const { about, service: s, consumers } = doc;
    assert.deepEqual(held(shared('experience-contract'), { about, service: s, features: [{ scene: s.id, feature: F.spec }], consumers }), [], file);
    for (const side of s.sides) assert.deepEqual(side.by, consumers.filter((/** @type {any} */ c) => c.side === side.side).map((/** @type {any} */ c) => c.id), `${file}: ${side.side}`);
  }
});

test('a check a contract names is a file that exists', () => {
  const near = [new URL('frontend/', AGENT), AGENT, new URL('../', AGENT), REPO];
  for (const [id, { consumers }] of features) for (const c of consumers) for (const [name] of c.proven.says.matchAll(/[\w/.-]+\.test\.mjs/g)) {
    assert.ok(near.some((base) => existsSync(new URL(name, base))), `${id}: ${c.id} names ${name}`);
  }
});

test('answers the repository keeps from the live estate hold the schemas written for them', () => {
  const doc = (/** @type {string} */ file) => { const b = readFileSync(new URL('docs/' + file, REPO)); return JSON.parse((file.endsWith('.gz') ? gunzipSync(b) : b).toString('utf8')); };
  const evidence = 'maintenance/evidence/', reads = doc(evidence + '2026-12-12/estate-reads/reads.json.gz').answers, run = doc('capability-experience/evidence/321bffd5/bodies/001.json').run;
  /** @type {[string, any][]} */
  const answers = [
    ['agent-occurrence.v1', doc(evidence + '2026-12-10/api-catalogue-fixtures/proof-node-after.json').output],
    ['agent-occurrence.v1', doc('coding-agent/read-code-into-circuit/describe-numbers.json.gz').output],
    ['circuit-catalog.v1', doc(evidence + '2026-12-07/newest-run/circuits.json.gz')],
    ['capability-operations.v1', reads[0].body], ['capability-operations.v1', reads[5].body],
    ['active-host-catalog.v1', doc(evidence + '2026-12-10/api-catalogue-fixtures/active-39.json.gz')],
    ['convert-estate-capabilities-result.v1', doc(evidence + '2026-12-26/estate-conversion/answer.json.gz')],
    ['executive-financial-report.v1', doc('capability-experience/evidence/321bffd5/bodies/003.json').output.invocationResult.result],
    ['system-one-answers.v1', doc('analysis/financial-capability-authoring-2026-11-08/model-assessment.json').output],
  ];
  for (const [id, value] of answers) assert.deepEqual(held(/** @type {any} */ (schemaOf(id)).schema, value), [], id);
  // The page gathers a run's record and its events under one identity; the record is the one kept.
  assert.deepEqual(held(/** @type {any} */ (schemaOf('run-evidence.v1')).schema, { contractId: 'run-evidence.v1', runId: run.runId, state: run.state, capability: run.capability, events: [] }), []);
});

test('each contract the interface owns refuses a document that names another, says nothing, or ends where the feature doesn’t', () => {
  for (const [id, { spec }] of features) for (const k of [spec.input.contract, spec.outcomeContract]) {
    const { file, schema } = /** @type {any} */ (schemaOf(k)), says = (/** @type {any} */ v) => held(schema, v).join('\n');
    assert.match(says({}), /contractId/, `${id}: ${k} takes a document that names no contract`);
    assert.match(says({ contractId: 'another.v1' }), /contractId/, `${id}: ${k} takes another contract’s document`);
    if (file.startsWith(OWN)) assert.match(says({ contractId: k, unsaid: 1 }), /unsaid/, `${id}: ${k} takes a member nothing declares`);
    if (k === spec.outcomeContract) assert.match(says({ contractId: k, status: 'UNDECLARED' }), /status/, `${id}: ${k} takes an outcome the feature doesn’t declare`);
  }
});
