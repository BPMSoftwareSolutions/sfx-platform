import { app, BrowserWindow, session, ipcMain, dialog, safeStorage, Menu } from 'electron';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { desktopRoot, platformRoot } from './paths.mjs';
import { finishPdf } from './pdfcraft.mjs';
import { startDesktopHost } from './server.mjs';
import { createIdentity } from './session.mjs';
import { permitsFullscreen, savesDownload } from './permissions.mjs';
import { validateContract } from './ui/contracts.mjs';
import { parseTrackerTsv, projection, digest } from './ui/project-model.mjs';
app.setName('SideFX');
const endpointArg = process.argv.find(a => a.startsWith('--endpoint='));
let loopbackEndpoint;
try {
  const url = new URL(endpointArg?.slice(11));
  if (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname) && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash) loopbackEndpoint = url.origin;
} catch { /* Invalid explicit endpoints are rejected by the identity policy below. */ }
// A local development connection must not be swallowed by the normal app's
// single-instance lock or replace the user's mounted remote workspace.
if (loopbackEndpoint && !process.env.SFX_DESKTOP_USER_DATA) {
  const url = new URL(loopbackEndpoint);
  const localProfile = path.join(app.getPath('userData'), `local-${url.hostname}-${url.port || '80'}`);
  mkdirSync(localProfile, { recursive: true }); app.setPath('userData', localProfile);
}
if (process.env.SFX_DESKTOP_USER_DATA) { mkdirSync(process.env.SFX_DESKTOP_USER_DATA, { recursive: true }); app.setPath('userData', process.env.SFX_DESKTOP_USER_DATA); }
app.enableSandbox();
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  const identity = await createIdentity(platformRoot(), app.getPath('userData'), safeStorage, { loopbackEndpoint });
  if (endpointArg) identity.connect(endpointArg.slice(11));
  const host = await startDesktopHost({ platform: platformRoot(), ui: path.join(desktopRoot, 'src/ui'), getConnection: identity.connection, request: identity.transport });
  const isolated = session.fromPartition(`sidefx-${process.pid}`);
  isolated.setPermissionRequestHandler((wc, permission, callback, details) => callback(permitsFullscreen(host.origin, wc?.getURL(), permission, details.requestingUrl)));
  isolated.setPermissionCheckHandler((wc, permission, requestingOrigin) => permitsFullscreen(host.origin, wc?.getURL(), permission, requestingOrigin));
  // A file the console makes (run evidence, an estate playback export) is saved where the reader chooses, through
  // the native save dialog; SFX_DESKTOP_DOWNLOADS names a folder that takes it without one. Nothing else downloads.
  isolated.on('will-download', (event, item) => {
    if (!savesDownload(host.origin, item.getURL())) return event.preventDefault();
    const name = path.basename(item.getFilename());
    if (process.env.SFX_DESKTOP_DOWNLOADS) item.setSavePath(path.join(process.env.SFX_DESKTOP_DOWNLOADS, name));
    else item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), name) });
  });
  await isolated.cookies.set(host.cookie);
  // Packaged assets and same-origin services only. No renderer gets Node.
  // The same-origin Explorer is trusted packaged code; hosted executable UI
  // would require a separate origin/native boundary before it could be enabled.
  isolated.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith(host.origin + '/') }));
  const window = new BrowserWindow({ width: 1600, height: 1000, minWidth: 1000, minHeight: 680, title: 'SideFX · Agent IDE',
    backgroundColor: '#06111f', icon: path.join(desktopRoot, 'resources/sidefx.png'), show: false,
    webPreferences: { preload: path.join(desktopRoot, 'src/preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, session: isolated } });
  let quitting = false;
  identity.onInvalidated(state => { if (!window.isDestroyed()) window.webContents.send('desktop:session-required', state); });
  const showWindow = () => { if (window.isMinimized()) window.restore(); window.show(); window.focus(); };
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' },
      { label: 'File', submenu: [{ label: 'Open SideFX', click: showWindow }, { role: 'close' }] },
      { role: 'editMenu' },
      { role: 'windowMenu' }
    ]));
    // Keep the mounted Explorer and its invocation/replay state on Cmd-W.
    // The Dock and File menu restore that same window; Cmd-Q really quits.
    window.on('close', event => { if (!quitting) { event.preventDefault(); window.hide(); } });
    app.on('activate', showWindow);
  } else {
    window.removeMenu();
    Menu.setApplicationMenu(null);
  }
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => { if (url !== host.origin + '/') event.preventDefault(); });
  window.webContents.on('will-frame-navigate', (event, url) => {
    if (!url.startsWith(host.origin + '/')) event.preventDefault();
    else if (['/login', '/circuit/login'].includes(new URL(url).pathname)) {
      // Shared browser screens request reauthentication; the desktop owns the
      // identity form and preserves frame selections through its normal lock.
      event.preventDefault(); window.webContents.send('desktop:session-required', { reason: 'SESSION_CHECK_REQUIRED' });
    }
  });
  window.webContents.on('will-attach-webview', event => event.preventDefault());
  const handle = (name, fn) => ipcMain.handle(`desktop:${name}`, async (event, arg) => {
    if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || event.senderFrame.url !== host.origin + '/') throw new Error('NATIVE_CALLER_REJECTED');
    try { return { ok: true, value: await fn(arg) }; }
    catch (error) { return { ok: false, error: /^[A-Z_]+(?::|$)/.test(error.message) ? error.message.split(':')[0] : 'DESKTOP_OPERATION_FAILED' }; }
  });
  handle('status', identity.status);
  handle('experience-pdf', async short => {
    if (typeof short !== 'string' || !/^[a-z0-9-]{1,8}$/i.test(short)) throw Error('INVALID_RUN');
    const name = 'experience-' + short + '.pdf';
    const target = process.env.SFX_DESKTOP_DOWNLOADS ? path.join(process.env.SFX_DESKTOP_DOWNLOADS, name)
      : (await dialog.showSaveDialog(window, { defaultPath: name, filters: [{ name: 'PDF', extensions: ['pdf'] }] })).filePath;
    if (!target) return;
    const bytes = await window.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, generateDocumentOutline: true });
    const configured = process.env.PDFCRAFT_CLI || process.env.PDFCRAFT_WSL;
    await writeFile(target, configured ? await finishPdf(bytes, 'Live experience ' + short) : bytes);
  });
  handle('connect', value => { if (typeof value !== 'string' || value.length > 2048) throw new Error('ENDPOINT_INVALID'); return identity.connect(value); });
  handle('verify', identity.verify);
  handle('login', identity.login);
  handle('logout', identity.logout);
  handle('import-contract', async () => {
    const result = await dialog.showOpenDialog(window, { title: 'Open provider configuration contract', properties: ['openFile'], filters: [{ name: 'JSON contract', extensions: ['json'] }] });
    if (result.canceled) return null;
    if ((await stat(result.filePaths[0])).size > 1024 * 1024) throw new Error('CONTRACT_TOO_LARGE');
    const contract = JSON.parse(await readFile(result.filePaths[0], 'utf8')); validateContract(contract); return contract;
  });
  handle('import-projects', async () => {
    const result=await dialog.showOpenDialog(window,{title:'Open project tracker snapshot',properties:['openFile'],filters:[{name:'Tracker export',extensions:['json','tsv','txt']}]});
    if(result.canceled)return null;
    const file=result.filePaths[0];if((await stat(file)).size>2*1024*1024)throw new Error('PROJECT_IMPORT_TOO_LARGE');
    const text=(await readFile(file,'utf8')).replace(/^\uFEFF/,'');let document,suppliedProvenance;
    if(text.trimStart().startsWith('{')) {const data=JSON.parse(text);document=data.contract==='sidefx.project-snapshot.v1'?data.document:data;if(data.contract==='sidefx.project-snapshot.v1')suppliedProvenance=data.source;}
    else document=parseTrackerTsv(text);
    const view=projection(document);
    return {document,view,catalog:[],authority:{unavailable:'IMPORTED_SNAPSHOT_HAS_NO_WRITE_AUTHORITY'},source:{kind:'imported',name:path.basename(file),importedAt:new Date().toISOString(),suppliedProvenance,projectionDigest:await digest(document),basisMeaning:'User-supplied snapshot and provenance; no live authority or actor inheritance is inferred.'}};
  });
  handle('export-draft', async draft => {
    if (!draft || typeof draft !== 'object' || !['sidefx.local-circuit-draft.v1', 'sidefx.local-provider-draft.v1','sidefx.project-snapshot.v1','sidefx.project-change-draft.v1','sidefx.project-command-receipt.v1'].includes(draft.contract)) throw new Error('DRAFT_CONTRACT_INVALID');
    const data = JSON.stringify(draft, null, 2); if (data.length > 1024 * 1024) throw new Error('DRAFT_TOO_LARGE');
    const result = await dialog.showSaveDialog(window, { title: 'Export local draft', defaultPath: 'sidefx-draft.json', filters: [{ name: 'JSON draft', extensions: ['json'] }] });
    if (result.canceled) return null;
    await writeFile(result.filePath, data + '\n', { mode: 0o600 }); return { saved: true };
  });
  app.on('second-instance', showWindow);
  window.once('ready-to-show', () => window.show());
  await window.loadURL(host.origin + '/');
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', () => { quitting = true; identity.dispose(); void host.close(); });
}).catch(error => { console.error('DESKTOP_START_FAILED', error.message); app.quit(); });
