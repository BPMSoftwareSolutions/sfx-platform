#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { listDecks, loadDeck, readSlide } from '../circuit/deck-store.mjs';
import { serveCircuitApi } from '../circuit/live-store.mjs';
import { serveRegionApi } from '../circuit/region-host.mjs';
import { serveRunApi } from '../circuit/run-api.mjs';
import { serveEstateApi } from '../circuit/estate-host.mjs';
import { startEstateCapture } from '../circuit/estate-fact-capture.mjs';
import { serveSessionApi, serveLocalIdentityApi, validateSession } from '../circuit/identity-session.mjs';
import { createDownloadHandler } from '../circuit/download-host.mjs';
import { requireCircuitSession, guardSessionStream } from '../circuit/access-gate.mjs';
import { createEnrollmentHost } from '../circuit/enrollment-host.mjs';
import { readerTelemetry } from '../circuit/reader-telemetry.mjs';

const serveDownloads = createDownloadHandler({ catalogUrl: process.env.SFX_DESKTOP_CATALOG_URL, catalogFile: process.env.SFX_DESKTOP_CATALOG || new URL('../circuit/desktop-releases.json', import.meta.url) });
const enrollment = createEnrollmentHost();
startEstateCapture()?.catch(() => console.error('ESTATE_CAPTURE_START_UNAVAILABLE'));

const port = Number.parseInt(process.env.OBSERVER_PORT ?? '8787', 10);

