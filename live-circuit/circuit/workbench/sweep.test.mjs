// The repair agent's sweep across both designations as Maintenance makes it (shared decision 10), from the retained API evidence
// (docs/maintenance/evidence/2026-12-11/maintenance-graph, GET only on api-staging): the catalogue of circuits, the active catalogue and one
// capability's circuit read whole. The sweep holds the engine's sweep contract and says only what those reads hold: every designation the reads
// name, every finding a class of sej/data/repairs.json with its route and its landing, each count and example the reads', and what no read counts
// left out. In "Repair across the estate" every class is drawn with its route and landing, each class the reader settles is settled because this
// page's reader reads its field: every class routed, none left to the owner. Nothing expected is typed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems } from '../contract-check.js';
import { graphOfReads, scenariosOf } from './js/graph-of.js';
import { sweepOf } from './js/sweep-of.js';
import { repairsPanelOf } from './js/repairs.js';
import { W } from './js/data.js';
import { J } from '../sej/js/data.js';
import { esc } from '../sej/js/draw.js';
import { fill } from '../sej/js/model.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-11/maintenance-graph/reads.json.gz', import.meta.url);
const kept = JSON.parse(gunzipSync(await readFile(EVIDENCE)).toString('utf8'));
const sweepContract = JSON.parse(await readFile(new URL('../sej/contracts/sweep.schema.json', import.meta.url), 'utf8'));
const answered = kept.answers.filter((/** @type {any} */ a) => a.status === 200);
const circuits = answered.find((/** @type {any} */ a) => a.path === '/circuits')?.body;
const active = answered.find((/** @type {any} */ a) => a.path === '/host-catalog/active')?.body;
const deck = answered.find((/** @type {any} */ a) => /\/scenario\?/.test(a.path))?.body;
const details = answered.find((/** @type {any} */ a) => /\/details$/.test(a.path))?.body;
const graph = graphOfReads({ deck, details, catalogue: circuits });
const graphs = { [graph.capability.id]: graph };
const sweep = sweepOf({ circuits, active, graphs, at: kept.read.at, words: W.surface.agent.sweep });
const classes = J.repairs.classes;
const hex = (/** @type {string} */ d) => String(d).replace(/^sha256:/, '');

test('the sweep holds the sweep contract, and is made from the reads alone', () => {
  assert.deepEqual(problems(sweepContract, sweep), []);
  for (const path of sweep.read.from) assert(kept.read.paths.some((/** @type {string} */ p) => p === path.replace(/^\/workspace/, '')), path);
});

test('each estate designation is a namespace the catalogue of circuits lists, with its capabilities; the API catalogue\'s is the active one', () => {
  const namespaces = [...new Set(circuits.map((/** @type {any} */ c) => c.namespaceId))].sort();
  const estate = sweep.designations.filter((/** @type {any} */ d) => d.store === 'estate');
  assert.deepEqual(estate.map((/** @type {any} */ d) => d.id), namespaces);
  for (const d of estate) assert.equal(d.capabilities, circuits.filter((/** @type {any} */ c) => c.namespaceId === d.id).length, d.id);
  const [cat, ...more] = sweep.designations.filter((/** @type {any} */ d) => d.store === 'catalogue');
  assert.equal(more.length, 0);
  assert.equal(cat.generation, active.manifest.generation);
  assert.equal(cat.capabilities, active.manifest.capabilities.length);
  assert.equal(cat.routes, active.manifest.operations.length);
  for (const id of cat.shared) assert(circuits.some((/** @type {any} */ c) => c.capabilityId === id) && active.manifest.capabilities.some((/** @type {any} */ c) => c.capabilityId === id), id);
  // No read counts a designation's operations by kind across every capability: none is said.
  for (const d of estate) assert(!('operations' in d), d.id);
});

test('every finding is a class with its route and its landing, in a designation the sweep names, its examples real', () => {
  const ids = new Set(sweep.designations.map((/** @type {any} */ d) => d.id));
  for (const f of sweep.findings) {
    const c = classes.find((/** @type {any} */ x) => x.class === f.class);
    assert(c, f.class);
    assert(c.route in J.repairs.routes, f.class);
    assert((c.lands ?? (c.route === 'read' ? 'reader' : null)) in J.repairs.landings, f.class);
    assert(ids.has(f.designation), f.designation);
    for (const e of f.examples) {
      const listed = circuits.find((/** @type {any} */ x) => x.capabilityId === e.id);
      assert(listed && hex(listed.definitionDigest) === e.digest && listed.namespaceId === f.designation, e.id);
      if (e.operation) assert(graph.scenarios.some((/** @type {any} */ s) => s.operations.some((/** @type {any} */ o) => o.operationId === e.operation)), e.operation);
    }
  }
});

