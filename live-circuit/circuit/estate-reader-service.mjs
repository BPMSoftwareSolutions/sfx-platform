// Fixed declared reads through the user's existing Run API. No target execution,
// SQL, caller-selected capability, write kind or machine credential is accepted.
import { randomUUID, createHash } from 'node:crypto';
const prefix = '/api/circuit/v1/estate-execution/';
const readers = { topology: 'estate-topology-result.v1', activity: 'estate-activity-result.v1',
  coverage: 'estate-coverage-result.v1', provenance: 'estate-provenance-result.v1', revision: 'estate-revision-result.v1' };
const fail = (message, status = 502) => Object.assign(new Error(message), { status });
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function createEstateService({ getConnection, request = fetch, now = Date.now, pollMs = 250, waitMs = 60000, telemetry, followDeclaredRun }) {
  let topology;
  const scope = c => digest([c.endpoint, c.token, c.epoch]);
  const current = c => { if (scope(getConnection()) !== scope(c)) throw fail('ESTATE_ACTOR_MISMATCH', 401); };
  async function remote(c, route, signal, body, stream = false) {
    current(c);
    const response = await request(c.endpoint + route, { method: body ? 'POST' : 'GET', redirect: 'error', signal, desktopEpoch: c.epoch,
      headers: { authorization: `Bearer ${c.token}`, cookie: `__Host-sfx-session=${c.token}`,
        ...(body ? { origin: new URL(c.endpoint).origin, 'content-type': 'application/json', 'idempotency-key': randomUUID() } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}) });
    if (!response.ok) { await response.body?.cancel(); throw fail(({ 401: 'ESTATE_SESSION_EXPIRED', 403: 'ESTATE_RESTRICTED', 404: 'ESTATE_READER_UNAVAILABLE' })[response.status] || 'ESTATE_SERVICE_UNAVAILABLE', response.status); }
    if (stream) return response;
    let bytes = 0, raw = ''; const decoder = new TextDecoder();
    for await (const chunk of response.body) { bytes += chunk.length; if (bytes > 4 * 1024 * 1024) throw fail('ESTATE_READ_UNQUALIFIED'); raw += decoder.decode(chunk, { stream: true }); }
    current(c);
    try { return JSON.parse(raw + decoder.decode()); } catch { throw fail('ESTATE_READ_UNQUALIFIED'); }
  }
  async function read(c, name, input, signal, parent) {
    const span = telemetry?.start('estate.' + name, parent);
    let failure;
    try {
      span?.setPhase('admission');
      const capability = 'read-estate-execution-' + name;
      // Exactly one admission. Failed or uncertain reads are never re-admitted here.
      const admission = await remote(c, '/api/circuit/v1/runs', signal, { object: 'capability', operation: 'observe', subject: capability, namespace: 'sidefx:capabilities', input });
      if (!/^[0-9a-f-]{36}$/i.test(admission.runId ?? '')) throw fail('ESTATE_READ_UNQUALIFIED');
      span?.setRunId(admission.runId); span?.setPhase('poll');
      const runPath = '/api/circuit/v1/runs/' + admission.runId;
      const subscribed = c.sessionApi === 'declared' && followDeclaredRun;
      if (subscribed) {
        span?.setPhase('stream');
        const response = await remote(c, runPath + '/events/stream?after=0', signal, undefined, true);
        try { await followDeclaredRun(response, admission.runId, () => {}); }
        catch (error) { if (error.code === 'SESSION_EXPIRED') throw fail('ESTATE_SESSION_EXPIRED', 401); throw error; }
      }
      for (;;) {
        signal.throwIfAborted();
        const run = await remote(c, runPath, signal);
        if (['failed', 'completed'].includes(run.state)) {
          if (run.state !== 'completed' || run.exitCode !== 0 || !run.output?.available) throw fail('ESTATE_READER_FAILED');
          span?.setPhase('output');
          const output = await remote(c, runPath + '/output', signal);
          if (output.contractId !== readers[name] || !['READ', ...(name === 'activity' ? ['PARTIAL'] : [])].includes(output.status)) throw fail('ESTATE_READ_UNQUALIFIED');
          return { capability, runId: admission.runId, readAt: new Date(now()).toISOString(), output };
        }
        if (subscribed) throw fail('ESTATE_RUN_RESULT_UNCONFIRMED');
        await new Promise(resolve => setTimeout(resolve, pollMs));
      }
    } catch (error) { failure = error; throw error; }
    finally { span?.end(failure); }
  }
  return { async handle(url, callerSignal, parent) {
    const route = url.pathname.slice(prefix.length);
    if (!['scopes', 'snapshot'].includes(route)) throw fail('ESTATE_ROUTE_NOT_FOUND', 404);
    const q = url.searchParams, keys = [...q.keys()];
    if (new Set(keys).size !== keys.length || keys.some(k => !['estate', 'start', 'end', 'at'].includes(k)) || [...q.values()].some(v => v.length > 1024)) throw fail('ESTATE_QUERY_INVALID', 400);
    const c = getConnection(), signal = AbortSignal.any([callerSignal ?? new AbortController().signal, AbortSignal.timeout(waitMs)]);
    const session = await remote(c, '/api/circuit/v1/session', signal);
    if (session.authenticated !== true || typeof session.principalId !== 'string') throw fail('ESTATE_AUTHORIZATION_REQUIRED', 401);
    if (route === 'snapshot' && (!q.get('estate') || !Number.isFinite(Date.parse(q.get('start'))) || !(Date.parse(q.get('end')) > Date.parse(q.get('start'))) || Date.parse(q.get('end')) - Date.parse(q.get('start')) > 86400000 ||
      q.has('at') && (!Number.isFinite(Date.parse(q.get('at'))) || Date.parse(q.get('at')) < Date.parse(q.get('start')) || Date.parse(q.get('at')) > Date.parse(q.get('end'))))) throw fail('ESTATE_INTERVAL_INVALID', 400);
    if (!topology || topology.scope !== scope(c) || now() - topology.at > 30000) {
      const result = await read(c, 'topology', { capabilityLimit: 500, relationshipLimit: 2000 }, signal, parent);
      if (result.output.scope?.read !== true || typeof result.output.scope.namespaceId !== 'string' || typeof result.output.estate?.id !== 'string') throw fail('ESTATE_AUTHORIZATION_REQUIRED', 403);
      topology = { scope: scope(c), at: now(), result };
    }
    const selected = topology.result;
    if (route === 'scopes') return { contractId: 'estate-scopes.v1', principalId: session.principalId, delivery: 'declared-readers',
      estates: [{ ...selected.output.estate, read: true }], readerRunId: selected.runId };
    if (q.get('estate') !== selected.output.estate.id) throw fail('ESTATE_SCOPE_MISMATCH', 403);
    const asOf = new Date(Math.min(now(), Date.parse(q.get('at') || q.get('end')))).toISOString();
    const activityInput = { start: q.get('start'), end: q.get('end'), asOf };
    const names = ['activity', 'coverage', 'provenance', 'revision'];
    const results = await Promise.all(names.map(name => read(c, name, name === 'activity' ? activityInput : name === 'coverage' ? {} : { limit: 200 }, signal, parent)));
    current(c);
    const reads = { topology: selected, ...Object.fromEntries(names.map((name, i) => [name, results[i]])) };
    const doc = { contractId: 'estate-declared-readers.v1', snapshotId: 'reader-bundle:' + digest(reads), reads, asOf,
      readAt: new Date(now()).toISOString(), interval: { start: q.get('start'), end: q.get('end') }, estate: selected.output.estate,
      authorization: { principalId: session.principalId, scopeId: selected.output.scope.namespaceId, read: true, basis: 'Successful user-scoped declared reads; selected topology scope' },
      cursor: reads.activity.output.cursor ?? null, resumeMode: 'full-read', refreshMs: 5000,
      coverage: { complete: false, through: reads.activity.output.coverage?.through ?? null,
        basis: 'Declared reader results; independent reads, not an atomic snapshot. Current coverage/provenance summaries have no historical correlation or source-status timing. Activity state honors the requested asOf. No resumable delta is advertised.' } };
    if (Buffer.byteLength(JSON.stringify(doc)) > 4 * 1024 * 1024) throw fail('ESTATE_READ_UNQUALIFIED');
    return doc;
  } };
}
