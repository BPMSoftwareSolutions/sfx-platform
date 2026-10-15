// Local checked-out UI with the real hosted runtime. No captures or fixtures.
// Uses the installed user's session server-side; the browser receives no token.
import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { configuration } from '../sfx-api/sfx-api.mjs';

const [endpoint, portArgument = '8788'] = process.argv.slice(2);
if (!endpoint) throw new Error('Expected hosted HTTPS origin [local port=8788]');
const config = configuration({ endpoint, auth: 'user' }), port = Number(portArgument);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Valid local port required');
const local = `http://127.0.0.1:${port}`, upstreamOrigin = new URL(config.endpoint).origin;
const circuit = fileURLToPath(new URL('../../live-circuit/circuit/', import.meta.url));
const send = (res, status, error) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify({ error }));
};
const server = http.createServer(async (req, res) => {
  const abort = new AbortController(); res.on('close', () => abort.abort());
  try {
    // A loopback session must not become an authenticated cross-origin proxy.
    if (![ `127.0.0.1:${port}`, `localhost:${port}` ].includes(req.headers.host) || req.headers['sec-fetch-site'] === 'cross-site')
      return send(res, 403, 'Open the local Explorer directly.');
    const url = new URL(req.url, local);
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(302, { location: '/circuit/explorer?view=linear' }).end(); return;
    }
    if (req.method === 'GET' && url.pathname.startsWith('/circuit/')) {
      const file = url.pathname === '/circuit/explorer' ? 'explorer.html' : url.pathname === '/circuit/estate' ? 'estate.html' : decodeURIComponent(url.pathname.slice(9));
      const absolute = path.resolve(circuit, file), relative = path.relative(circuit, absolute);
      if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return send(res, 404, 'File not found');
      const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' }[path.extname(file)];
      if (!mime) return send(res, 404, 'File not found');
      let body; try { body = await readFile(absolute); } catch { return send(res, 404, 'File not found'); }
      res.writeHead(200, { 'content-type': mime, 'cache-control': 'no-store' }).end(body); return;
    }
    const read = req.method === 'GET' && (url.pathname.startsWith('/api/circuit/v1/') || ['/health', '/healthz', '/events'].includes(url.pathname));
    const observe = req.method === 'POST' && url.pathname === '/api/circuit/v1/runs';
    if (!read && !observe) return send(res, 405, 'This local host supports circuit reads and Run. Manage sign-in with sfx-api login.');
    let body;
    if (observe) {
      if (req.headers.origin !== `http://${req.headers.host}` || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? ''))
        return send(res, 403, 'Run requires a same-origin JSON request.');
      const chunks = []; let bytes = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length;
        if (bytes > 1024 * 1024) return send(res, 413, 'Request too large');
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks);
    }
    const response = await fetch(config.endpoint + url.pathname + url.search, {
      method: req.method, body, redirect: 'error', signal: abort.signal,
      headers: { cookie: `__Host-sfx-session=${config.token}`, authorization: `Bearer ${config.token}`,
        ...(observe ? { origin: upstreamOrigin, 'content-type': 'application/json',
          ...(req.headers['idempotency-key'] ? { 'idempotency-key': req.headers['idempotency-key'] } : {}) } : {}) }
    });
    res.writeHead(response.status, { 'content-type': response.headers.get('content-type') ?? 'application/json',
      'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    if (response.body) await pipeline(Readable.fromWeb(response.body), res); else res.end();
  } catch {
    if (!res.destroyed && !res.headersSent) send(res, 502, 'Hosted service unavailable. Check the run before retrying.');
    else res.destroy();
  }
});
server.listen(port, '127.0.0.1', () => console.log(`LOCAL_EXPLORER_READY ${local}/circuit/explorer?view=linear (runtime: ${upstreamOrigin})`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.closeAllConnections(); server.close(); });
