// Publishes only the harmless article created for OV3 delivery qualification.
// Every successful publication is explicitly withdrawn before the check ends.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { configuration } from '../../clients/api/sfx-api.mjs';
const connection = configuration({ auth: 'user' });
const digest = 'sha256:64e737ccc2f15c2f7e18420f7240fa59f95f4baa734a8196195e4f0333b5ee9a';
const route = '/sfx/v1/content/publications';
async function api(path, input, anonymous = false) {
  const response = await fetch(connection.endpoint + path, { method: input ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(195000),
    headers: { ...(!anonymous && { authorization: 'Bearer ' + connection.token }), ...(input && { 'content-type': 'application/json' }) }, ...(input && { body: JSON.stringify(input) }) });
  return { status: response.status, body: await response.json() };
}
const id = randomUUID(), path = 'delivery-qualification-' + id;
const detail = await api('/sfx/v1/content/resolve?contentDigest=' + encodeURIComponent(digest)); assert.equal(detail.status, 200);
const original = await api('/sfx/v1/content/retained/' + encodeURIComponent(digest) + '/revisions/' + encodeURIComponent(digest) + '/body'); assert.equal(original.status, 200);
const selector = { sourceReference: detail.body.sourceReference, contentRevision: digest, contentDigest: digest, manifestDigest: detail.body.dependencyManifest.manifestDigest };
const input = { ...selector, idempotencyKey: id, audience: 'public', siteId: 'provider-registry', normalizedPath: path };
let live, withdrawn = false;
try {
  const created = await api(route, input); console.log(JSON.stringify({ stage: 'publish', ...created })); assert.equal(created.status, 200); live = created.body;
  const again = await api(route, input); assert.deepEqual(again, created);
  const different = await api(route, { ...input, normalizedPath: path + '-changed' }); assert.equal(different.status, 409); assert.equal(different.body.error, 'CONTENT_IDEMPOTENCY_CONFLICT');
  const anonymousManagement = await api(route + '/' + live.publicationId, undefined, true); assert.equal(anonymousManagement.status, 401);
  const publicRoute = '/sfx/v1/published-content/' + live.targetId + '?' + new URLSearchParams({ path: path + '/' + detail.body.filename });
  const publicRead = await api(publicRoute, undefined, true); console.log(JSON.stringify({ stage: 'public-api', status: publicRead.status, contract: publicRead.body.contractId }));
  assert.equal(publicRead.status, 200); assert.equal(publicRead.body.content.base64, original.body.base64); assert.equal(publicRead.body.descriptor.sourceReference, undefined);
  const page = await fetch(live.canonicalUrl, { redirect: 'error', signal: AbortSignal.timeout(90000) });
  console.log(JSON.stringify({ stage: 'anonymous-page', status: page.status })); assert.equal(page.status, 200);
  const bytes = Buffer.from(await page.arrayBuffer()); assert.equal('sha256:' + createHash('sha256').update(bytes).digest('hex'), digest);
  assert.match(page.headers.get('content-security-policy'), /script-src 'none'/); assert.equal(page.headers.get('cache-control'), 'no-store');
  const oldRevision = live.publicationRevision;
  const updated = await api(route + '/' + live.publicationId + '/update', { ...selector, idempotencyKey: randomUUID(), expectedPublicationRevision: oldRevision });
  console.log(JSON.stringify({ stage: 'update', ...updated })); assert.equal(updated.status, 200); assert.notEqual(updated.body.publicationRevision, oldRevision); live = updated.body;
  const stale = await api(route + '/' + live.publicationId + '/withdraw', { idempotencyKey: randomUUID(), expectedPublicationRevision: oldRevision });
  assert.equal(stale.status, 409); assert.equal(stale.body.error, 'CONTENT_PUBLICATION_CONFLICT');
  assert.equal((await api(publicRoute, undefined, true)).status, 200);
  const removed = await api(route + '/' + live.publicationId + '/withdraw', { idempotencyKey: randomUUID(), expectedPublicationRevision: live.publicationRevision });
  console.log(JSON.stringify({ stage: 'withdraw', ...removed })); assert.equal(removed.status, 200); live = removed.body; withdrawn = true;
  assert.equal((await api(publicRoute, undefined, true)).status, 404); assert.equal((await fetch(live.canonicalUrl)).status, 404);
  assert.equal((await api('/sfx/v1/content/resolve?contentDigest=' + encodeURIComponent(digest))).status, 200);
  const history = await api(route + '/' + live.publicationId + '/history'); assert.equal(history.status, 200); assert.equal(history.body.matchingCount, 3);
  const receipt = { result: 'PASS', observedAt: new Date().toISOString(), scope: 'live publication service and isolated host; same-content update qualification',
    publicationId: live.publicationId, publicationRevision: live.publicationRevision, receiptId: live.receiptId, state: 'withdrawn', contentDigest: digest,
    checks: ['anonymous private management denied', 'publish', 'exact retry', 'changed-intent conflict', 'anonymous exact HTML', 'update CAS', 'stale withdrawal conflict', 'withdrawal', 'private source retained', 'three retained publication revisions'] };
  const output = new URL('../../artifacts/ov3-content/publication-live/', import.meta.url); await mkdir(output, { recursive: true });
  await writeFile(new URL('result.json', output), JSON.stringify(receipt, null, 2) + '\n'); console.log(JSON.stringify(receipt));
} finally {
  if (live && !withdrawn) {
    const cleanup = await api(route + '/' + live.publicationId + '/withdraw', { idempotencyKey: randomUUID(), expectedPublicationRevision: live.publicationRevision });
    console.log(JSON.stringify({ stage: 'qualification-cleanup', ...cleanup }));
  }
}
