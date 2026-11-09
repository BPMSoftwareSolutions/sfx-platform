// Offline timing analysis. Reads retained, projected native events and read-only SQL receipts.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base = new URL('./', import.meta.url);
const read = name => JSON.parse(fs.readFileSync(new URL(name, base), 'utf8').replace(/^\uFEFF/, ''));
const root = 'execution:graph:request-capability-from-objective-v3';
const rows = read('recent-runs.json').value;
const runs = read('events.json').runs.map(run => {
  const row = rows.find(r => r.run_id === run.runId);
  assert.ok(row && row.trace_complete === 1 && run.gaps.length === 0);
  const cells = run.events.filter(e => e.kind === 'observation' && e.payload.rootExecutionId === root)
    .map(e => ({ cursor: e.cursor, at: e.at, operation: e.payload.cellId.split('.').at(-1), seconds: e.payload.durationMilliseconds / 1000 }));
  const groups = { estateControl: 0, modelBoundaries: 0, businessCapability: 0, persistenceAndNoop: 0 };
  for (const cell of cells) {
    const group = ['intent-ask', 'select', 'model'].includes(cell.operation) ? 'modelBoundaries'
      : cell.operation === 'act' ? 'businessCapability'
      : ['retain-intent', 'retain', 'record', 'remember'].includes(cell.operation) ? 'persistenceAndNoop' : 'estateControl';
    groups[group] += cell.seconds;
  }
  const count = {};
  for (const e of run.events.filter(e => e.kind === 'nested-capability-invocation.v1'))
    count[e.payload.capabilityId] = (count[e.payload.capabilityId] || 0) + 1;
  const seconds = (Date.parse(row.completed_at) - Date.parse(row.admitted_at)) / 1000;
  const nativeSeconds = (Date.parse(run.state.endedAt) - Date.parse(run.state.startedAt)) / 1000;
  const observedSeconds = Object.values(groups).reduce((a,b) => a+b, 0);
  return { runId: run.runId, conversationId: row.conversation_id, objective: row.objective,
    admittedAt: row.admitted_at, completedAt: row.completed_at, admissionToCompletionSeconds: seconds,
    nativeRunSeconds: nativeSeconds, objectiveTurns: Number(row.turn_count), pursuitDisposition: row.pursuit_disposition,
    targetSecondsExclusive: 15, meetsTarget: seconds < 15, cells, groups,
    unallocatedSeconds: seconds - observedSeconds,
    unallocatedScope: 'Admission/startup, gaps between recorded root cells, finishing and completion persistence. Not a measured browser rendering duration.',
    nestedCapabilityCounts: count };
});
const metrics = read('sql-metrics.json').value;
const controller = metrics.procedures.find(p => p.module === 'analysis.objective_agent_step_typed_v1');
const assertion = metrics.procedures.find(p => p.module === 'analysis.objective_loop_state_assert_v1');
const findings = { document: 'ov3-simple-lookup-latency.v1', runs,
  sqlCache: { controller, assertion, assertionFractionOfControllerElapsed: assertion.total_elapsed_time / controller.total_elapsed_time,
    scope: 'Cached aggregate procedure counters, microseconds for time. Nested timings overlap; do not add them or treat them as per-run samples.' },
  conclusion: 'Repeated state assertion is the dominant controller cost. Cached plan scans content_object instead of first retrieving the exact referenced digest rows.',
  limitations: ['Two requests, not percentile attainment.', 'Cached plan row counts are estimates, not actual row counts.', 'No per-operator runtime plan or wait breakdown; warm-cache/load cause of run-to-run variation is not established.', 'Removing this cost alone does not prove end-to-end delivery under 15 seconds.'] };
fs.writeFileSync(new URL('findings.json', base), JSON.stringify(findings, null, 2) + '\n');
console.log(JSON.stringify(runs.map(({runId,admissionToCompletionSeconds,groups,unallocatedSeconds,nestedCapabilityCounts}) => ({runId,admissionToCompletionSeconds,groups,unallocatedSeconds,nestedCapabilityCounts})), null, 2));
