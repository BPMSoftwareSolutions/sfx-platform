// Live Estate is a projection of remote events. No database reader participates.
import { CONTRACT, capabilityKey, executionKey, availableAt, executionOutcome } from './estate-model.mjs';
const validText = value => typeof value === 'string' && value.length > 0 && value.length <= 1024;
const validTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
// Lifecycle and trace have separate bounds: verbose testimony must never
// evict an active invocation. Both are projections of the same subscription.
const lifecycle = new Set(['admission', 'return', 'failure', 'correlation', 'interaction', 'gap']);
export function executionPhase(execution) {
  if (execution?.terminal) return executionOutcome(execution.terminal) === 'failed' ? 'failed' : 'outcome';
  if (execution?.facts?.some(f => ['activity', 'failure'].includes(f.kind) && f.evidenceRef)) return 'event';
  return execution?.admissionRef && !execution.ownerOutcome ? 'input' : null;
}
// A captured OV3 + market-price tree is about 15.5 MB in this representation.
// Keep several concurrent trees without letting trace retention grow unbounded.
export function createLiveEstate({ now = Date.now, maximumEvents = 5000, maximumTraceBytes = 64 * 1024 * 1024, retainFirstActivity = false } = {}) {
  let instance, cursor = 0, connection = 'disconnected', lastReceivedAt = null, gap = '', unsupported = false;
  const facts = new Map();
  const traces = new Map(), activity = new Map(); let traceBytes = 0, traceRevision = 0;
  function retainTrace(record) {
    const id = record.api.runId;
    let trace = traces.get(id);
    if (!trace) { trace = { records: [], identities: new Map(), gap: record.kind !== 'run-start', bytes: 0, version: 0 }; traces.set(id, trace); }
    const value = { ...record, runId: id, observationKey: record.api.eventId };
    // A bridge may redeliver an API event with a fresh observer sequence.
    const prior = trace.identities.get(value.observationKey);
    if (prior) {
      if (JSON.stringify(prior.payload) !== JSON.stringify(value.payload) || prior.kind !== value.kind) { trace.gap = true; trace.version = ++traceRevision; }
      return;
    }
    const bytes = JSON.stringify(value).length * 2;
    if (bytes > maximumTraceBytes) { traceBytes -= trace.bytes; trace.records = []; trace.identities.clear(); trace.bytes = 0; trace.gap = true; trace.version = ++traceRevision; return; }
    trace.records.push(value); trace.identities.set(value.observationKey, value); trace.bytes += bytes; traceBytes += bytes; trace.version = ++traceRevision;
    while (traceBytes > maximumTraceBytes || traces.size > 200) {
      const oldest = traces.keys().next().value;
      traceBytes -= traces.get(oldest).bytes; traces.delete(oldest);
    }
  }
  const status = () => ({ instance, cursor, connection, lastReceivedAt, gap, unsupported });
  return {
    status,
    trace(runId) { return traces.get(runId) ?? { records: [], gap: true, version: 0 }; },
    connection(value) { connection = value; },
    failed(message) { connection = 'disconnected'; gap = message; },
    begin(nextInstance) {
      if (!validText(nextInstance)) throw new Error('LIVE_FEED_IDENTITY_REQUIRED');
      const restarted = !!instance && nextInstance !== instance;
      if (restarted) { facts.clear(); traces.clear(); activity.clear(); traceBytes = 0; cursor = 0; unsupported = false; gap = 'The remote feed restarted; earlier live evidence is unavailable.'; }
      instance = nextInstance;
      return restarted;
    },
    accept(record) {
      if (!Number.isSafeInteger(record.seq) || record.seq < 1 || !validTime(record.receivedAt)) throw new Error('LIVE_EVENT_INVALID');
      if (record.seq <= cursor) return false;
      if (record.seq !== cursor + 1) { gap = 'A remote event sequence gap was detected; this view is incomplete.'; for (const trace of traces.values()) { trace.gap = true; trace.version = ++traceRevision; } }
      cursor = record.seq; lastReceivedAt = record.receivedAt;
      const p = record.payload ?? {}, api = record.api;
      if (!api) { if (p.kind === 'admission') unsupported = true; return true; }
      const suffix = ':run-event:' + api.runId + ':' + api.cursor;
      if (!validText(api.runId) || !Number.isSafeInteger(api.cursor) || api.cursor < 1 ||
          (api.eventId !== 'urn:sfx-api' + suffix && api.eventId !== 'urn:sda-api' + suffix))
        throw new Error('LIVE_EVENT_IDENTITY_INVALID');
      const testimony = ['cell-execution-testimony.v1', 'edge-execution-testimony.v1'].includes(p.testimonyType);
      if (testimony || ['admission', 'return', 'failure'].includes(p.kind) && (api.rootExecutionId || p.rootExecutionId) ||
          p.observationType === 'execution-graph-captured.v1' || ['run-start', 'run-end'].includes(record.kind)) retainTrace(record);
      if (!lifecycle.has(p.kind) && !testimony) return true;
      const rootExecutionId = api.rootExecutionId ?? p.rootExecutionId;
      // API admission precedes root allocation; only the producer's execution
      // admission creates a circuit instance. Run exit does not invent an outcome.
      if (!validText(rootExecutionId)) return true;
      for (const key of ['rootExecutionId', 'parentRootExecutionId', 'invokingCellId', 'invokingCellExecutionId', 'capabilityId', 'authorityRevision', 'admissionRef'])
        if (api[key] && p[key] && api[key] !== p[key]) throw new Error('LIVE_EVENT_IDENTITY_CONFLICT');
      const occurredAt = api.occurredAt ?? p.occurredAt ?? p.observedAt;
      if (!validTime(occurredAt) || !validTime(api.recordedAt)) throw new Error('LIVE_EVENT_TIME_REQUIRED');
      const fact = { eventId: api.eventId, evidenceRef: api.eventId, kind: testimony ? 'activity' : p.kind, runId: api.runId,
        rootExecutionId, occurredAt, recordedAt: api.recordedAt, sourceId: 'remote-execution-stream' };
      const observationType = p.observationType ?? api.kind;
      if (validText(observationType)) fact.observationType = observationType;
      for (const key of ['capabilityId', 'authorityRevision', 'admissionRef', 'correlationRef', 'disposition', 'cellId', 'cellExecutionId']) {
        const value = api[key] ?? p[key]; if (validText(value)) fact[key] = value;
      }
      if (p.kind === 'admission') {
        const parentRoot = api.parentRootExecutionId ?? p.parentRootExecutionId;
        if ((api.kind ?? p.observationType) === 'execution-ingress-capture.v1') {
          if (parentRoot || fact.capabilityId && fact.capabilityId !== api.subject?.capabilityId) throw new Error('LIVE_ROOT_BINDING_CONFLICT');
          fact.capabilityId = api.subject?.capabilityId;
        }
        fact.namespaceId = p.namespaceId ?? api.subject?.namespaceId;
        if (!validText(fact.capabilityId) || !validText(fact.namespaceId)) { unsupported = true; return true; }
        fact.admissionRef ??= api.eventId;
        fact.authorityRevision ??= 'Revision not reported';
        fact.rootKind = parentRoot ? 'child' : 'independent';
        if (parentRoot) fact.parent = { runId: api.runId, rootExecutionId: parentRoot,
          invokingCellId: api.invokingCellId ?? p.invokingCellId,
          invokingCellExecutionId: api.invokingCellExecutionId ?? p.invokingCellExecutionId, evidenceRef: api.eventId };
        if (p.surface) fact.ingress = Object.fromEntries(['surface', 'receiptRef', 'authenticatedClientRef', 'classification', 'classificationBasis', 'callerSuppliedLabel']
          .filter(key => p[key] === null || typeof p[key] === 'string').map(key => [key, p[key]]));
      }
      const previous = facts.get(fact.eventId);
      if (previous && JSON.stringify(previous) !== JSON.stringify(fact)) throw new Error('LIVE_EVENT_CONFLICT');
      if (testimony) {
        const key = executionKey(fact), prior = activity.get(key);
        // Replay needs the first activity to recover Input -> Event, plus the
        // latest for liveness. Full testimony lives in the separate run trace;
        // keeping it all here would evict whole runs from a verbose flight.
        if (prior && (!retainFirstActivity || prior.last !== prior.first)) facts.delete(prior.last);
        activity.set(key, { first: prior?.first ?? fact.eventId, last: fact.eventId });
      }
      facts.set(fact.eventId, fact);
      // Evict a whole oldest run, never an arbitrary admission from
      // the middle of its invocation tree. Report a bound instead of inventing completeness.
      if (facts.size > maximumEvents) {
        const oldestRun = facts.values().next().value.runId;
        for (const [id, value] of facts) if (value.runId === oldestRun) { facts.delete(id); activity.delete(executionKey(value)); }
        gap = 'The live event buffer reached its bound; earlier executions are available only in retained history.';
      }
      return true;
    },
    snapshot({ principalId, namespaceId, estateId, minutes = 15 }) {
      const at = now(), end = new Date(at + 1).toISOString(), start = new Date(at - minutes * 60000).toISOString();
      const admissions = [...facts.values()].filter(e => e.kind === 'admission' && e.namespaceId === namespaceId);
      const terminals = new Set([...facts.values()].filter(executionOutcome).map(executionKey));
      // Keep still-open runs admitted before the window. Expand the interval to
      // their actual admission instead of silently dropping ongoing execution.
      const activeRuns = new Set(admissions.filter(e => !terminals.has(executionKey(e))).map(e => e.runId));
      const activeStart = Math.min(Date.parse(start), ...admissions.filter(e => activeRuns.has(e.runId)).map(e => Date.parse(e.occurredAt)));
      const identities = new Set(admissions.filter(e => Date.parse(e.occurredAt) >= activeStart).map(executionKey));
      const events = [...facts.values()].filter(e => identities.has(executionKey(e)) && availableAt(e) <= at);
      const capabilities = [...new Map(admissions.filter(e => identities.has(executionKey(e))).map(e => [capabilityKey(e),
        { capabilityId: e.capabilityId, namespaceId: e.namespaceId, label: e.capabilityId, revision: e.authorityRevision }])).values()];
      const asOf = new Date(at).toISOString();
      return { contractId: CONTRACT, delivery: 'remote-event-stream', snapshotId: `${instance ?? 'connecting'}:${cursor}`, cursor: String(cursor),
        estate: { id: estateId, label: namespaceId, revision: 'Live execution evidence' },
        authorization: { principalId, scopeId: namespaceId, read: true, basis: 'Authenticated remote event stream' },
        interval: { start: new Date(activeStart).toISOString(), end }, asOf, capabilities, events, relationships: [],
        sources: [{ id: 'remote-execution-stream', label: 'Remote execution feed', state: connection,
          occurredAt: asOf, recordedAt: asOf, detail: gap || (unsupported ? 'The publisher did not provide execution identity for some events.' : 'Direct remote event delivery; no database activity reads.') }],
        coverage: { complete: false, through: lastReceivedAt, basis: gap || 'Recent remote event replay and live subscription; not complete retained history.' } };
    }
  };
}

