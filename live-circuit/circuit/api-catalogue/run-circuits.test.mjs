// The API catalogue's own circuits (publish-host-capabilities, verify-capability-evolution, run-host-catalog-fixture), drawn from
// their runs (js/run-circuit-of.js), from what api-staging answered: the retained API evidence in
// docs/maintenance/evidence/2026-12-07 (api-catalogue-host/publisher-events.json.gz, the newest completed publisher run's events;
// api-catalogue-circuits/verify-events.json.gz, the newest completed verify-capability-evolution run's events). The estate's reads do
// not list these capabilities, so their declarations are not read; their runs testify each step they ran, the capabilities each step
// called, what each ended with and, for a capability a run crossed into, the graph it ran. Each circuit holds the workbench's circuit
// contract; every member a run carries equals what the run carried; every member no run carries is null and named in `unread`; and
// each is drawn, in the catalogue's row and opened. Nothing expected is typed here: each expectation is found in the evidence the plain way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A, SEJ } from './js/data.js';
import { W, holds, contracts as WC } from '../workbench/js/data.js';
import { C as CD, registry as CR } from '../console-data.js';
import { catalogueOf } from './js/catalogue-of.js';
import { runCircuitOf } from './js/run-circuit-of.js';
import { commandEngine, commandObserver } from '../workbench/js/live-command.js';
import { eventRunId } from '../observe-panel.js';
import { initial, step, view } from './js/app.js';
import { engineeringParts } from './js/engineering-of.js';

const DOCS = new URL('../../../docs/maintenance/evidence/2026-12-07/', import.meta.url);
const kept = async (/** @type {string} */ f) => JSON.parse(gunzipSync(await readFile(new URL(f, DOCS))).toString('utf8'));
const reads = JSON.parse(await readFile(new URL('api-catalogue-circuits/reads.json', DOCS), 'utf8'));
const publisher = (await kept('api-catalogue-host/publisher-events.json.gz')).events;
test('The publisher lights its own steps during execution, before a final receipt or a retained event read', async () => {
  const subject = publisher[0].payload.capability.subject, id = eventRunId(publisher[0]);
  const reads = [], ready = commandEngine(async path => { reads.push(path); return { status: 404 }; });
  const seen = {};
  let current = true, painted;
  const next = () => new Promise(resolve => { painted = resolve; });
  const observer = commandObserver(id, subject, ready, () => current, d => {
    Object.assign(seen, d);
    if (d.svg) painted();
  });
  const first = next();
  for (const e of publisher.slice(0,21)) observer.receive(e.kind,e);
  await first;
  assert.equal(seen.cursor, 21);
  assert.match(seen.svg, /operation:settings-prepare/);
  assert.match(seen.svg, /chip end-working/);
  assert.doesNotMatch(seen.svg, /chip:read-api-host-configuration/);
  const second = next();
  for (const e of publisher.slice(21,41)) observer.receive(e.kind,e);
  await second;
  assert.equal(seen.cursor,41);
  assert.match(seen.svg, /chip:read-api-host-configuration/);
  assert.ok(reads.every(p => !p.includes('/events') && !p.includes('/output') && !p.includes('/circuits/' + subject)));
  observer.receive('observation', { ...publisher[42], runId: 'wrong' });
  observer.receive(publisher[8].kind,publisher[8]);
  current = false;
  observer.finish(true);
  assert.equal(seen.cursor,41);
});
const verify = (await kept('api-catalogue-circuits/verify-events.json.gz')).events;
const proof = await kept('api-catalogue-host/proof-output.json.gz');
const ID = A.catalogue.circuits;
const opts = (/** @type {string} */ runId) => ({ runId, at: reads.at, catalogue: null, emblems: CR.emblems, checks: W['review-checks'], platforms: CD.platforms });
const P = runCircuitOf(ID.publish, publisher, opts(reads.publisher.runId));
const V = runCircuitOf(ID.verify, verify, opts(reads.verify.runId));
const F = runCircuitOf(ID.fixture, publisher, opts(reads.publisher.runId));

// The plain way: a run's root steps are its mechanic cells' testimonies under its root execution, each once, in the order testified.
const ROOT = (/** @type {string} */ cap) => `execution:graph:${cap}`;
const testified = (/** @type {any[]} */ ev, /** @type {string} */ cap) => ev.filter((e) => e.payload?.testimonyType === 'cell-execution-testimony.v1' && e.payload.rootExecutionId === ROOT(cap)
  && e.payload.cellAltitude === 'mechanic' && !e.payload.cellId.includes(':expression'));
