import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { A, SEJ } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { initial, step, view } from './js/app.js';
import { act, targetIn } from './js/scene.js';
import { catalogueOf } from './js/catalogue-of.js';
import { engineeringParts } from './js/engineering-of.js';
import { activeRead, activationEvidence, confirmedMove, withActive, publicationOf, publicationBasis, publicationRequest, publicationInput, published, savedChanges, restoreChanges, changedBy, fixtureDigest, formsTaken, isWhole, keyOfChanges, stateOfPicks, takesSets } from './js/publication.js';
import { problems } from '../contract-check.js';
import { contracts } from './js/data.js';
import { moveBlock } from './js/model.js';
import { revisedOf, stepsOf, storedText } from './js/declaration.js';
import { sha256 } from './js/sha256.js';
import { canonical } from '../sej/js/declaration.js';
import { forms as claimForms } from '../../../docs/run-analysis/claims/forms.mjs';
import { projectSteps } from '../../../docs/coding-agent/projects/steps.mjs';

const file = new URL('../../../docs/maintenance/evidence/2026-12-09/api-catalogue/publication.json.gz', import.meta.url);
const { receipt, entries, documents, operations } = JSON.parse(gunzipSync(readFileSync(file)));
const digest = value => 'sha256:' + sha256(storedText(value));

test('independent readback confirms only the requested move, run, pointer write and selected generation', () => {
  const retained = new URL('../../../docs/maintenance/evidence/2026-12-07/publish-host-capabilities/receipts.json.gz', import.meta.url);
  const rows = JSON.parse(gunzipSync(readFileSync(retained)));
  for (const operation of ['activate', 'rollback']) {
    const { runId, output } = rows.find(x => x.output.operation === operation && x.output.status === 'ACTIVATED');
    const request = { operation, candidateDigest: output.candidateDigest };
    const active = { catalogDigest: output.candidateDigest, manifest: { generation: output.generation } };
    assert(confirmedMove(request, runId, output, active));
    assert(!confirmedMove(request, runId, output, null));
    assert(!confirmedMove(request, runId, output, { ...active, catalogDigest: output.previousCatalogDigest }));
    assert(!confirmedMove(request, runId, output, { ...active, manifest: { generation: output.generation + 1 } }));
    assert(!confirmedMove(request, runId, { ...output, runId: rows[1].runId }, active));
    assert(!confirmedMove(request, runId, { ...output, operation: 'read' }, active));
    assert(!confirmedMove(request, runId, { ...output, writes: [] }, active));
    assert(!confirmedMove(request, runId, { ...output, failures: [{ code: 'HOST_CATALOG_CHANGED' }] }, active));
    assert(!confirmedMove({ ...request, candidateDigest: output.previousCatalogDigest }, runId, output, active));
  }
});
// Small catalogues for exercising edits, assembled from the five retained declarations.
function subset(n) {
  const manifest = { contractId: 'host-catalog.v1', generation: receipt.generation, previousCatalogDigest: receipt.previousCatalogDigest,
    capabilities: entries.slice(0, n), operations: operations.slice(0, n) };
  return { contractId: 'active-host-catalog.v1', catalogDigest: digest(manifest), manifest, documents: documents.slice(0, n) };
}
function page(n) {
  const active = activeRead(subset(n), null);
  return { ...A, liveCatalogue: true, active, catalogue: withActive(catalogueOf(A.catalogue, []), active),
    circuits: active.circuits, estate: [], engine: { ...W, ...SEJ }, ...engineeringParts(A) };
}
function add(S, D, form) {
  S = step(step(S, { edit: 'new' }, D), { form }, D);
  assert.ok(!targetIn(view(S, D), 'ok').disabled, form.id);
  return act(S, { click: 'ok' }, D);
}
test('the form reproduces all four SQL reads and the operator read, including closure, mappings and routes', () => {
  assert.deepEqual(documents.map(x => digest(x.document)), receipt.writes.slice(-6, -1).map(w => w.digest));
  assert.equal(receipt.writes.at(-1).digest, receipt.candidateDigest);
  const D = page(0);
  let S = initial(D, { framed: true });
  for (const [i, { document: d }] of documents.entries()) {
    const op = operations[i];
    const ports = d.graphSource.interfaceAuthority.portBindings.map(b => ({
      name: b.portId.slice(d.capabilityId.length + 1), platform: b.platformCapabilityId, configuration: b.configuration,
    }));
    S = add(S, D, { template: 'ports', id: d.capabilityId, meaning: d.closure[0].responsibility, routeMeaning: op.meaning,
      telemetry: op.telemetry, output: op.resolves.outputContractId, path: op.path, method: op.method,
      routeInput: JSON.stringify(op.input), ports: JSON.stringify(ports) });
  }
  // Upgrade a tab saved before shared behavior moved to the command declarations.
  const old = { ...JSON.parse(JSON.stringify(savedChanges(S))), found: ['checkpoints'] };
  const restored = restoreChanges(initial(D, {}), old);
  assert.deepEqual(restored.found, []);
  assert(!Object.hasOwn(savedChanges(restored), 'found'));
  const payload = publicationOf(restored, D);
  assert.equal(payload.previousCatalogDigest, D.active.catalogDigest);
  assert.deepEqual(payload.capabilities, documents.map(({ document }, i) => ({ document, fixtures: entries[i].fixtures })));
  assert.deepEqual(payload.operations, operations);
  assert.deepEqual(step(S, { act: 'publish' }, D).gens, S.gens);
});

test('claim declarations compile through the catalogue and only the read exposes an HTTP route', () => {
  const D = page(5);
  let S = initial(D, {});
  for (const f of claimForms) {
    S = add(S, D, { ...f, template: 'ports', ports: JSON.stringify(f.ports),
      routeInput: JSON.stringify(f.routeInput), 'who:machine': f.callers.includes('machine') ? 'yes' : 'no' });
  }
  const payload = publicationOf(S, D);
  assert.equal(payload.operations.length, D.active.manifest.operations.length + 1);
  const read = payload.operations.at(-1);
  assert.equal(read.path, '/run-claims/{id}');
  assert.deepEqual(read.input, { principalId: '$caller.principalId', id: '$path.id' });
  assert.deepEqual(read.callers, ['user']);
  assert.deepEqual(payload.capabilities.slice(-3).map(x => x.document.capabilityId), claimForms.map(f => f.id));
});

