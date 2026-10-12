// Read projections over one retained API run. Capability names never identify
// an invocation: only the kernel's parent/root execution identities do.
import { newRun, applyRecord, capturedTimestamp } from './deck-trace.js';

export const supportsNestedExecution = deck => (deck?.operationBindings ?? [])
  .some(binding => binding.providerId === 'ScenarioKernel.NodePlatform');

export function executionGraph(run, capabilityId, rootExecutionId) {
  const graphs = [...(run?.graphs?.values() ?? [])];
  if (run?.graph && !graphs.includes(run.graph)) graphs.unshift(run.graph);
  const matches = graphs.filter(graph => graph.graphId === `graph:${capabilityId}` &&
    (!rootExecutionId || graph.rootExecutionId === rootExecutionId));
  if (!rootExecutionId && run?.graph?.graphId === `graph:${capabilityId}`) return run.graph;
  return matches.length === 1 ? matches[0] : null;
}

export const completeGraph = graph => Boolean(graph && Array.isArray(graph.cells) && Array.isArray(graph.edges));

export function scopeExecution(run, graph) {
  if (!run) return null;
  const root = graph?.rootExecutionId;
  // Historical single-graph captures did not publish a graph root. Keep their
  // existing reader behavior; never use that compatibility path for a child.
  const legacy = !root && !run.events.some(event => event.record.payload?.observationType === 'nested-capability-invocation.v1');
  // Edge testimony names its source cell execution, not necessarily a root.
  // Join that exact ID to published cell testimony; never parse ID prefixes or
  // infer ownership from graph addresses shared by repeated invocations.
  const owners = new Map();
  for (const fact of run.cells.values()) if (fact.cellExecutionId && fact.rootExecutionId) {
    if (!owners.has(fact.cellExecutionId)) owners.set(fact.cellExecutionId, new Set());
    owners.get(fact.cellExecutionId).add(fact.rootExecutionId);
  }
  const owns = fact => {
    if (!root) return legacy;
    if (fact?.rootExecutionId) return fact.rootExecutionId === root;
    const sources = fact?.testimonyType === 'edge-execution-testimony.v1' && owners.get(fact.sourceCellExecutionId);
    return Boolean(sources && sources.size === 1 && sources.has(root));
  };
  return { ...run, graph: completeGraph(graph) ? graph : null,
    cells: new Map([...run.cells].filter(([, fact]) => owns(fact))),
    edges: new Map([...run.edges].filter(([, fact]) => owns(fact))),
    other: run.other.filter(owns),
    events: run.events.filter(({ record }) => record.kind === 'run-end' || owns(record.payload) ||
      // Host lifecycle phases describe the owning API invocation. Preserve
      // them in the root's whole-invocation report, outside child testimony.
      (graph === run.graph && !record.payload?.testimonyType && !record.payload?.rootExecutionId && !record.payload?.parentRootExecutionId)) };
}

export function nestedInvocations(run, parentRootExecutionId) {
  if (!parentRootExecutionId || run?.ambiguous) return [];
  const children = new Map();
  for (const { record } of run?.events ?? []) {
    const fact = record.payload;
    if (fact?.observationType !== 'nested-capability-invocation.v1' ||
        fact.parentRootExecutionId !== parentRootExecutionId ||
        !['capabilityId', 'rootExecutionId', 'invokingCellId', 'invokingCellExecutionId', 'observedAt']
          .every(key => typeof fact[key] === 'string' && fact[key])) continue;
    if (!children.has(fact.rootExecutionId)) children.set(fact.rootExecutionId, fact);
  }
  return [...children.values()];
}

export function invokingNode(deck, graph, invocation) {
  let cell = graph?.cells?.find(candidate => candidate.cellId === invocation?.invokingCellId);
  const visited = new Set();
  while (cell && !visited.has(cell.cellId)) {
    visited.add(cell.cellId);
    const binding = deck?.observationMap?.bindings?.find(candidate =>
      candidate.semanticAddress === cell.semanticAddress && candidate.altitude === cell.altitude);
    if (binding) return binding.nodeId;
    cell = graph.cells.find(candidate => candidate.cellId === cell.parentCellId);
  }
  return null;
}

// Replays admissions and graph captures as well as testimony. The scenario's
// existing replay timeline deliberately omits those non-testimony records.
// Use captured times, not elapsed browser time, and rebuild when seeking back.
export function createExecutionPrefix(source) {
  const events = source.events.map(({ record }) => ({ record, at: capturedTimestamp(
    record.payload?.completedAt ?? record.payload?.observedAt ?? record.payload?.at ?? record.receivedAt) }));
  const invalid = events.some(event => !Number.isFinite(event.at));
  events.sort((a, b) => a.at - b.at);
  let run, cursor, previous = Infinity;
  return at => {
    if (!run || at < previous) { run = newRun(source.startRecord); cursor = 0; }
    previous = at;
    while (cursor < events.length && events[cursor].at <= at) applyRecord(run, events[cursor++].record);
    run.ambiguous ||= source.ambiguous || invalid;
    return run;
  };
}