const local = (/** @type {string} */ cellId, /** @type {string} */ cap) => cellId.replace('cell:mechanic:', '').replace(`${cap}.`, '');
const namesOf = (/** @type {any[]} */ ev, /** @type {string} */ cap) => [...new Set(testified(ev, cap).map((e) => local(e.payload.cellId, cap)))];
/** Who each root step called: a nested invocation names its invoking cell; a crossing into a contained capability is the next step's. */
function calledOf(/** @type {any[]} */ ev, /** @type {string} */ cap) {
  /** @type {Record<string, Set<string>>} */
  const called = {};
  const add = (/** @type {string} */ name, /** @type {string} */ id) => { (called[name] ??= new Set()).add(id); };
  for (const e of ev.filter((x) => x.kind === 'nested-capability-invocation.v1' && x.payload.parentRootExecutionId === ROOT(cap))) add(local(e.payload.invokingCellId, cap), e.payload.capabilityId);
  const steps = testified(ev, cap);
  for (const e of ev.filter((x) => x.kind === 'crossing-started')) {
    const next = steps.find((s) => s.cursor > e.cursor);
    if (next) add(local(next.payload.cellId, cap), e.payload.subject);
  }
  return called;
}
const returned = (/** @type {any[]} */ ev, /** @type {string} */ cap) => ev.find((e) => e.kind === 'execution-outcome-returned.v1' && e.payload.rootExecutionId === ROOT(cap)).payload;
const requestOf = (/** @type {any[]} */ ev, /** @type {string} */ cap) => testified(ev, cap).map((e) => e.payload.inputShape?.contractId).find((c) => c && c !== 'semantic-value.v1');
const kindOf = (/** @type {string} */ platform) => Object.entries(CD.platforms).find(([, p]) => /** @type {any} */ (p).binds?.includes(platform))?.[0] ?? 'other';

test('the evidence is the runs\': the newest completed publisher run, carrying the fixture\'s graph, and the newest completed evolution proof', () => {
  assert.equal(publisher.find((e) => e.kind === 'run.admitted').payload.capability.subject, ID.publish);
  assert.equal(verify.find((e) => e.kind === 'run.admitted').payload.capability.subject, ID.verify);
  assert.equal(publisher.find((e) => e.kind === 'run.exited').payload.state, 'completed');
  assert.equal(verify.find((e) => e.kind === 'run.exited').payload.state, 'completed');
  assert(publisher.some((e) => e.kind === 'execution-graph-captured.v1' && e.payload.graphId === `graph:${ID.fixture}` && Array.isArray(e.payload.cells)));
  assert.equal(proof.runId, reads.verify.runId);
});

test('each circuit holds the workbench\'s circuit contract, and names the run it was drawn from', () => {
  for (const [c, runId] of [[P, reads.publisher.runId], [V, reads.verify.runId], [F, reads.publisher.runId]]) {
    assert(c, 'a circuit is drawn');
    assert.deepEqual(holds(WC, c.id, c), []);
    assert.equal(c.source.file, `GET /sfx/v1/runs/${runId}/events`);
    assert.equal(c.source.read, reads.at);
  }
  assert.deepEqual([P.id, V.id, F.id], [ID.publish, ID.verify, ID.fixture]);
});

test('publish-host-capabilities: each step its run testified, in order; its request; what it returned', () => {
  assert.deepEqual(P.operations.map((/** @type {any} */ o) => o.name), namesOf(publisher, ID.publish));
  assert.equal(P.given.contract, requestOf(publisher, ID.publish));
  const r = returned(publisher, ID.publish);
  assert.equal(P.then.contract, r.outcomeContractId);
  assert.deepEqual(P.then.variants, [{ id: r.outcomeVariant, classification: null }]);
  assert.equal(P.unread['/then/variants'], 'unpublished');
  assert.equal(P.unread['/then/variants/classification'], 'unpublished');
  assert.equal(P.namespace, publisher.find((e) => e.kind === 'run.admitted').payload.capability.namespace);
});