test('project revisions preserve existing arrangements and compile against retained catalogue documents', () => {
  const path = new URL('../../../docs/maintenance/evidence/2026-12-10/api-catalogue-fixtures/active-39.json.gz', import.meta.url);
  const { documents } = JSON.parse(gunzipSync(readFileSync(path)));
  for (const id of ['arrange-agent-conversation', 'list-agent-conversations', 'read-code-into-circuit']) {
    const doc = documents.find(x => x.document.capabilityId === id).document;
    const before = stepsOf(doc), next = projectSteps(id, before);
    assert.deepEqual(stepsOf(revisedOf(doc, next)), next);
    assert.deepEqual(stepsOf(doc), before);
    if (id === 'arrange-agent-conversation') assert.deepEqual(next[0].configuration.expression.else, before[0].configuration.expression);
    if (id === 'list-agent-conversations') {
      const sql = next[0].configuration.expression.fields.dispatchRequest.fields.statement.value;
      assert.match(sql, /r\.principal_id=@principal/);
      assert.match(sql, /WHEN placed\.moved=1 THEN placed\.project ELSE opened\.project/);
      assert.throws(() => projectSteps(id, next));
    }
  }
});
// CAT-STATE (docs/sla/capability-catalogue.md): the catalogue's state is the store, and safety comes from immutable objects and the
// conditional pointer write, never from blocking on run history. A run with no receipt withholds nothing (CAT-SLO-UNBLOCKED: nobody's
// Publish, Activate or Roll back waits on it). The page reads no run history to offer a move, and publishes on the newest receipt read.
test('a run with no receipt withholds nothing: Activate is offered whatever the publisher\'s history holds', () => {
  const D = page(5), S = initial(D, {});
  const active = S.gens.find(g => g.id === S.pointer);
  const next = { ...active, id: '26@833c0a1e', digest: receipt.candidateDigest, generation: 26, state: 'candidate', follows: active.digest };
  const eligible = { ...S, gens: [...S.gens, next], sel: 'gen:' + next.id };
  // What the page once withheld a move on is read no more.
  for (const d of [D, { ...D, pendingRun: receipt.runId }, { ...D, recovery: { run: receipt.runId, candidate: next.digest } }]) {
    assert.equal(moveBlock(eligible, d, next, 'activate'), null);
    assert.equal(targetIn(view(eligible, d), 'act:activate').disabled, false);
  }
  assert.equal(Object.hasOwn(A.surface.catalogue.page, 'recovery'), false, 'no word says a registration must be superseded first');
});

test('a run with no receipt is never the basis of a publication: the newest receipt read is, whatever it says', () => {
  const next = 'sha256:' + 'b'.repeat(64);
  const moved = { runId: 'move', output: { contractId: 'host-catalog-receipt.v1', operation: 'activate', status: 'ACTIVATED', runId: 'move', failures: [], candidateDigest: next, generation: 6 } };
  const none = { runId: 'interrupted', output: null }, registered = { runId: 'registered', output: { runId: 'registered' } };
  assert.equal(publicationBasis([none, moved]), moved);
  assert.equal(publicationBasis([registered, none, moved]), moved, 'every run with no receipt at the head is passed over');
  const refusal = { runId: 'refused', output: { contractId: 'host-catalog-receipt.v1', runId: 'refused', status: 'REFUSED', failures: [{ code: 'X' }] } };
  assert.equal(publicationBasis([refusal, moved]), refusal, 'a refusal is a receipt: the page then sends the form any refusal leaves');
  assert.equal(publicationBasis([none]), null, 'with no receipt read there is no basis');
  assert.equal(publicationBasis([]), null);
});
test('Activate requires the active parent and stays disabled during a move', () => {
  const D = page(5), S = initial(D, {});
  const active = S.gens.find(g => g.id === S.pointer);
  const g = { ...active, id: '25@833c0a1e', digest: receipt.candidateDigest, state: 'candidate', follows: receipt.previousCatalogDigest };
  const selected = { ...S, gens: [...S.gens, g], sel: 'gen:' + g.id };
  const button = (s, d = D) => targetIn(view(s, d), 'act:activate');
  assert.ok(button(selected).disabled);
  assert.match(view(selected, D), /built from a different catalogue/);
  const next = { ...g, follows: active.digest, generation: 26, id: '26@833c0a1e' };
  const eligible = { ...S, gens: [...S.gens, next], sel: 'gen:' + next.id };
  assert.equal(button(eligible).disabled, false);
  assert.ok(button({ ...eligible, publishing: true }).disabled);
  assert.ok(button({ ...eligible, pointer: null }).disabled);
  assert.equal(button({ ...S, sel: 'gen:' + active.id }), null);
});
test('reject missing, reordered or changed content before staging can replace a catalogue', () => {
  const read = subset(5);
  for (const change of [r => r.documents.pop(), r => r.documents.reverse(), r => r.documents[0].document.closure.pop(),
    r => r.manifest.operations.pop(), r => r.catalogDigest = receipt.candidateDigest]) {
    const r = structuredClone(read);
    change(r);
    assert.throws(() => activeRead(r, null), /INCOMPLETE/);
  }
});
test('carry the complete basis, keep tab edits small and reject stale drafts and overlapping routes', () => {
  const D = page(5), S = initial(D, {});
  const draft = path => add(S, D, { id: 'read-sql-selection', target: 'sql-database-reader', path });
  const T = draft('/engineering/selection/{id}');
  const p = publicationOf(T, D);
  assert.deepEqual(p.operations.slice(0, -1), operations);
  assert.deepEqual(p.capabilities.slice(0, -1), [...D.active.originals.values()]);
  assert.equal(p.operations.at(-1).input.id, '$path.id');
  assert.equal(savedChanges(T).commands.length, 1);
  assert.throws(() => publicationOf(T, page(4)), /CHANGED/);
  assert.throws(() => publicationOf(T, { ...D, active: null }), /INCOMPLETE/);
  assert.throws(() => publicationOf(draft(operations[0].path), D), /CONFLICT|ROUTE/);
});
function advertised(active) {
  return { runId: 'operator-read', output: { contractId: 'host-catalog-receipt.v1', operation: 'read', status: 'READ',
    runId: 'operator-read', previousCatalogDigest: active.catalogDigest, failures: [], publicationContracts: ['host-catalog-change.v1'] } };
}

test('only a current publisher receipt selects one-command publication, and the reviewed draft stays intact', () => {
  const D = page(5), id = 'read-sql-selection';
  const S = add(initial(D, {}), D, { id, target: 'sql-database-reader', path: '/engineering/selection/{id}' });
  const full = publicationOf(S, D), latest = advertised(D.active);
  const send = (r, changes = S.changes) => publicationRequest(full, D.active, changes, r);
  assert.throws(() => publicationRequest(full, page(4).active, S.changes, latest), /CHANGED/);
  assert.equal(send(undefined), full);
  assert.equal(send(advertised(page(4).active)), full);
  assert.equal(send({ ...latest, runId: 'wrong' }), full);
  assert.equal(send({ ...latest, output: { ...latest.output, publicationContracts: [] } }), full);
  assert.equal(send(latest, [...S.changes, { cap: entries[0].capabilityId }]), full);
  const wire = send(latest);
  assert.deepEqual(wire, { operation: 'publish', contractId: 'host-catalog-change.v1', previousCatalogDigest: D.active.catalogDigest,
    action: 'add', capabilityId: id, ...full.capabilities.at(-1), routes: [full.operations.at(-1)] });
  assert.equal(full.capabilities.length, 6);
  assert.equal(full.operations.length, 6);
  const moved = { ...latest.output, operation: 'activate', status: 'ACTIVATED', candidateDigest: D.active.catalogDigest };
  assert.deepEqual(send({ ...latest, output: moved }), wire);
  assert.deepEqual(send({ ...latest, output: { ...moved, operation: 'rollback' } }), wire);
});

