import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createGzip, constants, gzipSync } from 'node:zlib';
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CIRCUIT_FILES, reservedCircuitSlugs, previewScripts, previewDocument } from '../../live-circuit/circuit/web-assets.mjs';
import { loginLocation, openAddresses } from '../../live-circuit/circuit/access-policy.mjs';
import navigation from '../../live-circuit/circuit/shell/data/navigation.json' with { type: 'json' };
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';

import { createDownloadHandler } from '../../live-circuit/circuit/download-host.mjs';
import { desktopCatalogUrl } from '../../live-circuit/circuit/published-desktop-catalog.mjs';

export const apiOrigin = 'https://api-staging.sidefx.io';

const prefix = '/workspace';
const session = prefix + '/session';
const name = '__Host-sfx-session';
const bearer = /^[A-Za-z0-9+/]{43}=$/;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const cookie = (token, seconds) => name + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + seconds;
const websitePolicy = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const publicPages = new Set(['home.html', 'login.html', 'get-started.html']);
// The places a person may open signed out (Providers, Build, Workspace), as the desktop opens them.
const openPlaces = openAddresses(navigation);
const json = (res, status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));

function sessionToken(req) {
  const values = (req.headers.cookie ?? '').split(';').map(v => v.trim()).filter(v => v.startsWith(name + '='));
  const value = values[0]?.slice(name.length + 1);
  return values.length === 1 && bearer.test(value ?? '') ? value : null;
}

