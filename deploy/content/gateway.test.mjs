import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { contentGateway, documentPolicy } from './gateway.mjs';
import { contentResourceRequest } from '../../desktop/src/content-windows.mjs';

const token = Buffer.alloc(32, 7).toString('base64');
const html = Buffer.from('<!doctype html><title>Résumé</title><p>Private café</p>');
const digest = 'sha256:' + createHash('sha256').update(html).digest('hex');
const manifest = 'sha256:' + '2'.repeat(64);
const descriptor = { contractId: 'content-revision.v1', sourceReference: { kind: 'retained-digest', contentDigest: digest },
  contentRevision: digest, contentDigest: digest, byteLength: html.length, filename: 'article.html', mediaType: 'text/html', encoding: 'utf-8',
  dependencyManifest: { manifestDigest: manifest, entries: [] }, dependencyStatus: 'COMPLETE',
  renderingProfileId: 'article', renderingProfileVersion: '1', availability: { preview: { available: true } } };
const selection = { sourceReference: descriptor.sourceReference, contentRevision: digest, contentDigest: digest, manifestDigest: manifest };

test('private view isolates original HTML, consumes bootstrap once, and reauthorizes each read', async t => {
  let active = true, corrupt = false, reads = 0, clock = Date.now();
  const server = contentGateway({ origin: 'https://content.example', browserOrigin: 'https://workspace.example', now: () => clock,
    request: async (url, init) => {
      assert.equal(new URL(url).origin, 'https://sfx-api-test.azurewebsites.net');
      assert.equal(init.headers.authorization, 'Bearer ' + token); assert.equal(init.redirect, 'error');
      reads++;
      if (!active) return Response.json({ error: { code: 'CALLER_REQUIRED' } }, { status: 401 });
      return Response.json(url.endsWith('/body') ? { contractId: 'content-bytes.v1', contentDigest: digest, byteLength: html.length,
        mediaType: 'text/html', encoding: 'utf-8', base64: (corrupt ? Buffer.alloc(html.length) : html).toString('base64') } : descriptor);
    } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const create = () => fetch(origin + '/views', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(selection) });
  assert.equal((await fetch(origin + '/views', { method: 'POST' })).status, 401); assert.equal(reads, 0);
  const made = await create(); assert.equal(made.status, 201); const view = await made.json();
  assert.equal(view.contractId, 'content-private-view.v1'); assert.equal(JSON.stringify(view).includes(token), false);
  const open = () => fetch(origin + '/open', { method: 'POST', redirect: 'manual', headers: { origin: 'https://workspace.example', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ticket: view.ticket }) });
  const opened = await open(); assert.equal(opened.status, 303);
  const location = opened.headers.get('location'), setCookie = opened.headers.get('set-cookie'), cookie = setCookie.split(';')[0];
  assert.match(setCookie, /HttpOnly; Secure; SameSite=None; Partitioned/);
  assert.equal((await open()).status, 410);
  const sandboxTicket = await (await create()).json();
  assert.equal((await fetch(origin + '/open', { method: 'POST', redirect: 'manual', headers: { origin: 'null', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ticket: sandboxTicket.ticket }) })).status, 303);
  assert.equal((await fetch(origin + location)).status, 404);
  const result = await fetch(origin + location, { headers: { cookie } }); assert.equal(result.status, 200);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), html);
  assert.match(result.headers.get('content-security-policy'), /script-src 'none'/);
  assert.match(result.headers.get('content-security-policy'), /sandbox$/);
  assert.equal(result.headers.get('cache-control'), 'no-store'); assert.equal(result.headers.get('referrer-policy'), 'no-referrer');
  assert.equal((await fetch(origin + location.replace('article.html', 'unlisted.html'), { headers: { cookie } })).status, 404);
  corrupt = true; assert.equal((await fetch(origin + location, { headers: { cookie } })).status, 502);
  corrupt = false; active = false; assert.equal((await fetch(origin + location, { headers: { cookie } })).status, 401);
  active = true; assert.equal((await fetch(origin + location, { headers: { cookie } })).status, 404);
  const expiring = await (await create()).json(); clock += 61000;
  assert.equal((await fetch(origin + '/open', { method: 'POST', headers: { origin: 'https://workspace.example', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ticket: expiring.ticket }) })).status, 410);
});

