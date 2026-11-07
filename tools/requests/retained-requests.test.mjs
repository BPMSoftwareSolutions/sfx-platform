import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { prepareBatch, readBatch, runBatch, invokeCli } from './retained-requests.mjs';
import { repoRoot } from '../slo/catalogue.mjs';

const specification = () => ({ schema: 'sidefx.request-batch.v1', endpoint: 'https://fixture.invalid', principalId: 'fixture-principal',
  requests: [{ id: 'first', capability: 'fixture-capability', namespace: 'fixture:namespace', input: { contractId: 'fixture.v1', payload: 'Unicode 雪\n"quotes" & $literal' } }] });
function temporary(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-retained-test-'));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(root)).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase());
    assert.ok(path.basename(root).startsWith('sfx-retained-test-')); fs.rmSync(root, { force: true, recursive: true });
  });
  return { root, store: path.join(root, 'store') };
}
function runner(effect, calls = []) {
  return async (args, options) => {
    calls.push(args);
    if (args[0] === 'whoami') {
      options.onStdout(Buffer.from(JSON.stringify({ disposition: 'AUTHENTICATED', endpoint: 'https://fixture.invalid', principalId: 'fixture-principal' })));
      return { code: 0 };
    }
    return effect(args, options);
  };
}
function output(options, id = 'fixture-run') {
  options.onStderr(Buffer.from('[sfx-api] Run ' + id.slice(0, 3)));
  options.onStderr(Buffer.from(id.slice(3) + '\n'));
  options.onStdout(Buffer.from(JSON.stringify({ contractId: 'sfx-api-run-evidence.v1', runId: id, output: { disposition: 'BLOCKED', reply: 'More work remains' } })));
}

test('preparation freezes input, request identity and keys; editing input or the manifest is rejected', t => {
  const { store } = temporary(t), spec = specification(), manifest = prepareBatch(spec, store);
  assert.equal(readBatch(store).manifestDigest, manifest.manifestDigest);
  assert.throws(() => prepareBatch(spec, store), { code: 'EEXIST' });
  const file = path.join(store, 'inputs/first.json'), original = fs.readFileSync(file);
  fs.writeFileSync(file, '{}'); assert.throws(() => readBatch(store), { code: 'REQUEST_INPUT_CHANGED' });
  fs.writeFileSync(file, original);
  const changed = structuredClone(manifest); changed.requests[0].endpoint = 'https://other.invalid';
  fs.writeFileSync(path.join(store, 'manifest.json'), JSON.stringify(changed));
  assert.throws(() => readBatch(store), { code: 'REQUEST_MANIFEST_CHANGED' });
});

test('a known run survives failed observation and is read on rerun, with both attempts retained', async t => {
  const { store } = temporary(t), manifest = prepareBatch(specification(), store), calls = [];
  const first = await runBatch(store, { invoke: runner((_args, options) => { output(options); return { code: 1, error: 'wait interrupted' }; }, calls) });
  const evidence = fs.readFileSync(path.join(store, first.results[0].attempt, 'stdout.json'));
  assert.equal(first.results[0].runId, 'fixture-run');
  const second = await runBatch(store, { invoke: runner((args, options) => { assert.equal(args[0], 'run'); assert.equal(args[1], 'fixture-run'); output(options); return { code: 0 }; }, calls) });
  assert.equal(calls.filter(args => args[0] === 'capability').length, 1);
  assert.equal(calls.find(args => args[0] === 'capability').at(-1), '--events');
  assert.equal(second.results[0].operation, 'read-run');
  assert.notEqual(first.results[0].attempt, second.results[0].attempt);
  assert.deepEqual(fs.readFileSync(path.join(store, first.results[0].attempt, 'stdout.json')), evidence);
  assert.equal(readBatch(store).requests[0].idempotencyKey, manifest.requests[0].idempotencyKey);
  assert.ok(!Object.hasOwn(second.results[0], 'fulfilled'));
});

test('uncertain admission is not automatically repeated; explicit replay retains the exact key and payload', async t => {
  const { store } = temporary(t), manifest = prepareBatch(specification(), store), calls = [];
  const invoke = runner((_args, _options) => ({ code: 1, error: 'connection lost before admission response' }), calls);
  await runBatch(store, { invoke });
  await assert.rejects(runBatch(store, { invoke }), { code: 'REQUEST_ADMISSION_UNCERTAIN' });
  assert.equal(calls.filter(args => args[0] === 'capability').length, 1);
  await runBatch(store, { replayUncertain: true, invoke: runner((args, options) => {
    assert.equal(args[args.indexOf('--idempotency-key') + 1], manifest.requests[0].idempotencyKey);
    assert.deepEqual(JSON.parse(options.input), specification().requests[0].input); output(options); return { code: 0 };
  }, calls) });
  assert.equal(calls.filter(args => args[0] === 'capability').length, 2);
});

test('a caller-supplied existing run is adopted for reads without issuing a fresh admission', async t => {
  const { store } = temporary(t), spec = specification(); spec.requests[0].runId = 'previous-run';
  prepareBatch(spec, store);
  const result = await runBatch(store, { invoke: runner((args, options) => {
    assert.deepEqual(args.slice(0, 2), ['run', 'previous-run']); assert.equal(options.input, '');
    output(options, 'previous-run'); return { code: 0 };
  }) });
  assert.equal(result.results[0].operation, 'read-run');
  assert.equal(result.results[0].runId, 'previous-run');
});

