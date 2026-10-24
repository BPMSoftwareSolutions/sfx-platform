import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { validateCatalog } from '../../live-circuit/circuit/download-catalog.mjs';
import { desktopCatalogUrl, readPublishedDesktopCatalog } from '../../live-circuit/circuit/published-desktop-catalog.mjs';
import { verifyPublicDownloads } from '../../tools/live-circuit/verify-downloads-public.mjs';
import { mergeDesktopPublication } from './publication.mjs';

export async function promoteCatalog(publication, commit, { read, write, verify }) {
  // Validate custody even for unchanged or idempotent promotion requests.
  mergeDesktopPublication({ schema: 'desktop-release-catalog.v1', releases: [], defaultReleases: {} }, publication, commit);
  const previous = await read();
  if (!publication.release) return { disposition: 'unchanged', catalog: previous.catalog };
  if (previous.catalog.automaticPublication?.sourceCommit === publication.release.sourceCommit &&
      previous.catalog.automaticPublication?.version === publication.release.version) {
    assert.deepEqual(previous.catalog.releases.find(r => r.releaseId === publication.release.releaseId),
      publication.release, 'PUBLISHED_RELEASE_MISMATCH');
    await verify(previous.catalog);
    return { disposition: 'already-promoted', catalog: previous.catalog };
  }
  assert(previous.etag, 'CATALOG_ETAG_REQUIRED');
  const next = mergeDesktopPublication(previous.catalog, publication, commit);
  const etag = await write(next, previous.etag);
  assert(etag, 'CATALOG_WRITE_ETAG_REQUIRED');
  try {
    await verify(next);
    return { disposition: 'promoted', catalog: next, etag };
  } catch (error) {
    // Restore only our own catalogue write. A newer publication is never undone.
    await write(previous.catalog, etag);
    throw new Error('DESKTOP_PROMOTION_ROLLED_BACK: ' + error.message, { cause: error });
  }
}

async function main() {
  const mode = process.argv[2], directory = 'artifacts/desktop-publication';
  await fs.mkdir(directory, { recursive: true });
  assert.equal(process.env.GITHUB_REF, 'refs/heads/main', 'MAIN_PUBLICATION_ONLY');
  const config = JSON.parse(await fs.readFile('deploy/staging/config.json', 'utf8'));
  const write = async (catalog, etag) => {
    const file = path.join(directory, 'catalog.json');
    await fs.writeFile(file, JSON.stringify(validateCatalog(catalog), null, 2) + '\n');
    const result = JSON.parse(execFileSync('az', ['storage', 'blob', 'upload', '--auth-mode', 'login',
      '--account-name', 'sfxdesktop878efc24', '--container-name', 'desktop-catalog', '--name', 'current.json',
      '--file', file, '--overwrite', 'true', ...(etag ? ['--if-match', etag] : ['--if-none-match', '*']),
      '--content-type', 'application/json', '--content-cache-control', 'no-store', '--only-show-errors', '--output', 'json'],
    { encoding: 'utf8' }));
    return result.etag;
  };
  if (mode === 'seed') {
    try { await readPublishedDesktopCatalog(); console.log('Independent desktop catalogue already exists.'); return; }
    catch (error) { if (error.status !== 404) throw error; }
    // One-time cutover from the actual deployed, qualified catalogue. Never use
    // the historical checked-in bootstrap catalogue as the latest publication.
    const response = await fetch(config.origin + '/api/desktop/releases', { redirect: 'error', signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200, 'DEPLOYED_DESKTOP_CATALOG_REQUIRED');
    const catalog = validateCatalog(await response.json());
    assert(catalog.releases.length, 'DEPLOYED_DESKTOP_CATALOG_EMPTY');
    await fs.writeFile(path.join(directory, 'catalog-before-cutover.json'), JSON.stringify(catalog, null, 2) + '\n');
    await write(catalog, null);
    assert.deepEqual((await readPublishedDesktopCatalog()).catalog, catalog);
    console.log('Preserved the deployed catalogue at ' + desktopCatalogUrl);
    return;
  }
  assert.equal(mode, 'promote');
  const publication = JSON.parse(await fs.readFile(path.join(directory, 'publication.json'), 'utf8'));
  const result = await promoteCatalog(publication, process.env.GITHUB_SHA, {
    read: readPublishedDesktopCatalog, write,
    verify: async catalog => {
      assert.deepEqual((await readPublishedDesktopCatalog()).catalog, catalog);
      const proof = await verifyPublicDownloads(config.origin, catalog);
      await fs.writeFile(path.join(directory, 'delivery-verification.json'), JSON.stringify(proof, null, 2) + '\n');
    },
  });
  await fs.writeFile(path.join(directory, 'promotion.json'), JSON.stringify(result, null, 2) + '\n');
  console.log('Desktop catalogue: ' + result.disposition + '; no SDA/API/webapp deployment required.');
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await main();
