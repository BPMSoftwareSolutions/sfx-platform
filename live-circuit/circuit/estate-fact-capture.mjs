// Transport of SDA-declared admissions/outcomes to the installed estate writer.
// No SQL, kind inference, graph-name parsing, or process-exit outcome inference.
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';

const kinds = new Set(['admission', 'return', 'failure', 'correlation', 'interaction', 'gap']);
const fields = { rootExecutionId: 200, parentRootExecutionId: 200, invokingCellId: 200,
  invokingCellExecutionId: 200, capabilityId: 400, admissionRef: 400, authorityRevision: 100, correlationRef: 400 };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const instant = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const fail = code => { throw new Error(code); };

export function estateFacts(runId, subject, events) {
  const facts = [];
  for (const event of events) {
    const p = event.payload;
    if (!p || !kinds.has(p.kind)) continue;
    // The API's admission precedes root allocation. The producer's root
    // admission below is the instance; storing both would invent an extra root.
    if (!event.rootExecutionId && !p.rootExecutionId) continue;
    if (event.eventId !== `urn:sda-api:run-event:${runId}:${event.cursor}`) fail('ESTATE_EVENT_IDENTITY');
    const occurredAt = event.occurredAt ?? p.occurredAt ?? p.observedAt;
    if (!instant(occurredAt) || !instant(event.recordedAt)) fail('ESTATE_FACT_TIME_REQUIRED');
    const fact = { eventId: event.eventId, kind: p.kind, runId };
    for (const [key, maximum] of Object.entries(fields)) {
      const value = event[key] ?? p[key];
      if (event[key] && p[key] && event[key] !== p[key]) fail('ESTATE_FACT_IDENTITY_CONFLICT');
      if (value !== undefined && value !== null) {
        if (typeof value !== 'string' || !value || value.length > maximum) fail('ESTATE_FACT_FIELD_INVALID');
        fact[key] = value;
      }
    }
    // This root-only producer record is emitted by the exact admitted run.
    // Its capability binding is the host's admitted request, never its graph ID.
    if (event.kind === 'execution-ingress-capture.v1' && p.kind === 'admission') {
      if (fact.parentRootExecutionId || fact.capabilityId && fact.capabilityId !== subject.capabilityId) fail('ESTATE_ROOT_BINDING_CONFLICT');
      fact.capabilityId = subject.capabilityId;
    }
    if (p.kind === 'admission' && !fact.capabilityId) fail('ESTATE_ADMISSION_CAPABILITY_REQUIRED');
    fact.occurredAt = occurredAt; fact.recordedAt = event.recordedAt;
    fact.evidenceRef = event.eventId;
    if (typeof p.surface === 'string') {
      fact.ingress = Object.fromEntries(['surface', 'receiptRef', 'authenticatedClientRef', 'classification', 'classificationBasis', 'callerSuppliedLabel']
        .filter(key => p[key] === null || typeof p[key] === 'string').map(key => [key, p[key]]));
    }
    facts.push(fact);
  }
  return facts;
}

// Written straight to the SDA API, which rejects `sidefx:capabilities` as a
// namespace identity. Like the Run API, omit the default and let the API apply it.
export function ingestionRequest(facts) {
  return { object: 'capability', operation: 'observe', subject: 'apply-declared-change',
    input: { contractId: 'declared-change.v1', changeKind: 'execution-fact-ingestion', payload: {
      contractId: 'execution-fact-ingestion-change.v1',
      source: { sourceId: 'platform-hosted-execution-v1', label: 'Hosted execution admissions and outcomes', state: 'partial' },
      facts, verificationCapabilityId: 'read-estate-execution-coverage',
      preflight: { input: {}, expected: { status: 'READ' } }, route: { resolvedDisposition: 'RETURNED' }
    } } };
}

