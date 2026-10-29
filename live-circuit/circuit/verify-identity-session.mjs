// Transport conformance for the browser session (docs/live-circuit-browser-session.md).
// Starts observe-server.mjs against a stub identity host that answers with the
// identity host's contract shapes (POST /auth/v1/login, GET /auth/v1/session,
// POST /auth/v1/logout) and a stub SDA API. Live acceptance uses the real
// identity host, which runs authenticate-ide-user; this script never contacts it.
//   node live-circuit/circuit/verify-identity-session.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isolatedEnvironment } from './fixture-observer.mjs';
import { attributeRun, serveSessionApi } from './identity-session.mjs';
import { execute, parseCommand } from '../../tools/sfx-api/sfx-api.mjs';

const server = fileURLToPath(new URL('../dispatch-pair/observe-server.mjs', import.meta.url));
const IDENTIFIER = 'pilot-fixture', PASSWORD = 'canary-password-7f3a91', MACHINE = 'machine-token-fixture-0001';
const spare = () => new Promise((resolve, reject) => { const p = net.createServer(); p.once('error', reject); p.listen(0, '127.0.0.1', () => { const { port } = p.address(); p.close(() => resolve(port)); }); });
const body = req => new Promise(resolve => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => resolve(Buffer.concat(c).toString('utf8'))); });
const json = (res, status, value) => { res.writeHead(status, { 'content-type': 'application/json', 'x-sfx-identity-realm': 'sfx-ide-local' }); res.end(JSON.stringify(value)); };

// Stub identity host: contract shapes only.
const sessions = new Map(); const identityLog = [];
const identity = http.createServer(async (req, res) => {
  const bearer = (req.headers.authorization ?? '').startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
  identityLog.push(`${req.method} ${req.url} bearer=${bearer ? 'present' : 'absent'}`);
  if (req.method === 'POST' && req.url === '/auth/v1/login') {
    const input = JSON.parse(await body(req));
    if (Object.keys(input).length !== 2) return json(res, 400, { disposition: 'LOGIN_INPUT_INVALID' });
    if (input.identifier !== IDENTIFIER || input.password !== PASSWORD) return json(res, 401, { contractId: 'ide-authentication-result.v1', disposition: 'AUTHENTICATION_REJECTED' });
    const token = randomBytes(32).toString('base64'), meta = { sessionId: randomUUID(), principalId: randomUUID(), expiresAt: new Date(Date.now() + 30 * 60000).toISOString() };
    sessions.set(token, { ...meta, revoked: false });
    return json(res, 200, { ...meta, tokenType: 'Bearer', token });
  }
  const s = bearer && sessions.get(bearer);
  if (req.method === 'GET' && req.url === '/auth/v1/session') return s && !s.revoked ? json(res, 200, { sessionId: s.sessionId, principalId: s.principalId, expiresAt: s.expiresAt }) : json(res, 401, {});
  if (req.method === 'POST' && req.url === '/auth/v1/logout') { if (!s) return json(res, 401, {}); s.revoked = true; return json(res, 200, { disposition: 'REVOKED' }); }
  json(res, 404, {});
});
// Stub SDA API: records what Observe forwarded.
const apiLog = [];
const api = http.createServer(async (req, res) => {
  const text = await body(req);
  apiLog.push({ method: req.method, url: req.url, authorization: req.headers.authorization, body: text, cookie: req.headers.cookie ?? null, idempotency: req.headers['idempotency-key'] });
  req.url = req.url.replace(/^\/(csharp|node|python)(?=\/v1\/)/, '');
  if (req.method === 'GET' && req.url.endsWith('/output')) return json(res, 200, { contractId: 'transport-fixture.v1', value: false });
  if (req.method === 'GET' && /^\/v1\/runs\/run-\d+$/.test(req.url)) return json(res, 200, { state: 'completed', exitCode: 0, output: { available: true } });
  json(res, 202, { runId: `run-${apiLog.length}`, state: 'admitted' });
});

