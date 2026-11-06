import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { declaredWorkspaceResponse } from './workspace.mjs';
import { saveContentOriginal } from '../../desktop/src/content-download.mjs';

const raw = Buffer.from('<!doctype html><html lang="en"><title>Résumé</title><p>Estate — café</p></html>');
const hash = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
const descriptor = () => ({ contractId: 'content-revision.v1', sourceReference: { kind: 'owned-artifact', artifactId: 'page-a' },
  contentRevision: 'r1', contentDigest: hash(raw), byteLength: raw.length, mediaType: 'text/html', encoding: 'utf-8', filename: 'estate.html',
  title: 'Estate café', publicationState: 'private', dependencyManifest: { manifestDigest: hash(Buffer.from('[]')), entries: [] } });
const call = (path, forward, method = 'GET') => declaredWorkspaceResponse(new URL(path, 'https://workspace.invalid'), method, forward);

test('approved reads preserve undeclared and denied outcomes; no reader jobs', async () => {
  const routes = [];
  for (const [status, code] of [[404, 'OPERATION_NOT_DECLARED'], [403, 'CONTENT_DENIED'], [401, 'CALLER_REQUIRED']]) {
    const response = await call('/workspace/content/artifacts', async route => { routes.push(route); return Response.json({ error: { code } }, { status }); });
    assert.equal(response.status, status); assert.deepEqual(await response.json(), { error: code });
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  }
  assert(routes.every(route => route === '/sfx/v1/content/artifacts?mediaType=text%2Fhtml'));
});

test('library requires a versioned bounded reading with explicit coverage', async () => {
  const body = { contractId: 'content-library.v1', items: [descriptor()], coverage: 'partial', nextCursor: 'next-page' };
  let response = await call('/workspace/content/artifacts?limit=10&cursor=one', async () => Response.json(body));
  assert.deepEqual(await response.json(), body);
  const summary = { ...descriptor(), contractId: 'content-summary.v1' }; delete summary.dependencyManifest;
  response = await call('/workspace/content/artifacts', async () => Response.json({ ...body, items: [summary] }));
  assert.equal(response.status, 200);
  response = await call('/workspace/content/artifacts/page-a', async () => Response.json(summary));
  assert.equal(response.status, 502, 'A library summary cannot substitute for a resolved revision');
  for (const invalid of [{ items: [] }, { ...body, coverage: undefined }, { ...body, items: Array(101).fill(descriptor()) }, { ...body, nextCursor: undefined }]) {
    response = await call('/workspace/content/artifacts', async () => Response.json(invalid));
    assert.equal(response.status, 502); assert.equal((await response.json()).error, 'CONTENT_CONTRACT_NOT_BOUND');
  }
});

test('invalid references, queries, arbitrary delivery and undeclared writes never leave the adapter', async () => {
  let requests = 0;
  const forbidden = async () => { requests++; throw new Error('Should not call upstream'); };
  for (const route of ['/workspace/content/artifacts?limit=1000', '/workspace/content/artifacts?limit=1&limit=2',
    '/workspace/content/artifacts?owner=someone-else', '/workspace/content/artifacts?mediaType=text/plain',
    '/workspace/content/artifacts/a%2Fb', '/workspace/content/resolve?contentDigest=bad', '/workspace/content/artifacts/%ZZ']) {
    assert.equal((await call(route, forbidden)).status, 400, route);
  }
  assert.equal((await call('/workspace/content/artifacts/a/revisions/r1/body', forbidden)).status, 501);
  assert.equal((await call('/workspace/content/artifacts', forbidden, 'POST')).status, 501);
  assert.equal(requests, 0);
});

test('reference and revision mismatches fail before any document is delivered', async () => {
  const mismatch = await call('/workspace/content/artifacts/other?revision=r1', async () => Response.json(descriptor()));
  assert.equal((await mismatch.json()).error, 'CONTENT_REFERENCE_MISMATCH');
  const stale = await call('/workspace/content/artifacts/page-a?revision=r2', async () => Response.json(descriptor()));
  assert.equal((await stale.json()).error, 'CONTENT_REFERENCE_MISMATCH');
  const retained = { ...descriptor(), sourceReference: { kind: 'retained-digest', contentDigest: hash(raw) } };
  const ok = await call('/workspace/content/resolve?' + new URLSearchParams({ contentDigest: hash(raw) }), async () => Response.json(retained));
  assert.equal(ok.status, 200);
  const wrong = await call('/workspace/content/resolve?' + new URLSearchParams({ contentDigest: 'sha256:' + '0'.repeat(64) }), async () => Response.json(retained));
  assert.equal((await wrong.json()).error, 'CONTENT_REFERENCE_MISMATCH');
});

