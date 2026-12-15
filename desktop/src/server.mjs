// Thin authenticated transport. The estate and SDA remain the execution authority.
import http from 'node:http';
import path from 'node:path';
import { readFile, realpath } from 'node:fs/promises';
import { randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { createProjectService } from './project-service.mjs';
const types = { '.wasm': 'application/wasm', '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain' };
// The desktop's own places (Projects, Providers, Build, Services) draw their bodies under the place page's head.
const places = '<script type="module" src="/desktop/places.mjs"></script><link rel="stylesheet" href="/desktop/places.css">';
export const policy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
export function routeAllowed(method, pathname) {
  return method === 'GET' && (pathname.startsWith('/workspace/') || ['/healthz', '/events'].includes(pathname))
    || method === 'POST' && ['/workspace/runs', '/workspace/sej-conversions', '/workspace/fixture-drafts'].includes(pathname);
}
// ready: the session verified before a read passes through it (a session available but not yet verified is verified
// first), so the first page a launch opens is not refused for reading before the shell asked for the session.
export async function startDesktopHost({ platform, ui, getConnection, ready = async () => {}, request = fetch, diagnostic = value => console.error(JSON.stringify(value)) }) {
  const projects = createProjectService({getConnection,request});
  // Every page and file at the address the web serves it: the web's own asset map (web-assets.mjs).
  const { CIRCUIT_FILES } = await import(pathToFileURL(path.join(platform, 'live-circuit/circuit/web-assets.mjs')).href);
  const secret = randomBytes(32).toString('hex');
  let origin;
  const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const server = http.createServer(async (req, res) => {
    res.setHeader('content-security-policy', policy);
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    const abort = new AbortController(); res.on('close', () => abort.abort());
    const began = Date.now(), requestId = randomUUID(); let route, phase = 'authorization';
    // Only route/timing/error codes leave the native transport: never headers,
    // query strings, request bodies, credentials or upstream error messages.
    const report = fields => { try { diagnostic({ event: 'desktop.transport', requestId, method: req.method, route, phase, elapsedMs: Date.now() - began, ...fields }); } catch { /* Diagnostics cannot alter delivery. */ } };
    try {
      const cookie = /(?:^|;\s*)sidefx-desktop=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1] || '';
      if (req.headers.host !== new URL(origin).host || req.headers['sec-fetch-site'] === 'cross-site' || cookie.length !== secret.length
        || !timingSafeEqual(Buffer.from(cookie), Buffer.from(secret))) return send(res, 403, { error: 'DESKTOP_SESSION_REQUIRED' });
      const url = new URL(req.url, origin);
      route = url.pathname;
      // type: a file the web serves (web-assets.mjs) is typed as the web types it; the desktop's own files by their extension.
      let root, file, type, generated;
      if (url.pathname === '/' && req.method === 'GET') { res.writeHead(302, { location: '/circuit/explorer', 'cache-control': 'no-store' }); return res.end(); }
      if (url.pathname.startsWith('/circuit/')) {
        root = path.join(platform, 'live-circuit/circuit');
        [file, type, generated] = CIRCUIT_FILES.get(url.pathname) ?? [];
        if (!file) return send(res, 404, { error: 'NOT_FOUND' });
        if (file === 'explorer.html') res.setHeader('content-security-policy', policy.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'"));
      } else if (url.pathname === '/desktop/catalog.json') {
        root = path.join(platform, 'docs'); file = 'desktop-ide-api-catalog.json';
      } else if (url.pathname.startsWith('/desktop/')) {
        root = ui; file = decodeURIComponent(url.pathname.slice(9));
      }
      if (root && req.method === 'GET') {
        const absolute = path.resolve(root, file), relative = path.relative(root, absolute);
        if (!relative || relative.startsWith('..') || path.isAbsolute(relative) || !(type ??= types[path.extname(file)])) return send(res, 404, { error: 'NOT_FOUND' });
        let body;
        try {
          const actual = await realpath(absolute), inside = path.relative(await realpath(root), actual);
          if (inside.startsWith('..') || path.isAbsolute(inside)) throw new Error();
          body = generated ?? await readFile(actual);
        } catch { return send(res, 404, { error: 'NOT_FOUND' }); }
        if (root !== ui && file === 'place.html') body = Buffer.from(body.toString().replace('</head>', places + '</head>'));
        res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); return;
      }
      if (!url.pathname.startsWith('/api/desktop/projects') && !routeAllowed(req.method,url.pathname)) return send(res,501,{error:'SERVICE_NOT_IMPLEMENTED'});
      let body;
      if (req.method === 'POST') {
        if (req.headers.origin !== origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return send(res, 403, { error: 'SAME_ORIGIN_JSON_REQUIRED' });
        const chunks = []; let size = 0;
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
          size += chunk.length; if (size > 16 * 1024 * 1024) return send(res, 413, { error: 'REQUEST_TOO_LARGE' }); chunks.push(chunk);
        }
        body = Buffer.concat(chunks);
      }
      if (url.pathname.startsWith('/api/desktop/projects')) {
        await ready();
        try { getConnection(); } catch { return send(res, 401, {error:'DESKTOP_SIGN_IN_REQUIRED'}); }
        let parsed;
        try { parsed=body ? JSON.parse(body.toString()) : {}; } catch { return send(res,400,{error:'PROJECT_JSON_INVALID'}); }
        const result=await projects.handle(req.method,url,parsed);return send(res,result.status,result.body);
      }
      if (!routeAllowed(req.method, url.pathname)) return send(res, 501, { error: 'SERVICE_NOT_IMPLEMENTED', detail: 'No operation is enabled for this route.' });
      let connection;
      await ready();
      try { connection = getConnection(); } catch { return send(res, 401, { error: 'DESKTOP_SIGN_IN_REQUIRED' }); }
      // No retries for admission; preserve run identity and upstream failure/stream.
      phase = 'upstream-request';
      const admission = req.method === 'POST' && route === '/workspace/runs';
      if (admission) report({ outcome: 'forwarding', keyDigest: createHash('sha256').update(String(req.headers['idempotency-key'] ?? '')).digest('hex') });
      const response = await request(connection.endpoint + url.pathname + url.search, {
        method: req.method, body, redirect: 'error', signal: abort.signal, desktopEpoch: connection.epoch,
        headers: { authorization: `Bearer ${connection.token}`, cookie: `__Host-sfx-session=${connection.token}`,
          ...(req.headers['last-event-id'] ? { 'last-event-id': req.headers['last-event-id'] } : {}),
          ...(body ? { origin: new URL(connection.endpoint).origin, 'content-type': 'application/json',
            ...(req.headers['idempotency-key'] ? { 'idempotency-key': req.headers['idempotency-key'] } : {}) } : {}) }
      });
      if (admission) report({ outcome: 'response', status: response.status });
      phase = 'response-body';
      res.writeHead(response.status, { 'content-type': response.headers.get('content-type') || 'application/json', 'cache-control': 'no-store', 'x-accel-buffering': 'no',
        ...(response.headers.get('x-observer-instance') ? { 'x-observer-instance': response.headers.get('x-observer-instance') } : {}) });
      if (response.body) await pipeline(Readable.fromWeb(response.body), res); else res.end();
    } catch (error) {
      const code = value => typeof value === 'string' && /^(?:E[A-Z0-9_]+|UND_ERR_[A-Z_]+|SESSION_[A-Z_]+)$/.test(value) ? value : undefined;
      report({ outcome: 'failed', errorName: ['Error', 'TypeError', 'AbortError', 'TimeoutError'].includes(error.name) ? error.name : 'Error',
        errorCode: code(error.code) ?? code(error.message), causeCode: code(error.cause?.code), aborted: abort.signal.aborted, headersSent: res.headersSent });
      if (res.headersSent || res.destroyed) return res.destroy();
      if (['SESSION_SCOPE_INVALID', 'SESSION_VERIFICATION_REQUIRED', 'SESSION_EXPIRED', 'SESSION_REJECTED'].includes(error.message))
        return send(res, 401, { error: 'DESKTOP_SIGN_IN_REQUIRED' });
      if (/^(PROJECT|TASK|ESTATE)_/.test(error.message)) return send(res,error.status || 422,{error:error.message,detail:error.detail});
      send(res, 502, { error: 'HOSTED_SERVICE_UNAVAILABLE', requestId, causeCode: code(error.cause?.code) ?? code(error.code),
        detail: req.method === 'GET' ? 'The workspace read did not finish.' : 'Check the owning run before retrying admission.' });
    }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, cookie: { url: origin, name: 'sidefx-desktop', value: secret, httpOnly: true, sameSite: 'strict', path: '/' },
    close: () => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); } };
}
