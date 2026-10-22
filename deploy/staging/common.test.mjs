import test from 'node:test';
import assert from 'node:assert/strict';
import { run, operationName, readFailure, config } from './common.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { verifyDesktopDownloads, verifyAcceptanceOutcomes, verifyReadFixture, verifyEstateReaders } from './accept.mjs';
import { visibleOutcomeIds } from '../../tools/live-circuit/acceptance-scene.mjs';
import { verifySequenceIntervals } from '../../tools/live-circuit/acceptance-sequences.mjs';
import { readerFixture } from '../../live-circuit/circuit/estate-reader-fixture.mjs';
import { createEstateService } from '../../live-circuit/circuit/estate-reader-service.mjs';
import { telemetryQuery, telemetryObserved } from './verify-observability.mjs';

test('replay sequences bind recorded occurrences across loops and interleaved roots', () => {
  const deck = { edges: [{ id: 'A-B', kind: 'sequence', from: 'A', to: 'B' }], observationMap: {
    bindings: ['A', 'B'].map(nodeId => ({ nodeId, semanticAddress: nodeId, altitude: 'mechanic' })),
    flowPolicy: { admittedDispositions: ['admitted'] } } };
  const graph = { cells: ['A', 'B'].map(id => ({ cellId: id, semanticAddress: id, altitude: 'mechanic' })),
    edges: [{ edgeId: 'edge', kind: 'sequence', from: { cellId: 'A' }, to: { cellId: 'B' } }] };
  function fixture() {
    const run = { graph, events: [] }, intervals = [];
    return { run, intervals,
      cell(nodeId, root, occurrence, from, to) {
        const fact = { cellId: nodeId, cellExecutionId: `${root}:${nodeId}:${occurrence}`, rootExecutionId: root };
        const record = { payload: fact }; run.events.push({ record }); intervals.push({ nodeId, fact, record, from, to });
      },
      edge(root, occurrence) { run.events.push({ record: { payload: { testimonyType: 'edge-execution-testimony.v1', edgeId: 'edge',
        sourceCellExecutionId: `${root}:A:${occurrence}`, destinationCellId: 'B', semanticAddress: 'B', admissionDisposition: 'admitted' } } }); },
      verify() { return verifySequenceIntervals(deck, run, intervals); } };
  }
  const repeated = fixture();
  for (let n = 1; n <= 2; n++) { repeated.cell('A', 'root', n, n * 10, n * 10 + 1); repeated.edge('root', n); repeated.cell('B', 'root', n, n * 10 + 2, n * 10 + 3); }
  assert.equal(repeated.verify().sequenceChecks, 2);
  repeated.intervals.at(-1).from = 20.5;
  assert.throws(() => repeated.verify(), /Sequential operations overlap/);
  const interleaved = fixture();
  interleaved.cell('A', 'one', 1, 0, 1); interleaved.edge('one', 1);
  interleaved.cell('A', 'two', 1, 0.5, 2); interleaved.edge('two', 1);
  interleaved.cell('B', 'two', 1, 3, 4); interleaved.cell('B', 'one', 1, 2, 5);
  assert.equal(interleaved.verify().sequenceChecks, 2, 'Distinct roots must not be paired by array position');
  const missing = fixture(); missing.cell('A', 'root', 1, 0, 1); missing.edge('root', 1);
  assert.throws(() => missing.verify(), /destination has no own operation receipt/);
  missing.edge('root', 1); assert.throws(() => missing.verify(), /occurrence is ambiguous/);
  const foreign = fixture(); foreign.cell('A', 'root', 1, 0, 1); foreign.edge('different-root', 1);
  assert.throws(() => foreign.verify(), /no own source receipt/);
  const unvisited = fixture(); unvisited.cell('A', 'root', 1, 0, 1);
  assert.equal(unvisited.verify().sequenceScope, 'no-recorded-sequence-admissions');
  assert.equal(verifySequenceIntervals({ ...deck, edges: [] }, unvisited.run, unvisited.intervals).sequenceScope, 'no-declared-sequence-edges');
});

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
  await assert.rejects(verifyAcceptanceOutcomes(root, read, { ...fixture, expectedVisibleOutcomes: ['CONTINUE', 'STOP'] }),
    { code: 'ACCEPTANCE_FIXTURE_VISIBLE_OUTCOME_UNDECLARED', classification: 'changed-input' });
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

