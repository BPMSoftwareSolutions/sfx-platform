import { readFile } from 'node:fs/promises';
import { validateCatalog, eligible, selectedArtifact, selectRelease } from './download-catalog.mjs';
import { renderDownloadPage } from './download-page.mjs';
import { createDelivery } from './download-delivery.mjs';
import { readPublishedDesktopCatalog } from './published-desktop-catalog.mjs';

const empty = { schema: 'desktop-release-catalog.v1', releases: [], defaultReleases: {} };
export function createDownloadHandler({ catalogFile = new URL('./desktop-releases.json', import.meta.url), catalogUrl, fetchCatalog = readPublishedDesktopCatalog, delivery = createDelivery() } = {}) {
  const failures = new Map();
  return async function serveDownloads(req, res, url) {
    const api = url.pathname === '/api/desktop/releases';
    const binary = url.pathname.startsWith('/download/files/');
    const page = ['/download', '/download/install', '/releases/desktop'].includes(url.pathname) || /^\/releases\/desktop\/\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/.test(url.pathname);
    if (!api && !binary && !page) return false;
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { allow: 'GET, HEAD' }); res.end(); return true; }
    const send = (status, body, type = 'application/json; charset=utf-8') => {
      res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
        ...(type.startsWith('text/html') ? { 'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" } : {}) });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    let catalog;
    try { catalog = catalogUrl ? (await fetchCatalog(catalogUrl)).catalog : validateCatalog(JSON.parse(await readFile(catalogFile, 'utf8'))); }
    catch {
      send(503, page ? renderDownloadPage(empty, url, 'CATALOG_UNAVAILABLE') : JSON.stringify({ error: 'CATALOG_UNAVAILABLE' }), page ? 'text/html; charset=utf-8' : undefined);
      return true;
    }
    if (api) { send(200, JSON.stringify(catalog)); return true; }
    if (binary) {
      const match = catalog.releases.flatMap(release => release.artifacts.map(artifact => ({ release, artifact }))).find(x => x.artifact.immutableDownloadUrl === url.pathname);
      if (!match) { send(404, JSON.stringify({ error: 'ARTIFACT_NOT_FOUND' })); return true; }
      if (!eligible(match.release, match.artifact)) { send(match.artifact.availability === 'withdrawn' || match.release.publicationState === 'withdrawn' ? 410 : 503, JSON.stringify({ error: 'ARTIFACT_UNAVAILABLE' })); return true; }
      try { await delivery(req, res, match.artifact); failures.delete(match.artifact.artifactId); }
      catch {
        failures.set(match.artifact.artifactId, Date.now());
        if (!res.headersSent) send(503, JSON.stringify({ error: 'DELIVERY_VERIFICATION_FAILED' })); else res.destroy();
      }
      return true;
    }
    const release = selectRelease(catalog, url.searchParams), artifact = selectedArtifact(release, url.searchParams);
    const observed = url.searchParams.get('state') === 'unavailable' && Date.now() - (failures.get(artifact?.artifactId) || 0) < 60000;
    send(200, renderDownloadPage(catalog, url, observed ? 'DELIVERY_VERIFICATION_FAILED' : null), 'text/html; charset=utf-8');
    return true;
  };
}
