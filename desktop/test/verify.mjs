import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { platformRoot } from '../src/paths.mjs';
import { startDesktopHost } from '../src/server.mjs';
import * as contracts from '../../live-circuit/circuit/places/contracts.mjs';
import * as drafts from '../../live-circuit/circuit/places/drafts.mjs';
const { validateContract, providerDraft } = contracts, { circuitDraft, localDiff, exportable } = drafts;
import { serviceMap } from '../../live-circuit/circuit/places/service-map.mjs';
import { permits, savesDownload, capturesScreen } from '../src/permissions.mjs';

const permissionOrigin = 'http://127.0.0.1:8792';
// Each window shows one of the app's pages at its address: that page may put its canvas on the whole screen.
const topPage = permissionOrigin + '/circuit/explorer?capability=x';
assert(permits(permissionOrigin, topPage, 'fullscreen', permissionOrigin + '/circuit/explorer'));
assert(permits(permissionOrigin, permissionOrigin + '/circuit/experience?run=1', 'fullscreen', permissionOrigin));
// Copy link writes the page's link to the clipboard; nothing reads it.
assert(permits(permissionOrigin, topPage, 'clipboard-sanitized-write', permissionOrigin));
for (const permission of ['automatic-fullscreen','media','display-capture','clipboard-read','geolocation','unknown']) assert(!permits(permissionOrigin, topPage, permission, permissionOrigin), permission);
for (const requestingUrl of ['https://evil.invalid',permissionOrigin + '.evil.invalid','http://127.0.0.1:8793','about:blank',undefined]) assert(!permits(permissionOrigin, topPage, 'fullscreen', requestingUrl));
for (const top of ['https://evil.invalid/circuit/explorer', permissionOrigin + '/', permissionOrigin + '/workspace/runs']) assert(!permits(permissionOrigin, top, 'fullscreen', permissionOrigin), top);
// The screen capture the frontend kernel's `capture` host asks for goes to the operating system's own picker, so the person chooses the
// screen or window and the client chooses nothing. Only one of the app's own pages may ask; `display-capture` above stays denied, because
// Electron asks this handler and not the permission handler.
assert(capturesScreen(permissionOrigin, topPage), 'one of the app\'s own pages may ask the person for a capture');
assert(capturesScreen(permissionOrigin, permissionOrigin + '/circuit/agent'), 'Project code may ask');
for (const frame of ['https://evil.invalid/circuit/explorer', permissionOrigin + '/', permissionOrigin + '/workspace/runs', 'about:blank', undefined]) assert(!capturesScreen(permissionOrigin, frame), String(frame));
assert(savesDownload(permissionOrigin, 'blob:' + permissionOrigin + '/2f6c1b7e-0d55-4c1e-9a43-6a1d8c0e9b21'), 'A file the console makes saves');
for (const url of ['https://evil.invalid/x.json','blob:https://evil.invalid/x','blob:' + permissionOrigin + '.evil.invalid/x',permissionOrigin + '/circuit/x.json','data:application/json,{}',undefined]) assert(!savesDownload(permissionOrigin, url), String(url));

const contract = { contract: 'provider-configuration-contract', version: 1, id: 'novel.quantum-service', title: 'An extension', kind: 'a-kind-not-known-to-the-host',
  fields: [{ id: 'temperature', label: 'Temperature', widget: 'number', required: true }] };
