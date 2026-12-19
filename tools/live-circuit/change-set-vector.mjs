// What the API catalogue's page sends for a change set over a retained generation, and the candidate it reviewed, for the publisher's own
// tests (sfx-api tools/tests/test_page_change_set.py) to answer. The page's code writes the request and the candidate; the publisher's
// declaration must make the same candidate from that request, by its digest. Offline: no API request, admission or sign-in.
//
//   node --import ./tools/frontend-kernel/register.mjs tools/live-circuit/change-set-vector.mjs <out.json.gz> [additions]
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { storedText } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { activeRead, publicationRequest } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { sha256 } from '../../live-circuit/circuit/api-catalogue/js/sha256.js';

const [out, additions = '3'] = process.argv.slice(2);
const digest = (/** @type {any} */ v) => 'sha256:' + sha256(storedText(v));
const raw = JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/evidence/2026-12-11/fixture-twins/active-55.json.gz', import.meta.url))).toString('utf8'));
// The generation as it would stand without the capabilities the set adds back: each with its own document, fixtures and route.
const routed = raw.manifest.capabilities.filter((/** @type {any} */ c) => raw.manifest.operations.filter((/** @type {any} */ o) => o.resolves.capabilityId === c.capabilityId).length <= 1);
const added = routed.slice(-Number(additions)).map((/** @type {any} */ c) => c.capabilityId), without = (/** @type {string} */ id) => !added.includes(id);
const manifest = { ...raw.manifest, capabilities: raw.manifest.capabilities.filter((/** @type {any} */ c) => without(c.capabilityId)), operations: raw.manifest.operations.filter((/** @type {any} */ o) => without(o.resolves.capabilityId)) };
const parent = { ...raw, manifest, catalogDigest: digest(manifest), documents: raw.documents.filter((/** @type {any} */ d) => without(d.document.capabilityId)) };
const active = activeRead(parent, ''), whole = activeRead(raw, '');

const kept = manifest.capabilities.filter((/** @type {any} */ c) => c.fixtures.length > 1);
const [fixed, revised] = kept.map((/** @type {any} */ c) => c.capabilityId);
const moved = manifest.operations.find((/** @type {any} */ o) => ![fixed, revised].includes(o.resolves.capabilityId)).resolves.capabilityId;
const gone = manifest.capabilities.findLast((/** @type {any} */ c) => ![fixed, revised, moved].includes(c.capabilityId)).capabilityId;
const capabilities = [...active.originals].filter(([id]) => id !== gone).map(([id, c]) => {
  if (id === fixed) return { ...c, fixtures: [c.fixtures[0], { ...c.fixtures[1], input: { ...c.fixtures[1].input, changed: true } }, ...c.fixtures.slice(2)] };
  if (id !== revised) return c;
  const document = structuredClone(c.document);
  document.closure[0].responsibility += ' Revised.';
  return { ...c, document, fixtures: c.fixtures.slice(1) };
});
const operations = manifest.operations.filter((/** @type {any} */ o) => o.resolves.capabilityId !== gone)
  .map((/** @type {any} */ o) => (o.resolves.capabilityId === moved ? { ...o, telemetry: o.telemetry + '.moved' } : o));
for (const id of added) capabilities.push(whole.originals.get(id));
for (const id of added) operations.push(...raw.manifest.operations.filter((/** @type {any} */ o) => o.resolves.capabilityId === id));
const full = { operation: 'publish', previousCatalogDigest: parent.catalogDigest, capabilities, operations };
const pointer = 1765432109876543, receipt = { contractId: 'host-catalog-receipt.v1', runId: 'read', operation: 'read', status: 'READ', failures: [], previousCatalogDigest: parent.catalogDigest,
  pointerGenerationAfter: pointer, operatorPrincipalId: 'operator', publicationContracts: ['host-catalog-change.v1', 'host-catalog-change.v2'] };
const request = publicationRequest(full, active, [...added, gone, moved, revised, fixed].map((cap) => ({ cap })), { runId: 'read', output: receipt });
if (request.contract !== 'host-catalog-change.v2') throw Error('The page would send the whole catalogue.');
const child = { contractId: 'host-catalog.v1', generation: manifest.generation + 1, previousCatalogDigest: parent.catalogDigest,
  capabilities: capabilities.map((c) => ({ capabilityId: c.document.capabilityId, namespaceId: c.document.namespaceId, documentDigest: digest(c.document), fixtures: c.fixtures })), operations };
const vector = { about: 'sfx-platform tools/live-circuit/change-set-vector.mjs, over the retained generation 55', pointer, parent: { digest: parent.catalogDigest, manifest }, request, candidate: digest(child) };
writeFileSync(out, gzipSync(JSON.stringify(vector), { level: 9 }));
console.log(JSON.stringify({ parent: manifest.capabilities.length, changes: request.changes.map((/** @type {any} */ c) => `${c.action} ${c.capability}`), sends: JSON.stringify(request).length, whole: JSON.stringify(full).length, candidate: vector.candidate }));
