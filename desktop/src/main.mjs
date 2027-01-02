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
import { permits, savesDownload } from './permissions.mjs';
import { principalWatch } from './principal-watch.mjs';
import { menuTemplate } from './menu.mjs';
import { addressOfLink, pageAllowed, walkAllowed, walkedMayAsk, ofTheHost } from './addresses.mjs';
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

  // ---------------------------------------------------------------------------------- a walk of another of its pages
  // A page asks for another page of this application to be opened and walked: each control pressed, field filled, file
  // read and picture taken in the order they are named, and the controls the screen then offers and the words it shows
  // read back after each. The window is the walk's own and it closes it — `desktop` shows it where the person watches,
  // `fresh` renders it off the screen where nobody does. The page that asked is never touched and nothing is kept.
  // The steps are made by the frontend kernel's own rule, so the walk is the same one wherever it happens: a page of
  // ours reads it from the module it is served, and a page that is not ours — which can import nothing of ours, since
  // an import of ours would reach that site's own address and find nothing — is given that same module's text, which
  // imports nothing itself for exactly this reason.
  const WALKING = '/circuit/kernel/js/walking.js';
  let walkingText = null;
  const walkingRule = async () => walkingText ??=
    (await readFile(path.join(platformRoot(), 'live-circuit/circuit/kernel/js/walking.js'), 'utf8')).replace(/^export /gm, '');
  const nowhere = code => ({ answered: false, ready: false, at: null, opened: null, steps: [], code, ranIn: null });
  // A walk is the work a person would do in a browser, so its address is any address. A page that is not ours is
  // walked in a session made for that walk and thrown away with it: no preload, so the bridge is not in it; no cookie
  // of ours, which is set on `isolated` alone; nothing downloaded, no permission granted, and every request that would
  // reach this application cancelled. The walk reads that page and presses it, reaches nothing of ours, and leaves
  // nothing behind.
  let walks = 0;
  async function walkPage(q) {
    let url;
    try { url = new URL(String(q?.address ?? ''), host.origin); } catch { return nowhere('WALK_PAGE_NOT_REACHED'); }
    if (!walkAllowed(host.origin, url.href)) return nowhere('WALK_PAGE_NOT_REACHED');
    const ours = pageAllowed(host.origin, url.href);
    const wants = q?.browser ?? 'mine';
    if (!['mine', 'fresh', 'desktop'].includes(wants)) return nowhere('WALK_BROWSER_NOT_REALIZED');
    const settle = Math.min(Math.max(Math.trunc(Number(q?.settle)) || 1, 1), 180) * 1000;
    const presses = Array.isArray(q?.presses) ? q.presses.slice(0, 32) : [];
    const watched = wants !== 'fresh';
    const outside = ours ? null : session.fromPartition(`sidefx-walk-${process.pid}-${++walks}`, { cache: false });
    if (outside) {
      outside.setPermissionRequestHandler((wc, permission, callback) => callback(false));
      outside.setPermissionCheckHandler(() => false);
      outside.on('will-download', event => event.preventDefault());
      outside.webRequest.onBeforeRequest((details, callback) => callback({ cancel: ofTheHost(host.origin, details.url) }));
    }
    // The walked window is not one of the app's: it is never added to `windows`, so nothing is broadcast to it and
    // no menu command reaches it. A page of ours is kept in `walked` instead, which the bridge answers reads for and
    // nothing else, so it draws itself as the person it is and still cannot act as them or ask for a walk of its own.
    const w = new BrowserWindow({ width: 1440, height: 900, show: false, title: 'SideFX', backgroundColor: '#06111f',
      icon: path.join(desktopRoot, 'resources/sidefx.png'),
      webPreferences: { ...(ours ? { preload: path.join(desktopRoot, 'src/preload.cjs') } : {}),
        contextIsolation: true, sandbox: true,
        nodeIntegration: false, webSecurity: true, session: ours ? isolated : outside, offscreen: !watched } });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    if (ours) { walked.add(w); w.on('closed', () => walked.delete(w)); }
    // Where it may go from here: one of our pages stays among our pages, and a page that is not ours may follow its
    // own links, because a walk presses what a person would — but never into this application.
    w.webContents.on('will-navigate', (event, to) => {
      if (ours ? !pageAllowed(host.origin, to) : !(walkAllowed(host.origin, to) && !ofTheHost(host.origin, to))) event.preventDefault();
    });
    const rest = ms => new Promise(resolve => setTimeout(resolve, ms));
    const run = js => w.webContents.executeJavaScript(js, true);
    const inKernel = async call => ours ? run(`import(${JSON.stringify(WALKING)}).then(m => m.${call})`)
      : run(`(async () => { ${await walkingRule()}\n return await (${call}); })()`);
    const at = () => w.webContents.getURL();
    const offering = () => inKernel('walkOffering(document)');
    try {
      await w.loadURL(url.href);
      if (watched) w.show();
      await rest(settle);
      // Nothing is pressed before the control that says the screen is up is there, so no press lands on the wrong page.
      const up = await inKernel(`walkUp(document, ${JSON.stringify(String(q?.ready ?? ''))}, ${settle * 4})`);
      if (!up) return { answered: true, ready: false, at: at(), opened: await offering(), steps: [], code: null, ranIn: wants };
      const opened = await offering(), steps = [];
      for (const press of presses) {
        const step = await inKernel(`walkStep(document, ${JSON.stringify(press)})`);
        if (step.does === 'picture') {
          // Only whoever opened the window can photograph it. It comes back in the answer and is kept nowhere.
          const shot = await w.webContents.capturePage();
          const picture = shot.isEmpty() ? null : shot.toPNG().toString('base64');
          if (picture) { step.picture = picture; step.offered = true; delete step.says; }
          step.done = !!picture;
        }
        if (step.offered) await rest(settle);
        Object.assign(step, { at: at() }, await offering());
        steps.push(step);
        // A step that did not do what was asked stops the walk, so no effect follows it.
        if (!step.done) break;
      }
      return { answered: true, ready: true, at: at(), opened, steps, code: null, ranIn: wants };
    } catch {
      return nowhere('WALK_PAGE_NOT_REACHED');
    } finally {
      // The walk keeps nothing, and its window outlives it by nothing.
      walked.delete(w);
      if (!w.isDestroyed()) w.destroy();
      // A page that was not ours leaves no storage, no cache and no cookie: its session is emptied and dropped with it.
      if (outside) await outside.clearStorageData().catch(() => {});
    }
  }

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
  handle('walk', walkPage);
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
      catch { return nowhere('WALK_REQUEST_NOT_READ'); }
      return await walkPage(asked).catch(error => ({ ...nowhere('WALK_PAGE_NOT_REACHED'), says: codeOf(error) }));
    };
    const answered = await answer();
    if (out) writeFileSync(out, JSON.stringify(answered));
    quitting = true; identity.dispose(); await host.close().catch(() => {});
    app.exit(answered?.answered ? 0 : 1);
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
  if (out) try { writeFileSync(out, JSON.stringify({ answered: false, ready: false, at: null, opened: null, steps: [], code: 'DESKTOP_START_FAILED', ranIn: null, says: codeOf(error) })); } catch { /* nothing more can be said */ }
  app.quit();
});
