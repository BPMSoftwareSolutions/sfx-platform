// Authenticated loopback host for exercising the shared UI against real services.
// The user credential stays in this process. It is never a browser cookie.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { configuration } from '../../clients/api/sfx-api.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { contentOrigin, createPrivateContentView } from '../../clients/api/content-view.mjs';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';

export async function contentLiveHost() {
  const connection = configuration({ auth: 'user' }), secret = randomBytes(24).toString('hex');
  const calls = [], outcomes = []; let origin, interruptNextWrite = false;
  async function api(route, method = 'GET', body) {
    calls.push({ route: route.split('?')[0], method });
    return fetch(connection.endpoint + route, { method, redirect: 'error', signal: AbortSignal.timeout(195000),
      headers: { authorization: 'Bearer ' + connection.token, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body }) });
  }
  const server = createServer(async (req, res) => {
    res.setHeader('cache-control', 'no-store'); res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('content-security-policy', `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; frame-src ${contentOrigin}; form-action ${contentOrigin}; object-src 'none'; base-uri 'none'`);
    try {
      if (req.headers.cookie !== 'live-content-check=' + secret) return res.writeHead(403).end();
      const url = new URL(req.url, origin); let response, body;
      if (req.method === 'POST') {
        if (req.headers.origin !== origin || !req.headers['content-type']?.startsWith('application/json')) return res.writeHead(403).end();
        const chunks = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > 8192) return res.writeHead(413).end(); chunks.push(chunk); }
        body = Buffer.concat(chunks).toString();
      }
      if (url.pathname === '/workspace/session') {
        const read = await api('/sfx/v1/session'), identity = await read.json();
        response = Response.json({ authenticated: read.ok, principalId: identity.principalId, expiresAt: identity.sessionExpiresAt ?? identity.expiresAt }, { status: read.status });
      } else if (url.pathname === '/workspace/content/views' && req.method === 'POST') {
        response = await createPrivateContentView(JSON.parse(body), { token: connection.token });
      } else if (url.pathname.startsWith('/workspace/')) {
        if (interruptNextWrite === 'before' && req.method === 'POST' && url.pathname.startsWith('/workspace/content/publications')) {
          interruptNextWrite = false; return res.writeHead(502, { 'content-type': 'application/json' }).end('{"error":"QUALIFICATION_REQUEST_INTERRUPTED"}');
        }
        response = await declaredWorkspaceResponse(url, req.method, route => api(route, req.method, body));
        if (req.method === 'POST' && url.pathname.startsWith('/workspace/content/publications')) {
          outcomes.push({ status: response.status, body: await response.clone().json() });
          if (interruptNextWrite) { interruptNextWrite = false; response = Response.json({ error: 'QUALIFICATION_RESPONSE_INTERRUPTED' }, { status: 502 }); }
        }
      }
      if (response) return res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
      const asset = CIRCUIT_FILES.get(url.pathname); if (!asset) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': asset[1] }).end(await readFile(new URL('../../live-circuit/circuit/' + asset[0], import.meta.url)));
    } catch (error) { console.error(JSON.stringify({ stage: 'live-host', error: error.message })); if (!res.headersSent) res.writeHead(502).end(); else res.destroy(); }
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); origin = 'http://127.0.0.1:' + server.address().port;
  return { origin, calls, outcomes, api, interruptWrite: (when = 'after') => { interruptNextWrite = when; },
    cookie: { name: 'live-content-check', value: secret, url: origin, httpOnly: true },
    close: async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } };
}
