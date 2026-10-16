import test from 'node:test';
import assert from 'node:assert/strict';
import { run, operationName } from './common.mjs';

test('operation names keep subcommands and script paths, never argument values', () => {
  assert.equal(operationName('az', ['acr', 'repository', 'show', '-n', 'registry', '--image', 'repository:tag']), 'az acr repository show');
  assert.equal(operationName('/usr/bin/docker', ['pull', 'registry.azurecr.io/repository@sha256:' + 'a'.repeat(64)]), 'docker pull');
  assert.equal(operationName('C:/node/node.exe', ['tools/live-circuit/verify-durable-restart.mjs', '--flag']), 'node tools/live-circuit/verify-durable-restart.mjs');
  assert.equal(operationName('git', ['merge-base', '--is-ancestor', 'abc123', 'def456']), 'git merge-base');
  assert.equal(operationName('git', ['-C', 'checkout', 'rev-parse', 'HEAD']), 'git');
});
test('a failed command names its operation and exit code without its output', async () => {
  const secret = 'Bearer ' + 'x'.repeat(40);
  await assert.rejects(run(process.execPath, ['-e', `process.stdout.write(${JSON.stringify(secret)}); process.stderr.write('ERROR: detail'); process.exit(3)`],
    { operation: 'fixture show', exitMeanings: { 3: 'not found' } }),
  error => error.message === 'COMMAND_FAILED: fixture show (3: not found)' && error.exitCode === 3 && error.operation === 'fixture show');
  await assert.rejects(run(process.execPath, ['-e', 'process.exit(2)']), { message: 'COMMAND_FAILED: node (2)', exitCode: 2 });
  await assert.rejects(run(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], { timeout: 200 }),
    { message: 'COMMAND_FAILED: node (timeout)', exitCode: null });
});
