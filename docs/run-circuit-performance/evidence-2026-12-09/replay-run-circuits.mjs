// Faithful replay of what the coding agent's page (/circuit/agent, page.js readCircuits) does for one completed run that it
// did not follow live (a reload, or a turn opened later): runCircuits(read, run, W, { emblems, drawn, cache }) with
// read = paced(fetched, 2), using the page's own modules. GET reads only.
//
//   node replay-run-circuits.mjs <label> <direct|gateway> [saveBodies 0|1] [runId] [outDir]
//
// Kept with the 2026-12-09 run-circuit research (docs/run-circuit-performance/README.md) as its method. It reads with the
// saved `sfx login` session and writes <label>.json and requests-ledger.txt to outDir (the working folder by default).
//
// direct : each '/workspace/...' read goes through clients/api/workspace.mjs declaredWorkspaceResponse (the web gateway's and
//          desktop's own adapter) with forward = a timed GET to https://api-staging.sidefx.io (Authorization: Bearer <session>).
// gateway: each '/workspace/...' read is a GET to https://sidefx-web-staging.azurewebsites.net with cookie __Host-sfx-session.
// Never prints the token.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('../../../', import.meta.url).href;
const [label = 'pass', mode = 'direct', saveBodies = '0', runId = '1ff23d6a-8c80-7abf-a16a-e3cfb409da11', outDir = process.cwd()] = process.argv.slice(2);
const GATEWAY = 'https://sidefx-web-staging.azurewebsites.net';

const { sessionStore } = await import(root + 'clients/api/session-store.mjs');
const store = sessionStore(), { endpoint } = store.selected(), token = store.read(endpoint)?.token;
if (!token) throw new Error('no saved session');
const { declaredWorkspaceResponse } = await import(root + 'clients/api/workspace.mjs');
const { runCircuits, circuitCache } = await import(root + 'live-circuit/circuit/workbench/js/run-circuits.js');
const { paced } = await import(root + 'live-circuit/circuit/workbench/js/reads.js');
const { W } = await import(root + 'live-circuit/circuit/workbench/js/data.js');
const emblems = JSON.parse(readFileSync(new URL(root + 'live-circuit/circuit/console/registry.json'), 'utf8')).emblems ?? {};

const here = pathToFileURL(resolve(outDir) + sep);
const bodiesDir = new URL(`bodies-${label}/`, here);
if (saveBodies === '1') mkdirSync(bodiesDir, { recursive: true });

const t0 = performance.now();
const startedAt = new Date().toISOString();
const now = () => Math.round((performance.now() - t0) * 10) / 10;

