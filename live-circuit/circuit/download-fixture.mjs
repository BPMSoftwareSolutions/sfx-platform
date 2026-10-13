// Verification-only transport. Synthetic publication is confined to a temporary
// catalogue and an injected HTTPS source; never changes the checked-in catalog.
import http from 'node:http';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDownloadHandler } from './download-host.mjs';
import { createDelivery } from './download-delivery.mjs';
import { downloadPath, validateCatalog } from './download-catalog.mjs';
import { startFixtureObserver } from './fixture-observer.mjs';
export async function startDownloadFixture({ packages, published = true } = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'sidefx-download-test-'));
  const file = path.join(root, 'catalog.json');
  const catalog = JSON.parse(await readFile(new URL('./fixtures/desktop-downloads.json', import.meta.url), 'utf8'));
  const release = catalog.releases[0], bytes = new Map(), failures = new Set(), calls = [];
  if (published) { release.publicationState = 'published'; release.publishedAt = new Date().toISOString(); }
  release.releaseNotes = ['Verification fixture; not evidence of public publication'];
  for (const a of release.artifacts.filter(a => published && a.availability !== 'planned')) {
    const body = packages ? await readFile(path.join(packages, a.fileName)) : Buffer.from(`Synthetic download fixture: ${a.artifactId}\n`);
    if (packages) {
      if (body.length !== a.bytes || createHash('sha256').update(body).digest('hex') !== a.sha256) throw new Error(`LOCAL_PACKAGE_MISMATCH: ${a.fileName}`);
    } else { a.bytes = body.length; a.sha256 = createHash('sha256').update(body).digest('hex'); }
    a.sourceUrl = `https://desktop-fixture.invalid/${a.artifactId}`;
    a.immutableDownloadUrl = downloadPath(a); a.availability = 'available'; a.availabilityReason = 'Verification fixture only.';
    a.publicationVerification = { url: a.sourceUrl, bytes: a.bytes, sha256: a.sha256, checkedAt: release.publishedAt };
    bytes.set(a.sourceUrl, body);
  }
  const save = () => writeFile(file, JSON.stringify(validateCatalog(catalog)));
  await save();
  const observer = await startFixtureObserver();
  const delivery = createDelivery({ cacheRoot: root, fetchImpl: async url => {
    calls.push(url);
    if (failures.has(url)) return new Response('upstream refused', { status: 503 });
    const body = bytes.get(url);
    return new Response(body, { headers: { 'content-length': String(body.length), 'content-type': 'application/octet-stream' } });
  } });
  const serve = createDownloadHandler({ catalogFile: file, delivery });
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://fixture.local');
      if (await serve(req, res, url)) return;
      const response = await fetch(observer.base + req.url);
      res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) { res.writeHead(500); res.end(error.message); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${server.address().port}`, catalog, bytes, failures, calls, save,
    async stop() { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); observer.stop(); await rm(root, { recursive: true, force: true }); } };
}
