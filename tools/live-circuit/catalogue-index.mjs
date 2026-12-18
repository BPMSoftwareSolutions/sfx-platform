// Draft for New capability > Declare the steps. No admission or publication here.
// Derive the projection from the verified reader's own operations. The current
// manifest lacks fixture references and document sizes. Never invent those fields.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { activeRead, catalogueIndex } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { stepsOf, revisedOf, checkedDocument, storedText } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { sha256 } from '../../live-circuit/circuit/api-catalogue/js/sha256.js';

const original = 'read-active-host-catalog';
const reviewed = 'sha256:d4f151306ca62e9fb85006b5f2d882471f836212b039f219cce65ed3e95d2297';
export const id = 'read-host-catalog-index', path = '/host-catalog/index', output = 'host-catalog-list.v1';
export const retained = () => JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/evidence/2026-12-11/fixture-twins/active-55.json.gz', import.meta.url))));

export function indexForm(active) {
  assert.equal(active.commands.find(c => c.id === original)?.document.digest, reviewed, 'Review the changed operator read before deriving the index.');
  const ports = structuredClone(stepsOf(active.originals.get(original).document));
  assert.deepEqual(ports.map(p => p.name), ['settings-prepare', 'settings', 'facts', 'authorize', 'pointer', 'plan-manifest', 'manifests', 'plan-documents', 'documents', 'answer']);
  const authorization = ports[3].configuration.expression.fields.authorized;
  const chain = authorization.when.right.value;
  assert.deepEqual(chain, ['serve-http-request', 'serve-api-request', original]);
  chain[2] = id;
  // Keep the chain, operator, pointer and manifest checks. Replace the plan for
  // fetching all documents with a field projection using the same map template.
  const [plan] = ports.splice(7, 2);
  const fields = plan.configuration.expression.fields;
  const each = fields.documentReads.fields.digests.then;
  const answer = ports.at(-1).configuration.expression;
  const result = answer.then.then;
  const project = (collection, selected) => ({
    ...each, from: { ...each.from, path: 'manifests.0.document.' + collection },
    value: { ...result, fields: Object.fromEntries(Object.entries(selected).map(([name, path]) => [name, { ...each.value, path }])) },
  });
  const read = path => ({ ...fields.manifest, path: 'manifests.0.document.' + path });
  // Retain the three manifest guards, dropping only the two document guards.
  const guard = answer.then.when.then.then;
  guard.then = guard.then.then.then;
  const fromManifest = node => {
    if (!node || typeof node !== 'object') return;
    if (node.path?.startsWith('manifest.')) node.path = 'manifests.0.document.' + node.path.slice(9);
    for (const child of Object.values(node)) fromManifest(child);
  };
  fromManifest(answer.then.when);
  result.fields = {
    contractId: { ...result.fields.contractId, value: output },
    catalogDigest: fields.catalogDigest,
    generation: read('generation'), previousCatalogDigest: read('previousCatalogDigest'),
    capabilities: project('capabilities', { namespaceId: 'namespaceId', capabilityId: 'capabilityId', documentDigest: 'documentDigest' }),
    operations: project('operations', { capabilityId: 'resolves.capabilityId', method: 'method', path: 'path', callers: 'callers' }),
  };
  const route = active.manifest.operations.find(o => o.resolves.capabilityId === original);
  assert.deepEqual(route.input, { principalId: '$caller.principalId' });
  assert.deepEqual(route.callers, ['user']);
  return { template: 'ports', id, method: 'GET', path, 'who:user': 'yes', output,
    meaning: 'List the active catalogue capabilities and routes for the catalogue operator.',
    routeInput: JSON.stringify(route.input), ports: JSON.stringify(ports) };
}

export const listPath = path + '?view=list';
export const queryInput = { principalId: '$caller.principalId', view: '$query.view' };

// Derive the second view from the first. Use the same selected interface binding
// as serve-api-request. Its revision pins both arrays. In list mode the store
// receives an empty set of digests even for the catalogue manifest.
export function listingSteps(active) {
  const steps = JSON.parse(indexForm(active).ports);
  const pointer = steps[4], plan = steps[5].configuration.expression.fields;
  const answer = steps.at(-1).configuration.expression;
  const result = answer.then.then;
  const equals = steps[3].configuration.expression.fields.authorized.when;
  const list = { ...equals, left: { ...equals.left, from: 'root', path: 'view' },
    right: { ...equals.right, value: 'list' } };
  const digests = plan.reads.fields.digests;
  plan.reads.fields.digests = { ...digests, when: list, then: digests.else, else: digests };
  steps.splice(6, 0, { name: 'interface', platform: 'sfx-api-catalog-interface-port.v1',
    configuration: { bucket: pointer.configuration.bucket, refreshSeconds: 10, staleSeconds: 60 } });
  const operations = result.fields.operations;
  const read = path => ({ ...operations.from, path: 'catalog.' + path });
  const summary = { ...result, fields: {
    contractId: result.fields.contractId, revision: read('revision'), capabilities: read('capabilities'),
    operations: { ...operations, from: read('operations') }
  } };
  const whenSelected = { ...answer.then, when: read('capabilities'), then: summary };
  answer.then = { ...answer.then, when: list, then: whenSelected, else: answer.then };
  return steps;
}

