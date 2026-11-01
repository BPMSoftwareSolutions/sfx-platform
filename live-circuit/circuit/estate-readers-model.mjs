// Projection of declared reader results. These are not raw event receipts and
// must never be fed into the testimony renderer as if the adapter captured them.
export const READER_CONTRACT = 'estate-declared-readers.v1';
const time = value => Date.parse(value);
const key = e => JSON.stringify([e.runId, e.rootExecutionId]);
const capKey = c => JSON.stringify([c.namespaceId, c.capabilityId]);
const required = condition => { if (!condition) throw new Error('ESTATE_READ_UNQUALIFIED'); };
const string = value => typeof value === 'string' && value.length > 0 && value.length <= 2048;
const list = (value, limit) => { required(value == null || Array.isArray(value) && value.length <= limit); return value ?? []; };
const readerNames = ['topology', 'activity', 'coverage', 'provenance', 'revision'];
const apiReader = name => '/sfx/v1/estate-execution/' + name;

export async function readRetainedEstate(scopes, estate, interval, asOf, read, signal) {
  const selected = scopes.estates.find(scope => scope.id === estate && scope.read === true);
  if (!selected || !string(selected.scopeId)) throw new Error('ESTATE_RESTRICTED');
  if (scopes.retained?.available !== true) throw new Error('ESTATE_RETAINED_UNAVAILABLE');
  const { start, end } = interval;
  required(Number.isFinite(scopes.retained.maximumIntervalMilliseconds) && scopes.retained.maximumIntervalMilliseconds > 0);
  if (!(time(end) > time(start)) || time(end) - time(start) > scopes.retained.maximumIntervalMilliseconds ||
      !(time(asOf) >= time(start) && time(asOf) <= time(end))) throw new Error('ESTATE_INTERVAL_INVALID');
  for (const name of readerNames) required(scopes.retained.reads?.[name] === apiReader(name));
  const reads = Object.fromEntries(await Promise.all(readerNames.map(async name => {
    const query = name === 'activity' ? '?' + new URLSearchParams({ estate, start, end, asOf }) : '';
    const path = apiReader(name) + query;
    const output = await read('/workspace/estate-execution/' + name + query, signal);
    if (output?.contractId !== 'estate-' + name + '-result.v1' || !(output.status === 'READ' || name === 'activity' && output.status === 'PARTIAL'))
      throw new Error('ESTATE_' + name.toUpperCase() + '_READ_FAILED');
    return [name, { capability: 'read-estate-execution-' + name, method: 'GET', path, output }];
  })));
  return { contractId: READER_CONTRACT, snapshotId: 'read-bundle:' + crypto.randomUUID(),
    reads, readAt: new Date().toISOString(), asOf, interval, estate: reads.topology.output.estate,
    authorization: { principalId: scopes.principalId, scopeId: selected.scopeId, read: true, basis: 'Signed-in scope and authorized estate reads' },
    cursor: reads.activity.output.cursor ?? null, resumeMode: 'full-read',
    coverage: { complete: false, through: reads.activity.output.coverage?.through ?? null,
      basis: 'Five independent reads. Retained activity currently excludes runs executed by the new API.' } };
}

