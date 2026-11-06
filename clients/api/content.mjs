// Approved content read paths. Wire bindings remain a candidate until sfx-api
// publishes them; an undeclared route is a failure, never an empty library.
import { createHash } from 'node:crypto';

const segment = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
const digest = /^sha256:[a-f0-9]{64}$/;
const maxMetadata = 2 * 1024 * 1024;
const maxDocument = 8 * 1024 * 1024;
const headers = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff' };
const reply = (body, status = 200) => Response.json(body, { status, headers });
const fail = (code, status = 502) => { throw Object.assign(new Error(code), { code, status }); };

async function bytes(response, limit) {
  if (Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel(); fail('CONTENT_LIMIT_EXCEEDED', 413);
  }
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader(), chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) { await reader.cancel(); fail('CONTENT_LIMIT_EXCEEDED', 413); }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}

async function jsonRead(route, forward) {
  const response = await forward(route);
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel(); fail('CONTENT_REDIRECT_REFUSED');
  }
  const raw = await bytes(response, maxMetadata);
  let body;
  try { body = JSON.parse(raw.toString('utf8')); } catch { /* named below */ }
  if (!response.ok) {
    const reported = body?.error?.code ?? body?.error ?? body?.code;
    const code = typeof reported === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(reported) ? reported : 'CONTENT_READ_UNAVAILABLE';
    fail(code, response.status);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail('CONTENT_RESPONSE_INVALID');
  return body;
}

function queries(url, permitted) {
  const result = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (!permitted.includes(key) || result.has(key) || !value || value.length > 2000 || /[\u0000-\u001f\u007f]/.test(value))
      fail('INVALID_CONTENT_SELECTION', 400);
    result.set(key, value);
  }
  return result;
}

export function contentRevision(value, { summary = false } = {}) {
  const isSummary = summary && value?.contractId === 'content-summary.v1';
  if ((!isSummary && value?.contractId !== 'content-revision.v1') || !segment.test(value.contentRevision ?? '') ||
      !digest.test(value.contentDigest ?? '') || !Number.isSafeInteger(value.byteLength) || value.byteLength < 1 ||
      value.mediaType !== 'text/html' || value.encoding !== 'utf-8' || typeof value.filename !== 'string' ||
      !value.filename || value.filename.length > 255 || /[\u0000-\u001f\u007f]/.test(value.filename) ||
      !isSummary && (!Array.isArray(value.dependencyManifest?.entries) || !digest.test(value.dependencyManifest?.manifestDigest ?? '')))
    fail('CONTENT_CONTRACT_NOT_BOUND');
  for (const field of ['title', 'collectionId', 'collectionName', 'language', 'updatedAt'])
    if (value[field] != null && (typeof value[field] !== 'string' || value[field].length > 1000)) fail('CONTENT_CONTRACT_NOT_BOUND');
  const ref = value.sourceReference;
  if (!ref || !['owned-artifact', 'retained-digest'].includes(ref.kind) ||
      ref.kind === 'owned-artifact' && !segment.test(ref.artifactId ?? '') ||
      ref.kind === 'retained-digest' && ref.contentDigest !== value.contentDigest) fail('CONTENT_REFERENCE_MISMATCH');
  return value;
}

