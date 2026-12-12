// A capability's scenarios as Maintenance reads them (shared decision 9), from the retained API evidence of one capability that lists several
// and runs other capabilities' scenarios (docs/maintenance/evidence/2026-12-11/maintenance-graph, GET only on api-staging): the reader keeps
// the scenario each step runs, Maintenance draws that step as running it and still holds its circuit contract; the graph made from the reads
// holds the engine's graph contract, holds every scenario the capability declares and nothing else, names each step's target as the details
// read does, and joins only its own scenarios; what it lists is every scenario the read lists, as the engine's scenarioOf reads it, with the
// whole graph closed while no read serves its SEJ. Nothing expected is typed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems } from '../contract-check.js';
import { circuitDocument } from '../experience-derive.js';
import { circuitOf } from './js/circuit-of.js';
import { graphOfReads, scenariosOf } from './js/graph-of.js';
import { W, contracts, holds } from './js/data.js';
import { scenarioOf } from '../sej/js/model.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-11/maintenance-graph/reads.json.gz', import.meta.url);
const kept = JSON.parse(gunzipSync(await readFile(EVIDENCE)).toString('utf8'));
const graphContract = JSON.parse(await readFile(new URL('../sej/contracts/graph.schema.json', import.meta.url), 'utf8'));
const answered = kept.answers.filter((/** @type {any} */ a) => a.status === 200);
const decks = answered.filter((/** @type {any} */ a) => /\/scenario\?/.test(a.path)).map((/** @type {any} */ a) => a.body);
const details = answered.find((/** @type {any} */ a) => /\/details$/.test(a.path))?.body;
const catalogue = answered.find((/** @type {any} */ a) => a.path === '/circuits')?.body;
const rows = (/** @type {string} */ set) => (details?.sets?.[set] ?? []).filter((/** @type {any} */ r) => r.row_state === 'ROW');
const circuitFrom = (/** @type {any} */ deck) => circuitOf(circuitDocument({ capability: deck.capabilityId, scenarios: [{ path: '', body: deck }], details: { path: '', body: details } }), { catalogue: null, emblems: {}, checks: W['review-checks'] });

test('the evidence answered: scenario reads that bind steps to scenarios, and the details read of the same capability', () => {
  assert(decks.length > 0 && details);
  assert(decks.every((d) => d.capabilityId === details.capabilityId));
  assert(decks.some((d) => (d.operationBindings ?? []).some((/** @type {any} */ b) => b.targetScenarioId)));
});

test('the reader keeps the scenario each step runs, and Maintenance draws that step as running it, holding its circuit contract', () => {
  for (const deck of decks) {
    const doc = circuitDocument({ capability: deck.capabilityId, scenarios: [{ path: '', body: deck }], details: { path: '', body: details } });
    const bound = (deck.operationBindings ?? []).filter((/** @type {any} */ b) => b.targetScenarioId).map((/** @type {any} */ b) => b.targetScenarioId);
    const ops = doc.authority.operations;
    assert.deepEqual(ops.filter((/** @type {any} */ o) => o.targetScenarioId).map((/** @type {any} */ o) => o.targetScenarioId), bound, deck.scenarioId);
    const c = circuitFrom(deck);
    assert.deepEqual(c.operations.filter((/** @type {any} */ o) => o.kind === 'invoke-scenario').map((/** @type {any} */ o) => o.calls), bound, deck.scenarioId);
    assert.deepEqual(holds(contracts, 'circuit', c), [], deck.scenarioId);
  }
});

test('the graph made from the reads holds the graph contract, and holds every scenario the capability declares and no other', () => {
  for (const deck of decks) {
    const g = graphOfReads({ deck, details, catalogue });
    assert.deepEqual(problems(graphContract, g), [], deck.scenarioId);
    assert.deepEqual(g.scenarios.map((/** @type {any} */ s) => s.id).sort(), rows('scenarios').map((/** @type {any} */ r) => r.scenario_id).sort());
    assert.deepEqual(g.scenarios.map((/** @type {any} */ s) => s.id).sort(), deck.scenarios.filter((/** @type {any} */ s) => s.owned).map((/** @type {any} */ s) => s.id).sort());
    assert.equal(g.root, rows('scenarios').find((/** @type {any} */ r) => r.is_root)?.scenario_id);
    for (const s of g.scenarios) assert.equal(s.digest?.slice('sha256:'.length), deck.scenarios.find((/** @type {any} */ x) => x.id === s.id).definitionDigest, s.id);
  }
});