test('an incremental receipt binds the edit, manifest and actual writes, and recovers the admission', async () => {
  const raw = structuredClone(subset(5)), i = 1, id = entries[i].capabilityId;
  raw.manifest.capabilities[i].fixtures = [{ input: { n: 1 }, expected: { n: 2 } }];
  raw.catalogDigest = digest(raw.manifest);
  const active = activeRead(raw, ''), child = structuredClone(raw);
  child.manifest.generation++;
  child.manifest.previousCatalogDigest = raw.catalogDigest;
  child.manifest.capabilities[i].fixtures[0].input = { n: 2 };
  child.catalogDigest = digest(child.manifest);
  const target = activeRead(child, '');
  const full = { operation: 'publish', previousCatalogDigest: raw.catalogDigest,
    capabilities: [...target.originals.values()], operations: child.manifest.operations };
  const wire = publicationRequest(full, active, [{ cap: id }], advertised(active));
  assert.deepEqual(wire.edits, [{ ordinal: 1, input: { n: 2 } }]);
  for (const key of ['document', 'routes', 'operations', 'fixtures', 'capabilities']) assert.ok(!Object.hasOwn(wire, key));
  const change = { contractId: wire.contractId, action: 'revise', capabilityId: id, document: false, fixtures: false,
    edits: [{ ordinal: 1, input: true, expected: false }], routes: [], inputDigest: 'sha256:' + sha256(canonical(wire)) };
  const r = { ...receipt, change, generation: child.manifest.generation, previousCatalogDigest: raw.catalogDigest,
    candidateDigest: child.catalogDigest, writes: [{ operation: 'write-document', status: 'WRITTEN', digest: child.catalogDigest }] };
  assert.ok(published(r, full, receipt.runId, wire));
  assert.deepEqual(await publicationInput(r, receipt.runId, async () => child), wire);
  for (const bad of [{ change: null }, { change: { ...change, inputDigest: raw.catalogDigest } },
    { change: { ...change, edits: [{ ordinal: 2, input: true, expected: false }] } },
    { candidateDigest: raw.catalogDigest }, { writes: [] }, { writes: [receipt.writes[0], ...r.writes] }]) {
    assert.equal(published({ ...r, ...bad }, full, receipt.runId, wire), false);
    assert.equal(await publicationInput({ ...r, ...bad }, receipt.runId, async () => child), undefined);
  }
  assert.equal(published(r, { ...full, operations: [] }, receipt.runId, wire), false);
});

// A publisher that takes any number of changes, as its receipt for this basis says.
function takingSets(active) {
  const r = advertised(active);
  return { ...r, output: { ...r.output, operatorPrincipalId: 'operator', pointerGenerationBefore: 1765, pointerGenerationAfter: 1765, publicationContracts: ['host-catalog-change.v1', 'host-catalog-change.v2'] } };
}
/** One change set of every kind over the five retained declarations: the fourth revised by a fixture, the third moved, the second retired, two added. */
function severalChanges() {
  const D = page(5);
  let S = initial(D, {});
  const commit = (i, edit, form) => { S = step(step(step(step(S, { sel: 'command:' + entries[i].capabilityId }, D), { edit }, D), { form }, D), { commit: true }, D); };
  S = add(S, D, { id: 'read-sql-zebra', target: 'sql-database-reader', path: '/engineering/zebra/{id}' });
  commit(3, 'fixture', { input: '{}', expected: '{"rows":[]}' });
  commit(2, 'route', { path: '/revised' + operations[2].path });
  commit(1, 'retire', {});
  S = add(S, D, { id: 'read-sql-aardvark', target: 'sql-database-reader', path: '/engineering/aardvark/{id}' });
  return { D, S };
}
const changeRequest = contracts.get('contracts/change-request.schema.json');

test('any number of changes go as one request, each whole, only when the publisher says it takes them', () => {
  const { D, S } = severalChanges(), full = publicationOf(S, D), basis = { catalogDigest: D.active.catalogDigest, previousCatalogDigest: D.active.manifest.previousCatalogDigest };
  assert.equal(publicationRequest(full, D.active, S.changes, advertised(D.active)), full);
  assert.equal(takesSets(advertised(D.active), basis), false);
  assert.equal(takesSets(takingSets(D.active), basis), true);
  assert.deepEqual(formsTaken(takingSets(D.active), { ...basis, catalogDigest: 'sha256:' + '0'.repeat(64) }), []);
  const wire = publicationRequest(full, D.active, S.changes, takingSets(D.active));
  assert.deepEqual(problems(changeRequest, wire), []);
  assert.deepEqual(wire.basis, { generation: D.active.manifest.generation, catalog: D.active.catalogDigest, pointer: '1765' });
  assert.equal(wire.by, 'operator');
  assert.deepEqual(wire.changes.map(c => [c.action, c.capability]), [['add', 'read-sql-zebra'], ['fixtures', entries[3].capabilityId], ['route', entries[2].capabilityId],
    ['retire', entries[1].capabilityId], ['add', 'read-sql-aardvark']]);
  const [zebra, fixed, moved, gone] = wire.changes;
  assert.deepEqual(zebra.document.body, full.capabilities.find(c => c.document.capabilityId === 'read-sql-zebra').document);
  assert.equal(zebra.document.digest, digest(zebra.document.body));
  assert.deepEqual(zebra.route, full.operations.find(o => o.resolves.capabilityId === 'read-sql-zebra'));
  assert.deepEqual([fixed.document, fixed.route, fixed.fixtures.drop, fixed.fixtures.add.map(f => f.body)], [undefined, undefined, [], [{ input: {}, expected: { rows: [] } }]]);
  assert.deepEqual([moved.document, moved.fixtures, moved.route.path], [undefined, undefined, '/revised' + operations[2].path]);
  assert.deepEqual(Object.keys(gone), ['action', 'capability']);
  // It carries only what changes, and its key is of that and the basis, whatever order it is sent in.
  for (const i of [0, 4]) assert(!JSON.stringify(wire).includes(D.active.manifest.capabilities[i].documentDigest));
  assert.equal(keyOfChanges(wire.basis, [...wire.changes].reverse()), wire.key);
  assert.notEqual(keyOfChanges({ ...wire.basis, pointer: '1766' }, wire.changes), wire.key);
  assert.equal(isWhole(wire), false);
  assert.equal(isWhole(full), true);
  assert.deepEqual(changedBy(wire), [...new Set(S.changes.map(c => c.cap))]);
});

