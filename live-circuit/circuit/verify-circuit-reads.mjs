// The browser's circuit reads (circuit-reads.js) answer the platform pages'
// read routes as the circuit host did, from the declared API at /sfx/v1. A
// stubbed same-origin fetch stands in for the frontdoor; no host, kernel or
// browser takes part.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

globalThis.location = new URL('http://workspace.test/circuit/explorer');
const requests = [];
const answers = new Map();
globalThis.fetch = async (resource, init = {}) => {
  const url = new URL(String(resource), location.href);
  requests.push(url.pathname + url.search);
  const answer = answers.get(url.pathname) ?? { status: 404, body: { error: { code: 'OPERATION_NOT_DECLARED' } } };
  const { status, body } = typeof answer === 'function' ? answer(url, init) : answer;
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
};
const { circuitFetch } = await import('./circuit-reads.js');
const read = async path => { const response = await circuitFetch(path); return { status: response.status, body: await response.json() }; };
const sha = text => createHash('sha256').update(text).digest('hex');

const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text>Circuit · ü</text></svg>';
const scene = { contractId: 'live-scenario-circuit.v1', capabilityId: 'cap', namespaceId: 'sidefx:capabilities', scenarioId: 'cap', snapshotDigest: 'a'.repeat(64),
  observationMap: { snapshotDigest: 'a'.repeat(64) }, slides: [{ id: 'one', svg }], detail: { id: 'provider:p', kind: 'provider', status: 'DECLARED', body: { providerId: 'p' } },
  navigation: { items: [{ id: 'provider:p', definitionDigest: 'd'.repeat(64) }] } };