test('download verifies original UTF-8 bytes and delivers JSON rather than executable HTML', async () => {
  const routes = [];
  const response = await call('/workspace/content/artifacts/page-a/revisions/r1/download', async route => {
    routes.push(route);
    return route.endsWith('/body') ? new Response(raw, { headers: { 'content-type': 'text/html; charset=utf-8' } }) : Response.json(descriptor());
  });
  assert.equal(response.status, 200); assert.match(response.headers.get('content-type'), /application\/json/);
  const value = await response.json(); assert.deepEqual(Buffer.from(value.base64, 'base64'), raw); assert.equal(value.contentDigest, hash(raw));
  assert.deepEqual(routes, ['/sfx/v1/content/artifacts/page-a?revision=r1', '/sfx/v1/content/artifacts/page-a/revisions/r1/body']);
});

test('download refuses body digest mismatch, a stale descriptor, body authorization and oversized streams', async () => {
  for (const [bodyResponse, expected] of [
    [() => new Response(Buffer.alloc(raw.length), { headers: { 'content-type': 'text/html' } }), 'CONTENT_INTEGRITY_FAILURE'],
    [() => new Response(raw, { headers: { 'content-type': 'application/json' } }), 'CONTENT_RESPONSE_INVALID'],
    [() => new Response(null, { status: 401 }), 'SIGN_IN_REQUIRED'],
    [() => new Response(Buffer.alloc(raw.length + 1), { headers: { 'content-type': 'text/html' } }), 'CONTENT_LIMIT_EXCEEDED']
  ]) {
    const response = await call('/workspace/content/artifacts/page-a/revisions/r1/download', async route => route.endsWith('/body') ? bodyResponse() : Response.json(descriptor()));
    assert.equal((await response.json()).error, expected);
  }
  let bodyReads = 0;
  await call('/workspace/content/artifacts/page-a/revisions/r2/download', async route => { if (route.endsWith('/body')) bodyReads++; return Response.json(descriptor()); });
  assert.equal(bodyReads, 0);
});

test('retained digest downloads reauthorize the descriptor and verify the JSON byte carrier', async () => {
  const item = { ...descriptor(), sourceReference: { kind: 'retained-digest', contentDigest: hash(raw) } };
  const carrier = { contractId: 'content-bytes.v1', contentDigest: hash(raw), byteLength: raw.length,
    mediaType: 'text/html', encoding: 'utf-8', base64: raw.toString('base64') };
  const route = '/workspace/content/retained/' + encodeURIComponent(hash(raw)) + '/revisions/r1/download';
  const calls = [];
  const response = await call(route, async path => { calls.push(path); return Response.json(path.endsWith('/body') ? carrier : item); });
  assert.equal(response.status, 200); assert.deepEqual(Buffer.from((await response.json()).base64, 'base64'), raw);
  assert.equal(calls[0], '/sfx/v1/content/resolve?' + new URLSearchParams({ contentDigest: hash(raw) }));
  assert.equal(calls[1], '/sfx/v1/content/retained/' + encodeURIComponent(hash(raw)) + '/revisions/r1/body');
  for (const change of [{ contentDigest: 'sha256:' + '0'.repeat(64) }, { byteLength: raw.length + 1 },
    { base64: Buffer.alloc(raw.length).toString('base64') }, { base64: ' '.repeat(carrier.base64.length) }]) {
    const bad = await call(route, async path => Response.json(path.endsWith('/body') ? { ...carrier, ...change } : item));
    assert.equal(bad.status, 502);
  }
  let bodyReads = 0;
  const changed = await call(route, async path => { if (path.endsWith('/body')) bodyReads++; return Response.json({ ...item, contentRevision: 'r2' }); });
  assert.equal((await changed.json()).error, 'CONTENT_REFERENCE_MISMATCH'); assert.equal(bodyReads, 0);
  const denied = await call(route, async () => Response.json({ error: { code: 'CONTENT_DENIED' } }, { status: 403 }));
  assert.equal(denied.status, 403);
});

