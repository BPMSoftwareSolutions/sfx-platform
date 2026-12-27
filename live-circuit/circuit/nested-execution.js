// Read projections over one retained API run. Capability names never identify
// an invocation: only the kernel's parent/root execution identities do.
import { newRun, applyRecord, capturedTimestamp } from './deck-trace.js';

export const supportsNestedExecution = deck => (deck?.operationBindings ?? [])
  .some(binding => binding.providerId === 'ScenarioKernel.NodePlatform');

export function executionGraph(run, capabilityId, rootExecutionId) {
  if (!rootExecutionId && run?.entry?.capability === capabilityId) return run.graph;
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

// Every execution in one run, as the estate draws them: the run's own root,
// then each nested execution in the order the run admitted it, from the
// kernel's parent/root identities only. Each says how far it has got in this
// prefix of the run: input received, testimony observed, or outcome returned.
export function runExecutions(run, entry = null) {
  const top = run?.graph;
  if (!run || (!entry && !top?.graphId) || run.ambiguous) return [];
  const returned = new Map(), observed = new Set();
  for (const { record } of run.events) {
    const fact = record.payload;
    if (fact?.observationType === 'execution-outcome-returned.v1' && fact.rootExecutionId && !returned.has(fact.rootExecutionId))
      returned.set(fact.rootExecutionId, fact);
  }
  for (const fact of run.cells.values()) if (fact.rootExecutionId) observed.add(fact.rootExecutionId);
  // The first captured graph can belong to a child. A verified admission
  // and its root testimony identify the owner even without its graph.
  const root = { key: entry?.key ?? top.rootExecutionId ?? null, capability: entry?.capability ?? top.graphId.replace(/^graph:/, ''), parent: null, depth: 0, invocation: null, admittedAt: null };
  const all = [root], seen = new Set([root.key]);
  const visit = parent => {
    for (const fact of nestedInvocations(run, parent.key)) {
      if (seen.has(fact.rootExecutionId)) continue;
      seen.add(fact.rootExecutionId);
      const child = { key: fact.rootExecutionId, capability: fact.capabilityId, parent: parent.key, depth: parent.depth + 1,
        invocation: fact, admittedAt: capturedTimestamp(fact.observedAt) };
      all.push(child); visit(child);
    }
  };
  if (root.key) visit(root);
  const [first, ...rest] = all;
  rest.sort((a, b) => a.admittedAt - b.admittedAt);
  return [first, ...rest].map(x => {
    const receipt = returned.get(x.key);
    return { ...x, returnedAt: receipt ? capturedTimestamp(receipt.occurredAt ?? receipt.observedAt) : null,
      outcome: receipt?.outcomeVariant ?? null, outcomeContract: receipt?.outcomeContractId ?? null,
      phase: receipt ? 'returned' : observed.has(x.key) || (!x.key && run.cells.size) ? 'pending' : 'received' };
  });
}

// The scenarios one execution ran, from its captured graph: its scenario cells
// in the order the graph's selection edges take them. Each is named from the
// capability's published scenario list, at the address the read's own
// scenario binding publishes. A cell outside that list is not named.
export function executedScenarios(graph, deck) {
  const cells = (graph?.cells ?? []).filter(cell => cell.altitude === 'scenario');
  const own = deck?.observationMap?.bindings?.find(binding => binding.altitude === 'scenario' &&
    typeof binding.semanticAddress === 'string' && binding.semanticAddress.endsWith(deck.scenarioId));
  if (!cells.length || !own) return [];
  const stem = own.semanticAddress.slice(0, -deck.scenarioId.length);
  const names = new Map(cells.map(cell => [cell.cellId, (deck.scenarios ?? []).find(s => stem + s.id === cell.semanticAddress)?.id ?? null]));
  const next = new Map(), entered = new Set();
  for (const edge of graph.edges ?? []) {
    const from = edge.from?.cellId, to = edge.to?.cellId;
    if (edge.kind !== 'selection' || from === to || !names.has(from) || !names.has(to)) continue;
    next.set(from, [...(next.get(from) ?? []), to]); entered.add(to);
  }
  const order = [], visit = id => { if (order.includes(id)) return; order.push(id); for (const to of next.get(id) ?? []) visit(to); };
  for (const cell of cells) if (!entered.has(cell.cellId)) visit(cell.cellId);
  for (const cell of cells) visit(cell.cellId);
  return order.map(id => names.get(id)).filter(Boolean);
}

export function invokingNode(deck, graph, invocation) {
  if (deck?.recorded && invocation?.parentRootExecutionId === deck.recorded.key)
    return deck.nodes.find(n=>n.kind==='operation' && n.id===invocation.invokingCellId)?.id ?? null;
  if (graph?.basis === 'root-testimony' && (deck?.namespaceId !== graph.namespace ||
      graph.rootExecutionId !== invocation?.parentRootExecutionId ||
      graph.owners.get(invocation.invokingCellExecutionId) !== invocation.invokingCellId)) return null;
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
    record.payload?.completedAt ?? record.payload?.observedAt ?? record.payload?.occurredAt ?? record.payload?.at ?? record.receivedAt) }));
  const invalid = events.some(event => !Number.isFinite(event.at));
  events.sort((a, b) => a.at - b.at);
  let run, cursor, previous = Infinity;
  return at => {
    if (!run || at < previous) {
      run = newRun(source.startRecord);
      run.entry = source.entry;
      // The completed trace identifies the caller. Only the prefix admits a
      // call, lights a cell or returns an outcome, including after a seek.
      if (source.graph?.basis === 'root-testimony') run.graph = source.graph;
      cursor = 0;
    }
    previous = at;
    while (cursor < events.length && events[cursor].at <= at) applyRecord(run, events[cursor++].record);
    run.ambiguous ||= source.ambiguous || invalid;
    return run;
  };
}
