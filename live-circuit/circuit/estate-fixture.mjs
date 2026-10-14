// Synthetic contract/browser review only. Never imported by the production host.
import http from 'node:http';
import { nestedFixture } from './nested-execution-fixture.mjs';
import { capabilityKey } from './estate-model.mjs';
export async function estateFixture(now = Date.now()) {
  const nested = await nestedFixture({ deep: true });
  const start = now - 12 * 60000, offset = start - nested.timeline.start;
  const date = value => new Date(Date.parse(value) + offset).toISOString();
  const rewrite = value => {
    if (typeof value === 'string') return value.replaceAll(nested.parent.capabilityId, 'fixture-objective').replaceAll(nested.child.capabilityId, 'fixture-evidence');
    if (Array.isArray(value)) return value.map(rewrite);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k,
      ['at', 'receivedAt', 'startedAt', 'completedAt', 'observedAt'].includes(k) && typeof v === 'string' && Number.isFinite(Date.parse(v)) ? date(v) : rewrite(v)]));
    return value;
  };
  const parent = rewrite(nested.parent), child = rewrite(nested.child);
  const runId = 'fixture-run-parent';
  const records = [rewrite(nested.start), ...rewrite(nested.records)].map(r => ({ ...r, runId }));
  const caps = [
    { namespaceId: parent.namespaceId, capabilityId: parent.capabilityId, label: 'Objective participant', revision: 'fixture-authority-1' },
    { namespaceId: child.namespaceId, capabilityId: child.capabilityId, label: 'Market evidence', revision: 'fixture-authority-2' },
    { namespaceId: 'fixture', capabilityId: 'fixture-authentication', label: 'Authentication', revision: 'fixture-authority-1' },
    { namespaceId: 'fixture', capabilityId: 'fixture-projects', label: 'Projects', revision: 'fixture-authority-1' },
    { namespaceId: 'fixture', capabilityId: 'fixture-publication', label: 'Publication', revision: 'fixture-authority-1' },
    { namespaceId: 'fixture', capabilityId: 'fixture-authoring', label: 'Capability authoring', revision: 'fixture-authority-1' }
  ];
  let sequence = 0;
  const events = [];
  const event = (kind, at, extra = {}) => { const fact = { eventId: `fixture-event-${++sequence}`, kind, occurredAt: new Date(at).toISOString(), recordedAt: new Date(at).toISOString(), ...extra }; events.push(fact); return fact; };
  const admission = (cap, id, root, at, source, extra = {}) => event('admission', at, { ...cap, runId: id, rootExecutionId: root, admissionRef: `fixture-admission-${root}`, authorityRevision: 'fixture-authority-1', sourceId: source,
    ingress: { surface: source, receiptRef: `fixture-ingress-${root}`, authenticatedClientRef: `${source}-client`, classificationBasis: 'Synthetic ingress fixture' }, rootKind: 'independent', ...extra });
  const root = records.find(r => r.payload?.observationType === 'execution-graph-captured.v1').payload.rootExecutionId;
  admission(caps[0], runId, root, start, 'desktop');
  event('correlation', start + 1, { runId, rootExecutionId: root, correlationRef: 'fixture-session-a', evidenceRef: 'fixture-correlation-a' });
  event('activity', start + 2, { runId, rootExecutionId: root, evidenceRef: 'fixture-activity-parent' });
  const childAdmissions = records.filter(r => r.payload?.observationType === 'nested-capability-invocation.v1');
  for (const r of childAdmissions) {
    const p = r.payload, at = Date.parse(p.observedAt);
    admission(caps[1], runId, p.rootExecutionId, at, 'desktop', { rootKind: 'child', parent: { runId, rootExecutionId: p.parentRootExecutionId,
      invokingCellId: p.invokingCellId, invokingCellExecutionId: p.invokingCellExecutionId, evidenceRef: r.observationKey } });
    event('activity', at + 2, { runId, rootExecutionId: p.rootExecutionId, evidenceRef: `fixture-activity-${p.rootExecutionId}` });
  }
  // Two independently initiated roots of the same capability and same session.
  for (let i = 0; i < 10; i++) {
    const id = `fixture-independent-${i}`, at = start + 30000 + i * 2000;
    admission(caps[1], id, id, at, i % 2 ? 'api' : 'mcp');
    event('correlation', at + 1, { runId: id, rootExecutionId: id, correlationRef: 'fixture-session-a', evidenceRef: `fixture-context-${i}` });
    event('activity', at + 2, { runId: id, rootExecutionId: id, evidenceRef: `fixture-activity-${i}` });
    if (i < 4) event('return', at + 45000, { runId: id, rootExecutionId: id, evidenceRef: `fixture-return-${i}` });
  }
  admission(caps[2], 'fixture-auth-run', 'fixture-auth-root', start + 10000, 'desktop');
  event('return', start + 12000, { runId: 'fixture-auth-run', rootExecutionId: 'fixture-auth-root', evidenceRef: 'fixture-auth-return' });
  event('interaction', start + 15000, { sourceId: 'desktop', label: 'Open Projects (captured UI interaction)', correlationRef: 'fixture-session-a', evidenceRef: 'fixture-ui-receipt' });
  event('gap', start + 20000, { state: 'unresolved-identity', detail: 'Synthetic receipt has no admitted capability revision.' });
  const source = (id, label, state, detail) => ({ id, label, state, detail, occurredAt: new Date(start).toISOString(), recordedAt: new Date(start).toISOString() });
  const template = { contractId: 'estate-execution.v1', snapshotId: 'fixture-snapshot', reviewFixture: true,
    authorization: { principalId: 'fixture-principal', scopeId: 'fixture-visibility', read: true }, estate: { id: 'fixture-estate', label: 'Review estate · synthetic', revision: 'fixture-source-revision' },
    asOf: new Date(now).toISOString(), interval: { start: new Date(start - 60000).toISOString(), end: new Date(now).toISOString() }, cursor: 'fixture-cursor',
    capabilities: caps, relationships: [{ from: capabilityKey(caps[0]), to: capabilityKey(caps[1]), admitted: true, relationshipRef: 'fixture-admitted-integration', revision: 'fixture-source-revision' }], events,
    sources: [source('desktop', 'Desktop ingress', 'connected', 'Captured fixture receipts'), source('mcp', 'MCP ingress', 'connected', 'Captured fixture receipts'),
      source('api', 'API integration', 'disconnected', 'Activity after disconnect is unknown'), source('restricted', 'Restricted executions', 'restricted', 'Details withheld'), source('schedule', 'Scheduled operation', 'not-captured', 'No captured source available')],
    coverage: { complete: false, through: new Date(now).toISOString(), basis: 'Synthetic contract fixture; no live evidence' } };
  const graphs = new Map(records.filter(r => r.payload?.observationType === 'execution-graph-captured.v1').map(r => [r.payload.rootExecutionId, r.payload]));
  const apiEvents = records.map((r, i) => ({ cursor: i + 1, eventId: `urn:sda-api:run-event:${runId}:${i + 1}`, runId, at: r.receivedAt,
    kind: r.kind === 'run-start' ? 'run.started' : r.kind === 'run-end' ? 'run.exited' : r.payload?.observationType === 'execution-graph-captured.v1' ? 'graph.captured' : 'testimony', payload: r.payload }));
  return { template, parent, child, records, graphs, apiEvents, runId, root, start, now, nested };
}

export async function startEstateFixtureService(fixture, identity) {
  let refusal = 0, snapshots = 0;
  const server = http.createServer(async (req, res) => {
    const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    const session = identity.sessions.get(req.headers.authorization?.slice(7));
    if (!session) return send(401, {});
    if (refusal) return send(refusal, {});
    const url = new URL(req.url, 'http://fixture');
    if (url.pathname === '/scopes') return send(200, { contractId: 'estate-scopes.v1', principalId: session.principalId, estates: [{ id: 'fixture-estate', label: 'Review estate · synthetic', read: true }] });
    if (url.pathname !== '/snapshot') return send(404, {});
    if (url.searchParams.get('estate') !== 'fixture-estate') return send(403, {});
    const doc = structuredClone(fixture.template); doc.authorization.principalId = session.principalId;
    doc.interval = { start: url.searchParams.get('start'), end: url.searchParams.get('end') }; doc.snapshotId += `-${++snapshots}`;
    send(200, doc);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { endpoint: `http://127.0.0.1:${server.address().port}`, refuse(status) { refusal = status; }, stop() { server.closeAllConnections(); server.close(); } };
}
