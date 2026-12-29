// Repository transformation's Test 6 (decision 23): every contract a consumer of the experience names, and each scene's request and
// outcome, is a schema of Project code's own, one per id (frontend/contracts/flow/<id>.schema.json), registered and served. A versioned one
// requires its own contractId, and every example holds. A scene's request carries exactly its feature's input, and its outcome's statuses are
// exactly its feature's outcomes. What the design computes holds the contract its consumers name. One section of the coverage map binds
// every consumer, and every word a model labels a scenario with is the project's own, its feature's or a plain one. What each consumer does
// with those contracts is held by its fixtures (tools/frontend-kernel/page/fixtures/consumers/).
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { inlined, problems, unknown } from '../../contract-check.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { contracts, registry } from '../js/data.js';
import { resolverOf } from '../js/resolution.js';
import { bundle, inputs } from './resolution-design.mjs';

const DIR = new URL('./contracts/flow/', import.meta.url), FLOW = 'frontend/contracts/flow/';
const ID = 'https://www.sidefx.io/contracts/sfx-platform/agent/frontend/flow/';
const D = bundle(), R = resolverOf(D), X = D.experience;
const FS = /** @type {any[]} */ (X.features).map((f) => f.feature), CS = /** @type {any[]} */ (X.consumers);
const named = new Set([...FS.flatMap((F) => [F.input.contract, F.outcomeContract]), ...CS.flatMap((c) => [...c.consumes, ...c.produces])]);
const flow = new Map(readdirSync(DIR).map((f) => [f.replace(/\.schema\.json$/, ''), JSON.parse(readFileSync(new URL(f, DIR), 'utf8'))]));
// Project code's own interface features name a request and an outcome of their own, in the same directory. interface-contracts.test.mjs
// holds each of those to the feature that names it, field for field and status for status; no example is kept for one yet, because
// nothing the design computes produces one.
const IFACE = new Set(/** @type {string[]} */ (registry.interface).flatMap((file) => {
  const s = featureOfGherkin(readFileSync(new URL('../' + file, import.meta.url), 'utf8')).spec;
  return [s.input.contract, s.outcomeContract];
}));
/** A document held to the flow contract of an id. @param {string} id @param {any} doc */
const held = (id, doc) => problems(inlined(flow.get(id), contracts.values()), doc);
const bare = (/** @type {any} */ x) => JSON.stringify(x, (k, v) => (k === 'description' ? undefined : v));
// Each contract's examples are design sample data, kept apart from the client and never served.
const KEPT = JSON.parse(readFileSync(new URL('../../../../docs/coverage/design/contract-examples.json', import.meta.url), 'utf8')).contracts;
const examplesOf = (/** @type {string} */ id) => KEPT[`live-circuit/circuit/agent/${FLOW}${id}.schema.json`]?.[''] ?? [];

test('every contract a consumer names is a schema of its own, registered, served and held to its own contractId', () => {
  for (const id of named) assert.ok(flow.has(id), `${id} is named by the experience and has no ${FLOW}${id}.schema.json`);
  for (const [id, s] of flow) {
    const file = `${FLOW}${id}.schema.json`, parts = [s, ...(s.allOf ?? [])];
    assert.ok(named.has(id) || IFACE.has(id) || CS.some((c) => id === `${c.id}-request.v1`), `${file} is named by no consumer, feature or interface feature, nor is it a consumer's request`);
    assert.ok(registry.contracts.includes(file), `${file} is not registered`);
    assert.equal(CIRCUIT_FILES.get('/circuit/agent/' + file)?.[0], 'agent/' + file, `${file} is not served`);
    assert.equal(s.$id, `${ID}${id}.json`, `${file} names another contract`);
    assert.deepEqual(unknown(s), [], file);
    if (/\.v\d+$/.test(id)) assert.ok(parts.some((x) => x.properties?.contractId?.const === id) && parts.some((x) => x.required?.includes('contractId')), `${id} must require its own contractId`);
    assert.equal(s.examples, undefined, `${file} carries examples into the client`);
    for (const e of examplesOf(id)) assert.deepEqual(held(id, e), [], `${id}'s example`);
  }
});