test('the counts are the reads\': a capability with several scenarios, and each operation of the circuit read, found once by its kind', () => {
  const several = circuits.filter((/** @type {any} */ c) => c.scenarioCount > 1);
  const partial = classes.filter((/** @type {any} */ c) => c.field === 'scenarios').map((/** @type {any} */ c) => c.class);
  assert.equal(sweep.findings.filter((/** @type {any} */ f) => partial.includes(f.class)).reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.count, 0), several.length);
  const ops = graph.scenarios.flatMap((/** @type {any} */ s) => s.operations);
  const calls = classes.filter((/** @type {any} */ c) => c.field === 'targetScenarioId').map((/** @type {any} */ c) => c.class);
  assert.equal(sweep.findings.filter((/** @type {any} */ f) => calls.includes(f.class)).reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.count, 0), ops.filter((/** @type {any} */ o) => o.targetScenarioId).length);
});

test('each class the reader settles is read by this page: its field is in what Maintenance makes of a circuit\'s reads', () => {
  const keys = new Set();
  const walk = (/** @type {any} */ x) => { if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { keys.add(k); walk(v); } };
  walk(graph);
  walk(scenariosOf({ deck, details }));
  for (const c of classes.filter((/** @type {any} */ x) => x.route === 'read')) assert(keys.has(c.field), c.class);
});

test('"Repair across the estate" draws every class with its route and landing, settles the reader\'s, and says what is uncounted', () => {
  const D = { ...W, sweep, catalogue: { entries: circuits.length, digests: {} } };
  const html = repairsPanelOf({ E: { circuits: {} }, repair: {}, form: {} }, D);
  for (const c of classes) {
    assert(html.includes(`data-t="sweep-class:${c.class}"`), c.class);
    assert(html.includes(`data-t="sweep-route:${c.class}"`) && html.includes(`data-t="sweep-lands:${c.class}"`), c.class);
    if (c.route === 'read') assert(html.includes(`data-t="sweep-settled:${c.class}"`), c.class);
  }
  for (const d of sweep.designations.filter((/** @type {any} */ x) => x.store === 'estate')) assert(html.includes(esc(fill(J.repairs.sweep.estateUncounted, d))), d.id);
});

test('a capability is counted without a boundary where the catalogue of circuits lists no root or no scenario of it, and a step as unbound only where its kind takes a port and it names none', () => {
  // The finding that counts the capabilities without a scenario among them is the one that counts boundaries.
  const bare = sweep.findings.filter((/** @type {any} */ f) => 'noScenario' in f);
  assert(bare.length, 'no finding counts a capability without a boundary');
  for (const ns of new Set(circuits.map((/** @type {any} */ c) => c.namespaceId))) {
    const its = circuits.filter((/** @type {any} */ c) => c.namespaceId === ns && (!Number(c.declaredRootCount ?? 0) || !Number(c.scenarioCount ?? 0)));
    const of = bare.filter((/** @type {any} */ f) => f.designation === ns);
    assert.equal(of.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.count, 0), its.length, ns);
    assert.equal(of.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.noScenario, 0), its.filter((/** @type {any} */ c) => !Number(c.scenarioCount ?? 0)).length, ns);
  }
  // The class that also lists what it leaves unbound (its `also` is a member of the sweep) counts the steps that name no port.
  const unbound = classes.filter((/** @type {any} */ c) => c.also && c.also in sweep).map((/** @type {any} */ c) => c.class);
  assert(unbound.length, 'no class counts an unbound step');
  const ops = graph.scenarios.flatMap((/** @type {any} */ s) => s.operations);
  const takesPort = new Set(ops.filter((/** @type {any} */ o) => o.port).map((/** @type {any} */ o) => o.kind));
  assert(takesPort.size, 'no step of the circuit read names a port');
  assert.equal(sweep.findings.filter((/** @type {any} */ f) => unbound.includes(f.class)).reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.count, 0),
    ops.filter((/** @type {any} */ o) => takesPort.has(o.kind) && !o.port).length);
});

test('the needs Maintenance keeps are the ones a class of the sweep waits on or a change set draws, each of a kind it words, and no other', async () => {
  // A need is kept only where something on the page draws it: a class of the sweep waits on it, or the change set draws it where what is
  // authored relies on it (js/needs.js), as a scene of the circuit maintenance design shows (its hook need:<id>, which scenes.test.mjs holds is
  // drawn). Any other would ship a need nothing draws.
  const waits = new Set(classes.map((/** @type {any} */ c) => c.need).filter(Boolean));
  assert(waits.size, 'no class waits on a need');
  const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/workbench.json.gz', import.meta.url))).toString('utf8'));
  const shown = new Set([...JSON.stringify(design.scenes).matchAll(/"need:([a-z0-9-]+)"/g)].map((m) => m[1]));
  for (const n of W.needs.needs) assert(waits.has(n.id) || shown.has(n.id), `${n.id}: no class of the sweep waits on it, and no scene shows the change set drawing it`);
  for (const id of waits) assert(W.needs.needs.some((/** @type {any} */ n) => n.id === id), `${id}: a class waits on it, and it isn't kept`);
  assert.deepEqual(Object.keys(W.needs.kinds).sort(), [...new Set(W.needs.needs.map((/** @type {any} */ n) => n.kind))].sort());
});