test('publish-host-capabilities: each step calls what its run says it called, else is served by the provider that testified', () => {
  const called = calledOf(publisher, ID.publish);
  assert(Object.keys(called).length >= 2, 'the run says at least two steps called a capability');
  const steps = testified(publisher, ID.publish);
  for (const o of P.operations) {
    const set = called[o.name];
    if (set?.size === 1) { assert.equal(o.calls, [...set][0], o.name); assert.equal(o.kind, 'invocation'); assert.equal(o.provider, null); assert.equal(o.dispatch, false); }
    else if (set) { assert.equal(o.dispatch, true, o.name); assert.equal(o.calls, null); assert.equal(o.kind, 'invocation'); }
    else { assert.equal(o.provider, steps.find((e) => local(e.payload.cellId, ID.publish) === o.name).payload.providerProfileId, o.name); assert.equal(o.calls, null); }
  }
  const callees = new Set(Object.values(called).flatMap((s) => [...s]));
  for (const id of callees) assert.equal(P.providers.find((/** @type {any} */ p) => p.id === id)?.role, 'capability', id);
  for (const o of P.operations.filter((/** @type {any} */ x) => x.provider)) assert.equal(P.providers.find((/** @type {any} */ p) => p.id === o.provider)?.role, 'platform', o.provider);
  assert.equal(new Set(P.providers.map((/** @type {any} */ p) => p.id)).size, P.providers.length, 'each provider once');
});

test('verify-capability-evolution: drawn from its testimony (its captured graph is truncated); a step that called several capabilities dispatches', () => {
  const g = verify.find((e) => e.kind === 'execution-graph-captured.v1' && e.payload.graphId === `graph:${ID.verify}`).payload;
  assert.equal(g.truncated, true);
  assert.equal(g.cells, undefined);
  assert.deepEqual(V.operations.map((/** @type {any} */ o) => o.name), namesOf(verify, ID.verify));
  const called = calledOf(verify, ID.verify);
  const many = Object.entries(called).filter(([, s]) => s.size > 1);
  assert(many.length > 0, 'the run says one step called several capabilities');
  for (const [name, set] of many) {
    const o = V.operations.find((/** @type {any} */ x) => x.name === name);
    assert.equal(o.dispatch, true);
    assert.equal(o.calls, null);
    for (const id of set) assert.equal(V.providers.find((/** @type {any} */ p) => p.id === id)?.role, 'capability', id);
  }
  for (const [name, set] of Object.entries(called).filter(([, s]) => s.size === 1)) assert.equal(V.operations.find((/** @type {any} */ x) => x.name === name).calls, [...set][0]);
  assert.equal(V.given.contract, requestOf(verify, ID.verify));
  const r = returned(verify, ID.verify);
  assert.equal(V.then.contract, r.outcomeContractId);
  assert.deepEqual(V.then.variants.map((/** @type {any} */ v) => v.id), [r.outcomeVariant]);
  // What it returned is the proof's receipt: the same contract, the same disposition.
  assert.equal(V.then.contract, proof.contractId);
  assert.equal(r.outcomeVariant, proof.disposition);
});

test('run-host-catalog-fixture: the graph the publisher\'s run captured for it, its steps in sequence, its outcome classified', () => {
  const g = publisher.find((e) => e.kind === 'execution-graph-captured.v1' && e.payload.graphId === `graph:${ID.fixture}` && Array.isArray(e.payload.cells)).payload;
  const scenario = g.cells.find((/** @type {any} */ c) => c.altitude === 'scenario');
  const ops = g.cells.filter((/** @type {any} */ c) => c.altitude === 'mechanic' && c.parentCellId === scenario.cellId);
  const seq = g.edges.filter((/** @type {any} */ e) => e.kind === 'sequence');
  const order = [ops.find((/** @type {any} */ c) => !seq.some((/** @type {any} */ e) => e.to.cellId === c.cellId))];
  while (order.length < ops.length) order.push(ops.find((/** @type {any} */ c) => seq.some((/** @type {any} */ e) => e.from.cellId === order.at(-1).cellId && e.to.cellId === c.cellId)));
  assert.deepEqual(F.operations.map((/** @type {any} */ o) => o.name), order.map((c) => local(c.cellId, ID.fixture)));
  assert.deepEqual(F.operations.map((/** @type {any} */ o) => o.kind), order.map((c) => kindOf(c.authorityId.replace(/^operation:/, ''))));
  assert.equal(F.given.contract, scenario.ports.input.contractId);
  assert.equal(F.then.contract, scenario.ports.outcome.contractId);
  assert.deepEqual(F.then.variants, scenario.ports.outcome.variants.map((/** @type {string} */ id) => ({ id, classification: scenario.ports.outcome.variantClassifications?.[id] ?? null })));
  assert.equal(F.source.authority.id, scenario.authorityId);
  // A step that invoked a capability calls it, as the run's nested invocations name it.
  for (const o of F.operations) {
    const set = new Set(publisher.filter((e) => e.kind === 'nested-capability-invocation.v1' && e.payload.invokingCellId === `cell:mechanic:${ID.fixture}.${o.name}`).map((e) => e.payload.capabilityId));
    if (set.size === 1) assert.equal(o.calls, [...set][0]);
    else if (set.size > 1) assert.equal(o.dispatch, true);
    else { assert.equal(o.calls, null); assert.equal(o.provider, null); assert.equal(F.unread[`/operations/${F.operations.indexOf(o)}/provider`], 'unpublished'); }
  }
});

