import { flightPlan, flightRecording, validateReceipt } from './flight-model.mjs';
import { createLiveEstate } from './estate-live.mjs';
import { observerRecord } from './observer-record.mjs';

// Declared capability bindings, not a second flight API or a database client.
// Registration status is established by the runtime, not by this list.
export const flightCapabilities = Object.freeze({
  'plan.current': 'read-flight-plan', 'flight.list': 'list-flight-recordings',
  'flight.detail': 'read-flight-recording', 'plan.upsert': 'upsert-flight-plan',
  'flight.record': 'begin-flight-recording', 'flight.attach': 'attach-run-to-recording',
  'flight.complete': 'complete-flight-recording'
});
const valueOf = output => {
  const value = output?.value ?? output;
  return typeof value === 'string' ? JSON.parse(value) : value;
};
export function createFlightClient({ principalId, namespaceId = 'sidefx:capabilities', storage = sessionStorage,
  request = fetch, expired = () => {}, pollMs = 250, waitMs = 90000 }) {
  const pendingKey = 'sidefx.flight.pending:' + principalId;
  let pending, sending = false;
  try { pending = JSON.parse(storage.getItem(pendingKey) ?? 'null'); } catch { pending = null; }
  const recordings = new Map();
  const save = () => storage.setItem(pendingKey, JSON.stringify(pending));
  const clear = () => { pending = null; storage.removeItem(pendingKey); };
  async function api(path, { body, key, signal } = {}) {
    const response = await request('/api/circuit/v1/runs' + path, { method: body ? 'POST' : 'GET',
      credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal,
      ...(body ? { headers: { 'content-type': 'application/json', 'idempotency-key': key }, body: JSON.stringify(body) } : {}) });
    const result = await response.json().catch(() => ({}));
    if ([401, 403].includes(response.status)) expired();
    if (!response.ok) throw Object.assign(new Error(result.error?.message ?? result.error?.code ?? result.error ?? 'Run API unavailable (' + response.status + ')'), { status: response.status });
    return result;
  }
  async function output(runId, signal) {
    if (!/^[a-zA-Z0-9-]+$/.test(runId ?? '')) throw new Error('Flight capability admission did not return a run ID.');
    const path = '/' + encodeURIComponent(runId);
    for (;;) {
      signal.throwIfAborted();
      const run = await api(path, { signal });
      if (['completed', 'failed'].includes(run.state)) {
        if (run.state !== 'completed' || run.exitCode !== 0 || !run.output?.available)
          throw Object.assign(new Error((run.failure?.code ?? 'FLIGHT_CAPABILITY_FAILED') + ' · run ' + runId), { terminal: true });
        const result = valueOf(await api(path + '/output', { signal }));
        if (['REFUSED','FAILED','ERROR','NOT_FOUND'].includes(result?.status))
          throw Object.assign(new Error((result.code ?? result.status) + ' · run ' + runId), { terminal: true });
        return result;
      }
      await new Promise(resolve => setTimeout(resolve, pollMs));
    }
  }
  async function invoke(operation, input, signal, writing = false) {
    const capability = flightCapabilities[operation];
    if (!capability) throw new Error('Flight operation is not supported by the capability adapter: ' + operation);
    signal = AbortSignal.any([signal ?? new AbortController().signal, AbortSignal.timeout(waitMs)]);
    const admitted = await api('', { signal, key: writing ? pending.key : crypto.randomUUID(),
      body: { object: 'capability', operation: 'observe', subject: capability, namespace: namespaceId, input: { ...input, principalId } } });
    if (writing) { pending.runId = admitted.runId; save(); }
    return output(admitted.runId, signal);
  }
  async function read(operation, query = {}, signal) {
    if (operation === 'capabilities') return { operations: [...Object.keys(flightCapabilities), 'flight.observe'], transport: 'estate-capabilities' };
    if (operation === 'flight.observe') return observe(recordings.get(query.flightId) ?? await read('flight.detail', query, signal), signal);
    const input = operation === 'flight.detail' ? { flightRecordingId: query.flightId } : query;
    const result = await invoke(operation, input, signal);
    if (operation === 'plan.current') return flightPlan(result, namespaceId);
    if (operation === 'flight.detail') {
      const flight = flightRecording(result, principalId, namespaceId);
      recordings.set(query.flightId, flight); return flight;
    }
    if (operation === 'flight.list') return { flights: (result.recordings ?? result.flights ?? []).map(row => row.flightId ? row : ({
      flightId: row.flight_recording_id, objective: row.objective_snapshot, planRevision: row.plan_revision,
      startedAt: row.started_at, closedAt: row.completed_at })), nextCursor: result.nextCursor ?? null };
    return result;
  }
  async function observe(flight, signal) {
    const store = createLiveEstate(), gaps = []; let sequence = 0;
    store.begin('flight:' + flight.flightId);
    // Select runs by their saved association, then reuse existing retained events.
    for (const member of flight.memberships) {
      let cursor = 0;
      try {
        for (let page = 0; page < 80; page++) {
          const batch = await api('/' + encodeURIComponent(member.runId) + '/events?after=' + cursor, { signal });
          if (batch.runId !== member.runId || !Array.isArray(batch.events)) throw new Error('Run evidence identity mismatch');
          if (batch.gap) gaps.push(member.runId + ': retained event gap');
          for (const event of batch.events) {
            if (event.runId && event.runId !== member.runId || event.cursor <= cursor) throw new Error('Run event identity or cursor mismatch');
            const saved = flight.runs?.find(run => run.run_id === member.runId);
            const record = observerRecord(event, { runId: member.runId }, saved ? {
              object: 'capability', operation: 'observe', subject: saved.capability_id, namespace: saved.namespace_id
            } : undefined);
            store.accept({ ...record, seq: ++sequence, receivedAt: event.recordedAt ?? event.at });
            cursor = event.cursor;
          }
          if (cursor >= batch.latestCursor) break;
          if (!batch.events.length || page === 79) throw new Error('Retained event page incomplete');
        }
      } catch (error) { if (signal?.aborted || [401,403].includes(error.status)) throw error; gaps.push(member.runId + ': ' + error.message); }
    }
    const snapshot = store.snapshot({ principalId, namespaceId, estateId: namespaceId,
      minutes: Math.max(15, (Date.now() - Date.parse(flight.startedAt)) / 60000 + 1) });
    snapshot.delivery = 'retained-flight-runs';
    snapshot.coverage = { complete: false, basis: gaps.join('; ') || 'Retained event pages for explicitly associated runs.' };
    return { snapshot };
  }
  async function committed(result) {
    const operation = pending.operation;
    let receipt = { operation, idempotencyKey: pending.key, status: 'committed', receiptId: pending.runId ?? 'recording:' + pending.key };
    if (operation === 'flight.record') {
      const id = result.flight_recording_id;
      if (id?.toLowerCase() !== pending.key.toLowerCase()) throw new Error('Recording result identity mismatch.');
      const flight = await read('flight.detail', { flightId: id });
      receipt = { ...receipt, flightId: id, snapshotRevision: flight.planSnapshot.revision,
        snapshotDigest: flight.planSnapshot.digest, agentId: flight.planSnapshot.agentId,
        planChanged: flight.planSnapshot.digest !== pending.reviewed.digest || flight.planSnapshot.revision !== pending.reviewed.revision };
    } else if (operation === 'flight.attach') {
      if (result.run_id !== pending.body.runId || result.flight_recording_id?.toLowerCase() !== pending.body.flightRecordingId?.toLowerCase()) throw new Error('Run association result mismatch.');
    } else if (operation === 'flight.complete') {
      if (result.flight_recording_id?.toLowerCase() !== pending.body.flightRecordingId?.toLowerCase() || !result.completed_at) throw new Error('Flight completion is unconfirmed.');
    } else if (operation === 'plan.upsert') {
      if (!Number.isSafeInteger(result.planRevision ?? result.plan_revision)) throw new Error('Saved plan revision is unconfirmed.');
    }
    validateReceipt(receipt, operation, pending.key, pending.reviewed);
    clear(); return receipt;
  }
  return { read, pending: () => pending,
    async write(operation, body, reviewed) {
      if (pending || sending) throw new Error('Resolve the pending write before submitting another change.');
      if (!['plan.upsert','flight.record','flight.attach','flight.complete'].includes(operation)) throw new Error('Flight operation is unavailable: ' + operation);
      pending = { operation, key: crypto.randomUUID(), reviewed, body };
      try { save(); } catch (error) { pending = null; throw error; }
      sending = true;
      try {
        const input = operation === 'flight.record' ? { agentId: body.agentId, flightRecordingId: pending.key }
          : operation === 'plan.upsert' ? { agentId: body.agentId, objective: body.objective, stepsJson: JSON.stringify(body.steps) } : body;
        return await committed(await invoke(operation, input, undefined, true));
      } catch (error) { if (error.terminal || [400,401,403,422].includes(error.status)) clear(); throw error; }
      finally { sending = false; }
    },
    async reconcile() {
      if (!pending || sending) throw new Error('No completed request is awaiting reconciliation.');
      if (pending.runId) return committed(await output(pending.runId, AbortSignal.timeout(waitMs)));
      // begin_flight_recording already accepts the caller's UUID. A lost
      // admission can be reconciled without a new write-status service.
      if (pending.operation === 'flight.record') {
        const flight = await read('flight.detail', { flightId: pending.key });
        return committed({ flight_recording_id: flight.flightId });
      }
      throw new Error('Admission outcome unknown; no request was resubmitted.');
    }
  };
}
