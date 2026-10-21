import test from 'node:test';
import assert from 'node:assert/strict';
import { run, operationName, readFailure, config } from './common.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { verifyDesktopDownloads, verifyAcceptanceOutcomes } from './accept.mjs';
import { visibleOutcomeIds } from '../../tools/live-circuit/acceptance-scene.mjs';

test('visible outcome acceptance binds exact displayed scenario IDs, not child labels', () => {
  const scene = { scenarioId: 'objective', nodes: [
    { kind: 'variant', id: 'variant:objective:MODEL_SUMMARY' },
    { kind: 'variant', id: 'variant:child:RETURNED' }
  ] };
  assert.deepEqual(visibleOutcomeIds(scene, ['MODEL_SUMMARY']), ['variant:objective:MODEL_SUMMARY']);
  assert.throws(() => visibleOutcomeIds(scene, ['RETURNED']), /undeclared/);
  assert.throws(() => visibleOutcomeIds(scene, []), /required/);
});

test('acceptance checks the terminal declarations of explicit owned continuations before live execution', async () => {
  const fixture = { observe: { subject: 'objective' }, expectedOutcome: 'RETURNED', expectedOutcomeScenarios: ['deterministic', 'model'] };
  const scenarios = ['objective', 'deterministic', 'model', 'foreign-child'].map(id => ({ id, owned: id !== 'foreign-child', versionPk: '1', definitionDigest: id + '-digest' }));
  const scene = (scenarioId, labels) => ({ capabilityId: 'objective', namespaceId: 'capabilities', scenarioId, scenarios,
    snapshotDigest: scenarioId + '-snapshot', nodes: labels.map(label => ({ kind: 'variant', id: `variant:${scenarioId}:${label}` })) });
  const root = scene('objective', ['DETERMINISTIC', 'MODEL_SUMMARY']), reads = [];
  const read = async id => { reads.push(id); return scene(id, ['RETURNED', 'REFUSED']); };
  assert.deepEqual((await verifyAcceptanceOutcomes(root, read, fixture)).map(d => d.scenarioId), fixture.expectedOutcomeScenarios);
  assert.deepEqual(reads, ['deterministic', 'model']);
  // Matching a successful label on a called capability is not sufficient.
  await assert.rejects(verifyAcceptanceOutcomes(root, read, { ...fixture, expectedOutcomeScenarios: ['foreign-child'] }),
    { code: 'ACCEPTANCE_FIXTURE_SCENARIO_UNDECLARED', classification: 'changed-input' });
  await assert.rejects(verifyAcceptanceOutcomes(root, async id => scene(id, ['REFUSED']), fixture),
    { code: 'ACCEPTANCE_FIXTURE_OUTCOME_UNDECLARED', classification: 'changed-input' });
  await assert.rejects(verifyAcceptanceOutcomes(root, async id => ({ ...scene(id, ['RETURNED']), scenarios: scenarios.map(s => ({ ...s, versionPk: '2' })) }), fixture),
    { code: 'DECLARATION_SNAPSHOT_CHANGED', classification: 'changed-input' });
  await assert.rejects(verifyAcceptanceOutcomes(root, read, { ...fixture, expectedOutcomeScenarios: [] }), /nonempty unique list/);
  // A single-scenario fixture retains the original declaration requirement.
  const single = { observe: fixture.observe, expectedOutcome: 'RETURNED' };
  assert.equal((await verifyAcceptanceOutcomes(scene('objective', ['RETURNED']), read, single)).length, 1);
  await assert.rejects(verifyAcceptanceOutcomes(root, read, single), { code: 'ACCEPTANCE_FIXTURE_OUTCOME_UNDECLARED' });
});

test('deployed download acceptance passes the loaded catalogue to the verifier', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-catalog-gate-'));
  try {
    const file = path.join(directory, 'desktop-catalog.json'), expected = { schema: 'catalogue-fixture', version: 'qualified' };
    await fs.writeFile(file, JSON.stringify(expected));
    assert.equal(await verifyDesktopDownloads('https://fixture.invalid', file, async (origin, actual) => {
      assert.equal(origin, 'https://fixture.invalid'); assert.deepEqual(actual, expected); return 'verified';
    }), 'verified');
    await assert.rejects(verifyDesktopDownloads('https://fixture.invalid', file, async (_, actual) => {
      assert.deepEqual(actual, { ...expected, version: 'wrong' });
    }), /qualified/);
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});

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
// Release 38836666501 recorded a 502 PROCEDURE_RETRIEVAL_FAILED provider inspection
// as '502 !== 200 [product]'.
test('a failed deployed read keeps the host code and is classified only from it', () => {
  const inspection = '/api/circuit/v1/provider-inspection';
  assert.deepEqual({ ...readFailure(inspection, 502, 'PROCEDURE_RETRIEVAL_FAILED') }, { classification: 'dependency-unavailable', code: 'PROCEDURE_RETRIEVAL_FAILED' });
  assert.equal(readFailure(inspection, 502, 'PROCEDURE_RETRIEVAL_FAILED').message, `PROCEDURE_RETRIEVAL_FAILED: ${inspection} returned HTTP 502; expected 200`);
  assert.equal(readFailure(inspection, 502, 'CIRCUIT_READER_UNAVAILABLE').classification, 'unclassified');
  assert.equal(readFailure(inspection, 503).code, 'HTTP_503');
  assert.equal(readFailure(inspection, 503).classification, 'unclassified');
  assert.equal(readFailure(inspection, 404, 'CAPABILITY_NOT_FOUND').classification, 'product');
  assert.equal(readFailure(inspection, 502, 'not a code <script>').code, 'HTTP_502');
});
test('release reads use a declared read fixture that is not the Observe capability', () => {
  for (const key of ['capabilityId', 'namespaceId', 'scenarioId']) assert.match(config.readFixture[key], /^[a-z][a-z0-9:-]+$/, key);
  assert.notEqual(config.readFixture.capabilityId, config.observe.subject);
});
