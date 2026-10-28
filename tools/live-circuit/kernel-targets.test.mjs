// Verifier failure handling only; these HTTP fixtures are not live acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { verifyKernelTargets } from './verify-kernel-targets.mjs';

test('a failed run retains its evidence, checks the other targets, and cannot accept the release', async () => {
  const runs = new Map(), saved = new Map();
  const server = http.createServer(async (req, res) => {
    const send = (value, target) => { res.writeHead(200, { 'content-type': 'application/json',
      ...(target ? { 'x-sfx-kernel-target': target } : {}) }); res.end(JSON.stringify(value)); };
    if (req.url === '/healthz') return send({ release: 'fixture', kernels: Object.fromEntries(['csharp','node','python'].map(t=>[t,{manifestDigest:'sha256:'+'1'.repeat(64)}])) });
    const pathname = new URL(req.url, 'http://localhost').pathname;
    let target = pathname.startsWith('/targets/') ? pathname.split('/')[2] : 'csharp';
    if (req.method === 'POST') {
      let body = ''; for await (const part of req) body += part;
      const submission = JSON.parse(body), runId = 'fixture-' + (runs.size + 1);
      if (submission.subject === 'version-satisfies-range') target = 'node';
      runs.set(runId, { target, submission, failed: target === 'csharp' });
      return send({ runId });
    }
    const parts = pathname.split('/');
    const runId = parts[parts.indexOf('runs') + 1], run = runs.get(runId);
    assert(run, 'Only the admitted run may be read');
    target = run.target;
    if (pathname.endsWith('/delivery')) return send({ contractId: 'sfx-run-delivery.v1', runId, target, release: 'fixture', kernelManifestDigest: 'sha256:'+'1'.repeat(64) });
    if (req.url.includes('/events')) return send({ events: [
      { cursor: 1, eventId: `urn:sda-api:run-event:${runId}:1`, kind: 'run.started' },
      { cursor: 2, eventId: `urn:sda-api:run-event:${runId}:2`, kind: 'observation',
        payload: { providerProfileId: target === 'node' ? 'npm-semver' : 'sda-semantic-value-graph-provider.v1', disposition: 'completed' } },
      { cursor: 3, eventId: `urn:sda-api:run-event:${runId}:3`, kind: 'run.exited' }],
      nextCursor: 3, terminal: true, hasMore: false }, target);
    if (req.url.endsWith('/output')) return send(target === 'node'
      ? { capabilityId: 'version-satisfies-range', scenarioId: 'version-satisfies-range', result: {
        disposition: 'completed', outcome: { contractId: 'version-range-satisfaction.v1',
          status: run.submission.input.version === '1.2.3' ? 'SATISFIED' : 'NOT_SATISFIED',
          satisfied: run.submission.input.version === '1.2.3' }
      } }
      : { capabilityId: 'say-hello-world', scenarioId: 'say-hello-world', result: {
        disposition: 'completed', outcome: { contractId: 'hello-world-greeting.v1', payload: { message: 'Hello, World!' } }
      } }, target);
    send({ state: run.failed ? 'failed' : 'completed', exitCode: run.failed ? 4 : 0,
      output: { available: !run.failed }, ...(run.failed ? { failure: { code: 'FIXTURE_DEPENDENCY_MISSING', message: 'Fixture dependency missing' } } : {}) }, target);
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  try {
    await assert.rejects(verifyKernelTargets({ origin: 'http://127.0.0.1:' + server.address().port,
      token: 'fixture-private-token', write: (name, document) => saved.set(name, document) }), /csharp:[\s\S]*Fixture dependency missing/);
    assert.equal(runs.size, 4);
    assert.equal(saved.get('kernel-csharp.json').state.failure.code, 'FIXTURE_DEPENDENCY_MISSING');
    const records = saved.get('kernel-targets.json').cases;
    assert.deepEqual(records.map(record => record.result), ['failed', 'passed', 'passed', 'passed']);
    assert.equal(saved.get('kernel-node-not-satisfied.json').output.result.outcome.status, 'NOT_SATISFIED');
    assert(!JSON.stringify([...saved]).includes('fixture-private-token'));
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
});
