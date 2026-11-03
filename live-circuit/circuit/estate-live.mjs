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
  let instance, cursor = 0, connection = 'connecting', interruption = '', lastReceivedAt = null, gap = '', unsupported = false;
  const facts = new Map();
  const uncertain = new Set();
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
  function markGap(message) {
    gap = message;
    for (const fact of facts.values()) if (fact.kind === 'admission') uncertain.add(executionKey(fact));
    for (const trace of traces.values()) { trace.gap = true; trace.version = ++traceRevision; }
  }
  function applyFact(api, p, testimony, runEnd) {
    if (!lifecycle.has(p.kind) && !testimony && !runEnd) return;
    const rootExecutionId = api.rootExecutionId ?? p.rootExecutionId;
    // API admission precedes root allocation; only the producer's execution
    // admission creates a circuit instance. Run exit does not invent an outcome.
    if (!runEnd && !validText(rootExecutionId)) return;
    for (const key of ['rootExecutionId', 'parentRootExecutionId', 'invokingCellId', 'invokingCellExecutionId', 'capabilityId', 'authorityRevision', 'admissionRef'])
      if (api[key] && p[key] && api[key] !== p[key]) throw new Error('LIVE_EVENT_IDENTITY_CONFLICT');
    const occurredAt = api.occurredAt ?? p.occurredAt ?? p.observedAt ?? (runEnd ? api.recordedAt : undefined);
    if (!validTime(occurredAt) || !validTime(api.recordedAt)) throw new Error('LIVE_EVENT_TIME_REQUIRED');
    const fact = { eventId: api.eventId, evidenceRef: api.eventId, kind: runEnd ? 'run-end' : testimony ? 'activity' : p.kind, runId: api.runId,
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
      if (!validText(fact.capabilityId) || !validText(fact.namespaceId)) { unsupported = true; return; }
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
    if (!previous && (testimony || fact.kind === 'admission')) uncertain.delete(executionKey(fact));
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
      for (const [id, value] of facts) if (value.runId === oldestRun) { facts.delete(id); activity.delete(executionKey(value)); uncertain.delete(executionKey(value)); }
      gap = 'The live event buffer reached its bound; earlier executions are available only in retained history.';
    }
  }
  const status = () => ({ instance, cursor, connection, interruption, lastReceivedAt, gap, unsupported });
  return {
    status,
    trace(runId) { return traces.get(runId) ?? { records: [], gap: true, version: 0 }; },
    connection(value) { connection = value; interruption = ''; },
    failed(message) {
      connection = 'disconnected'; interruption = message;
      if (instance && !cursor) gap = 'The connection closed before its first event cursor. Events during the interruption may be missing.';
    },
    rejected(reason, seq) {
      // A malformed JSON body can still have a valid SSE resume position.
      if (Number.isSafeInteger(seq) && seq > cursor) cursor = seq;
      const position = Number.isSafeInteger(seq) && seq > 0 ? ' at cursor ' + seq : '';
      markGap('Skipped an unreadable event' + position + ' (' + reason + '). Execution evidence may be incomplete.');
    },
    begin(nextInstance) {
      if (!validText(nextInstance)) throw new Error('LIVE_FEED_IDENTITY_REQUIRED');
      const restarted = !!instance && nextInstance !== instance;
      if (restarted) { facts.clear(); traces.clear(); activity.clear(); uncertain.clear(); traceBytes = 0; cursor = 0; lastReceivedAt = null; unsupported = false; gap = 'The remote feed restarted; earlier live evidence is unavailable.'; }
      instance = nextInstance;
      return restarted;
    },
    accept(record) {
      if (!Number.isSafeInteger(record?.seq) || record.seq < 1 || !validTime(record.receivedAt)) throw new Error('LIVE_EVENT_INVALID');
      if (record.seq <= cursor) return false;
      if (cursor && record.seq !== cursor + 1) markGap('A remote event sequence gap was detected; this view is incomplete.');
      cursor = record.seq; lastReceivedAt = record.receivedAt;
      // Drawing changes share the observer sequence but carry no execution.
      if (record.kind === 'drawing-change') return false;
      const p = record.payload ?? {}, api = record.api;
      if (!api) { if (p.kind === 'admission') unsupported = true; return true; }
      const suffix = ':run-event:' + api.runId + ':' + api.cursor;
      if (!validText(api.runId) || !Number.isSafeInteger(api.cursor) || api.cursor < 1 ||
          (api.eventId !== 'urn:sfx-api' + suffix && api.eventId !== 'urn:sda-api' + suffix))
        throw new Error('LIVE_EVENT_IDENTITY_INVALID');
      const testimony = ['cell-execution-testimony.v1', 'edge-execution-testimony.v1'].includes(p.testimonyType);
      applyFact(api, p, testimony, record.kind === 'run-end');
      if (testimony || ['admission', 'return', 'failure'].includes(p.kind) && (api.rootExecutionId || p.rootExecutionId) ||
          p.observationType === 'execution-graph-captured.v1' || ['run-start', 'run-end'].includes(record.kind)) retainTrace(record);
      return true;
    },
    snapshot({ principalId, namespaceId, estateId, minutes = 15 }) {
      const at = now(), end = new Date(at + 1).toISOString(), start = new Date(at - minutes * 60000).toISOString();
      const admissions = [...facts.values()].filter(e => e.kind === 'admission' && e.namespaceId === namespaceId);
      const visibleFacts = [...facts.values()].filter(e => availableAt(e) <= at);
      const terminals = new Set(visibleFacts.filter(executionOutcome).map(executionKey));
      const endedRuns = new Set(visibleFacts.filter(e => e.kind === 'run-end').map(e => e.runId));
      // Keep still-open runs admitted before the window. Expand the interval to
      // their actual admission instead of silently dropping ongoing execution.
      const active = admissions.filter(e => !endedRuns.has(e.runId) && !terminals.has(executionKey(e)) && !uncertain.has(executionKey(e)));
      const activeRuns = new Set(active.map(e => e.runId));
      const included = admissions.filter(e => activeRuns.has(e.runId) || Date.parse(e.occurredAt) >= Date.parse(start));
      const activeStart = Math.min(Date.parse(start), ...included.map(e => Date.parse(e.occurredAt)));
      const identities = new Set(included.map(executionKey)), runIds = new Set(included.map(e => e.runId));
      const events = visibleFacts.filter(e => e.kind === 'run-end' ? runIds.has(e.runId) : identities.has(executionKey(e)));
      const capabilities = [...new Map(included.map(e => [capabilityKey(e),
        { capabilityId: e.capabilityId, namespaceId: e.namespaceId, label: e.capabilityId, revision: e.authorityRevision }])).values()];
      const asOf = new Date(at).toISOString();
      const sourceState = { connecting: 'disconnected', replaying: 'partial' }[connection] ?? connection;
      return { contractId: CONTRACT, delivery: 'remote-event-stream', snapshotId: `${instance ?? 'connecting'}:${cursor}`, cursor: String(cursor),
        estate: { id: estateId, label: namespaceId, revision: 'Live execution evidence' },
        authorization: { principalId, scopeId: namespaceId, read: true, basis: 'Authenticated remote event stream' },
        interval: { start: new Date(activeStart).toISOString(), end }, asOf, capabilities, events, relationships: [],
        liveRunningKeys: connection === 'connected' ? active.map(executionKey) : [],
        sources: [{ id: 'remote-execution-stream', label: 'Remote execution feed', state: sourceState,
          occurredAt: asOf, recordedAt: asOf, detail: interruption || gap || (unsupported ? 'The publisher did not provide execution identity for some events.' : 'Direct remote event delivery; no database activity reads.') }],
        coverage: { complete: false, through: lastReceivedAt, basis: gap || 'Events observed since this live subscription opened.' } };
    }
  };
}