async function start(env) {
  const port = await spare();
  const child = spawn(process.execPath, [server], { env: isolatedEnvironment({ OBSERVER_PORT: String(port), ...env }), stdio: ['ignore', 'pipe', 'pipe'] });
  let output = ''; child.stdout.on('data', d => { output += d; }); child.stderr.on('data', d => { output += d; });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  return { origin: `http://127.0.0.1:${port}`, host: `127.0.0.1:${port}`, child, output: () => output };
}

const [identityPort, apiPort] = await Promise.all([spare(), spare()]);
await new Promise(r => identity.listen(identityPort, '127.0.0.1', r));
await new Promise(r => api.listen(apiPort, '127.0.0.1', r));
const targets = Object.fromEntries(['csharp', 'node', 'python'].map(target => [target, `http://127.0.0.1:${apiPort}/${target}`]));
const o = await start({ SDA_API_TARGETS: JSON.stringify(targets), SFX_IDENTITY_ENDPOINT: `http://127.0.0.1:${identityPort}`, SDA_API_ENDPOINT: `http://127.0.0.1:${apiPort}`, SDA_API_TOKEN: MACHINE });
const bare = await start({ SFX_IDENTITY_ENDPOINT: '', SDA_API_ENDPOINT: `http://127.0.0.1:${apiPort}`, SDA_API_TOKEN: MACHINE });
const local = await start({ SFX_LOCAL_DESKTOP_AUTH: '1', SFX_IDENTITY_ENDPOINT: `http://127.0.0.1:${identityPort}` });
const checks = [];
const check = (name, fn) => checks.push([name, fn]);
const post = (target, path, value, { origin = target.origin, type = 'application/json', cookie, idempotency } = {}) =>
  fetch(target.origin + path, { method: 'POST', redirect: 'manual', body: typeof value === 'string' ? value : JSON.stringify(value),
    headers: { ...(origin ? { origin } : {}), 'content-type': type, ...(cookie ? { cookie } : {}), ...(idempotency ? { 'idempotency-key': idempotency } : {}) } });
const get = (target, path, cookie) => fetch(target.origin + path, { headers: cookie ? { cookie } : {} });
let cookie = null, session = null;

check('native identity forwarding is opt-in, local, bounded and separate from browser cookies', async () => {
  const before = identityLog.length;
  assert.equal((await get(o, '/auth/v1/session')).status, 404);
  assert.equal((await post(local, '/auth/v1/login', { identifier: IDENTIFIER, password: PASSWORD })).status, 403, 'Browser Origin refused');
  assert.equal((await post(local, '/auth/v1/login', 'text', { origin: null, type: 'text/plain' })).status, 400);
  assert.equal((await get(local, '/auth/v1/session')).status, 401);
  assert.equal(identityLog.length, before);
  const response = await post(local, '/auth/v1/login', { identifier: IDENTIFIER, password: PASSWORD }, { origin: null });
  assert.equal(response.status, 200); assert.equal(response.headers.get('set-cookie'), null);
  assert.equal(response.headers.get('x-sfx-identity-realm'), 'sfx-ide-local');
  const native = await response.json(); assert(sessions.has(native.token));
  const headers = { authorization: 'Bearer ' + native.token };
  assert.equal((await fetch(local.origin + '/auth/v1/session', { headers })).status, 200);
  assert.equal((await fetch(local.origin + '/auth/v1/session', { headers: { ...headers, 'sec-fetch-site': 'same-origin' } })).status, 403);
  assert.equal((await fetch(local.origin + '/auth/v1/logout', { method: 'POST', headers })).status, 200);
  assert.equal((await fetch(local.origin + '/auth/v1/session', { headers })).status, 401);
  assert(!local.output().includes(native.token)); assert(!local.output().includes(PASSWORD));
});

