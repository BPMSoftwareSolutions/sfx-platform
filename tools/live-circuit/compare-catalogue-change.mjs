// Offline comparison of an incremental publish request with two verified catalogue
// reads. No admission, authority decision or API request is made here.
import { activeRead } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { storedText } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { sha256 } from '../../live-circuit/circuit/api-catalogue/js/sha256.js';

const digest = value => 'sha256:' + sha256(storedText(value));
const bytes = value => Buffer.byteLength(JSON.stringify(value));
const fail = reason => { throw Error('Catalogue comparison: ' + reason); };
const object = value => value && typeof value === 'object' && !Array.isArray(value);
function fields(value, names) {
  if (!object(value) || Object.keys(value).some(key => !names.includes(key))) fail('unexpected field');
}

// Scope is one addition or revision, with optional route additions or revisions.
// Omission never retires an entry. The retained child digest is the independent check.
export function compareCatalogueChange(before, after, change) {
  const parent = activeRead(before, ''), child = activeRead(after, '');
  const { manifest, catalogDigest } = parent;
  fields(change, ['operation', 'contractId', 'previousCatalogDigest', 'action', 'capabilityId', 'document', 'fixtures', 'edits', 'routes']);
  if (change.operation !== 'publish' || change.contractId !== 'host-catalog-change.v1' || change.previousCatalogDigest !== catalogDigest ||
      child.manifest.previousCatalogDigest !== catalogDigest || child.manifest.generation !== manifest.generation + 1)
    fail('wrong basis or generation');

  const { action, capabilityId: id, document, fixtures, edits, routes = [] } = change;
  const capabilities = [...manifest.capabilities], operations = [...manifest.operations];
  const index = capabilities.findIndex(c => c.capabilityId === id);
  if (action === 'add' ? index >= 0 || !document || !fixtures : action !== 'revise' || index < 0)
    fail('wrong action for capability');
  if (document !== undefined && (document?.capabilityId !== id || document.namespaceId !== 'sidefx:capabilities'))
    fail('wrong document identity');
  if (fixtures !== undefined && (!Array.isArray(fixtures) || edits !== undefined)) fail('ambiguous fixtures');
  const prior = capabilities[index];
  const next = document ? { capabilityId: id, namespaceId: document.namespaceId, documentDigest: digest(document),
    fixtures: fixtures ?? prior.fixtures } : { ...prior, fixtures: fixtures ?? prior.fixtures };
  if (edits !== undefined) {
    if (!Array.isArray(edits) || !edits.length) fail('invalid fixture edits');
    const seen = new Set();
    next.fixtures = [...prior.fixtures];
    for (const edit of edits) {
      fields(edit, ['ordinal', 'input', 'expected']);
      const { ordinal, ...values } = edit;
      if (!Number.isSafeInteger(ordinal) || !prior.fixtures[ordinal - 1] || seen.has(ordinal) ||
          !Object.keys(values).length || !Object.values(values).every(object)) fail('invalid fixture edit');
      seen.add(ordinal);
      next.fixtures[ordinal - 1] = { ...prior.fixtures[ordinal - 1], ...values };
    }
  }
  if (index < 0) capabilities.push(next);
  else capabilities[index] = next;

  const changedRoutes = new Set();
  if (!Array.isArray(routes)) fail('invalid routes');
  for (const route of routes) {
    const key = route?.operationId;
    if (!key || changedRoutes.has(key) || route.resolves?.capabilityId !== id) fail('wrong route identity');
    changedRoutes.add(key);
    const position = operations.findIndex(o => o.operationId === key);
    if (position < 0) operations.push(route);
    else if (operations[position].resolves.capabilityId === id) operations[position] = route;
    else fail('route belongs to another capability');
  }
  if (prior && storedText(prior) === storedText(next) && routes.every(route =>
    manifest.operations.some(old => old.operationId === route.operationId && storedText(old) === storedText(route))))
    fail('no change');
  const candidate = { contractId: 'host-catalog.v1', generation: manifest.generation + 1,
    previousCatalogDigest: catalogDigest, capabilities, operations };
  if (digest(candidate) !== child.catalogDigest) fail('change does not reproduce the child');
  const full = { operation: 'publish', previousCatalogDigest: catalogDigest,
    capabilities: [...child.originals.values()], operations };
  return { basis: catalogDigest, candidate: child.catalogDigest, capabilityId: id, action,
    inheritedCommands: capabilities.length - 1, inheritedRoutes: operations.length - routes.length,
    reusedDocument: prior?.documentDigest === next.documentDigest,
    fullBytes: bytes(full), changeBytes: bytes(change) };
}