test('each scene\'s request is exactly its feature\'s input, and its outcome states exactly its feature\'s outcomes', () => {
  for (const F of FS) {
    const r = flow.get(F.input.contract), o = flow.get(F.outcomeContract), fields = /** @type {any[]} */ (F.input.fields);
    assert.equal(r.additionalProperties, false, F.input.contract);
    assert.deepEqual(Object.keys(r.properties).filter((k) => k !== 'contractId'), fields.map((f) => f.name), `${F.input.contract} and ${F.id}'s input`);
    for (const f of fields) assert.equal(bare(r.properties[f.name]), bare(f.schema), `${F.input.contract}'s ${f.name} differs from ${F.id}'s input`);
    assert.deepEqual([...r.required].sort(), ['contractId', ...fields.filter((f) => f.required !== false).map((f) => f.name)].sort(), F.input.contract);
    assert.deepEqual(o.properties?.status?.enum, F.outcomes.map((/** @type {any} */ x) => x.id), `${F.outcomeContract}'s statuses and ${F.id}'s outcomes`);
    for (const id of [F.input.contract, F.outcomeContract]) assert.ok(examplesOf(id).length, `${id} has no example`);
  }
});

test('what the design computes holds the contract its consumers name, and every contract has an example or a computed record', () => {
  const members = D.assembly.members, scope = D.obligations.obligations.map((/** @type {any} */ o) => o.id).filter((/** @type {string} */ id) => !members.includes(id));
  const computed = new Set(['sej-source', 'feature-spec']);
  /** @param {string} id @param {any} doc @param {string} what */
  const hold = (id, doc, what) => { assert.deepEqual(held(id, doc), [], what); computed.add(id); };
  for (const r of D.project.revisions) {
    const s = { rev: r.id, observed: [r.id], resolved: [r.id], inScope: scope, members, supplied: D.obligations.supplied.map((/** @type {any} */ x) => x.id), accepted: {} };
    const doc = R.document(s), A = R.assembly(s);
    hold('project-scenarios.v1', doc, `revision ${r.id}'s scenarios document`);
    hold('project-resolution.v1', R.record(s), `revision ${r.id}'s resolution record`);
    hold('project-assembly.v1', { contractId: 'project-assembly.v1', revision: doc.revision, scenarios: sha256(canonical(doc)), edges: A.edges, open: A.open, broken: A.broken, calls: A.calls }, `revision ${r.id}'s assembly`);
  }
  for (const rec of D.inference.inferences) hold('scenario-inference.v1', { ...rec, contractId: 'scenario-inference.v1' }, `the inference for ${rec.action}`);
  for (const rec of D.output.records) hold('run-output.v1', { ...rec, contractId: 'run-output.v1' }, `the output of ${rec.run}`);
  for (const id of flow.keys()) assert.ok(examplesOf(id).length || computed.has(id) || IFACE.has(id), `${id} has neither an example nor a computed record held to it`);
});

test('one section of the coverage map binds every consumer of the experience', () => {
  const map = JSON.parse(readFileSync(new URL('../../../../docs/coverage/scenario-resolution.json', import.meta.url), 'utf8'));
  const all = CS.map((c) => c.id).sort().join(' ');
  assert.ok(Object.values(map.sections).some((/** @type {any} */ s) => [...(s.consumers ?? [])].sort().join(' ') === all), 'no section of the coverage map binds every consumer');
});

test('every word a model labels a scenario with is the project\'s own, its feature\'s or a plain word', () => {
  const words = (/** @type {string} */ t) => t.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const vocab = new Set([...D.project.from.files.flatMap((/** @type {any} */ f) => words(inputs[f.file])), ...D.wording.plain]);
  for (const [id, { label }] of Object.entries(D.wording.scenarios)) {
    const o = D.obligations.obligations.find((/** @type {any} */ x) => x.id === id), own = new Set(words(JSON.stringify([o?.title, o?.spec?.title, o?.spec?.story])));
    const off = words(/** @type {string} */ (label)).filter((w) => !vocab.has(w) && !own.has(w));
    assert.ok(o && !off.length, `the wording of ${id} uses ${off.join(', ')}, which neither the project nor its feature says`);
  }
});