const maximumFrameLength = 20 * 1024 * 1024;
function frameCursor(frame) {
  const match = /^id: *(\d+)$/m.exec(frame);
  if (!match) return undefined;
  const seq = Number(match[1]);
  return Number.isSafeInteger(seq) && seq > 0 ? seq : undefined;
}

// Fetch streaming exposes the observer instance and explicit replay boundary;
// reconnect resumes the sequence without requiring a database catch-up query.
export async function followLiveEstate({ store, signal, changed, ended, request = fetch, retryMs = 1000, idleMs = 60000, record = () => {} }) {
  while (!signal.aborted) {
    // The API sends a keep-alive every 15 seconds. Detect a silent broken
    // transport without putting a time limit on a healthy subscription.
    const attempt = new AbortController();
    let timer;
    function armTimeout() {
      clearTimeout(timer);
      timer = setTimeout(() => attempt.abort(new Error('Live feed keep-alive timed out.')), idleMs);
    }
    try {
      armTimeout();
      const { cursor } = store.status();
      const route = '/workspace/estate-execution/stream' + (cursor ? '?since=' + cursor : '');
      const response = await request(route, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal: AbortSignal.any([signal, attempt.signal]) });
      if (signal.aborted) return;
      if (response.status === 401 || response.status === 403) { ended(response.status === 401 ? 'unauthenticated' : 'restricted'); return; }
      if (!response.ok || !response.headers.get('content-type')?.startsWith('text/event-stream')) throw new Error('LIVE_FEED_UNAVAILABLE');
      if (store.begin(response.headers.get('x-observer-instance'))) { await response.body.cancel(); changed(); continue; }
      store.connection(cursor ? 'replaying' : 'connecting'); changed();
      const decoder = new TextDecoder(), delimiter = /\r?\n\r?\n/g;
      let buffer = '', discarding = false, acceptData = !!cursor;
      for await (const chunk of response.body) {
        armTimeout();
        delimiter.lastIndex = Math.max(0, buffer.length - 3);
        buffer += decoder.decode(chunk, { stream: true });
        let boundary;
        while ((boundary = delimiter.exec(buffer))) {
          const frame = buffer.slice(0, boundary.index);
          buffer = buffer.slice(delimiter.lastIndex); delimiter.lastIndex = 0;
          if (discarding) { discarding = false; continue; }
          if (frame.length > maximumFrameLength) { store.rejected('LIVE_FRAME_TOO_LARGE', frameCursor(frame)); continue; }
          const lines = frame.split(/\r?\n/);
          if (lines.includes(': session-ended')) { ended('recheck'); return; }
          if (lines.includes(': replay-complete')) { acceptData = true; store.connection('connected'); }
          const data = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
          if (!acceptData || !data) continue;
          const seq = frameCursor(frame);
          let value;
          try {
            value = JSON.parse(data);
            if (seq !== undefined && seq !== value?.seq) throw new Error('LIVE_EVENT_SEQUENCE_MISMATCH');
            if (!store.accept(value)) continue;
          } catch (error) {
            store.rejected(error instanceof SyntaxError ? 'LIVE_EVENT_JSON_INVALID' : error.message, seq ?? value?.seq);
            continue;
          }
          record(value);
        }
        if (discarding || buffer.length > maximumFrameLength) {
          if (!discarding) store.rejected('LIVE_FRAME_TOO_LARGE', frameCursor(buffer));
          discarding = true;
          // A frame delimiter can straddle chunks, including CRLF/CRLF.
          buffer = buffer.slice(-3);
        }
        changed();
      }
      if (!signal.aborted) store.failed('The remote execution feed closed.');
    } catch (error) { if (!signal.aborted) store.failed('Remote event delivery interrupted: ' + error.message); }
    finally { clearTimeout(timer); attempt.abort(); }
    if (signal.aborted) return;
    changed();
    await new Promise(resolve => { const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); };
      const timer = setTimeout(done, retryMs); signal.addEventListener('abort', done, { once: true }); });
  }
}
