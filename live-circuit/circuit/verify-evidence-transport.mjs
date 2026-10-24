// Model the pinned identity host's four-slot evidence service. Hold response
// bodies explicitly so a burst cannot pass by racing a fast local fixture.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { evidenceRequest } from './evidence-store.mjs';
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

test('concurrent retained-graph reads and capture writes respect the upstream capacity', async t => {
  const originalFetch = globalThis.fetch;
  const originalEndpoint = process.env.SFX_IDENTITY_ENDPOINT;
  const originalKey = process.env.SFX_EVIDENCE_SERVICE_KEY;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalEndpoint === undefined) delete process.env.SFX_IDENTITY_ENDPOINT; else process.env.SFX_IDENTITY_ENDPOINT = originalEndpoint;
    if (originalKey === undefined) delete process.env.SFX_EVIDENCE_SERVICE_KEY; else process.env.SFX_EVIDENCE_SERVICE_KEY = originalKey;
  });
  process.env.SFX_IDENTITY_ENDPOINT = 'https://identity.test';
  process.env.SFX_EVIDENCE_SERVICE_KEY = 'fixture-service';
  let active = 0, peak = 0, refused = 0, finished = false;
  let available = deferred();
  const pending = [], seen = [];
  globalThis.fetch = async (url, init) => {
    const request = { path: new URL(url).pathname, method: init.method,
      owner: init.headers['x-sfx-session'], body: init.body ? JSON.parse(init.body) : null };
    seen.push(request);
    if (active === 4) { refused++; return new Response('{}', { status: 429 }); }
    peak = Math.max(peak, ++active);
    const body = deferred(); pending.push(body); available.resolve();
    return { ok: true, status: 200, json: async () => {
      await body.promise; active--; return request;
    } };
  };
  const expected = Array.from({ length: 12 }, (_, i) => ({
    path: '/evidence/v1/runs/' + (i < 10 ? 'retained-' + i : 'capture-' + i),
    method: i < 10 ? 'GET' : 'POST', owner: 'fixture-owner-' + i,
    body: i < 10 ? null : { cursor: i }
  }));
  const all = Promise.allSettled(expected.map(r => evidenceRequest(r.path.slice('/evidence/v1'.length),
    { method: r.method, bearer: r.owner, ...(r.body ? { body: r.body } : {}) })));
  all.then(() => { finished = true; available.resolve(); });
  while (!finished) {
    if (!pending.length) await available.promise;
    available = deferred();
    for (const body of pending.splice(0)) body.resolve();
  }
  const results = await all;
  assert.equal(refused, 0, 'The platform must not overflow the four-slot identity host');
  assert(peak <= 4);
  assert.equal(seen.length, expected.length, 'Each read and write is sent once');
  assert.deepEqual(results.map(r => r.status), expected.map(() => 'fulfilled'));
  assert.deepEqual(results.map(r => r.value), expected, 'Bodies and owner sessions remain request-scoped');
});

test('transport, refusal and JSON failures release capacity without replaying writes', async t => {
  const originalFetch = globalThis.fetch;
  const originalEndpoint = process.env.SFX_IDENTITY_ENDPOINT;
  const originalKey = process.env.SFX_EVIDENCE_SERVICE_KEY;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalEndpoint === undefined) delete process.env.SFX_IDENTITY_ENDPOINT; else process.env.SFX_IDENTITY_ENDPOINT = originalEndpoint;
    if (originalKey === undefined) delete process.env.SFX_EVIDENCE_SERVICE_KEY; else process.env.SFX_EVIDENCE_SERVICE_KEY = originalKey;
  });
  process.env.SFX_IDENTITY_ENDPOINT = 'https://identity.test';
  process.env.SFX_EVIDENCE_SERVICE_KEY = 'fixture-service';
  const seen = []; let cancelled = 0;
  globalThis.fetch = async url => {
    const route = new URL(url).pathname; seen.push(route);
    if (route.endsWith('/network')) throw new Error('fixture transport failure');
    if (route.endsWith('/refused')) return { ok: false, status: 403, body: { cancel: async () => { cancelled++; } } };
    if (route.endsWith('/invalid')) return { ok: true, json: async () => { throw new SyntaxError('fixture invalid JSON'); } };
    return { ok: true, json: async () => ({ saved: true }) };
  };
  const results = await Promise.allSettled(['network', 'refused', 'invalid', 'healthy'].map(name =>
    evidenceRequest('/' + name, { method: 'POST', body: { name } })));
  assert.deepEqual(results.map(r => r.status), ['rejected', 'rejected', 'rejected', 'fulfilled']);
  assert.equal(results[1].reason.status, 403);
  assert.deepEqual(results[3].value, { saved: true });
  assert.equal(seen.length, 4, 'Failed writes are never silently retried');
  assert.equal(cancelled, 1, 'A refused response body releases its connection');
});

test('waiting work is bounded, expires, and does not consume later request capacity', async t => {
  const policy = JSON.parse(readFileSync(new URL('./circuit-host.json', import.meta.url))).evidence;
  const originals = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout,
    endpoint: process.env.SFX_IDENTITY_ENDPOINT, key: process.env.SFX_EVIDENCE_SERVICE_KEY };
  t.after(() => {
    globalThis.fetch = originals.fetch; globalThis.setTimeout = originals.setTimeout; globalThis.clearTimeout = originals.clearTimeout;
    if (originals.endpoint === undefined) delete process.env.SFX_IDENTITY_ENDPOINT; else process.env.SFX_IDENTITY_ENDPOINT = originals.endpoint;
    if (originals.key === undefined) delete process.env.SFX_EVIDENCE_SERVICE_KEY; else process.env.SFX_EVIDENCE_SERVICE_KEY = originals.key;
  });
  process.env.SFX_IDENTITY_ENDPOINT = 'https://identity.test'; process.env.SFX_EVIDENCE_SERVICE_KEY = 'fixture-service';
  const timers = new Map(), pending = [], seen = [];
  let available = deferred(), finished = false;
  globalThis.setTimeout = (callback, milliseconds) => {
    assert.equal(milliseconds, policy.queueTimeoutMilliseconds);
    const token = {}; timers.set(token, callback); return token;
  };
  globalThis.clearTimeout = token => timers.delete(token);
  globalThis.fetch = async url => {
    const name = new URL(url).pathname; seen.push(name);
    const body = deferred(); pending.push(body); available.resolve();
    return { ok: true, json: async () => { await body.promise; return name; } };
  };
  const total = policy.maximumConcurrentRequests + policy.maximumQueuedRequests + 1;
  const all = Promise.allSettled(Array.from({ length: total }, (_, i) => evidenceRequest('/queued-' + i)));
  all.then(() => { finished = true; available.resolve(); });
  // Expire one queued request explicitly; elapsed time is not used as test evidence.
  const [expiredToken, expire] = timers.entries().next().value;
  timers.delete(expiredToken); expire();
  while (!finished) {
    if (!pending.length) await available.promise;
    available = deferred();
    for (const body of pending.splice(0)) body.resolve();
  }
  const results = await all;
  assert.equal(results[policy.maximumConcurrentRequests].reason.message, 'EVIDENCE_QUEUE_TIMEOUT');
  assert.equal(results.at(-1).reason.message, 'EVIDENCE_BUSY');
  assert.equal(results.filter(r => r.status === 'fulfilled').length, total - 2);
  assert.equal(seen.length, total - 2, 'Expired and overflow requests never reach the service');
  assert.equal(timers.size, 0, 'Every accepted queue entry clears its deadline');
});