test('one capability still goes the first way, and a retirement alone goes as a set, never as the whole catalogue', () => {
  const D = page(5), one = add(initial(D, {}), D, { id: 'read-sql-selection', target: 'sql-database-reader', path: '/engineering/selection/{id}' });
  const first = publicationRequest(publicationOf(one, D), D.active, one.changes, takingSets(D.active));
  assert.deepEqual([first.contractId, changedBy(first)], ['host-catalog-change.v1', ['read-sql-selection']]);
  const picked = [{ key: 'you:retire', action: 'retire', capability: entries[1].capabilityId }], T = stateOfPicks(one, D, picked);
  const full = publicationOf(T, D), wire = publicationRequest(full, D.active, T.changes, takingSets(D.active));
  assert.deepEqual(wire.changes, [{ action: 'retire', capability: entries[1].capabilityId }]);
  assert.equal(full.capabilities.length, 4);
  // What was not picked stays the person's, untouched.
  assert.deepEqual(one.changes.map(c => c.cap), ['read-sql-selection']);
});

test('fixtures edited, dropped, added or put in another order are sent so the publisher places them as reviewed', () => {
  const of = n => ({ input: { n }, expected: { n } }), id = entries[1].capabilityId;
  for (const [before, after] of [[[1, 2, 3], [1, 9, 3]], [[1, 2, 3], [1, 3]], [[1, 2, 3], [0, 1, 2, 3]], [[1, 2, 3], [3, 2, 1]], [[1, 2, 3], [4, 5]], [[1, 1], [1]], [[1], [1, 1]], [[], [1, 2]]]) {
    const raw = structuredClone(subset(5));
    raw.manifest.capabilities[1].fixtures = before.map(of);
    raw.catalogDigest = digest(raw.manifest);
    const active = activeRead(raw, ''), full = { operation: 'publish', previousCatalogDigest: raw.catalogDigest, operations: raw.manifest.operations.filter((_, i) => i !== 4),
      capabilities: [...active.originals.values()].slice(0, 4).map((c, i) => (i === 1 ? { ...c, fixtures: after.map(of) } : c)) };
    const wire = publicationRequest(full, active, [{ cap: id }, { cap: entries[4].capabilityId }], takingSets(active));
    assert.equal(wire.contract, 'host-catalog-change.v2', `${before} to ${after} goes as the whole catalogue`);
    assert.deepEqual(problems(changeRequest, wire), []);
    assert(wire.changes[0].fixtures.add.every(f => f.digest === fixtureDigest(f.body)));
  }
});

test('a set\'s receipt binds every change, write and the candidate, is taken again for the same key, and gives the request back', async () => {
  const { D, S } = severalChanges(), full = publicationOf(S, D), wire = publicationRequest(full, D.active, S.changes, takingSets(D.active));
  const manifest = { contractId: 'host-catalog.v1', generation: D.active.manifest.generation + 1, previousCatalogDigest: D.active.catalogDigest,
    capabilities: full.capabilities.map(c => ({ capabilityId: c.document.capabilityId, namespaceId: c.document.namespaceId, documentDigest: digest(c.document), fixtures: c.fixtures })), operations: full.operations };
  const child = { contractId: 'active-host-catalog.v1', catalogDigest: digest(manifest), manifest, documents: full.capabilities.map(c => ({ digest: digest(c.document), document: c.document })) };
  const named = c => ({ action: c.action, capability: c.capability, ...(c.document ? { document: c.document.digest } : {}),
    ...(c.fixtures ? { fixtures: { drop: c.fixtures.drop, add: c.fixtures.add.map(f => ({ digest: f.digest })) } } : {}), ...('route' in c ? { route: c.route } : {}) });
  const write = (d, status = 'WRITTEN') => ({ operation: 'write-document', status, digest: d }), bodies = wire.changes.filter(c => c.document).map(c => c.document.digest);
  const r = { ...receipt, status: 'PUBLISHED', failures: [], generation: manifest.generation, previousCatalogDigest: D.active.catalogDigest, candidateDigest: child.catalogDigest,
    change: { contractId: 'host-catalog-change.v2', basis: wire.basis, by: wire.by, key: wire.key, changes: wire.changes.map(named) }, writes: [...bodies, child.catalogDigest].map(d => write(d)) };
  assert.ok(published(r, full, receipt.runId, wire));
  assert.ok(published({ ...r, status: 'ALREADY_PUBLISHED', writes: r.writes.map(w => write(w.digest, 'EXISTING')) }, full, receipt.runId, wire));
  assert.deepEqual(await publicationInput(r, receipt.runId, async () => child), wire);
  for (const bad of [{ change: null }, { change: { ...r.change, key: D.active.catalogDigest } }, { change: { ...r.change, changes: r.change.changes.slice(1) } }, { status: 'REFUSED' },
    { candidateDigest: D.active.catalogDigest }, { writes: r.writes.slice(1) }, { writes: r.writes.slice().reverse() }]) {
    assert.equal(published({ ...r, ...bad }, full, receipt.runId, wire), false, JSON.stringify(Object.keys(bad)));
    assert.equal(await publicationInput({ ...r, ...bad }, receipt.runId, async () => child), undefined);
  }
});

