// Download custody: stage and hash the complete upstream object BEFORE sending
// headers. Public callers select only a catalogued digest/name, never a URL.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, open, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const mimeType = a => ({ 'nsis-exe': 'application/vnd.microsoft.portable-executable', deb: 'application/vnd.debian.binary', appimage: 'application/octet-stream', dmg: 'application/x-apple-diskimage' })[a.packageFormat];
export async function verifySource(artifact, { fetchImpl = fetch, destination } = {}) {
  let url = artifact.sourceUrl, response;
  const signal = AbortSignal.timeout(180000);
  // Follow only HTTPS redirects without forwarding cookies or authorization.
  for (let hop = 0; hop <= 5; hop++) {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('DESKTOP_UNSAFE_SOURCE');
    response = await fetchImpl(url, { redirect: 'manual', signal, headers: { 'accept-encoding': 'identity' } });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    await response.body?.cancel();
    url = new URL(response.headers.get('location'), url).href;
    if (hop === 5) throw new Error('DESKTOP_SOURCE_REDIRECT_LIMIT');
  }
  if (response.status !== 200) { await response.body?.cancel(); throw new Error('DESKTOP_SOURCE_UNAVAILABLE'); }
  const length = response.headers.get('content-length');
  if (length === null || Number(length) !== artifact.bytes || (response.headers.get('content-encoding') && response.headers.get('content-encoding') !== 'identity')) {
    await response.body?.cancel(); throw new Error('DESKTOP_SOURCE_LENGTH_MISMATCH');
  }
  const file = destination ? await open(destination, 'wx') : null;
  let bytes = 0;
  const hash = createHash('sha256');
  try {
    for await (const chunk of response.body) {
      bytes += chunk.length;
      if (bytes > artifact.bytes) throw new Error('DESKTOP_SOURCE_LENGTH_MISMATCH');
      hash.update(chunk);
      if (file) await file.writeFile(chunk);
    }
    const sha256 = hash.digest('hex');
    if (bytes !== artifact.bytes) throw new Error('DESKTOP_SOURCE_LENGTH_MISMATCH');
    if (sha256 !== artifact.sha256) throw new Error('DESKTOP_SOURCE_DIGEST_MISMATCH');
    return { url: artifact.sourceUrl, bytes, sha256, checkedAt: new Date().toISOString(),
      sourceContentType: response.headers.get('content-type'), sourceContentDisposition: response.headers.get('content-disposition') };
  } finally { await file?.close(); }
}

// Short-lived cache coalesces HEAD preflight + intentional GET; it is never an
// availability authority. The catalogue is checked afresh before every request.
export function createDelivery({ fetchImpl = fetch, cacheRoot = tmpdir() } = {}) {
  const cache = new Map();
  async function stage(a) {
    const key = `${a.sha256}/${a.fileName}`;
    if (cache.has(key)) return cache.get(key);
    const pending = (async () => {
      await mkdir(cacheRoot, { recursive: true });
      const dir = await mkdtemp(path.join(cacheRoot, 'sidefx-download-'));
      const file = path.join(dir, a.fileName);
      try { await verifySource(a, { fetchImpl, destination: file }); }
      catch (error) { await rm(dir, { recursive: true, force: true }); throw error; }
      const timer = setTimeout(() => { cache.delete(key); rm(dir, { recursive: true, force: true }).catch(() => {}); }, 15 * 60 * 1000);
      timer.unref();
      return file;
    })();
    cache.set(key, pending);
    try { return await pending; } catch (error) { cache.delete(key); throw error; }
  }
  return async (req, res, a) => {
    const file = await stage(a);
    res.writeHead(200, { 'content-type': mimeType(a), 'content-length': a.bytes,
      'content-disposition': `attachment; filename="${a.fileName}"`, 'x-content-type-options': 'nosniff',
      'cache-control': 'no-store', etag: `"sha256-${a.sha256}"`, 'x-checksum-sha256': a.sha256 });
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = createReadStream(file);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  };
}