test('native retained download uses the digest reference without inventing an artifact ID', async () => {
  const selection = { sourceReference: { kind: 'retained-digest', contentDigest: hash(raw) }, contentRevision: 'r1', contentDigest: hash(raw) };
  let saved;
  const result = await saveContentOriginal(selection, {
    connection: () => ({ epoch: 1, endpoint: 'https://workspace.invalid', token: 'fixture-only' }),
    request: async url => {
      assert.equal(url, 'https://workspace.invalid/workspace/content/retained/' + encodeURIComponent(hash(raw)) + '/revisions/r1/download');
      return Response.json({ contractId: 'content-download.v1', contentRevision: 'r1', contentDigest: hash(raw), byteLength: raw.length, filename: 'retained.html', base64: raw.toString('base64') });
    },
    choose: async () => ({ canceled: false, filePath: 'chosen.html' }), write: async (_path, bytes) => { saved = bytes; }
  });
  assert.equal(result.saved, true); assert.deepEqual(saved, raw);
});

test('native save reads through the current session, verifies bytes and respects cancel/session changes', async () => {
  const selection = { artifactId: 'page-a', contentRevision: 'r1', contentDigest: hash(raw) };
  let epoch = 1, saved = null, canceled = false, switchSession = false;
  const options = {
    connection: () => ({ epoch, endpoint: 'https://workspace.invalid', token: 'fixture-only' }),
    request: async (url, init) => { assert(url.endsWith('/workspace/content/artifacts/page-a/revisions/r1/download')); assert.equal(init.method, 'GET'); assert.equal(init.desktopEpoch, epoch);
      return Response.json({ contractId: 'content-download.v1', ...selection, byteLength: raw.length, filename: 'estate.html', base64: raw.toString('base64') }); },
    choose: async () => { if (switchSession) epoch++; return { canceled, filePath: 'chosen.html' }; },
    write: async (file, bytes) => { assert.equal(file, 'chosen.html'); saved = bytes; }
  };
  assert.equal((await saveContentOriginal(selection, options)).saved, true); assert.deepEqual(saved, raw);
  saved = null; canceled = true; assert.equal((await saveContentOriginal(selection, options)).canceled, true); assert.equal(saved, null);
  canceled = false; switchSession = true; await assert.rejects(saveContentOriginal(selection, options), /SESSION_SCOPE_INVALID/); assert.equal(saved, null);
  await assert.rejects(saveContentOriginal({ ...selection, artifactId: '../bad' }, options), /CONTENT_SELECTION_INVALID/);
});

test('JSON carrier with \\uXXXX-escaped base64 exceeding the old +2048 wire allowance decodes to exact bytes', async () => {
  // Real UTF-8 HTML whose base64 contains '+' characters, which a .NET-style
  // serializer may emit as six-byte \u002b escapes. Build a deterministic
  // carrier, then replace only the base64 field value with its escaped form.
  const html = Buffer.from('<html><p>' + 'Résumé — café '.repeat(120) + '</p></html>');
  const digest = hash(html);
  const item = { ...descriptor(), contentDigest: digest, byteLength: html.length, sourceReference: { kind: 'retained-digest', contentDigest: digest } };
  const base64 = html.toString('base64');
  const carrier = { contractId: 'content-bytes.v1', contentDigest: digest, byteLength: html.length,
    mediaType: 'text/html', encoding: 'utf-8', base64 };
  const normal = JSON.stringify(carrier);
  // Escape every base64 code unit as \uXXXX so the wire form is six bytes per
  // character, well beyond the previous +2048 allowance.
  const escapedBase64 = Array.from(base64, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  const escapedCarrier = normal.replace(JSON.stringify(base64), () => '"' + escapedBase64 + '"');
  assert.ok(Buffer.byteLength(escapedCarrier) > base64.length + 2048);
  assert.deepEqual(JSON.parse(escapedCarrier).base64, base64);
  const route = '/workspace/content/retained/' + encodeURIComponent(digest) + '/revisions/r1/download';
  const response = await call(route, async path => path.endsWith('/body')
    ? new Response(escapedCarrier, { headers: { 'content-type': 'application/json' } })
    : Response.json(item));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.base64, base64);
  assert.deepEqual(Buffer.from(body.base64, 'base64'), html);
  assert.equal(hash(Buffer.from(body.base64, 'base64')), digest);
});
