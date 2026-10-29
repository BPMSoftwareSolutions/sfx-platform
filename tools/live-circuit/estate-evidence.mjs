// Thin consumer of declared estate evidence. No private identity-host routes,
// host capture-status cache, local chunk decoding or local material hashing.
import assert from 'node:assert/strict';
import { consumeSSE } from './acceptance-evidence.mjs';

export function estateEvidenceClient(origin, { token, write = () => {}, timeout = 90000, runId } = {}) {
  assert(token, 'ESTATE_EVIDENCE_CREDENTIAL_REQUIRED');
  const calls = [];
  const invoke = async (subject, input) => {
    const record = { subject, input, reads: [], events: [] };
    calls.push(record);
    const save = () => write('estate-evidence-runs.json', { runId, calls });
    const request = async (route, body) => {
      const response = await fetch(origin + '/v1/runs' + route, {
        method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(timeout),
        headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {})
      });
      record.reads.push({ route, status: response.status }); save();
      if (!response.ok) { await response.body?.cancel(); throw new Error('ESTATE_EVIDENCE_HTTP_' + response.status); }
      return response;
    };
    try {
      const admitted = await (await request('', { object: 'capability', operation: 'observe', subject, input: record.input })).json();
      record.runId = admitted.runId; save();
      assert(typeof record.runId === 'string' && /^[a-zA-Z0-9-]+$/.test(record.runId), 'ESTATE_EVIDENCE_ADMISSION_REQUIRED');
      const path = '/' + encodeURIComponent(record.runId);
      let observationError;
      try {
        await consumeSSE(await request(path + '/events/stream'), ({ kind, value }) => {
          if (kind === 'end') record.terminal = value;
          else {
            assert.equal(value.cursor, record.events.length + 1, 'ESTATE_EVIDENCE_EVENT_GAP');
            assert.equal(value.eventId, `urn:sda-api:run-event:${record.runId}:${value.cursor}`, 'ESTATE_EVIDENCE_EVENT_IDENTITY');
            record.events.push(value);
          }
          save();
        });
      } catch (error) { observationError = error; }
      const reads = await Promise.allSettled(['', '/output'].map(async suffix => {
        record[suffix ? 'output' : 'state'] = await (await request(path + suffix)).json(); save();
      }));
      if (observationError) throw observationError;
      if (record.state && record.state.state !== 'completed') {
        const code = record.state.failure?.code ?? record.state.state;
        throw Object.assign(new Error('ESTATE_EVIDENCE_EXECUTION_FAILED: ' + code),
          { boundary: code === 'RUN_SPAWN_FAILED' ? 'delivery' : 'execution' });
      }
      const failed = reads.find(result => result.status === 'rejected'); if (failed) throw failed.reason;
      assert.equal(record.terminal?.runId, record.runId, 'ESTATE_EVIDENCE_TERMINAL_IDENTITY');
      assert.equal(record.terminal?.cursor, record.events.length, 'ESTATE_EVIDENCE_TERMINAL_CURSOR');
      assert(record.events.some(event => event.kind === 'run.started'), 'ESTATE_EVIDENCE_START_REQUIRED');
      assert(record.events.some(event => event.kind === 'run.exited'), 'ESTATE_EVIDENCE_EXIT_REQUIRED');
      assert.equal(record.terminal?.state, 'completed', 'ESTATE_EVIDENCE_EXECUTION_FAILED: ' + (record.state?.failure?.code ?? record.terminal?.state));
      assert.equal(record.state?.state, 'completed', 'ESTATE_EVIDENCE_EXECUTION_FAILED');
      assert(record.output?.status && record.output.status !== 'FAILED', 'ESTATE_EVIDENCE_OUTCOME_FAILED: ' + subject);
      return record.output;
    } catch (error) { record.failure = { name: error.name, message: error.message }; save(); throw error; }
  };
  return { invoke, calls };
}

export async function estateEvidenceSnapshot(origin, runId, { principalId, token, write = () => {}, timeout = 90000 }) {
  assert(principalId && token, 'ESTATE_EVIDENCE_IDENTITY_REQUIRED');
  const client = estateEvidenceClient(origin, { token, write, timeout, runId });
  const invoke = async subject => {
    const output = await client.invoke(subject, { principalId, runId });
    assert.equal(output.status, 'READ', subject + ' must return READ');
    assert.equal(output.runId, runId, 'ESTATE_EVIDENCE_SUBJECT_MISMATCH');
    return output;
  };
  const deadline = Date.now() + timeout;
  let retained;
  do {
    retained = await invoke('read-run-evidence');
    if (retained.captureStatus !== 'capturing') break;
    if (Date.now() >= deadline) break;
    await new Promise(resolve => setTimeout(resolve, 1000));
  } while (Date.now() < deadline);
  assert.equal(retained.captureStatus, 'complete', 'Estate has not sealed this run');
  assert.equal(retained.traceComplete, true, 'Estate reports an incomplete trace');
  assert.equal(retained.run?.runId, runId, 'ESTATE_RETAINED_RUN_MISMATCH');
  assert(typeof retained.materialDigest === 'string' && retained.materialDigest.length > 0, 'ESTATE_MATERIAL_DIGEST_REQUIRED');
  const trace = await invoke('read-run-trace-chunks');
  assert.equal(trace.lastCursor, retained.latestCursor, 'Estate trace cursor must match its completion');
  // These are estate-returned facts, compared before/after restart. Capability
  // invocation IDs remain in the separate proof and are not part of this value.
  const snapshot = { runId, state: retained.run.state, persistence: retained.captureStatus,
    traceComplete: retained.traceComplete, latestCursor: retained.latestCursor,
    materialDigest: retained.materialDigest, chunkCount: trace.chunkCount, trust: retained.trust };
  write('estate-evidence-snapshot.json', snapshot);
  return snapshot;
}