// The circuit consumes database scenes or historical exports and declared observation identities.
const CIRCUIT_DIR = new URL('../circuit/', import.meta.url);
const CIRCUIT_FILES = new Map([
  ...['flight-model.mjs','flight-client.mjs','flight-workspace.js','observer-record.mjs'].map(name => ['/circuit/' + name, [name,'text/javascript; charset=utf-8']]),
  ['/', ['home.html', 'text/html; charset=utf-8']],
  ['/index.html', ['home.html', 'text/html; charset=utf-8']],
  ['/get-started', ['get-started.html', 'text/html; charset=utf-8']],
  ['/operator', ['operator.html', 'text/html; charset=utf-8']],
  ['/operator/enrollment', ['enrollment.html', 'text/html; charset=utf-8']],
  ['/circuit/website.css', ['website.css', 'text/css; charset=utf-8']],
  ['/circuit/website.js', ['website.js', 'text/javascript; charset=utf-8']],
  ['/circuit/access-policy.mjs', ['access-policy.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/session-guard.js', ['session-guard.js', 'text/javascript; charset=utf-8']],
  ['/circuit/operator.js', ['operator.js', 'text/javascript; charset=utf-8']],
  ['/circuit/enrollment.js', ['enrollment.js', 'text/javascript; charset=utf-8']],
  ['/circuit/assets/recorded-nested-circuit.png', ['assets/recorded-nested-circuit.png', 'image/png']],
  ['/circuit/assets/sfx-logo-original.png', ['assets/sfx-logo-original.png', 'image/png']],
  ['/circuit/download.js', ['download.js', 'text/javascript; charset=utf-8']],
  ['/circuit/download-catalog.mjs', ['download-catalog.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/download.css', ['download.css', 'text/css; charset=utf-8']],
  ['/circuit/assets/desktop-projects.png', ['assets/desktop-projects.png', 'image/png']],
  ['/circuit/run-context.js', ['run-context.js', 'text/javascript; charset=utf-8']],
  ['/circuit/run-evidence.mjs', ['run-evidence.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/run-evidence.css', ['run-evidence.css', 'text/css; charset=utf-8']],
  ['/circuit/observe-panel.js', ['observe-panel.js', 'text/javascript; charset=utf-8']],
  ['/circuit/circuit-viewer.js', ['circuit-viewer.js', 'text/javascript; charset=utf-8']],
  ['/circuit/navigation.js', ['navigation.js', 'text/javascript; charset=utf-8']],
  ['/circuit/deck-trace.js', ['deck-trace.js', 'text/javascript; charset=utf-8']],
  ['/circuit/execution-cursor.js', ['execution-cursor.js', 'text/javascript; charset=utf-8']],
  ['/circuit/traversal.js', ['traversal.js', 'text/javascript; charset=utf-8']],
  ['/circuit/playback-clock.js', ['playback-clock.js', 'text/javascript; charset=utf-8']],
  ['/circuit/login', ['login.html', 'text/html; charset=utf-8']],
  ['/circuit/login.js', ['login.js', 'text/javascript; charset=utf-8']],
  ['/circuit/home', ['home.html', 'text/html; charset=utf-8']],
  ['/circuit/home.js', ['home.js', 'text/javascript; charset=utf-8']],
  ['/circuit/explorer', ['explorer.html', 'text/html; charset=utf-8']],
  ['/circuit/estate', ['estate.html', 'text/html; charset=utf-8']],
  ['/circuit/estate.js', ['estate.js', 'text/javascript; charset=utf-8']],
  ['/circuit/estate.css', ['estate.css', 'text/css; charset=utf-8']],
  ['/circuit/estate-model.mjs', ['estate-model.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/estate-canvas.js', ['estate-canvas.js', 'text/javascript; charset=utf-8']],
  ['/circuit/estate-session-view.mjs', ['estate-session-view.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/estate-live.mjs', ['estate-live.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/estate-readers-model.mjs', ['estate-readers-model.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/estate-evidence.js', ['estate-evidence.js', 'text/javascript; charset=utf-8']],
  ['/circuit/explorer.js', ['explorer.js', 'text/javascript; charset=utf-8']],
  ['/circuit/page.html', ['page.html', 'text/html; charset=utf-8']],
  ['/circuit/page.js', ['page.js', 'text/javascript; charset=utf-8']],
  ['/circuit/page-runtime.js', ['page-runtime.js', 'text/javascript; charset=utf-8']],
  ['/circuit/ui-components.js', ['ui-components.js', 'text/javascript; charset=utf-8']],
  // The declared-view host has no standalone page: views mount only in the
  // Explorer drill-down, through view-runtime.js. `view` stays reserved so a
  // declared page can never shadow that drill-down route space.
  ['/circuit/view-runtime.js', ['view-runtime.js', 'text/javascript; charset=utf-8']],
  // The declared-region host projects provider-owned region content in the
  // shell (Explorer header/left-sidebar/middle/right-sidebar and the shared
  // footer); the providers themselves are loaded server-side from
  // SFX_UI_PROVIDER_DIR and never reach the browser.
  ['/circuit/region-runtime.js', ['region-runtime.js', 'text/javascript; charset=utf-8']],
  ['/circuit/explorer-shell.js', ['explorer-shell.js', 'text/javascript; charset=utf-8']],
  ['/circuit/footer.js', ['footer.js', 'text/javascript; charset=utf-8']],
  ['/circuit/circuit-runtime.js', ['circuit-runtime.js', 'text/javascript; charset=utf-8']],
  ['/circuit/nested-circuit.js', ['nested-circuit.js', 'text/javascript; charset=utf-8']],
  ['/circuit/nested-execution.js', ['nested-execution.js', 'text/javascript; charset=utf-8']],
  ['/circuit/explorer-model.mjs', ['explorer-model.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/pane-layout.js', ['pane-layout.js', 'text/javascript; charset=utf-8']],
  ['/circuit/objective-run.js', ['objective-run.js', 'text/javascript; charset=utf-8']],
  ['/circuit/circuit-canvas.css', ['circuit-canvas.css', 'text/css; charset=utf-8']],
  ['/circuit/site.js', ['site.js', 'text/javascript; charset=utf-8']],
  ['/circuit/circuit-reads.js', ['circuit-reads.js', 'text/javascript; charset=utf-8']],
  ['/circuit/site.css', ['site.css', 'text/css; charset=utf-8']],
  ['/circuit/assets/optical-architecture.webp', ['assets/optical-architecture.webp', 'image/webp']],
  ['/circuit/assets/optical-architecture-900.webp', ['assets/optical-architecture-900.webp', 'image/webp']],
  ['/circuit/assets/optical-flow.webp', ['assets/optical-flow.webp', 'image/webp']],
  ['/circuit/assets/optical-flow-900.webp', ['assets/optical-flow-900.webp', 'image/webp']],
  ['/circuit/assets/sfx-logo-wordmark.png', ['assets/sfx-logo-wordmark.png', 'image/png']],
  ['/circuit/assets/sfx-emblem.png', ['assets/sfx-emblem.png', 'image/png']],
]);
// Declared pages share one generic shell under /circuit/<slug>. Exact map
// entries always win; these slugs stay reserved so a declaration can never
// shadow login, the Explorer, a deck route or a client module.
const reservedCircuitSlugs = new Set(['login', 'home', 'explorer', 'estate', 'deck', 'decks', 'deck-slide',
  'assets', 'page.html', 'page.js', 'page-runtime.js', 'ui-components.js',
  'view', 'view.html', 'view-runtime.js', 'region-runtime.js', 'explorer-shell.js', 'footer.js']);
// Home and sign-in page configuration is host data (circuit-host.json); the
// environment label comes from the host's indexing setting or an explicit label.
const hostPolicy = JSON.parse(await readFile(new URL('circuit-host.json', CIRCUIT_DIR), 'utf8'));
const homeConfig = () => ({
  hero: hostPolicy.home?.hero ?? null, featured: hostPolicy.home?.featured ?? [], signInCircuit: hostPolicy.identity?.circuit ?? null,
  environment: process.env.SFX_ENVIRONMENT_LABEL || (process.env.SIDEFX_INDEXING === 'disabled' ? 'STAGING' : null)
});
const ringLimit = 2000;
const maxBodyBytes = 16 * 1024 * 1024;

const ring = [];
const clients = new Set();
const runs = [];
let sequence = 0, runIndex = 0;
const observerInstance = randomBytes(12).toString('hex');

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asText(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return null;
}

function clip(value, limit = 96) {
  const text = asText(value);
  if (text === null) return null;
  return text.length > limit ? `${text.slice(0, limit - 1)}\u2026` : text;
}

function normalizeEvent(input) {
  if (!isRecord(input)) return null;
  const kind = asText(input.kind);
  const attribution = typeof input.runId === 'string' && input.runId.length ? { runId: input.runId } : {};
  if (isRecord(input.api)) attribution.api = { ...input.api, ...(isRecord(input.api.subject) ? {
    subject: { ...input.api.subject, namespaceId: input.api.subject.namespaceId ?? hostPolicy.api.defaultNamespace }
  } : {}) };
  if (kind === 'observation') {
    return { kind, ...attribution, payload: isRecord(input.payload) ? input.payload : {} };
  }
  if (kind === 'run-start' || kind === 'run-end') {
    return { kind, ...attribution, payload: input };
  }
  if (isRecord(input.payload)) {
    return { kind: 'observation', ...attribution, payload: input.payload };
  }
  return { kind: kind ?? 'observation', ...attribution, payload: input };
}

function glyphFor(payload) {
  if (payload.testimonyType === 'cell-execution-testimony.v1') return '\u25c6';
  if (payload.testimonyType === 'edge-execution-testimony.v1') return '\u2192';
  if (payload.observationType === 'delivery-phase') {
    if (payload.status === 'completed') return '\u2713';
    if (payload.status === 'started') return '\u25b6';
    if (payload.status === 'failed') return '\u2717';
    return '\u2022';
  }
  if (payload.observationType === 'command-timing.v1') return '\u23f1';
  return '\u2022';
}

function classFor(payload) {
  if (payload.testimonyType === 'cell-execution-testimony.v1') return 'cell';
  if (payload.testimonyType === 'edge-execution-testimony.v1') return 'edge';
  if (payload.observationType === 'delivery-phase') return 'phase';
  if (payload.observationType === 'command-timing.v1') return 'timing';
  return 'other';
}

// Bounded shape values print compactly: contract plus payload size, or the
// ref digest prefix when the emitter declared the payload over its bound.
function shapeSummary(value) {
  if (!isRecord(value)) return null;
  const contract = clip(value.contractId, 44) ?? '?';
  if (isRecord(value.payloadRef)) {
    const digest = asText(value.payloadRef.digest) ?? '?';
    const bytes = asText(value.payloadRef.byteLength) ?? '?';
    return `${contract} ref(${digest.slice(0, 16)}\u2026 ${bytes}B)`;
  }
  if (value.payload !== undefined) {
    let bytes = 0;
    try {
      bytes = Buffer.byteLength(JSON.stringify(value.payload) ?? '');
    } catch {
      bytes = 0;
    }
    return `${contract} payload(${bytes}B)`;
  }
  return contract;
}

function exchangeShapeSummary(payload) {
  const parts = [];
  if (isRecord(payload.requestShape)) {
    const method = clip(payload.requestShape.method, 12) ?? '?';
    const host = clip(payload.requestShape.host, 44) ?? '?';
    const path = clip(payload.requestShape.path, 44) ?? '';
    const query = Array.isArray(payload.requestShape.query) ? payload.requestShape.query.length : 0;
    const headers = isRecord(payload.requestShape.headers) ? Object.keys(payload.requestShape.headers).length : 0;
    parts.push(`req=${method} ${host}${path} q=${query} h=${headers}`);
  }
  if (isRecord(payload.responseShape)) {
    const status = asText(payload.responseShape.status) ?? '?';
    const bytes = asText(payload.responseShape.byteLength) ?? '?';
    const headers = isRecord(payload.responseShape.headers) ? Object.keys(payload.responseShape.headers).length : 0;
    const body = isRecord(payload.responseShape.bodyRef)
      ? `ref(${clip(payload.responseShape.bodyRef.digest, 18)}\u2026)`
      : payload.responseShape.body !== undefined
        ? `body(${asText(payload.responseShape.body)?.length ?? 0}b64)`
        : 'no-body';
    parts.push(`rsp=${status} ${bytes}B h=${headers} ${body}`);
  }
  if (isRecord(payload.modelResponse)) {
    const model = shapeSummary(payload.modelResponse);
    if (model) parts.push(`model=${model}`);
  }
  return parts;
}

function summarize(kind, payload) {
  if (kind === 'run-start') {
    const pid = asText(payload.nativeProcessId) ?? asText(payload.pid) ?? asText(payload.processId) ?? '?';
    return { glyph: '\u25b6', cls: 'run', text: `pid=${pid}` };
  }
  if (kind === 'run-end') {
    const exitCode = asText(payload.exitCode) ?? '?';
    return { glyph: '\u25a0', cls: 'run', text: `exit=${exitCode}` };
  }
  if (kind !== 'observation') {
    return { glyph: '\u2022', cls: 'other', text: kind };
  }
  const type = asText(payload.testimonyType) ?? asText(payload.observationType) ?? 'observation';
  const parts = [];
  const branch = clip(payload.branchId, 32);
  const cell = clip(payload.cellId ?? payload.cellExecutionId);
  const edge = clip(payload.edgeId ?? payload.sourceCellExecutionId);
  const address = clip(payload.semanticAddress);
  const phase = clip(payload.phase, 40);
  const status = clip(payload.status, 32);
  const disposition = clip(payload.admissionDisposition ?? payload.disposition ?? payload.outcomeVariant, 48);
  if (branch) parts.push(`branch=${branch}`);
  if (cell) parts.push(`cell=${cell}`);
  if (edge) parts.push(`edge=${edge}`);
  if (address) parts.push(`address=${address}`);
  if (phase) parts.push(`phase=${phase}`);
  if (status) parts.push(`status=${status}`);
  if (disposition) parts.push(`disp=${disposition}`);
  const inputShape = shapeSummary(payload.inputShape);
  if (inputShape) parts.push(`in=${inputShape}`);
  const outcomeShape = shapeSummary(payload.outcomeShape);
  if (outcomeShape) parts.push(`out=${outcomeShape}`);
  parts.push(...exchangeShapeSummary(payload));
  if (typeof payload.durationMilliseconds === 'number') parts.push(`dur=${payload.durationMilliseconds}ms`);
  return { glyph: glyphFor(payload), cls: classFor(payload), text: [type, ...parts].join(' ') };
}

function clockOf(date) {
  return date.toISOString().slice(11, 23);
}

function admit(event) {
  const summary = summarize(event.kind, event.payload);
  sequence += 1;
  const receivedAt = new Date();
  const record = {
    seq: sequence,
    observationKey: `sfx-observer:${observerInstance}:${sequence}`,
    receivedAt: receivedAt.toISOString(),
    kind: event.kind,
    ...(event.runId ? { runId: event.runId } : {}),
    ...(event.api ? { api: event.api } : {}),
    glyph: summary.glyph,
    cls: summary.cls,
    text: summary.text,
    payload: event.payload,
  };
  ring.push(record);
  if (ring.length > ringLimit) ring.splice(0, ring.length - ringLimit);
  while (runs.length > 0 && runs[0].endSeq !== null && ring.length > 0 && runs[0].endSeq < ring[0].seq) runs.shift();
  if (record.kind === 'run-start') {
    runs.push({ index: ++runIndex, runId: record.runId, startSeq: record.seq, endSeq: null });
  } else {
    const run = record.runId ? runs.findLast(run => run.runId === record.runId)
      : runs.findLast(run => !run.runId);
    if (run && run.endSeq === null) {
      if (record.kind === 'run-end') run.endSeq = record.seq;
      else if (record.payload?.observationType === 'execution-graph-captured.v1') run.graphId ??= asText(record.payload.graphId);
    }
  }
  console.log(`[${clockOf(receivedAt)}] ${record.observationKey} ${record.glyph} ${record.kind} ${record.text}`);
  const frame = `data: ${JSON.stringify(record)}\n\n`;
  for (const client of clients) {
    if (client.matcher !== null && !client.matcher(record)) continue;
    try {
      client.enqueue(frame);
    } catch {
      clients.delete(client);
    }
  }
  return record;
}

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text),
    'cache-control': 'no-store',
  });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBodyBytes) {
        reject(new Error('body_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function receive(req, res) {
  let text;
  try {
    text = await readBody(req);
  } catch {
    sendJson(res, 413, { error: 'body_too_large' });
    return;
  }
  let parsed;
  try {
    const cleaned = text.replace(/^\uFEFF/, '').trim();
    parsed = JSON.parse(cleaned.length > 0 ? cleaned : 'null');
  } catch {
    sendJson(res, 400, { error: 'invalid_json' });
    return;
  }
  const items = Array.isArray(parsed) ? parsed : [parsed];
  let accepted = 0;
  for (const item of items) {
    const event = normalizeEvent(item);
    if (event === null) continue;
    admit(event);
    accepted += 1;
  }
  sendJson(res, 202, { accepted, sequence });
}

// Per-run scoping: attributed runs match the producer's envelope ID. Legacy
// streams keep their boundary window (unattributed overlap is held by viewers).
// `run=current` (or `last`) selects the most recent run, an
// ordinal selects the nth run, and `run=next` waits for the next run-start.
// `run=current`/ordinal replay that run's ring records; a new SSE client with
// no parameters is live-only and never receives an earlier run's events.
// `graphId` narrows `run=current` to the most recent run that captured that graph.
function parseRunSelector(raw) {
  if (raw === null) return null;
  const value = raw.trim().toLowerCase();
  if (value === 'current' || value === 'last') return { kind: 'current' };
  if (value === 'next') return { kind: 'next' };
  const ordinal = Number.parseInt(value, 10);
  return Number.isInteger(ordinal) && ordinal > 0 && String(ordinal) === value
    ? { kind: 'ordinal', value: ordinal }
    : undefined;
}

function createRunMatcher(selector, graphId = null) {
  let selected = null;
  const resolve = () => selector.kind === 'current'
    ? (graphId === null ? runs.at(-1) : runs.findLast(run => run.graphId === graphId)) ?? null
    : runs.find(run => run.index === selector.value) ?? null;
  if (selector.kind !== 'next') selected = resolve();
  return (record) => {
    if (selected === null) {
      if (record.kind !== 'run-start') return false;
      selected = selector.kind === 'next' ? runs[runs.length - 1] ?? null : resolve();
      if (selected === null) return false;
    }
    if (record.seq < selected.startSeq) return false;
    if (selected.endSeq !== null && record.seq > selected.endSeq) return false;
    return selected.runId ? record.runId === selected.runId : !record.runId;
  };
}

function openStream(req, res, url, session) {
  const sinceRaw = url.searchParams.get('since');
  const selector = parseRunSelector(url.searchParams.get('run'));
  if (selector === undefined) {
    sendJson(res, 400, { error: 'invalid_run' });
    return;
  }
  let since = null;
  if (sinceRaw !== null) {
    since = Number.parseInt(sinceRaw, 10);
    if (!Number.isInteger(since) || since < 0) {
      sendJson(res, 400, { error: 'invalid_since' });
      return;
    }
  }
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'x-observer-instance': observerInstance,
    'cache-control': 'no-cache, no-transform',
    connection: 'keep-alive',
  });
  res.write('retry: 3000\n\n');
  const matcher = selector === null ? null : createRunMatcher(selector, url.searchParams.get('graphId'));
  // Replay is explicit: `since` names the last sequence the client already
  // has, and a run selector replays that run. A bare `/events` is live-only.
  // `run=next` has nothing historical to replay by definition.
  if (selector?.kind !== 'next' && (since !== null || selector !== null)) {
    for (const record of ring) {
      if (since !== null && record.seq <= since) continue;
      if (matcher !== null && !matcher(record)) continue;
      res.write(`data: ${JSON.stringify(record)}\n\n`);
    }
  }
  // Subscription boundary: every record this stream replays has been written and
  // live delivery starts next. EventSource ignores comments; tests use it as an
  // explicit barrier instead of a quiet-period wait.
  res.write(': replay-complete\n\n');
  let validating = false;
  const pending = [];
  const client = { res, matcher, enqueue(frame) {
    if (res.writableEnded || res.destroyed) return;
    pending.push(frame);
    if (pending.length > ringLimit) { res.end(); return; }
    if (validating) return;
    validating = true;
    queueMicrotask(async () => {
      try {
        if (!(await validateSession(req)).session) { pending.length = 0; res.end(); return; }
        if (!res.writableEnded && !res.destroyed) for (const next of pending.splice(0)) res.write(next);
      } catch { res.end(); }
      finally { validating = false; }
    });
  } };
  clients.add(client);
  guardSessionStream(req, res, session);
  res.on('close', () => { pending.length = 0; clients.delete(client); });
}

const handleRequest = async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://localhost:${port}`);
    if (await serveDownloads(req, res, url)) return;
    if (await serveLocalIdentityApi(req, res, url)) return;
    if (await serveSessionApi(req, res, url)) return;
    if (await enrollment.handle(req, res, url)) return;
    // Default-deny for circuit views and data; only explicitly mapped static
    // assets and the editorial home/login pages are public. A new API inherits
    // the gate even when its individual handler forgets to check a session.
    const mapped = CIRCUIT_FILES.get(url.pathname);
    const publicPage = ['/', '/index.html', '/circuit/home', '/circuit/login', '/get-started'].includes(url.pathname);
    const asset = mapped && !mapped[1].startsWith('text/html');
    const circuit = url.pathname === '/circuit' || url.pathname.startsWith('/circuit/') || url.pathname.startsWith('/api/circuit/');
    const operator = url.pathname === '/operator' || url.pathname.startsWith('/operator/');
    let session;
    if ((circuit && !publicPage && !asset) || operator || url.pathname === '/events' && req.method !== 'POST') {
      const page = operator || (circuit && !asset && !url.pathname.startsWith('/api/') &&
        !['/circuit/deck', '/circuit/decks', '/circuit/deck-slide'].includes(url.pathname));
      session = await requireCircuitSession(req, res, { page });
      if (!session) return;
    }
    if (url.pathname === '/operator/enrollment' && !enrollment.authorized(session)) {
      res.writeHead(303, { location: '/operator', 'cache-control': 'no-store' }).end(); return;
    }
    if (req.method === 'GET' && url.pathname === '/api/circuit/v1/home') {
      sendJson(res, 200, homeConfig());
      return;
    }
    if (await serveRunApi(req, res, url)) return;
    if (await serveEstateApi(req, res, url)) return;
    if (await serveRegionApi(req, res, url)) return;
    if (await serveCircuitApi(req, res, url)) return;
    if (req.method === 'GET' && url.pathname === '/circuit/decks') {
      sendJson(res, 200, { decks: await listDecks() });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/circuit/deck') {
      sendJson(res, 200, await loadDeck(url.searchParams.get('id'), url.searchParams.get('refresh') === '1'));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/circuit/deck-slide') {
      const body = await readSlide(url.searchParams.get('id'), Number(url.searchParams.get('slide')));
      res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" });
      res.end(body);
      return;
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      sendJson(res, 200, { status: 'ok' });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/events') {
      openStream(req, res, url, session);
      return;
    }
    if (req.method === 'POST' && (url.pathname === '/events' || url.pathname === '/events/batch')) {
      // Private producer ingress is loopback-only; the gateway never routes
      // these POSTs. Browser-originated writes cannot inject testimony.
      if (req.headers.origin || req.headers['sec-fetch-site']) { sendJson(res, 403, { error: 'PRODUCER_REQUIRED' }); return; }
      await receive(req, res);
      return;
    }
    // The former Live Circuit page is the Explorer; old links keep their selection.
    if (req.method === 'GET' && (url.pathname === '/circuit' || url.pathname === '/circuit/')) {
      res.writeHead(302, { location: `/circuit/explorer${url.search}`, 'cache-control': 'no-store' });
      res.end();
      return;
    }
    if (['GET', 'HEAD'].includes(req.method) && CIRCUIT_FILES.has(url.pathname)) {
      const [file, type] = CIRCUIT_FILES.get(url.pathname);
      let body = await readFile(new URL(file, CIRCUIT_DIR));
      if (type.startsWith('text/html') && !publicPage) body = body.toString('utf8').replace('</head>', '<script type="module" src="/circuit/session-guard.js"></script></head>');
      const website = ['home.html', 'login.html', 'get-started.html', 'operator.html', 'enrollment.html'].includes(file);
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
        ...(website ? { 'referrer-policy': 'same-origin', 'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" } : {}) });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    // Declared pages resolve through the generic shell after every exact route.
    if (req.method === 'GET' && /^\/circuit\/[a-z][a-z0-9-]*$/.test(url.pathname) &&
        !reservedCircuitSlugs.has(url.pathname.slice('/circuit/'.length))) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end((await readFile(new URL('page.html', CIRCUIT_DIR), 'utf8')).replace('</head>', '<script type="module" src="/circuit/session-guard.js"></script></head>'));
      return;
    }
    sendJson(res, 404, { error: 'not_found' });
  } catch {
    try {
      sendJson(res, 500, { error: 'internal_error' });
    } catch {
      /* the response is already gone */
    }
  }
};

// localhost resolves to ::1 before 127.0.0.1 on Windows, and .NET carriers do
// not fall back before their timeout, so both loopback families are served.
const server4 = http.createServer(handleRequest);
const server6 = http.createServer(handleRequest);
let ready = false;
const reportReady = () => {
  if (ready) return;
  ready = true;
  console.log(`OBSERVER_READY http://localhost:${port}`);
};
const fatal = (error) => {
  console.error(`OBSERVER_ERROR ${error.message}`);
  process.exit(1);
};
server4.on('error', fatal);
server6.on('error', (error) => {
  if (error.code === 'EADDRINUSE') fatal(error);
  else console.error(`OBSERVER_WARN ipv6 loopback unavailable: ${error.code ?? error.message}`);
});
server6.listen(port, '::1', reportReady);
server4.listen(port, '127.0.0.1', reportReady);

const keepAlive = setInterval(() => {
  for (const client of clients) {
    try {
      client.res.write(': keep-alive\n\n');
    } catch {
      clients.delete(client);
    }
  }
}, 15000);
keepAlive.unref();

const shutdown = () => {
  console.log('OBSERVER_STOP');
  clearInterval(keepAlive);
  for (const client of clients) client.res.end();
  for (const listener of [server4, server6]) {
    try {
      listener.close();
    } catch {
      /* listener already closed */
    }
  }
  const deadline = setTimeout(() => process.exit(0), 2500);
  void readerTelemetry.shutdown().finally(() => { clearTimeout(deadline); process.exit(0); });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
