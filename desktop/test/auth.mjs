import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { authenticate, authEndpoint } from '../../clients/api/auth.mjs';
import { createSessionLifecycle } from '../src/session.mjs';
import { createAuthState } from '../src/ui/auth-state.mjs';

const endpoint = 'https://auth-fixture.invalid';
const principalId = '11111111-1111-4111-8111-111111111111';
const sessionId = '22222222-2222-4222-8222-222222222222';
const expiresAt = new Date(Date.now() + 3600000).toISOString();
const token = Buffer.alloc(32, 7).toString('base64');
const metadata = { endpoint, realm: 'fixture', principalId, sessionId, expiresAt };
const temporary = mkdtempSync(path.join(os.tmpdir(), 'sfx-auth-'));
const secret = new Map(), calls = [];
let mode = 'ok', deniedStorage = false, releaseRequest, secureReads = 0;
const store = sessionStore(temporary, { check() {}, read: key => { secureReads++; return secret.get(key); }, write(key, value) { if (deniedStorage) throw new Error(); secret.set(key, value); }, delete: key => secret.delete(key) });
const configuration = ({ endpoint }) => ({ endpoint, token: store.read(endpoint).token, authentication: 'user' });
const request = async (url, init) => {
  calls.push({ url, method: init.method });
  if (url.endsWith('/sfx/v1/session') && init.method === 'POST') assert.deepEqual(JSON.parse(init.body), { identifier: 'fixture', password: 'fixture' }, 'Existing identity API login contract');
  if (mode === 'network') throw new TypeError('private network response');
  if (mode === 'pending') await new Promise(resolve => { releaseRequest = resolve; });
  if (url.endsWith('/sfx/v1/session') && init.method === 'POST') return new Response(JSON.stringify({ status: 'AUTHENTICATED', token, tokenType: 'Bearer', ...metadata }), { status: mode === 'bad-login' ? 401 : 200, headers: { 'x-sfx-identity-realm': 'fixture' } });
  if (url.endsWith('/session')) return new Response(JSON.stringify({ ...metadata, status: 'READ', kind: 'user', sessionExpiresAt: expiresAt, ...(mode === 'scope' ? { principalId: sessionId } : {}) }), { status: mode === 'rejected' ? 401 : 200, headers: { 'x-sfx-identity-realm': 'fixture' } });
  if (url.endsWith('/logout')) return new Response('{}');
  return new Response(mode === 'ok' ? '[]' : '{"error":{"code":"DENIED"}}', { status: mode === 'forbidden' ? 403 : mode === 'unauthorized' ? 401 : 200 });
};
const identity = createSessionLifecycle({ store, endpoint, configuration, authenticate, authEndpoint, request });
try {
  assert.throws(identity.connection, /VERIFICATION_REQUIRED/);
  await identity.login({ username: 'fixture', password: 'fixture' });
  assert.equal(identity.status().state, 'session-available');
  assert.throws(identity.connection, /VERIFICATION_REQUIRED/, 'Login does not authorize protected transport');
  const safe = await identity.verify(); assert(!JSON.stringify(safe).includes(token));
  assert.equal(identity.connection().token, token);
  const readsAfterVerification = secureReads;
  for (let i = 0; i < 100; i++) identity.connection();
  assert.equal(secureReads, readsAfterVerification, 'Polling never reopens native credential storage');
  store.clear(endpoint);
  assert.throws(identity.connection, /SESSION_REJECTED/, 'External logout immediately invalidates a verified connection');
  store.save(endpoint, endpoint, { ...metadata, token }, 'declared'); await identity.verify();
  store.save(endpoint, endpoint, { ...metadata, sessionId: '33333333-3333-4333-8333-333333333333', token }, 'declared');
  assert.throws(identity.connection, /SESSION_REPLACED/, 'A new same-account profile must be remotely verified');
  store.clear(endpoint);
  store.save(endpoint, endpoint, { ...metadata, token }, 'declared'); await identity.verify();
  store.save(endpoint, 'fixture', { ...metadata, sessionId: '33333333-3333-4333-8333-333333333333', token: 'replacement' });
  assert.throws(identity.connection, /SESSION_REJECTED/, 'External session replacement cannot inherit verification');
  store.clear(endpoint);
  store.save(endpoint, endpoint, { ...metadata, token }, 'declared'); await identity.verify();
  mode = 'scope'; await assert.rejects(identity.verify(), /SCOPE_INVALID/); assert.throws(identity.connection, /VERIFICATION_REQUIRED/);
  mode = 'network'; await assert.rejects(identity.verify(), /IDENTITY_UNAVAILABLE/); assert.equal(store.read(endpoint).token, token);
  mode = 'rejected'; await assert.rejects(identity.verify(), /SESSION_REJECTED/);
  mode = 'ok'; await identity.verify();
  const headers = { authorization: `Bearer ${token}` };
  const transport = () => identity.transport(endpoint + '/workspace/circuits', { headers, desktopEpoch: identity.connection().epoch });
  const events = []; identity.onInvalidated(e => events.push(e));
  mode = 'forbidden'; assert.equal((await transport()).status, 403); assert.equal(events.length, 0);
  mode = 'unauthorized'; await transport(); assert.equal(events.at(-1).reason, 'SESSION_CHECK_REQUIRED'); assert.throws(identity.connection, /VERIFICATION_REQUIRED/);
  mode = 'ok'; await identity.verify();
  const oldEpoch = identity.connection().epoch; await identity.verify();
  await assert.rejects(identity.transport(endpoint + '/workspace/runs', { headers, method: 'POST', desktopEpoch: oldEpoch }), /SCOPE_INVALID/, 'A paused job cannot resume admission after revalidation, even with the same token');
  mode = 'pending'; const pending = transport();
  identity.connect('https://another-fixture.invalid'); releaseRequest(); await assert.rejects(pending, /SCOPE_INVALID/);
  assert.throws(identity.connection, /VERIFICATION_REQUIRED/);
  identity.connect(endpoint); mode = 'pending'; const verifying = identity.verify();
  assert.throws(() => identity.connect('https://another-fixture.invalid'), /IN_PROGRESS/);
  await assert.rejects(identity.login({ username: 'fixture', password: 'fixture' }), /IN_PROGRESS/);
  releaseRequest(); await verifying;
  mode = 'network'; const result = await identity.logout(); assert.equal(result.remoteRevocationConfirmed, false); assert.equal(secret.size, 0);
  mode = 'bad-login'; await assert.rejects(identity.login({ username: 'fixture', password: 'fixture' }), /AUTHENTICATION_REJECTED/);
  mode = 'network'; await assert.rejects(identity.login({ username: 'fixture', password: 'fixture' }), /^Error: IDENTITY_UNAVAILABLE$/);
  mode = 'ok'; deniedStorage = true; const before = calls.length;
  await assert.rejects(identity.login({ username: 'fixture', password: 'fixture' }), /SECURE_SESSION_STORE_UNAVAILABLE/);
  assert(calls.slice(before).some(c => c.url.endsWith('/logout')), 'Failed save revokes the newly issued session');
  assert.throws(identity.connection, /VERIFICATION_REQUIRED/);
  deniedStorage = false;
  const declaredEndpoint = 'https://declared-fixture.invalid';
  const declaredCalls = [];
  let refuseLogin = true, sessionPrincipal = principalId;
  const declaredRequest = async (url, init) => {
    const route = new URL(url).pathname;
    declaredCalls.push([init.method, route]);
    if (route === '/sfx/v1/session' && init.method === 'GET' && !init.headers) {
      assert.equal(init.body, undefined);
      assert.equal(init.headers, undefined);
      return Response.json({ error: { code: 'CALLER_REQUIRED' } }, { status: 401 });
    }
    if (route === '/sfx/v1/session' && init.method === 'POST') {
      assert.deepEqual(JSON.parse(init.body), { identifier: 'fixture', password: 'fixture' });
      if (refuseLogin) return Response.json({ status: 'AUTHENTICATION_REJECTED' }, { status: 401 });
      return Response.json({ status: 'AUTHENTICATED', tokenType: 'Bearer', token, principalId, sessionId, expiresAt });
    }
    assert.equal(init.headers.authorization, 'Bearer ' + token);
    if (route === '/sfx/v1/estate-execution/scopes') return Response.json({ contractId: 'estate-scopes.v1' });
    if (route === '/sfx/v1/circuits') return Response.json([{ capabilityId: 'catalog-fixture', namespaceId: 'fixture' }]);
    if (route === '/sfx/v1/circuits/catalog-fixture/details') return Response.json({
      status: 'READ', capabilityId: 'catalog-fixture', namespaceId: 'fixture', sets: { capability_navigation: [] }
    });
    if (route === '/sfx/v1/circuits/catalog-fixture/scenario') return Response.json({ capabilityId: 'catalog-fixture',
      namespaceId: 'fixture', snapshotDigest: 'fixture-snapshot', observationMap: { snapshotDigest: 'fixture-snapshot' }, slides: [{ svg: '<svg/>' }] });
    if (route === '/sfx/v1/runs/fixture-run/events/stream') return new Response(null, { status: 501 });
    if (route === '/sfx/v1/runs/fixture-run') return Response.json({ status: 'READ', runId: 'fixture-run',
      run: { runId: 'fixture-run', state: 'completed', output: { available: true } } });
    if (route === '/sfx/v1/runs/fixture-run/output') return Response.json({ status: 'READ', runId: 'fixture-run', output: { greeting: 'hello' } });
    if (route === '/sfx/v1/session' && init.method === 'GET')
      return Response.json({ status: 'READ', kind: 'user', principalId: sessionPrincipal, sessionId, sessionExpiresAt: expiresAt });
    assert.equal(route, '/sfx/v1/session/logout');
    assert.equal(init.method, 'POST');
    return Response.json({ status: 'REVOKED' });
  };
  const openDesktop = () => createSessionLifecycle({ store, endpoint: declaredEndpoint, configuration, authenticate, authEndpoint, request: declaredRequest });
  const declared = openDesktop();
  const credentials = { username: 'fixture', password: 'fixture' };
  await assert.rejects(declared.login(credentials), /AUTHENTICATION_REJECTED/);
  assert.deepEqual(declaredCalls, [['POST', '/sfx/v1/session']]);
  refuseLogin = false;
  await declared.login(credentials);
  assert.throws(declared.connection, /VERIFICATION_REQUIRED/);
  const restored = openDesktop();
  assert.equal((await restored.verify()).expiresAt, expiresAt);
  assert.equal(restored.connection().sessionApi, 'declared');
  const workspaceRead = route => restored.transport(declaredEndpoint + '/workspace/' + route,
    { method: 'GET', headers: { authorization: 'Bearer ' + token }, desktopEpoch: restored.connection().epoch });
  assert.deepEqual((await (await workspaceRead('circuits')).json()).capabilities,
    [{ capabilityId: 'catalog-fixture', namespaceId: 'fixture' }]);
  assert.deepEqual(await (await workspaceRead('session')).json(),
    { authenticated: true, principalId, sessionId, expiresAt, observeRequiresSession: true, sessionApi: 'declared' });
  assert.equal((await (await workspaceRead('circuits/catalog-fixture/details?namespaceId=fixture')).json()).status, 'READ');
  const scene = await (await workspaceRead('circuits/catalog-fixture/scenario')).json();
  assert.match(scene.slides[0].imageUrl, /^data:image\/svg\+xml;base64,/);
  assert.equal((await workspaceRead('runs/fixture-run/events/stream?after=1')).status, 501);
  assert.equal((await (await workspaceRead('runs/fixture-run')).json()).state, 'completed');
  assert.deepEqual(await (await workspaceRead('runs/fixture-run/output')).json(), { greeting: 'hello' });
  assert.equal((await (await workspaceRead('estate-execution/scopes')).json()).contractId, 'estate-scopes.v1');
  const beforeUnknown = declaredCalls.length;
  assert.equal((await workspaceRead('estate-execution/snapshot?estate=example')).status, 501);
  const inspection = await workspaceRead('provider-inspection?detailId=example&expectedSnapshotDigest=digest');
  assert.equal(inspection.status, 501);
  assert.equal((await inspection.json()).error, 'PROVIDER_SELECTION_READ_NOT_DECLARED');
  assert.equal((await workspaceRead('region')).status, 501);
  assert.equal(declaredCalls.length, beforeUnknown, 'An undeclared route stays inside the desktop');
  sessionPrincipal = sessionId;
  await assert.rejects(restored.verify(), /SESSION_SCOPE_INVALID/);
  assert.equal((await restored.logout()).disposition, 'REVOKED');
  assert.deepEqual(declaredCalls.at(-1), ['POST', '/sfx/v1/session/logout']);
  declared.dispose(); restored.dispose();
  deniedStorage = false; metadata.expiresAt = new Date(Date.now() + 500).toISOString();
  await identity.login({ username: 'fixture', password: 'fixture' }); await identity.verify();
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Expiry was not enforced')), 3000);
    identity.onInvalidated(e => { if (e.reason === 'SESSION_EXPIRED') { clearTimeout(timeout); resolve(); } });
  });
  assert.throws(identity.connection, /VERIFICATION_REQUIRED/);
} finally { identity.dispose(); rmSync(temporary, { recursive: true, force: true }); }

