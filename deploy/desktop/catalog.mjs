import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { validateCatalog } from '../../live-circuit/circuit/download-catalog.mjs';
import { desktopCatalogUrl, readPublishedDesktopCatalog } from '../../live-circuit/circuit/published-desktop-catalog.mjs';
import { verifyPublicDownloads } from '../../tools/live-circuit/verify-downloads-public.mjs';
import { mergeDesktopPublication } from './publication.mjs';

export const verificationTimeoutMs = 10 * 60 * 1000;

async function boundedVerification(catalog, verify, milliseconds, signal) {
  assert(Number.isSafeInteger(milliseconds) && milliseconds > 0 && milliseconds <= verificationTimeoutMs, 'VERIFICATION_DEADLINE_INVALID');
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) cancel();
  const timer = setTimeout(() => controller.abort(new Error('DESKTOP_VERIFICATION_DEADLINE_EXCEEDED')), milliseconds);
  let rejectAborted;
  const aborted = new Promise((_, reject) => { rejectAborted = () => reject(controller.signal.reason); });
  controller.signal.addEventListener('abort', rejectAborted, { once: true });
  if (controller.signal.aborted) rejectAborted();
  try {
    return await Promise.race([aborted, Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return verify(catalog, { signal: controller.signal });
    })]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
    controller.signal.removeEventListener('abort', rejectAborted);
    controller.abort(); // Release outstanding reads even when verification throws.
  }
}

export async function promoteCatalog(publication, commit, {
  read, write, verify, onProgress = async () => {}, signal, timeoutMs = verificationTimeoutMs,
}) {
  mergeDesktopPublication({ schema: 'desktop-release-catalog.v1', releases: [], defaultReleases: {} }, publication, commit);
  signal?.throwIfAborted();
  const previous = await read();
  if (!publication.release) return { disposition: 'unchanged', catalog: previous.catalog };
  const check = async catalog => {
    await onProgress({ phase: 'verification-started', releaseId: publication.release.releaseId, timeoutMs });
    await boundedVerification(catalog, verify, timeoutMs, signal);
    await onProgress({ phase: 'verification-completed', releaseId: publication.release.releaseId });
  };
  if (previous.catalog.automaticPublication?.sourceCommit === publication.release.sourceCommit &&
      previous.catalog.automaticPublication?.version === publication.release.version) {
    assert.deepEqual(previous.catalog.releases.find(r => r.releaseId === publication.release.releaseId),
      publication.release, 'PUBLISHED_RELEASE_MISMATCH');
    await check(previous.catalog);
    return { disposition: 'already-promoted', catalog: previous.catalog };
  }
  assert(previous.etag, 'CATALOG_ETAG_REQUIRED');
  const next = mergeDesktopPublication(previous.catalog, publication, commit);
  await onProgress({ phase: 'catalog-write-started', previousCatalog: previous.catalog, previousEtag: previous.etag,
    releaseId: publication.release.releaseId });
  signal?.throwIfAborted();
  const etag = await write(next, previous.etag);
  assert(etag, 'CATALOG_WRITE_ETAG_REQUIRED');
  try {
    await onProgress({ phase: 'catalog-written', etag, releaseId: publication.release.releaseId });
    await check(next);
    return { disposition: 'promoted', catalog: next, etag };
  } catch (error) {
    // Rollback has its own time budget and must not inherit the aborted read signal.
    // Evidence failures must not prevent restoring a catalogue we still own.
    const record = event => Promise.resolve().then(() => onProgress(event)).catch(() => {});
    await record({ phase: 'rollback-started', etag, error: error.message });
    try { await write(previous.catalog, etag); }
    catch (rollbackError) {
      await record({ phase: 'rollback-failed', error: rollbackError.message });
      throw new Error('DESKTOP_ROLLBACK_FAILED: ' + rollbackError.message, { cause: error });
    }
    await record({ phase: 'rolled-back', error: error.message });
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
    { encoding: 'utf8', timeout: 120000, killSignal: 'SIGKILL' }));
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
  const progress = async (event, channel = 'promotion') => {
    const { previousCatalog, ...entry } = event;
    if (previousCatalog) await fs.writeFile(path.join(directory, 'catalog-before-promotion.json'), JSON.stringify(previousCatalog, null, 2) + '\n');
    const record = { at: new Date().toISOString(), channel, ...entry };
    await fs.appendFile(path.join(directory, channel + '-events.jsonl'), JSON.stringify(record) + '\n');
    await fs.writeFile(path.join(directory, channel + '-progress.json'), JSON.stringify(record, null, 2) + '\n');
    console.log(JSON.stringify(record));
  };
  const cancellation = new AbortController();
  const cancel = () => cancellation.abort(new Error('DESKTOP_PROMOTION_CANCELLED'));
  process.once('SIGTERM', cancel); process.once('SIGINT', cancel);
  try {
    const result = await promoteCatalog(publication, process.env.GITHUB_SHA, {
      read: readPublishedDesktopCatalog, write, onProgress: progress, signal: cancellation.signal,
      verify: async (catalog, { signal }) => {
        assert.deepEqual((await readPublishedDesktopCatalog()).catalog, catalog);
        const proof = await verifyPublicDownloads(config.origin, catalog, {
          releaseId: publication.release.releaseId, signal, onProgress: event => progress(event, 'delivery'),
        });
        signal.throwIfAborted();
        await fs.writeFile(path.join(directory, 'delivery-verification.json'), JSON.stringify(proof, null, 2) + '\n', { signal });
      },
    });
    await fs.writeFile(path.join(directory, 'promotion.json'), JSON.stringify(result, null, 2) + '\n');
    console.log('Desktop catalogue: ' + result.disposition + '; no SDA/API/webapp deployment required.');
  } catch (error) {
    await fs.writeFile(path.join(directory, 'promotion-failed.json'), JSON.stringify({
      failedAt: new Date().toISOString(), error: error.message, cause: error.cause?.message,
    }, null, 2) + '\n');
    throw error;
  } finally {
    process.removeListener('SIGTERM', cancel); process.removeListener('SIGINT', cancel);
  }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await main();
