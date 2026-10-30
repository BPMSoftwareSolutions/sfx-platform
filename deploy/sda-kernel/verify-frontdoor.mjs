// The frontdoor serves only what its authorities declare. A stub kernel speaks
// both declared protocols: it reads the authorities for the loader, answers the
// eligibility read, observes runs and records capture calls. No database,
// identity host or installed kernel takes part.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { createFrontdoor, createTransport, fill } from './frontdoor.mjs';

const estate = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-frontdoor-'));
const kernel = path.join(estate, 'kernel.mjs'), captureLog = path.join(estate, 'capture.ndjson'), authorityFile = path.join(estate, 'authorities.json');
const readLog = path.join(estate, 'reads.ndjson');
fs.writeFileSync(kernel, `import fs from 'node:fs';
const language = process.argv[process.argv.indexOf('--language') + 1], resident = process.argv.includes('--resident-envelopes');
const authorities = JSON.parse(fs.readFileSync(${JSON.stringify(authorityFile)}, 'utf8'));
const eligibility = { 'fixture-all': [['csharp', 'node', 'python'], false], 'fixture-csharp': [['csharp'], false], 'fixture-nested': [['csharp', 'node', 'python'], true],
  'fixture-exit-after-result': [['csharp', 'node', 'python'], false], 'fixture-large': [['csharp', 'node', 'python'], false],
  'fixture-trailing': [['csharp', 'node', 'python'], false], 'fixture-chatty': [['csharp', 'node', 'python'], false], 'fixture-slow': [['csharp', 'node', 'python'], false],
  'fixture-facts': [['csharp', 'node', 'python'], false], 'apply-declared-change': [['csharp'], true],
  'register-run-evidence': [['csharp', 'node', 'python'], false], 'append-run-trace-chunks': [['csharp', 'node', 'python'], false],
  'complete-run-evidence': [['csharp', 'node', 'python'], false], 'read-live-scenario-circuit': [['csharp', 'node', 'python'], false] };
function answer({ operation, request }) {
  if (operation === 'list') return [{ capabilityId: 'fixture-all', language }];
  if (request.subject === 'analysis-read-selected-definition') return { rows: [{ body: JSON.stringify({ semantics: authorities[request.input.declared_id] }) }] };
  if (request.subject === 'read-capability-delivery-languages') {
    const known = eligibility[request.input.capabilityId];
    return { contractId: 'capability-delivery-languages.v1', status: known ? 'READ' : 'NOT_FOUND', capabilityId: request.input.capabilityId,
      languages: known?.[0] ?? [], nestedDispatch: known?.[1] ?? false, dispatchPlatforms: known?.[1] ? ['generic-capability-invocation.v1'] : [], language };
  }
  if (['register-run-evidence', 'append-run-trace-chunks', 'complete-run-evidence', 'apply-declared-change'].includes(request.subject)) {
    fs.appendFileSync(${JSON.stringify(captureLog)}, JSON.stringify({ subject: request.subject, input: request.input, language }) + '\\n');
    if (request.subject === 'apply-declared-change') return { contractId: 'declared-change-receipt.v1', changeKind: request.input.changeKind, disposition: 'COMMITTED' };
    return { status: request.subject === 'register-run-evidence' ? 'REGISTERED' : request.subject === 'complete-run-evidence' ? 'COMPLETED' : 'APPENDED' };
  }
  if (request.subject === 'read-live-scenario-circuit') {
    fs.appendFileSync(${JSON.stringify(readLog)}, JSON.stringify(request.input.payload.capabilityId) + '\\n');
    if (request.input.payload.capabilityId === 'fixture-mismatch') return { contractId: 'another-contract.v1' };
    return { contractId: 'live-scenario-circuit.v1', payload: request.input.payload, language };
  }
  if (request.verb === 'observe') {
    const observe = record => process.stderr.write('SFX_OBSERVATION ' + JSON.stringify(record) + '\\n');
    if (request.subject === 'fixture-facts') {
      observe({ observationType: 'execution-ingress-capture.v1', kind: 'admission', rootExecutionId: 'root-1', surface: 'process', receiptRef: null, occurredAt: '2026-10-30T00:00:01.000Z' });
      observe({ observationType: 'execution-graph-captured.v1', kind: 'activity', rootExecutionId: 'root-1', graphId: 'graph:fixture-facts', canonicalGraphDigest: 'digest-root' });
      observe({ observationType: 'nested-capability-invocation.v1', kind: 'admission', rootExecutionId: 'root-2', parentRootExecutionId: 'root-1', capabilityId: 'fixture-child', occurredAt: '2026-10-30T00:00:02.000Z' });
      observe({ observationType: 'execution-graph-captured.v1', kind: 'activity', rootExecutionId: 'root-2', graphId: 'graph:fixture-child', canonicalGraphDigest: 'digest-child' });
      observe({ observationType: 'fixture.returned', kind: 'return', rootExecutionId: 'root-1', occurredAt: '2026-10-30T00:00:03.000Z' });
      observe({ observationType: 'fixture.unrooted', kind: 'return' });
    }
    for (const step of [1, 2]) observe({ observationType: 'fixture.observed', step, subject: request.subject });
    process.stderr.write('a native diagnostic line\\n');
    return { contractId: 'fixture-output.v1', subject: request.subject, input: request.input, language, kernelPid: process.pid,
      ...(request.subject === 'fixture-large' ? { padding: 'x'.repeat(8192) } : {}) };
  }
  return { code: 'FIXTURE_UNKNOWN' };
}
if (resident) {
  let buffer = '';
  process.stdin.on('data', chunk => {
    buffer += chunk;
    for (let index; (index = buffer.indexOf('\\n')) >= 0;) {
      const envelope = JSON.parse(buffer.slice(0, index)); buffer = buffer.slice(index + 1);
      const outcome = answer(envelope);
      // This kernel exits right after its result line, inside the host's stderr drain.
      const exit = envelope.request.subject === 'fixture-exit-after-result' ? () => process.exit(0) : undefined;
      const result = () => process.stdout.write(JSON.stringify({ disposition: 'terminated', outcome: { result: { outcome, cellTestimony: [] } } }) + '\\n', exit);
      // This kernel answers late, so the next envelope waits behind it.
      if (envelope.request.subject === 'fixture-slow') { setTimeout(result, 1200); continue; }
      result();
      // This kernel writes two more observations right behind its result line,
      // so the host reads them after the result: the race the drain closes.
      if (envelope.request.subject === 'fixture-trailing') for (const step of [3, 4])
        process.stderr.write('SFX_OBSERVATION ' + JSON.stringify({ observationType: 'fixture.trailing', step }) + '\\n');
      // This kernel never stops writing to stderr after its result line.
      if (envelope.request.subject === 'fixture-chatty')
        setInterval(() => process.stderr.write('SFX_OBSERVATION ' + JSON.stringify({ observationType: 'fixture.chatty' }) + '\\n'), 5);
    }
  });
} else {
  let text = '';
  process.stdin.on('data', chunk => { text += chunk; });
  process.stdin.on('end', () => process.stdout.write(JSON.stringify(answer(JSON.parse(text)))));
}
`);
const run = { operationId: 'admit-run', method: 'POST', path: '/runs', callers: ['machine', 'user'], input: '$body',
  resolves: { kind: 'admission', idempotency: { header: 'idempotency-key', scope: 'caller', conflict: 'refuse' } } };
