// A visible client signed in with the saved `sfx login` session for api-staging, for the Project code checks a person watches:
// the desktop app from this checkout, this checkout's web image on its gateway, or the deployed web app.
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, _electron as electron } from '../../../desktop/node_modules/playwright/index.mjs';
import { sessionStore } from '../../../clients/api/session-store.mjs';
import { webClient } from '../../coverage/clients.mjs';

const root = new URL('../../../', import.meta.url);
const API = 'https://api-staging.sidefx.io';

/** The saved session's token for api-staging; refused when the saved session is for another endpoint or there is none. */
export function stagingToken() {
  const store = sessionStore(), { endpoint } = store.selected();
  if (endpoint !== API) throw new Error(`The saved sfx login session is for ${endpoint}, not ${API}`);
  const token = store.read(endpoint)?.token;
  if (!token) throw new Error('No saved sfx login session: run sfx login first');
  return token;
}

/**
 * The page in a visible client, signed in: how to resize and close it, and (on the desktop) the folder its downloads are saved in.
 * @param {'web' | 'desktop'} client @param {string | undefined} given `local`, a web origin, or none for sidefx-web-staging
 * @param {string} token @param {string} name the check's name, for the desktop's fresh profile
 */
export async function openClient(client, given, token, name) {
  if (client === 'desktop') {
    const base = { ...process.env }; delete base.ELECTRON_RUN_AS_NODE; delete base.ELECTRON_DISABLE_SANDBOX;
    const profile = await mkdtemp(join(tmpdir(), `sfx-${name}-`)), saved = join(profile, 'downloads');
    await mkdir(saved);
    const app = await electron.launch({ args: [new URL('desktop/', root).pathname.replace(/^\/([A-Za-z]:)/, '$1')], env: { ...base, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: saved }, chromiumSandbox: true, timeout: 60000 });
    const page = await app.firstWindow();
    await page.waitForURL((u) => u.protocol === 'http:', { waitUntil: 'load', timeout: 60000 });
    const resize = async (/** @type {number} */ width, /** @type {number} */ height) => {
      await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height), { width, height });
      await page.waitForFunction((s) => innerWidth === s.width && innerHeight === s.height, { width, height }, { timeout: 5000 }).catch(() => {});
    };
    await resize(1440, 900);
    return { page, origin: new URL(page.url()).origin, source: 'desktop from this checkout', resize, saved, close: async () => { await app.close(); await rm(profile, { recursive: true, force: true }); } };
  }
  if (given === 'local') {
    const web = await webClient({ headless: false, session: token });
    await web.size(1440, 900);
    return { page: web.page, origin: web.origin, source: `this checkout's web image at ${web.origin}, against api-staging`, resize: web.size, saved: null, close: web.close };
  }
  const origin = given ?? 'https://sidefx-web-staging.azurewebsites.net';
  const browser = await chromium.launch({ headless: false }).catch(() => chromium.launch({ headless: false, channel: 'chrome' }));
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: '__Host-sfx-session', value: token, url: origin + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const release = await fetch(origin + '/healthz').then((r) => r.json()).then((h) => String(h.release ?? 'unknown').slice(0, 8), () => 'unknown');
  const page = await context.newPage();
  return { page, origin, source: `${origin} release ${release}`, resize: (/** @type {number} */ width, /** @type {number} */ height) => page.setViewportSize({ width, height }), saved: null, close: () => browser.close() };
}

/**
 * The person's path to a project's code: Coding agent › Frontend kernel › Project code, then the project's code in the shell's list, the
 * first of its links a person can press where it stands (a group's code link can be drawn clipped while the group is folded).
 * @param {any} page @param {string} origin @param {string} project
 */
export async function openProject(page, origin, project) {
  await page.goto(`${origin}/circuit/agent?frontend=project`);
  const links = page.locator(`a[href*="project=${project}"]`);
  await links.first().waitFor({ state: 'attached', timeout: 60000 });
  const reach = await links.evaluateAll((/** @type {HTMLAnchorElement[]} */ as) => as.findIndex((a) => { const b = a.getBoundingClientRect(), e = b.width && b.height ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null; return !!e && a.contains(e); }));
  if (reach < 0) throw new Error('The project is listed but none of its links can be pressed');
  await links.nth(reach).click();
}