// The API can carry exact bytes directly or in its versioned JSON carrier.
// Neither form is ever inserted into the privileged workspace DOM.
export async function readContentOriginal(descriptor, route, forward) {
  if (descriptor.byteLength > maxDocument) fail('CONTENT_LIMIT_EXCEEDED', 413);
  const response = await forward(route, { accept: 'application/json, text/html' });
  if (!response.ok) {
    await response.body?.cancel();
    fail(response.status === 401 ? 'SIGN_IN_REQUIRED' : response.status === 403 || response.status === 404 ? 'CONTENT_NOT_FOUND_OR_DENIED' : 'CONTENT_BODY_UNAVAILABLE', response.status >= 400 ? response.status : 502);
  }
  let raw;
  const type = response.headers.get('content-type') ?? '';
  if (/^application\/json(?:\s*;|$)/i.test(type)) {
    // Canonical base64 length for the declared byte length; used for both the
    // carrier field check and the wire-size bound below.
    const expectedBase64Length = Math.ceil(descriptor.byteLength / 3) * 4;
    // A legal JSON string may encode each base64 code unit as a six-byte
    // \uXXXX escape (e.g. '+' -> "\u002b"). JSON.parse decodes these; we do
    // not reserialize or strip escapes. Bound the wire size by the worst-case
    // six-byte multiplier plus a small allowance for the carrier envelope.
    const encoded = await bytes(response, expectedBase64Length * 6 + 2048);
    let carrier;
    try { carrier = JSON.parse(encoded.toString('utf8')); } catch { fail('CONTENT_RESPONSE_INVALID'); }
    if (carrier?.contractId !== 'content-bytes.v1' || carrier.contentDigest !== descriptor.contentDigest ||
        carrier.byteLength !== descriptor.byteLength || carrier.mediaType !== 'text/html' || carrier.encoding !== 'utf-8' ||
        typeof carrier.base64 !== 'string' || carrier.base64.length !== expectedBase64Length)
      fail('CONTENT_REFERENCE_MISMATCH');
    raw = Buffer.from(carrier.base64, 'base64');
    if (raw.toString('base64') !== carrier.base64) fail('CONTENT_ENCODING_INVALID');
  } else if (/^text\/html(?:\s*;|$)/i.test(type)) {
    raw = await bytes(response, descriptor.byteLength);
  } else {
    await response.body?.cancel(); fail('UNSUPPORTED_CONTENT_TYPE', 415);
  }
  const actual = 'sha256:' + createHash('sha256').update(raw).digest('hex');
  if (raw.length !== descriptor.byteLength || actual !== descriptor.contentDigest) fail('CONTENT_INTEGRITY_FAILURE');
  try { new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch { fail('CONTENT_ENCODING_INVALID'); }
  return { contractId: 'content-download.v1', contentRevision: descriptor.contentRevision, contentDigest: actual,
    byteLength: raw.length, filename: descriptor.filename, base64: raw.toString('base64') };
}

// Only JSON crosses the privileged workspace boundary. Document bytes are
// returned as verified base64 for original-download; never as executable HTML.
export async function contentWorkspaceResponse(url, method, forward) {
  if (!url.pathname.startsWith('/workspace/content/')) return null;
  try {
    const path = url.pathname.slice('/workspace'.length);
    const publication = /^\/content\/publications(?:\/([a-f0-9-]{36})(?:\/(history|update|withdraw|delivery))?)?$/.exec(path);
    const request = /^\/content\/publication-requests\/([A-Za-z0-9_-]{16,100})$/.test(path);
    const write = method === 'POST' && publication && (!publication[1] || ['update', 'withdraw'].includes(publication[2]));
    if (write || method === 'GET' && (path === '/content/sites' || request || publication && !['update', 'withdraw'].includes(publication[2]))) {
      const query = queries(url, publication && !publication[1] || publication?.[2] === 'history' ? ['offset', 'limit'] : []);
      const delivery = publication?.[2] === 'delivery';
      const data = await jsonRead('/sfx/v1' + (delivery ? path.replace(/\/delivery$/, '') : path) + (query.size ? '?' + query : ''), forward);
      if (!['content-sites.v1', 'content-publications.v1', 'content-publication-history.v1', 'content-write-outcome.v1'].includes(data.contractId)) fail('CONTENT_CONTRACT_NOT_BOUND');
      if (data.contractId !== 'content-write-outcome.v1' && (!Array.isArray(data.items) || data.items.length > 100 || !Number.isSafeInteger(data.matchingCount))) fail('CONTENT_CONTRACT_NOT_BOUND');
      if (!delivery) return reply(data);
      const item = data.items[0];
      if (data.items.length !== 1 || item.publicationId !== publication[1]) fail('CONTENT_REFERENCE_MISMATCH');
      const publicUrl = new URL(item.canonicalUrl);
      if (publicUrl.origin !== 'https://sidefx-content-staging.azurewebsites.net' || !publicUrl.pathname.startsWith('/sites/') || publicUrl.search || publicUrl.hash || publicUrl.username || publicUrl.password) fail('CONTENT_RESPONSE_INVALID');
      const response = await fetch(publicUrl, { redirect: 'error', signal: AbortSignal.timeout(90000) });
      if (item.state === 'withdrawn') {
        await response.body?.cancel();
        if (response.status !== 404) fail('CONTENT_WITHDRAWAL_UNCONFIRMED', 409);
      } else {
        if (!response.ok || !/^text\/html(?:;|$)/i.test(response.headers.get('content-type') ?? '')) { await response.body?.cancel(); fail('CONTENT_PUBLIC_DELIVERY_UNCONFIRMED', 409); }
        const actual = await bytes(response, maxDocument), descriptor = contentRevision(item.descriptor);
        if (actual.length !== descriptor.byteLength || 'sha256:' + createHash('sha256').update(actual).digest('hex') !== descriptor.contentDigest) fail('CONTENT_PUBLIC_DELIVERY_UNCONFIRMED', 409);
      }
      return reply({ contractId: 'content-public-delivery-check.v1', state: item.state, publicationId: item.publicationId,
        publicationRevision: item.publicationRevision, canonicalUrl: item.canonicalUrl, contentDigest: item.descriptor.contentDigest, verifiedAt: new Date().toISOString() });
    }
    if (method !== 'GET') return reply({ error: 'CONTENT_WRITE_NOT_BOUND' }, 501);
    if (path === '/content/artifacts') {
      const query = queries(url, ['mediaType', 'collectionId', 'cursor', 'limit']);
      if (query.has('mediaType') && query.get('mediaType') !== 'text/html') fail('UNSUPPORTED_CONTENT_TYPE', 400);
      if (query.has('limit') && !/^(?:[1-9]|[1-9][0-9]|100)$/.test(query.get('limit'))) fail('INVALID_CONTENT_SELECTION', 400);
      query.set('mediaType', 'text/html');
      const data = await jsonRead('/sfx/v1' + path + '?' + query, forward);
      if (data.contractId !== 'content-library.v1' || !Array.isArray(data.items) || data.items.length > 100 ||
          !['complete', 'partial'].includes(data.coverage) || !(data.nextCursor === null || typeof data.nextCursor === 'string' && data.nextCursor.length > 0 && data.nextCursor.length <= 2000))
        fail('CONTENT_CONTRACT_NOT_BOUND');
      data.items.forEach(item => contentRevision(item, { summary: true }));
      return reply(data);
    }
    if (path === '/content/resolve') {
      const query = queries(url, ['contentDigest']);
      if (!digest.test(query.get('contentDigest') ?? '')) fail('INVALID_CONTENT_REFERENCE', 400);
      const data = contentRevision(await jsonRead('/sfx/v1' + path + '?' + query, forward));
      if (data.contentDigest !== query.get('contentDigest')) fail('CONTENT_REFERENCE_MISMATCH');
      return reply(data);
    }
    const retained = /^\/content\/retained\/([^/]+)\/revisions\/([^/]+)\/download$/.exec(path);
    if (retained) {
      const contentDigest = decodeURIComponent(retained[1]), revision = decodeURIComponent(retained[2]);
      queries(url, []);
      if (!digest.test(contentDigest) || !segment.test(revision)) fail('INVALID_CONTENT_REFERENCE', 400);
      const descriptor = contentRevision(await jsonRead('/sfx/v1/content/resolve?' + new URLSearchParams({ contentDigest }), forward));
      if (descriptor.sourceReference.kind !== 'retained-digest' || descriptor.contentDigest !== contentDigest || descriptor.contentRevision !== revision)
        fail('CONTENT_REFERENCE_MISMATCH');
      return reply(await readContentOriginal(descriptor,
        '/sfx/v1/content/retained/' + encodeURIComponent(contentDigest) + '/revisions/' + encodeURIComponent(revision) + '/body', forward));
    }
    const match = /^\/content\/artifacts\/([^/]+)(?:\/revisions\/([^/]+)\/(download))?$/.exec(path);
    if (!match) return reply({ error: 'CONTENT_DELIVERY_NOT_BOUND' }, 501);
    const artifactId = decodeURIComponent(match[1]), revision = match[2] && decodeURIComponent(match[2]);
    if (!segment.test(artifactId) || revision && !segment.test(revision)) fail('INVALID_CONTENT_REFERENCE', 400);
    const query = queries(url, revision ? [] : ['revision']);
    if (query.has('revision') && !segment.test(query.get('revision'))) fail('INVALID_CONTENT_SELECTION', 400);
    if (revision) query.set('revision', revision);
    const route = '/sfx/v1/content/artifacts/' + encodeURIComponent(artifactId);
    const descriptor = contentRevision(await jsonRead(route + (query.size ? '?' + query : ''), forward));
    if (descriptor.sourceReference.kind !== 'owned-artifact' || descriptor.sourceReference.artifactId !== artifactId ||
        query.has('revision') && descriptor.contentRevision !== query.get('revision')) fail('CONTENT_REFERENCE_MISMATCH');
    if (!revision) return reply(descriptor);
    return reply(await readContentOriginal(descriptor, route + '/revisions/' + encodeURIComponent(revision) + '/body', forward));
  } catch (error) {
    if (error instanceof URIError) return reply({ error: 'INVALID_CONTENT_REFERENCE' }, 400);
    return reply({ error: error.code ?? 'CONTENT_READ_UNAVAILABLE' }, error.status ?? 502);
  }
}
