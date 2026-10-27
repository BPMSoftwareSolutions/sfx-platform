// Deployed delivery integration: full catalogue equality, bounded candidate bytes.
// Historical binary audits require an explicit opt-in outside promotion.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { validateCatalog, eligible } from '../../live-circuit/circuit/download-catalog.mjs';
import { mimeType } from '../../live-circuit/circuit/download-delivery.mjs';

export async function verifyPublicDownloads(origin, expected = null, {
  verifyBinaries = true, verifySources = verifyBinaries, releaseId = null, auditHistory = false,
  signal, onProgress = async () => {},
} = {}) {
  assert(!(releaseId && auditHistory), 'DOWNLOAD_SCOPE_AMBIGUOUS');
  assert(!verifyBinaries || releaseId || auditHistory, 'DOWNLOAD_RELEASE_ID_REQUIRED');
  const emit = event => onProgress({ at: new Date().toISOString(), ...event });
  const request = async (route, { method = 'GET', binary = false } = {}, consume = async () => {}) => {
    signal?.throwIfAborted();
    const url = new URL(route, origin).href, started = Date.now();
    await emit({ phase: 'request-started', method, url });
    let response;
    try {
      const deadline = AbortSignal.timeout(binary ? 240000 : 30000);
      response = await fetch(url, { method, redirect: 'error', signal: signal ? AbortSignal.any([signal, deadline]) : deadline });
      const result = await consume(response);
      await emit({ phase: 'request-completed', method, url, status: response.status, elapsedMs: Date.now() - started });
      return result;
    } catch (error) {
      await emit({ phase: 'request-failed', method, url, error: error.message.split('\n')[0], elapsedMs: Date.now() - started });
      throw error;
    } finally { if (response?.body && !response.bodyUsed) await response.body.cancel(); }
  };
  const catalog = await request('/api/desktop/releases', {}, async response => {
    assert.equal(response.status, 200, 'Public catalogue');
    return validateCatalog(await response.json());
  });
  if (expected) assert.deepEqual(catalog, expected, 'Deployed catalogue must equal the qualified source');
  const releases = releaseId ? catalog.releases.filter(r => r.releaseId === releaseId) : catalog.releases;
  assert(releases.length && (!releaseId || releases.length === 1), 'DOWNLOAD_RELEASE_NOT_FOUND');
  const artifacts = releases.flatMap(release => release.artifacts.map(artifact => ({ release, artifact })))
    .sort((a, b) => a.artifact.artifactId < b.artifact.artifactId ? -1 : a.artifact.artifactId > b.artifact.artifactId ? 1 : 0);
  assert(artifacts.length, 'DOWNLOAD_ARTIFACTS_REQUIRED');
  if (releaseId && verifyBinaries) for (const { release, artifact } of artifacts) {
    assert(eligible(release, artifact), 'DOWNLOAD_CANDIDATE_NOT_ELIGIBLE: ' + artifact.artifactId);
  }
  const scope = { releaseIds: releases.map(r => r.releaseId), artifactIds: artifacts.map(({ artifact }) => artifact.artifactId),
    bytes: artifacts.reduce((n, { release, artifact }) => n + (eligible(release, artifact) ? artifact.bytes : 0), 0) };
  await emit({ phase: 'scope', ...scope });
  for (const route of ['/download', '/download/install', '/download?os=macos', '/releases/desktop']) {
    await request(route, {}, async response => {
      assert.equal(response.status, 200, route);
      assert.match(response.headers.get('content-type'), /text\/html/);
      assert((await response.text()).includes('/circuit/explorer'), 'Explorer remains available');
    });
  }
  const checked = [];
  for (const { release, artifact: a } of artifacts) {
    await emit({ phase: 'artifact-started', artifactId: a.artifactId, bytes: a.bytes });
    for (const route of [
      '/releases/desktop/' + release.version + '?artifact=' + a.artifactId, a.installationGuide,
    ]) {
      if (!route) continue;
      await request(route, {}, async response => {
        assert.equal(response.status, 200, route);
        const body = await response.text();
        if (a.fileName) assert(body.includes(a.fileName), 'Exact artifact remains selected');
        if (a.sha256 && route.startsWith('/releases/')) assert(body.includes(a.sha256), 'Complete checksum exposed');
        if (a.signatureStatus === 'ad-hoc') assert(body.includes('Ad-hoc') && body.includes('not notarized'), 'Mac development restrictions visible');
      });
    }
    if (!verifyBinaries) continue;
    if (!a.immutableDownloadUrl) { assert(!eligible(release, a)); continue; }
    if (verifySources && eligible(release, a)) await request(a.sourceUrl, { method: 'HEAD' }, response => {
      assert.equal(response.status, 200, 'Anonymous durable source');
      assert.equal(response.headers.get('content-length'), String(a.bytes));
    });
    const verifyHeaders = response => {
      assert.equal(response.status, 200, a.artifactId);
      assert.equal(response.headers.get('content-length'), String(a.bytes));
      assert.equal(response.headers.get('content-type'), mimeType(a));
      assert.equal(response.headers.get('content-disposition'), 'attachment; filename="' + a.fileName + '"');
      assert.equal(response.headers.get('x-checksum-sha256'), a.sha256);
      assert.equal(response.headers.get('cache-control'), 'no-store');
    };
    await request(a.immutableDownloadUrl, { method: 'HEAD', binary: true }, response => {
      if (!eligible(release, a)) assert([404, 410, 503].includes(response.status));
      else verifyHeaders(response);
    });
    if (!eligible(release, a)) continue;
    await request(a.immutableDownloadUrl, { binary: true }, async response => {
      verifyHeaders(response);
      const hash = createHash('sha256'); let bytes = 0;
      for await (const chunk of response.body) { bytes += chunk.length; assert(bytes <= a.bytes, 'Served body exceeds declared size'); hash.update(chunk); }
      assert.equal(bytes, a.bytes, 'DOWNLOAD_LENGTH_MISMATCH');
      assert.equal(hash.digest('hex'), a.sha256, 'DOWNLOAD_DIGEST_MISMATCH');
    });
    const proof = { artifactId: a.artifactId, bytes: a.bytes, sha256: a.sha256, fileName: a.fileName };
    checked.push(proof);
    await emit({ phase: 'artifact-verified', ...proof });
  }
  signal?.throwIfAborted();
  await emit({ phase: 'complete', verifiedArtifacts: checked.length });
  signal?.throwIfAborted();
  return { checkedAt: new Date().toISOString(), scope, anonymousSources: verifySources ? 'HEAD-verified' : 'not-run-offline',
    binaryVerification: verifyBinaries ? 'complete-body-sha256' : 'not-run-offline', servedArtifacts: checked,
    publicationStates: releases.map(r => ({ releaseId: r.releaseId, state: r.publicationState })) };
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [origin, scope] = process.argv.slice(2);
  if (!origin || !scope) throw new Error('Usage: verify-downloads-public.mjs <origin> <release-id|--audit-history>');
  const auditHistory = scope === '--audit-history';
  console.log(JSON.stringify(await verifyPublicDownloads(origin, null, { auditHistory, releaseId: auditHistory ? null : scope,
    signal: auditHistory ? undefined : AbortSignal.timeout(10 * 60 * 1000),
    onProgress: event => console.error(JSON.stringify(event)),
  }), null, 2));
}