test('what no run carries is null and named in unread', () => {
  for (const c of [P, V, F]) {
    for (const k of ['actor', 'intent', 'outcome', 'promise']) { assert.equal(c.words[k], null); assert.equal(c.unread[`/words/${k}`], 'unpublished'); }
    assert.equal(c.label, null); assert.equal(c.unread['/label'], 'unpublished');
    assert.equal(c.identity.callers, null); assert.equal(c.unread['/identity/callers'], 'unpublished');
    assert.equal(c.identity.siblings, null); assert.equal(c.unread['/identity/siblings'], 'catalogue-unread');
    assert.deepEqual(c.event, { id: null, state: null }); assert.equal(c.unread['/event'], 'unpublished');
    assert.deepEqual(c.given.fields, []); assert.equal(c.unread['/given/fields'], 'contract-unread');
    assert.deepEqual(c.slots, []); assert.equal(c.unread['/slots'], 'unpublished');
    for (const k of ['slot', 'language', 'binding', 'digest']) { assert(c.operations.every((/** @type {any} */ o) => o[k] === null)); assert.equal(c.unread[`/operations/${k}`], 'unpublished'); }
    assert.equal(c.source.model, null); assert.equal(c.unread['/source/model'], 'unpublished');
    assert.equal(c.source.definition, null); assert.equal(c.unread['/source/definition'], 'unpublished');
    assert.equal(c.source.authority.version, null); assert.equal(c.unread['/source/authority/version'], 'unpublished');
    assert.equal(c.source.authority.digest, null); assert.equal(c.unread['/source/authority/digest'], 'unpublished');
    assert.equal(c.experience, null); assert.equal(c.unread['/experience'], 'unpublished');
  }
  // A step testified without a call is served by its provider; what kind of port it is, no testimony says.
  for (const c of [P, V]) c.operations.forEach((/** @type {any} */ o, /** @type {number} */ i) => { if (o.kind === 'other') assert.equal(c.unread[`/operations/${i}/kind`], 'unpublished', o.name); });
});

test('a run that carries none of a circuit draws none', () => {
  assert.equal(runCircuitOf(ID.publish, [], opts(reads.publisher.runId)), null);
  assert.equal(runCircuitOf(ID.verify, publisher, opts(reads.publisher.runId)), null);
  assert.equal(runCircuitOf('read-run-state', publisher, opts(reads.publisher.runId)), null);
});

test('the catalogue draws each of its own circuits, and each opens drawn, nothing undefined', () => {
  const D = { ...A, catalogue: catalogueOf(A.catalogue, []), circuits: { [ID.publish]: P, [ID.verify]: V, [ID.fixture]: F }, estate: [], engine: { ...W, models: { providers: [], roles: [] }, ...SEJ }, ...engineeringParts(A) };
  const S = initial(D, { framed: true });
  const html = view(S, D);
  assert.doesNotMatch(html, /undefined|NaN|\[object /);
  for (const c of [P, V, F]) {
    const O = step(S, { open: c.id }, D);
    assert.equal(O.view, 'circuit');
    const drawn = view(O, D);
    assert.doesNotMatch(drawn, /undefined|NaN|\[object /, c.id);
    for (const o of c.operations) assert(drawn.includes(`data-t="operation:${o.name}"`), `${c.id} draws ${o.name}`);
    for (const v of c.then.variants) assert(drawn.includes(`data-t="variant:${v.id}"`), `${c.id} draws ${v.id}`);
    for (const p of c.providers) assert(drawn.includes(`data-t="provider:${p.id}"`), `${c.id} draws ${p.id}`);
    const op = c.operations.find((/** @type {any} */ o) => o.calls) ?? c.operations[0];
    const lens = view(step(O, { sel: `operation:${op.name}` }, D), D);
    assert.doesNotMatch(lens, /undefined|NaN|\[object /);
    assert(lens.includes(op.calls ?? op.provider ?? op.name));
  }
});
