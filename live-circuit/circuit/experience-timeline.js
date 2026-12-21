// A run's timeline as the experience plays it (experience/contracts/timeline.schema.json), from the run's retained
// events as the console reads them (/workspace/runs/<id>/events, or its stream while it runs): each event made the
// console's record (observe-panel.js apiRecord), the run built as the console builds it (deck-trace.js), and its
// executions as the estate draws them (nested-execution.js runExecutions). Each execution says the execution and
// operation that invoked it, when it was admitted and returned and what it returned, and its operations in its graph's
// order (scenarios from the entry along selection edges, each scenario's operations along sequence edges), each with
// every time it ran as the run's cell testimonies say. Times are milliseconds from the run's start. Nothing else is kept:
// no request, answer, input or output value. Pure: the page hands the events it read, and the graphs it read for a
// graph.captured marker that carried none.
//   recordsOf(events, graphs) → the console's records of the events the page read
//   admittedOf(events) → the capability the run's admission names, or null
//   timelineOf(records, { at, admitted }) → { timeline, roots: Map<key, rootExecutionId>, run } | { refused: true }: a run whose records
//                                 name no single execution is read as its admission (admitted) names it (ownRecords), with its entry
//   keptOutcome(built, { capability, by, cell }) → the outcome a region's panel reads, as the run's testimony keeps it
import { newRun, applyRecord, capturedTimestamp } from './deck-trace.js';
import { runExecutions, executionGraph, nestedInvocations } from './nested-execution.js';
import { apiRecord, inlineGraph } from './observe-panel.js';
import { localName, W, streamBindings } from './experience-data.js';
import { bareRunId } from './estate-runs.mjs';

const CELL = /^cell:[a-z]+:/;
const operationOf = cellId => String(cellId).replace(CELL, '');
const isText = v => typeof v === 'string' && v.length > 0;

// The operations of one captured graph in the graph's order. An operation is a cell whose parent is a scenario cell.
export function graphOperations(graph, entry) {
  const cells = Array.isArray(graph?.cells) ? graph.cells.filter(c => c && isText(c.cellId)) : [];
  const edges = Array.isArray(graph?.edges) ? graph.edges.filter(e => e && isText(e.from?.cellId) && isText(e.to?.cellId)) : [];
  const scenarios = cells.filter(c => c.kind === 'scenario').map(c => c.cellId);
  const isScenario = new Set(scenarios);
  const selections = edges.filter(e => e.kind === 'selection' && isScenario.has(e.from.cellId) && isScenario.has(e.to.cellId) && e.from.cellId !== e.to.cellId);
  const named = entry ? scenarios.find(s => s === 'cell:scenario:' + entry) : undefined;
  const first = named ?? scenarios.find(s => !selections.some(e => e.to.cellId === s)) ?? scenarios[0];
  const order = [], queue = first ? [first] : [];
  while (queue.length) {
    const s = queue.shift();
    if (order.includes(s)) continue;
    order.push(s);
    for (const e of selections) if (e.from.cellId === s && !order.includes(e.to.cellId)) queue.push(e.to.cellId);
  }
  for (const s of scenarios) if (!order.includes(s)) order.push(s);
  return order.flatMap(scenario => {
    const ops = cells.filter(c => c.parentCellId === scenario && c.kind !== 'scenario');
    const ids = new Set(ops.map(c => c.cellId));
    const sequence = edges.filter(e => e.kind === 'sequence' && ids.has(e.from.cellId) && ids.has(e.to.cellId) && e.from.cellId !== e.to.cellId);
    const incoming = new Map(ops.map(c => [c.cellId, sequence.filter(e => e.to.cellId === c.cellId).length]));
    const sorted = [], placed = new Set();
    while (sorted.length < ops.length) {
      const next = ops.find(c => !placed.has(c.cellId) && incoming.get(c.cellId) === 0) ?? ops.find(c => !placed.has(c.cellId));
      placed.add(next.cellId); sorted.push(next);
      for (const e of sequence) if (e.from.cellId === next.cellId) incoming.set(e.to.cellId, (incoming.get(e.to.cellId) ?? 1) - 1);
    }
    return sorted.map(c => ({ cellId: c.cellId, operationId: operationOf(c.cellId), scenario }));
  });
}

