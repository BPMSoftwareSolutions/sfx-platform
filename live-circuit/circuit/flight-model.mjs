// Presentation over owner-authorized flight membership and existing Estate facts.
// This module never admits runs, assesses capability meaning, or infers membership.
import { executionKey, executionTiming, instant } from './estate-model.mjs';

const require = (ok, message) => { if (!ok) throw new Error(message); };
const text = x => typeof x === 'string' && x.length > 0 && x.length <= 4096;
export function validatePlan(plan) {
  require(plan && text(plan.planId) && text(plan.agentId) && text(plan.digest) && Number.isSafeInteger(plan.revision) && plan.revision > 0, 'FLIGHT_PLAN_IDENTITY_REQUIRED');
  require(text(plan.objective) && Array.isArray(plan.steps) && plan.steps.length <= 200, 'FLIGHT_PLAN_STEPS_INVALID');
  const ids = new Set();
  for (const step of plan.steps) {
    require(text(step.occurrenceId) && !ids.has(step.occurrenceId) && text(step.capabilityId) && text(step.namespaceId), 'FLIGHT_STEP_IDENTITY_REQUIRED');
    require(step.allowedChildren == null || Array.isArray(step.allowedChildren) && step.allowedChildren.every(child => text(child.capabilityId) && text(child.namespaceId)), 'FLIGHT_CHILD_SCOPE_INVALID');
    ids.add(step.occurrenceId);
  }
  return plan;
}
export function validateFlight(flight, expectedId) {
  require(flight && text(flight.flightId) && (!expectedId || expectedId === flight.flightId), 'FLIGHT_IDENTITY_MISMATCH');
  validatePlan(flight.planSnapshot);
  require(Number.isFinite(instant(flight.startedAt)) && Array.isArray(flight.memberships) && flight.memberships.length <= 5000, 'FLIGHT_MEMBERSHIP_REQUIRED');
  for (const member of flight.memberships) require(member.flightId === flight.flightId && text(member.runId) && text(member.receiptId) && Number.isFinite(instant(member.recordedAt)) &&
    (member.rootExecutionId == null || text(member.rootExecutionId)) && (member.stepOccurrenceId == null || text(member.stepOccurrenceId)), 'FLIGHT_MEMBERSHIP_PROOF_REQUIRED');
  return flight;
}
export function validateReceipt(receipt, operation, key, reviewed) {
  require(receipt?.operation === operation && receipt.idempotencyKey === key && receipt.status === 'committed' && text(receipt.receiptId), 'FLIGHT_WRITE_UNCONFIRMED');
  if (operation === 'flight.record') {
    require(text(receipt.flightId) && receipt.snapshotRevision === reviewed.revision && receipt.snapshotDigest === reviewed.digest && receipt.agentId === reviewed.agentId && receipt.planId === reviewed.planId, 'FLIGHT_SNAPSHOT_MISMATCH');
  }
  return receipt;
}
export function projectFlight(flight, estate, at = Infinity) {
  validateFlight(flight);
  const cutoff = typeof at === 'number' ? at : instant(at);
  const memberships = flight.memberships.filter(m => instant(m.recordedAt) <= cutoff);
  const executions = (estate?.executions ?? []).filter(e => Math.max(instant(e.occurredAt), instant(e.recordedAt ?? e.occurredAt)) <= cutoff);
  const selected = new Map();
  for (const e of executions) {
    const matches = memberships.filter(m => m.runId === e.runId && (!m.rootExecutionId || m.rootExecutionId === e.rootExecutionId));
    if (matches.length) selected.set(e.key, { ...e, memberships: matches });
  }
  // Inherit only through an already validated observed parent/call-site/child edge.
  const calls = estate?.calls ?? [];
  for (let pass = 0; pass < executions.length; pass++) {
    let added = false;
    for (const call of calls) {
      const parent = selected.get(call.parent.key), child = executions.find(e => e.key === call.child.key);
      if (parent && child && !selected.has(child.key)) { selected.set(child.key, { ...child, memberships: parent.memberships }); added = true; }
    }
    if (!added) break;
  }
  const steps = flight.planSnapshot.steps;
  const cards = steps.map(step => ({ ...step, key: 'step:' + step.occurrenceId, label: step.capabilityId, executions: [], planned: true,
    annotation: `Step ${step.occurrenceId} · ${step.purpose ?? 'Planned occurrence'}`, declaration: true }));
  const differences = [], mapped = new Map();
  for (const original of selected.values()) {
    const terminal = original.terminal && Math.max(instant(original.terminal.occurredAt),instant(original.terminal.recordedAt ?? original.terminal.occurredAt)) <= cutoff ? original.terminal : null;
    const e = { ...original, terminal, ownerOutcome: terminal ? original.ownerOutcome : null, state: terminal ? original.state : original.terminal ? 'outcome-unconfirmed' : original.state };
    const ids = [...new Set(e.memberships.map(m => m.stepOccurrenceId).filter(Boolean))];
    const step = ids.length === 1 ? steps.find(s => s.occurrenceId === ids[0]) : null;
    const same = s => s.capabilityId === e.capabilityId && s.namespaceId === e.namespaceId;
    const candidates = steps.filter(same);
    const validStep = step && same(step);
    const child = e.parent && calls.some(c => c.child.key === e.key && selected.has(c.parent.key));
    const childScope = child && step?.allowedChildren?.some(same);
    const classification = validStep ? 'planned' : childScope ? 'declared child scope' : candidates.length ? 'unmapped' : child ? 'child scope unconfirmed' : 'outside plan';
    const key = validStep ? 'step:' + step.occurrenceId : 'execution:' + executionKey(e);
    e.flightClassification = classification; e.stepOccurrenceId = validStep ? step.occurrenceId : null;
    let card = cards.find(c => c.key === key);
    if (!card) { card = { key, capabilityId: e.capabilityId, namespaceId: e.namespaceId, label: e.capabilityId, executions: [], annotation: classification, declaration: false }; cards.push(card); }
    card.executions.push(e); mapped.set(e.key, key);
    if (!validStep && !childScope) differences.push({ execution: e, classification, candidates: candidates.map(s => s.occurrenceId) });
  }
  return { cards, executions: cards.flatMap(c => c.executions), differences,
    calls: calls.filter(c => mapped.has(c.parent.key) && mapped.has(c.child.key)).map(c => ({ ...c, from: mapped.get(c.parent.key), to: mapped.get(c.child.key) })),
    coverage: flight.coverage ?? { complete: false, detail: 'Capture coverage not reported' } };
}
export function formatTime(value) { return Number.isFinite(instant(value)) ? new Date(value).toISOString().replace('T', ' ').replace('Z', ' UTC') : 'Not captured'; }
export function timingCells(e) {
  const t = executionTiming(e);
  return [formatTime(t.startedAt), formatTime(t.finishedAt), t.durationMs == null ? 'Not captured' : t.durationMs < 1000 ? `${t.durationMs} ms` : `${(t.durationMs / 1000).toFixed(3)} s`];
}