const views = ['state', 'events', 'stream', 'output', 'delivery', 'graph'].map(view => ({ operationId: 'run-' + view, method: 'GET',
  path: view === 'state' ? '/runs/{runId}' : view === 'stream' ? '/runs/{runId}/events/stream' : `/runs/{runId}/${view}`, callers: ['machine', 'user'],
  resolves: { kind: 'run', view }, input: { runId: '$path.runId', after: '$query.after', limit: '$query.limit', rootExecutionId: '$query.rootExecutionId' } }));
const authorities = {
  'sidefx-api-interface.v1': { prefix: '/sfx/v1', admissionAuthority: 'sidefx:authorities/sidefx-api-admission.v1',
    callers: { machine: { scheme: 'bearer', runVisibility: 'all-runs' },
      user: { scheme: 'session', provider: 'identity-host', carriers: ['cookie:__Host-sfx-session', 'bearer'], runVisibility: 'own-runs', cookieWrites: 'same-origin-json',
        sessionRecheckMilliseconds: 250 } },
    limits: { requestByteCap: 4096, outputByteCap: 1048576, readTimeoutMilliseconds: 20000, readCache: { maximumEntries: 2, maximumBytes: 1048576 } },
    operations: [run, ...views,
      { operationId: 'read-retained-run', method: 'GET', path: '/retained-runs/{runId}', callers: ['user'], resolves: { kind: 'capability', capabilityId: 'read-run-evidence' }, input: { principalId: '$caller.principalId', runId: '$path.runId' } },
      { operationId: 'read-circuit-catalog', method: 'GET', path: '/circuits', callers: ['machine', 'user'], resolves: { kind: 'command', operation: 'list', request: { object: 'capability', verb: 'list' } } },
      { operationId: 'read-circuit-scenario', method: 'GET', path: '/circuits/{capabilityId}/scenario', callers: ['machine', 'user'],
        resolves: { kind: 'capability', capabilityId: 'read-live-scenario-circuit', outputContractId: 'live-scenario-circuit.v1' }, cache: { ttlMilliseconds: 60000, refresh: '$query.refresh' },
        telemetry: 'circuit.scenario',
        input: { contractId: 'live-scenario-circuit-request.v1', payload: { capabilityId: '$path.capabilityId', namespaceId: '$query.namespaceId', scenarioId: '$query.scenarioId' } } }] },
  'sidefx-api-admission.v1': {
    submission: { object: 'capability', operation: 'observe', members: ['object', 'operation', 'subject', 'namespace', 'input', 'target'], defaultNamespace: 'sidefx:capabilities' },
    languageSelection: { rule: 'first-eligible', preference: ['node', 'python', 'csharp'], eligibilityCapabilityId: 'read-capability-delivery-languages',
      eligibilityLanguage: 'csharp', eligibilityTtlMilliseconds: 600000, explicitTarget: 'admitted-when-eligible',
      nestedDispatch: 'first-eligible-of-nested-preference', nestedDispatchPreference: ['csharp', 'node', 'python'] },
    deliveries: { csharp: { delivery: 'k-csharp', mode: 'one-shot' }, node: { delivery: 'k-node', mode: 'resident' }, python: { delivery: 'k-python', mode: 'resident' } },
    modes: { 'one-shot': { protocol: 'one-shot-stdin', arguments: { replace: { '--resident-envelopes': '--stdin-envelope' }, ensure: ['--json'] }, environment: {} },
      resident: { protocol: 'resident-lines', arguments: { replace: { '--stdin-envelope': '--resident-envelopes' }, ensure: ['--json'] }, environment: { SIDEFX_OBSERVE: '1' }, resultDrainMilliseconds: 25 } },
    envelope: { deliveryType: 'sfx-command-delivery.v1', observe: { operation: 'observe', verb: 'observe', inputType: 'json', observationAltitudes: ['scenario'] },
      invoke: { operation: 'invoke', verb: 'invoke', inputType: 'json' }, observationLinePrefix: 'SFX_OBSERVATION ', observationKindMember: 'observationType',
      residentOutput: { path: ['outcome', 'result'], unwrapWhenMember: ['cellTestimony', 'edgeTestimony'], unwrapPath: ['outcome'] },
      graphRecordKind: 'execution-graph-captured.v1', graphRootMember: 'rootExecutionId' },
    capture: { scope: 'every-admitted-run-of-a-user', mode: 'asynchronous', register: 'register-run-evidence', append: 'append-run-trace-chunks', complete: 'complete-run-evidence',
      chunkRecordLimit: 2, chunksPerAppend: 2, codec: { compression: 'brotli', quality: 4, encoding: 'base64', digest: 'sha256-of-compressed' }, eventIdentity: 'urn:sda-api:run-event:{runId}:{cursor}',
      facts: { kinds: ['admission', 'return', 'failure', 'correlation', 'interaction', 'gap'], kindMember: 'kind', rootMember: 'rootExecutionId',
        members: { rootExecutionId: 200, parentRootExecutionId: 200, invokingCellId: 200, invokingCellExecutionId: 200, capabilityId: 400, admissionRef: 400, authorityRevision: 100, correlationRef: 400 },
        rootAdmissionRecordKind: 'execution-ingress-capture.v1', occurredAtMembers: ['occurredAt', 'observedAt'],
        ingressMembers: ['surface', 'receiptRef', 'authenticatedClientRef', 'classification', 'classificationBasis', 'callerSuppliedLabel'], batchLimit: 2,
        change: { capabilityId: 'apply-declared-change', changeKind: 'execution-fact-ingestion', contractId: 'execution-fact-ingestion-change.v1',
          source: { sourceId: 'sfx-frontdoor-v1', label: 'Frontdoor admissions and outcomes', state: 'partial' }, verificationCapabilityId: 'read-estate-execution-coverage',
          preflight: { input: {}, expected: { status: 'READ' } }, route: { resolvedDisposition: 'RETURNED' } } } },
    liveWindow: { runs: 64, eventsPerRun: 2000 }, limits: { runTimeoutMilliseconds: 4000, requestByteCap: 4096, outputByteCap: 4096 } } };