const kindOf = (path) => {
  const p = new URL('http://c' + path).pathname;
  if (/^\/workspace\/runs\/[^/]+$/.test(p)) return 'run';
  if (/^\/workspace\/runs\/[^/]+\/events$/.test(p)) return 'events';
  if (/^\/workspace\/runs\/[^/]+\/graph$/.test(p)) return 'graph';
  if (/^\/workspace\/circuits\/[^/]+\/scenario$/.test(p)) return 'scenario';
  if (/^\/workspace\/circuits\/[^/]+\/details$/.test(p)) return 'details';
  return 'other';
};
const capOf = (path) => decodeURIComponent(/^\/workspace\/circuits\/([^/?]+)\//.exec(path)?.[1] ?? '') || null;

const reads = [];      // page-level reads (what paced(fetched, 2) sends)
const upstream = [];   // each HTTP request that left this machine
const drawn = [];      // each drawing the page would draw
const fills = {};      // when each capability's circuit landed in the cache
const asked = new Map(); // path -> [askedAt...] (queue entry times)
let seq = 0, useq = 0;
const scenarioSeen = new Set();
const kept = ['content-type', 'content-length', 'content-encoding', 'x-sfx-request-execution-id', 'x-sfx-frontend-revision',
  'cache-control', 'etag', 'age', 'via', 'server', 'date', 'retry-after', 'x-observer-instance', 'vary', 'transfer-encoding', 'connection'];
const headersOf = (h) => Object.fromEntries([...h.entries()].filter(([k]) => k !== 'set-cookie'));

// Load etiquette: stop sending once the host answered 502/503 twice in a row.
let bad = 0;
async function timedFetch(url, init, rec, kind) {
  if (bad >= 2) throw new Error('STOPPED_AFTER_TWO_502_503');
  const u = { useq: ++useq, readSeq: rec.seq, kind, route: url.replace(endpoint, '').replace(GATEWAY, ''), start: now() };
  let r;
  try { r = await fetch(url, init); }
  catch (e) { u.end = now(); u.error = String(e?.cause?.code ?? e?.message ?? e); upstream.push(u); throw e; }
  bad = r.status === 502 || r.status === 503 ? bad + 1 : 0;
  u.headersAt = now(); u.status = r.status;
  u.execId = r.headers.get('x-sfx-request-execution-id');
  u.headers = Object.fromEntries(kept.map((k) => [k, r.headers.get(k)]).filter(([, v]) => v != null));
  u.allHeaderNames = [...r.headers.keys()].filter((k) => k !== 'set-cookie');
  const buf = Buffer.from(await r.arrayBuffer());
  u.end = now(); u.bytes = buf.length;
  u.ttfbMs = Math.round((u.headersAt - u.start) * 10) / 10; u.totalMs = Math.round((u.end - u.start) * 10) / 10;
  upstream.push(u);
  if (saveBodies === '1') writeFileSync(new URL(`${String(u.useq).padStart(3, '0')}-${kind}-${(rec.cap ?? '').slice(0, 60)}.json`, bodiesDir), buf);
  return { r, buf };
}

// The API host route a page read is forwarded to, timed (the gateway's `forward`: GET with the session).
const forwardFor = (rec) => async (route) => {
  const { r, buf } = await timedFetch(endpoint + route, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' }, redirect: 'error' }, rec, rec.kind);
  return new Response(buf, { status: r.status, headers: r.headers });
};

// page.js `fetched`: the body of a 200, or a throw with its status and code.
async function fetched(path) {
  const rec = { seq: ++seq, path, kind: kindOf(path), cap: capOf(path) };
  if (rec.kind === 'scenario') { rec.role = scenarioSeen.has(rec.cap) ? 'ran' : 'entry'; scenarioSeen.add(rec.cap); }
  const q = asked.get(path); rec.askedAt = q?.shift() ?? null;
  rec.start = now();
  rec.queuedMs = rec.askedAt == null ? null : Math.round((rec.start - rec.askedAt) * 10) / 10;
  let status, body = null;
  try {
    if (mode === 'gateway') {
      const { r, buf } = await timedFetch(GATEWAY + path, { headers: { cookie: '__Host-sfx-session=' + token, accept: 'application/json' }, redirect: 'error' }, rec, rec.kind);
      status = r.status;
      try { body = JSON.parse(buf.toString('utf8')); } catch { body = null; }
    } else {
      let response;
      try { response = await declaredWorkspaceResponse(new URL('http://client' + path), 'GET', forwardFor(rec), {}); }
      catch (e) { rec.adapterError = String(e?.message ?? e); response = Response.json({ error: 'UPSTREAM_UNAVAILABLE' }, { status: e?.status ?? 502 }); }
      status = response.status;
      try { body = await response.json(); } catch { body = null; }
    }
  } catch (e) {
    status = 0; rec.error = String(e?.cause?.code ?? e?.message ?? e);
  }
  rec.end = now(); rec.ms = Math.round((rec.end - rec.start) * 10) / 10; rec.status = status;
  rec.code = body?.code ?? body?.error?.code ?? (typeof body?.error === 'string' ? body.error : null);
  try { rec.pageBytes = body == null ? 0 : Buffer.byteLength(JSON.stringify(body)); } catch { rec.pageBytes = null; }
  if (rec.kind === 'events' && body?.events) { rec.events = body.events.length; rec.hasMore = body.hasMore; rec.nextCursor = body.nextCursor; rec.latestCursor = body.latestCursor; }
  reads.push(rec);
  if (rec.kind === 'events' && body?.events) writeFileSync(new URL(`events-${label}.json`, here), JSON.stringify(body));
  if (rec.kind === 'run' && body) writeFileSync(new URL(`run-${label}.json`, here), JSON.stringify(body));
  if (status !== 200) throw Object.assign(new Error(`${path} answered ${status}`), { status, code: rec.code ?? `HTTP_${status}` });
  return body;
}

const pacedRead = paced(fetched, 2);
const read = Object.assign((path) => { const q = asked.get(path) ?? []; q.push(now()); asked.set(path, q); return pacedRead(path); }, { first: pacedRead.first });

// The cache the page keeps per run, with each circuit's landing timed.
class TimedAsks extends Map {
  set(k, v) { v.then(() => { fills[k] = now(); }); return super.set(k, v); }
}
const cache = circuitCache();
cache.asked = new TimedAsks();

const cpu0 = process.cpuUsage();
let out = null, failure = null;
try {
  out = await runCircuits(read, runId, W, { emblems, drawn: (d) => drawn.push({ at: now(), reading: d.reading, reached: d.reached.length, unread: d.unread.length, svgBytes: d.svg?.length ?? 0 }), cache });
} catch (e) { failure = { message: String(e?.message ?? e), status: e?.status ?? null, code: e?.code ?? null }; }
const endedAt = now();
const cpu = process.cpuUsage(cpu0);

const stats = (xs) => {
  const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const q = (p) => v[Math.min(v.length - 1, Math.floor(p * (v.length - 1) + 0.5))];
  return { n: v.length, min: v[0], p50: q(0.5), p90: q(0.9), max: v.at(-1), mean: Math.round(v.reduce((a, b) => a + b, 0) / v.length), sum: Math.round(v.reduce((a, b) => a + b, 0)) };
};
const kinds = [...new Set(reads.map((r) => r.kind))];
const byKind = Object.fromEntries(kinds.map((k) => {
  const rs = reads.filter((r) => r.kind === k);
  return [k, { count: rs.length, ms: stats(rs.map((r) => r.ms)), queuedMs: stats(rs.map((r) => r.queuedMs)), bytes: stats(rs.map((r) => upstream.filter((u) => u.readSeq === r.seq).reduce((a, u) => a + (u.bytes ?? 0), 0))), statuses: rs.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {}) }];
}));
const firstDrawing = drawn[0]?.at ?? null;
const noneReading = drawn.find((d) => d.reading === 0)?.at ?? null;
const summary = {
  label, mode, runId, startedAt, endedAtMs: endedAt, failure,
  reads: reads.length, upstreamRequests: upstream.length, byKind,
  firstDrawingMs: firstDrawing, noneReadingMs: noneReading,
  drawings: drawn.length, reached: out?.reached ?? null, unread: out?.unread ?? null,
  fills: Object.fromEntries(Object.entries(fills).sort((a, b) => a[1] - b[1])),
  clientCpuMs: { user: Math.round(cpu.user / 1000), system: Math.round(cpu.system / 1000) },
  upstreamStatuses: upstream.reduce((a, u) => ({ ...a, [u.status ?? 'error']: (a[u.status ?? 'error'] ?? 0) + 1 }), {}),
};
writeFileSync(new URL(`${label}.json`, here), JSON.stringify({ summary, reads, upstream, drawn }, null, 1));
writeFileSync(new URL('requests-ledger.txt', here), `${new Date().toISOString()} ${label} ${mode} requests=${upstream.length}\n`, { flag: 'a' });
console.log(JSON.stringify(summary, null, 1));
