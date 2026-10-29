// HTTP authorization and material-preservation controls, with synthetic SDA
// outcomes. These qualify host transport, not the declared capabilities.
import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { startIdentityFixture } from './identity-fixture.mjs';
import { serveRunApi } from './run-api.mjs';
import { captureRun, captureStatus, serveStoredRun } from './evidence-store.mjs';
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('resumed capture keeps owner access and preserves false, zero and empty-string outputs', { timeout: 10000 }, async t => {
  const identity = await startIdentityFixture(), owner = identity.issue(), foreign = identity.issue();
  const originalFetch = globalThis.fetch, env = {
    SFX_IDENTITY_ENDPOINT: identity.endpoint, SDA_API_ENDPOINT: 'https://evidence.test',
    SDA_API_TOKEN: 'fixture-token', SFX_EVIDENCE_WRITER_ID: 'fixture-writer', SFX_RUN_DELIVERY_DIR: '',
  };
  const saved = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  const evidenceRuns = new Map(), runs = new Map();
  globalThis.fetch = async (url, options = {}) => {
    const u = new URL(url);
    if (u.hostname === 'evidence.test') {
      if (options.method === 'POST') {
        const body = JSON.parse(options.body), id = randomUUID(); evidenceRuns.set(id, body);
        return Response.json({ runId: id }, { status: 202 });
      }
      const id = u.pathname.split('/')[3], request = evidenceRuns.get(id), state = runs.get(request.input.runId);
      if (!u.pathname.endsWith('/output')) return Response.json({ runId: id, state: 'completed', output: { available: true } });
      if (request.subject === 'read-run-evidence') return Response.json(request.input.principalId === owner.principalId
        ? { status: 'READ', runId: request.input.runId, ...state.subject, captureStatus: 'capturing' }
        : { status: 'NOT_FOUND' });
      if (request.subject === 'register-run-evidence') {
        state.registered.resolve(); await state.release.promise; return Response.json({ status: 'REGISTERED' });
      }
      if (request.subject === 'read-run-trace-chunks') return Response.json({ status: 'READ', chunks: [], lastCursor: 0 });
      if (request.subject === 'complete-run-evidence') {
        state.completion = request.input; state.completed.resolve();
        return Response.json({ status: 'STORED', traceComplete: true });
      }
      throw new Error('Unexpected evidence capability');
    }
    if (u.hostname === 'kernel.test') {
      const id = u.pathname.split('/')[3], state = runs.get(id);
      if (u.pathname.endsWith('/events')) return Response.json({ events: [], latestCursor: 0 });
      if (u.pathname.endsWith('/graph')) return Response.json({ graphId: 'fixture' });
      if (u.pathname.endsWith('/output')) return Response.json(state.output);
      return Response.json({ runId: id, state: 'completed', cursor: 0, exitCode: 0, output: { available: true } });
    }
    return originalFetch(url, options);
  };
  const host = http.createServer((req, res) => { void serveRunApi(req, res, new URL(req.url, 'http://localhost'),
    { endpoint: 'https://kernel.test', token: 'fixture-token', observeRequiresSession: true }); });
  await new Promise(resolve => host.listen(0, '127.0.0.1', resolve));
  const read = async (id, session) => {
    const r = await originalFetch(`http://127.0.0.1:${host.address().port}/api/circuit/v1/runs/${id}`,
      { headers: { cookie: '__Host-sfx-session=' + session.token }, signal: AbortSignal.timeout(5000) });
    await r.body.cancel(); return r.status;
  };
  const finish = async (id, state) => {
    state.release.resolve(); await state.completed.promise;
    while (captureStatus(id) !== 'complete') await new Promise(resolve => setImmediate(resolve));
  };
  t.after(async () => {
    for (const [id, state] of runs) if (state.started) await finish(id, state);
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    identity.stop(); host.closeAllConnections(); await new Promise(resolve => host.close(resolve));
  });
  for (const output of [false, 0, '']) await t.test(`capture and replay preserve ${JSON.stringify(output)}`, async () => {
    const id = randomUUID(), state = { output, subject: { capabilityId: 'transport-control', namespaceId: 'sidefx:capabilities' },
      registered: deferred(), release: deferred(), completed: deferred(), started: true };
    runs.set(id, state);
    if (output === false) {
      // There is no process-local admission: the first read authorizes from the
      // durable record and resumes capture, exactly as after a host restart.
      assert.equal(await read(id, owner), 200);
      await state.registered.promise;
      assert.equal(await read(id, foreign), 404, 'Another principal stays refused');
      assert.equal(await read(id, owner), 200, 'An active capture must retain verified owner access');
      assert.equal(await read(id, owner), 200, 'Repeated owner polls stay authorized');
    } else {
      captureRun(id, state.subject, owner, { endpoint: 'https://kernel.test', token: 'fixture-token' });
      await state.registered.promise;
    }
    await finish(id, state);
    assert.equal(state.completion.outputJson, JSON.stringify(output), 'Completion retains the exact valid JSON value');
    let status, body;
    await serveStoredRun({ writeHead: value => { status = value; }, end: value => { body = value; } }, `/${id}/output`,
      new URL('http://localhost/output'), { runId: id, captureStatus: 'complete', output: JSON.parse(state.completion.outputJson) }, owner);
    assert.equal(status, 200); assert.equal(JSON.parse(body), output, 'Stored replay returns the same JSON value');
  });
});