// A second pair declares a window of two runs, three events and a 2 s run limit.
const admissionRows = authorities['sidefx-api-admission.v1'];
authorities['sidefx-api-interface-small.v1'] = { ...authorities['sidefx-api-interface.v1'], admissionAuthority: 'sidefx:authorities/sidefx-api-admission-small.v1' };
authorities['sidefx-api-admission-small.v1'] = { ...admissionRows, liveWindow: { runs: 2, eventsPerRun: 3 }, limits: { ...admissionRows.limits, runTimeoutMilliseconds: 2000 } };
fs.writeFileSync(authorityFile, JSON.stringify(authorities));
const delivery = language => ({ type: 'process', command: process.execPath, cwd: os.tmpdir(), args: [kernel, '--stdin-envelope', '--language', language] });
const deliveries = { boot: delivery('boot'), 'k-csharp': delivery('csharp'), 'k-node': delivery('node'), 'k-python': delivery('python') };
const boot = { authority: { namespace: 'sidefx:authorities', id: 'sidefx-api-interface.v1' }, loader: { capabilityId: 'analysis-read-selected-definition', namespace: 'sidefx:capabilities',
  delivery: 'boot', mode: { protocol: 'one-shot-stdin', arguments: { ensure: ['--json'] } }, envelope: { deliveryType: 'sfx-command-delivery.v1', operation: 'invoke', verb: 'invoke', inputType: 'json' },
  timeoutMilliseconds: 20000, refreshMilliseconds: 300000 } };
const principals = { 'user-token': { principalId: 'principal-1', sessionId: 'session-1' }, 'other-token': { principalId: 'principal-2', sessionId: 'session-2' },
  'revoked-token': { principalId: 'principal-3', sessionId: 'session-3' }, 'brief-token': { principalId: 'principal-4', sessionId: 'session-4' } };