let phase, entered = [], cleared = 0, locks = 0, loginCalls = 0, verifyCalls = 0, failCode, waitLogin;
let saved = false, currentPrincipal = principalId, currentEndpoint = endpoint;
const bridge = async (method, value) => {
  if (method === 'status') return { state: saved ? 'session-available' : 'disconnected', endpoint: currentEndpoint };
  if (method === 'connect') { currentEndpoint = value; saved = false; return { state: 'disconnected', endpoint: value }; }
  if (method === 'login') { loginCalls++; if (waitLogin) await new Promise(resolve => { waitLogin = resolve; }); if (failCode) throw new Error(failCode); saved = true; return metadata; }
  if (method === 'verify') { verifyCalls++; if (failCode) throw new Error(failCode); return { ...metadata, endpoint: currentEndpoint, principalId: currentPrincipal }; }
  if (method === 'logout') { saved = false; return { remoteRevocationConfirmed: false }; }
};
const model = createAuthState({ native: bridge, render: s => { phase = s; }, lock: () => locks++, enter: (s, same, refused) => entered.push({ s, same, refused }), clearContext: () => cleared++ });
await model.start(); assert.equal(phase.phase, 'signin'); assert.equal(entered.length, 0);
waitLogin = true; const credentials = { username: 'fixture', password: 'fixture' }; const signing = model.login(credentials);
assert.equal(phase.phase, 'signing'); await model.login({ username: 'duplicate', password: 'fixture' }); assert.equal(loginCalls, 1);
waitLogin(); waitLogin = null; await signing;
assert.equal(verifyCalls, 1); assert.equal(credentials.password, ''); assert.equal(entered.length, 1); assert.equal(cleared, 1);
await model.requireSession('SESSION_EXPIRED'); assert.equal(phase.contextual, true); assert.match(phase.message, /expired/);
failCode = 'AUTHENTICATION_REJECTED'; await model.login({ username: 'fixture', password: 'fixture' }); assert.equal(phase.phase, 'signin'); assert.equal(entered.length, 1);
failCode = null; await model.login({ username: 'fixture', password: 'fixture' }); assert.equal(entered.at(-1).same, true); assert.equal(cleared, 1);
failCode = 'IDENTITY_UNAVAILABLE'; await model.requireSession('SESSION_CHECK_REQUIRED'); assert.equal(phase.phase, 'unavailable'); assert.equal(saved, true);
failCode = null; const loginCount = loginCalls; await model.retry(); assert.equal(loginCalls, loginCount, 'Retry verifies a saved session without a new login');
await model.requireSession('SESSION_REJECTED'); assert(!phase.message.includes('expired')); currentPrincipal = sessionId;
await model.login({ username: 'other', password: 'fixture' }); assert.equal(entered.at(-1).same, false); assert.equal(cleared, 2);
await model.requireSession('SESSION_CHECK_REQUIRED'); assert.equal(entered.at(-1).refused, true);
const beforeReplacement = loginCalls;
await model.requireSession('SESSION_REPLACED'); assert.equal(phase.phase, 'ready');
assert.equal(entered.at(-1).refused, false); assert.equal(loginCalls, beforeReplacement);
model.change(); await model.select('https://another-fixture.invalid'); assert.equal(cleared, 3); assert.equal(phase.contextual, false);
failCode = 'IDENTITY_UNAVAILABLE'; await model.login({ username: 'fixture', password: 'fixture' }); assert.equal(phase.phase, 'signin', 'A fresh failure needs password re-entry');
failCode = null; await model.logout(); assert.match(phase.message, /revocation could not be confirmed/);
assert(locks > 0);
console.log('PASS: native verification gate, scope/race isolation, failed-save revocation, no plaintext/renderer tokens, explicit auth states, duplicate guard, recovery and no action replay (fixture services).');
