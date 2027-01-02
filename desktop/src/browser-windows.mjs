// The desktop's browser: the primitives of live-circuit/circuit/kernel/js/browser.js, each in a window this app opens.
// It opens any page, one of ours or any on the web, and photographs it. Which control a step uses, and whether the step
// was made, is decided by the circuit of walk-one-step.feature, which asks for these. Nothing here decides either.
import { BrowserWindow, session } from 'electron';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { desktopRoot, platformRoot } from './paths.mjs';
import { ofTheHost, pageAllowed, walkAllowed } from './addresses.mjs';

const circuit = path.join(platformRoot(), 'live-circuit/circuit');
const module = name => import(pathToFileURL(path.join(circuit, name)).href);
/** The world the primitives run in: the page's own elements, and none of the page's own script. */
const WORLD = 1017;
/** A page a walk left open is closed after this long with nothing asked of it. */
const IDLE = 120_000;

/** @param {{ host: { origin: string }, isolated: Electron.Session, walked: Set<BrowserWindow> }} app */
export async function browserWindows({ host, isolated, walked }) {
  const { drive } = await module('kernel/js/browser.js');
  // The module imports nothing, so a page of any origin can be given its text.
  const text = (await readFile(path.join(circuit, 'kernel/js/browser.js'), 'utf8')).replace(/^export /gm, '');
  const open = new Map();
  let made = 0;

  /** The session a page is opened in. A page that isn't ours has one made for it and emptied with it: no cookie of ours, nothing
   *  downloaded, no permission granted, and every request that would reach this application cancelled. */
  function outsideSession() {
    const outside = session.fromPartition(`sidefx-walk-${process.pid}-${++made}`, { cache: false });
    outside.setPermissionRequestHandler((wc, permission, callback) => callback(false));
    outside.setPermissionCheckHandler(() => false);
    outside.on('will-download', event => event.preventDefault());
    outside.webRequest.onBeforeRequest((details, callback) => callback({ cancel: ofTheHost(host.origin, details.url) }));
    return outside;
  }

  async function opened(q, address) {
    let url;
    try { url = new URL(address, host.origin); } catch { return { code: 'PAGE_NOT_REACHED' }; }
    if (!walkAllowed(host.origin, url.href)) return { code: 'PAGE_NOT_REACHED' };
    const ours = pageAllowed(host.origin, url.href), watched = q.browser !== 'fresh', outside = ours ? null : outsideSession();
    // The walk's window is not one of the app's: nothing is broadcast to it and no menu command reaches it. A page of ours is kept in
    // `walked`, which the bridge answers reads for and nothing else, so it draws itself as the person it is and can't act as them.
    const w = new BrowserWindow({ width: 1440, height: 900, show: false, title: 'SideFX', backgroundColor: '#06111f',
      icon: path.join(desktopRoot, 'resources/sidefx.png'),
      webPreferences: { ...(ours ? { preload: path.join(desktopRoot, 'src/preload.cjs') } : {}), contextIsolation: true, sandbox: true,
        nodeIntegration: false, webSecurity: true, session: ours ? isolated : outside, offscreen: !watched } });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    // A page of ours stays among our pages. Any other may follow its own links, but never into this application.
    w.webContents.on('will-navigate', (event, to) => {
      if (ours ? !pageAllowed(host.origin, to) : !(walkAllowed(host.origin, to) && !ofTheHost(host.origin, to))) event.preventDefault();
    });
    let idle;
    const page = {
      used() { clearTimeout(idle); idle = setTimeout(() => void page.close(), IDLE); return page; },
      at: () => w.webContents.getURL(),
      ask(wants) {
        page.used();
        return w.webContents.executeJavaScriptInIsolatedWorld(WORLD, [{ code:
          `(globalThis.sfxBrowser ??= (() => { ${text}\n return { onPage, held: new Map() }; })()).onPage(document, ${JSON.stringify(wants)}, globalThis.sfxBrowser.held)` }], true);
      },
      // Only whoever opened the window can photograph it. The picture is in the answer and is kept nowhere.
      async photograph() {
        const shot = await w.webContents.capturePage();
        return shot.isEmpty() ? { code: 'NO_PICTURE' } : { picture: shot.toPNG().toString('base64') };
      },
      async close() {
        clearTimeout(idle);
        if (!w.isDestroyed()) w.destroy();
        return {};
      },
    };
    if (ours) walked.add(w);
    w.on('closed', () => {
      clearTimeout(idle); walked.delete(w);
      if (open.get(q.walk) === page) open.delete(q.walk);
      if (outside) void outside.clearStorageData().catch(() => {});
    });
    await open.get(q.walk)?.close();
    open.set(q.walk, page);
    try { await w.loadURL(url.href); } catch { await page.close(); return { code: 'PAGE_NOT_REACHED' }; }
    // Watched, and never taking the keyboard from what the person is typing.
    if (watched) w.showInactive();
    return page.used();
  }

  const doors = { has: name => ['mine', 'fresh', 'desktop'].includes(name), held: walk => open.get(walk)?.used() ?? null, open: opened };
  return q => drive(doors, q);
}

/** A whole walk asked for from a command line: the circuit of walk-a-page.feature, each of its steps made by that of walk-one-step.feature. */
export async function walkAsked(asked, browser) {
  const { openSej } = await module('kernel/js/open-sej.js');
  const [{ walkAPage }, { walkOneStep }] = await Promise.all(['walk-a-page', 'walk-one-step'].map(name => openSej(`agent/js/${name}.sej.json`)));
  return walkAPage(asked.address, asked.ready, asked.presses ?? [], asked.settle ?? 1, asked.browser ?? null, { 'walk-one-step': q =>
    walkOneStep(q.walk, q.browser, q.does, q.address, q.name, q.text, q.settle, { 'sfx-browser-port.v1': browser }) });
}
