// Run evidence through the declared evidence capabilities (register-run-evidence,
// append-run-trace-chunks, complete-run-evidence, read-run-evidence,
// read-run-trace-chunks), observed on the host's SDA API with the host's token.
// SQL credentials never enter this process.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';

const tasks = new Map(), status = new Map(), stored = new Map(), traces = new Map();
const host = () => ({ endpoint: (process.env.SDA_API_ENDPOINT ?? '').replace(/\/+$/, ''), token: process.env.SDA_API_TOKEN,
  writerId: process.env.SFX_EVIDENCE_WRITER_ID });
export const evidenceConfigured = () => { const { endpoint, token, writerId } = host(); return Boolean(endpoint && token && writerId); };
// Each evidence capability call holds one slot from admission to its outcome.
// Bound both the calls in flight and the waiting work, and how long work waits.
// Capture writes and all retained reads share this pool.
const transport = JSON.parse(readFileSync(new URL('./circuit-host.json', import.meta.url))).evidence;
let activeRequests = 0;
const waitingRequests = [];
const busy = code => Object.assign(new Error(code), { status: 503 });
async function acquireRequest() {
  if (activeRequests < transport.maximumConcurrentRequests) { activeRequests++; return; }
  if (waitingRequests.length >= transport.maximumQueuedRequests) throw busy('EVIDENCE_BUSY');
  await new Promise((resolve, reject) => {
    const entry = { resolve };
    entry.timer = setTimeout(() => {
      const index = waitingRequests.indexOf(entry);
      if (index >= 0) waitingRequests.splice(index, 1);
      reject(busy('EVIDENCE_QUEUE_TIMEOUT'));
    }, transport.queueTimeoutMilliseconds);
    waitingRequests.push(entry);
  });
}
function releaseRequest() {
  const next = waitingRequests.shift();
  if (next) { clearTimeout(next.timer); next.resolve(); }
  else activeRequests--;
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const remember = (map, key, value, limit) => { map.delete(key); map.set(key, value); while (map.size > limit) map.delete(map.keys().next().value); };

// One observed capability run. The outcome is the capability's declared result;
// a failed run or a FAILED outcome is a named error, never a guessed success.
// The admission is sent once; only reads of the admitted run repeat.
export async function evidenceCapability(subject, input) {
  if (!evidenceConfigured()) throw new Error('EVIDENCE_NOT_CONFIGURED');
  const { endpoint, token } = host();
  const call = async (path, body) => {
    const response = await fetch(endpoint + '/v1/runs' + path, { method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(transport.timeoutMilliseconds),
      headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    if (!response.ok) {
      await response.body?.cancel();
      const error = new Error(`EVIDENCE_HTTP_${response.status}`); error.status = response.status; throw error;
    }
    return await response.json();
  };
  await acquireRequest();
  try {
    const { runId } = await call('', { object: 'capability', operation: 'observe', subject, input });
    if (typeof runId !== 'string' || !runId) throw new Error('EVIDENCE_ADMISSION_INVALID');
    const path = '/' + encodeURIComponent(runId);
    for (let wait = 100, deadline = Date.now() + 120000; ; wait = Math.min(wait * 2, 1000)) {
      const run = await call(path);
      if (['completed', 'failed', 'cancelled', 'timed-out', 'timed_out'].includes(run.state)) {
        const outcome = run.output?.available ? await call(path + '/output') : null;
        if (run.state !== 'completed' || typeof outcome?.status !== 'string' || outcome.status === 'FAILED') throw new Error('EVIDENCE_CAPABILITY_FAILED');
        return outcome;
      }
      if (Date.now() > deadline) throw new Error('EVIDENCE_CAPABILITY_TIMEOUT');
      await delay(wait);
    }
  } finally { releaseRequest(); }
}
export const captureStatus = runId => status.get(runId) ?? 'unconfirmed';
const mark = (id, value) => { status.set(id, value); while (status.size > 2000) status.delete(status.keys().next().value); };
export function traceChunk(events) {
  if (!events.length || events.some((e, i) => !Number.isSafeInteger(e.cursor) || e.cursor !== events[0].cursor + i)) throw new Error('EVIDENCE_CURSOR_GAP');
  const content = brotliCompressSync(Buffer.from(JSON.stringify(events)), { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } });
  if (content.length > 1048576) throw new Error('EVIDENCE_CHUNK_TOO_LARGE');
  return { firstCursor: events[0].cursor, lastCursor: events.at(-1).cursor, recordCount: events.length,
    sha256: createHash('sha256').update(content).digest('hex'), content: content.toString('base64') };
}
export function decodeChunks(chunks, runId) {
  let through = 0; const events = [];
  for (const c of chunks) {
    const compressed = Buffer.from(c.content, 'base64');
    if (createHash('sha256').update(compressed).digest('hex') !== c.sha256) throw new Error('EVIDENCE_DIGEST_MISMATCH');
    const batch = JSON.parse(brotliDecompressSync(compressed, { maxOutputLength: 8 * 1024 * 1024 }).toString('utf8'));
    if (!Array.isArray(batch) || batch.length !== c.recordCount || batch[0]?.cursor !== c.firstCursor || batch.at(-1)?.cursor !== c.lastCursor || c.firstCursor !== through + 1) throw new Error('EVIDENCE_CURSOR_GAP');
    for (const e of batch) {
      if (e.cursor !== ++through || e.eventId !== `urn:sda-api:run-event:${runId}:${through}`) throw new Error('EVIDENCE_EVENT_IDENTITY');
      events.push(e);
    }
  }
  return events;
}

// Capture is independent of browser connection lifetime and of the admission
// response. Every completed append advances its cursor; retry resends the exact
// chunks and SQL enforces idempotence. Up to eight event pages go in one append.
export function captureRun(runId, subject, session, api) {
  if (!evidenceConfigured() || tasks.has(runId) || !session) return;
  if (tasks.size >= 32) { mark(runId, 'unconfirmed'); return; }
  mark(runId, 'capturing');
  const { writerId } = host();
  const task = (async () => {
    let cursor = 0, failures = 0, registered = false, pending = [], completion = null;
    const deadline = Date.now() + 30 * 60 * 1000;
    const read = async suffix => {
      const r = await fetch(api.endpoint.replace(/\/+$/, '') + '/v1/runs/' + encodeURIComponent(runId) + suffix,
        { headers: { authorization: `Bearer ${api.token}` }, redirect: 'error', signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(`RUN_HTTP_${r.status}`); return r.json();
    };
    while (Date.now() < deadline && failures < 12) {
      try {
        if (!registered) {
          await evidenceCapability('register-run-evidence', { runId, principalId: session.principalId, sessionId: session.sessionId,
            capabilityId: subject.capabilityId, namespaceId: subject.namespaceId, writerId });
          const retained = await evidenceCapability('read-run-trace-chunks', { principalId: session.principalId, runId });
          cursor = retained.lastCursor ?? 0;
          registered = true;
        }
        if (pending.length) {
          await evidenceCapability('append-run-trace-chunks', { runId, writerId, chunks: pending });
          cursor = pending.at(-1).lastCursor; pending = []; failures = 0;
        }
        if (completion) {
          const saved = await evidenceCapability('complete-run-evidence', completion);
          mark(runId, saved.traceComplete ? 'complete' : 'incomplete'); return;
        }
        let after = cursor, page;
        do {
          page = await read(`/events?after=${after}&limit=128`);
          const events = page.events ?? [];
          if (!events.length) break;
          // An evicted prefix is never relabelled complete. Persist any retained
          // suffix and let the store count the missing interval at completion.
          pending.push(traceChunk(events)); after = events.at(-1).cursor;
        } while (pending.length < 8);
        if (pending.length) continue;
        const run = await read('');
        if (['completed', 'failed', 'cancelled', 'timed-out', 'timed_out'].includes(run.state)) {
          if (cursor < (run.cursor ?? page.latestCursor ?? 0) && !page.gap) throw new Error('RUN_EVENTS_PENDING');
          // Retry transient reads before sealing immutable material. A refused
          // or failed run can legitimately have no graph/output (404/409).
          const material = suffix => read(suffix).catch(e => {
            if (/RUN_HTTP_(404|409)$/.test(e.message)) return null; throw e;
          });
          const roots = (Array.isArray(run.graphs) ? run.graphs : [])
            .filter(entry => entry && typeof entry.rootExecutionId === 'string' && entry.rootExecutionId);
          const [graph, output, childGraphs] = await Promise.all([
            material('/graph'),
            material('/output'),
            Promise.all(roots.map(entry => material(`/graph?rootExecutionId=${encodeURIComponent(entry.rootExecutionId)}`)
              .then(projection => projection ? {
                rootExecutionId: entry.rootExecutionId,
                graphId: entry.graphId,
                canonicalGraphDigest: entry.canonicalGraphDigest,
                projection
              } : null))).then(items => items.filter(Boolean))
          ]);
          // The material travels as JSON text, so every kernel stores the same bytes.
          completion = { runId, writerId, runJson: JSON.stringify(run), ...(graph != null ? { graphJson: JSON.stringify(graph) } : {}),
            graphsJson: JSON.stringify(childGraphs), ...(output != null ? { outputJson: JSON.stringify(output) } : {}),
            latestCursor: run.cursor ?? page.latestCursor ?? cursor };
          continue;
        }
        failures = 0; await delay(500);
      } catch { mark(runId, 'unconfirmed'); failures++; await delay(Math.min(5000, failures * 500)); }
    }
    mark(runId, 'unconfirmed');
  })().catch(() => mark(runId, 'unconfirmed')).finally(() => tasks.delete(runId));
  // A resumed capture has verified durable ownership but no admission in this
  // process. Keep its principal with the task so bypassing a slow stored read
  // does not discard that authorization or expose it to another principal.
  tasks.set(runId, { task, principalId: session.principalId, subject });
}

// Completed material is immutable, so it is read once per process; a run this
// process is still capturing is served by the API, and an absent run is asked
// again after a short interval rather than on every poll.
export async function storedRun(runId, session) {
  const active = tasks.get(runId);
  if (active) return active.principalId === session.principalId
    ? { runId, ...active.subject, captureStatus: 'capturing' } : null;
  const known = stored.get(runId);
  if (known?.principalId === session.principalId && (known.value || Date.now() < known.until)) return known.value;
  const read = await evidenceCapability('read-run-evidence', { principalId: session.principalId, runId });
  const value = read.status === 'READ' ? read : null;
  if (!value || value.captureStatus !== 'capturing')
    remember(stored, runId, { principalId: session.principalId, value, until: Date.now() + 30000 }, 512);
  return value;
}
export async function serveStoredRun(res, suffix, url, stored, session) {
  if (stored.captureStatus === 'capturing') return false;
  const route = suffix.split('/').slice(2).join('/');
  const json = (value, code = 200) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(value)); };
  if (!route) { json({ ...stored.run, persistence: stored.captureStatus, trust: stored.trust }); return true; }
  if (route === 'graph') {
    const rootExecutionId = url?.searchParams?.get('rootExecutionId') ?? null;
    if (rootExecutionId) {
      // Older completions retain only the parent projection.
      const selected = stored.graphs?.find(entry => entry.rootExecutionId === rootExecutionId)?.projection
        ?? (stored.graph?.rootExecutionId === rootExecutionId ? stored.graph : null);
      json(selected ?? { error: 'Captured graph unavailable for the selected root.' }, selected === null ? 409 : 200);
      return true;
    }
    json(stored.graph ?? { error: 'Captured material unavailable.' }, stored.graph === null || stored.graph === undefined ? 409 : 200);
    return true;
  }
  if (route === 'output') { json(stored.output ?? { error: 'Captured material unavailable.' }, stored.output === null ? 409 : 200); return true; }
  if (route === 'events' || route === 'events/stream') {
    if (!stored.traceComplete) { json({ error: 'Retained trace is incomplete; replay is held.' }, 409); return true; }
    const after = Number(url.searchParams.get('after') ?? 0);
    if (!Number.isSafeInteger(after) || after < 0) { json({ error: 'Invalid cursor.' }, 400); return true; }
    let events = traces.get(stored.runId);
    if (!events) {
      const content = await evidenceCapability('read-run-trace-chunks', { principalId: session.principalId, runId: stored.runId });
      events = decodeChunks(content.chunks, stored.runId);
      if (events.length !== stored.latestCursor) throw new Error('EVIDENCE_COUNT_MISMATCH');
      remember(traces, stored.runId, events, 16);
    }
    if (route === 'events') json({ runId: stored.runId, events: events.filter(e => e.cursor > after).slice(0, 128), latestCursor: stored.latestCursor, retainedFrom: 1, gap: null });
    else {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
      for (const e of events) if (e.cursor > after) res.write(`event: ${e.kind}\ndata: ${JSON.stringify(e)}\n\n`);
      res.end(`event: end\ndata: ${JSON.stringify({ runId: stored.runId, state: stored.run.state, cursor: stored.latestCursor })}\n\n`);
    }
    return true;
  }
  return false;
}
