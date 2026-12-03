// Runs across the estate, from published reads only. The live observer channel
// carries every run the API host admits, from any client, as it happens. It
// names no capability in advance: rows say which capability each run executed,
// and a reader may narrow them. The identity database retains every run; the
// API host lists the caller's newest first and reads any of them by its ID.
// Reading never admits a run.
const ENDED = new Set(['ended', 'completed', 'returned', 'failed']);

// Host times carry up to seven fractional digits, and interval echoes omit the
// zone: both are the exact UTC fields the reader was given.
export function utc(value) {
  if (typeof value !== 'string' || !value) return NaN;
  const [, head, fraction = '', zone] = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)?$/i.exec(value) ?? [];
  if (!head) return Date.parse(value);
  return Date.parse(`${head}.${(fraction + '000').slice(0, 3)}${zone ?? 'Z'}`);
}
export const bareRunId = id => typeof id === 'string' && id ? id.replace(/^s(?:fx|da)-api:/, '') : null;
export const ended = row => ENDED.has(row?.state);
export const executed = (row, capabilityId) => row?.capabilityId === capabilityId || Boolean(row?.capabilities?.includes(capabilityId));

// A run the page observed from its start. Its identity and capability are the
// ones the channel's own record names; the first graph only fills a gap.
export function liveRow(run) {
  const start = run?.startRecord ?? {}, subject = start.api?.subject ?? {};
  const end = run.events?.findLast(e => e.record?.kind === 'run-end')?.record;
  const graphs = [run.graph, ...(run.graphs?.values() ?? [])].filter(Boolean).map(g => String(g.graphId ?? '').replace(/^graph:/, '')).filter(Boolean);
  return { runId: start.api?.runId ?? bareRunId(start.runId ?? run.id), capabilityId: subject.capabilityId ?? graphs[0] ?? null,
    namespaceId: subject.namespaceId ?? null, startedAt: start.payload?.at ?? start.receivedAt ?? null,
    endedAt: end?.payload?.at ?? end?.receivedAt ?? null, state: run.ended ? 'ended' : 'running', exitCode: run.exitCode ?? null,
    capabilities: [...new Set(graphs)], source: 'live', held: !run.ambiguous };
}

// A run whose start came before this page subscribed: the channel names it on
// every record, but its evidence here begins part-way through.
export function joinedRow(record) {
  const subject = record?.api?.subject ?? {};
  return { runId: record?.api?.runId ?? bareRunId(record?.runId), capabilityId: subject.capabilityId ?? null,
    namespaceId: subject.namespaceId ?? null, startedAt: null, seenAt: record?.receivedAt ?? null,
    state: record?.kind === 'run-end' ? 'ended' : 'running', exitCode: null, capabilities: [], source: 'live', held: false, joined: true };
}

// One row per run the identity database retains for the caller, as the API
// host lists them (retained-run-list.v1). A run with no completion is not
// assumed to be running: it may have been lost before it completed.
export function retainedRows(body) {
  if (body?.contractId !== 'retained-run-list.v1' || body.status !== 'READ' || !Array.isArray(body.runs)) return null;
  return body.runs.filter(r => typeof r?.runId === 'string' && r.runId && typeof r.capabilityId === 'string' && r.capabilityId)
    .map(r => ({ runId: r.runId, capabilityId: r.capabilityId, namespaceId: r.namespaceId ?? null, startedAt: r.admittedAt ?? null,
      endedAt: r.completedAt ?? null, state: r.state ?? (r.completedAt ? 'ended' : 'not completed'), exitCode: r.exitCode ?? null,
      captureStatus: r.captureStatus ?? null, capabilities: [r.capabilityId], source: 'retained', held: false }));
}

// Live rows win: they are newer than any retained projection of the same run.
export function mergeRuns(live = [], retained = []) {
  const rows = new Map();
  for (const row of [...retained, ...live]) {
    if (!row?.runId) continue;
    const prior = rows.get(row.runId);
    rows.set(row.runId, prior ? { ...prior, ...row, capabilities: [...new Set([...(prior.capabilities ?? []), ...(row.capabilities ?? [])])],
      startedAt: row.startedAt ?? prior.startedAt } : row);
  }
  const at = row => utc(row.startedAt ?? row.seenAt);
  return [...rows.values()].sort((a, b) => (Number.isFinite(at(b)) ? at(b) : -Infinity) - (Number.isFinite(at(a)) ? at(a) : -Infinity));
}

// The capability a run executed, from its retained run document.
export function retainedCapability(body, runId) {
  if (body?.status !== 'READ' || body.runId !== runId || typeof body.capabilityId !== 'string' || !body.capabilityId) return null;
  return { capabilityId: body.capabilityId, namespaceId: typeof body.namespaceId === 'string' ? body.namespaceId : null };
}