check('sign-in and home pages, scripts, styles and artwork are served', async () => {
  for (const p of ['/circuit/login', '/circuit/login.js', '/circuit/explorer.js', '/circuit/circuit-runtime.js', '/circuit/home', '/circuit/home.js', '/circuit/site.js',
    '/circuit/site.css', '/circuit/assets/optical-flow.webp', '/circuit/assets/optical-architecture-900.webp', '/circuit/assets/sfx-logo-wordmark.png'])
    assert.equal((await get(o, p)).status, 200, p);
});
check('Explorer and its host configuration require sign-in', async () => {
  const page = await fetch(o.origin + '/circuit/explorer', { redirect: 'manual' });
  assert.equal(page.status, 303); assert(page.headers.get('location').startsWith('/circuit/login?return='));
  assert.equal((await get(o, '/api/circuit/v1/home')).status, 401);
});
check('no cookie: not authenticated, Observe requires session', async () => {
  const s = await (await get(o, '/api/circuit/v1/session')).json();
  assert.deepEqual([s.authenticated, s.observeRequiresSession], [false, true]);
  assert.equal((await get(o, '/api/circuit/v1/execution')).status, 401);
});
check('cross-origin and non-JSON sign-in are refused before the identity host', async () => {
  const before = identityLog.length;
  assert.equal((await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER, password: PASSWORD }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER, password: PASSWORD }, { origin: null })).status, 403);
  assert.equal((await post(o, '/api/circuit/v1/session', `identifier=${IDENTIFIER}&password=${PASSWORD}`, { type: 'application/x-www-form-urlencoded' })).status, 403);
  assert.equal(identityLog.length, before);
});
check('malformed sign-in input is refused locally', async () => {
  assert.equal((await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER, password: PASSWORD, principalId: randomUUID() })).status, 400);
  assert.equal((await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER })).status, 400);
});
check('rejected credentials: 401, no cookie', async () => {
  const r = await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER, password: 'wrong-password' });
  assert.equal(r.status, 401); assert.equal((await r.json()).disposition, 'AUTHENTICATION_REJECTED'); assert.equal(r.headers.get('set-cookie'), null);
});
check('accepted credentials: HttpOnly Secure SameSite=Strict __Host- cookie; body carries no bearer', async () => {
  const r = await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER, password: PASSWORD });
  assert.equal(r.status, 200);
  const text = await r.text(); session = JSON.parse(text);
  assert.equal(session.disposition, 'AUTHENTICATED'); assert.equal(session.identifier, IDENTIFIER); assert.equal(session.realm, 'sfx-ide-local');
  const set = r.headers.get('set-cookie');
  for (const flag of ['__Host-sfx-session=', 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Max-Age=']) assert.ok(set.includes(flag), flag);
  const token = set.split(';')[0].slice('__Host-sfx-session='.length);
  assert.ok(sessions.has(token)); assert.ok(!text.includes(token)); assert.ok(!text.includes(PASSWORD));
  cookie = `__Host-sfx-session=${token}`;
});
check('session status reflects the identity host', async () => {
  const s = await (await get(o, '/api/circuit/v1/session', cookie)).json();
  assert.deepEqual([s.authenticated, s.principalId, s.identifier], [true, session.principalId, IDENTIFIER]);
});
check('Observe without a session is refused and never reaches the API', async () => {
  const before = apiLog.length;
  const r = await post(o, '/api/circuit/v1/runs', { object: 'capability', operation: 'observe', subject: 'say-hello-world', input: {} });
  assert.equal(r.status, 401); assert.equal((await r.json()).disposition, 'SIGN_IN_REQUIRED'); assert.equal(apiLog.length, before);
});
check('Observe with a session reaches the API with the machine credential only and is attributed', async () => {
  const r = await post(o, '/api/circuit/v1/runs', { object: 'capability', operation: 'observe', subject: 'say-hello-world', input: {} }, { cookie });
  assert.equal(r.status, 202);
  const admitted = await r.json();
  const forwarded = apiLog.at(-1);
  assert.equal(forwarded.authorization, `Bearer ${MACHINE}`); assert.equal(forwarded.cookie, null);
  const runs = await (await get(o, '/api/circuit/v1/session/runs', cookie)).json();
  assert.equal(runs.principalId, session.principalId); assert.deepEqual(runs.runs.map(x => [x.runId, x.capabilityId]), [[admitted.runId, 'say-hello-world']]);
});
check('bounded admission scope is principal isolated and independent of unavailable history', async () => {
  const saved = Object.fromEntries(['SFX_IDENTITY_ENDPOINT', 'SDA_API_ENDPOINT', 'SDA_API_TOKEN', 'SFX_EVIDENCE_WRITER_ID'].map(key => [key, process.env[key]]));
  process.env.SFX_IDENTITY_ENDPOINT = 'http://127.0.0.1:' + identityPort;
  // Evidence history whose capability runs are refused: the identity stub answers 404.
  process.env.SDA_API_ENDPOINT = 'http://127.0.0.1:' + identityPort;
  process.env.SDA_API_TOKEN = 'fixture-unavailable-evidence';
  process.env.SFX_EVIDENCE_WRITER_ID = 'fixture-writer';
  attributeRun('admission-fixture', session, { capabilityId: 'say-hello-world' });
  const call = async (query, c = cookie) => {
    let status, value;
    await serveSessionApi({ method: 'GET', headers: { cookie: c } },
      { writeHead(code) { status = code; }, end(body) { value = JSON.parse(body); } },
      new URL('http://fixture/api/circuit/v1/session/runs' + query));
    return { status, value };
  };
  try {
    assert.equal((await call('')).status, 503, 'Unavailable history remains an explicit failure');
    const before = identityLog.filter(s => s.includes('/v1/runs')).length;
    const own = await call('?scope=admitted');
    assert.equal(own.status, 200); assert.equal(own.value.storage, 'current-process');
    assert.equal(own.value.runs[0].runId, 'admission-fixture');
    const other = await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER, password: PASSWORD });
    assert.deepEqual((await call('?scope=admitted', other.headers.get('set-cookie').split(';')[0])).value.runs, []);
    assert.equal((await call('?scope=admitted', '')).status, 401);
    assert.equal((await call('?scope=invalid')).status, 400);
    assert.equal(identityLog.filter(s => s.includes('/v1/runs')).length, before, 'Admission scope never reads history');
  } finally {
    for (const [key, value] of Object.entries(saved)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});
