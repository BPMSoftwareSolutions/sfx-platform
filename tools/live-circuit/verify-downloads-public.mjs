// Deployed delivery integration gate; consumes actual response bytes. Imported
// by smoke acceptance, so failure participates in the existing rollback gate.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { validateCatalog, eligible } from '../../live-circuit/circuit/download-catalog.mjs';
import { mimeType } from '../../live-circuit/circuit/download-delivery.mjs';
export async function verifyPublicDownloads(origin, expected = null, { verifyBinaries = true, verifySources = verifyBinaries } = {}) {
  const read = (route, options = {}) => fetch(new URL(route, origin), { redirect: 'error', signal: AbortSignal.timeout(240000), ...options });
  const catalogResponse = await read('/api/desktop/releases');
  assert.equal(catalogResponse.status, 200, 'Public catalogue');
  const catalog = validateCatalog(await catalogResponse.json());
  if (expected) assert.deepEqual(catalog, expected, 'Deployed catalogue must equal the qualified source');
  const checked = [];
  for (const route of ['/download', '/download/install', '/download?os=macos', '/releases/desktop']) {
    const response = await read(route); assert.equal(response.status, 200, route);
    assert.match(response.headers.get('content-type'), /text\/html/);
    const body = await response.text(); assert(body.includes('/circuit/explorer'), 'Explorer remains available');
  }
  for (const release of catalog.releases) for (const a of release.artifacts) {
    for (const route of [`/releases/desktop/${release.version}?artifact=${a.artifactId}`, a.installationGuide]) {
      if (!route) continue;
      const response = await read(route); assert.equal(response.status, 200, route);
      const body = await response.text();
      if (a.fileName) assert(body.includes(a.fileName), 'Exact artifact remains selected');
      if (a.sha256 && route.startsWith('/releases/')) assert(body.includes(a.sha256), 'Complete checksum exposed');
      if (a.signatureStatus === 'ad-hoc') assert(body.includes('Ad-hoc') && body.includes('not notarized'), 'Mac development restrictions visible');
    }
    if (!verifyBinaries) continue; // Offline routes only; deployed smoke always uses the default true.
    if (!a.immutableDownloadUrl) { assert(!eligible(release, a)); continue; }
    if (verifySources && eligible(release, a)) {
      const source = await fetch(a.sourceUrl, { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(30000) });
      assert.equal(source.status, 200, 'Anonymous durable source');
      assert.equal(source.headers.get('content-length'), String(a.bytes));
    }
    const head = await read(a.immutableDownloadUrl, { method: 'HEAD' });
    if (!eligible(release, a)) { assert([404, 410, 503].includes(head.status)); continue; }
    const verifyHeaders = response => {
      assert.equal(response.status, 200, a.artifactId);
      assert.equal(response.headers.get('content-length'), String(a.bytes));
      assert.equal(response.headers.get('content-type'), mimeType(a));
      assert.equal(response.headers.get('content-disposition'), `attachment; filename="${a.fileName}"`);
      assert.equal(response.headers.get('x-checksum-sha256'), a.sha256);
      assert.equal(response.headers.get('cache-control'), 'no-store');
    };
    verifyHeaders(head);
    const response = await read(a.immutableDownloadUrl); verifyHeaders(response);
    const hash = createHash('sha256'); let bytes = 0;
    for await (const chunk of response.body) { bytes += chunk.length; assert(bytes <= a.bytes, 'Served body exceeds declared size'); hash.update(chunk); }
    assert.equal(bytes, a.bytes); assert.equal(hash.digest('hex'), a.sha256);
    checked.push({ artifactId: a.artifactId, bytes, sha256: a.sha256, fileName: a.fileName });
  }
  return { checkedAt: new Date().toISOString(), anonymousSources: verifySources ? 'HEAD-verified' : 'not-run-offline', binaryVerification: verifyBinaries ? 'complete-body-sha256' : 'not-run-offline', servedArtifacts: checked, publicationStates: catalog.releases.map(r => ({ releaseId: r.releaseId, state: r.publicationState })) };
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  if (!process.argv[2]) throw new Error('Expected origin');
  const expected = JSON.parse(await readFile(new URL('../../live-circuit/circuit/desktop-releases.json', import.meta.url), 'utf8'));
  console.log(JSON.stringify(await verifyPublicDownloads(process.argv[2], expected), null, 2));
}