test('the named capability form carries SQL request and answer expressions through the invocation', () => {
  const D = page(1), op = operations[1];
  const ports = documents[1].document.graphSource.interfaceAuthority.portBindings;
  const S = add(initial(D, {}), D, { id: op.operationId, target: 'sql-database-reader', path: op.path,
    output: op.resolves.outputContractId, routeInput: JSON.stringify(op.input),
    request: JSON.stringify(ports[0].configuration.expression.fields.dispatchRequest), answer: JSON.stringify(ports[2].configuration.expression) });
  const p = publicationOf(S, D);
  const bindings = p.capabilities.at(-1).document.graphSource.interfaceAuthority.portBindings;
  assert.deepEqual(bindings.map(b => b.configuration), ports.map(b => b.configuration));
  assert.deepEqual(p.operations.at(-1).input, op.input);
});
test('route and fixture edits preserve the declaration and retiring removes its route', () => {
  const D = page(5), id = entries[1].capabilityId;
  let S = step(initial(D, {}), { sel: 'command:' + id }, D);
  const commit = (edit, form) => {
    S = step(step(step(S, { edit }, D), { form }, D), { commit: true }, D);
  };
  commit('route', { path: '/revised' + operations[1].path });
  commit('fixture', { input: '{}', expected: '{"rows":[]}' });
  const p = publicationOf(S, D);
  assert.deepEqual(p.capabilities[1], { document: documents[1].document, fixtures: [{ input: {}, expected: { rows: [] } }] });
  assert.equal(p.operations[1].path, '/revised' + operations[1].path);
  const wire = publicationRequest(p, D.active, S.changes, advertised(D.active));
  assert.deepEqual(wire.routes, [p.operations[1]]);
  assert.deepEqual(wire.fixtures, p.capabilities[1].fixtures);
  assert.equal(wire.document, undefined);
  for (const key of ['input', 'telemetry', 'resolves', 'meaning']) assert.deepEqual(p.operations[1][key], operations[1][key]);
  commit('retire', {});
  const after = publicationOf(S, D);
  assert.equal(publicationRequest(after, D.active, S.changes, advertised(D.active)), after);
  assert.deepEqual(after.operations, operations.filter((_, i) => i !== 1));
  assert.ok(!after.capabilities.some(x => x.document.capabilityId === id));
});
test("Revise its steps opens a command's declared steps and publishes its document with only the steps changed", () => {
  const D = page(5), i = 1, { document: d } = documents[i], id = d.capabilityId;
  const declared = d.graphSource.interfaceAuthority.portBindings.map(b => ({ name: b.portId.slice(id.length + 1), platform: b.platformCapabilityId, configuration: b.configuration }));
  let S = step(initial(D, {}), { sel: 'command:' + id }, D);
  assert.ok(targetIn(view(S, D), 'act:steps'), 'offered on a command declared as one scenario of ordered steps');
  S = act(S, { click: 'act:steps' }, D);
  assert.deepEqual(JSON.parse(S.form.ports), declared, 'the editor opens with the steps as declared');
  assert.ok(targetIn(view(S, D), 'ok').disabled, 'the steps as declared change nothing');
  const broken = step(S, { form: { ports: '[{' } }, D);
  assert.match(view(broken, D), /JSON_INVALID/);
  assert.ok(targetIn(view(broken, D), 'ok').disabled);
  const unnamed = step(S, { form: { ports: JSON.stringify([{ ...declared[0], name: 'Not A Name' }]) } }, D);
  assert.match(view(unnamed, D), /HOST_CATALOG_BINDING_INVALID/);
  // The answer step revised: the publication carries the command's document rebuilt with it, and nothing else of it.
  const revised = structuredClone(declared);
  revised[2].configuration = { expression: { op: 'literal', value: { contractId: 'api-response.v1', disposition: 'RESPONDED', status: 200, body: {} } } };
  S = step(S, { form: { ports: JSON.stringify(revised) } }, D);
  assert.equal(targetIn(view(S, D), 'ok').disabled, false);
  S = act(S, { click: 'ok' }, D);
  assert.deepEqual(S.changes.map(ch => [ch.cap, ch.verb, ch.field]), [[id, 'set', 'steps']]);
  const p = publicationOf(restoreChanges(initial(D, {}), JSON.parse(JSON.stringify(savedChanges(S)))), D);
  const expected = structuredClone(d);
  expected.graphSource.interfaceAuthority.portBindings[2].configuration = revised[2].configuration;
  expected.closure[0].scenario_definition_digest = Buffer.from(sha256(JSON.stringify(expected.graphSource)), 'hex').toString('base64');
  assert.deepEqual(p.capabilities[i], { document: expected, fixtures: entries[i].fixtures });
  assert.deepEqual(p.capabilities.filter((_, j) => j !== i), documents.filter((_, j) => j !== i).map(({ document }, j) => ({ document, fixtures: entries.filter((_, k) => k !== i)[j].fixtures })));
  assert.deepEqual(p.operations, operations, 'its route, callers and inputs stand as published');
  // Opened again, the editor holds the steps staged.
  assert.deepEqual(JSON.parse(act(step(S, { sel: 'command:' + id }, D), { click: 'act:steps' }, D).form.ports), revised);
});
test('Revise its steps names the commands it invokes: each is that command\'s published closure row at depth one', () => {
  // The API host declares a run's crossings from its document's closure: a command another command invokes in another
  // language is a row of the invoking command's closure (sfx-api tools/project_run_languages.py, the crossing probe).
  const D = page(5), i = 1, { document: d } = documents[i], id = d.capabilityId;
  const callee = documents[3].document, other = documents[4].document;
  let S = act(step(initial(D, {}), { sel: 'command:' + id }, D), { click: 'act:steps' }, D);
  assert.deepEqual(JSON.parse(S.form.invokes), [], 'the editor opens with the commands it invokes as declared: none');
  for (const [invokes, code] of [['["Not A Name"]', 'HOST_CATALOG_INVOKES_INVALID'], ['["no-such-command"]', 'HOST_CATALOG_INVOKES_INVALID'],
    [JSON.stringify([id]), 'HOST_CATALOG_INVOKES_INVALID'], [JSON.stringify([callee.capabilityId, callee.capabilityId]), 'HOST_CATALOG_INVOKES_INVALID'], ['{', 'JSON_INVALID']]) {
    const bad = step(S, { form: { invokes } }, D);
    assert.match(view(bad, D), new RegExp(code), invokes);
    assert.ok(targetIn(view(bad, D), 'ok').disabled, invokes);
  }
  S = step(S, { form: { invokes: JSON.stringify([callee.capabilityId, other.capabilityId]) } }, D);
  assert.equal(targetIn(view(S, D), 'ok').disabled, false, 'naming what it invokes is a revision even with its steps unchanged');
  S = act(S, { click: 'ok' }, D);
  assert.deepEqual(S.changes.map(ch => [ch.cap, ch.verb, ch.field]), [[id, 'set', 'invokes']]);
  const p = publicationOf(restoreChanges(initial(D, {}), JSON.parse(JSON.stringify(savedChanges(S)))), D);
  const expected = structuredClone(d);
  expected.closure.push({ ...callee.closure[0], minimum_depth: 1 }, { ...other.closure[0], minimum_depth: 1 });
  assert.deepEqual(p.capabilities[i], { document: expected, fixtures: entries[i].fixtures }, 'its steps and its own row stand; the rows follow');
  assert.deepEqual(p.capabilities.filter((_, j) => j !== i), documents.filter((_, j) => j !== i).map(({ document }, j) => ({ document, fixtures: entries.filter((_, k) => k !== i)[j].fixtures })));
  // Published so, it is still offered to revise, and opens with the commands it invokes.
  const read = structuredClone(subset(5));
  read.documents[i].document = expected;
  read.documents[i].digest = read.manifest.capabilities[i].documentDigest = digest(expected);
  read.catalogDigest = digest(read.manifest);
  const active = activeRead(read, null);
  const D2 = { ...D, active, catalogue: withActive(catalogueOf(A.catalogue, []), active), circuits: active.circuits };
  const S2 = act(step(initial(D2, {}), { sel: 'command:' + id }, D2), { click: 'act:steps' }, D2);
  assert.deepEqual(JSON.parse(S2.form.invokes), [callee.capabilityId, other.capabilityId]);
  assert.ok(targetIn(view(S2, D2), 'ok').disabled, 'as declared, it changes nothing');
});
test('New command reviews the complete document and preserves its graph and checks through reload', () => {
  const D = page(0), source = step(initial(D, {}), { edit: 'new' }, D);
  const { document } = documents[0];
  const file = { basis: D.active.catalogDigest, document, digest: digest(document),
    fixtures: [{ input: { value: 1 }, expected: { value: 1 } }] };
  const invalid = { ...document, closure: [] };
  assert.match(view(source, D), /data-steps-file/);
  for (const bad of [null, { ...file, basis: 'stale' }, { ...file, digest: 'different' },
    { ...file, document: invalid, digest: digest(invalid) },
    { ...file, fixtures: [] }, { ...file, fixtures: [{ input: {} }] }, { ...file, operations: [] }]) {
    const unchanged = step(source, { revisionFile: bad }, D);
    assert.deepEqual(unchanged.form, source.form);
    assert.equal(unchanged.changes.length, 0);
  }
  const opened = step(source, { revisionFile: file }, D);
  assert.equal(opened.changes.length, 0);
  assert.ok(targetIn(view(opened, { ...D, readingActive: true }), 'ok').disabled);
  const preview = view(opened, D);
  assert.ok(preview.includes(file.digest));
  const block = '<pre class="ca-code" data-language="json"';
  assert.ok(!preview.includes(block), 'keep the full JSON out of the initial summary');
  const inspected = act(opened, { click: 'inspect-command' }, D);
  assert.ok(view(inspected, D).includes(block), 'review the imported document and fixtures in colour');
  const closed = act(inspected, { click: 'inspect-command' }, D);
  assert.ok(!view(closed, D).includes(block));
  assert.ok(!targetIn(preview, 'ok').disabled);
  const staged = act(closed, { click: 'ok' }, D);
  const restored = restoreChanges(initial(D, {}), JSON.parse(JSON.stringify(savedChanges(staged))));
  const payload = publicationOf(restored, D);
  assert.deepEqual(payload.capabilities, [{ document, fixtures: file.fixtures }]);
  assert.deepEqual(payload.operations, []);
  const next = step(restored, { edit: 'new' }, D);
  assert.deepEqual(step(next, { revisionFile: file }, D).form, next.form);
  restored.E.circuits[document.capabilityId].authored.document.graphSource.transitions.push({});
  assert.throws(() => publicationOf(restored, D), /HOST_CATALOG_DECLARATION_INVALID/);
});
test('a large revision loads into its own editor only, validates the active basis, and still requires Stage', () => {
  const D = page(5), id = documents[1].document.capabilityId;
  const S = act(step(initial(D, {}), { sel: 'command:' + id }, D), { click: 'act:steps' }, D);
  const revision = { command: id, basis: D.active.catalogDigest, steps: JSON.parse(S.form.ports),
    cases: [{ input: { a: 1 }, expected: { value: 'z'.repeat(160000) } }] };
  assert.match(view(S, D), /data-steps-file/);
  for (const bad of [null, { command: 'elsewhere' }, { basis: 'wrong' }, { steps: [] }, { cases: [] }, { cases: [{ input: {} }] }]) {
    const next = step(S, { revisionFile: bad && { ...revision, ...bad } }, D);
    assert.deepEqual(next.form, S.form);
    assert.ok(next.toast);
    assert.deepEqual(next.changes, []);
  }
  const opened = step(S, { revisionFile: revision }, D);
  assert.deepEqual(JSON.parse(opened.form.cases), revision.cases);
  assert.deepEqual(opened.changes, []);
  assert.match(view(opened, D), /<textarea[^>]+data-form="cases"[^>]*class="mono"/);
  assert.ok(!targetIn(view(opened, D), 'ok').disabled);
  const staged = act(opened, { click: 'ok' }, D);
  assert.deepEqual(staged.changes.map(x => x.field), ['cases']);
  assert.deepEqual(staged.changes[0].after, revision.cases);
});
test('a revision that answers differently brings the fixtures that replace its own, and otherwise they stand', () => {
  const D = page(5), i = 1, id = documents[i].document.capabilityId, cases = [{ input: { a: 1 }, expected: { b: 2 } }];
  let S = act(step(initial(D, {}), { sel: 'command:' + id }, D), { click: 'act:steps' }, D);
  assert.equal(S.form.cases, '', 'left blank, the ones it has stay');
  for (const [wrong, code] of [['{', 'JSON_INVALID'], ['[]', 'HOST_CATALOG_FIXTURE_INVALID'], ['[{"input":{}}]', 'HOST_CATALOG_FIXTURE_INVALID'], ['[{"input":{},"expected":null}]', 'HOST_CATALOG_FIXTURE_INVALID']]) {
    const bad = step(S, { form: { cases: wrong } }, D);
    assert.match(view(bad, D), new RegExp(code), wrong);
    assert.ok(targetIn(view(bad, D), 'ok').disabled, wrong);
  }
  S = act(step(S, { form: { cases: JSON.stringify(cases) } }, D), { click: 'ok' }, D);
  assert.deepEqual(S.changes.map(ch => [ch.cap, ch.verb, ch.field]), [[id, 'set', 'cases']]);
  const p = publicationOf(restoreChanges(initial(D, {}), JSON.parse(JSON.stringify(savedChanges(S)))), D);
  assert.deepEqual(p.capabilities[i], { document: documents[i].document, fixtures: cases });
  assert.deepEqual(p.capabilities.filter((_, j) => j !== i).map(x => x.fixtures), entries.slice(0, p.capabilities.length).filter((_, j) => j !== i).map(x => x.fixtures));
  assert.deepEqual(JSON.parse(act(step(S, { sel: 'command:' + id }, D), { click: 'act:steps' }, D).form.cases), cases);
});
test('a new command of declared steps names the commands it invokes', () => {
  const D = page(5), callee = documents[3].document;
  const ports = JSON.stringify([{ name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'path', path: '' } } }]);
  const form = { template: 'ports', id: 'compose-reads', meaning: 'Compose a read.', output: 'api-response.v1', ports, invokes: JSON.stringify([callee.capabilityId]) };
  const S = add(initial(D, {}), D, form);
  const doc = publicationOf(S, D).capabilities.find(c => c.document.capabilityId === 'compose-reads').document;
  assert.deepEqual(doc.closure.slice(1), [{ ...callee.closure[0], minimum_depth: 1 }]);
  assert.equal(doc.closure[0].owning_capability_id, 'compose-reads');
  const none = add(initial(D, {}), D, { ...form, id: 'compose-nothing', invokes: '' });
  assert.equal(publicationOf(none, D).capabilities.find(c => c.document.capabilityId === 'compose-nothing').document.closure.length, 1);
  const refused = step(step(initial(D, {}), { edit: 'new' }, D), { form: { ...form, id: 'compose-wrong', invokes: '["no-such-command"]' } }, D);
  assert.match(view(refused, D), /HOST_CATALOG_INVOKES_INVALID/);
});
test('a command whose steps do not read back to its document exactly is not offered to revise', () => {
  const read = structuredClone(subset(2)), doc = read.documents[1].document;
  // An operation outside the scenario that owns it: no step names it, so no revision could keep the document as it stands.
  doc.graphSource.executionAuthorities[0].operations[0].operationId = 'elsewhere.prepare';
  read.documents[1].digest = read.manifest.capabilities[1].documentDigest = digest(doc);
  read.catalogDigest = digest(read.manifest);
  const active = activeRead(read, null);
  const D = { ...page(0), active, catalogue: withActive(catalogueOf(A.catalogue, []), active), circuits: active.circuits };
  const view_ = (id) => view(step(initial(D, {}), { sel: 'command:' + id }, D), D);
  assert.ok(targetIn(view_(read.manifest.capabilities[0].capabilityId), 'act:steps'));
  assert.equal(targetIn(view_(doc.capabilityId), 'act:steps'), null);
});
// Generation 39 as staging answered its active read (2026-12-10): all 50 commands, as sfx-api built them and the page revised them.
const live = JSON.parse(gunzipSync(readFileSync(new URL('../../../docs/maintenance/evidence/2026-12-10/api-catalogue-fixtures/active-39.json.gz', import.meta.url))));
const liveDoc = (/** @type {string} */ id) => live.documents.find((/** @type {any} */ x) => x.document.capabilityId === id).document;
const ownDigest = (/** @type {any} */ g) => Buffer.from(sha256(JSON.stringify(g)), 'hex').toString('base64');
function livePage() {
  const active = activeRead(live, null);
  return { ...A, liveCatalogue: true, active, catalogue: withActive(catalogueOf(A.catalogue, []), active), circuits: active.circuits, estate: [], engine: { ...W, ...SEJ }, ...engineeringParts(A) };
}
test('every command of generation 39 is offered to revise, and its steps read back to its stored document exactly', () => {
  const D = livePage();
  for (const { document: d } of live.documents) {
    const steps = stepsOf(d);
    assert.ok(steps, `${d.capabilityId}: its steps are not read`);
    assert.equal(storedText(revisedOf(d, steps)), storedText(d), `${d.capabilityId}: revised with its own steps, it is not the document it was`);
    assert.ok(targetIn(view(step(initial(D, {}), { sel: 'command:' + d.capabilityId }, D), D), 'act:steps'), `${d.capabilityId}: Revise its steps is not offered`);
  }
});
test('Revise its steps replaces only the steps: the document\'s own contracts and members stand, and its digest is of what it declares', () => {
  // read-ontology-declaration declares its request's required capabilityId and no edge groups: nothing a revision of its steps may change.
  const D = livePage(), id = 'read-ontology-declaration', d = liveDoc(id);
  let S = act(step(initial(D, {}), { sel: 'command:' + id }, D), { click: 'act:steps' }, D);
  const steps = JSON.parse(S.form.ports);
  assert.deepEqual(steps.map((/** @type {any} */ s) => [s.name, s.platform]), [['prepare', 'sda-authority-transformation-port.v1'], ['read', 'generic-capability-invocation.v1'], ['answer', 'sda-authority-transformation-port.v1']]);
  const revised = structuredClone(steps);
  revised[2].configuration = { expression: { op: 'path', path: 'result.value' } };
  S = act(step(S, { form: { ports: JSON.stringify(revised) } }, D), { click: 'ok' }, D);
  assert.deepEqual(S.changes.map((/** @type {any} */ ch) => [ch.cap, ch.field]), [[id, 'steps']]);
  const got = publicationOf(S, D).capabilities.find((/** @type {any} */ c) => c.document.capabilityId === id).document;
  const expected = structuredClone(d);
  expected.graphSource.interfaceAuthority.portBindings[2].configuration = revised[2].configuration;
  expected.closure[0].scenario_definition_digest = ownDigest(expected.graphSource);
  assert.equal(storedText(got), storedText(expected));
  assert.ok(!('edgeGroups' in got.graphSource));
});
test('a step added or removed changes its operation and its binding; a binding no step uses stands where it was', () => {
  // read-api-estate-scopes binds a port its semantic transformation uses, which is none of its steps.
  const id = 'read-api-estate-scopes', d = liveDoc(id), steps = stepsOf(d);
  assert.deepEqual(steps.map((/** @type {any} */ s) => s.name), ['read']);
  const answer = { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'path', path: '' } } };
  const r = revisedOf(d, [...steps, answer]), g = r.graphSource;
  assert.deepEqual(g.executionAuthorities[0].operations, [...d.graphSource.executionAuthorities[0].operations, { operationId: id + '.answer', kind: 'invoke-port', portId: id + '-answer' }]);
  assert.deepEqual(g.interfaceAuthority.portBindings, [...d.graphSource.interfaceAuthority.portBindings, { portId: id + '-answer', platformCapabilityId: answer.platform, configuration: answer.configuration }]);
  assert.equal(storedText({ ...g, executionAuthorities: null, interfaceAuthority: null }), storedText({ ...d.graphSource, executionAuthorities: null, interfaceAuthority: null }));
  assert.equal(r.closure[0].scenario_definition_digest, ownDigest(g));
  assert.equal(storedText(revisedOf(r, steps).graphSource), storedText(d.graphSource), 'removed again, its graph is as it was');
});
test('a command of several scenarios is revised scenario by scenario, each step naming its scenario, and a step that binds no port by its kind', () => {
  const D = livePage(), id = 'list-ontology-reviews', read = id + '-read', d = liveDoc(id);
  let S = act(step(initial(D, {}), { sel: 'command:' + id }, D), { click: 'act:steps' }, D);
  const steps = JSON.parse(S.form.ports);
  assert.deepEqual(steps.map((/** @type {any} */ s) => [s.scenario, s.name, s.platform ?? s.kind]), [
    [id, 'prepare', 'sda-authority-transformation-port.v1'], [id, 'list', 'generic-capability-invocation.v1'], [id, 'state', 'sda-authority-transformation-port.v1'],
    [read, 'read', 'for-each'], [read, 'answer', 'sda-authority-transformation-port.v1']]);
  const { operationId, kind, ...each } = d.graphSource.executionAuthorities[1].operations[0];
  assert.deepEqual(steps[3].configuration, each, 'a step that binds no port carries the operation as declared');
  // The read scenario's loop bounded lower and its answer revised: only those two change.
  const revised = structuredClone(steps);
  revised[3].configuration.maximumIterations = 3;
  revised[4].configuration = { expression: { op: 'path', path: 'items' } };
  S = act(step(S, { form: { ports: JSON.stringify(revised) } }, D), { click: 'ok' }, D);
  const got = publicationOf(S, D).capabilities.find((/** @type {any} */ c) => c.document.capabilityId === id).document;
  const expected = structuredClone(d);
  expected.graphSource.executionAuthorities[1].operations[0].maximumIterations = 3;
  expected.graphSource.interfaceAuthority.portBindings[3].configuration = revised[4].configuration;
  expected.closure[0].scenario_definition_digest = ownDigest(expected.graphSource);
  assert.equal(storedText(got), storedText(expected));
  // A step added to a scenario is that scenario's, by its own names.
  const more = revisedOf(d, [...steps.slice(0, 4), { name: 'count', scenario: read, platform: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'literal', value: 0 } } }, steps[4]]);
  assert.deepEqual(more.graphSource.executionAuthorities[1].operations.map((/** @type {any} */ o) => o.operationId), [read + '.read', read + '.count', read + '.answer']);
  assert.deepEqual(more.graphSource.interfaceAuthority.portBindings.map((/** @type {any} */ b) => b.portId), [id + '-prepare', id + '-list', id + '-state', read + '-count', read + '-answer']);
  // Refused: a scenario it does not have, a scenario left with no step, a step both and neither, a port's kind given as a step's, a name twice.
  for (const [what, bad] of /** @type {[string, any[]][]} */ ([
    ['another scenario', [...steps.slice(0, 4), { ...steps[4], scenario: 'elsewhere' }]],
    ['a scenario with no step', steps.slice(0, 3)],
    ['no scenario named', [...steps.slice(0, 4), { name: 'answer', platform: steps[4].platform, configuration: steps[4].configuration }]],
    ['a platform and a kind', [...steps.slice(0, 3), { ...steps[3], platform: 'sda-authority-transformation-port.v1' }, steps[4]]],
    ['neither', [...steps.slice(0, 3), { name: 'read', scenario: read, configuration: each }, steps[4]]],
    ['a port\'s kind', [...steps.slice(0, 3), { ...steps[3], kind: 'invoke-port' }, steps[4]]],
    ['a name twice', [...steps, { ...steps[4] }]],
  ])) assert.throws(() => revisedOf(d, bad), /HOST_CATALOG_BINDING_INVALID/, what);
  assert.throws(() => revisedOf(liveDoc('read-ontology-declaration'), [{ ...stepsOf(liveDoc('read-ontology-declaration'))[0], scenario: 'elsewhere' }]), /HOST_CATALOG_BINDING_INVALID/, 'a step of one scenario\'s command naming another');
});
test('workspace forwards only the declared GET and never accepts a client principal or digest', async () => {
  const url = new URL('https://localhost/workspace/host-catalog/active?principalId=other&digest=other');
  const calls = [];
  const forward = path => calls.push(path);
  await declaredWorkspaceResponse(url, 'GET', forward);
  assert.equal((await declaredWorkspaceResponse(url, 'POST', forward)).status, 501);
  url.pathname = '/workspace/host-catalog/index';
  await declaredWorkspaceResponse(url, 'GET', forward);
  assert.equal((await declaredWorkspaceResponse(url, 'POST', forward)).status, 501);
  assert.deepEqual(calls, ['/sfx/v1/host-catalog/active', '/sfx/v1/host-catalog/index?view=list']);
});
test('a receipt must cover the exact outgoing documents and manifest and leave the pointer alone', () => {
  const D = page(5), payload = { previousCatalogDigest: receipt.previousCatalogDigest, capabilities: [...D.active.originals.values()], operations };
  const candidateDigest = digest(subset(5).manifest);
  const r = { ...receipt, candidateDigest, writes: [...receipt.writes.slice(-6, -1), { ...receipt.writes.at(-1), digest: candidateDigest }] };
  assert.ok(published(r, payload, receipt.runId));
  for (const change of [{ writes: r.writes.slice(1) }, { candidateDigest: receipt.candidateDigest }, { status: 'REFUSED' },
    { runId: '' }, { failures: [{}] }, { pointerGenerationAfter: 'changed' }]) {
    assert.equal(published({ ...r, ...change }, payload, receipt.runId), false);
  }
  assert.equal(published(r, { ...payload, operations: [] }, receipt.runId), false);
});

