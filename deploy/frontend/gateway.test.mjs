import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { apiOrigin, gateway } from './gateway.mjs';
import { stagedApi } from '../../clients/api/sfx-api.mjs';
import { fileURLToPath } from 'node:url';
import { safeReturn, openAddresses } from '../../live-circuit/circuit/access-policy.mjs';
import navigation from '../../live-circuit/circuit/shell/data/navigation.json' with { type: 'json' };

// Maintenance's three ways in and the API catalogue, by the address the browser serves each at.
const maintenance = navigation.places.find(p => p.id === 'maintenance').views.items.map(v => v.address);
const catalogue = navigation.places.find(p => p.id === 'api-catalogue').address;

test('signing in returns a person to the Maintenance view or the API catalogue they asked for, with where they stood', async t => {
  const server = gateway({ origin: 'https://staging.example', assets: 'public', request: () => { throw new Error('no API call'); } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const local = 'http://127.0.0.1:' + server.address().port;
  for (const address of [...maintenance, catalogue]) {
    const asked = address + '?open=read-mcp-catalog&sel=operation%3Aread&check=template-text&view=all';
    const response = await fetch(local + asked, { redirect: 'manual' });
    assert.equal(response.status, 303, address);
    assert.equal(response.headers.get('location'), '/circuit/login?return=' + encodeURIComponent(asked), address);
  }
  // Only a page's own address returns there: no deeper path (the retired ontology screens among them), and never
  // credentials in the address.
  assert.equal(safeReturn('/circuit/ontology/findings'), '/circuit/explorer');
  assert.equal(safeReturn('/circuit/api-catalogue/extra'), '/circuit/explorer');
  assert.equal(safeReturn('/circuit/Ontology'), '/circuit/explorer');
  assert.equal(safeReturn('/circuit/ontology?token=x&check=a'), '/circuit/ontology?check=a');
});

// The places that need no session open signed out, as in the desktop, and read nothing upstream to do so; every other
// place sends the person to sign in first.
test('Providers, Build and Workspace open signed out; Projects and Services ask for a sign-in', async t => {
  const assets = fileURLToPath(new URL('../../live-circuit/circuit/', import.meta.url));
  const server = gateway({ origin: 'https://staging.example', assets, request: () => { throw new Error('no API call'); } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const local = 'http://127.0.0.1:' + server.address().port;
  const open = [...openAddresses(navigation)].sort();
  assert.deepEqual(open, ['/circuit/build', '/circuit/providers', '/circuit/workspace']);
  for (const address of open) {
    const response = await fetch(local + address, { redirect: 'manual' });
    assert.equal(response.status, 200, address);
    assert.match(await response.text(), /<script type="module" src="\/circuit\/places\/places\.mjs"><\/script>/, address);
  }
  for (const address of ['/circuit/services', '/circuit/projects/portfolio', '/circuit/explorer']) {
    const response = await fetch(local + address, { redirect: 'manual' });
    assert.equal(response.status, 303, address);
    assert.equal(response.headers.get('location'), '/circuit/login?return=' + encodeURIComponent(address), address);
  }
});

test("the status bar's Platform status and release read the web app's own health, without a session or an API call", async t => {
  const was = process.env.SFX_FRONTEND_REVISION;
  process.env.SFX_FRONTEND_REVISION = '0123456789abcdef0123456789abcdef01234567';
  const server = gateway({ origin: 'https://staging.example', assets: 'public', request: () => { throw new Error('no API call'); } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); if (was === undefined) delete process.env.SFX_FRONTEND_REVISION; else process.env.SFX_FRONTEND_REVISION = was; });
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/healthz');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', client: 'web', release: '0123456789abcdef0123456789abcdef01234567', workspace: apiOrigin });
});

test('the gateway and new CLI and desktop workspaces use the GCP staging origin', () => {
  assert.equal(apiOrigin, 'https://api-staging.sidefx.io');
  assert.equal(stagedApi, apiOrigin);
});

test('browser cookie boundary and live relay through the published routes', { timeout: 10000 }, async t => {
  const token = randomBytes(32).toString('base64');
  const identity = { sessionId: randomUUID(), principalId: randomUUID(), expiresAt: new Date(Date.now() + 60000).toISOString() };
  const runId = randomUUID();
  const key = randomUUID();
  let active = true, refuseLogout = true, admissions = 0, release;
  const declaredReads = [];
  const untilObserved = new Promise(resolve => { release = resolve; });
  const upstream = createServer(async (req, res) => {
    const send = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.url === '/sfx/v1/session' && req.method === 'POST') {
      assert.equal(req.headers.cookie, undefined);
      res.setHeader('set-cookie', 'other=ignored');
      return send(200, { ...identity, token, tokenType: 'Bearer' });
    }
    assert.equal(req.headers.authorization, undefined);
    assert.equal(req.headers.cookie, '__Host-sfx-session=' + token);
    if (!active) return send(401, { error: { code: 'CALLER_REQUIRED' } });
    if (req.url === '/sfx/v1/session') return send(200, { ...identity, expiresAt: undefined, sessionExpiresAt: identity.expiresAt });
    if (req.url === '/sfx/v1/session/logout' && refuseLogout) return send(502, { error: { code: 'FIXTURE_UPSTREAM_REFUSAL' } });
    if (req.url === '/sfx/v1/session/logout') { active = false; return send(200, { disposition: 'REVOKED' }); }
    if (req.url === '/sfx/v1/fixture-drafts?path=explorer-v1' && req.method === 'GET')
      return send(200, { contractId: 'fixture-draft.v1', path: 'explorer-v1', kept: null });
    if (req.url === '/sfx/v1/fixture-drafts' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      return send(200, JSON.parse(raw));
    }
    if (req.url === '/sfx/v1/runs') {
      admissions++;
      assert.equal(req.headers['idempotency-key'], key);
      let raw = '';
      for await (const chunk of req) raw += chunk;
      assert.equal(JSON.parse(raw).subject, 'say-hello-world');
      return send(202, { runId });
    }
    if (req.url === '/sfx/v1/runs/' + runId + '/events/stream?after=1') {
      assert.equal(req.headers['last-event-id'], '1');
      res.writeHead(200, { 'content-type': 'text/event-stream', 'x-accel-buffering': 'no' });
      res.write('id: 2\nevent: run.started\ndata: {"cursor":2}\n\n');
      await untilObserved;
      return res.end('event: end\ndata: {"cursor":3}\n\n');
    }
    if (req.url === '/sfx/v1/runs/' + runId) return send(200, { status: 'READ', runId, run: { runId, state: 'completed' } });
    if (req.url.startsWith('/sfx/v1/retained-runs?') || req.url === '/sfx/v1/retained-runs') {
      const q = new URL(req.url, 'http://upstream').searchParams;
      assert.deepEqual([...q.keys()].filter(k => !['capabilityId', 'before', 'limit'].includes(k)), []);
      return send(200, { contractId: 'retained-run-list.v1', status: 'READ', runs: [], before: null, query: Object.fromEntries(q) });
    }
    // The ontology maintenance screens' backends, published host capabilities: the estate's answers passed through.
    if (req.url === '/sfx/v1/ontology/declarations') return send(200, [{ capabilityId: 'say-hello-world', namespaceId: 'sidefx' }]);
    if (req.url === '/sfx/v1/ontology/declarations/say-hello-world')
      return send(200, { contractId: 'capability-details.v1', status: 'READ', capabilityId: 'say-hello-world', sets: { capability_navigation: [] } });
    if (req.url === '/sfx/v1/ontology/declarations/refused-port.v1')
      return send(422, { error: { code: 'CELL_EXECUTION_FAILED', message: 'refused by the estate reader' } });
    if (req.url === '/sfx/v1/ontology/topology') return send(200, { contractId: 'estate-topology-result.v1', capabilities: [], relationships: [] });
    // The caller's kept reviews and change sets, as their backends answer them; a run that kept no change set is not found.
    if (req.url === '/sfx/v1/ontology/reviews') return send(200, { contractId: 'ontology-review-history.v1', status: 'READ', reviews: [] });
    if (req.url === '/sfx/v1/ontology/change-sets') return send(200, { contractId: 'ontology-change-set-list.v1', status: 'READ', changeSets: [] });
    if (req.url === '/sfx/v1/ontology/change-sets/kept-run-1')
      return send(200, { contractId: 'ontology-change-set.v1', status: 'READ', code: null, runId: 'kept-run-1', changeSet: { id: 'cs-0001' } });
    if (req.url.startsWith('/sfx/v1/ontology/change-sets/'))
      return send(404, { contractId: 'ontology-change-set.v1', status: 'NOT_FOUND', code: 'ONTOLOGY_CHANGE_SET_NOT_FOUND', runId: req.url.split('/').pop(), changeSet: null });
    // The host's hosted-execution profile, as the host publishes it: the API catalogue reads the host from it.
    if (req.url === '/sfx/v1/hosted-execution/profile')
      return send(200, { contractId: 'hosted-execution-profile-reading.v1', profileId: 'sfx-api-hosted', profileVersion: 6, profileText: '{"host":{"deployment":"d"}}' });
    // A capability as the estate declares it, as the API catalogue's reads answer it by their routes.
    const declared = /^\/sfx\/v1\/circuits\/([^/?]+)\/(feature|operations|fixtures)$/.exec(req.url);
    if (declared) { declaredReads.push(req.url); return send(200, { contractId: `capability-${declared[2]}.v1`, capabilityId: declared[1] }); }
    if (req.url.startsWith('/sfx/v1/circuits/')) declaredReads.push(req.url);
    return send(404, {});
  });
  const listen = async server => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { server.closeAllConnections(); server.close(); });
    return 'http://127.0.0.1:' + server.address().port;
  };
  const target = await listen(upstream);
  const origin = 'https://staging.example';
  const assets = fileURLToPath(new URL('../../live-circuit/circuit/', import.meta.url));
  const local = await listen(gateway({ origin, assets, request: (url, init) => {
    assert.equal(new URL(url).origin, apiOrigin);
    return fetch(target + new URL(url).pathname + new URL(url).search, init);
  } }));
  t.after(release);
  const base = local + '/workspace';
  const post = (path, headers, value = {}) => fetch(base + path, { method: 'POST', headers, body: JSON.stringify(value) });
  const write = { origin, 'content-type': 'application/json' };
  assert.equal((await fetch(local + '/circuit/explorer', { redirect: 'manual' })).status, 303);
  assert.equal((await post('/session', { ...write, origin: 'https://other.example' })).status, 403);
  const login = await post('/session', write, { identifier: 'test', password: 'test' });
  const set = login.headers.getSetCookie();
  assert.equal(set.length, 1);
  assert.match(set[0], /; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=\d+$/);
  assert.doesNotMatch(set[0], /Domain=/i);
  const body = await login.json();
  assert.equal(body.sessionId, identity.sessionId);
  assert(!JSON.stringify(body).includes(token));
  const cookie = set[0].split(';')[0] + '; other=do-not-forward';
  assert.equal((await (await fetch(base + '/session', { headers: { cookie } })).json()).authenticated, true);
  const frame = local + '/circuit/kernel/project.html';
  assert.equal((await fetch(frame + '?build', { redirect: 'manual' })).status, 303);
  assert.doesNotMatch(await (await fetch(frame, { headers: { cookie } })).text(), /connect-src/);
  const page = await (await fetch(frame + '?build', { headers: { cookie } })).text();
  assert.match(page, /default-src 'none'/);
  assert.equal(page.match(/connect-src ([^;]+)/)?.[1], origin + '/circuit/kernel/data/kernel.json');
  assert.equal((await post('/session/logout', { cookie })).status, 403);
  assert.equal((await post('/runs', { ...write, cookie, 'content-type': 'text/plain' })).status, 403);
  const drafts = { path: 'explorer-v1', content: randomBytes(16).toString('base64') };
  assert.equal((await post('/fixture-drafts', write, drafts)).status, 401);
  assert.equal((await post('/fixture-drafts', { ...write, cookie, origin: 'https://other.example' }, drafts)).status, 403);
  assert.equal((await post('/fixture-drafts?principalId=other', { ...write, cookie }, drafts)).status, 400);
  assert.equal((await fetch(base + '/fixture-drafts?path=other', { headers: { cookie } })).status, 400);
  assert.equal((await (await fetch(base + '/fixture-drafts', { headers: { cookie } })).json()).contractId, 'fixture-draft.v1');
  assert.deepEqual(await (await post('/fixture-drafts', { ...write, cookie }, drafts)).json(), drafts);
  // The retired Estate workspace's reads no longer leave the gateway, and its page is not served.
  assert.equal((await fetch(base + '/estate-execution/stream?since=7', { headers: { cookie } })).status, 501);
  assert.equal((await fetch(local + '/circuit/estate', { headers: { cookie } })).status, 404);
  // Explorer lists the caller's retained runs; only the declared query members are forwarded.
  const listed = await fetch(base + '/retained-runs?limit=50&before=2026-12-03T15%3A06%3A21.4655316Z&ignored=1', { headers: { cookie } });
  assert.equal(listed.status, 200);
  assert.deepEqual((await listed.json()).query, { before: '2026-12-03T15:06:21.4655316Z', limit: '50' });
  assert.equal((await (await fetch(base + '/retained-runs', { headers: { cookie } })).json()).contractId, 'retained-run-list.v1');
  for (const bad of ['limit=0', 'limit=abc', 'before=yesterday', 'capabilityId=a%0Ab'])
    assert.equal((await fetch(base + '/retained-runs?' + bad, { headers: { cookie } })).status, 400, bad);
  // The ontology maintenance screens read the estate through their published backends only: the declarations as the
  // client's catalogue, one declaration in full with its reader's refusal named, and the topology as it answers.
  const declarations = await fetch(base + '/ontology/declarations?ignored=1', { headers: { cookie } });
  assert.equal(declarations.status, 200);
  const catalogue = await declarations.json();
  assert.equal(catalogue.contractId, 'circuit-catalog.v1');
  assert.deepEqual(catalogue.capabilities.map(c => c.capabilityId), ['say-hello-world']);
  const declaration = await fetch(base + '/ontology/declarations/say-hello-world', { headers: { cookie } });
  assert.equal(declaration.status, 200);
  assert.equal((await declaration.json()).capabilityId, 'say-hello-world');
  const refusal = await fetch(base + '/ontology/declarations/refused-port.v1', { headers: { cookie } });
  assert.equal(refusal.status, 422);
  assert.deepEqual(await refusal.json(), { error: 'CELL_EXECUTION_FAILED' });
  const topology = await fetch(base + '/ontology/topology?ignored=1', { headers: { cookie } });
  assert.equal(topology.status, 200);
  assert.equal((await topology.json()).contractId, 'estate-topology-result.v1');
  // The person's kept reviews and change sets, each as its backend answers it, a change set opened by the run that kept it.
  const history = await fetch(base + '/ontology/reviews?ignored=1', { headers: { cookie } });
  assert.equal(history.status, 200);
  assert.equal((await history.json()).contractId, 'ontology-review-history.v1');
  const keptList = await fetch(base + '/ontology/change-sets?ignored=1', { headers: { cookie } });
  assert.equal(keptList.status, 200);
  assert.equal((await keptList.json()).contractId, 'ontology-change-set-list.v1');
  const opened = await fetch(base + '/ontology/change-sets/kept-run-1', { headers: { cookie } });
  assert.equal(opened.status, 200);
  assert.equal((await opened.json()).changeSet.id, 'cs-0001');
  const unkept = await fetch(base + '/ontology/change-sets/no-such-run', { headers: { cookie } });
  assert.equal(unkept.status, 404);
  assert.equal((await unkept.json()).code, 'ONTOLOGY_CHANGE_SET_NOT_FOUND');
  // Only a run's ID leaves in its place.
  for (const bad of ['a%2Fb', 'x/y', 'a.b']) assert.equal((await fetch(base + '/ontology/change-sets/' + bad, { headers: { cookie } })).status, 501, bad);
  // The host's hosted-execution profile passes through as the host answers it; nothing of the client's query leaves.
  const profile = await fetch(base + '/hosted-execution/profile?ignored=1', { headers: { cookie } });
  assert.equal(profile.status, 200);
  assert.equal(profile.headers.get('content-encoding'), 'gzip');
  assert.equal(profile.headers.get('vary'), 'Accept-Encoding');
  const plain = await fetch(base + '/hosted-execution/profile', { headers: { cookie, 'accept-encoding': 'gzip;q=0, *;q=1' } });
  assert.equal(plain.headers.get('content-encoding'), null);
  assert.equal((await profile.json()).contractId, 'hosted-execution-profile-reading.v1');
  // The estate topology read the screens used before their backends were published no longer leaves the gateway.
  assert.equal((await fetch(base + '/estate-execution/topology', { headers: { cookie } })).status, 501);
  // A capability's feature spec, its operations whole and its fixtures pass through as the catalogue's reads answer them. Only the
  // capability's ID leaves in its place: a client query is refused before anything is read.
  for (const part of ['feature', 'operations', 'fixtures']) {
    const read = await fetch(base + `/circuits/say-hello-world/${part}`, { headers: { cookie } });
    assert.equal(read.status, 200, part);
    assert.deepEqual(await read.json(), { contractId: `capability-${part}.v1`, capabilityId: 'say-hello-world' });
    const queried = await fetch(base + `/circuits/say-hello-world/${part}?capabilityId=other`, { headers: { cookie } });
    assert.equal(queried.status, 400, part);
    assert.deepEqual(await queried.json(), { error: 'CAPABILITY_DECLARATION_QUERY_INVALID' });
  }
  assert.deepEqual(declaredReads, ['feature', 'operations', 'fixtures'].map(part => `/sfx/v1/circuits/say-hello-world/${part}`));
  assert.equal(admissions, 0);
  const run = await post('/runs', { ...write, cookie, 'idempotency-key': key, authorization: 'Bearer do-not-forward' }, { subject: 'say-hello-world' });
  assert.equal((await run.json()).runId, runId);
  const stream = await fetch(base + '/runs/' + runId + '/events/stream?after=1', { headers: { cookie, 'last-event-id': '1' } });
  assert.equal(stream.headers.get('content-encoding'), 'gzip');
  assert.equal(stream.headers.get('content-type'), 'text/event-stream');
  assert.equal(stream.headers.get('x-accel-buffering'), 'no');
  const reader = stream.body.getReader();
  const first = new TextDecoder().decode((await reader.read()).value);
  assert.match(first, /run.started/);
  assert.doesNotMatch(first, /event: end/);
  release();
  let rest = '';
  for (;;) { const { done, value } = await reader.read(); if (done) break; rest += new TextDecoder().decode(value); }
  assert.match(rest, /event: end/);
  assert.equal((await (await fetch(base + '/runs/' + runId, { headers: { cookie } })).json()).state, 'completed');
  const failed = await post('/session/logout', { ...write, cookie });
  assert.equal(failed.status, 503);
  assert.match(failed.headers.get('set-cookie'), /Max-Age=0/);
  assert.deepEqual(await failed.json(), { disposition: 'REVOCATION_UNCONFIRMED', upstreamStatus: 502, cause: 'FIXTURE_UPSTREAM_REFUSAL' });
  refuseLogout = false;
  const logout = await post('/session/logout', { ...write, cookie });
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await logout.json()).disposition, 'REVOKED');
  assert.equal((await fetch(base + '/runs/' + runId, { headers: { cookie } })).status, 401);
  assert.equal(admissions, 1);
});