async function readBody(req, limit) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error('REQUEST_TOO_LARGE'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function publicIdentity(data) {
  const expiresAt = data?.sessionExpiresAt ?? data?.expiresAt;
  if (!uuid.test(data?.sessionId) || !uuid.test(data?.principalId) || !(Date.parse(expiresAt) > Date.now())) return null;
  return { sessionId: data.sessionId, principalId: data.principalId, expiresAt };
}

/** A file's text compressed once, by the digest of its bytes: a release serves the same few hundred files to everyone. */
const packed = new Map();
function packedOf(digest, bytes) {
  let held = packed.get(digest);
  if (!held) { held = gzipSync(bytes, { level: 9 }); if (packed.size >= 2000) packed.delete(packed.keys().next().value); packed.set(digest, held); }
  return held;
}

function acceptsGzip(header = '') {
  const weights = new Map(header.toLowerCase().split(',').map(item => {
    const [name, parameter] = item.trim().split(/\s*;\s*/);
    return [name, parameter ? Number(parameter.replace(/^q=/, '')) : 1];
  }));
  const gzip = weights.get('gzip') ?? weights.get('*') ?? 0;
  return gzip > 0 && gzip <= 1 && gzip >= (weights.get('identity') ?? 0);
}

async function sendResponse(req, res, response) {
  for (const header of ['content-type', 'x-accel-buffering', 'x-observer-instance', 'retry-after']) {
    const value = response.headers.get(header);
    if (value) res.setHeader(header, value);
  }
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const stream = type === 'text/event-stream';
  const compressible = response.body && (stream || type === 'application/json');
  if (compressible) res.setHeader('vary', 'Accept-Encoding');
  const compress = compressible && acceptsGzip(req.headers['accept-encoding']);
  if (compress) res.setHeader('content-encoding', 'gzip');
  res.writeHead(response.status);
  res.flushHeaders();
  // Flush each event chunk even when the upstream stays open for the entire run.
  if (compress) await pipeline(Readable.fromWeb(response.body), createGzip(stream ? { flush: constants.Z_SYNC_FLUSH } : {}), res);
  else if (response.body) await pipeline(Readable.fromWeb(response.body), res);
  else res.end();
}

export function gateway({ origin, assets, request = fetch }) {
  if (new URL(origin).origin !== origin || !origin.startsWith('https://')) throw new Error('HTTPS_BROWSER_ORIGIN_REQUIRED');
  const downloads = createDownloadHandler({ catalogUrl: desktopCatalogUrl });
  return http.createServer(async (req, res) => {
    const stop = new AbortController();
    res.once('close', () => stop.abort());
    if (process.env.SFX_FRONTEND_REVISION) res.setHeader('x-sfx-frontend-revision', process.env.SFX_FRONTEND_REVISION);
    res.setHeader('cache-control', 'no-store');
    res.setHeader('referrer-policy', 'same-origin');
    res.setHeader('x-content-type-options', 'nosniff');
    try {
      const url = new URL(req.url, origin);
      if (url.origin !== origin) return json(res, 400, { error: 'INVALID_TARGET' });
      const path = url.pathname;
      const method = req.method;
      const token = sessionToken(req);
      const call = (route, verb = 'GET', body, credential = token, extra = {}) => request(apiOrigin + route, {
        method: verb, redirect: 'error', signal: stop.signal, body,
        headers: { accept: 'application/json', ...(credential && { cookie: name + '=' + credential }),
          ...(body !== undefined && { 'content-type': 'application/json' }), ...extra },
      });
      const sessionRead = async () => {
        if (!token) return { status: 401 };
        const result = await call('/sfx/v1/session');
        if (!result.ok) { await result.body?.cancel(); return { status: result.status }; }
        const identity = publicIdentity(await result.json());
        return identity ? { status: 200, identity } : { status: 502 };
      };
      // The web app's own health, public: its release and the workspace API it reads through. The shell's status bar
      // says the release from it, and its Platform status opens it.
      if (path === '/healthz' && ['GET', 'HEAD'].includes(method))
        return json(res, 200, { status: 'ok', client: 'web', release: process.env.SFX_FRONTEND_REVISION ?? null, workspace: apiOrigin });
      if (path.startsWith(prefix + '/') && method === 'POST') {
        if (req.headers.origin !== origin || req.headers['sec-fetch-site'] === 'cross-site' ||
            !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? ''))
          return json(res, 403, { disposition: 'SAME_ORIGIN_JSON_REQUIRED' });
      }
      if (path === session && method === 'POST') {
        const raw = await readBody(req, 16384);
        let input;
        try { input = JSON.parse(raw); } catch {}
        if (typeof input?.identifier !== 'string' || !input.identifier || typeof input.password !== 'string' || !input.password)
          return json(res, 400, { disposition: 'LOGIN_INPUT_INVALID' });
        const result = await call('/sfx/v1/session', 'POST', JSON.stringify({ identifier: input.identifier, password: input.password }), null);
        if (!result.ok) {
          await result.body?.cancel();
          const code = { 400: 'LOGIN_INPUT_INVALID', 401: 'AUTHENTICATION_REJECTED', 429: 'THROTTLED' }[result.status];
          return json(res, code ? result.status : 503, { disposition: code ?? 'IDENTITY_UNAVAILABLE' });
        }
        const data = await result.json();
        const identity = publicIdentity(data);
        if (!identity || data.tokenType !== 'Bearer' || !bearer.test(data.token)) return json(res, 502, { disposition: 'IDENTITY_RESPONSE_INVALID' });
        if (token && token !== data.token) {
          const old = await call('/sfx/v1/session/logout', 'POST', '{}');
          await old.body?.cancel();
        }
        res.setHeader('set-cookie', cookie(data.token, Math.ceil((Date.parse(identity.expiresAt) - Date.now()) / 1000)));
        return json(res, 200, { disposition: 'AUTHENTICATED', authenticated: true, workspace: apiOrigin, ...identity });
      }
      if (path === session && method === 'GET') {
        const { status, identity } = await sessionRead();
        if (status === 401 && token) res.setHeader('set-cookie', cookie('', 0));
        return json(res, status === 401 ? 200 : status, { authenticated: !!identity, observeRequiresSession: true, sessionApi: 'declared', workspace: apiOrigin, ...identity });
      }
      if (path === session + '/logout' && method === 'POST') {
        res.setHeader('set-cookie', cookie('', 0));
        if (!token) return json(res, 200, { disposition: 'NOT_SIGNED_IN' });
        const result = await call('/sfx/v1/session/logout', 'POST', '{}').catch(() => null);
        const reply = await result?.json().catch(() => null);
        if (result?.status === 401) return json(res, 200, { disposition: 'SESSION_ALREADY_ENDED' });
        if (result?.ok && (reply?.status ?? reply?.disposition) === 'REVOKED')
          return json(res, 200, { disposition: 'REVOKED' });
        const code = reply?.error?.code;
        const failure = { disposition: 'REVOCATION_UNCONFIRMED', upstreamStatus: result?.status ?? null,
          cause: typeof code === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(code) ? code : result ? 'UNCONFIRMED_API_RESPONSE' : 'API_UNREACHABLE' };
        console.error(JSON.stringify({ operation: 'session/logout', ...failure }));
        return json(res, 503, failure);
      }
      if (path.startsWith(prefix + '/') || (method === 'GET' && path === '/events')) {
        if (!token) return json(res, 401, { error: 'SIGN_IN_REQUIRED' });
        const supplied = {};
        for (const key of ['idempotency-key', 'last-event-id', 'accept']) if (req.headers[key]) supplied[key] = req.headers[key];
        // Only run admissions, conversions and the caller's fixture drafts forward JSON bodies.
        const body = method === 'POST' && [prefix + '/runs', prefix + '/sej-conversions', prefix + '/fixture-drafts'].includes(path) ? await readBody(req, 16 * 1024 * 1024) : undefined;
        const forward = route => call(route, method, body, token, supplied);
        const response = await declaredWorkspaceResponse(url, method, forward);
        return await sendResponse(req, res, response);
      }
      if (!['GET', 'HEAD'].includes(method)) return json(res, 405, { error: 'METHOD_NOT_ALLOWED' });
      if (path === '/circuit' || path === '/circuit/') return res.writeHead(302, { location: '/circuit/explorer' + url.search }).end();
      if (await downloads(req, res, url)) return;
      const slug = /^\/circuit\/([a-z][a-z0-9-]*)$/.exec(path)?.[1];
      const asset = CIRCUIT_FILES.get(path) ?? (slug && !reservedCircuitSlugs.has(slug) ? CIRCUIT_FILES.get('/circuit/page.html') : null);
      if (!asset) return json(res, 404, { error: 'NOT_FOUND' });
      const [file, type] = asset;
      if (previewScripts.has(path)) res.setHeader('access-control-allow-origin', '*');
      if (type.startsWith('text/html') && !publicPages.has(file) && !openPlaces.has(path)) {
        const { status } = await sessionRead();
        if (status === 401) return res.writeHead(303, { location: loginLocation(req.url) }).end();
        if (status !== 200) return json(res, status, { disposition: 'IDENTITY_UNAVAILABLE' });
      }
      if (publicPages.has(file) || ['operator.html', 'enrollment.html'].includes(file)) res.setHeader('content-security-policy', websitePolicy);
      res.setHeader('content-type', type);
      if (/\.(?:m?js|css|json)$/.test(file)) {
        const bytes = asset[2] ?? await readFile(resolve(assets, file));
        const digest = createHash('sha256').update(bytes).digest('hex'), zip = bytes.length > 1024 && acceptsGzip(req.headers['accept-encoding']);
        // The compressed form is another representation of the same file, so it has a tag of its own.
        const tag = `"${digest}${zip ? '-gzip' : ''}"`;
        res.setHeader('cache-control', 'private, no-cache');
        res.setHeader('vary', 'Accept-Encoding');
        res.setHeader('etag', tag);
        const tags = (req.headers['if-none-match'] ?? '').split(',').map(t => t.trim().replace(/^W\//, ''));
        if (tags.includes(tag) || tags.includes('*')) return res.writeHead(304).end();
        if (zip) res.setHeader('content-encoding', 'gzip');
        return res.end(method === 'HEAD' ? undefined : zip ? packedOf(digest, Buffer.from(bytes)) : bytes);
      }
      if (method === 'HEAD') return res.end();
      if (file === 'kernel/project.html' && url.searchParams.has('build')) {
        const html = await readFile(resolve(assets, file), 'utf8');
        return res.end(previewDocument(html, origin, '', true));
      }
      await pipeline(createReadStream(resolve(assets, file)), res);
    } catch (error) {
      if (!res.headersSent && !res.destroyed) json(res, error.status ?? 502, { error: error.status === 413 ? 'REQUEST_TOO_LARGE' : 'UPSTREAM_UNAVAILABLE' });
      else res.destroy();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const origin = process.env.SFX_BROWSER_ORIGIN ?? (process.env.WEBSITE_HOSTNAME && 'https://' + process.env.WEBSITE_HOSTNAME);
  gateway({ origin, assets: resolve('public') }).listen(Number(process.env.PORT || 8080), '0.0.0.0');
}
