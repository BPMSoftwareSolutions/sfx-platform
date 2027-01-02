// The desktop app: a native window around the one shell both apps draw (sfx-website design
// sfx-platform-web-desktop-application-parity at 566d6a7f; live-circuit/circuit/shell.js). Its own server serves every
// page at the address the web serves it, and each window shows one page at its address, with its history, its title
// following the page. The shell reaches the app through the bridge (preload.cjs, window.sidefx): the session the
// operating system's protected store keeps, the workspace, the theme kept across launches, new windows, and the
// application menu's commands, drawn from the navigation and the desktop's shell document. An sfx:// link opens the page
// it names. No renderer gets Node; the session's bearer never reaches a page.
import { app, BrowserWindow, session, ipcMain, dialog, safeStorage, Menu } from 'electron';
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { desktopRoot, platformRoot } from './paths.mjs';
import { startDesktopHost } from './server.mjs';
import { createIdentity } from './session.mjs';
import { permits, savesDownload, capturesScreen } from './permissions.mjs';
import { principalWatch } from './principal-watch.mjs';
import { menuTemplate } from './menu.mjs';
import { addressOfLink, pageAllowed, walkedMayAsk } from './addresses.mjs';
import { browserWindows, walkAsked } from './browser-windows.mjs';
import { createPreferences } from './preferences.mjs';
// The places' own rules (live-circuit/circuit/places), the ones the web applies in the page: what a contract, a tracker
// snapshot and an exported draft must be. Read once the app is ready: entry.cjs requires this module, so it awaits nothing.
const place = name => import(pathToFileURL(path.join(platformRoot(), 'live-circuit/circuit/places', name)).href);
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
// An sfx:// link opens the page it names. Only the installed app registers the scheme with the operating system.
if (app.isPackaged) app.setAsDefaultProtocolClient('sfx');
const linked = argv => argv.map(addressOfLink).find(Boolean) ?? null;
let first = linked(process.argv), opened = null;
app.on('open-url', (event, link) => { event.preventDefault(); const address = addressOfLink(link); if (!address) return; if (opened) opened(address); else first = address; });
const codeOf = error => /^[A-Z_]+(?::|$)/.test(error?.message ?? '') ? error.message.split(':')[0] : 'DESKTOP_OPERATION_FAILED';
// A walk asked for from a command line is not the app: it opens no window of the app, keeps nothing and goes,
// so it runs beside a SideFX already open instead of being turned away by its lock.
if (!process.env.SFX_DESKTOP_WALK && !app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  const [{ validateContract, contractLimit }, { importedSnapshot, snapshotLimit }, { exportable }] = await Promise.all(['contracts.mjs', 'project-model.mjs', 'drafts.mjs'].map(place));
  const identity = await createIdentity(platformRoot(), app.getPath('userData'), safeStorage, { loopbackEndpoint });
  if (endpointArg) identity.connect(endpointArg.slice(11));
  // A read waits for the session's verification (below) before it passes through: ready is set once verify is.
  let ready = async () => {};
  const host = await startDesktopHost({ platform: platformRoot(), getConnection: identity.connection, ready: () => ready(), request: identity.transport });
  const preferences = createPreferences(path.join(app.getPath('userData'), 'preferences.json'));
  const shellData = async rel => JSON.parse(await readFile(path.join(platformRoot(), 'live-circuit/circuit/shell/data', rel), 'utf8'));
  const nav = await shellData('navigation.json'), frame = await shellData('shells/desktop.json');
  const home = nav.places.find(p => p.id === nav.product.home).address;
  const isolated = session.fromPartition(`sidefx-${process.pid}`);
  isolated.setPermissionRequestHandler((wc, permission, callback, details) => callback(permits(host.origin, wc?.getURL(), permission, details.requestingUrl)));
  isolated.setPermissionCheckHandler((wc, permission, requestingOrigin) => permits(host.origin, wc?.getURL(), permission, requestingOrigin));
  // A file a page makes (run evidence, an estate playback export, a PDF) is saved where the reader chooses, through
  // the native save dialog; SFX_DESKTOP_DOWNLOADS names a folder that takes it without one. Nothing else downloads.
  isolated.on('will-download', (event, item) => {
    if (!savesDownload(host.origin, item.getURL())) return event.preventDefault();
    const name = path.basename(item.getFilename());
    if (process.env.SFX_DESKTOP_DOWNLOADS) item.setSavePath(path.join(process.env.SFX_DESKTOP_DOWNLOADS, name));
    else item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), name) });
  });
  // The screen capture the frontend kernel's `capture` host asks for (live-circuit/circuit/kernel/js/capture.js). The operating system's own
  // picker asks the person which screen or window, so the client chooses nothing and names no source: a request from anywhere but one of our
  // own pages is refused, and so is audio. What is captured stays in the page that asked; nothing of it crosses this bridge.
  isolated.setDisplayMediaRequestHandler((request, callback) => {
    if (!capturesScreen(host.origin, request.frame?.url)) return callback({});
    callback({ useSystemPicker: true, audio: false });
  }, { useSystemPicker: true });
  await isolated.cookies.set(host.cookie);
  // Packaged pages and same-origin services only. The pages are trusted packaged code; hosted executable UI would
  // require a separate origin/native boundary before it could be enabled.
  isolated.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith(host.origin + '/') }));

  // ------------------------------------------------------------------------------------------- windows at addresses
  const windows = new Set();
  // The windows a walk opened on one of our own pages. They are not the app's — they are kept out of `windows`, so
  // nothing is broadcast to them and no menu command reaches them — but a page of ours has to be able to ask who the
  // person is, or it draws its sign-in sheet at a walk that is already signed in.
  const walked = new Set();
  let quitting = false;
  const broadcast = (channel, value) => { for (const w of windows) if (!w.isDestroyed()) w.webContents.send(channel, value); };
  const latest = () => BrowserWindow.getFocusedWindow() ?? [...windows].at(-1) ?? null;
  const show = w => { if (w.isMinimized()) w.restore(); w.show(); w.focus(); };
  function open(address = home) {
    const w = new BrowserWindow({ width: 1600, height: 1000, minWidth: 1000, minHeight: 680, title: 'SideFX',
      backgroundColor: '#06111f', icon: path.join(desktopRoot, 'resources/sidefx.png'), show: false,
      webPreferences: { preload: path.join(desktopRoot, 'src/preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, session: isolated } });
    windows.add(w);
    w.on('closed', () => windows.delete(w));
    // On macOS the last window hides on ⌘W and keeps its page; the Dock brings it back. ⌘Q really quits.
    if (process.platform === 'darwin') w.on('close', event => { if (!quitting && windows.size === 1) { event.preventDefault(); w.hide(); } });
    // A page that opens another of the app's pages opens it in a new window; nothing else opens.
    w.webContents.setWindowOpenHandler(({ url }) => { if (pageAllowed(host.origin, url)) { const u = new URL(url); open(u.pathname + u.search); } return { action: 'deny' }; });
    w.webContents.on('will-navigate', (event, url) => { if (!pageAllowed(host.origin, url)) event.preventDefault(); });
    w.webContents.on('will-frame-navigate', event => { if (!event.url.startsWith(host.origin + '/')) event.preventDefault(); });
    w.webContents.on('will-attach-webview', event => event.preventDefault());
    w.once('ready-to-show', () => w.show());
    void w.loadURL(host.origin + address);
    return w;
  }

  // ---------------------------------------------------------------------------------- a browser for a walk
  // A page of ours, or a command line, asks for a page to be opened, listed, pressed, typed into, read, photographed and
  // closed, in a window of the walk's own. The page that asked is never touched and nothing is kept.
  const browser = await browserWindows({ host, isolated, walked });

  // ------------------------------------------------------------------------------------------- the bridge
  const handle = (name, fn) => ipcMain.handle(`desktop:${name}`, async (event, arg) => {
    const w = BrowserWindow.fromWebContents(event.sender);
    const allowed = !!w && (windows.has(w) || (walked.has(w) && walkedMayAsk(name, arg)));
    if (!allowed || event.senderFrame !== event.sender.mainFrame || !pageAllowed(host.origin, event.senderFrame.url)) throw new Error('NATIVE_CALLER_REJECTED');
    try { return { ok: true, value: await fn(arg, w) }; }
    catch (error) { return { ok: false, error: codeOf(error) }; }
  });
  // The session: verified once against the workspace before any page reads through it, and again after each change.
  // A session verified for another principal is another person's: every window loads its page again under it.
  let verified = false, refused = null, verifying = null, sessionApi = null;
  const changed = principalWatch();
  const verify = () => verifying ??= identity.verify().then(value => {
    verified = true; refused = null; sessionApi = value?.sessionApi ?? null;
    if (changed(identity.status().principalId ?? null)) for (const w of windows) if (!w.isDestroyed()) w.webContents.reload();
  }, error => { verified = false; refused = codeOf(error); })
    .finally(() => { verifying = null; });
  identity.onInvalidated(state => { verified = false; refused = state.reason; broadcast('desktop:session-required', state); });
  ready = async () => { if (!verified && identity.status().state === 'session-available') await verify(); };
  const status = async () => {
    await ready();
    const s = identity.status();
    return { ...s, verified, ...(verified ? { sessionApi } : { reason: refused ?? s.reason }), release: app.getVersion() };
  };
  handle('status', status);
  handle('connect', value => { if (typeof value !== 'string' || value.length > 2048) throw new Error('ENDPOINT_INVALID'); identity.connect(value); return status(); });
  handle('verify', async () => { await verify(); if (!verified) throw new Error(refused ?? 'SESSION_VERIFICATION_REQUIRED'); return status(); });
  handle('login', async credentials => { await identity.login(credentials); await verify(); if (!verified) throw new Error(refused ?? 'SESSION_VERIFICATION_REQUIRED'); return status(); });
  handle('logout', async () => { verified = false; refused = 'LOGIN_REQUIRED'; return identity.logout(); });
  handle('preference', ({ key, value } = {}) => value === undefined ? preferences.get(key) : preferences.set(key, value).then(() => value));
  handle('browser', browser);
  handle('open-tab', href => {
    const url = new URL(String(href), host.origin);
    if (!pageAllowed(host.origin, url.href)) throw new Error('ADDRESS_INVALID');
    open(url.pathname + url.search); return true;
  });
  handle('import-contract', async (_arg, w) => {
    const result = await dialog.showOpenDialog(w, { title: 'Open provider configuration contract', properties: ['openFile'], filters: [{ name: 'JSON contract', extensions: ['json'] }] });
    if (result.canceled) return null;
    if ((await stat(result.filePaths[0])).size > contractLimit) throw new Error('CONTRACT_TOO_LARGE');
    const contract = JSON.parse(await readFile(result.filePaths[0], 'utf8')); validateContract(contract); return contract;
  });
  handle('import-projects', async (_arg, w) => {
    const result=await dialog.showOpenDialog(w,{title:'Open project tracker snapshot',properties:['openFile'],filters:[{name:'Tracker export',extensions:['json','tsv','txt']}]});
    if(result.canceled)return null;
    const file=result.filePaths[0];if((await stat(file)).size>snapshotLimit)throw new Error('PROJECT_IMPORT_TOO_LARGE');
    return importedSnapshot(await readFile(file,'utf8'),path.basename(file));
  });
  handle('export-draft', async (draft, w) => {
    const data = exportable(draft);
    const result = await dialog.showSaveDialog(w, { title: 'Export local draft', defaultPath: 'sidefx-draft.json', filters: [{ name: 'JSON draft', extensions: ['json'] }] });
    if (result.canceled) return null;
    await writeFile(result.filePath, data, { mode: 0o600 }); return { saved: true };
  });

  // ------------------------------------------------------------------------------------------- the application menu
  // A command or place the person picks runs in the page of the window in front, as the shell runs it. Back and Forward
  // move the window's own history, so they act while a page is still opening.
  const history = { back: h => h.canGoBack() && h.goBack(), forward: h => h.canGoForward() && h.goForward() };
  const command = id => {
    const w = latest();
    if (!w || !windows.has(w) || w.isDestroyed()) return;
    if (history[id]) history[id](w.webContents.navigationHistory); else w.webContents.send('desktop:command', id);
  };
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate(nav, frame, { mac: process.platform === 'darwin', command })));

  // A walk asked for from the command line (sfx walk) is the whole of this launch: no window of the app is opened,
  // the walk happens in the window the walk opens for itself, its answer is written out as it stands, and the app
  // goes. It is the same walkPage the page's host delegates to, so the command line and the app answer alike.
  if (process.env.SFX_DESKTOP_WALK) {
    // The app is a window program, and on Windows a window program has no console to write to, so the walk's answer
    // goes to the file the command line named and the command line prints it. Nothing else is written anywhere.
    const out = process.env.SFX_DESKTOP_WALK_OUT;
    // The walk closes the window it opened, and with no window of the app open, the app would otherwise be gone
    // before it had answered. It stays until the answer is written, and then goes by its own hand.
    app.on('window-all-closed', () => {});
    const answer = async () => {
      let asked;
      try { asked = JSON.parse(Buffer.from(process.env.SFX_DESKTOP_WALK ?? '', 'base64').toString('utf8')); }
      catch { return { status: 'UNAVAILABLE', code: 'WALK_REQUEST_NOT_READ' }; }
      return await walkAsked(asked, browser).catch(error => ({ status: 'UNAVAILABLE', code: 'WALK_REQUEST_NOT_READ', says: error.message }));
    };
    const answered = await answer();
    if (out) writeFileSync(out, JSON.stringify(answered));
    quitting = true; identity.dispose(); await host.close().catch(() => {});
    app.exit(answered.status === 'WALKED' ? 0 : 1);
    return;
  }

  opened = address => open(address);
  app.on('second-instance', (_event, argv) => { const address = linked(argv); if (address) open(address); else { const w = latest(); if (w) show(w); else open(home); } });
  app.on('activate', () => { const w = latest(); if (w) show(w); else open(home); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', () => { quitting = true; identity.dispose(); void host.close(); });
  open(first ?? home);
}).catch(error => {
  console.error('DESKTOP_START_FAILED', error.message);
  // A walk asked for from a command line is answered even when the app could not start, so the person is told why.
  const out = process.env.SFX_DESKTOP_WALK && process.env.SFX_DESKTOP_WALK_OUT;
  if (out) try { writeFileSync(out, JSON.stringify({ status: 'UNAVAILABLE', code: 'DESKTOP_START_FAILED', says: codeOf(error) })); } catch { /* nothing more can be said */ }
  app.quit();
});
