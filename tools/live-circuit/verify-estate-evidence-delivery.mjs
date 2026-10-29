// A fixed-size transport fixture, stored and verified only through observed estate
// capabilities. It is explicitly not presented as fresh product execution.
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import { brotliCompressSync } from 'node:zlib';
import { estateEvidenceClient } from './estate-evidence.mjs';
import { acceptanceEvidence } from './acceptance-evidence.mjs';

export async function verifyEstateEvidenceDelivery({ origin, token, principalId, sessionId, write,
  runId = 'retention-fixture-' + randomUUID() }) {
  assert(token && principalId && sessionId, 'ESTATE_EVIDENCE_IDENTITY_REQUIRED');
  assert(/^retention-fixture-[a-f0-9-]+$/.test(runId), 'RETENTION_FIXTURE_ID_REQUIRED');
  const writerId = 'staging-circuit-capture-v1';
  const client = estateEvidenceClient(origin, { token, write, runId });
  const fixture = 'estate-retention-delivery.v1';
  // Fixed ASCII bytes isolate the HTTP/argv/pipe boundary from estate graph size.
  const output = { fixture, payload: 'x'.repeat(2 * 1024 * 1024) };
  const run = { runId, state: 'completed', cursor: 1, fixture,
    basis: 'Retained transport fixture; not a product execution' };
  const content = brotliCompressSync(Buffer.from(JSON.stringify([
    { runId, cursor: 1, eventId: 'urn:sda-api:run-event:' + runId + ':1', kind: 'fixture', payload: { fixture } }
  ])));
  // This is fixture construction, never a local evidence-verification algorithm.
  const chunk = { firstCursor: 1, lastCursor: 1, recordCount: 1,
    sha256: createHash('sha256').update(content).digest('hex'), content: content.toString('base64') };
  const invoke = (subject, input) => client.invoke(subject, input);
  const completion = { runId, writerId, runJson: JSON.stringify(run), graphsJson: '[]',
    outputJson: JSON.stringify(output), latestCursor: 1 };
  const requestBytes = Buffer.byteLength(JSON.stringify({ object: 'capability', operation: 'observe',
    subject: 'complete-run-evidence', input: completion }));
  write('fixture.json', { fixture, runId, requestBytes, basis: run.basis });
  try {
    const registered = await invoke('register-run-evidence', { runId, principalId, sessionId,
      capabilityId: fixture, namespaceId: 'sidefx:acceptance', writerId });
    assert.equal(registered.status, 'REGISTERED'); assert.equal(registered.runId, runId);
    const appended = await invoke('append-run-trace-chunks', { runId, writerId, chunks: [chunk] });
    assert.equal(appended.status, 'STORED'); assert.equal(appended.runId, runId); assert.equal(appended.lastCursor, 1);
    const completed = await invoke('complete-run-evidence', completion);
    assert.equal(completed.status, 'STORED'); assert.equal(completed.runId, runId); assert.equal(completed.traceComplete, true);
    const retained = await invoke('read-run-evidence', { principalId, runId });
    assert.equal(retained.status, 'READ'); assert.equal(retained.runId, runId);
    assert.equal(retained.captureStatus, 'complete'); assert.equal(retained.traceComplete, true);
    assert.deepEqual(retained.run, run); assert.deepEqual(retained.output, output);
    assert(typeof retained.materialDigest === 'string' && retained.materialDigest, 'Estate material digest required');
    assert.equal(retained.materialDigest, completed.materialDigest, 'Estate completion and readback must identify the same material');
    const trace = await invoke('read-run-trace-chunks', { principalId, runId });
    assert.equal(trace.status, 'READ'); assert.equal(trace.runId, runId);
    assert.equal(trace.lastCursor, 1); assert.equal(trace.chunkCount, 1);
    assert.equal(retained.latestCursor, trace.lastCursor);
    const proof = { result: 'passed', fixture, runId, requestBytes, materialDigest: retained.materialDigest,
      traceComplete: retained.traceComplete, latestCursor: retained.latestCursor,
      calls: client.calls.map(call => ({ subject: call.subject, runId: call.runId, state: call.state.state, cursor: call.terminal.cursor })) };
    write('result.json', proof); return proof;
  } catch (error) {
    error.boundary ??= 'retention';
    write('result.json', { result: 'failed', fixture, runId, requestBytes, message: error.message,
      calls: client.calls.map(call => ({ subject: call.subject, runId: call.runId, failure: call.state?.failure ?? call.failure })) });
    throw error;
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  let input = ''; for await (const chunk of process.stdin) input += chunk;
  const fixture = JSON.parse(input.replace(/^\uFEFF/, '')); input = '';
  const evidence = acceptanceEvidence(path.resolve(process.argv[2] || 'artifacts/retention-delivery'), { secrets: () => [fixture.token] });
  try {
    const result = await verifyEstateEvidenceDelivery({ ...fixture, write: evidence.write });
    console.log(JSON.stringify(result));
  } catch (error) { evidence.failure(error); console.error('ESTATE_RETENTION_DELIVERY_FAILED; inspect saved run evidence'); process.exitCode = 1; }
}
