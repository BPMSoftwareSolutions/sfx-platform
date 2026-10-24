import { validateCatalog } from './download-catalog.mjs';

export const desktopCatalogUrl = 'https://sfxdesktop878efc24.blob.core.windows.net/desktop-catalog/current.json';

// Read only on desktop routes. Failure must never prevent the web/API host from
// starting or silently select an older installer from the image's bootstrap file.
export async function readPublishedDesktopCatalog(url = desktopCatalogUrl, fetchImpl = fetch) {
  const target = new URL(url);
  if (target.protocol !== 'https:' || target.username || target.password) throw new Error('DESKTOP_CATALOG_URL_INVALID');
  const response = await fetchImpl(target.href, { redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: { 'cache-control': 'no-cache' } });
  if (response.status !== 200) {
    await response.body?.cancel();
    throw Object.assign(new Error('DESKTOP_CATALOG_UNAVAILABLE: ' + response.status), { status: response.status });
  }
  const chunks = []; let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new Error('DESKTOP_CATALOG_TOO_LARGE');
    chunks.push(chunk);
  }
  return { catalog: validateCatalog(JSON.parse(Buffer.concat(chunks).toString('utf8'))), etag: response.headers.get('etag') };
}
