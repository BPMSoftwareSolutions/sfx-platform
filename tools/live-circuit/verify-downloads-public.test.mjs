import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import http from 'node:http';
import { verifyPublicDownloads } from './verify-downloads-public.mjs';
import { validateCatalog, downloadPath } from '../../live-circuit/circuit/download-catalog.mjs';
import { mimeType } from '../../live-circuit/circuit/download-delivery.mjs';
import { renderDownloadPage } from '../../live-circuit/circuit/download-page.mjs';
import { promoteCatalog } from '../../deploy/desktop/catalog.mjs';

const original = JSON.parse(await readFile(new URL('../../live-circuit/circuit/desktop-releases.json', import.meta.url)));
const commit = 'a'.repeat(40);
async function fixture(t) {
  const bodies = new Map();
  const release = version => {
    const r = structuredClone(original.releases.find(r => r.version === '0.2.2'));
    r.version = version; r.releaseId = 'desktop-' + version + '-preview'; r.sourceCommit = commit;
    for (const a of r.artifacts) {
      a.artifactId = a.artifactId.replace('0.2.2', version); a.fileName = a.fileName.replace('0.2.2', version);
      const body = Buffer.from('Synthetic bytes for ' + a.artifactId);
      a.bytes = body.length; a.sha256 = createHash('sha256').update(body).digest('hex');
      a.sourceUrl = 'https://fixture.invalid/' + a.fileName;
      a.immutableDownloadUrl = downloadPath(a);
      a.installationGuide = '/download/install?release=' + r.releaseId + '&artifact=' + a.artifactId;
      a.publicationVerification = { url: a.sourceUrl, bytes: a.bytes, sha256: a.sha256, checkedAt: r.publishedAt };
      bodies.set(a.immutableDownloadUrl, { artifact: a, body });
    }
    return r;
  };
  const history = release('0.2.998'), candidate = release('0.2.999');
  const catalog = validateCatalog({ schema: original.schema, releases: [history, candidate], defaultReleases: { preview: candidate.releaseId } });
  let disconnected; const disconnection = new Promise(resolve => { disconnected = resolve; });
  const state = { catalog, candidate, history, requests: [], corrupt: false, stall: false, stalled: false, disconnected: false };
  const server = http.createServer((req, res) => {
    state.requests.push({ method: req.method, route: req.url });
    if (req.url === '/api/desktop/releases') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(state.catalog)); return; }
    const binary = bodies.get(req.url);
    if (!binary) { res.setHeader('content-type', 'text/html'); res.end(renderDownloadPage(state.catalog, new URL(req.url, 'http://fixture.invalid'))); return; }
    const { artifact: a, body } = binary;
    res.writeHead(200, { 'content-type': mimeType(a), 'content-length': a.bytes,
      'content-disposition': 'attachment; filename="' + a.fileName + '"', 'x-checksum-sha256': a.sha256, 'cache-control': 'no-store' });
    if (req.method === 'HEAD') { res.end(); return; }
    if (state.stall) {
      state.stalled = true;
      res.on('close', () => { state.disconnected = true; disconnected(); });
      res.write(body.subarray(0, 1)); return;
    }
    res.end(state.corrupt ? Buffer.alloc(body.length, 'x') : body);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  return { ...state, state, disconnection, origin: 'http://127.0.0.1:' + server.address().port };
}

test('candidate verification hashes only its five installers in deterministic order while retaining full catalogue equality', async t => {
  const f = await fixture(t), events = [];
  const options = { releaseId: f.candidate.releaseId, verifySources: false, onProgress: async e => { events.push(e); } };
  const proof = await verifyPublicDownloads(f.origin, f.catalog, options);
  const ids = f.candidate.artifacts.map(a => a.artifactId).sort();
  assert.equal(proof.servedArtifacts.length, 5);
  assert.deepEqual(proof.servedArtifacts.map(a => a.artifactId), ids);
  assert.deepEqual(events.filter(e => e.phase === 'artifact-verified').map(e => e.artifactId), ids);
  for (const a of f.history.artifacts) assert(!f.requests.some(r => r.route.includes(a.artifactId) || r.route === a.immutableDownloadUrl));
  assert.equal(f.requests.filter(r => r.method === 'GET' && r.route.startsWith('/download/files/')).length, 5);
  const expected = structuredClone(f.catalog); expected.releases[0].releaseNotes = ['Different historical metadata'];
  await assert.rejects(verifyPublicDownloads(f.origin, expected, options), /Deployed catalogue must equal/);
});

test('empty, missing and unavailable candidate selections cannot pass or silently audit history', async t => {
  const f = await fixture(t);
  await assert.rejects(verifyPublicDownloads(f.origin, f.catalog), /RELEASE_ID_REQUIRED/);
  await assert.rejects(verifyPublicDownloads(f.origin, f.catalog, { releaseId: 'missing' }), /RELEASE_NOT_FOUND/);
  f.candidate.artifacts[0].availability = 'temporarilyUnavailable';
  await assert.rejects(verifyPublicDownloads(f.origin, f.catalog, { releaseId: f.candidate.releaseId }), /CANDIDATE_NOT_ELIGIBLE/);
  f.candidate.artifacts = [];
  await assert.rejects(verifyPublicDownloads(f.origin, f.catalog, { releaseId: f.candidate.releaseId }), /ARTIFACTS_REQUIRED|CATALOG_INVALID/);
  assert(!f.requests.some(r => r.route.startsWith('/download/files/')));
});

test('a corrupt candidate body fails with the exact request recorded', async t => {
  const f = await fixture(t), events = []; f.state.corrupt = true;
  await assert.rejects(verifyPublicDownloads(f.origin, f.catalog, { releaseId: f.candidate.releaseId, verifySources: false,
    onProgress: async e => { events.push(e); },
  }), /DOWNLOAD_DIGEST_MISMATCH/);
  assert(events.some(e => e.phase === 'request-failed' && e.url.includes('/download/files/')));
  assert(!events.some(e => e.phase === 'complete'));
});

test('a stalled real HTTP body is aborted by the transaction deadline and the previous catalogue is restored', { timeout: 5000 }, async t => {
  const f = await fixture(t); f.state.stall = true;
  const before = { schema: f.catalog.schema, releases: [f.history], defaultReleases: { preview: f.history.releaseId } };
  let current = before, etag = 'before', writes = 0; const events = [];
  const publication = { schema: 'sidefx.desktop-publication.v2', sourceCommit: commit, runUrl: 'https://example.invalid/qualified-run', release: f.candidate };
  await assert.rejects(promoteCatalog(publication, commit, {
    read: async () => ({ catalog: current, etag }),
    write: async (next, expected) => { assert.equal(expected, etag); current = next; f.state.catalog = next; etag += '+'; writes++; return etag; },
    timeoutMs: 1000, onProgress: async event => { events.push(event); },
    verify: (catalog, { signal }) => verifyPublicDownloads(f.origin, catalog, { releaseId: f.candidate.releaseId, verifySources: false, signal }),
  }), /PROMOTION_ROLLED_BACK: DESKTOP_VERIFICATION_DEADLINE_EXCEEDED/);
  assert(f.state.stalled, 'The deadline must interrupt an actual partial body');
  await f.disconnection;
  assert(f.state.disconnected);
  assert.deepEqual(current, before); assert.equal(writes, 2);
  assert.equal(events.at(-1).phase, 'rolled-back');
});
