import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execute, parseCommand } from './sfx-api.mjs';

test('capability author builds the governed declared-change submission from a DSL file', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-author-'));
  const file = path.join(directory, 'probe.dsl');
  fs.writeFileSync(file, '\uFEFFcapability probe\n');
  const options = parseCommand(['capability', 'author', '--dsl', file, '--mcp']);
  assert.equal(options.submission.object, 'capability');
  assert.equal(options.submission.operation, 'observe');
  assert.equal(options.submission.subject, 'apply-declared-change');
  assert.equal(options.submission.input.contractId, 'declared-change.v1');
  assert.equal(options.submission.input.changeKind, 'capability-from-dsl');
  assert.equal(options.submission.input.payload.contractId, 'capability-from-dsl-change.v1');
  assert.equal(options.submission.input.payload.source, 'capability probe\n');
  assert.equal(options.submission.input.payload.isMcpTooling, true);
  assert.equal(options.submission.input.payload.verificationCapabilityId, 'read-capability-dsl-specification');
  assert.deepEqual(options.submission.input.payload.preflight, { input: {}, expected: { disposition: 'terminated' } });
  assert.deepEqual(options.submission.input.payload.route, { resolvedDisposition: 'terminated' });
});

test('capability author refuses missing, doubled, empty and misplaced sources', () => {
  assert.throws(() => parseCommand(['capability', 'author']), /exactly one of --dsl/);
  assert.throws(() => parseCommand(['capability', 'author', '--dsl', 'a.dsl', '--dsl-text', 'x']), /exactly one of --dsl/);
  assert.throws(() => parseCommand(['capability', 'author', '--dsl-text', '   ']), /DSL_SOURCE_EMPTY/);
  assert.throws(() => parseCommand(['capability', 'author', '--dsl', path.join(os.tmpdir(), 'no-such-sfx-author.dsl')]), /DSL_FILE_UNREADABLE/);
  assert.throws(() => parseCommand(['capability', 'author', '--dsl-text', 'x', '--input', '{}']), /reads its source/);
  assert.throws(() => parseCommand(['capability', 'observe', 'x', '--dsl', 'a.dsl']), /capability author only/);
  assert.throws(() => parseCommand(['run', 'run-1', '--dsl', 'a.dsl']), /reads an existing run/);
});

test('capability author transports the retained run and prints the change receipt', async () => {
  const originalFetch = globalThis.fetch, stdout = [], stderr = [];
  const receipt = { contractId: 'declared-change-receipt.v1', changeId: 'install-capability-from-dsl', disposition: 'COMMITTED' };
  globalThis.fetch = async (url, init) => {
    if (new URL(url).pathname === '/sfx/v1/runs') {
      const body = JSON.parse(init.body);
      assert.equal(body.subject, 'apply-declared-change');
      assert.equal(body.input.payload.source, 'capability inline\n');
      assert.equal(body.input.payload.isMcpTooling, false);
      return new Response(JSON.stringify({ runId: 'author-run-1' }));
    }
    return new Response(JSON.stringify({ status: 'READ', runId: 'author-run-1', ...(url.endsWith('/output') ? { output: receipt } : { run: { runId: 'author-run-1', state: 'completed', exitCode: 0, output: { available: true } } }) }));
  };
  try {
    const result = await execute(parseCommand(['capability', 'author', '--dsl-text', 'capability inline\n']),
      { endpoint: 'https://example.invalid', token: 'test-only', traceDirectory: null },
      { out: value => stdout.push(value), err: value => stderr.push(value) });
    assert.equal(result.exitCode, 0);
    assert.equal(result.runId, 'author-run-1');
    assert.match(stderr.join(''), /\[sfx-api\] Run author-run-1/);
    assert.deepEqual(JSON.parse(stdout.join('')), receipt);
  } finally { globalThis.fetch = originalFetch; }
});