// The identity host's answers: a revoked session ends at once, the brief one at its expiry.
const revoked = new Set(), lasting = new Date(Date.now() + 86400000).toISOString();
let briefUntil = 0;
const sessions = async token => {
  if (!principals[token] || revoked.has(token) || token === 'brief-token' && Date.now() >= briefUntil)
    throw Object.assign(new Error('SESSION_ENDED'), { status: 401, code: 'SESSION_ENDED' });
  return { ...principals[token], expiresAt: token === 'brief-token' ? new Date(briefUntil).toISOString() : lasting };
};
// The telemetry the frontdoor reports: each span's name and failure code.
const spans = [], telemetry = { start: name => ({ end: failure => spans.push([name, failure?.code ?? null]) }) };
const started = async interfaceId => {
  const host = createFrontdoor({ boot: { ...boot, authority: { ...boot.authority, id: interfaceId } }, deliveries: () => deliveries, machineToken: 'machine-token', writerId: 'fixture-writer',
    sessions, telemetry });
  await new Promise(resolve => host.server.listen(0, '127.0.0.1', resolve));
  return host;
};
const frontdoor = await started('sidefx-api-interface.v1'), small = await started('sidefx-api-interface-small.v1');
const base = `http://127.0.0.1:${frontdoor.server.address().port}`, smallBase = `http://127.0.0.1:${small.server.address().port}`;
const call = async (route, { token, body, method = body ? 'POST' : 'GET', headers = {}, at = base } = {}) => {
  const response = await fetch(at + route, { method, headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await response.text();
  return { status: response.status, body: response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
};
const finished = async (runId, token, at = base) => {
  for (let i = 0; i < 200; i++) {
    const { body } = await call('/sfx/v1/runs/' + runId, { token, at });
    if (body.state === 'completed' || body.state === 'failed') return body;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('RUN_DID_NOT_FINISH');
};
const observe = (subject, extra = {}) => ({ object: 'capability', operation: 'observe', subject, input: { greeting: 'hello' }, ...extra });
try {
  assert.deepEqual(fill({ a: '$path.id', b: { c: '$query.c', d: '$query.missing' }, e: 'literal', f: ['$query.c', '$query.none'] },
    { path: { id: 'x' }, query: { c: 'y' } }), { a: 'x', b: { c: 'y' }, e: 'literal', f: ['y'] }, 'Templates name request values and omit absent ones');
  assert.equal((await call('/frontdoor/ready')).status, 200);
  assert.equal((await call('/sfx/v1/runs/none')).status, 401, 'An unauthenticated caller is refused');
  assert.equal((await call('/sfx/v1/runs/none', { token: 'not-a-session' })).status, 401, 'An ended session is refused');
  assert.equal((await call('/sfx/v1/retained-runs/none', { token: 'machine-token' })).status, 403, 'A machine caller is refused where only users are declared');
  assert.equal((await call('/sfx/v1/undeclared', { token: 'user-token' })).status, 404);
  assert.equal((await call('/sfx/v1/runs', { token: 'user-token' })).status, 405);
  assert.equal((await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all', { extra: 1 }) })).status, 400, 'Undeclared submission members are refused');

  const first = await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all') });
  assert.equal(first.status, 202);
  assert.deepEqual([first.body.delivery.language, first.body.delivery.delivery, first.body.delivery.mode], ['node', 'k-node', 'resident'], 'The first eligible language of the preference');
  const state = await finished(first.body.runId, 'user-token');
  assert.equal(state.state, 'completed'); assert.equal(state.output.available, true);
  const page = (await call(`/sfx/v1/runs/${first.body.runId}/events?after=0`, { token: 'user-token' })).body;
  assert.deepEqual(page.events.map(event => event.kind), ['run.admitted', 'run.started', 'fixture.observed', 'fixture.observed', 'run.exited']);
  assert.deepEqual(page.events.map(event => event.cursor), [1, 2, 3, 4, 5]); assert.equal(page.terminal, true);
  assert.equal(page.events[2].eventId, `urn:sda-api:run-event:${first.body.runId}:3`, 'The declared event identity');
  const output = (await call(`/sfx/v1/runs/${first.body.runId}/output`, { token: 'user-token' })).body;
  assert.deepEqual([output.contractId, output.language, output.input.greeting], ['fixture-output.v1', 'node', 'hello'], 'The resident output is unwrapped as declared');
  const second = await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all') });
  await finished(second.body.runId, 'user-token');
  const secondOutput = (await call(`/sfx/v1/runs/${second.body.runId}/output`, { token: 'user-token' })).body;
  assert.equal(secondOutput.kernelPid, output.kernelPid, 'One resident kernel serves every node run');

  const [exiting, following] = [await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-exit-after-result') }),
    await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all') })];
  assert.equal((await finished(exiting.body.runId, 'user-token')).state, 'completed', 'A result read before the kernel exits completes its run');
  await finished(following.body.runId, 'user-token');
  const exitedOutput = (await call(`/sfx/v1/runs/${exiting.body.runId}/output`, { token: 'user-token' })).body;
  const followingOutput = (await call(`/sfx/v1/runs/${following.body.runId}/output`, { token: 'user-token' })).body;
  assert.equal(exitedOutput.subject, 'fixture-exit-after-result');
  assert.equal(followingOutput.subject, 'fixture-all', 'A drain that outlives its kernel never settles the next envelope');
  assert.notEqual(followingOutput.kernelPid, exitedOutput.kernelPid, 'The next envelope boots a fresh kernel');
  const [trailing, after] = [await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-trailing') }),
    await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all') })];
  await finished(trailing.body.runId, 'user-token'); await finished(after.body.runId, 'user-token');
  const kinds = async runId => (await call(`/sfx/v1/runs/${runId}/events?after=0`, { token: 'user-token' })).body.events.map(event => event.kind);
  assert.equal((await kinds(trailing.body.runId)).filter(kind => kind === 'fixture.trailing').length, 2, 'Observations written after the result line stay with their run');
  assert(!(await kinds(after.body.runId)).includes('fixture.trailing'), 'and never reach the next run');
  assert.equal((await call('/sfx/v1/runs/%E0%A4%A', { token: 'user-token' })).status, 400, 'A malformed path is a bad request');
  const [chatty, quiet] = [await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-chatty') }),
    await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all') })];
  assert.equal((await finished(chatty.body.runId, 'user-token')).state, 'completed', 'A result is kept when the drain deadline passes');
  await finished(quiet.body.runId, 'user-token');
  assert(!(await kinds(quiet.body.runId)).includes('fixture.chatty'), 'The drained kernel is retired, so none of its lines reaches the next run');
  assert.notEqual((await call(`/sfx/v1/runs/${quiet.body.runId}/output`, { token: 'user-token' })).body.kernelPid,
    (await call(`/sfx/v1/runs/${chatty.body.runId}/output`, { token: 'user-token' })).body.kernelPid, 'The next envelope boots a fresh kernel');
  const cookieWrite = (origin, type) => fetch(base + '/sfx/v1/runs', { method: 'POST', body: JSON.stringify(observe('fixture-all')),
    headers: { cookie: '__Host-sfx-session=user-token', 'content-type': type, ...(origin ? { origin } : {}) } });
  assert.equal((await cookieWrite('http://elsewhere.example', 'application/json')).status, 403, 'A cross-origin cookie write is refused');
  assert.equal((await cookieWrite(base, 'text/plain')).status, 403, 'A cookie write must be JSON');
  assert.equal((await cookieWrite(null, 'application/json')).status, 403, 'A cookie write must name its origin');
  assert.equal((await cookieWrite(base, 'application/json')).status, 202, 'A same-origin JSON cookie write is admitted');
  const large = await finished((await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-large') })).body.runId, 'user-token');
  assert.deepEqual([large.state, large.failure.code, large.output.available], ['failed', 'OUTPUT_TOO_LARGE', false], 'The declared output bound holds for runs');
  const largeOneShot = await finished((await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-large', { target: 'csharp' }) })).body.runId, 'user-token');
  assert.deepEqual([largeOneShot.state, largeOneShot.failure.code], ['failed', 'OUTPUT_TOO_LARGE'], 'and a kernel that writes past it is stopped, not buffered');

  const csharp = await Promise.all([1, 2].map(() => call('/sfx/v1/runs', { token: 'machine-token', body: observe('fixture-csharp') })));
  assert(csharp.every(admitted => admitted.body.delivery.language === 'csharp' && admitted.body.delivery.mode === 'one-shot'));
  const pids = [];
  for (const admitted of csharp) { await finished(admitted.body.runId, 'machine-token'); pids.push((await call(`/sfx/v1/runs/${admitted.body.runId}/output`, { token: 'machine-token' })).body.kernelPid); }
  assert.notEqual(pids[0], pids[1], 'One C# kernel per envelope');
  assert.equal((await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-nested') })).body.delivery.language, 'csharp', 'Nested dispatch selects the nested preference');
  assert.equal((await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all', { target: 'python' }) })).body.delivery.language, 'python', 'An eligible target is admitted');
  assert.equal((await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-csharp', { target: 'node' }) })).status, 409, 'An ineligible target is refused');
  assert.equal((await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-unknown') })).status, 404);
  const keyed = (token, subject = 'fixture-all') => call('/sfx/v1/runs', { token, body: observe(subject), headers: { 'idempotency-key': 'retry-1' } });
  const retried = await Promise.all([keyed('user-token'), keyed('user-token')]);
  assert.equal(retried[0].body.runId, retried[1].body.runId, 'Concurrent retries of one key share the run it admitted');
  assert.equal(retried.filter(response => response.body.replayed).length, 1);
  assert.equal((await keyed('user-token')).body.runId, retried[0].body.runId, 'A later retry returns the same run');
  assert.equal((await keyed('user-token', 'fixture-csharp')).status, 409, 'The key is refused for a different submission');
  assert.notEqual((await keyed('other-token')).body.runId, retried[0].body.runId, 'Keys are scoped to their caller');
  assert.equal((await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all'), headers: { 'idempotency-key': 'k'.repeat(129) } })).status, 400, 'An overlong key is refused');
  const installed = deliveries['k-python']; delete deliveries['k-python'];
  const missing = await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all', { target: 'python' }) });
  const refused = await finished(missing.body.runId, 'user-token');
  assert.deepEqual([refused.state, refused.failure.code], ['failed', 'FRONTDOOR_DELIVERY_NOT_INSTALLED'], 'A delivery that cannot start fails its run');
  assert.equal((await call('/frontdoor/ready')).status, 200, 'and the frontdoor keeps serving');
  deliveries['k-python'] = installed;

  assert.equal((await call('/sfx/v1/runs/' + first.body.runId, { token: 'other-token' })).status, 404, 'Users see only their own runs');
  assert.equal((await call('/sfx/v1/runs/' + first.body.runId, { token: 'machine-token' })).status, 200, 'Machine callers see every run');
  const delivered = (await call(`/sfx/v1/runs/${first.body.runId}/delivery`, { token: 'user-token' })).body;
  assert.deepEqual(delivered.eligibility.languages, ['csharp', 'node', 'python']);
  const stream = (await call(`/sfx/v1/runs/${first.body.runId}/events/stream?after=3`, { token: 'user-token' })).body;
  assert.deepEqual([...stream.matchAll(/^event: (.+)$/gm)].map(match => match[1]), ['fixture.observed', 'run.exited', 'end']);
  // A session caller's stream ends with its session, before its run does.
  const slowFor = async token => (await call('/sfx/v1/runs', { token, body: observe('fixture-slow') })).body.runId;
  const revokedRun = await slowFor('revoked-token');
  setTimeout(() => revoked.add('revoked-token'), 300);
  const revokedStream = (await call(`/sfx/v1/runs/${revokedRun}/events/stream?after=0`, { token: 'revoked-token' })).body;
  assert(revokedStream.includes('event: run.admitted') && !/^event: (run\.exited|end)$/m.test(revokedStream), 'A revoked session stops receiving its run at the declared recheck');
  briefUntil = Date.now() + 500;
  const briefRun = await slowFor('brief-token');
  const briefStream = (await call(`/sfx/v1/runs/${briefRun}/events/stream?after=0`, { token: 'brief-token' })).body;
  assert(briefStream.includes('event: run.admitted') && !/^event: (run\.exited|end)$/m.test(briefStream), 'and an expired one at its expiry');

  const scenario = await call('/sfx/v1/circuits/fixture-all/scenario?namespaceId=sidefx%3Acapabilities&scenarioId=', { token: 'user-token' });
  assert.equal(scenario.status, 200);
  assert.deepEqual(scenario.body.payload, { capabilityId: 'fixture-all', namespaceId: 'sidefx:capabilities' }, 'Path and query fill the declared request; empty values are omitted');
  const catalog = await call('/sfx/v1/circuits', { token: 'user-token' });
  assert.deepEqual(catalog.body, [{ capabilityId: 'fixture-all', language: 'node' }], 'A command operation runs on the first preferred language');
  // The declared read cache: hits within the time to live, one kernel call for
  // concurrent reads, the declared refresh, and the entry bound.
  const readsOf = id => (fs.existsSync(readLog) ? fs.readFileSync(readLog, 'utf8').trim().split('\n') : []).filter(line => JSON.parse(line) === id).length;
  const scene = (id, query = '') => call(`/sfx/v1/circuits/${id}/scenario${query}`, { token: 'user-token' });
  await scene('fixture-cache-a'); await scene('fixture-cache-a');
  assert.equal(readsOf('fixture-cache-a'), 1, 'A declared read is served from the cache within its time to live');
  await scene('fixture-cache-a', '?refresh=1');
  assert.equal(readsOf('fixture-cache-a'), 2, 'The declared refresh reads again');
  await Promise.all([scene('fixture-cache-b'), scene('fixture-cache-b')]);
  assert.equal(readsOf('fixture-cache-b'), 1, 'Concurrent reads of one request share one kernel call');
  await Promise.all([scene('fixture-cache-b', '?refresh=1'), scene('fixture-cache-b', '?refresh=1')]);
  assert.equal(readsOf('fixture-cache-b'), 2, 'and so do concurrent refreshes');
  await scene('fixture-cache-c'); await scene('fixture-cache-a');
  assert.equal(readsOf('fixture-cache-a'), 3, 'The entry bound evicts the oldest read');
  // A read that declares its telemetry name is measured under it, with its outcome.
  assert.equal((await scene('fixture-mismatch')).status, 422);
  const sceneSpans = spans.filter(([name]) => name === 'circuit.scenario');
  assert(sceneSpans.length >= 8 && sceneSpans.filter(([, code]) => code === null).length === sceneSpans.length - 1, 'Each declared read reports one span');
  assert.deepEqual(sceneSpans.at(-1), ['circuit.scenario', 'CAPABILITY_OUTPUT_CONTRACT_MISMATCH'], 'and a refused output reports its failure');
  assert(!spans.some(([name]) => name !== 'circuit.scenario'), 'An operation that declares no telemetry reports none');

  const factsRun = (await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-facts') })).body;
  await finished(factsRun.runId, 'user-token');
  assert.equal((await call(`/sfx/v1/runs/${factsRun.runId}/graph`, { token: 'user-token' })).body.graphId, 'graph:fixture-facts', 'The graph view serves the root graph the kernel emitted');
  assert.equal((await call(`/sfx/v1/runs/${factsRun.runId}/graph?rootExecutionId=root-2`, { token: 'user-token' })).body.graphId, 'graph:fixture-child', 'and a child graph by its root');
  assert.equal((await call(`/sfx/v1/runs/${first.body.runId}/graph`, { token: 'user-token' })).status, 409, 'A run without a graph record has no graph');

  let captured = [];
  const factCalls = () => captured.filter(entry => entry.subject === 'apply-declared-change' && entry.input.payload.facts.some(fact => fact.runId === factsRun.runId));
  for (let i = 0; i < 300 && (captured.filter(entry => entry.subject === 'complete-run-evidence').length < 2 || factCalls().length < 2); i++) {
    await new Promise(resolve => setTimeout(resolve, 50));
    captured = fs.existsSync(captureLog) ? fs.readFileSync(captureLog, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : [];
  }
  const ofRun = runId => captured.filter(entry => entry.input.runId === runId);
  const firstCapture = ofRun(first.body.runId);
  assert.deepEqual(firstCapture.map(entry => entry.subject), ['register-run-evidence', 'append-run-trace-chunks', 'append-run-trace-chunks', 'complete-run-evidence']);
  assert(firstCapture.every(entry => entry.language === 'node'), 'Capture runs on the eligible resident lane');
  assert.deepEqual([firstCapture[0].input.principalId, firstCapture[0].input.sessionId, firstCapture[0].input.writerId], ['principal-1', 'session-1', 'fixture-writer']);
  const replay = firstCapture.filter(entry => entry.subject === 'append-run-trace-chunks').flatMap(entry => entry.input.chunks)
    .flatMap(chunk => JSON.parse(brotliDecompressSync(Buffer.from(chunk.content, 'base64')).toString('utf8')));
  assert.deepEqual(replay, page.events, 'The retained chunks replay the live events exactly');
  assert.equal(firstCapture[3].input.latestCursor, 5); assert.equal(JSON.parse(firstCapture[3].input.runJson).state, 'completed');
  assert.equal(ofRun(csharp[0].body.runId).length, 0, 'Machine runs carry no principal and are not captured');
  const completed = ofRun(factsRun.runId).find(entry => entry.subject === 'complete-run-evidence').input;
  assert.equal(JSON.parse(completed.graphJson).graphId, 'graph:fixture-facts', 'Completion keeps the root graph');
  assert.deepEqual(JSON.parse(completed.graphsJson).map(graph => [graph.rootExecutionId, graph.graphId]), [['root-2', 'graph:fixture-child']], 'and every child graph');
  const ingested = factCalls();
  assert(ingested.every(entry => entry.input.changeKind === 'execution-fact-ingestion' && entry.input.payload.source.sourceId === 'sfx-frontdoor-v1' && entry.language === 'csharp'));
  assert.deepEqual(ingested.map(entry => entry.input.payload.facts.length), [2, 1], 'Facts go in declared batches');
  const facts = ingested.flatMap(entry => entry.input.payload.facts);
  assert.deepEqual(facts.map(fact => [fact.kind, fact.rootExecutionId, fact.capabilityId ?? null, fact.parentRootExecutionId ?? null]),
    [['admission', 'root-1', 'fixture-facts', null], ['admission', 'root-2', 'fixture-child', 'root-1'], ['return', 'root-1', null, null]],
    'Facts are the rooted records of a declared kind; the root admission names the admitted capability');
  assert.deepEqual([facts[0].ingress, facts[0].occurredAt], [{ surface: 'process', receiptRef: null }, '2026-10-30T00:00:01.000Z']);
  assert(facts.every(fact => fact.evidenceRef === fact.eventId && fact.eventId.startsWith(`urn:sda-api:run-event:${factsRun.runId}:`)));
  const factsOf = async (runId, at = base) => {
    for (let i = 0; i < 100; i++) {
      const { facts: status } = (await call('/sfx/v1/runs/' + runId, { token: 'user-token', at })).body;
      if (status) return status;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return null;
  };
  assert.equal(await factsOf(factsRun.runId), 'ingested:3');

  // A window of three events: the views hold the window, capture holds the run.
  const windowed = (await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-all'), at: smallBase })).body.runId;
  const windowedState = await finished(windowed, 'user-token', smallBase);
  const windowedPage = (await call(`/sfx/v1/runs/${windowed}/events?after=0`, { token: 'user-token', at: smallBase })).body;
  assert.deepEqual([windowedPage.events.length, windowedState.truncated, windowedState.cursor], [3, true, 5], 'The views hold the declared window of events');
  assert.deepEqual([windowedPage.gap, windowedPage.latestCursor, windowedPage.nextCursor, windowedPage.hasMore, windowedPage.terminal],
    [{ reason: 'live-window', missingFrom: 4, missingThrough: 5, requestedAfter: 0 }, 5, 5, false, true], 'and name the events past it as a gap');
  const windowedStream = (await call(`/sfx/v1/runs/${windowed}/events/stream?after=0`, { token: 'user-token', at: smallBase })).body;
  assert.deepEqual([...windowedStream.matchAll(/^event: (.+)$/gm)].map(match => match[1]).slice(-2), ['gap', 'end'], 'The stream names the gap before its end');
  let kept = [];
  for (let i = 0; i < 200 && !kept.some(entry => entry.subject === 'complete-run-evidence'); i++) {
    await new Promise(resolve => setTimeout(resolve, 50));
    kept = fs.readFileSync(captureLog, 'utf8').trim().split('\n').map(line => JSON.parse(line)).filter(entry => entry.input.runId === windowed);
  }
  const keptEvents = kept.filter(entry => entry.subject === 'append-run-trace-chunks').flatMap(entry => entry.input.chunks)
    .flatMap(chunk => JSON.parse(brotliDecompressSync(Buffer.from(chunk.content, 'base64')).toString('utf8')));
  assert.deepEqual(keptEvents.map(event => event.cursor), [1, 2, 3, 4, 5], 'Capture keeps every event past the window');
  assert.equal(keptEvents.at(-1).kind, 'run.exited');
  assert.equal(kept.find(entry => entry.subject === 'complete-run-evidence').input.latestCursor, 5);
  // Graph records and facts past the window are kept as they arrive.
  const windowedFacts = (await call('/sfx/v1/runs', { token: 'user-token', body: observe('fixture-facts'), at: smallBase })).body.runId;
  await finished(windowedFacts, 'user-token', smallBase);
  assert.equal((await call(`/sfx/v1/runs/${windowedFacts}/graph?rootExecutionId=root-2`, { token: 'user-token', at: smallBase })).body.graphId, 'graph:fixture-child',
    'The graph view serves graphs past the window');
  assert.equal(await factsOf(windowedFacts, smallBase), 'ingested:3', 'and every fact past it is ingested');

  // A window of two live runs refuses the next; the limit counts from admission.
  const slow = [];
  for (let i = 0; i < 2; i++) slow.push((await call('/sfx/v1/runs', { token: 'machine-token', body: observe('fixture-slow'), at: smallBase })).body.runId);
  const full = await call('/sfx/v1/runs', { token: 'machine-token', body: observe('fixture-all'), at: smallBase });
  assert.deepEqual([full.status, full.body.error?.code], [503, 'LIVE_WINDOW_FULL'], 'A window of live runs refuses the next admission');
  const [ahead, behind] = [await finished(slow[0], 'machine-token', smallBase), await finished(slow[1], 'machine-token', smallBase)];
  assert.equal(ahead.state, 'completed');
  assert.deepEqual([behind.state, behind.failure?.code], ['failed', 'RUN_TIMEOUT'], 'A run waiting behind another still ends within its declared limit');
  assert(Date.parse(behind.endedAt) - Date.parse(behind.admittedAt) < 2600);
  assert.equal((await call('/sfx/v1/runs', { token: 'machine-token', body: observe('fixture-all'), at: smallBase })).status, 202, 'Ended runs leave the window');

  // An envelope whose limit ends while it waits is never sent.
  const lines = [];
  const silent = () => {
    const kernel = new EventEmitter(); Object.assign(kernel, { stdout: new PassThrough(), stderr: new PassThrough(), stdin: new PassThrough() });
    kernel.stdin.on('data', chunk => lines.push(String(chunk)));
    kernel.kill = () => { kernel.stdout.end(); kernel.stderr.end(); setImmediate(() => kernel.emit('close', null)); };
    return kernel;
  };
  const silentLane = createTransport({ command: 'silent', args: [] }, { protocol: 'resident-lines', resultDrainMilliseconds: 0 }, admissionRows.envelope.residentOutput, silent);
  const sentAt = Date.now(), timed = promise => promise.then(result => ({ result, after: Date.now() - sentAt }));
  const [held, waited] = await Promise.all([timed(silentLane.send({ n: 1 }, { timeoutMs: 600, onLine() {} })), timed(silentLane.send({ n: 2 }, { timeoutMs: 100, onLine() {} }))]);
  assert.deepEqual([held.result.failure.code, waited.result.failure.code], ['RUN_TIMEOUT', 'RUN_TIMEOUT']);
  assert(waited.after < 500 && /before its kernel was free/.test(waited.result.failure.message), 'A waiting envelope expires at its own limit');
  assert.equal(lines.length, 1, 'and is never sent');

  // A one-shot kernel that ignores its kill and keeps its pipes still ends at its deadline.
  const signals = [];
  const stubborn = () => {
    const kernel = new EventEmitter(); Object.assign(kernel, { stdout: new PassThrough(), stderr: new PassThrough(), stdin: new PassThrough() });
    kernel.kill = signal => { signals.push(signal); return true; };
    return kernel;
  };
  const stubbornAt = Date.now();
  const stuck = await createTransport({ command: 'stubborn', args: [] }, { protocol: 'one-shot-stdin' }, admissionRows.envelope.residentOutput, stubborn)
    .send({ n: 1 }, { timeoutMs: 150, onLine() {} });
  assert.deepEqual([stuck.failure.code, signals], ['RUN_TIMEOUT', ['SIGKILL']], 'The deadline settles a one-shot envelope whose kernel ignores its kill');
  assert(Date.now() - stubbornAt < 1000);
  // A kernel that cannot start fails its envelope on either protocol, and the lane keeps serving.
  const unstartable = () => { throw new Error('spawn fixture failure'); };
  const failingLane = createTransport({ command: 'missing', args: [] }, { protocol: 'resident-lines', resultDrainMilliseconds: 0 }, admissionRows.envelope.residentOutput, unstartable);
  for (let i = 0; i < 2; i++) assert.equal((await failingLane.send({ n: i }, { timeoutMs: 5000, onLine() {} })).failure.code, 'KERNEL_START_FAILED', 'A resident start failure reaches its sender');
  assert.equal((await createTransport({ command: 'missing', args: [] }, { protocol: 'one-shot-stdin' }, admissionRows.envelope.residentOutput, unstartable)
    .send({ n: 1 }, { timeoutMs: 5000, onLine() {} })).failure.code, 'KERNEL_START_FAILED', 'and a one-shot start failure too');
  assert.throws(() => createTransport({ command: '', args: [] }, { protocol: 'one-shot-stdin' }, admissionRows.envelope.residentOutput), /FRONTDOOR_DELIVERY_NOT_INSTALLED/, 'An empty command is not installed');

  console.log(JSON.stringify({ status: 'PASS', checks: ['declared callers', 'input templates', 'first eligible language', 'nested dispatch preference', 'explicit target',
    'one resident kernel', 'one C# kernel per envelope', 'run views', 'own-run visibility', 'declared event identity', 'capture register-append-complete',
    'run graph view', 'execution facts in declared batches', 'capture past the live window', 'live window bound', 'limit counts from admission',
    'deadline without the kernel', 'start failures reach the sender', 'declared read cache', 'declared read telemetry'] }));
} finally {
  frontdoor.close(); small.close();
  fs.rmSync(estate, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
}