assert.equal(validateContract(contract), contract);
assert.equal(providerDraft(contract, { temperature: 1 }).findings.length, 0);
assert(providerDraft(contract, { temperature: '1' }).findings.length);
assert.throws(() => validateContract({ ...contract, fields: [{ id: 'key', label: 'Secret', widget: 'text', secret: true }] }), /UNSUPPORTED/);
assert.throws(() => validateContract({ ...contract, fields: [{ id: '__proto__', label: 'Unsafe', widget: 'text' }] }), /UNSUPPORTED/);
assert.throws(() => validateContract({ ...contract, fields: [{ id: 'shader', label: 'Unknown', widget: 'executable' }] }), /UNSUPPORTED/);
// The desktop ships no invented provider contracts and no synthetic fixtures.
assert(!Object.keys({ ...contracts, ...drafts }).some(name => /example|scaffold|fixture|simulat/i.test(name)));
const draft = circuitDraft({ name: 'Test', input: 'Request', event: 'Requested', outcome: 'Result', operations: [{ id: 'inspect', providerRef: 'declared/provider' }] });
assert.deepEqual(draft.findings, []);
assert.equal(draft.authority, 'local-unadmitted');
assert.equal(draft.commitState, 'NotSubmitted');
assert.match(circuitDraft({ ...draft, operations: [] }).findings.join(), /At least one execution operation/);
const diff = await localDiff({ instruction: 'original' }, { instruction: 'changed' });
assert.match(diff.baseDigest, /^sha256:[a-f0-9]{64}$/);
assert.equal(diff.eligibleWriter, null);
assert.deepEqual(diff.fields, [{ field: 'instruction', before: 'original', after: 'changed' }]);
// Either app saves only the places' own drafts, snapshots and receipts, as JSON of at most 1 MiB.
assert.equal(exportable(circuitDraft(draft)), JSON.stringify(circuitDraft(draft), null, 2) + '\n');
assert.throws(() => exportable({ contract: 'sidefx.unknown.v1' }), /DRAFT_CONTRACT_INVALID/);
assert.throws(() => exportable({ contract: 'sidefx.local-circuit-draft.v1', name: 'x'.repeat(1024 * 1024) }), /DRAFT_TOO_LARGE/);
const catalog = JSON.parse(await readFile(path.join(platformRoot(), 'docs/desktop-ide-api-catalog.json')));
const map = serviceMap(catalog);
assert.equal(map.length, catalog.scope.screenCount);
assert.equal(map.reduce((n, s) => n + s.interactions.length, 0), catalog.screens.reduce((n, s) => n + s.requirements.length, 0));
assert(map.every(s => s.interactions.every(i => i.implementedFacadeEndpoint === null)));
// Simulation is a proposed service: the map never reports it delivered.
const simulation = map.filter(s => s.id.startsWith('simulation.'));
assert(simulation.length && simulation.every(s => s.interactions.every(i => i.status === 'unavailable')));
for(const [key,collection] of [['endpointIds','endpoints'],['nativeOperationIds','nativeOperations'],['semanticOperationIds','semanticWriteOperations'],['clientActionIds','clientActions']]){
  const ids=new Set(catalog[collection].map(x=>x.id));assert.equal(ids.size,catalog[collection].length);
  for(const row of catalog.coverage.rows)for(const id of row[key])assert(ids.has(id),`Unresolved ${key}: ${id}`);
}
assert.equal(catalog.coverage.counts.screens,map.length);
const semantic=JSON.parse(await readFile(path.join(platformRoot(),'docs/semantic-agent-ide-api-inventory.json')));
const endpointIds=new Set(semantic.endpoints.map(e=>e.id));
for(const screen of semantic.screenTaxonomy)for(const action of screen.actions)for(const id of action.endpointIds)assert(endpointIds.has(id),`Unresolved semantic endpoint: ${id}`);
assert.equal(semantic.coverage.screenCount,semantic.screenTaxonomy.length);