answers.set('/sfx/v1/circuits/cap/scenario', { status: 200, body: scene });
const shaped = await read('/api/circuit/v1/scenario?capabilityId=cap&namespaceId=sidefx%3Acapabilities&refresh=1');
assert.equal(shaped.status, 200);
assert.equal(requests.at(-1), '/sfx/v1/circuits/cap/scenario?namespaceId=sidefx%3Acapabilities&refresh=1', 'The read goes to the declared operation with its refresh');
assert.deepEqual([shaped.body.source, shaped.body.slides[0].svgDigest, shaped.body.slides[0].imageUrl],
  ['database', sha(svg), 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')], 'Scene digests and image URLs are the circuit host\'s');
assert.deepEqual((await read('/api/circuit/v1/scenario?capabilityId=cap&scenarioId=other')).body, { error: 'CIRCUIT_SELECTION_MISMATCH' }, 'A scene for another selection is refused');
assert.equal((await read('/api/circuit/v1/scenario')).status, 400);
assert.equal((await read('/api/circuit/v1/scenario?capabilityId=cap&expectedSnapshotDigest=nope')).body.error, 'INVALID_CIRCUIT_SNAPSHOT');

answers.set('/sfx/v1/circuits', { status: 200, body: [{ capabilityId: 'cap' }] });
const catalog = (await read('/api/circuit/v1/capabilities')).body;
assert.deepEqual([catalog.contractId, catalog.count, catalog.capabilities], ['circuit-catalog.v1', 1, [{ capabilityId: 'cap' }]]);

answers.set('/sfx/v1/circuits/cap/details', url => ({ status: 200, body: url.searchParams.get('namespaceId') === 'gone'
  ? { capabilityId: 'cap', status: 'NOT_FOUND' } : { capabilityId: 'cap', status: 'READ', sets: { capability_navigation: [] } } }));
assert.equal((await read('/api/circuit/v1/capability-details?capabilityId=cap')).body.source, 'database');
assert.deepEqual(await read('/api/circuit/v1/capability-details?capabilityId=cap&namespaceId=gone'), { status: 404, body: { error: 'CAPABILITY_NOT_FOUND' } }, 'A reading status is refused with its code and status');

answers.set('/api/circuit/v1/ui-registry', { status: 200, body: { contractId: 'ui-registry.v1', components: [{ kind: 'table', version: '1' }],
  actions: [{ kind: 'navigate' }], sources: [{ sourceId: 'catalog' }] } });
answers.set('/sfx/v1/pages', url => ({ status: 200, body: { path: url.searchParams.get('path'), status: 'READ', pageDigest: 'sha256:' + 'b'.repeat(64),
  sections: [{ component: { kind: url.searchParams.get('path') === '/bad' ? 'unknown' : 'table', version: '1' }, bindings: { rows: { source: 'catalog' } } }] } }));
assert.equal((await read('/api/circuit/v1/page?path=/good')).body.source, 'database');
assert.deepEqual(await read('/api/circuit/v1/page?path=/bad'), { status: 422, body: { error: 'UI_DECLARATION_INVALID' } }, 'The page gate refuses an undeclared component');
assert.deepEqual(await read(`/api/circuit/v1/page?path=/good&expectedPageDigest=${'c'.repeat(64)}`), { status: 409, body: { error: 'PAGE_SNAPSHOT_CHANGED' } });

answers.set('/sfx/v1/crosswalks/x', { status: 200, body: { contractId: 'standards-crosswalk.v1', crosswalkId: 'x', status: 'READ' } });
assert.equal((await read('/api/circuit/v1/crosswalk?crosswalkId=x')).body.source, 'database');

const identity = digest => ({ status: 200, body: { contractId: 'provider-inspection.v1', status: 'READ', providerId: 'p', reader: 'analysis.read_provider_details',
  identityResultSet: 'provider_identity', resultSets: [{ name: 'provider_identity', columns: ['provider_id', 'definition_digest'], rows: [{ provider_id: 'p', definition_digest: digest }] }] } });
answers.set('/sfx/v1/providers/p/inspection', identity('d'.repeat(64)));
const inspection = await read(`/api/circuit/v1/provider-inspection?capabilityId=cap&detailId=provider%3Ap&expectedSnapshotDigest=${'a'.repeat(64)}`);
assert.deepEqual([inspection.status, inspection.body.providerId, inspection.body.reader, inspection.body.resultSets.length], [200, 'p', 'analysis.read_provider_details', 1]);
assert(requests.some(request => request.startsWith('/sfx/v1/circuits/cap/scenario?') && request.includes('refresh=1')), 'Inspection reads the scene fresh');
answers.set('/sfx/v1/providers/p/inspection', identity('e'.repeat(64)));
assert.deepEqual((await read(`/api/circuit/v1/provider-inspection?capabilityId=cap&detailId=provider%3Ap&expectedSnapshotDigest=${'a'.repeat(64)}`)).body,
  { error: 'PROVIDER_DEFINITION_CHANGED' }, 'An identity that differs from the scene is refused');

answers.set('/sfx/v1/circuits/down/scenario', { status: 502, body: { error: { code: 'RUN_TIMEOUT', message: 'Run exceeded 30000 ms.' } } });
assert.deepEqual(await read('/api/circuit/v1/scenario?capabilityId=down'), { status: 502, body: { error: 'RUN_TIMEOUT' } }, 'A delivery failure keeps its code and status');
answers.set('/sfx/v1/circuits/failing/scenario', { status: 502, body: { error: { code: 'CELL_EXECUTION_FAILED', message: 'The reader failed.' } } });
assert.deepEqual(await read('/api/circuit/v1/scenario?capabilityId=failing'), { status: 422, body: { error: 'CELL_EXECUTION_FAILED' } },
  'A reading that fails in the estate is 422 with the kernel\'s code, as on the circuit host');
// A reader refusal is the reader's contract-less { code, message }, which the frontdoor answers with 422.
const refusing = message => ({ status: 422, body: { code: 'CELL_EXECUTION_FAILED', message } });
answers.set('/sfx/v1/circuits/stale/scenario', refusing('LIVE_CIRCUIT_SNAPSHOT_CHANGED'));
assert.deepEqual(await read(`/api/circuit/v1/scenario?capabilityId=stale&expectedSnapshotDigest=${'0'.repeat(64)}`), { status: 409, body: { error: 'LIVE_CIRCUIT_SNAPSHOT_CHANGED' } },
  'A stale snapshot keeps the reader\'s refusal and 409');
answers.set('/sfx/v1/circuits/absent/scenario', refusing('LIVE_CIRCUIT_DETAIL_NOT_FOUND'));
assert.deepEqual(await read('/api/circuit/v1/scenario?capabilityId=absent&detailId=missing'), { status: 404, body: { error: 'LIVE_CIRCUIT_DETAIL_NOT_FOUND' } }, 'and an unknown detail its 404');
answers.set('/sfx/v1/circuits/refused/scenario', refusing('The reader refused in words.'));
assert.deepEqual(await read('/api/circuit/v1/scenario?capabilityId=refused'), { status: 422, body: { error: 'CELL_EXECUTION_FAILED' } }, 'A refusal in words is named by its code');
answers.set('/sfx/v1/circuits/other/scenario', { status: 422, body: { contractId: 'something-else.v1' } });
assert.equal((await read('/api/circuit/v1/scenario?capabilityId=other')).body.error, 'CIRCUIT_READER_CONTRACT_MISMATCH');

answers.set('/api/circuit/v1/session', { status: 200, body: { authenticated: true } });
assert.deepEqual(await read('/api/circuit/v1/session'), { status: 200, body: { authenticated: true } }, 'Every other route passes to fetch unchanged');
assert.equal(requests.at(-1), '/api/circuit/v1/session');

console.log(JSON.stringify({ checked: 'circuit reads in the browser', declaredOperations: true, sceneShaping: true, selectionChecks: true,
  statusRefusals: true, pageGate: true, inspectionIdentity: true, passThrough: true }));
