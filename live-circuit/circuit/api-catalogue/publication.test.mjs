import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { A } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { initial, step, view } from './js/app.js';
import { act, targetIn } from './js/scene.js';
import { catalogueOf } from './js/catalogue-of.js';
import { engineeringParts } from './js/engineering-of.js';
import { activeRead, withActive, publicationOf, published, savedChanges, restoreChanges } from './js/publication.js';
import { storedText } from './js/declaration.js';
import { sha256 } from './js/sha256.js';

const file = new URL('../../../docs/maintenance/evidence/2026-12-09/api-catalogue/publication.json.gz', import.meta.url);
const { receipt, entries, documents, operations } = JSON.parse(gunzipSync(readFileSync(file)));
const digest = value => 'sha256:' + sha256(storedText(value));
// Small catalogues for exercising edits, assembled from the five retained declarations.
function subset(n) {
  const manifest = { contractId: 'host-catalog.v1', generation: receipt.generation, previousCatalogDigest: receipt.previousCatalogDigest,
    capabilities: entries.slice(0, n), operations: operations.slice(0, n) };
  return { contractId: 'active-host-catalog.v1', catalogDigest: digest(manifest), manifest, documents: documents.slice(0, n) };
}
function page(n) {
  const active = activeRead(subset(n), null);
  return { ...A, liveCatalogue: true, active, catalogue: withActive(catalogueOf(A.catalogue, []), active),
    circuits: active.circuits, estate: [], engine: W, ...engineeringParts(A) };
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
  const payload = publicationOf(restoreChanges(initial(D, {}), JSON.parse(JSON.stringify(savedChanges(S)))), D);
  assert.equal(payload.previousCatalogDigest, D.active.catalogDigest);
  assert.deepEqual(payload.capabilities, documents.map(({ document }, i) => ({ document, fixtures: entries[i].fixtures })));
  assert.deepEqual(payload.operations, operations);
  assert.deepEqual(step(S, { act: 'publish' }, D).gens, S.gens);
});
test('Activate requires the active parent and stays disabled during a move and after reopening a pending run', () => {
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
  assert.ok(button(eligible, { ...D, pendingRun: receipt.runId }).disabled);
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
  for (const key of ['input', 'telemetry', 'resolves', 'meaning']) assert.deepEqual(p.operations[1][key], operations[1][key]);
  commit('retire', {});
  const after = publicationOf(S, D);
  assert.deepEqual(after.operations, operations.filter((_, i) => i !== 1));
  assert.ok(!after.capabilities.some(x => x.document.capabilityId === id));
});
test('workspace forwards only the declared GET and never accepts a client principal or digest', async () => {
  const url = new URL('https://localhost/workspace/host-catalog/active?principalId=other&digest=other');
  const calls = [];
  const forward = path => calls.push(path);
  await declaredWorkspaceResponse(url, 'GET', forward);
  assert.equal((await declaredWorkspaceResponse(url, 'POST', forward)).status, 501);
  assert.deepEqual(calls, ['/sfx/v1/host-catalog/active']);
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