const calls = [], diagnostics = []; let transportFailure = false;
const host = await startDesktopHost({ platform: platformRoot(),
  diagnostic: value => diagnostics.push(value),
  getConnection: () => ({ endpoint: 'https://example.invalid', token: 'server-only-secret' }),
  request: async (url, options) => { calls.push({ url, options });
    if (transportFailure === 'session') throw new Error('SESSION_SCOPE_INVALID');
    if (transportFailure) throw new TypeError('private server-only-secret response', { cause: Object.assign(new Error('private cause'), { code: 'ECONNRESET' }) });
    return new Response(url.endsWith('/events') ? 'event: observation\ndata: {"owningRun":"run-a"}\n\n' : '{"error":"CIRCUIT_READ_TIMEOUT"}',
      { status: url.endsWith('/events') ? 200 : 502, headers: { 'content-type': url.endsWith('/events') ? 'text/event-stream' : 'application/json' } }); }
});
const headers = { cookie: `${host.cookie.name}=${host.cookie.value}` };
try {
  assert.equal((await fetch(host.origin)).status, 403, 'Unauthenticated loopback is denied');
  assert.equal((await fetch(host.origin, { headers: { ...headers, origin: 'https://evil.invalid', 'sec-fetch-site': 'cross-site' } })).status, 403);
  const wrongHost = await new Promise((resolve, reject) => { const req = http.get(host.origin, { headers: { ...headers, host: 'evil.invalid' } }, res => { res.resume(); resolve(res.statusCode); }); req.on('error', reject); });
  assert.equal(wrongHost, 403);
  // The app opens on Explorer, the web's own page at its address.
  const ui = await fetch(host.origin, { headers, redirect: 'manual' }); assert.equal(ui.status, 302); assert.equal(ui.headers.get('location'), '/circuit/explorer');
  const explorer = await fetch(host.origin + '/circuit/explorer', { headers }); assert.equal(explorer.status, 200); assert.match(explorer.headers.get('content-security-policy'), /script-src 'self'/);
  const page = await explorer.text(); assert(!page.includes('server-only-secret'));
  assert.equal(page, await readFile(path.join(platformRoot(), 'live-circuit/circuit/explorer.html'), 'utf8'), "Explorer is the web's own page");
  // The desktop serves no file of its own: Services reads the catalogue where the web serves it.
  assert.equal((await fetch(host.origin + '/desktop/%2e%2e%2fpackage.json', { headers })).status, 501);
  assert.deepEqual(await (await fetch(host.origin + '/circuit/places/catalog.json', { headers })).json(), catalog);
  const read = await fetch(host.origin + '/workspace/scenario', { headers });
  assert.equal(read.status, 502); assert.deepEqual(await read.json(), { error: 'CIRCUIT_READ_TIMEOUT' });
  const stream = await fetch(host.origin + '/events', { headers }); assert.match(await stream.text(), /owningRun/);
  assert.equal((await fetch(host.origin + '/workspace/runs', { method: 'POST', headers, body: '{}' })).status, 403);
  assert.equal((await fetch(host.origin + '/workspace/runs', { method: 'POST', headers: { ...headers, origin: host.origin, 'content-type': 'application/json', 'idempotency-key': 'test-key' }, body: '{}' })).status, 502);
  assert.equal(calls.filter(c => c.options.method === 'POST').length, 1, 'No automatic admission retry');
  assert.equal(calls.at(-1).options.headers['idempotency-key'], 'test-key');
  assert.equal((await fetch(host.origin + '/api/ide/v1/changes', { method: 'POST', headers })).status, 501);
  assert.equal((await fetch(host.origin + '/workspace/session', { method: 'POST', headers })).status, 501);
  assert.equal(calls.length, 3, 'Unsupported mutations never reach upstream');
  assert.equal((await fetch(host.origin+'/api/desktop/projects/read',{method:'POST',headers,body:'{}'})).status,403);
  const invalid=await fetch(host.origin+'/api/desktop/projects/review',{method:'POST',headers:{...headers,origin:host.origin,'content-type':'application/json'},body:'{}'});
  assert.equal(invalid.status,409);assert.equal((await invalid.json()).error,'PROJECT_BASIS_EXPIRED');
  assert.equal(calls.length,3,'Untrusted and expired project requests must not reach upstream');
  transportFailure = true;
  const failed = await fetch(host.origin + '/workspace/runs', { method: 'POST', headers: { ...headers, origin: host.origin, 'content-type': 'application/json', 'idempotency-key': 'private-test-key' }, body: '{"private":"objective"}' });
  assert.equal(failed.status, 502); assert.equal(calls.length, 4, 'A thrown transport error is never retried');
  assert.equal(diagnostics.at(-1).causeCode, 'ECONNRESET'); assert.equal(diagnostics.at(-1).phase, 'upstream-request');
  const failedRead = await fetch(host.origin + '/workspace/circuits', { headers });
  const problem = await failedRead.json();
  assert.equal(failedRead.status, 502); assert.equal(problem.causeCode, 'ECONNRESET');
  assert.equal(problem.requestId, diagnostics.at(-1).requestId);
  transportFailure = 'session';
  const interrupted = await fetch(host.origin + '/workspace/circuits', { headers });
  assert.equal(interrupted.status, 401); assert.equal((await interrupted.json()).error, 'DESKTOP_SIGN_IN_REQUIRED');
  assert(!/server-only-secret|private|"authorization":|"cookie":/i.test(JSON.stringify(diagnostics)), 'Diagnostics exclude private input, headers and exception messages');
} finally { await host.close(); }
console.log(JSON.stringify({ result: 'PASS', screens: map.length, interactions: map.reduce((n,s) => n+s.interactions.length,0),
  checks: ['loopback authentication', 'cross-origin and path isolation', 'upstream error/SSE fidelity', 'admission idempotency/no retry', 'write refusal', 'open provider kinds', 'typed draft validation', 'no invented contracts or fixtures', 'complete screen map'] }, null, 2));