// The console's records of the events, in cursor order: a graph.captured marker carries the graph read for it.
export const recordsOf = (events, graphs = new Map()) => [...events].sort((a, b) => a.cursor - b.cursor)
  .map(e => apiRecord(e, inlineGraph(e) ?? (e.kind === 'graph.captured' ? graphs.get(e.payload?.rootExecutionId) ?? e.payload : null)))
  .filter(Boolean);

// The capability a run's admission names, from its events (the console keeps no record of the admission), or null.
export const admittedOf = events => {
  const subject = (events ?? []).find(e => e?.kind === 'run.admitted')?.payload?.capability?.subject;
  return isText(subject) ? subject : null;
};

// A run that also ran graphs outside its own invocations names no single execution: the API catalogue's publisher runs every fixture's
// graph under one root, and a for-each can invoke a capability again and again under one root. Its admission names its own: the records
// under the admitted capability's root execution and under each execution it invoked once, as Explorer reads a recorded run
// (console-sources.js invocationTree), each edge kept where the cell execution it leaves is one of them. An execution invoked again under
// one root is left out, never joined to another's testimony.
function ownRecords(records, capability) {
  const key = 'execution:graph:' + capability;
  const invoked = records.map(r => r.payload).filter(p => p?.observationType === 'nested-capability-invocation.v1' && isText(p.rootExecutionId));
  const times = new Map();
  for (const p of invoked) times.set(p.rootExecutionId, (times.get(p.rootExecutionId) ?? 0) + 1);
  const tree = new Set([key]);
  for (let grew = true; grew;) {
    grew = false;
    for (const p of invoked) if (tree.has(p.parentRootExecutionId) && !tree.has(p.rootExecutionId) && times.get(p.rootExecutionId) === 1) { tree.add(p.rootExecutionId); grew = true; }
  }
  const owners = new Map();
  for (const { payload: p } of records) if (isText(p?.cellExecutionId) && isText(p.rootExecutionId)) owners.set(p.cellExecutionId, new Set([...(owners.get(p.cellExecutionId) ?? []), p.rootExecutionId]));
  const owned = p => isText(p?.rootExecutionId) ? tree.has(p.rootExecutionId)
    : p?.testimonyType === 'edge-execution-testimony.v1' && [...(owners.get(p.sourceCellExecutionId) ?? [])].some(root => tree.has(root)) && owners.get(p.sourceCellExecutionId).size === 1;
  return { records: records.filter(r => r.kind !== 'observation' || owned(r.payload)), entry: { capability, key } };
}

// The run as the console builds it from its records: its start first, each record applied at its own instant.
export function runOf(records) {
  const start = records.find(r => r.kind === 'run-start');
  if (!start) return null;
  const run = newRun(start);
  run.id = start.api?.runId ?? bareRunId(run.id);
  for (const r of records) if (r !== start) applyRecord(run, r, capturedTimestamp(r.receivedAt));
  return run;
}

