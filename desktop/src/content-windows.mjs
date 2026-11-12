export function contentDocumentUrl(value, origin) {
  try { const url = new URL(value); return url.origin === origin && !url.username && !url.password && !url.search &&
    (url.pathname === '/open' || /^\/private\/[A-Za-z0-9_-]{32}\/[^/]+$/.test(url.pathname)); } catch { return false; }
}
function publicDocumentUrl(value, origin) {
  try { const url = new URL(value); return url.origin === origin && !url.username && !url.password && !url.search &&
    /^\/sites\/[a-f0-9-]{36}\/.+/.test(url.pathname); } catch { return false; }
}
export function contentImageRequest(details, origin) {
  return details.resourceType === 'image' && (contentDocumentUrl(details.frame?.url, origin) || publicDocumentUrl(details.frame?.url, origin)) &&
    (details.url.startsWith('blob:null/') || details.url.startsWith('blob:' + origin + '/') || details.url.startsWith('data:image/'));
}
export function contentResourceRequest(details, origin) {
  if (!['image', 'stylesheet', 'font', 'media'].includes(details.resourceType)) return false;
  try {
    const document = new URL(details.frame?.url), resource = new URL(details.url);
    if (document.origin !== origin || resource.origin !== origin || resource.username || resource.password || resource.search) return false;
    const privateView = /^\/private\/([A-Za-z0-9_-]{32})\//.exec(document.pathname);
    if (privateView) return resource.pathname.startsWith('/private/' + privateView[1] + '/');
    if (publicDocumentUrl(document.href, origin)) return resource.pathname.startsWith(new URL('.', document).pathname);
  } catch { /* Unknown frames and malformed targets are denied. */ }
  return false;
}

export async function openContentWindow(selection, { BrowserWindow, session, identity, hostOrigin, contentOrigin, windows }) {
  const initial = identity.connection();
  let destination, options;
  if (selection?.publicationId) {
    if (Object.keys(selection).length !== 1 || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(selection.publicationId)) throw new Error('CONTENT_SELECTION_INVALID');
    const response = await identity.transport(initial.endpoint + '/workspace/content/publications/' + selection.publicationId,
      { method: 'GET', redirect: 'error', desktopEpoch: initial.epoch, headers: { authorization: 'Bearer ' + initial.token } });
    const reading = await response.json(), publication = reading.items?.[0];
    if (!response.ok || reading.contractId !== 'content-publications.v1' || reading.items.length !== 1 || publication.publicationId !== selection.publicationId ||
        publication.state !== 'published' || !publicDocumentUrl(publication.canonicalUrl, contentOrigin)) throw new Error('CONTENT_PUBLICATION_UNAVAILABLE');
    destination = publication.canonicalUrl; options = {};
  } else {
    const response = await identity.transport(initial.endpoint + '/workspace/content/views', { method: 'POST', redirect: 'error', desktopEpoch: initial.epoch,
    headers: { authorization: 'Bearer ' + initial.token, 'content-type': 'application/json' }, body: JSON.stringify(selection) });
    const view = await response.json();
    if (!response.ok) throw new Error(typeof view.error === 'string' ? view.error : 'CONTENT_VIEW_UNAVAILABLE');
    if (view.contractId !== 'content-private-view.v1' || view.action !== contentOrigin + '/open' || !/^[A-Za-z0-9_-]{32}$/.test(view.ticket ?? '')) throw new Error('CONTENT_VIEW_RESPONSE_INVALID');
    destination = view.action;
    options = { postData: [{ type: 'rawData', bytes: Buffer.from(new URLSearchParams({ ticket: view.ticket }).toString()) }],
      extraHeaders: 'Content-Type: application/x-www-form-urlencoded\r\nOrigin: ' + hostOrigin + '\r\n' };
  }
  if (identity.connection().epoch !== initial.epoch) throw new Error('SESSION_SCOPE_INVALID');
  const allowed = value => selection.publicationId ? publicDocumentUrl(value, contentOrigin) && value.split('#')[0] === destination : contentDocumentUrl(value, contentOrigin);
  const isolated = session.fromPartition('sidefx-document-' + randomUUID());
  isolated.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  isolated.setPermissionCheckHandler(() => false);
  isolated.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !allowed(details.url) && !contentImageRequest(details, contentOrigin) && !contentResourceRequest(details, contentOrigin) }));
  isolated.on('will-download', event => event.preventDefault());
  const window = new BrowserWindow({ width: 1280, height: 900, title: selection.publicationId ? 'Published page · SideFX' : 'Private page · SideFX', show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, session: isolated } });
  windows.add(window); window.once('closed', () => { windows.delete(window); void isolated.clearStorageData(); });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-frame-navigate', event => { if (!allowed(event.url)) event.preventDefault(); });
  window.webContents.on('will-attach-webview', event => event.preventDefault());
  window.once('ready-to-show', () => window.show());
  try {
    await window.loadURL(destination, options);
    if (identity.connection().epoch !== initial.epoch) throw new Error('SESSION_SCOPE_INVALID');
    return { opened: true };
  } catch (error) { window.destroy(); throw error; }
}
import { randomUUID } from 'node:crypto';
export const contentOrigin = 'https://sidefx-content-staging.azurewebsites.net';