test('activation evidence binds the active revision, pointer write and observed fixture ordinals', () => {
  const evidence = new URL('../../../docs/maintenance/evidence/2026-12-11/fixture-twins/', import.meta.url);
  const read = name => JSON.parse(gunzipSync(readFileSync(new URL(name + '.json.gz', evidence))));
  const active = activeRead(read('active-55'), null);
  const record = read('activate-receipt-f761c6aa');
  const { output } = record;
  const proof = change => activationEvidence(active, [{ ...record, output: { ...output, ...change } }]);
  assert.equal(proof({}).passed.length, output.fixtures.length);
  assert.deepEqual(proof({}).mismatched, []);

  const [first, second] = output.fixtures;
  assert.deepEqual(proof({ fixtures: [second] }).passed.map(row => row.ordinal), [second.fixtureOrdinal]);
  assert.deepEqual(proof({ fixtures: [first, { ...second, passed: false }] }).passed.map(row => row.ordinal), [first.fixtureOrdinal]);
  const mismatch = proof({ fixtures: [{ ...first, outcome: second.outcome }] });
  assert.deepEqual(mismatch.passed, []);
  assert.deepEqual(mismatch.mismatched, [{
    command: first.capabilityId, ordinal: first.fixtureOrdinal,
    input: active.manifest.capabilities[0].fixtures[0].input,
    outcomeDigest: 'sha256:' + sha256(canonical(second.outcome)),
  }]);

  for (const change of [
    { runId: 'other' }, { candidateDigest: receipt.candidateDigest }, { generation: output.generation - 1 },
    { operation: 'read' }, { operation: 'rollback' }, { status: 'REFUSED' }, { failures: [{}] }, { writes: [] },
    { pointerGenerationAfter: output.pointerGenerationBefore }, { fixtures: [first, first] },
    { fixtures: [{ ...first, fixtureOrdinal: 0 }] },
  ]) assert.equal(proof(change), null);
});
