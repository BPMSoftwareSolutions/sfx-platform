// Authored contract fixtures matching the five installed declared reader shapes.
import http from 'node:http';
import { once } from 'node:events';
export function readerFixture() {
  const calls = [], runs = new Map(), state = { status: 0, principalId: 'fixture-principal', malformed: false, completed: false };
  const start = '2026-10-14T12:00:00.000Z', returned = '2026-10-14T12:05:00.000Z';
  const caps = ['fixture-reader-parent', 'fixture-reader-child', 'fixture-reader-idle'].map(capabilityId => ({ namespaceId: 'sidefx:capabilities', capabilityId, label: capabilityId, revision: 'sha256:current' }));
  const instances = [
    { runId: 'api-run-1', rootExecutionId: 'api-root-1', capabilityId: caps[0].capabilityId, admittedAt: '2026-10-14T12:00:01Z', state: 'RETURNED', evidenceRef: 'api-run-1/admission', rootKinds: 'independent', sources: 'fixture-source' },
    { runId: 'api-run-1', rootExecutionId: 'child-root-1', capabilityId: caps[1].capabilityId, admittedAt: '2026-10-14T12:00:03Z', state: 'ACTIVE', rootKinds: 'nested', sources: 'fixture-source' },
    { runId: 'cli-run-1', rootExecutionId: 'cli-root-1', capabilityId: caps[0].capabilityId, admittedAt: '2026-10-14T12:01:01Z', state: 'ACTIVE', rootKinds: 'independent', sources: 'fixture-source' }
  ];
  const result = (name, input) => {
    if (name === 'topology') return { contractId: 'estate-topology-result.v1', status: 'READ', estate: { id: 'estate:fixture', revision: 'estate:fixture', label: 'Declared reader fixture' }, scope: { namespaceId: 'sidefx:capabilities', read: true }, capabilities: caps,
      relationships: [{ from: ['sidefx:capabilities', caps[0].capabilityId], to: ['sidefx:capabilities', caps[1].capabilityId], admitted: true, relationshipRef: 'fixture-declaration', revision: 'sha256:current' }], truncated: false, coverage: { complete: true } };
    if (name === 'activity') {
      const rows = instances.filter(e => Date.parse(e.admittedAt) >= Date.parse(input.start) && Date.parse(e.admittedAt) < Date.parse(input.end) && Date.parse(e.admittedAt) <= Date.parse(input.asOf))
        .map(e => ({ ...e, state: state.completed ? 'RETURNED' : e.state === 'RETURNED' && Date.parse(input.asOf) < Date.parse(returned) ? 'ACTIVE' : e.state }));
      return { contractId: 'estate-activity-result.v1', status: 'READ', interval: { start: input.start.replace('Z', ''), end: input.end.replace('Z', '') }, cursor: 'v1:2026-10-14T12:05:00', coverage: { complete: true, through: returned }, counts: { admittedInstances: rows.length, conflictsWithheld: 0 }, instances: rows };
    }
    if (name === 'coverage') return { contractId: 'estate-coverage-result.v1', status: 'READ', sources: [{ sourceId: 'fixture-source', label: 'Synthetic declared reads', state: 'partial', watermark: returned, lastSeen: returned }], gaps: [{ availableAt: '2026-10-14T12:04:00Z', detailRef: 'fixture-gap' }] };
    if (name === 'provenance') return { contractId: 'estate-provenance-result.v1', status: 'READ', instances: instances.map((e, i) => ({ ...e, rootKind: e.rootKinds,
      ingress: i !== 2 ? { classification: 'AUTHORITATIVE_CAPTURE', surface: i ? 'nested' : 'api', receiptRef: 'fixture-ingress-' + i, authenticatedClientRef: 'fixture-client', classificationBasis: 'fixture-capture' } : null,
      parent: i === 1 ? { parentRootExecutionId: 'api-root-1', invokingCellId: 'call-site', invokingCellExecutionId: 'call-instance' } : {},
      correlations: 'untimed-current-correlation', observedAt: e.admittedAt })) };
    if (name === 'revision') return { contractId: 'estate-revision-result.v1', status: 'READ', instances: instances.map(e => ({ ...e, authorityRevision: 'sha256:captured', currentRevision: 'sha256:current', state: 'HISTORICAL_MISMATCH', observedAt: e.admittedAt })) };
    throw new Error('Unexpected fixture reader: ' + name);
  };
  const response = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
  const request = async (url, options) => {
    calls.push({ url, options });
    if (state.status) return response({ error: 'fixture-refusal' }, state.status);
    const route = new URL(url).pathname;
    if (route.endsWith('/session')) return response({ authenticated: true, principalId: state.principalId });
    if (options.method === 'POST') {
      const body = JSON.parse(options.body), name = body.subject.replace('read-estate-execution-', '');
      const runId = crypto.randomUUID(); runs.set(runId, state.malformed ? {} : result(name, body.input));
      return response({ runId, state: 'completed' });
    }
    const runId = route.split('/')[5];
    if (!runs.has(runId)) return response({}, 404);
    return response(route.endsWith('/output') ? runs.get(runId) : { runId, state: 'completed', exitCode: 0, output: { available: true } });
  };
  return { calls, runs, state, request, result, start, returned };
}

// Only the SDA boundary is synthetic. The browser tests exercise the real host,
// session validator, fixed reader adapter and attributed Run API over HTTP.
export async function startReaderApiFixture() {
  const fixture = readerFixture(), token = 'synthetic-estate-host-token';
  const server = http.createServer(async (req, res) => {
    try {
      if (req.headers.authorization !== `Bearer ${token}`) { res.writeHead(401); res.end('{}'); return; }
      let body = ''; for await (const chunk of req) body += chunk;
      const response = await fixture.request('http://fixture.invalid/api/circuit' + req.url,
        { method: req.method, headers: req.headers, ...(body ? { body } : {}) });
      res.writeHead(response.status, { 'content-type': 'application/json' }); res.end(await response.text());
    } catch { res.writeHead(500); res.end('{"error":"FIXTURE_REQUEST_FAILED"}'); }
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  return { ...fixture, endpoint: `http://127.0.0.1:${server.address().port}`, token,
    stop() { server.closeAllConnections(); server.close(); } };
}