export function timelineOf(records, { at = new Date().toISOString(), entry = null, admitted = null } = {}) {
  const run = runOf(records);
  const xs = run ? runExecutions(run, entry) : [];
  if (!xs.length) {
    const own = !entry && isText(admitted) ? ownRecords(records, admitted) : null;
    return own ? timelineOf(own.records, { at, entry: own.entry }) : { refused: true };
  }
  const t0 = capturedTimestamp(run.startedAt);
  const ms = t => (Number.isFinite(t) && Number.isFinite(t0) ? Math.max(0, Math.round(t - t0)) : null);
  const msAt = v => ms(capturedTimestamp(v));
  // Each nested execution's key is the cursor of the record that admitted it; the run's own is root.
  const seqOf = new Map(run.events.map(({ record }) => [record.payload, record.seq]));
  const keyOf = new Map(xs.map(x => [x.key, x.invocation ? String(seqOf.get(x.invocation)) : 'root']));
  const returned = new Map();
  for (const { record } of run.events) {
    const p = record.payload;
    if (p?.observationType === 'execution-outcome-returned.v1' && p.rootExecutionId && !returned.has(p.rootExecutionId)) returned.set(p.rootExecutionId, p);
  }
  // Every time an operation ran, by its execution and its operation: the testimony of top-level operation cells.
  const ran = new Map();
  for (const p of run.cells.values()) {
    if (!isText(p.cellId) || !isText(p.rootExecutionId)) continue;
    const k = p.rootExecutionId + ' ' + operationOf(p.cellId);
    ran.set(k, [...(ran.get(k) ?? []), { from: msAt(p.startedAt), to: msAt(p.completedAt), disposition: String(p.disposition ?? 'unknown') }]);
  }
  const capabilityOf = new Map(xs.map(x => [x.key, x.capability]));
  const executions = xs.map(x => {
    const graph = executionGraph(run, x.capability, x.key);
    const made = nestedInvocations(run, x.key);
    const back = returned.get(x.key);
    return {
      key: keyOf.get(x.key),
      capability: x.capability,
      parent: x.parent ? keyOf.get(x.parent) : null,
      depth: x.depth,
      by: x.invocation ? localName(operationOf(x.invocation.invokingCellId), capabilityOf.get(x.parent) ?? '') : null,
      admitted: x.invocation ? ms(x.admittedAt) : 0,
      returned: x.returnedAt == null ? null : ms(x.returnedAt),
      disposition: back?.disposition ?? null,
      variant: back?.outcomeVariant ?? null,
      operations: (graph?.cells?.length ? graphOperations(graph, x.invocation?.scenarioId) :
        // An admitted catalogue command can testify its own steps without a
        // complete graph (none, or a truncated capture that keeps no cells).
        // Only those exact top-level cells can be lit.
        x.key === entry?.key ? [...new Set([...run.cells.values()].filter(p =>
          p.rootExecutionId === entry.key && /^cell:mechanic:[^:]+$/.test(p.cellId)).map(p => p.cellId))]
          .map(cellId => ({cellId, operationId:operationOf(cellId)})) : []).map(op => {
        const calls = made.filter(c => c.invokingCellId === op.cellId).map(c => String(seqOf.get(c)));
        return { id: localName(op.operationId, x.capability), role: calls.length ? 'call' : 'step',
          runs: (ran.get(x.key + ' ' + op.operationId) ?? []).sort((a, b) => (a.from ?? 0) - (b.from ?? 0)), calls };
      }),
    };
  });
  const last = run.events.at(-1)?.record ?? run.startRecord;
  const timeline = {
    $schema: 'contracts/timeline.schema.json',
    run: run.id,
    short: String(run.id).slice(0, 8),
    read: { at, by: 'live-circuit/circuit/experience-timeline.js', through: W.through.events, events: records.length },
    ms: msAt(last.receivedAt),
    executions,
  };
  return { timeline, roots: new Map(xs.map(x => [keyOf.get(x.key), x.key])), run, ...(entry && { entry }) };
}

