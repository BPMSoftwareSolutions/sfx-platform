// A capability's operations read whole (the API catalogue's read-capability-operations, generation 56), as Maintenance's graph takes them,
// from the retained API evidence (docs/maintenance/evidence/2026-12-12/estate-reads, GET only on api-staging, beside the 2026-12-11 scenario
// and details reads of the same capability): each call names the scenario its execution authority says it runs, each for-each carries its
// collection, element paths, body, provider and bound as its authority declares them, and the graph holds the engine's graph contract with
// the read and without it. A call no read gives a target to is drawn
// as running a scenario not read (null), and still holds the contract. Nothing expected is typed here: every expectation is the read's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems } from '../contract-check.js';
import { graphOfReads } from './js/graph-of.js';
import { sweepOf } from './js/sweep-of.js';
import { W } from './js/data.js';

const gz = async (/** @type {string} */ p) => JSON.parse(gunzipSync(await readFile(new URL(p, import.meta.url))).toString('utf8'));
const graphKept = await gz('../../../docs/maintenance/evidence/2026-12-11/maintenance-graph/reads.json.gz');
const estateKept = await gz('../../../docs/maintenance/evidence/2026-12-12/estate-reads/reads.json.gz');
const graphContract = JSON.parse(await readFile(new URL('../sej/contracts/graph.schema.json', import.meta.url), 'utf8'));
const sweepContract = JSON.parse(await readFile(new URL('../sej/contracts/sweep.schema.json', import.meta.url), 'utf8'));
const answer = (/** @type {any} */ kept, /** @type {RegExp} */ path) => kept.answers.find((/** @type {any} */ a) => a.status === 200 && path.test(a.path))?.body;
const catalogue = answer(graphKept, /^\/circuits$/);

const OV3 = 'request-capability-from-objective-v3', FOREACH = 'analyze-provider-bindings';
const ov3 = { deck: answer(graphKept, /\/scenario\?/), details: answer(graphKept, new RegExp(`/${OV3}/details$`)), operations: answer(estateKept, new RegExp(`/${OV3}/operations$`)) };
const each = { deck: answer(estateKept, new RegExp(`/${FOREACH}/scenario\\?`)), details: answer(estateKept, new RegExp(`/${FOREACH}/details$`)), operations: answer(estateKept, new RegExp(`/${FOREACH}/operations$`)) };
/** Every operation the read declares, by its ID. @param {any} read */
const declaredOf = (read) => new Map(read.scenarios.flatMap((/** @type {any} */ s) => (s.authority?.operations ?? []).map((/** @type {any} */ a) => [a.operationId, a])));
/** @param {any} g */
const opsOf = (g) => g.scenarios.flatMap((/** @type {any} */ s) => s.operations.map((/** @type {any} */ o) => ({ ...o, scenario: s.id })));

test('the evidence answered: the operations read of a capability that calls its own scenarios and of one that walks a for-each, beside their details reads', () => {
  for (const r of [ov3, each]) {
    assert(r.deck && r.details && r.operations);
    assert.equal(r.operations.contractId, 'capability-operations.v1');
    assert.equal(r.operations.capabilityId, r.details.capabilityId);
  }
  assert(opsOf(graphOfReads(ov3)).some((o) => o.kind === 'invoke-scenario'));
  assert(opsOf(graphOfReads(each)).some((o) => o.kind === 'for-each'));
});

test('with the operations read, the graph holds the graph contract and keeps every step the details read gives, in its order', () => {
  for (const r of [ov3, each]) {
    const bare = graphOfReads({ deck: r.deck, details: r.details, catalogue }), whole = graphOfReads({ ...r, catalogue });
    assert.deepEqual(problems(graphContract, whole), [], r.details.capabilityId);
    assert.deepEqual(problems(graphContract, bare), [], r.details.capabilityId);
    assert.deepEqual(opsOf(whole).map((o) => [o.scenario, o.operationId, o.kind]), opsOf(bare).map((o) => [o.scenario, o.operationId, o.kind]));
  }
});

