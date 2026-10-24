// Transport only. The configured owner service authorizes each estate/resource.
// No catalog/history aggregation can stand in for that authorization decision.
import { validateSession, sessionCookie } from './identity-session.mjs';
import { validateSnapshot } from './estate-model.mjs';
import { validateReaderSnapshot } from './estate-readers-model.mjs';
import { createEstateService } from './estate-reader-service.mjs';
import { createHash } from 'node:crypto';
import { readerTelemetry } from './reader-telemetry.mjs';
const prefix = '/api/circuit/v1/estate-execution';
const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
// Bounded, session-specific topology reuse. Every request and every Run API
// access still validates the session; no bearer or capture reaches another user.
const readers = new Map();
async function serveDeclaredReaders(req, res, url, session) {
  if (!process.env.SDA_API_ENDPOINT || !process.env.SDA_API_TOKEN) {
    send(res, 503, { error: 'ESTATE_READERS_NOT_CONFIGURED' }); return;
  }
  // Use the actual listener, never Host/X-Forwarded-Host supplied by a caller.
  // The existing Run API owns admission, principal attribution and run custody.
  const endpoint = `http://127.0.0.1:${req.socket.localPort}`, token = sessionCookie(req);
  const key = createHash('sha256').update(JSON.stringify([endpoint, token])).digest('hex');
  for (const [id, entry] of readers) if (Date.now() - entry.createdAt > 30000) readers.delete(id);
  let entry = readers.get(key);
  if (!entry) {
    entry = { createdAt: Date.now(), service: createEstateService({ getConnection: () => ({ endpoint, token, epoch: 0 }), telemetry: readerTelemetry }) };
    readers.set(key, entry);
    while (readers.size > 64) readers.delete(readers.keys().next().value);
  }
  const controller = new AbortController(), cancel = () => controller.abort();
  res.once('close', cancel);
  const span = readerTelemetry.start('estate.' + url.pathname.split('/').at(-1));
  let failure;
  try {
    const body = await entry.service.handle(url, controller.signal, span);
    if (url.pathname.endsWith('/snapshot')) validateReaderSnapshot(body, { principalId: session.principalId, ...Object.fromEntries(url.searchParams) });
    if (!res.destroyed) send(res, 200, body);
  } catch (error) {
    failure = error;
    readers.delete(key);
    if (!res.destroyed) send(res, [400, 401, 403, 404, 409, 410, 503].includes(error.status) ? error.status : 502,
      { error: /^ESTATE_[A-Z_]+$/.test(error.message) ? error.message : 'ESTATE_READ_UNQUALIFIED' });
  } finally { res.off('close', cancel); span?.end(failure); }
}
export async function serveEstateApi(req, res, url, options = {}) {
  if (url.pathname !== prefix && !url.pathname.startsWith(prefix + '/')) return false;
  if (req.method !== 'GET') { send(res, 405, { error: 'ESTATE_READ_ONLY' }); return true; }
  const checked = await validateSession(req);
  if (!checked.session) { send(res, checked.refusal.status, { error: checked.refusal.disposition }); return true; }
  const route = url.pathname.slice(prefix.length);
  if (!['/scopes', '/snapshot'].includes(route)) { send(res, 404, { error: 'ESTATE_ROUTE_NOT_FOUND' }); return true; }
  const endpoint = options.endpoint ?? process.env.SFX_ESTATE_PROJECTION_ENDPOINT;
  if (!endpoint) { await serveDeclaredReaders(req, res, url, checked.session); return true; }
  const query = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (!['estate', 'start', 'end', 'after'].includes(key) || value.length > 1024 || query.has(key)) {
      send(res, 400, { error: 'ESTATE_QUERY_INVALID' }); return true;
    }
    query.set(key, value);
  }
  if (route === '/snapshot' && (!query.get('estate') || !Number.isFinite(Date.parse(query.get('start'))) ||
      !(Date.parse(query.get('end')) > Date.parse(query.get('start'))) || Date.parse(query.get('end')) - Date.parse(query.get('start')) > 86400000)) {
    send(res, 400, { error: 'ESTATE_INTERVAL_INVALID' }); return true;
  }
  try {
    const target = new URL(endpoint);
    if (target.username || target.password || target.search || target.hash ||
        !(target.protocol === 'https:' || target.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(target.hostname))) throw new Error('configuration');
    target.pathname = target.pathname.replace(/\/$/, '') + route; target.search = query.toString();
    const upstream = await fetch(target, { redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { authorization: `Bearer ${sessionCookie(req)}`, accept: 'application/json' } });
    if (!upstream.ok) { await upstream.body?.cancel(); send(res, [401, 403, 404, 409, 410].includes(upstream.status) ? upstream.status : 503,
      { error: ({ 401: 'ESTATE_SESSION_EXPIRED', 403: 'ESTATE_RESTRICTED', 404: 'ESTATE_UNAVAILABLE', 409: 'ESTATE_CURSOR_GAP', 410: 'ESTATE_RETENTION_GAP' })[upstream.status] ?? 'ESTATE_SERVICE_UNAVAILABLE' }); return true; }
    let raw = '', bytes = 0; const decoder = new TextDecoder();
    for await (const chunk of upstream.body) { bytes += chunk.length; if (bytes > 4 * 1024 * 1024) throw new Error('bounds'); raw += decoder.decode(chunk, { stream: true }); }
    const body = JSON.parse(raw + decoder.decode());
    if (route === '/snapshot') validateSnapshot(body, { principalId: checked.session.principalId, estate: query.get('estate'), start: query.get('start'), end: query.get('end') });
    else if (body.contractId !== 'estate-scopes.v1' || body.principalId !== checked.session.principalId || !Array.isArray(body.estates) || body.estates.length > 100 ||
      body.estates.some(e => typeof e.id !== 'string' || typeof e.label !== 'string' || e.read !== true)) throw new Error('scopes');
    send(res, 200, body);
  } catch { send(res, 502, { error: 'ESTATE_READ_UNQUALIFIED', detail: 'The estate read could not be validated. No replacement activity is shown.' }); }
  return true;
}