// Fetch streaming exposes the observer instance and explicit replay boundary;
// reconnect resumes the sequence without requiring a database catch-up query.
export async function followLiveEstate({ store, signal, changed, expired, request = fetch, retryMs = 1000, record = () => {} }) {
  while (!signal.aborted) {
    try {
      store.connection('disconnected'); changed();
      const response = await request('/workspace/estate-execution/stream?since=' + store.status().cursor, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal });
      if (response.status === 401 || response.status === 403) { expired(); return; }
      if (!response.ok || !response.headers.get('content-type')?.startsWith('text/event-stream')) throw new Error('LIVE_FEED_UNAVAILABLE');
      if (store.begin(response.headers.get('x-observer-instance'))) { await response.body.cancel(); changed(); continue; }
      let buffer = ''; const decoder = new TextDecoder();
      for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, { stream: true });
        if (buffer.length > 20 * 1024 * 1024) throw new Error('LIVE_FRAME_TOO_LARGE');
        let index;
        while ((index = buffer.indexOf('\n\n')) >= 0) {
          const frame = buffer.slice(0, index); buffer = buffer.slice(index + 2);
          if (frame.split('\n').includes(': session-ended')) { expired(); return; }
          if (frame.includes(': replay-complete')) store.connection('connected');
          const data = frame.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
          if (data) { const value = JSON.parse(data); if (store.accept(value)) record(value); }
        }
        changed();
      }
    } catch (error) { if (!signal.aborted) store.failed('Remote event delivery interrupted: ' + error.message); }
    if (signal.aborted) return;
    store.connection('disconnected'); changed();
    await new Promise(resolve => { const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); };
      const timer = setTimeout(done, retryMs); signal.addEventListener('abort', done, { once: true }); });
  }
}