test('each call names the scenario its execution authority says it runs', () => {
  const declared = declaredOf(ov3.operations);
  const calls = opsOf(graphOfReads({ ...ov3, catalogue })).filter((o) => o.kind === 'invoke-scenario');
  assert(calls.length > 0);
  for (const o of calls) assert.equal(o.targetScenarioId, declared.get(o.operationId)?.scenarioId ?? o.targetScenarioId, o.operationId);
  assert(calls.every((o) => typeof o.targetScenarioId === 'string'));
});

test('each for-each carries its collection, element paths, body, provider and bound as its authority declares them', () => {
  const declared = declaredOf(each.operations);
  const loops = opsOf(graphOfReads({ ...each, catalogue })).filter((o) => o.kind === 'for-each');
  assert(loops.length > 0);
  for (const o of loops) {
    const a = declared.get(o.operationId);
    assert(a, o.operationId);
    assert.equal(o.forEach.collection, a.collectionValuePath);
    assert.equal(o.forEach.body, a.bodyCapabilityId);
    assert.equal(o.forEach.provider, a.providerId);
    assert.equal(o.forEach.bound, a.maximumIterations);
    assert.equal(o.forEach.element.request, a.requestPath);
    assert.equal(o.forEach.element.result, a.resultPath);
  }
  // Without the read, the same for-each is drawn with its members absent, never made up.
  for (const o of opsOf(graphOfReads({ deck: each.deck, details: each.details, catalogue })).filter((x) => x.kind === 'for-each'))
    assert.deepEqual(o.forEach, { collection: null, element: {}, body: null, provider: null, bound: null });
});

test('a call no read gives a target to runs a scenario not read: its target is null, and the graph still holds the contract', () => {
  const details = { ...ov3.details, sets: { ...ov3.details.sets, execution_operations: ov3.details.sets.execution_operations.map((/** @type {any} */ r) => ({ ...r, target_scenario_id: null })) } };
  const deck = { ...ov3.deck, operationBindings: (ov3.deck.operationBindings ?? []).map((/** @type {any} */ b) => ({ ...b, targetScenarioId: null })) };
  const g = graphOfReads({ deck, details, catalogue });
  const calls = opsOf(g).filter((o) => o.kind === 'invoke-scenario');
  assert(calls.length > 0);
  assert(calls.every((o) => o.targetScenarioId === null));
  assert.deepEqual(problems(graphContract, g), []);
  // The operations read gives each its target back.
  const read = opsOf(graphOfReads({ deck, details, catalogue, operations: ov3.operations })).filter((o) => o.kind === 'invoke-scenario');
  assert(read.every((o) => typeof o.targetScenarioId === 'string'));
});

test('the sweep counts a for-each as read only by its id and position until the operations read gives it whole, and names that read', () => {
  const sweepWith = (/** @type {any} */ g) => sweepOf({ circuits: catalogue, graphs: { [g.capability.id]: g }, at: graphKept.read.at, words: W.surface.agent.sweep });
  const unread = (/** @type {any} */ s) => s.findings.filter((/** @type {any} */ f) => f.class === 'operation-unread').reduce((/** @type {number} */ n, /** @type {any} */ f) => n + f.count, 0);
  const bare = graphOfReads({ deck: each.deck, details: each.details, catalogue }), whole = graphOfReads({ ...each, catalogue });
  const kinds = opsOf(bare).map((o) => o.kind), loops = kinds.filter((k) => k === 'for-each').length, projections = kinds.filter((k) => k === 'project-state').length;
  assert(loops > 0);
  assert.equal(bare.read.operations, undefined);
  assert.equal(whole.read.operations, true);
  assert.deepEqual(problems(graphContract, whole), []);
  const before = sweepWith(bare), after = sweepWith(whole);
  assert.equal(unread(before), loops + projections);
  assert.equal(unread(after), projections);
  for (const s of [before, after]) assert.deepEqual(problems(sweepContract, s), []);
  assert(!before.read.from.includes(`/workspace/circuits/${FOREACH}/operations`));
  assert(after.read.from.includes(`/workspace/circuits/${FOREACH}/operations`));
  // The read the sweep names is one the evidence holds.
  assert(estateKept.read.paths.includes(`/circuits/${FOREACH}/operations`));
});
