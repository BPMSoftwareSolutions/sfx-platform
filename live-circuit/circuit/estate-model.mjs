// Browser projection contract proposal. No installed capability identity is
// asserted here. Owner-produced snapshots must authorize this exact resource.
export const CONTRACT = 'estate-execution.v1';
export const LIMITS = { capabilities: 500, events: 5000, relationships: 2000, sources: 100 };
export const instant = value => typeof value === 'string' ? Date.parse(value) : NaN;
// Timing belongs to the execution's own admission and terminal facts, never
// transport arrival times or another root's completion.
export function executionTiming(execution) {
  const start = instant(execution?.occurredAt), end = instant(execution?.terminal?.occurredAt);
  return { startedAt: Number.isFinite(start) ? new Date(start).toISOString() : null,
    finishedAt: Number.isFinite(end) ? new Date(end).toISOString() : null,
    durationMs: Number.isFinite(start) && Number.isFinite(end) && end >= start ? end - start : null };
}
export const capabilityKey = value => JSON.stringify([value.namespaceId, value.capabilityId]);
export const executionKey = value => JSON.stringify([value.runId, value.rootExecutionId]);
const text = value => typeof value === 'string' && value.length > 0 && value.length <= 1024;
const require = (condition, code) => { if (!condition) throw new Error(code); };
const kinds = new Set(['admission', 'activity', 'return', 'failure', 'run-end', 'testimony', 'correlation', 'interaction', 'gap']);
const canonical = value => JSON.stringify(value, (_, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
const admissionIdentity = event => canonical(Object.fromEntries(['runId', 'rootExecutionId', 'namespaceId', 'capabilityId', 'admissionRef',
  'authorityRevision', 'sourceId', 'rootKind', 'ingress', 'parent', 'occurredAt'].map(key => [key, event[key]])));
export const availableAt = event => Math.max(instant(event.occurredAt), instant(event.recordedAt));

// The kernel can report a failed cell before the enclosing invocation returns.
// Its return receipt carries the disposition for that execution root.
export function executionOutcome(fact) {
  if (fact.kind === 'return') return fact.disposition === 'failed' ? 'failed' : 'returned';
  if (fact.kind === 'failure' && fact.observationType !== 'execution-failure-testimony.v1') return 'failed';
  return null;
}

export function validateSnapshot(doc, expected = {}) {
  require(doc?.contractId === CONTRACT, 'ESTATE_CONTRACT_MISMATCH');
  require(doc.authorization?.read === true && text(doc.authorization.principalId) && text(doc.authorization.scopeId), 'ESTATE_AUTHORIZATION_REQUIRED');
  require(!expected.principalId || doc.authorization.principalId === expected.principalId, 'ESTATE_ACTOR_MISMATCH');
  require(text(doc.estate?.id) && text(doc.estate?.revision) && text(doc.snapshotId), 'ESTATE_REVISION_REQUIRED');
  require(!expected.estate || doc.estate.id === expected.estate, 'ESTATE_SCOPE_MISMATCH');
  require(Number.isFinite(instant(doc.asOf)) && Number.isFinite(instant(doc.interval?.start)) &&
    instant(doc.interval.start) < instant(doc.interval?.end), 'ESTATE_INTERVAL_INVALID');
  require(!expected.start || doc.interval.start === expected.start, 'ESTATE_INTERVAL_MISMATCH');
  require(!expected.end || doc.interval.end === expected.end, 'ESTATE_INTERVAL_MISMATCH');
  require(text(doc.cursor) && typeof doc.coverage?.complete === 'boolean', 'ESTATE_COVERAGE_REQUIRED');
  for (const [key, limit] of Object.entries(LIMITS)) require(Array.isArray(doc[key]) && doc[key].length <= limit, 'ESTATE_BOUNDS_INVALID');
  const caps = new Set();
  for (const cap of doc.capabilities) {
    require(text(cap.capabilityId) && text(cap.namespaceId) && text(cap.revision), 'CAPABILITY_IDENTITY_REQUIRED');
    const key = capabilityKey(cap); require(!caps.has(key), 'DUPLICATE_CAPABILITY'); caps.add(key);
  }
  for (const event of doc.events) {
    require(text(event.eventId) && kinds.has(event.kind) && Number.isFinite(availableAt(event)), 'ESTATE_EVENT_INVALID');
    if (event.kind === 'run-end') require(text(event.runId), 'RUN_IDENTITY_REQUIRED');
    else if (!['interaction', 'gap'].includes(event.kind)) require(text(event.runId) && text(event.rootExecutionId), 'EXECUTION_IDENTITY_REQUIRED');
    if (event.kind === 'admission') require(text(event.admissionRef) && text(event.authorityRevision) && text(event.namespaceId) && text(event.capabilityId), 'ADMISSION_EVIDENCE_REQUIRED');
  }
  for (const source of doc.sources) require(text(source?.id) && Number.isFinite(availableAt(source)) &&
    ['connected', 'disconnected', 'restricted', 'not-captured', 'partial'].includes(source.state), 'SOURCE_COVERAGE_INVALID');
  for (const relationship of doc.relationships) require(relationship && text(relationship.from) && text(relationship.to), 'RELATIONSHIP_IDENTITY_INVALID');
  return doc;
}

// Counts are admissions in [start,end), distinct by (runId,rootExecutionId).
// Receipt identity deduplicates delivery, never establishes execution identity.
// Conflicting event IDs are withheld; late facts become visible at recordedAt.
export function projectEstate(doc, { at = doc.asOf, source = '', capability = '' } = {}) {
  validateSnapshot(doc);
  const cutoff = Math.min(instant(at), instant(doc.asOf), instant(doc.interval.end));
  const start = instant(doc.interval.start), end = instant(doc.interval.end);
  const unique = new Map(), conflicts = new Set(), diagnostics = [];
  for (const event of doc.events) {
    if (availableAt(event) > cutoff) continue;
    if (unique.has(event.eventId) && canonical(unique.get(event.eventId)) !== canonical(event)) conflicts.add(event.eventId);
    else unique.set(event.eventId, event);
  }
  for (const id of conflicts) { unique.delete(id); diagnostics.push({ state: 'conflicting-identity', detail: `Conflicting event ${id} withheld.` }); }
  const events = [...unique.values()].sort((a, b) => availableAt(a) - availableAt(b) || a.eventId.localeCompare(b.eventId));
  const runEnds = new Map(events.filter(e => e.kind === 'run-end').map(e => [e.runId, e]));
  const caps = new Map(doc.capabilities.map(cap => [capabilityKey(cap), { ...cap, key: capabilityKey(cap), executions: [] }]));
  const executions = new Map();
  for (const event of events.filter(e => e.kind === 'admission' && instant(e.occurredAt) >= start && instant(e.occurredAt) < end)) {
    const key = executionKey(event), prior = executions.get(key);
    if (prior) {
      if (prior.admissionIdentity !== admissionIdentity(event)) {
        prior.conflict = true; diagnostics.push({ state: 'unresolved-identity', detail: `Conflicting admission for ${event.rootExecutionId}.` });
      }
      continue;
    }
    executions.set(key, { ...event, key, admissionIdentity: admissionIdentity(event), capabilityKey: capabilityKey(event), state: 'outcome-unconfirmed', facts: [], correlation: null, runEnd: runEnds.get(event.runId) });
  }
  for (const event of events) {
    const execution = executions.get(executionKey(event));
    if (event.kind === 'gap') diagnostics.push({ state: event.state ?? 'not-captured', detail: event.detail ?? 'Capture gap recorded.' });
    if (!execution) continue;
    if (event.kind === 'correlation' && text(event.correlationRef) && text(event.evidenceRef)) execution.correlation = event.correlationRef;
    if (event.kind !== 'admission') execution.facts.push(event);
    // Terminal state needs its own receipt. A timeout or missing return is not failure.
    const outcome = executionOutcome(event);
    if (outcome && text(event.evidenceRef)) {
      if (execution.terminal && (execution.terminal.kind !== event.kind || execution.terminal.evidenceRef !== event.evidenceRef)) {
        execution.conflict = true; diagnostics.push({ state: 'conflicting-outcome', detail: `Conflicting terminal evidence for ${execution.rootExecutionId}.` });
      }
      execution.state = outcome; execution.terminal = event;
    } else if (['activity', 'failure'].includes(event.kind) && text(event.evidenceRef) && !execution.terminal) execution.state = 'observed-activity';
  }
  const all = [...executions.values()].filter(e => !e.conflict);
  const visible = all.filter(e => (!source || e.sourceId === source) && (!capability || e.capabilityKey === capability));
  for (const execution of visible) {
    const cap = caps.get(execution.capabilityKey);
    if (cap) cap.executions.push(execution);
    else diagnostics.push({ state: 'unresolved-identity', detail: `Execution ${execution.rootExecutionId} has no visible canonical capability.` });
    if (!execution.terminal) diagnostics.push({ state: 'missing-return', detail: `${execution.rootExecutionId}: no return captured at this instant.` });
    if (cap && cap.revision !== execution.authorityRevision) diagnostics.push({ state: 'revision-gap', detail: `${execution.rootExecutionId}: current declaration differs from captured authority.` });
  }
  const calls = [];
  for (const child of visible) {
    const p = child.parent;
    if (!p?.rootExecutionId || !p.runId || !p.invokingCellId || !p.invokingCellExecutionId || !p.evidenceRef) continue;
    const parent = all.find(e => e.key === executionKey(p));
    if (parent && parent.key !== child.key) calls.push({ parent, child, ...p });
    else diagnostics.push({ state: 'parent-unavailable', detail: `${child.rootExecutionId}: recorded parent is outside this visible interval.` });
  }
  const relationships = doc.relationships.filter(r => r.admitted === true && text(r.relationshipRef) && text(r.revision) && caps.has(r.from) && caps.has(r.to));
  const sessions = new Map();
  for (const e of visible) if (e.correlation) {
    if (!sessions.has(e.correlation)) sessions.set(e.correlation, []);
    sessions.get(e.correlation).push(e);
  }
  const sourceStates = new Map();
  for (const source of doc.sources.filter(s => availableAt(s) <= cutoff).sort((a, b) => availableAt(a) - availableAt(b))) sourceStates.set(source.id, source);
  const sources = [...sourceStates.values()];
  const complete = doc.coverage.complete && instant(doc.coverage.through) >= end && cutoff >= end &&
    !diagnostics.length && sources.every(s => s.state === 'connected');
  return { capabilities: [...caps.values()], executions: visible, calls, relationships, sessions, diagnostics, sources, events,
    liveRunning: doc.delivery === 'remote-event-stream' && cutoff === instant(doc.asOf) && doc.liveRunningKeys ? new Set(doc.liveRunningKeys) : null,
    interactions: events.filter(e => e.kind === 'interaction' && (!source || e.sourceId === source) && instant(e.occurredAt) >= start && instant(e.occurredAt) < end),
    complete, cutoff, counts: { distinct: visible.length, returned: visible.filter(e => e.state === 'returned').length,
      failed: visible.filter(e => e.state === 'failed').length, unconfirmed: visible.filter(e => !e.terminal).length } };
}

// Focus by execution identity before collapsing to canonical capability nodes.
// Only evidenced invocation edges extend a running tree; declared dependencies,
// shared sessions and other invocations of the same capability cannot extend it.
export function filterEstateActivity(model, activity = 'running') {
  if (activity === 'all') return model;
  const finished = e => !!(e.terminal || e.ownerOutcome) || ['returned', 'failed', 'reader-returned', 'reader-failed'].includes(e.state);
  const visible = new Set(model.executions.map(e => e.key));
  const selected = new Set(model.executions.filter(e => activity === 'invoked' ||
    !finished(e) && !e.runEnd && (!model.liveRunning || model.liveRunning.has(e.key))).map(e => e.key));
  const neighbors = new Map();
  for (const { parent, child } of model.calls) {
    if (!visible.has(parent.key) || !visible.has(child.key)) continue;
    for (const [from, to] of [[parent.key, child.key], [child.key, parent.key]]) {
      if (!neighbors.has(from)) neighbors.set(from, []);
      neighbors.get(from).push(to);
    }
  }
  const queue = [...selected];
  for (let i = 0; i < queue.length; i++) for (const next of neighbors.get(queue[i]) ?? []) {
    if (!selected.has(next)) { selected.add(next); queue.push(next); }
  }
  const executions = model.executions.filter(e => selected.has(e.key));
  const byCapability = new Map();
  for (const e of executions) {
    if (!byCapability.has(e.capabilityKey)) byCapability.set(e.capabilityKey, []);
    byCapability.get(e.capabilityKey).push(e);
  }
  const capabilities = model.capabilities.filter(c => byCapability.has(c.key)).map(c => ({ ...c, executions: byCapability.get(c.key) }));
  return { ...model, capabilities, executions,
    calls: model.calls.filter(c => selected.has(c.parent.key) && selected.has(c.child.key)),
    relationships: model.relationships.filter(r => byCapability.has(r.from) && byCapability.has(r.to)),
    sessions: new Map([...model.sessions].map(([id, items]) => [id, items.filter(e => selected.has(e.key))]).filter(([, items]) => items.length)),
    counts: { distinct: executions.length, returned: executions.filter(e => ['returned', 'reader-returned'].includes(e.state)).length,
      failed: executions.filter(e => ['failed', 'reader-failed'].includes(e.state)).length, unconfirmed: executions.filter(e => !finished(e)).length } };
}

export function selectionFromUrl(url, now = Date.now()) {
  const q = new URL(url, 'https://local.invalid').searchParams;
  const end = Number.isFinite(instant(q.get('end'))) ? q.get('end') : new Date(now).toISOString();
  const start = Number.isFinite(instant(q.get('start'))) && instant(q.get('start')) < instant(end) ? q.get('start') : new Date(instant(end) - 900000).toISOString();
  const screen = ['estate', 'capability', 'execution', 'provenance', 'sessions', 'coverage', 'interval', 'flight-plans', 'recordings', 'flight'].includes(q.get('screen')) ? q.get('screen') : 'estate';
  return { screen, agent: q.get('agent') ?? '', flight: q.get('flight') ?? '', flightTab: ['monitor','plan','evaluation','evidence'].includes(q.get('flightTab')) ? q.get('flightTab') : 'monitor', estate: q.get('estate') ?? '', capability: q.get('capability') ?? '', execution: q.get('execution') ?? '',
    cell: q.get('cell') ?? '', source: q.get('source') ?? '', session: q.get('session') ?? '', start, end,
    activity: ['running', 'invoked', 'all'].includes(q.get('activity')) ? q.get('activity') : 'running',
    mode: q.get('mode') === 'retained' ? 'retained' : 'live', at: Number.isFinite(instant(q.get('at'))) ? q.get('at') : end,
    view: q.get('view') === 'paged' ? 'paged' : 'linear', layout: q.get('layout') === 'separate' ? 'separate' : 'combined' };
}
export function selectionUrl(state) {
  return '/circuit/estate?' + new URLSearchParams(Object.entries(state).filter(([, v]) => v !== '' && v != null));
}
