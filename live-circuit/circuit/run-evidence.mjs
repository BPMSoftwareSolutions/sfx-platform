// Presentation of retained receipts. Declaration, execution and observation
// remain separate; this module never evaluates a trust disposition.
import { capturedTimestamp, replayTimeline, invocationTiming, joinTestimony } from './deck-trace.js';
import { buildTraversal } from './traversal.js';

export const milliseconds = value => !Number.isFinite(value) ? 'Not captured' : value < 1000 ? `${value.toFixed(1)} ms` : `${(value / 1000).toFixed(2)} s`;
export function runLink(run, base) {
  const url = new URL('/circuit/explorer', base);
  for (const [key, value] of [['run', run.runId], ['capability', run.capabilityId], ['namespace', run.namespaceId], ['child', run.childRoot]])
    if (value) url.searchParams.set(key, value);
  if (run.childRoot) url.searchParams.set('at','observe');
  return url.href;
}

// The declared scenario clock still drives nested circuits. Place that clock
// on the owning run's axis, preserving every offset and both quiet edges.
export function runReplayTimeline(deck, run, api) {
  const timeline = onRunClock(replayTimeline(deck, run), run, api);
  timeline.invocation = invocationTiming(deck, run, timeline.intervals, undefined, timeline);
  return timeline;
}

export function onRunClock(scenario, run, api) {
  const observedStart = capturedTimestamp(run.startedAt);
  const observedEndAt = run.events.findLast(e => e.record.kind === 'run-end').record.payload.at;
  const observedEnd = capturedTimestamp(observedEndAt);
  const state = api?.runId === run.id ? api : null;
  const admission = capturedTimestamp(state?.admittedAt);
  const completion = capturedTimestamp(state?.completedAt);
  const admitted = Number.isFinite(admission) && admission <= observedStart;
  const completed = Number.isFinite(completion) && completion >= observedEnd;
  const start = admitted ? admission : observedStart;
  const end = completed ? completion : observedEnd;
  const duration = end - start;
  const from = scenario.start - start, to = from + scenario.duration;
  const intervals = scenario.intervals.map(i => ({ ...i, from: i.from + from, to: i.to + from }));
  const frames = scenario.frames.map(f => ({ ...f, at: f.at + from }));
  // Empty boundaries move the clock without manufacturing circuit testimony.
  if (frames.at(-1)?.at < to) frames.push({ at: to, records: [], basis: 'execution return' });
  if (to < duration) frames.push({ at: duration, records: [], basis: completed ? 'stored completion' : 'observer end' });
  const coverage = [
    admitted ? null : 'Admission time unavailable. Replay begins at observer start.',
    completed ? null : 'Stored completion time unavailable. Replay ends at observer end.'
  ].filter(Boolean).join(' ');
  return { ...scenario, start, duration, intervals, frames, coverage,
    startedAt: admitted ? state.admittedAt : run.startedAt,
    endedAt: completed ? state.completedAt : observedEndAt,
    window: { from, to, observedFrom: observedStart - start, observedTo: observedEnd - start, admitted, completed,
      invocationDuration: observedEnd - observedStart, scope: admitted && completed ? 'whole-run' : 'partial-run' } };
}

export function replayPhase(timeline, position) {
  const { from, to, observedFrom, observedTo } = timeline.window;
  if (position >= timeline.duration) return !timeline.window.completed
    ? 'End of captured timing · stored completion unavailable' : 'Run complete';
  if (position < observedFrom) return 'Admitted · before observer start · no timed activity recorded';
  if (position >= observedTo) return 'After observer end · awaiting stored completion · no timed activity recorded';
  const phase = timeline.invocation?.phases.filter(p => p.from <= position && position < p.to).at(-1);
  if (position < from || position >= to) return (position < from ? 'Startup' : 'Finalization') +
    ' · ' + (phase?.label ?? 'no timed activity recorded');
  if (timeline.invocation?.gaps.some(g => g.from <= position && position < g.to)) return 'No timed activity recorded';
  return '';
}

