// Runs across the estate, from published reads only. The live observer channel
// carries every run the API host admits, from any client, as it happens; the
// estate's retained activity lists the independent executions admitted in a
// window of at most 24 hours, up to its own coverage watermark. Neither names
// a capability in advance: rows say which capability each run executed, and a
// caller may narrow them. Reading either never admits a run.
export const DAY = 86400000;
const ENDED = new Set(['ended', 'returned', 'failed']);
const RETAINED_STATES = { ACTIVE: 'running', RETURNED: 'returned', FAILED: 'failed' };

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

// One row per retained run: its independent root execution names the run's
// capability; every capability it executed, nested ones included, is kept.
export function activityRows(output) {
  const runs = new Map();
  for (const i of Array.isArray(output?.instances) ? output.instances : []) {
    if (typeof i?.runId !== 'string' || !i.runId || typeof i.capabilityId !== 'string' || !i.capabilityId) continue;
    const run = runs.get(i.runId) ?? { capabilities: new Set(), root: null, first: null };
    run.capabilities.add(i.capabilityId);
    const independent = String(i.rootKinds ?? '').split(/[\s,]+/).includes('independent');
    if (independent && (!run.root || utc(i.admittedAt) < utc(run.root.admittedAt))) run.root = i;
    if (!run.first || utc(i.admittedAt) < utc(run.first.admittedAt)) run.first = i;
    runs.set(i.runId, run);
  }
  return [...runs].map(([runId, { capabilities, root, first }]) => {
    const i = root ?? first;
    return { runId, capabilityId: i.capabilityId, namespaceId: null, startedAt: i.admittedAt,
      state: RETAINED_STATES[i.state] ?? String(i.state ?? 'unknown').toLowerCase(), exitCode: null,
      capabilities: [...capabilities], source: 'retained', held: false, rootNamed: Boolean(root) };
  });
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

// The 24-hour window ending at an instant, as the activity reader takes it.
export function activityWindow(endMilliseconds) {
  const end = new Date(endMilliseconds), start = new Date(endMilliseconds - DAY);
  return { start: start.toISOString(), end: end.toISOString(), asOf: end.toISOString() };
}

// What the retained read covers, said plainly: the projection's own watermark
// and completeness, never inferred from an empty list.
export function activityCoverage(output, window) {
  const through = utc(output?.coverage?.through);
  return { through: Number.isFinite(through) ? new Date(through).toISOString() : null,
    complete: output?.coverage?.complete === true, status: output?.status ?? null,
    behind: Number.isFinite(through) && window ? through < utc(window.end) : false,
    before: Number.isFinite(through) && window ? through < utc(window.start) : false };
}

// The capability a run executed, from its retained run document.
export function retainedCapability(body, runId) {
  if (body?.status !== 'READ' || body.runId !== runId || typeof body.capabilityId !== 'string' || !body.capabilityId) return null;
  return { capabilityId: body.capabilityId, namespaceId: typeof body.namespaceId === 'string' ? body.namespaceId : null };
}