test('Azure telemetry acceptance requires both reader outcomes and metrics from the exact release', () => {
  const query = telemetryQuery('composite-qualified-1');
  assert.match(query, /AppVersion == 'composite-qualified-1'/);
  assert.match(query, /Name == 'circuit.capability-details'/);
  assert.throws(() => telemetryQuery("bad' or true"));
  const columns = [{ name: 'signal' }, { name: 'value' }];
  const rows = [['successful-reads', 1], ['failed-reads', 1], ['metrics', 1]];
  assert(telemetryObserved({ tables: [{ columns, rows }] }));
  for (let missing = 0; missing < 3; missing++)
    assert(!telemetryObserved({ tables: [{ columns, rows: rows.filter((_, i) => i !== missing) }] }));
  assert(!telemetryObserved({ tables: [{ columns, rows: rows.map(([name]) => [name, 0]) }] }));
  assert(!telemetryObserved({}));
});

test('smoke proves the configured small capability and requires its unknown-capability refusal', async () => {
  const calls = [], fixture = config.readFixture;
  const details = { contractId: 'capability-details.v1', status: 'READ', capabilityId: fixture.capabilityId,
    sets: { capability_navigation: [{ row_kind: 'POLICY', state: 'RESOLVED' }] } };
  const json = async url => { calls.push(new URL(url)); return details; };
  const unknown = async route => { calls.push(new URL(route, config.origin)); return Response.json({ error: 'CAPABILITY_NOT_FOUND' }, { status: 404 }); };
  assert.equal((await verifyReadFixture(json, unknown)).capabilityId, fixture.capabilityId);
  assert.deepEqual(calls.map(url => url.pathname), Array(2).fill('/api/circuit/v1/capability-details'));
  assert.deepEqual(Object.fromEntries(calls[0].searchParams), { capabilityId: fixture.capabilityId, namespaceId: fixture.namespaceId });
  assert.equal(calls[1].searchParams.get('capabilityId'), 'no-such-capability-for-details');
  await assert.rejects(verifyReadFixture(json, async () => Response.json({})), /200 !== 404/);
  await assert.rejects(verifyReadFixture(async () => ({ ...details, capabilityId: config.observe.subject }), unknown), { code: 'ERR_ASSERTION' });
  details.sets.capability_navigation.push({ row_kind: 'COVERAGE' });
  await assert.rejects(verifyReadFixture(json, unknown), /No coverage violations/);
  const failure = readFailure('/api/circuit/v1/capability-details', 502, 'PROCEDURE_RETRIEVAL_FAILED');
  await assert.rejects(verifyReadFixture(async () => { throw failure; }, unknown), error => error === failure);
});

test('explicit Estate diagnostic retains all five reader identities and fails on malformed or unavailable reads', async () => {
  const fixture = readerFixture(), origin = 'https://fixture.invalid', now = () => Date.parse('2026-10-14T12:06:00Z');
  const service = createEstateService({ getConnection: () => ({ endpoint: origin, token: 'fixture-session' }), request: fixture.request, now });
  const json = async url => new URL(url).pathname.endsWith('/session')
    ? { principalId: fixture.state.principalId } : service.handle(new URL(url));
  const result = await verifyEstateReaders(json, { origin, now });
  assert.equal(result.capabilities, 3);
  assert.equal(result.partial, true);
  assert.deepEqual(Object.keys(result.reads).sort(), ['activity', 'coverage', 'provenance', 'revision', 'topology']);
  assert.equal(new Set(Object.values(result.reads).map(read => read.runId)).size, 5);
  assert.equal(fixture.calls.filter(call => call.options.method === 'POST').length, 5);
  fixture.state.malformed = true;
  await assert.rejects(verifyEstateReaders(json, { origin, now }), /ESTATE_READ_UNQUALIFIED/);
  const failure = readFailure('/api/circuit/v1/estate-execution/snapshot', 502, 'ESTATE_READ_UNQUALIFIED');
  let requests = 0;
  await assert.rejects(verifyEstateReaders(async url => {
    if (new URL(url).pathname.endsWith('/snapshot')) { requests++; throw failure; }
    return json(url);
  }, { origin, now }), error => error === failure && error.classification === 'unclassified');
  assert.equal(requests, 1, 'A failed aggregate read is not retried or converted into success');
});