// Index each received prefix once. Component and root identities stay intact even
// when different invocations publish the same operation or field name.
const receiptIndexes = new WeakMap();
const decoded = new WeakMap();
export function cellPayload(built, execution, rule) {
  let index = receiptIndexes.get(built);
  if (!index) {
    index = new Map();
    for (const p of built.run.cells.values()) {
      const prefix = `cell:${p.cellAltitude}:`;
      if (!p.cellId?.startsWith(prefix)) continue;
      if (!index.has(p.rootExecutionId)) index.set(p.rootExecutionId, new Map());
      const cells = index.get(p.rootExecutionId), id = p.cellId.slice(prefix.length);
      if (!cells.has(id)) cells.set(id, [p]);
      else if (p.inputShape?.payload != null || p.outcomeShape?.payload != null) cells.get(id).push(p);
    }
    receiptIndexes.set(built, index);
  }
  const alternatives = rule.shape === 'outcomeShape' ? streamBindings.projections?.[execution.capability]?.[rule.cell] : null;
  for (const part of [rule, ...(alternatives ?? [])]) {
    let origin = execution;
    if (part !== rule && part.child) {
      const children = built.timeline.executions.filter(x => x.parent === execution.key && x.capability === part.child && x.by === part.by);
      if (children.length !== 1) continue;
      origin = children[0];
    }
    // A capability's return is its scenario cell, cell:scenario:<capability>. The API keeps
    // publishing that outcome after the run's diagnostic shape budget is spent.
    const receipts = index.get(built.roots.get(origin.key))?.get(part.return ? origin.capability : origin.capability + '.' + part.cell);
    const matches = p => p[rule.shape]?.payload != null && !p[rule.shape].payloadRef &&
      (!part.contract || p[rule.shape].contractId === part.contract);
    // A missing first-turn value cannot be supplied by a later turn.
    const receipt = rule.first ? receipts && matches(receipts[0]) && receipts[0] : receipts?.findLast(matches);
    const shape = receipt?.[rule.shape];
    if (!shape || Object.entries(part.where ?? {}).some(([k, v]) => shape.payload?.[k] !== v)) continue;
    let value = shape.payload;
    if (part.json !== undefined) {
      // Decode only the declared response body from this invocation. A digest,
      // an unsuccessful exchange or malformed JSON supplies no financial data.
      const raw = part.json ? value?.[part.json] : value;
      if (typeof raw !== 'string') continue;
      let fields = decoded.get(shape);
      if (!fields) { fields = new Map(); decoded.set(shape, fields); }
      if (!fields.has(part.json)) {
        try { fields.set(part.json, JSON.parse(raw)); } catch { fields.set(part.json, null); }
      }
      value = fields.get(part.json);
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    }
    return part.member ? { [part.member]: value } : value;
  }
}

// A whole result cell and the declared expressions that publish its fields
// both carry evidence for this panel, including in a completed export.
export function keptOutcome(built, kept) {
  const xs = built.timeline.executions;
  const parents = kept.owner != null ? new Map(xs.map(e => [e.key, e.parent])) : null;
  const matches = xs.filter(e => {
    if (e.capability !== kept.capability || (kept.by != null && e.by !== kept.by)) return false;
    if (!parents) return true;
    for (let parent = e.parent; parent != null; parent = parents.get(parent)) if (parent === kept.owner) return true;
    return false;
  });
  return matches.length === 1 ? cellPayload(built, matches[0], { cell: kept.cell, shape: 'outcomeShape' }) : null;
}

// Each capability the run executed, in the order it first appears: the namespace and scenario its first invocation
// names (none for the run's own: its entry is the capability's root scenario), and every execution of it.
//   capabilitiesOf(built) → [{ capability, namespace, scenario, roots: [rootExecutionId] }]
export function capabilitiesOf({ timeline, roots, run, entry }) {
  const byRoot = new Map(runExecutions(run, entry).map(x => [x.key, x]));
  const out = new Map();
  for (const x of timeline.executions) {
    const root = roots.get(x.key), fact = byRoot.get(root)?.invocation;
    if (!out.has(x.capability)) out.set(x.capability, { capability: x.capability, namespace: fact?.namespaceId ?? null, scenario: fact?.scenarioId ?? null, roots: [] });
    out.get(x.capability).roots.push(root);
  }
  return [...out.values()];
}