test('static modules revalidate by content and answer matching validators without a body', async t => {
  const { fileURLToPath } = await import('node:url');
  const server = gateway({ origin: 'https://staging.example', assets: fileURLToPath(new URL('../../live-circuit/circuit/', import.meta.url)) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const url = 'http://127.0.0.1:' + server.address().port + '/circuit/shell.js';
  const first = await fetch(url);
  assert.equal(first.status, 200);
  const tag = first.headers.get('etag');
  assert.ok(tag);
  const same = await fetch(url, { headers: { 'if-none-match': 'W/' + tag } });
  assert.equal(same.status, 304);
  assert.equal(await same.text(), '');
  assert.equal((await fetch(url, { headers: { 'if-none-match': '"old"' } })).status, 200);
});

test('a script, a style or a document is sent compressed to a browser that takes it, as the same file, and asked for again by its own tag', async t => {
  const { fileURLToPath } = await import('node:url');
  const server = gateway({ origin: 'https://staging.example', assets: fileURLToPath(new URL('../../live-circuit/circuit/', import.meta.url)) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const { request: ask } = await import('node:http'), { gunzipSync } = await import('node:zlib');
  const get = (path, headers = {}) => new Promise((ok, no) => ask({ host: '127.0.0.1', port: server.address().port, path, headers }, (r) => { const parts = []; r.on('data', (c) => parts.push(c)); r.on('end', () => ok({ status: r.statusCode, headers: r.headers, body: Buffer.concat(parts) })); }).on('error', no).end());
  const path = '/circuit/shell.js', plain = await get(path), zip = await get(path, { 'accept-encoding': 'gzip, br' });
  assert.equal(plain.headers['content-encoding'], undefined);
  assert.equal(zip.headers['content-encoding'], 'gzip');
  assert.match(zip.headers.vary, /Accept-Encoding/i);
  assert.ok(zip.body.length < plain.body.length / 2);
  assert.ok(gunzipSync(zip.body).equals(plain.body));
  assert.notEqual(zip.headers.etag, plain.headers.etag);
  assert.equal((await get(path, { 'accept-encoding': 'gzip', 'if-none-match': zip.headers.etag })).status, 304);
  assert.equal((await get(path, { 'if-none-match': plain.headers.etag })).status, 304);
});