export function evidenceModel(deck, run, api = null) {
  if (!deck || !run) return null;
  let timeline = null, held = null;
  try { timeline = runReplayTimeline(deck, run, api); } catch (error) { held = error.message; }
  const traversal = buildTraversal(deck, run, timeline);
  const start = capturedTimestamp(run.startedAt);
  const exit = run.events.findLast(e => e.record.kind === 'run-end')?.record.payload;
  const end = exit?.at;
  const duration = timeline?.duration ?? (end ? capturedTimestamp(end) - start : null);
  const operations = timeline?.intervals ?? [];
  const providers = traversal.segments.filter(s => s.kind === 'operation' && s.call === 'provider').map(s => {
    const dwell = s.pieces.find(p => p.d0 === p.d1 && p.t1 > p.t0);
    return { nodeId: s.calleeNodeId, operationId: s.nodeId, label: deck.nodes.find(n => n.id === s.calleeNodeId)?.label ?? s.calleeNodeId,
      operation: s.interval.label, from: s.from, to: s.to,
      duration: s.to - s.from, exchangeDuration: dwell ? dwell.t1 - dwell.t0 : null,
      disposition: s.interval.fact.disposition, outcomeVariant: s.interval.fact.outcomeVariant,
      basis: dwell?.basis ?? 'Owning operation interval; exchange timing not captured' };
  });
  return { runId: api?.runId ?? run.id, capabilityId: deck.capabilityId, namespaceId: deck.namespaceId,
    state: api?.state ?? exit?.state ?? (run.ended ? 'ended' : 'running'), exitCode: api?.exitCode ?? run.exitCode,
    startedAt: timeline?.startedAt ?? run.startedAt, endedAt: timeline?.endedAt ?? end, duration,
    terminal: traversal.terminal, timeline, operations, providers,
    timing: timeline?.invocation ?? invocationTiming(deck, run), held,
    partial: Boolean(run.ambiguous || api?.partial), receipts: run.events.length,
    findings: traversal.findings, graphDigest: run.graph?.graphDigest ?? null };
}

// Time containment is a search aid, not proof of ownership. Parallel enclosing
// operations are exposed as candidates, and the original receipts stay intact.
export function componentEvidence(deck, run, model, nodeId) {
  if (!deck || !run || !model || !nodeId) return null;
  const node = deck.nodes.find(n => n.id === nodeId) ?? { id: nodeId, label: nodeId };
  const calls = model.providers.filter(p => p.nodeId === nodeId || p.operationId === nodeId);
  const operationIds = node.kind === 'provider' ? calls.map(p => p.operationId) : [nodeId];
  const intervals = model.operations.filter(i => operationIds.includes(i.nodeId));
  const start = model.timeline?.start ?? capturedTimestamp(run.startedAt);
  const receipts = [];
  for (const { record } of run.events) {
    const fact = record.payload ?? {};
    if (!fact.testimonyType) continue;
    const from = capturedTimestamp(fact.startedAt ?? fact.observedAt ?? fact.completedAt) - start;
    const to = capturedTimestamp(fact.completedAt ?? fact.observedAt) - start;
    if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
    if (!intervals.some(i => from >= i.from && to <= i.to)) continue;
    receipts.push({ record, from, to, candidates: model.operations.filter(i => from >= i.from && to <= i.to).map(i => i.nodeId) });
  }
  return { node, calls, intervals, receipts, own: joinTestimony(deck, run).nodes.get(nodeId) ?? [],
    ambiguous: receipts.some(r => r.candidates.length > 1), basis: 'Time containment; ownership NOT_VERIFIED' };
}

export function traceCsv(receipts) {
  // CSV formula cells are inert even when provider-controlled strings begin
  // with =, +, -, @ or whitespace followed by a formula.
  const cell = v => { const s = String(v ?? ''); return '"' + (/^\s*[=+\-@]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'; };
  return [['receipt', 'type', 'cell', 'from_ms', 'to_ms', 'disposition', 'candidate_operations'], ...receipts.map(r => [
    r.record.observationKey, r.record.payload.testimonyType, r.record.payload.semanticAddress ?? r.record.payload.cellId,
    r.from, r.to, r.record.payload.disposition, r.candidates.join(';')])].map(row => row.map(cell).join(',')).join('\r\n');
}
