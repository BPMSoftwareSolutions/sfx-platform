// Keep the API's admission and event identity beside, never inside, testimony.
// Input/output bodies and credentials do not belong in transport attribution.
export function observerRecord(event, record, request) {
  const api = Object.fromEntries(['eventId', 'cursor', 'kind', 'occurredAt', 'recordedAt', 'rootExecutionId',
    'parentRootExecutionId', 'invokingCellId', 'invokingCellExecutionId', 'capabilityId', 'admissionRef',
    'authorityRevision', 'correlationRef'].filter(key => event[key] !== undefined).map(key => [key, event[key]]));
  api.runId = record.runId;
  // The standalone run store timestamps its event envelope with "at".
  api.recordedAt ??= event.at;
  if (request?.object === 'capability' && request.operation === 'observe') {
    api.subject = { capabilityId: request.subject, ...(request.namespace ? { namespaceId: request.namespace } : {}) };
  }
  const identity = { runId: `sfx-api:${record.runId}`, api };
  if (event.kind === 'run.started') return { ...identity, kind: 'run-start', at: event.at, pid: record.pid, apiRunId: record.runId };
  if (event.kind === 'run.exited') return { ...identity, kind: 'run-end', at: event.at, exitCode: record.exitCode, apiRunId: record.runId };
  if (event.kind === 'graph.captured') {
    const root = event.payload?.rootExecutionId;
    return { ...identity, kind: 'observation', payload: (root && record.graphs?.get(root)) || record.graph || event.payload };
  }
  return { ...identity, kind: 'observation', payload: event.payload };
}