export function validateReaderSnapshot(doc, expected = {}) {
  required(doc?.contractId === READER_CONTRACT && string(doc.snapshotId));
  required(doc.authorization?.read === true && string(doc.authorization.principalId) && string(doc.authorization.scopeId));
  if (expected.principalId && expected.principalId !== doc.authorization.principalId) throw new Error('ESTATE_ACTOR_MISMATCH');
  required(string(doc.estate?.id) && string(doc.estate.revision));
  if (expected.estate && expected.estate !== doc.estate.id) throw new Error('ESTATE_SCOPE_MISMATCH');
  required(Number.isFinite(time(doc.asOf)) && Number.isFinite(time(doc.readAt)) && time(doc.interval?.end) > time(doc.interval?.start));
  required(time(doc.interval.end) - time(doc.interval.start) <= 86400000 && time(doc.asOf) >= time(doc.interval.start) && time(doc.asOf) <= time(doc.interval.end));
  required((!expected.start || expected.start === doc.interval.start) && (!expected.end || expected.end === doc.interval.end));
  required(!expected.at || time(expected.at) === time(doc.asOf));
  required(doc.resumeMode === 'full-read' && doc.coverage?.complete === false);
  for (const name of readerNames) {
    const r = doc.reads?.[name]; required(r?.capability === 'read-estate-execution-' + name && (r.method === 'GET' ?
      r.path?.split('?')[0] === apiReader(name) && !r.runId : /^[0-9a-f-]{36}$/i.test(r.runId)));
    required(r.output?.contractId === `estate-${name}-result.v1` && ['READ', ...(name === 'activity' ? ['PARTIAL'] : [])].includes(r.output.status));
  }
  const { topology: { output: topology }, activity: { output: activity }, coverage: { output: coverage }, provenance: { output: provenance }, revision: { output: revision } } = doc.reads;
  required(topology.estate?.id === doc.estate.id && topology.scope?.read === true && topology.scope.namespaceId === doc.authorization.scopeId);
  const caps = list(topology.capabilities, 500), capKeys = new Set();
  for (const c of caps) { required(string(c.namespaceId) && string(c.capabilityId) && !capKeys.has(capKey(c))); capKeys.add(capKey(c)); }
  for (const r of list(topology.relationships, 2000)) required(Array.isArray(r.from) && r.from.length === 2 && r.from.every(string) && Array.isArray(r.to) && r.to.length === 2 && r.to.every(string));
  const instances = list(activity.instances, 5000), ids = new Set();
  required(activity.counts?.admittedInstances === instances.length);
  // SQL datetime values in interval echoes have no timezone; they are the exact
  // UTC request fields, not browser-local times.
  const utc = value => typeof value === 'string' ? time(/[Zz]|[+-]\d\d:\d\d$/.test(value) ? value : value + 'Z') : NaN;
  required(utc(activity.interval?.start) === time(doc.interval.start) && utc(activity.interval?.end) === time(doc.interval.end));
  for (const e of instances) {
    required(string(e.runId) && string(e.rootExecutionId) && string(e.capabilityId) && Number.isFinite(time(e.admittedAt)) && !ids.has(key(e)));
    required(time(e.admittedAt) >= time(doc.interval.start) && time(e.admittedAt) < time(doc.interval.end) && time(e.admittedAt) <= time(doc.asOf));
    required(['ACTIVE', 'RETURNED', 'FAILED'].includes(e.state)); ids.add(key(e));
  }
  for (const s of list(coverage.sources, 100)) required(string(s.sourceId) && ['connected', 'disconnected', 'restricted', 'not-captured', 'partial'].includes(s.state));
  list(coverage.gaps, 50); list(coverage.diagnostics, 50); list(coverage.ingressGaps, 100);
  for (const output of [provenance, revision]) {
    const seen = new Set();
    for (const e of list(output.instances, 200)) { required(string(e.runId) && string(e.rootExecutionId) && !seen.has(key(e))); seen.add(key(e)); }
  }
  return doc;
}
export function projectReaderEstate(doc, { at = doc.asOf, source = '', capability = '' } = {}) {
  validateReaderSnapshot(doc);
  const cutoff = Math.min(time(at), time(doc.interval.end)), fresh = cutoff === time(doc.asOf);
  const output = name => doc.reads[name].output;
  const reference = (name, instance) => {
    const r = doc.reads[name];
    return { reader: r.capability, ...(r.method === 'GET' ? { method: 'GET', outputPath: r.path }
      : { runId: r.runId, outputPath: '/workspace/runs/' + r.runId + '/output' }), instance: key(instance) };
  };
  const diagnostics = [{ state: 'partial', detail: 'Declared reader results are independent reads. Source histories, terminal timestamps and timed correlations are not returned; no raw event receipts are synthesized.' }];
  if (!fresh) diagnostics.push({ state: 'not-captured', detail: 'The selected instant needs a new owner read. Later outcomes and provenance are withheld until it completes.' });
  if (output('topology').truncated) diagnostics.push({ state: 'partial', detail: 'Topology was truncated by the declared reader.' });
  for (const name of ['provenance', 'revision']) if ((output(name).instances?.length ?? 0) >= 200) diagnostics.push({ state: 'partial', detail: `${name} reached its 200-instance bound; continuation is unavailable.` });
  if (fresh && output('activity').counts.conflictsWithheld) diagnostics.push({ state: 'conflicting-identity', detail: `Owner reports ${output('activity').counts.conflictsWithheld} withheld conflicts.` });
  const caps = output('topology').capabilities.map(c => ({ ...c, revision: c.revision ?? 'Revision unavailable', key: capKey(c), executions: [] }));
  const provenance = new Map((output('provenance').instances ?? []).map(e => [key(e), e]));
  const revisions = new Map((output('revision').instances ?? []).map(e => [key(e), e]));
  const executions = [];
  for (const row of output('activity').instances ?? []) {
    if (time(row.admittedAt) > cutoff) continue;
    const matching = caps.filter(c => c.capabilityId === row.capabilityId), cap = matching.length === 1 ? matching[0] : null;
    const visible = value => fresh && Number.isFinite(time(value?.observedAt)) && time(value.observedAt) <= cutoff ? value : null;
    const p = visible(provenance.get(key(row))), revision = visible(revisions.get(key(row)));
    const ingress = p?.ingress?.classification === 'AUTHORITATIVE_CAPTURE' ? p.ingress : p?.ingress ?
      { classification: p.ingress.classification, classificationBasis: p.ingress.classificationBasis, callerSuppliedLabel: p.ingress.callerSuppliedLabel } : null;
    const parent = p?.parent?.parentRootExecutionId ? { runId: row.runId, rootExecutionId: p.parent.parentRootExecutionId,
      invokingCellId: p.parent.invokingCellId, invokingCellExecutionId: p.parent.invokingCellExecutionId, readerReference: reference('provenance', row), basis: 'Current admission provenance; per-field capture times unavailable' } : null;
    const state = fresh && row.state === 'RETURNED' ? 'reader-returned' : fresh && row.state === 'FAILED' ? 'reader-failed' : 'outcome-unconfirmed';
    const e = { ...row, key: key(row), namespaceId: cap?.namespaceId, capabilityKey: cap?.key ?? '', sourceId: row.sources,
      state, ownerOutcome: fresh && ['RETURNED', 'FAILED'].includes(row.state), occurredAt: row.admittedAt,
      recordedAt: row.admittedAt, authorityRevision: revision?.authorityRevision, admissionRef: row.evidenceRef,
      ingress, parent, rootKind: p?.rootKind === 'independent' && ingress?.receiptRef ? 'independent' : p?.rootKind === 'nested' ? 'child' : 'unknown',
      facts: [], correlation: null, readerEvidence: fresh ? { activity: { ...reference('activity', row), value: row },
        ...(p ? { provenance: { ...reference('provenance', row), value: { ...p, correlations: undefined }, basis: 'Current admission provenance; per-field capture times unavailable; untimed correlation values withheld' } } : {}),
        ...(revision ? { revision: { ...reference('revision', row), value: revision } } : {}) } : { state: 'Selected instant awaits an owner read; later reader payloads withheld' } };
    if (source && !(row.sources ?? '').split(';').includes(source) || capability && e.capabilityKey !== capability) continue;
    executions.push(e); cap?.executions.push(e);
    if (!cap) diagnostics.push({ state: 'unresolved-identity', detail: `${row.rootExecutionId}: capability namespace is not uniquely resolved by the topology reader.` });
    if (!e.ownerOutcome) diagnostics.push({ state: 'missing-return', detail: `${row.rootExecutionId}: no returned/failed outcome reported at this cutoff. ACTIVE does not prove continued liveness.` });
    if (!revision?.authorityRevision || revision.state !== 'CURRENT') diagnostics.push({ state: 'revision-gap', detail: `${row.rootExecutionId}: ${revision?.state ?? 'Revision unavailable'}. Current scene is separate from execution authority.` });
    if (!row.evidenceRef) diagnostics.push({ state: 'not-captured', detail: `${row.rootExecutionId}: the reader reports an admitted instance without an admission receipt reference.` });
    if (!ingress?.receiptRef) diagnostics.push({ state: 'not-captured', detail: `${row.rootExecutionId}: authoritative ingress attribution is unavailable.` });
    if (p?.correlations) diagnostics.push({ state: 'not-captured', detail: `${row.rootExecutionId}: current correlation references exist, but their capture times are unavailable. They are withheld from playback grouping.` });
  }
  const calls = [];
  for (const child of executions) {
    const p = child.parent, parent = p && executions.find(e => e.key === key(p));
    if (parent && parent !== child && p.invokingCellId && p.invokingCellExecutionId) calls.push({ ...p, parent, child });
  }
  for (const gap of output('coverage').gaps ?? []) if (time(gap.availableAt) <= cutoff) diagnostics.push({ state: 'not-captured', detail: gap.detailRef ?? 'Owner reports a capture gap.' });
  const sources = (output('coverage').sources ?? []).map(s => ({ id: s.sourceId, label: s.label, state: 'not-captured',
    detail: `Current reader reports ${s.state}; watermark ${s.watermark ?? 'unavailable'}. Historical source status is unavailable.` }));
  const relationships = (output('topology').relationships ?? []).map(r => ({ ...r, from: JSON.stringify(r.from), to: JSON.stringify(r.to) }))
    .filter(r => r.admitted === true && string(r.relationshipRef) && string(r.revision) && caps.some(c => c.key === r.from) && caps.some(c => c.key === r.to));
  return { capabilities: caps, executions, calls, relationships, sources, diagnostics, sessions: new Map(), interactions: [], events: [],
    complete: false, cutoff, counts: { distinct: executions.length, returned: executions.filter(e => e.state === 'reader-returned').length,
      failed: executions.filter(e => e.state === 'reader-failed').length, unconfirmed: executions.filter(e => !e.ownerOutcome).length } };
}
