// Thin authenticated transport. The estate and SDA remain the execution authority.
import http from 'node:http';
import path from 'node:path';
import { readFile, realpath } from 'node:fs/promises';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createProjectService } from './project-service.mjs';
import { createEstateService } from './estate-service.mjs';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
export const policy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
export function routeAllowed(method, pathname) {
  return method === 'GET' && (pathname.startsWith('/api/circuit/v1/') || ['/healthz', '/events'].includes(pathname))
    || method === 'POST' && pathname === '/api/circuit/v1/runs';
}
export async function startDesktopHost({ platform, ui, getConnection, request = fetch }) {
  const projects = createProjectService({getConnection,request});
  const estate = createEstateService({getConnection,request});
  const secret = randomBytes(32).toString('hex');
  let origin;
  const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const server = http.createServer(async (req, res) => {
    res.setHeader('content-security-policy', policy);
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    const abort = new AbortController(); res.on('close', () => abort.abort());
    try {
      const cookie = /(?:^|;\s*)sidefx-desktop=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1] || '';
      if (req.headers.host !== new URL(origin).host || req.headers['sec-fetch-site'] === 'cross-site' || cookie.length !== secret.length
        || !timingSafeEqual(Buffer.from(cookie), Buffer.from(secret))) return send(res, 403, { error: 'DESKTOP_SESSION_REQUIRED' });
      const url = new URL(req.url, origin);
      let root, file;
      if (url.pathname.startsWith('/circuit/')) {
        root = path.join(platform, 'live-circuit/circuit');
        file = ({ '/circuit/explorer': 'explorer.html', '/circuit/estate': 'estate.html' })[url.pathname] ?? decodeURIComponent(url.pathname.slice(9));
      } else if (url.pathname === '/desktop/catalog.json') {
        root = path.join(platform, 'docs'); file = 'desktop-ide-api-catalog.json';
      } else if (url.pathname.startsWith('/desktop/') || url.pathname === '/') {
        root = ui; file = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(9));
      }
      if (root && req.method === 'GET') {
        const absolute = path.resolve(root, file), relative = path.relative(root, absolute);
        if (!relative || relative.startsWith('..') || path.isAbsolute(relative) || !types[path.extname(file)]) return send(res, 404, { error: 'NOT_FOUND' });
        let body;
        try {
          const actual = await realpath(absolute), inside = path.relative(await realpath(root), actual);
          if (inside.startsWith('..') || path.isAbsolute(inside)) throw new Error();
          body = await readFile(actual);
        } catch { return send(res, 404, { error: 'NOT_FOUND' }); }
        if (file === 'explorer.html') body = Buffer.from(body.toString().replace('</head>', '<link rel="stylesheet" href="/desktop/explorer.css"></head>'));
        if (file === 'estate.html') body = Buffer.from(body.toString().replace('</head>', '<link rel="stylesheet" href="/desktop/estate.css"></head>'));
        res.writeHead(200, { 'content-type': types[path.extname(file)], 'cache-control': 'no-store' }); res.end(body); return;
      }
      if (!url.pathname.startsWith('/api/desktop/projects') && !routeAllowed(req.method,url.pathname)) return send(res,501,{error:'SERVICE_NOT_IMPLEMENTED'});
      let body;
      if (req.method === 'POST') {
        if (req.headers.origin !== origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return send(res, 403, { error: 'SAME_ORIGIN_JSON_REQUIRED' });
        const chunks = []; let size = 0;
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
          size += chunk.length; if (size > 1024 * 1024) return send(res, 413, { error: 'REQUEST_TOO_LARGE' }); chunks.push(chunk);
        }
        body = Buffer.concat(chunks);
      }
      if (url.pathname.startsWith('/api/desktop/projects')) {
        try { getConnection(); } catch { return send(res, 401, {error:'DESKTOP_SIGN_IN_REQUIRED'}); }
        let parsed;
        try { parsed=body ? JSON.parse(body.toString()) : {}; } catch { return send(res,400,{error:'PROJECT_JSON_INVALID'}); }
        const result=await projects.handle(req.method,url,parsed);return send(res,result.status,result.body);
      }
      if (!routeAllowed(req.method, url.pathname)) return send(res, 501, { error: 'SERVICE_NOT_IMPLEMENTED', detail: 'No operation is enabled for this route.' });
      let connection;
      try { connection = getConnection(); } catch { return send(res, 401, { error: 'DESKTOP_SIGN_IN_REQUIRED' }); }
      if (req.method === 'GET' && url.pathname.startsWith('/api/circuit/v1/estate-execution/')) {
        return send(res, 200, await estate.handle(url, abort.signal));
      }
      // No retries for admission; preserve run identity and upstream failure/stream.
      const response = await request(connection.endpoint + url.pathname + url.search, {
        method: req.method, body, redirect: 'error', signal: abort.signal, desktopEpoch: connection.epoch,
        headers: { authorization: `Bearer ${connection.token}`, cookie: `__Host-sfx-session=${connection.token}`,
          ...(body ? { origin: new URL(connection.endpoint).origin, 'content-type': 'application/json',
            ...(req.headers['idempotency-key'] ? { 'idempotency-key': req.headers['idempotency-key'] } : {}) } : {}) }
      });
      res.writeHead(response.status, { 'content-type': response.headers.get('content-type') || 'application/json', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
      if (response.body) await pipeline(Readable.fromWeb(response.body), res); else res.end();
    } catch (error) {
      if (!res.headersSent && !res.destroyed && /^(PROJECT|TASK|ESTATE)_/.test(error.message)) send(res,error.status || 422,{error:error.message,detail:error.detail});
      else if (!res.headersSent && !res.destroyed) send(res, 502, { error: 'HOSTED_SERVICE_UNAVAILABLE', detail: 'Check the owning run before retrying admission.' });
      else res.destroy();
    }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, cookie: { url: origin, name: 'sidefx-desktop', value: secret, httpOnly: true, sameSite: 'strict', path: '/' },
    close: () => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); } };
}
