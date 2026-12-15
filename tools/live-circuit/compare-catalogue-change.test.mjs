import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { storedText } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { activeRead, publicationRequest } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { sha256 } from '../../live-circuit/circuit/api-catalogue/js/sha256.js';
import { compareCatalogueChange } from './compare-catalogue-change.mjs';

// Construct small before/after pairs from retained declarations. These are unit
// tests of the representation, never presented as a published generation.
const file = new URL('../../docs/maintenance/evidence/2026-12-11/fixture-twins/active-55.json.gz', import.meta.url);
const retained = JSON.parse(gunzipSync(readFileSync(file)));
const ids = ['read-api-content-library', 'read-api-content-revision'];
const digest = value => 'sha256:' + sha256(storedText(value));
function subset(names, previous) {
  const capabilities = retained.manifest.capabilities.filter(c => names.includes(c.capabilityId));
  const operations = retained.manifest.operations.filter(o => names.includes(o.resolves.capabilityId));
  const documents = retained.documents.filter(d => names.includes(d.document.capabilityId));
  const manifest = { ...retained.manifest, capabilities, operations, generation: previous ? 2 : 1,
    previousCatalogDigest: previous?.catalogDigest ?? null };
  return structuredClone({ ...retained, manifest, documents, catalogDigest: digest(manifest) });
}
const change = (basis, action, capabilityId) => ({ operation: 'publish', contractId: 'host-catalog-change.v1',
  previousCatalogDigest: basis.catalogDigest, action, capabilityId });

function fromPage(before, after, cap) {
  const full = { operation: 'publish', previousCatalogDigest: before.catalogDigest,
    capabilities: [...activeRead(after, '').originals.values()], operations: after.manifest.operations };
  return publicationRequest(full, activeRead(before, ''), [{ cap }], { runId: 'read', output: {
    contractId: 'host-catalog-receipt.v1', runId: 'read', operation: 'read', status: 'READ',
    failures: [], previousCatalogDigest: before.catalogDigest, publicationContracts: ['host-catalog-change.v1'] } });
}

test('adding a routed command inherits the original command, its fixtures and its route', () => {
  const parent = subset(ids.slice(0, 1)), child = subset(ids, parent);
  const { document } = child.documents[1], { fixtures } = child.manifest.capabilities[1];
  const add = { ...change(parent, 'add', ids[1]), document, fixtures, routes: [child.manifest.operations[1]] };
  assert.deepEqual(fromPage(parent, child, ids[1]), add);
  const result = compareCatalogueChange(parent, child, add);
  assert.equal(result.candidate, child.catalogDigest);
  assert.equal(result.inheritedCommands, 1);
  assert.equal(result.inheritedRoutes, 1);
  assert.equal(result.reusedDocument, false);
  assert.ok(result.changeBytes < result.fullBytes);
  const check = (values, error) => assert.throws(() => compareCatalogueChange(parent, child, { ...add, ...values }), error);
  check({ routes: [] }, /reproduce/);
  check({ action: 'revise' }, /action/);
  check({ capabilityId: ids[0] }, /action/);
  check({ routes: [child.manifest.operations[0]] }, /identity/);
  check({ routes: [...add.routes, ...add.routes] }, /identity/);
  check({ previousCatalogDigest: child.catalogDigest }, /basis/);
  check({ operations: [] }, /unexpected field/);
});

test('revising one fixture input preserves the expected answer, document and every other entry', () => {
  const parent = subset(ids), child = subset(ids, parent);
  const original = structuredClone(parent);
  const fixture = child.manifest.capabilities[1].fixtures[0];
  const input = { ...fixture.input, revision: 'unit-test' };
  fixture.input = input;
  child.catalogDigest = digest(child.manifest);
  const edit = { ...change(parent, 'revise', ids[1]), edits: [{ ordinal: 1, input }] };
  assert.deepEqual(fromPage(parent, child, ids[1]), edit);
  const result = compareCatalogueChange(parent, child, edit);
  assert.equal(result.reusedDocument, true);
  assert.equal(result.inheritedRoutes, 2);
  assert.deepEqual(parent, original);
  const check = (values, error) => assert.throws(() => compareCatalogueChange(parent, child, { ...edit, ...values }), error);
  check({ edits: [{ ordinal: 0, input }] }, /invalid fixture edit/);
  check({ edits: [...edit.edits, ...edit.edits] }, /invalid fixture edit/);
  check({ fixtures: [] }, /ambiguous/);
  check({ edits: [{ ordinal: 1, input, expected: {} }] }, /reproduce/);
  check({ edits: undefined }, /no change/);
  parent.documents[0].document.namespaceId = 'wrong';
  check({}, /INCOMPLETE/);
});

test('a document revision can leave all fixtures and routes untouched', () => {
  const parent = subset(ids), child = subset(ids, parent);
  const row = child.documents[0];
  row.document.closure[0].responsibility += ' (revision)';
  child.manifest.capabilities[0].documentDigest = row.digest = digest(row.document);
  child.catalogDigest = digest(child.manifest);
  const edit = { ...change(parent, 'revise', ids[0]), document: row.document };
  assert.deepEqual(fromPage(parent, child, ids[0]), edit);
  const result = compareCatalogueChange(parent, child, edit);
  assert.equal(result.candidate, child.catalogDigest);
  assert.equal(result.reusedDocument, false);
  assert.equal(result.inheritedRoutes, 2);
  assert.throws(() => compareCatalogueChange(parent, child, { ...edit, capabilityId: ids[1] }), /identity/);
});