// Only the fixed operator reads below may receive the staging session.
export async function stagingRead(suffix) {
  assert.ok([path, listPath, '/host-catalog/active'].includes(suffix));
  const store = sessionStore(), { endpoint } = store.selected();
  assert.equal(endpoint, 'https://api-staging.sidefx.io');
  const token = store.read(endpoint)?.token;
  if (!token) throw Error('Sign in to staging first.');
  const start = performance.now();
  const response = await fetch(endpoint + '/sfx/v1' + suffix, {
    redirect: 'error', headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(120000)
  });
  if (!response.ok) throw Error('Catalogue GET ' + response.status);
  const bytes = await response.arrayBuffer();
  const body = JSON.parse(new TextDecoder().decode(bytes));
  const ms = Math.ceil(performance.now() - start);
  if (body.code) throw Error(body.code);
  return { body, bytes: bytes.byteLength, ms };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [action, file] = process.argv.slice(2);
  assert.ok(['prepare', 'verify', 'revise', 'check-list', 'sample'].includes(action));
  if (action === 'sample') {
    const { load } = await import('../slo/capability-catalogue.mjs');
    const { judgeOf } = await import('../../live-circuit/circuit/api-catalogue/js/publishing.js');
    const { id, measure } = load().contract.objectives.find(o => o.id === 'CAT-SLO-DISCOVER');
    let baseline, size, met = 0;
    const times = [];
    for (let i = 0; i < 20; i++) {
      const { body, bytes, ms } = await stagingRead(listPath);
      const list = catalogueIndex(body);
      assert.ok(body.revision && list.commands.length);
      const sorted = { ...body, capabilities: [...body.capabilities].sort() };
      baseline ??= sorted;
      assert.ok(isDeepStrictEqual(sorted, baseline), 'Different catalogue revisions or entries in one sample');
      size = bytes;
      const values = { ms, bytesPerCommand: bytes / list.commands.length };
      if (judgeOf({ id, ...measure }, { values }).state === 'holds') met++;
      times.push(ms);
    }
    const p95 = [...times].sort((a, b) => a - b)[Math.ceil(measure.quantile * times.length) - 1];
    console.log({ revision: baseline.revision, capabilities: baseline.capabilities.length, routes: baseline.operations.length, size, times, met, p95 });
    if (met / times.length < measure.quantile) process.exitCode = 1;
  } else await inspect(action, file);
}

async function inspect(action, file) {
  const { body } = await stagingRead('/host-catalog/active');
  const active = activeRead(body, new Date().toISOString());
  const form = indexForm(active);
  const { draftOf } = await import('../../live-circuit/circuit/api-catalogue/js/lens.js');
  const { A } = await import('../../live-circuit/circuit/api-catalogue/js/data.js');
  const { record } = draftOf({ ...A, active, liveCatalogue: true }, form);
  console.log({ generation: active.manifest.generation, basis: active.catalogDigest, capabilities: active.commands.length, declaration: record.document.digest });
  if (action === 'prepare') {
    assert.ok(!active.originals.has(id) && !active.manifest.operations.some(o => o.path === path));
    writeFileSync(file, form.ports, { flag: 'wx' });
  } else if (action === 'revise' || action === 'check-list') {
    const steps = listingSteps(active), prior = active.originals.get(id);
    const document = revisedOf(prior.document, steps);
    const digest = 'sha256:' + sha256(storedText(document));
    checkedDocument(document, digest, id);
    console.log({ digest, steps: steps.length });
    const route = active.manifest.operations.find(o => o.resolves.capabilityId === id);
    if (action === 'revise') {
      assert.equal(active.commands.find(c => c.id === id)?.document.digest, record.document.digest);
      assert.deepEqual(route.input, JSON.parse(form.routeInput));
      assert.equal(prior.fixtures.length, 0);
      writeFileSync(file, JSON.stringify({ basis: active.catalogDigest, command: id, steps, query: 'view' }), { flag: 'wx' });
    } else {
      assert.equal(active.commands.find(c => c.id === id)?.document.digest, digest);
      assert.deepEqual(route.input, queryInput);
      const { body: list, bytes, ms } = await stagingRead(listPath);
      assert.ok(isDeepStrictEqual({ ...list, capabilities: [...list.capabilities].sort() }, expectedSummary(active)), 'List differs from selected catalogue');
      console.log({ count: list.capabilities.length, routes: list.operations.length, bytes, ms });
      assert.ok(isDeepStrictEqual((await stagingRead(path)).body, expectedList(active)), 'Digest view differs from selected catalogue');
    }
  } else {
    assert.equal(active.commands.find(c => c.id === id)?.document.digest, record.document.digest);
    const { body: list, bytes, ms } = await stagingRead(path);
    assert.deepEqual(list, expectedList(active));
    console.log({ count: list.capabilities.length, routes: list.operations.length, bytes, ms });
  }
}

export function expectedSummary(active) {
  const { generation, catalogDigest, capabilities, operations } = expectedList(active);
  return { contractId: output, revision: generation + '@' + catalogDigest,
    capabilities: capabilities.map(c => c.capabilityId).sort(), operations };
}

export function expectedList({ manifest, catalogDigest }) {
  return { contractId: output, catalogDigest, generation: manifest.generation, previousCatalogDigest: manifest.previousCatalogDigest,
    capabilities: manifest.capabilities.map(({ namespaceId, capabilityId, documentDigest }) => ({ namespaceId, capabilityId, documentDigest })),
    operations: manifest.operations.map(({ resolves, method, path, callers }) => ({ capabilityId: resolves.capabilityId, method, path, callers })) };
}
