// Model the SDA API that runs the declared evidence capabilities. Hold outcome
// bodies explicitly so a burst cannot pass by racing a fast local fixture.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { evidenceCapability } from './evidence-store.mjs';
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const policy = JSON.parse(readFileSync(new URL('./circuit-host.json', import.meta.url))).evidence;
function fixtureEnvironment(t) {
  const saved = Object.fromEntries(['SDA_API_ENDPOINT', 'SDA_API_TOKEN', 'SFX_EVIDENCE_WRITER_ID'].map(key => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(saved)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  });
  process.env.SDA_API_ENDPOINT = 'https://api.test'; process.env.SDA_API_TOKEN = 'fixture-host'; process.env.SFX_EVIDENCE_WRITER_ID = 'fixture-writer';
}
// An admitted capability run completes at once; its outcome body is produced by the test.
function apiFixture({ admit, outcome }) {
  const admissions = [];
  globalThis.fetch = async (url, init) => {
    const path = new URL(url).pathname;
    if (init.method === 'POST') {
      const request = JSON.parse(init.body); admissions.push(request);
      const admitted = await admit(request, admissions.length);
      if (admitted.response) return admitted.response;
      return { ok: true, status: 202, json: async () => ({ runId: admitted.runId }) };
    }
    const runId = decodeURIComponent(path.split('/')[3]);
    if (!path.endsWith('/output')) return { ok: true, json: async () => ({ runId, state: 'completed', output: { available: true } }) };
    return { ok: true, json: async () => outcome(runId) };
  };
  return admissions;
}

test('concurrent retained reads and capture writes stay within the configured calls in flight', async t => {
  fixtureEnvironment(t);
  let active = 0, peak = 0, finished = false, available = deferred();
  const pending = [], requests = new Map();
  const admissions = apiFixture({
    admit: (request, n) => { const runId = 'evidence-run-' + n; requests.set(runId, request); peak = Math.max(peak, ++active); return { runId }; },
    outcome: async runId => { const body = deferred(); pending.push(body); available.resolve(); await body.promise; active--;
      return { status: 'READ', subject: requests.get(runId).subject, input: requests.get(runId).input }; }
  });
  const expected = Array.from({ length: 12 }, (_, i) => i < 10
    ? { subject: 'read-run-evidence', input: { principalId: 'fixture-owner-' + i, runId: 'retained-' + i } }
    : { subject: 'append-run-trace-chunks', input: { runId: 'capture-' + i, writerId: 'fixture-writer', chunks: [{ firstCursor: i }] } });
  const all = Promise.allSettled(expected.map(r => evidenceCapability(r.subject, r.input)));
  all.then(() => { finished = true; available.resolve(); });
  while (!finished) {
    if (!pending.length) await available.promise;
    available = deferred();
    for (const body of pending.splice(0)) body.resolve();
  }
  const results = await all;
  assert(peak <= policy.maximumConcurrentRequests, 'Calls in flight never exceed the configured pool');
  assert.equal(admissions.length, expected.length, 'Each read and write is admitted once');
  assert.deepEqual(results.map(r => r.status), expected.map(() => 'fulfilled'));
  assert.deepEqual(results.map(r => ({ subject: r.value.subject, input: r.value.input })), expected, 'Outcomes remain request-scoped');
  assert(admissions.every(a => a.object === 'capability' && a.operation === 'observe'));
});

test('transport, refusal, JSON and capability failures release capacity without replaying writes', async t => {
  fixtureEnvironment(t);
  let cancelled = 0;
  const admissions = apiFixture({
    admit: request => {
      const name = request.input.name;
      if (name === 'network') throw new Error('fixture transport failure');
      if (name === 'refused') return { response: { ok: false, status: 403, body: { cancel: async () => { cancelled++; } } } };
      if (name === 'invalid') return { response: { ok: true, status: 202, json: async () => { throw new SyntaxError('fixture invalid JSON'); } } };
      return { runId: 'run-' + name };
    },
    outcome: async runId => runId === 'run-store-failed' ? { status: 'FAILED', code: 'CELL_EXECUTION_FAILED' }
      : runId === 'run-no-status' ? { code: 'CELL_EXECUTION_FAILED', message: 'fixture' } : { status: 'STORED' }
  });
  const names = ['network', 'refused', 'invalid', 'store-failed', 'no-status', 'healthy'];
  const results = await Promise.allSettled(names.map(name => evidenceCapability('append-run-trace-chunks', { name })));
  assert.deepEqual(results.map(r => r.status), ['rejected', 'rejected', 'rejected', 'rejected', 'rejected', 'fulfilled']);
  assert.equal(results[1].reason.status, 403);
  assert.equal(results[3].reason.message, 'EVIDENCE_CAPABILITY_FAILED');
  assert.equal(results[4].reason.message, 'EVIDENCE_CAPABILITY_FAILED');
  assert.deepEqual(results[5].value, { status: 'STORED' });
  assert.equal(admissions.length, names.length, 'Failed writes are never silently retried');
  assert.equal(cancelled, 1, 'A refused response body releases its connection');
  const after = await Promise.allSettled(Array.from({ length: policy.maximumConcurrentRequests + 1 }, (_, i) => evidenceCapability('read-run-evidence', { name: 'after-' + i })));
  assert(after.every(r => r.status === 'fulfilled'), 'Every failure released its slot');
});

test('waiting work is bounded, expires, and does not consume later request capacity', async t => {
  fixtureEnvironment(t);
  const originals = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
  t.after(() => { globalThis.setTimeout = originals.setTimeout; globalThis.clearTimeout = originals.clearTimeout; });
  const timers = new Map(), pending = [];
  let available = deferred(), finished = false;
  globalThis.setTimeout = (callback, milliseconds) => {
    assert.equal(milliseconds, policy.queueTimeoutMilliseconds);
    const token = {}; timers.set(token, callback); return token;
  };
  globalThis.clearTimeout = token => timers.delete(token);
  const admissions = apiFixture({
    admit: (request, n) => ({ runId: 'queued-' + n }),
    outcome: async runId => { const body = deferred(); pending.push(body); available.resolve(); await body.promise; return { status: 'READ', runId }; }
  });
  const total = policy.maximumConcurrentRequests + policy.maximumQueuedRequests + 1;
  const all = Promise.allSettled(Array.from({ length: total }, (_, i) => evidenceCapability('read-run-evidence', { name: 'queued-' + i })));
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
  assert.equal(admissions.length, total - 2, 'Expired and overflow requests never reach the API');
  assert.equal(timers.size, 0, 'Every accepted queue entry clears its deadline');
});