test('identity mismatch prevents admission and a concurrent runner cannot acquire the same store', async t => {
  const { store } = temporary(t); prepareBatch(specification(), store);
  let invocations = 0;
  await assert.rejects(runBatch(store, { invoke: async (args, options) => {
    invocations++; assert.equal(args[0], 'whoami');
    options.onStdout(Buffer.from(JSON.stringify({ disposition: 'AUTHENTICATED', endpoint: 'https://fixture.invalid', principalId: 'other' })));
    return { code: 0 };
  } }), { code: 'REQUEST_IDENTITY_MISMATCH' });
  assert.equal(invocations, 1);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const active = runBatch(store, { invoke: async (args, options) => { await held; return runner((_args, inner) => { output(inner); return { code: 0 }; })(args, options); } });
  await assert.rejects(runBatch(store), { code: 'REQUEST_STORE_LOCKED' });
  release(); await active; assert.ok(!fs.existsSync(path.join(store, 'runner.lock')));
});

test('independent batch inputs stay opaque and a zero exit never becomes a fulfillment verdict', async t => {
  const { store } = temporary(t), spec = specification();
  spec.requests.push({ id: 'second', capability: 'another-capability', input: { arbitrary: ['bytes', 42, null] } });
  prepareBatch(spec, store); let index = 0;
  const result = await runBatch(store, { invoke: runner((args, options) => {
    assert.equal(args[2], spec.requests[index].capability);
    assert.deepEqual(JSON.parse(options.input), spec.requests[index].input);
    output(options, `run-${index++}`); return { code: 0 };
  }) });
  assert.equal(result.results.length, 2);
  assert.ok(result.results.every(item => item.clientExitCode === 0 && !('disposition' in item)));
  const evidence = JSON.parse(fs.readFileSync(path.join(store, result.results[0].attempt, 'stdout.json')));
  assert.equal(evidence.output.disposition, 'BLOCKED');
});

test('process adapter transports shell metacharacters and large Unicode input as data and records launch errors', async t => {
  const { root } = temporary(t), script = path.join(root, 'fixture client.mjs');
  fs.writeFileSync(script, "import fs from 'node:fs'; process.stdout.write(JSON.stringify({args:process.argv.slice(2),input:fs.readFileSync(0,'utf8')}));");
  const args = ['literal & value', '$(not-a-command)', 'quote"value'], input = '雪 😀\n'.repeat(30000);
  const chunks = [];
  const result = await invokeCli(args, { cli: script, input, timeout: 30, onStdout: bytes => chunks.push(bytes) });
  assert.equal(result.code, 0); assert.deepEqual(JSON.parse(Buffer.concat(chunks)), { args, input });
  const failed = await invokeCli([], { cli: path.join(root, 'missing-executable'), timeout: 1 });
  assert.notEqual(failed.code, 0); assert.match(failed.error, /ENOENT/);
});

test('prepare and inspect commands validate retained data without executing the installed CLI', t => {
  const { root, store } = temporary(t), file = path.join(root, 'batch.json');
  fs.writeFileSync(file, JSON.stringify(specification()));
  const run = args => spawnSync(process.execPath, ['tools/requests/requests.mjs', ...args], { cwd: repoRoot, encoding: 'utf8' });
  const prepared = run(['prepare', '--file', file, '--store', store]); assert.equal(prepared.status, 0, prepared.stderr);
  const inspected = run(['inspect', '--store', store]); assert.equal(inspected.status, 0, inspected.stderr);
  assert.equal(JSON.parse(prepared.stdout).manifestDigest, JSON.parse(inspected.stdout).manifestDigest);
  assert.deepEqual(fs.readdirSync(path.join(store, 'attempts')), []);
});

test('transport reaches a loopback fixture through the installed Windows CLI with unchanged large input', async t => {
  const { root } = temporary(t), bodies = [], raw = JSON.stringify({ value: '日本語 "quoted"\n'.repeat(15000) });
  const server = http.createServer(async (request, response) => {
    let body;
    if (request.method === 'POST') {
      const chunks = []; for await (const chunk of request) chunks.push(chunk); bodies.push(JSON.parse(Buffer.concat(chunks)));
      response.statusCode = 202; body = { runId: 'transport-fixture' };
    } else if (request.url.endsWith('/output')) body = { status: 'READ', runId: 'transport-fixture', output: { received: true } };
    else body = { status: 'READ', runId: 'transport-fixture', run: { runId: 'transport-fixture', state: 'completed', exitCode: 0, output: { available: true } } };
    response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(body));
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const overrides = { SFX_API_CONFIG: path.join(root, 'fixture-config.json'), SFX_SESSION_HOME: path.join(root, 'fixture-sessions'), SFX_API_TOKEN: 'fixture-only' };
  const saved = Object.fromEntries(Object.keys(overrides).map(key => [key, process.env[key]])); Object.assign(process.env, overrides);
  t.after(() => { for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
  const chunks = [], errors = [];
  const result = await invokeCli(['capability', 'observe', 'transport-fixture', '--endpoint', `http://127.0.0.1:${server.address().port}`, '--auth', 'machine', '--input=-', '--input-type', 'json', '--json'], {
    cli: process.platform === 'win32' ? undefined : path.join(repoRoot, 'clients/api/sfx-api.mjs'), input: raw, timeout: 30,
    onStdout: bytes => chunks.push(bytes), onStderr: bytes => errors.push(bytes),
  });
  assert.equal(result.code, 0, Buffer.concat(errors).toString());
  assert.equal(bodies.length, 1); assert.deepEqual(bodies[0].input, JSON.parse(raw));
  assert.equal(JSON.parse(Buffer.concat(chunks)).received, true);
});
