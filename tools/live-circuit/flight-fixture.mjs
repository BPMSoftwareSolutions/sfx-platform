// Test-only capability runtime. Uses generated-DAL result shapes, no flight HTTP service.
import { randomUUID } from 'node:crypto';
import { estateFixture } from '../../live-circuit/circuit/estate-fixture.mjs';
import { projectEstate } from '../../live-circuit/circuit/estate-model.mjs';
import { flightCapabilities } from '../../live-circuit/circuit/flight-client.mjs';
export async function startFlightFixture(identity) {
  const fixture = await estateFixture(), executions = projectEstate(fixture.template).executions;
  const start = new Date(fixture.start - 1000).toISOString();
  const plan = { agent_id: 'frontier-fixture', plan_revision: 7, plan_digest: 'qualification-plan-7',
    objective: 'Review, correct and verify the scenario', updated_at: start,
    steps_json: JSON.stringify([
      { contractId: 'estate-flight-plan.v1', stepId: 'plan-header', flightType: 'execution', promiseId: 'fixture-promise', workClass: 'fixture', unknowns: [] },
      { stepId: 'inspect-result', capabilityId: 'fixture-objective', purpose: 'Inspect the result' },
      { capabilityId: 'fixture-evidence', purpose: 'Apply correction' },
      { capabilityId: 'fixture-objective', purpose: 'Verify after-state', loop: { maxIterations: 3 } }
    ]) };
  let flight, observed = false;
  const receipts = new Map(), requests = [], runs = new Map();
  const operationByCapability = Object.fromEntries(Object.entries(flightCapabilities).map(([operation, capability]) => [capability, operation]));
  const events = new Map();
  const rootRuns = [...new Set(executions.filter(e => !e.parent).slice(0,3).map(e => e.runId))];
  for (const runId of rootRuns) {
    const facts = fixture.template.events.filter(e => e.runId === runId);
    const material = [
      ...facts.filter(f => ['admission','return','failure'].includes(f.kind)).map(f => ({
        at: f.recordedAt, occurredAt: f.occurredAt, recordedAt: f.recordedAt, kind: 'testimony',
        rootExecutionId: f.rootExecutionId, capabilityId: f.capabilityId,
        payload: { ...f, parentRootExecutionId: f.parent?.rootExecutionId,
          invokingCellId: f.parent?.invokingCellId, invokingCellExecutionId: f.parent?.invokingCellExecutionId }
      })),
      ...(runId === fixture.runId ? fixture.apiEvents : [])
    ].sort((a,b) => Date.parse(a.at) - Date.parse(b.at));
    events.set(runId, material.map((e,i) => ({ ...e, runId, cursor: i+1, eventId: 'urn:sda-api:run-event:' + runId + ':' + (i+1),
      occurredAt: e.occurredAt ?? e.payload?.completedAt ?? e.payload?.observedAt ?? e.at, recordedAt: e.recordedAt ?? e.at })));
  }
  function detail(principalId) {
    return { ...structuredClone(flight), principal_id: principalId,
      runs: observed ? rootRuns.map(runId => {
        const root = executions.find(e => e.runId === runId && !e.parent);
        return { run_id: runId, flight_recording_id: flight.flight_recording_id,
          capability_id: root.capabilityId, namespace_id: root.namespaceId,
          admitted_at: root.occurredAt, output_json: { objectiveFulfillment: 'NOT_ESTABLISHED', childDisposition: 'EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED' } };
      }) : [],
      frontier_response: observed ? 'MSFT evidence resolved' : null,
      response_recorded_at: observed ? fixture.template.asOf : null };
  }
  function handle(url, init = {}, principalId = 'fixture-principal') {
    const u = new URL(url, 'http://fixture'), path = u.pathname.replace('/api/circuit/v1/runs', '');
    if (!path && init.method === 'POST') {
      const body = JSON.parse(init.body), operation = operationByCapability[body.subject], input = body.input;
      requests.push({ operation, method: 'POST', body: input, capability: body.subject });
      const runId = randomUUID(); let output, failure;
      if (operation === 'plan.current') output = plan;
      else if (operation === 'flight.list') output = { recordings: flight ? [detail(principalId)] : [] };
      else if (operation === 'flight.detail') {
        if (flight?.flight_recording_id === input.flightRecordingId) output = detail(principalId);
        else failure = 'NOT_FOUND';
      } else if (operation === 'flight.record') {
        observed = false;
        flight = { flight_recording_id: input.flightRecordingId, agent_id: plan.agent_id,
          plan_revision: plan.plan_revision, plan_digest: plan.plan_digest,
          objective_snapshot: plan.objective, steps_snapshot: plan.steps_json, started_at: start };
        output = { flight_recording_id: input.flightRecordingId, plan_revision: plan.plan_revision, plan_digest: plan.plan_digest, started_at: start };
        receipts.set(input.flightRecordingId, output);
      } else failure = 'CAPABILITY_NOT_FOUND';
      runs.set(runId, { output: structuredClone(output), failure });
      return { status: 202, body: { runId } };
    }
    const [,runId,part] = path.split('/');
    if (runs.has(runId)) {
      const run = runs.get(runId);
      return { status: 200, body: part === 'output' ? run.output : {
        runId, state: run.failure ? 'failed' : 'completed', exitCode: run.failure ? 1 : 0,
        output: { available: !run.failure }, failure: run.failure ? { code: run.failure } : null } };
    }
    if (part === 'events' && events.has(runId)) {
      const all = events.get(runId);
      return { status: 200, body: { runId, events: observed ? all.filter(e => e.cursor > Number(u.searchParams.get('after') ?? 0)).slice(0,128) : [],
        latestCursor: observed ? all.length : 0, gap: null } };
    }
    if (part === 'graph') {
      const graph = fixture.graphs.get(u.searchParams.get('rootExecutionId'));
      return { status: graph ? 200 : 409, body: graph ?? { error: 'Synthetic graph unavailable' } };
    }
    return { status: 404, body: { error: 'NOT_FOUND' } };
  }
  return { fixture, plan, requests, receipts, handle, get flightId() { return flight?.flight_recording_id; },
    advance() { observed = true; }, stale() { plan.plan_revision++; plan.plan_digest += '-updated'; }, stop() {} };
}
