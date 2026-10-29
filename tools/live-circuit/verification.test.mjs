import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { test } from 'node:test';
import { createAcceptance } from './acceptance.mjs';
import { run, root } from './verification-support.mjs';

test('private fixture cannot be sent to an overridden host; prior evidence cannot be reused', async () => {
  const evidence = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-verification-'));
  try {
    const fixture = { endpoint: 'http://localhost:1', identifier: 'private-identity', password: 'private-password' };
    const verifier = createAcceptance({ origin: 'http://localhost:2', fixture, evidence });
    await assert.rejects(verifier.verify('smoke'), /MATCHING_PRIVATE_FIXTURE_REQUIRED/);
    const failed = JSON.parse(await fs.readFile(path.join(evidence, 'verification-smoke.json')));
    assert.equal(failed.result, 'failed');
    await assert.rejects(verifier.verify('browser'), /PRECEDING_VERIFICATION_REQUIRED/);
    await assert.rejects(verifier.verify('smoke'), /FRESH_EVIDENCE_DIRECTORY_REQUIRED/);
    await assert.rejects(createAcceptance({ origin: fixture.endpoint, fixture, evidence }).verify('browser'), /VERIFICATION_CONTEXT_CHANGED: origin/);
    assert.throws(() => createAcceptance({ origin: 'http://remote.invalid', evidence }), /HTTPS_OR_LOCALHOST/);
    assert.throws(() => createAcceptance({ origin: 'https://user:password@host.invalid', evidence }), /HTTPS_OR_LOCALHOST/);
  } finally { await fs.rm(evidence, { recursive: true, force: true }); }
});

test('local command reaches the actual HTTP sign-in, fails on a broken reader and revokes its session without Azure', async () => {
  const evidence = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-verification-'));
  const requests = [];
  const server = http.createServer(async (req, res) => {
    let input = ''; for await (const chunk of req) input += chunk;
    requests.push({ route: req.url, method: req.method, input });
    if (req.url === '/api/circuit/v1/session' && req.method === 'POST') {
      assert.deepEqual(JSON.parse(input), { identifier: 'local-private-identity', password: 'local-private-password' });
      res.writeHead(200, { 'content-type': 'application/json', 'set-cookie': '__Host-sfx-session=private-cookie; Path=/; Secure; HttpOnly' }); res.end('{}');
    } else if (req.url === '/api/circuit/v1/session/logout') { res.writeHead(200); res.end('{}'); }
    else { res.writeHead(503, { 'content-type': 'application/json' }); res.end('{"error":"CIRCUIT_READER_UNAVAILABLE"}'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const origin = 'http://localhost:' + server.address().port;
    await assert.rejects(run(process.execPath, ['tools/live-circuit/verify-live.mjs', 'smoke', '--origin=' + origin, '--evidence=' + evidence], {
      cwd: root, input: JSON.stringify({ endpoint: origin, identifier: 'local-private-identity', password: 'local-private-password' }),
      // No Azure executable is needed: this exercises the public local command.
      env: { PATH: '', SFX_AZURE_CLI_PYTHON: '/missing/azure' }, timeout: 15000,
    }), { exitCode: 1 });
    assert.equal(requests.filter(r => r.route === '/api/circuit/v1/session').length, 1);
    assert.equal(requests.filter(r => r.route === '/api/circuit/v1/session/logout').length, 1);
    assert(requests.some(r => r.route.startsWith('/api/circuit/v1/capability-details?')));
    for (const route of ['/healthz', '/readyz', '/internal/deployment', '/robots.txt', '/procedure-extract/json'])
      assert(!requests.some(r => r.route === route), 'Deployment-only route entered local behavioral checks: ' + route);
    const record = JSON.parse(await fs.readFile(path.join(evidence, 'verification-smoke.json')));
    assert.equal(record.result, 'failed');
    const files = await fs.readdir(evidence);
    assert(!files.includes('verification-browser.json'), 'A failed read must not proceed to Observe');
    for (const file of files) {
      const text = await fs.readFile(path.join(evidence, file), 'utf8');
      for (const secret of ['local-private-identity', 'local-private-password', 'private-cookie']) assert(!text.includes(secret));
    }
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await fs.rm(evidence, { recursive: true, force: true }); }
});

test('fresh capture validation requires successful browser execution from the same verification context', async () => {
  const evidence = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-verification-'));
  try {
    const verifier = createAcceptance({ origin: 'http://localhost:1', evidence });
    await assert.rejects(verifier.verify('smoke'), /MATCHING_PRIVATE_FIXTURE_REQUIRED/);
    await assert.rejects(verifier.verify('evidence'), /ENOENT/);
    assert(!(await fs.readdir(evidence)).includes('verification-evidence.json'));
  } finally { await fs.rm(evidence, { recursive: true, force: true }); }
});

for (const [status, body, code] of [[503, { disposition: 'IDENTITY_UNAVAILABLE', token: 'private-token' }, 'IDENTITY_UNAVAILABLE'],
  [401, { disposition: 'AUTHENTICATION_REJECTED' }, 'AUTHENTICATION_REJECTED'], [502, 'private-unstructured-response', 'HTTP_502']]) {
  test('sign-in HTTP ' + status + ' preserves its session boundary without credentials or retries', async () => {
    const evidence = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-session-failure-')); let calls = 0;
    const server = http.createServer((req, res) => { calls++; req.resume(); res.writeHead(status, { 'set-cookie': 'private-cookie' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      const origin = 'http://localhost:' + server.address().port;
      const verifier = createAcceptance({ origin, evidence, fixture: { endpoint: origin, identifier: 'private-identity', password: 'private-password' } });
      await assert.rejects(verifier.verify('smoke'), error => error.code === code && error.boundary === 'session');
      assert.equal(calls, 1, 'No retry of sign-in or further gate work');
      const record = JSON.parse(await fs.readFile(path.join(evidence, 'verification-smoke.json')));
      assert.equal(record.boundary, 'session'); assert.equal(record.classification, status >= 500 ? 'unclassified' : 'product');
      const session = JSON.parse(await fs.readFile(path.join(evidence, 'session-sign-in.json')));
      assert.equal(session.status, status); assert.equal(session.disposition, typeof body === 'object' ? code : null);
      for (const file of await fs.readdir(evidence)) assert(!(await fs.readFile(path.join(evidence, file), 'utf8')).includes('private-'));
    } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await fs.rm(evidence, { recursive: true, force: true }); }
  });
}
