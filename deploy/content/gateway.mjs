import http from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { contentRevision, readContentOriginal } from '../../clients/api/content.mjs';

export const apiOrigin = 'https://sfx-api-test.azurewebsites.net';
const bearer = /^[A-Za-z0-9+/]{43}=$/;
const digest = /^sha256:[a-f0-9]{64}$/;
const id = () => randomBytes(24).toString('base64url');
const error = (code, status = 502) => { throw Object.assign(new Error(code), { code, status }); };
const equal = (a, b) => typeof a === 'string' && /^[A-Za-z0-9_-]{32}$/.test(a) && typeof b === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const json = (res, status, body) => res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));

async function readBody(stream, maximum) {
  let length = 0; const chunks = [];
  for await (const chunk of stream.iterator({ destroyOnReturn: false })) {
    length += chunk.length; if (length > maximum) error('CONTENT_REQUEST_TOO_LARGE', 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function readJson(response, maximum = 2 * 1024 * 1024) {
  if (!response.ok) { await response.body?.cancel(); error(response.status === 401 ? 'SIGN_IN_REQUIRED' : response.status === 404 ? 'CONTENT_NOT_FOUND_OR_DENIED' : 'CONTENT_READ_UNAVAILABLE', response.status); }
  const chunks = []; let length = 0;
  for await (const chunk of response.body) { length += chunk.length; if (length > maximum) error('CONTENT_LIMIT_EXCEEDED', 413); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { error('CONTENT_RESPONSE_INVALID'); }
}
function sourcePaths(selection) {
  const ref = selection?.sourceReference, revision = selection?.contentRevision;
  if (!digest.test(revision ?? '') || selection.contentDigest !== revision || !digest.test(selection.manifestDigest ?? '')) error('INVALID_CONTENT_SELECTION', 400);
  const encoded = encodeURIComponent(revision);
  if (ref?.kind === 'owned-artifact' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(ref.artifactId ?? '')) {
    const base = '/sfx/v1/content/artifacts/' + ref.artifactId;
    return { detail: base + '?revision=' + encoded, body: base + '/revisions/' + encoded + '/body', assets: base + '/revisions/' + encoded + '/assets' };
  }
  if (ref?.kind === 'retained-digest' && ref.contentDigest === revision)
    return { detail: '/sfx/v1/content/resolve?contentDigest=' + encoded, body: `/sfx/v1/content/retained/${encoded}/revisions/${encoded}/body`, assets: `/sfx/v1/content/retained/${encoded}/revisions/${encoded}/assets` };
  error('INVALID_CONTENT_SELECTION', 400);
}
function verifiedBytes(carrier) {
  if (carrier?.contractId !== 'content-bytes.v1' || !digest.test(carrier.contentDigest ?? '') || !Number.isSafeInteger(carrier.byteLength) ||
      carrier.byteLength < 1 || carrier.byteLength > 8 * 1024 * 1024 || typeof carrier.base64 !== 'string' ||
      carrier.base64.length !== Math.ceil(carrier.byteLength / 3) * 4) error('CONTENT_RESPONSE_INVALID');
  const bytes = Buffer.from(carrier.base64, 'base64');
  if (bytes.length !== carrier.byteLength || bytes.toString('base64') !== carrier.base64 ||
      'sha256:' + createHash('sha256').update(bytes).digest('hex') !== carrier.contentDigest) error('CONTENT_INTEGRITY_FAILURE');
  return bytes;
}
export function documentPolicy(descriptor, ancestors) {
  const interactive = descriptor.renderingProfileId === 'interactive-document' && descriptor.renderingProfileVersion === '1';
  const staticAssets = descriptor.renderingProfileId === 'article' && descriptor.renderingProfileVersion === '2';
  if (!interactive && !staticAssets && !(descriptor.renderingProfileId === 'article' && descriptor.renderingProfileVersion === '1')) error('CONTENT_PROFILE_UNSUPPORTED', 422);
  const scripts = descriptor.scriptDigests ?? [];
  if (interactive && (!Array.isArray(scripts) || !scripts.length || scripts.length > 32 || scripts.some(x => !digest.test(x)))) error('CONTENT_PROFILE_INVALID');
  const scriptPolicy = interactive ? scripts.map(x => "'sha256-" + Buffer.from(x.slice(7), 'hex').toString('base64') + "'").join(' ') : "'none'";
  // Static asset documents retain only this unprivileged content origin so font
  // requests can use the scoped HttpOnly view cookie. Script execution stays off.
  return `default-src 'none'; script-src ${scriptPolicy}; style-src 'unsafe-inline' 'self'; img-src 'self' data:${interactive ? ' blob:' : ''}; font-src 'self' data:; media-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; frame-ancestors ${ancestors}; sandbox${interactive ? ' allow-scripts' : staticAssets ? ' allow-same-origin' : ''}`;
}

// This process has no operator credential and serves no privileged application.
// Each short-lived view keeps only its user's credential server-side and can
// fetch only the reviewed immutable source. Original HTML never gets that token.
export function contentGateway({ origin, browserOrigin, request = fetch, now = Date.now, maximumViews = 64 }) {
  for (const value of [origin, browserOrigin]) if (!value?.startsWith('https://') || new URL(value).origin !== value) throw new Error('HTTPS_CONTENT_ORIGIN_REQUIRED');
  if (origin === browserOrigin || origin === apiOrigin) throw new Error('SEPARATE_CONTENT_ORIGIN_REQUIRED');
  const views = new Map(), tickets = new Map();
  const ancestors = browserOrigin + ' http://127.0.0.1:*';
  // Navigation into an opaque sandbox can serialize the form origin as null.
  // The single-use ticket authorizes bootstrap; frame-ancestors still constrains
  // embedding. This route never accepts an application session cookie.
  const trustedOrigin = value => value === 'null' || value === browserOrigin || /^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(value ?? '');
  function sweep() {
    for (const [key, view] of views) if (view.expiresAt <= now()) { views.delete(key); view.token = ''; }
    for (const [key, ticket] of tickets) if (ticket.expiresAt <= now() || !views.has(ticket.viewId)) tickets.delete(key);
  }
  const cleanup = setInterval(sweep, 15000); cleanup.unref();
  const server = http.createServer(async (req, res) => {
    res.setHeader('cache-control', 'no-store'); res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('x-robots-tag', 'noindex, nofollow');
    res.setHeader('content-security-policy', `default-src 'none'; frame-ancestors ${ancestors}; sandbox`);
    const abort = new AbortController(); res.once('close', () => abort.abort());
    try {
      sweep(); const url = new URL(req.url, origin);
      if (url.origin !== origin || url.search) error('INVALID_CONTENT_SELECTION', 400);
      if (url.pathname === '/healthz' && req.method === 'GET') return json(res, 200, { status: 'ready', service: 'isolated-content', revision: process.env.SFX_CONTENT_REVISION ?? null });
      const published = /^\/sites\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/(.+)$/.exec(url.pathname);
      if (published && ['GET', 'HEAD'].includes(req.method)) {
        let path; try { path = decodeURIComponent(published[2]); } catch { error('CONTENT_NOT_FOUND_OR_DENIED', 404); }
        if (path.length > 2048 || /[\\%\x00-\x1f\x7f?#]/.test(path) || path.split('/').some(x => !x || x === '.' || x === '..')) error('CONTENT_NOT_FOUND_OR_DENIED', 404);
        // Anonymous resolution never borrows a user or operator credential.
        const receipt = await readJson(await request(apiOrigin + '/sfx/v1/published-content/' + published[1] + '?' + new URLSearchParams({ path }),
          { redirect: 'error', signal: abort.signal }), 12 * 1024 * 1024);
        if (receipt.contractId !== 'published-content.v1' || receipt.status !== 'READ') error('CONTENT_NOT_FOUND_OR_DENIED', 404);
        const descriptor = receipt.descriptor, carrier = receipt.content, bytes = verifiedBytes(carrier);
        const types = ['text/html', 'text/css', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'font/woff', 'font/woff2', 'audio/mpeg', 'video/mp4'];
        if (!types.includes(carrier.mediaType)) error('CONTENT_TYPE_UNSUPPORTED', 422);
        if (carrier.mediaType === 'text/html') {
          if (descriptor.contentDigest !== carrier.contentDigest || descriptor.byteLength !== carrier.byteLength) error('CONTENT_INTEGRITY_FAILURE');
          res.setHeader('content-security-policy', documentPolicy(descriptor, "'none'"));
          res.setHeader('x-robots-tag', 'index, follow');
        } else {
          if (!descriptor.dependencyManifest?.entries?.some(x => x.contentDigest === carrier.contentDigest && x.byteLength === carrier.byteLength && x.mediaType === carrier.mediaType)) error('CONTENT_DEPENDENCY_NOT_DECLARED', 404);
          res.setHeader('access-control-allow-origin', '*');
        }
        res.setHeader('content-type', carrier.mediaType + (carrier.encoding === 'utf-8' ? '; charset=utf-8' : ''));
        res.setHeader('content-length', bytes.length);
        res.setHeader('content-digest', 'sha-256=:' + Buffer.from(carrier.contentDigest.slice(7), 'hex').toString('base64') + ':');
        return res.writeHead(200).end(req.method === 'HEAD' ? undefined : bytes);
      }
      if (url.pathname === '/views' && req.method === 'POST') {
        const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
        if (!bearer.test(token ?? '')) error('SIGN_IN_REQUIRED', 401);
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) error('CONTENT_JSON_REQUIRED', 415);
        if (views.size >= maximumViews) error('CONTENT_VIEW_CAPACITY_EXCEEDED', 503);
        let selection; try { selection = JSON.parse(await readBody(req, 4096)); } catch (e) { if (e.code) throw e; error('INVALID_CONTENT_SELECTION', 400); }
        const paths = sourcePaths(selection);
        const forward = route => request(apiOrigin + route, { headers: { authorization: 'Bearer ' + token }, redirect: 'error', signal: abort.signal });
        const descriptor = contentRevision(await readJson(await forward(paths.detail)));
        if (descriptor.contentDigest !== selection.contentDigest || descriptor.contentRevision !== selection.contentRevision ||
            descriptor.dependencyManifest.manifestDigest !== selection.manifestDigest ||
            descriptor.sourceReference.kind !== selection.sourceReference.kind ||
            (descriptor.sourceReference.kind === 'owned-artifact' && descriptor.sourceReference.artifactId !== selection.sourceReference.artifactId)) error('CONTENT_REVISION_CHANGED', 409);
        if (descriptor.dependencyStatus !== 'COMPLETE' || descriptor.availability?.preview?.available !== true) error('CONTENT_PREVIEW_UNAVAILABLE', 422);
        if (descriptor.dependencyManifest.entries.length > 256) error('CONTENT_ASSET_LIMIT_EXCEEDED', 413);
        const policy = documentPolicy(descriptor, ancestors);
        if (!descriptor.filename || /[\\/\x00-\x1f\x7f]/.test(descriptor.filename)) error('CONTENT_FILENAME_UNSUPPORTED', 422);
        const viewId = id(), ticket = id(), secret = id(), expiresAt = now() + 10 * 60 * 1000;
        if (views.size >= maximumViews) error('CONTENT_VIEW_CAPACITY_EXCEEDED', 503);
        views.set(viewId, { token, secret, expiresAt, descriptor, paths, policy });
        tickets.set(ticket, { viewId, expiresAt: now() + 60000 });
        return json(res, 201, { contractId: 'content-private-view.v1', action: origin + '/open', ticket,
          expiresAt: new Date(expiresAt).toISOString(), contentDigest: descriptor.contentDigest,
          manifestDigest: descriptor.dependencyManifest.manifestDigest, interactive: descriptor.renderingProfileId === 'interactive-document',
          sameOrigin: descriptor.renderingProfileId === 'article' && descriptor.renderingProfileVersion === '2' });
      }
      if (url.pathname === '/open' && req.method === 'POST') {
        if (!trustedOrigin(req.headers.origin)) error('CONTENT_VIEW_ORIGIN_DENIED', 403);
        if (!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) error('CONTENT_FORM_REQUIRED', 415);
        const form = new URLSearchParams(await readBody(req, 1024)), ticketId = form.get('ticket');
        const ticket = tickets.get(ticketId); tickets.delete(ticketId);
        const view = ticket && views.get(ticket.viewId);
        if (!view || ticket.expiresAt <= now()) error('CONTENT_VIEW_EXPIRED', 410);
        const path = '/private/' + ticket.viewId + '/';
        res.setHeader('set-cookie', `__Secure-sfx-content-${ticket.viewId}=${view.secret}; Path=${path}; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${Math.floor((view.expiresAt - now()) / 1000)}`);
        return res.writeHead(303, { location: path + encodeURIComponent(view.descriptor.filename) }).end();
      }
      const match = /^\/private\/([A-Za-z0-9_-]{32})\/(.+)$/.exec(url.pathname);
      if (match && ['GET', 'HEAD'].includes(req.method)) {
        const view = views.get(match[1]);
        const name = '__Secure-sfx-content-' + match[1] + '=';
        const cookies = (req.headers.cookie ?? '').split(';').map(x => x.trim()).filter(x => x.startsWith(name));
        if (!view || cookies.length !== 1 || !equal(cookies[0].slice(name.length), view.secret)) error('CONTENT_VIEW_NOT_FOUND_OR_DENIED', 404);
        let path; try { path = decodeURIComponent(match[2]); } catch { error('CONTENT_DEPENDENCY_NOT_DECLARED', 404); }
        if (/[\\%\x00-\x1f\x7f?#]/.test(path) || path.split('/').some(x => !x || x === '.' || x === '..')) error('CONTENT_DEPENDENCY_NOT_DECLARED', 404);
        const forward = route => request(apiOrigin + route, { headers: { authorization: 'Bearer ' + view.token }, redirect: 'error', signal: abort.signal });
        if (path !== view.descriptor.filename) {
          const entry = view.descriptor.dependencyManifest.entries.find(x => x.path === path);
          if (!entry) error('CONTENT_DEPENDENCY_NOT_DECLARED', 404);
          let carrier;
          try { carrier = await readJson(await forward(view.paths.assets + '?' + new URLSearchParams({ path })), 12 * 1024 * 1024); }
          catch (e) { if ([401, 403, 404].includes(e.status)) { views.delete(match[1]); view.token = ''; } throw e; }
          if (carrier.contentDigest !== entry.contentDigest || carrier.byteLength !== entry.byteLength || carrier.mediaType !== entry.mediaType) error('CONTENT_REVISION_CHANGED', 409);
          const bytes = verifiedBytes(carrier);
          if (!['text/css', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'font/woff', 'font/woff2', 'audio/mpeg', 'video/mp4'].includes(carrier.mediaType)) error('CONTENT_TYPE_UNSUPPORTED', 422);
          // Also constrain an SVG opened directly as a document. Asset responses
          // never inherit script privilege from their parent page.
          res.setHeader('content-security-policy', `default-src 'none'; style-src 'unsafe-inline'; sandbox; frame-ancestors ${ancestors}`);
          res.setHeader('content-type', carrier.mediaType + (carrier.encoding === 'utf-8' ? '; charset=utf-8' : ''));
          res.setHeader('content-length', bytes.length);
          res.setHeader('content-digest', 'sha-256=:' + Buffer.from(carrier.contentDigest.slice(7), 'hex').toString('base64') + ':');
          return res.writeHead(200).end(req.method === 'HEAD' ? undefined : bytes);
        }
        let original;
        try { original = await readContentOriginal(view.descriptor, view.paths.body, forward); }
        catch (e) { if ([401, 403, 404].includes(e.status)) { views.delete(match[1]); view.token = ''; } throw e; }
        const bytes = Buffer.from(original.base64, 'base64');
        res.setHeader('content-security-policy', view.policy);
        res.setHeader('content-type', 'text/html; charset=utf-8'); res.setHeader('content-length', bytes.length);
        res.setHeader('content-digest', 'sha-256=:' + Buffer.from(view.descriptor.contentDigest.slice(7), 'hex').toString('base64') + ':');
        res.writeHead(200); return res.end(req.method === 'HEAD' ? undefined : bytes);
      }
      error('CONTENT_NOT_FOUND_OR_DENIED', 404);
    } catch (e) {
      if (res.headersSent || res.destroyed) return res.destroy();
      const status = Number.isInteger(e.status) && e.status >= 400 && e.status <= 599 ? e.status : 502;
      const code = /^[A-Z][A-Z0-9_]{0,79}$/.test(e.code ?? '') ? e.code : 'CONTENT_DELIVERY_UNAVAILABLE';
      if ((req.headers.accept ?? '').includes('text/html')) {
        const title = status === 410 ? 'Private view expired' : status >= 500 ? 'Page temporarily unavailable' : 'Page not available';
        const explanation = status === 410 ? 'Return to your Content workspace and open the page again.' : status >= 500 ? 'We could not load this page. Please try again in a moment.' : 'This address may be unavailable, or the page may no longer be published.';
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.setHeader('content-security-policy', `default-src 'none'; style-src 'unsafe-inline'; frame-ancestors ${ancestors}; sandbox`);
        return res.writeHead(status).end(req.method === 'HEAD' ? undefined : `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · SideFX</title><style>html{color-scheme:light;font:18px/1.6 system-ui;background:#f8fafc;color:#123044}body{max-width:42rem;margin:15vh auto;padding:24px}small{color:#456b7c;letter-spacing:.1em}h1{line-height:1.2;font-size:clamp(2rem,7vw,3rem)}p{color:#456071}code{font-size:12px;overflow-wrap:anywhere}</style><main><small>SIDEFX · CONTENT</small><h1>${title}</h1><p>${explanation}</p><details><summary>Details</summary><code>${code}</code></details></main></html>`);
      }
      json(res, status, { error: code });
    }
  });
  server.once('close', () => { clearInterval(cleanup); for (const view of views.values()) view.token = ''; views.clear(); tickets.clear(); });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  contentGateway({ origin: process.env.SFX_CONTENT_ORIGIN, browserOrigin: process.env.SFX_BROWSER_ORIGIN }).listen(Number(process.env.PORT ?? 8080), '0.0.0.0');
}