// The journal contains run identities, cursors and normalized facts only. It
// never contains user input, session tokens, credentials or captured output.
// Pending writes survive restart, and replay uses identical bytes/event IDs.
export function createEstateCapture({ directory, api, request = fetch, pollMs = 500, retryMs = 5000 }) {
  const active = new Map(); let stopped = false;
  const file = id => path.join(directory, id + '.json');
  const save = async state => {
    const temp = file(state.runId) + '.' + randomUUID() + '.tmp';
    await writeFile(temp, JSON.stringify(state), { mode: 0o600 }); await rename(temp, file(state.runId));
  };
  const remote = async (route, body, key) => {
    const response = await request(api.endpoint.replace(/\/+$/, '') + '/v1/runs' + route, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(60000),
      headers: { authorization: `Bearer ${api.token}`, ...(body ? { 'content-type': 'application/json', 'idempotency-key': key } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    if (!response.ok) { await response.body?.cancel(); const error = new Error(`ESTATE_CAPTURE_HTTP_${response.status}`); error.status = response.status; throw error; }
    return response.json();
  };
  async function step(state) {
    if (state.pending) {
      if (!state.writeRunId) {
        const body = ingestionRequest(state.pending);
        const key = 'estate-facts:' + createHash('sha256').update(JSON.stringify(body)).digest('hex') + ':' + (state.writeAttempt ?? 0);
        const admission = await remote('', body, key);
        if (!uuid.test(admission.runId ?? '')) fail('ESTATE_INGESTION_ADMISSION_INVALID');
        state.writeRunId = admission.runId; await save(state);
      }
      const run = await remote('/' + state.writeRunId);
      if (!['completed', 'failed'].includes(run.state)) return;
      if (run.state === 'failed' && (state.writeAttempt ?? 0) < 8) {
        // A confirmed failed writer may be retried. This is the fixed idempotent
        // ingestion operation, never the user's original capability execution.
        state.writeRunId = null; state.writeAttempt = (state.writeAttempt ?? 0) + 1;
        await save(state); fail('ESTATE_INGESTION_FAILED');
      }
      if (run.state !== 'completed' || !run.output?.available) fail('ESTATE_INGESTION_FAILED');
      const output = await remote('/' + state.writeRunId + '/output');
      // The declared change pipeline reports its own outcome. A process exit
      // alone is insufficient evidence that the write was accepted.
      if (output.contractId !== 'declared-change-receipt.v1' || output.changeKind !== 'execution-fact-ingestion'
        || output.mode !== 'install' || output.disposition !== 'COMMITTED') fail('ESTATE_INGESTION_OUTCOME_UNCONFIRMED');
      const receipts = (output.result ?? []).flat().filter(row => typeof row?.value === 'string').map(row => {
        try { return JSON.parse(row.value); } catch { return null; }
      }).filter(value => value?.contractId === 'execution-fact-ingestion-receipt.v1');
      if (receipts.length !== 1 || receipts[0].status !== 'INGESTED' || receipts[0].summary?.conflictsWithheld !== 0
        || receipts[0].summary?.factsReceived !== state.pending.length) fail('ESTATE_INGESTION_RECEIPT_INVALID');
      state.pending = null; state.writeRunId = null; state.writeAttempt = 0; delete state.lastError; await save(state);
    }
    if (state.finished) { await unlink(file(state.runId)); return true; }
    const page = await remote('/' + state.runId + '/events?after=' + state.cursor + '&limit=128');
    const events = page.events ?? [];
    if (events.length) {
      if (events.some((event, i) => event.cursor !== state.cursor + i + 1)) fail('ESTATE_CAPTURE_CURSOR_GAP');
      const facts = estateFacts(state.runId, state.subject, events);
      state.cursor = events.at(-1).cursor;
      state.pending = facts.length ? facts : null;
      await save(state);
      return;
    }
    const run = await remote('/' + state.runId);
    if (['completed', 'failed'].includes(run.state) && state.cursor >= run.cursor) {
      state.finished = true; await save(state);
    }
  }
  function launch(state) {
    if (stopped || active.has(state.runId)) return;
    const work = { timer: null, pending: null }; active.set(state.runId, work);
    const tick = async () => {
      if (stopped) return;
      let wait = pollMs;
      try {
        if (await step(state)) { active.delete(state.runId); return; }
      } catch (error) {
        // Leave the durable cursor and pending batch intact. No guessed success,
        // new user execution, raw error payload or secret is emitted on failure.
        state.lastError = /^ESTATE_[A-Z0-9_]+$/.test(error.message) ? error.message : 'ESTATE_CAPTURE_UNAVAILABLE';
        if (error.status === 404 && state.writeRunId) state.writeRunId = null;
        await save(state).catch(() => {}); wait = retryMs;
      }
      if (!stopped) { work.timer = setTimeout(() => { work.pending = tick(); }, wait); work.timer.unref?.(); }
    };
    work.pending = tick();
  }
  return {
    async start() {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      for (const name of await readdir(directory)) if (uuid.test(name.slice(0, -5)) && name.endsWith('.json')) {
        const state = JSON.parse(await readFile(path.join(directory, name), 'utf8'));
        if (state.runId + '.json' !== name || state.version !== 1) fail('ESTATE_JOURNAL_INVALID');
        launch(state);
      }
    },
    async admit(runId, subject) {
      if (!uuid.test(runId) || typeof subject.capabilityId !== 'string') fail('ESTATE_CAPTURE_ADMISSION_INVALID');
      if (active.has(runId)) return;
      let state;
      try { state = JSON.parse(await readFile(file(runId), 'utf8')); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      if (!state) { state = { version: 1, runId, subject, cursor: 0, pending: null, finished: false }; await save(state); }
      launch(state);
    },
    async stop() { stopped = true; for (const work of active.values()) clearTimeout(work.timer); await Promise.all([...active.values()].map(work => work.pending)); },
    active
  };
}

let hostCapture;
export function startEstateCapture() {
  if (!process.env.SFX_ESTATE_CAPTURE_DIR || !process.env.SDA_API_ENDPOINT || !process.env.SDA_API_TOKEN) return null;
  hostCapture ??= (async () => {
    const capture = createEstateCapture({ directory: process.env.SFX_ESTATE_CAPTURE_DIR,
      api: { endpoint: process.env.SDA_API_ENDPOINT, token: process.env.SDA_API_TOKEN } });
    await capture.start(); return capture;
  })();
  return hostCapture;
}
export async function captureEstateRun(runId, subject) {
  // Collection reads are excluded from this deliberately partial source. Their
  // replay evidence remains captured; observing Estate must not observe itself.
  if (/^read-estate-execution-(topology|activity|coverage|provenance|revision)$/.test(subject.capabilityId)) return;
  const capture = await startEstateCapture(); await capture?.admit(runId, subject);
}