test('interactive policy enables only approved script hashes without origin or network privilege', () => {
  const policy = documentPolicy({ ...descriptor, renderingProfileId: 'interactive-document', scriptDigests: [digest] }, 'https://workspace.example');
  assert.match(policy, /script-src 'sha256-/); assert.match(policy, /sandbox allow-scripts$/);
  assert.match(policy, /connect-src 'none'/); assert.doesNotMatch(policy, /allow-same-origin|unsafe-eval|script-src 'unsafe-inline'/);
  assert.throws(() => documentPolicy({ ...descriptor, renderingProfileVersion: 'unknown' }, 'https://workspace.example'));
});

test('public delivery revalidates an active binding anonymously and verifies every byte', async t => {
  let active = true, corrupt = false, calls = 0;
  const server = contentGateway({ origin: 'https://content.example', browserOrigin: 'https://workspace.example', request: async (url, init) => {
    calls++; assert.equal(init.headers, undefined); assert.equal(init.redirect, 'error');
    assert.match(url, /\/published-content\/[a-f0-9-]+\?path=articles%2Ffirst%2Farticle.html$/);
    if (!active) return Response.json({ error: 'CONTENT_NOT_FOUND_OR_DENIED' }, { status: 404 });
    return Response.json({ contractId: 'published-content.v1', status: 'READ', descriptor,
      content: { contractId: 'content-bytes.v1', contentDigest: digest, byteLength: html.length, mediaType: 'text/html', encoding: 'utf-8', base64: (corrupt ? Buffer.alloc(html.length) : html).toString('base64') } });
  } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const url = 'http://127.0.0.1:' + server.address().port + '/sites/11111111-1111-4111-8111-111111111111/articles/first/article.html';
  const result = await fetch(url, { headers: { cookie: 'ignored-application-cookie=secret', authorization: 'Bearer ignored' } });
  assert.equal(result.status, 200); assert.deepEqual(Buffer.from(await result.arrayBuffer()), html);
  assert.equal(result.headers.get('cache-control'), 'no-store'); assert.equal(result.headers.get('x-robots-tag'), 'index, follow');
  assert.match(result.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  corrupt = true; assert.equal((await fetch(url)).status, 502);
  corrupt = false; active = false; assert.equal((await fetch(url)).status, 404); assert.equal(calls, 3);
});

test('private dependency delivery checks cookie, declared path, pinned bytes and current authorization', async t => {
  const css = Buffer.from('p{color:#123456}'), cssDigest = 'sha256:' + createHash('sha256').update(css).digest('hex');
  const entry = { path: 'styles/article.css', contentDigest: cssDigest, byteLength: css.length, mediaType: 'text/css' };
  const detail = { ...descriptor, renderingProfileVersion: '2', dependencyManifest: { manifestDigest: manifest, entries: [entry] } };
  let revoked = false, changed = false;
  const server = contentGateway({ origin: 'https://content.example', browserOrigin: 'https://workspace.example', request: async (url, init) => {
    assert.equal(init.headers.authorization, 'Bearer ' + token);
    if (revoked) return Response.json({ error: 'CALLER_REQUIRED' }, { status: 401 });
    if (!url.includes('/assets?')) return Response.json(detail);
    assert.equal(new URL(url).searchParams.get('path'), entry.path);
    return Response.json({ contractId: 'content-bytes.v1', ...entry, contentDigest: changed ? digest : cssDigest, encoding: 'utf-8', base64: css.toString('base64') });
  } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const made = await fetch(origin + '/views', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(selection) });
  assert.equal(made.status, 201); const view = await made.json(); assert.equal(view.sameOrigin, true); assert.equal(view.interactive, false);
  const opened = await fetch(origin + '/open', { method: 'POST', redirect: 'manual', headers: { origin: 'https://workspace.example', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ticket: view.ticket }) });
  const cookie = opened.headers.get('set-cookie').split(';')[0], base = origin + opened.headers.get('location').replace('article.html', '');
  assert.equal((await fetch(base + entry.path)).status, 404);
  const delivered = await fetch(base + entry.path, { headers: { cookie } }); assert.equal(delivered.status, 200); assert.deepEqual(Buffer.from(await delivered.arrayBuffer()), css);
  assert.equal((await fetch(base + 'private.html', { headers: { cookie } })).status, 404);
  changed = true; assert.equal((await fetch(base + entry.path, { headers: { cookie } })).status, 409);
  changed = false; revoked = true; assert.equal((await fetch(base + entry.path, { headers: { cookie } })).status, 401);
  revoked = false; assert.equal((await fetch(base + entry.path, { headers: { cookie } })).status, 404);
  const policy = documentPolicy(detail, 'https://workspace.example'); assert.match(policy, /script-src 'none'/); assert.match(policy, /sandbox allow-same-origin$/); assert.doesNotMatch(policy, /allow-scripts/);
});

test('native asset access remains within the displayed private view or publication', () => {
  const origin = 'https://content.example', frame = { url: origin + '/private/' + 'a'.repeat(32) + '/article.html' };
  const request = { resourceType: 'font', frame, url: origin + '/private/' + 'a'.repeat(32) + '/fonts/body.woff2' };
  assert.equal(contentResourceRequest(request, origin), true);
  assert.equal(contentResourceRequest({ ...request, resourceType: 'xhr' }, origin), false);
  assert.equal(contentResourceRequest({ ...request, url: origin + '/private/' + 'b'.repeat(32) + '/fonts/body.woff2' }, origin), false);
  assert.equal(contentResourceRequest({ ...request, url: 'https://example.invalid/font.woff2' }, origin), false);
});