test('every step of the graph is the details read\'s, and one that runs a scenario names the one the details read names', () => {
  const g = graphOfReads({ deck: decks[0], details, catalogue });
  const ops = g.scenarios.flatMap((/** @type {any} */ s) => s.operations.map((/** @type {any} */ o) => [s.id, o]));
  assert.equal(ops.length, rows('execution_operations').length);
  for (const [scenario, o] of ops) {
    const row = rows('execution_operations').find((/** @type {any} */ r) => r.scenario_id === scenario && r.operation_id === o.operationId);
    assert(row, o.operationId);
    assert.equal(o.kind, row.operation_kind);
    assert.equal(o.targetScenarioId ?? null, row.target_scenario_id ?? null, o.operationId);
  }
});

test('the graph joins only its own scenarios, by the transitions the details read routes', () => {
  const g = graphOfReads({ deck: decks[0], details, catalogue });
  const ids = new Set(g.scenarios.map((/** @type {any} */ s) => s.id));
  const routed = new Set(rows('capability_routing').filter((/** @type {any} */ r) => r.row_kind === 'ROUTING').map((/** @type {any} */ r) => JSON.parse(r.value).transitionId));
  assert.deepEqual(new Set(g.transitions.map((/** @type {any} */ t) => t.id)), routed);
  for (const t of g.transitions) assert(ids.has(t.from) && ids.has(t.to), t.id);
});

test('what the capability lists is every scenario the read lists, the drawn one by its event, and its whole graph stays closed unread', () => {
  for (const deck of decks) {
    const c = circuitFrom(deck);
    const x = scenariosOf({ deck, details, event: c.event.id });
    assert.deepEqual(x.scenarios.map((/** @type {any} */ s) => s.id).sort(), deck.scenarios.map((/** @type {any} */ s) => s.id).sort());
    for (const s of x.scenarios) assert.equal(s.listed, deck.scenarios.find((/** @type {any} */ d) => d.id === s.id).owned, s.id);
    assert.equal(x.scenarios[0].id, deck.rootScenarioId);
    assert.equal(x.draws, deck.scenarioId);
    const D = { graphs: { [deck.capabilityId]: graphOfReads({ deck, details, catalogue }) }, 'capability-scenarios': { capabilities: { [deck.capabilityId]: x } } };
    const seen = scenarioOf(D, { circuits: { [deck.capabilityId]: c } }, deck.capabilityId);
    assert.deepEqual(seen.scenarios, x.scenarios);
    assert.equal(seen.scenario, deck.scenarioId);
    assert.equal(seen.whole, false);
  }
});

test('each scenario\'s steps follow the details read\'s order, each transition runs as it routes it, and each outcome of the root carries the class the read gives it', () => {
  const ordinal = (/** @type {string} */ s, /** @type {string} */ op) => Number(rows('execution_operations').find((/** @type {any} */ r) => r.scenario_id === s && r.operation_id === op).ordinal);
  const routed = new Map(rows('capability_routing').filter((/** @type {any} */ r) => r.row_kind === 'ROUTING' && r.value).map((/** @type {any} */ r) => { const t = JSON.parse(r.value); return [t.transitionId, t]; }));
  // Only the root scenario's variants are classified (capability_intent, scope ROOT_SCENARIO): no read classifies the others'.
  const classed = new Map(rows('capability_intent').filter((/** @type {any} */ r) => r.scope === 'ROOT_SCENARIO' && r.field === 'variant').map((/** @type {any} */ r) => [r.value, r.classification ?? null]));
  assert([...classed.values()].some(Boolean), 'the read classifies no outcome of the root');
  for (const deck of decks) {
    const g = graphOfReads({ deck, details, catalogue });
    assert(g.scenarios.some((/** @type {any} */ s) => s.operations.length > 1), 'no scenario has two steps to order');
    for (const s of g.scenarios) {
      const order = s.operations.map((/** @type {any} */ o) => ordinal(s.id, o.operationId));
      assert.deepEqual(order, [...order].sort((a, b) => a - b), s.id);
      for (const o of s.outcomes) assert.equal(o.classification, s.id === g.root ? classed.get(o.id) ?? null : null, `${s.id} ${o.id}`);
    }
    assert(g.transitions.some((/** @type {any} */ t) => t.from !== t.to), 'no transition joins two scenarios');
    for (const t of g.transitions) { const r = routed.get(t.id); assert.deepEqual([t.from, t.variant, t.to], [r.fromScenario, r.variant, r.toScenario], t.id); }
  }
});