check('CLI admission, completion and resume use the user session and appear in browser YOUR RUNS', async () => {
  const bearer = randomBytes(32).toString('base64');
  sessions.set(bearer, { sessionId: randomUUID(), principalId: session.principalId, expiresAt: session.expiresAt, revoked: false });
  const config = { endpoint: o.origin, token: bearer }, out = [], err = [];
  const result = await execute(parseCommand(['capability', 'observe', 'cli-fixture', '--input', '{"payload":false}', '--idempotency-key', 'cli-retry']), config,
    { out: value => out.push(value), err: value => err.push(value) });
  assert.equal(result.exitCode, 0);
  assert.deepEqual(out.map(JSON.parse), [{ contractId: 'transport-fixture.v1', value: false }]);
  assert.equal(err.join(''), `[sfx-api] Run ${result.runId}\n`);
  assert.equal(result.tracePath, undefined);
  const forwarded = apiLog.find(r => r.method === 'POST' && JSON.parse(r.body).subject === 'cli-fixture');
  assert.equal(forwarded.authorization, `Bearer ${MACHINE}`); assert.equal(forwarded.cookie, null);
  assert.notEqual(forwarded.idempotency, 'cli-retry');
  const listed = await (await get(o, '/api/circuit/v1/session/runs', cookie)).json();
  assert(listed.runs.some(r => r.runId === result.runId && r.capabilityId === 'cli-fixture'));
  for (const suffix of ['', '/events', '/events/stream', '/graph', '/output']) {
    assert((await fetch(o.origin + `/v1/runs/${result.runId}${suffix}`, { headers: { authorization: `Bearer ${bearer}` } })).ok);
    assert((await get(o, `/api/circuit/v1/runs/${result.runId}${suffix}`, cookie)).ok);
  }
  const resumed = await execute(parseCommand(['run', result.runId]), config, { out: value => out.push(value), err: value => err.push(value) });
  assert.equal(resumed.exitCode, 0); assert.equal(out[0], out[1]);
});
check('declared target routes retain session ownership and choose distinct configured deliveries', async () => {
  const bearer = randomBytes(32).toString('base64');
  sessions.set(bearer, { sessionId: randomUUID(), principalId: session.principalId, expiresAt: session.expiresAt, revoked: false });
  for (const target of ['csharp', 'node', 'python']) {
    const result = await execute(parseCommand(['capability', 'observe', 'target-fixture', '--input', '{}']),
      { endpoint: o.origin + '/targets/' + target, token: bearer }, { out: () => {}, err: () => {} });
    assert.equal(result.exitCode, 0);
    const reads = apiLog.filter(row => row.url.startsWith('/' + target + '/'));
    assert(reads.some(row => row.method === 'POST' && row.url === '/' + target + '/v1/runs'));
    assert(reads.some(row => row.method === 'GET' && row.url.endsWith('/' + result.runId + '/output')));
    assert(reads.every(row => row.authorization === 'Bearer ' + MACHINE && row.cookie === null));
  }
  const before = apiLog.length;
  const body = JSON.stringify({ object: 'capability', operation: 'observe', subject: 'target-fixture', input: {} });
  for (const target of ['csharp', 'node', 'python']) {
    const denied = await fetch(o.origin + '/targets/' + target + '/v1/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    assert.equal(denied.status, 401);
  }
  for (const endpoint of [o.origin + '/targets/ruby', bare.origin + '/targets/python']) {
    const missing = await fetch(endpoint + '/v1/runs', { method: 'POST', headers: { authorization: 'Bearer ' + bearer, 'content-type': 'application/json' }, body });
    assert.equal(missing.status, 503);
    assert.equal((await missing.json()).error, 'HOST_TARGET_NOT_CONFIGURED');
  }
  assert.equal(apiLog.length, before, 'Refused targets and anonymous calls must not execute on a fallback kernel');
});
check('CLI routes validate bearer sessions and do not borrow a browser cookie', async () => {
  const request = JSON.stringify({ object: 'capability', operation: 'observe', subject: 'cli-fixture', input: {} });
  const before = apiLog.length;
  for (const authorization of [undefined, 'Bearer invalid', `Bearer ${randomBytes(32).toString('base64')}`]) {
    const r = await fetch(o.origin + '/v1/runs', { method: 'POST', headers: { cookie, 'content-type': 'application/json', ...(authorization ? { authorization } : {}) }, body: request });
    assert.equal(r.status, 401); assert((await r.json()).error.code);
  }
  const other = randomBytes(32).toString('base64');
  sessions.set(other, { sessionId: randomUUID(), principalId: randomUUID(), expiresAt: session.expiresAt, revoked: false });
  const runId = (await (await get(o, '/api/circuit/v1/session/runs', cookie)).json()).runs[0].runId;
  assert.equal((await fetch(o.origin + '/v1/runs/' + runId, { headers: { authorization: `Bearer ${other}` } })).status, 404);
  sessions.get(other).revoked = true;
  assert.equal((await fetch(o.origin + '/v1/runs/' + runId, { headers: { authorization: `Bearer ${other}` } })).status, 401);
  assert.equal(apiLog.length, before);
});
check('a revoked session is refused for Observe and its cookie cleared', async () => {
  const token = cookie.split('=').slice(1).join('=');
  sessions.get(token).revoked = true;
  const r = await post(o, '/api/circuit/v1/runs', { object: 'capability', operation: 'observe', subject: 'say-hello-world', input: {} }, { cookie });
  assert.equal(r.status, 401); assert.equal((await r.json()).disposition, 'SESSION_ENDED'); assert.ok(r.headers.get('set-cookie').includes('Max-Age=0'));
  sessions.get(token).revoked = false;
});
check('run reads require the owning principal; other and nonexistent runs have identical refusals', async () => {
  const list = await (await get(o, '/api/circuit/v1/session/runs', cookie)).json(), runId = list.runs[0].runId;
  const other = await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER, password: PASSWORD });
  const otherCookie = other.headers.get('set-cookie').split(';')[0];
  assert.deepEqual((await (await get(o, '/api/circuit/v1/session/runs', otherCookie)).json()).runs, []);
  for (const suffix of ['', '/events', '/events/stream', '/graph', '/output']) {
    const before = apiLog.length;
    assert.equal((await get(o, `/api/circuit/v1/runs/${runId}${suffix}`)).status, 401);
    const denied = await get(o, `/api/circuit/v1/runs/${runId}${suffix}`, otherCookie);
    const absent = await get(o, `/api/circuit/v1/runs/missing${suffix}`, otherCookie);
    assert.equal(denied.status, 404); assert.equal(absent.status, 404); assert.equal(await denied.text(), await absent.text());
    assert.equal(apiLog.length, before, 'Refused reads must never contact execution storage');
    assert((await get(o, `/api/circuit/v1/runs/${runId}${suffix}`, cookie)).ok);
  }
});
check('admission retry keys are stable for one principal and distinct across principals', async () => {
  const other = await post(o, '/api/circuit/v1/session', { identifier: IDENTIFIER, password: PASSWORD });
  const otherCookie = other.headers.get('set-cookie').split(';')[0];
  const keys = [];
  for (const owner of [cookie, cookie, otherCookie]) {
    assert.equal((await post(o, '/api/circuit/v1/runs', { object: 'capability', operation: 'observe', subject: 'say-hello-world', input: {} }, { cookie: owner, idempotency: 'same-browser-retry' })).status, 202);
    keys.push(apiLog.at(-1).idempotency);
  }
  assert.equal(keys[0], keys[1]); assert.notEqual(keys[0], keys[2]); assert.notEqual(keys[0], 'same-browser-retry');
});
check('sign-out revokes on the identity host and clears the cookie', async () => {
  const cross = await post(o, '/api/circuit/v1/session/logout', {}, { origin: 'https://evil.example', cookie });
  assert.equal(cross.status, 403);
  const r = await post(o, '/api/circuit/v1/session/logout', {}, { cookie });
  assert.equal((await r.json()).disposition, 'REVOKED'); assert.ok(r.headers.get('set-cookie').includes('Max-Age=0'));
  assert.equal(sessions.get(cookie.split('=').slice(1).join('=')).revoked, true);
  assert.equal((await post(o, '/api/circuit/v1/runs', { object: 'capability', operation: 'observe', subject: 'say-hello-world', input: {} }, { cookie })).status, 401);
});
check('identity not configured: Observe fails closed', async () => {
  const before = apiLog.length;
  const r = await post(bare, '/api/circuit/v1/runs', { object: 'capability', operation: 'observe', subject: 'say-hello-world', input: {} }, { origin: bare.origin, cookie: `__Host-sfx-session=${randomBytes(32).toString('base64')}` });
  assert.equal(r.status, 503); assert.equal((await r.json()).disposition, 'IDENTITY_NOT_CONFIGURED'); assert.equal(apiLog.length, before);
});
check('canaries: no password or bearer in observer output, API traffic or identity log', async () => {
  const tokens = [...sessions.keys()];
  const surfaces = [o.output(), bare.output(), JSON.stringify(apiLog), identityLog.join('\n')];
  for (const s of surfaces) { assert.ok(!s.includes(PASSWORD)); for (const t of tokens) assert.ok(!s.includes(t)); }
});

let failed = 0;
for (const [name, fn] of checks) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (error) { failed++; console.log(`FAIL ${name}: ${error.message}`); }
}
o.child.kill(); bare.child.kill(); local.child.kill(); identity.close(); api.close();
console.log(JSON.stringify({ checks: checks.length, failed }));
process.exit(failed ? 1 : 0);
