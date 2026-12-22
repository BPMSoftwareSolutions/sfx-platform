// @ts-check
/** Both packaged clients, using a local test session unless a check passes the saved one. No design or workspace data is supplied here. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import https from 'node:https';
import { tmpdir } from 'node:os';
import path from 'node:path';
const { chromium, _electron: electron } = await import('../../desktop/node_modules/playwright/index.mjs');

const SESSION = { sessionId: '22222222-2222-4222-8222-222222222222', principalId: '11111111-1111-4111-8111-111111111111' };

/**
 * The web app: this checkout's image (deploy/frontend/prepare.mjs) served by its own gateway over local HTTPS, its session check answered as a
 * verified session. Given `session`, the saved `sfx login` session's token, the gateway instead forwards to api-staging as the deployed app
 * does, signed in as that person, so a read-only check can see this checkout against published reads before it deploys.
 */
// SFX_SHOW_BROWSER=1 opens the window, so a person can watch any check that drives the page.
export async function webClient({ headless = process.env.SFX_SHOW_BROWSER !== '1', session = /** @type {string | null} */ (null) } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'sfx-capture-web-'));
  const { prepare } = await import('../../deploy/frontend/prepare.mjs');
  await prepare(path.join(dir, 'image'));
  const openssl = ['openssl', 'C:/Program Files/Git/usr/bin/openssl.exe', 'C:/Program Files/Git/mingw64/bin/openssl.exe'].find((x) => { try { execFileSync(x, ['version'], { stdio: 'ignore' }); return true; } catch { return false; } });
  if (!openssl) throw new Error('openssl is needed to serve the web app over local HTTPS');
  const key = path.join(dir, 'key.pem'), cert = path.join(dir, 'cert.pem');
  execFileSync(openssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=127.0.0.1'], { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
  /** @type {any} */
  let handler = null;
  const server = https.createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => handler(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', () => r(undefined)));
  const origin = `https://127.0.0.1:${/** @type {any} */ (server.address()).port}`;
  const { gateway } = await import('../../deploy/frontend/gateway.mjs');
  // The gateway's one upstream call the capture answers: the session, verified. Anything else it would forward is held, never sent.
  const request = async (/** @type {string} */ url, /** @type {any} */ init) => (new URL(url).pathname === '/sfx/v1/session' && (init?.method ?? 'GET') === 'GET'
    ? Response.json({ ...SESSION, expiresAt: new Date(Date.now() + 3600000).toISOString() })
    : new Promise(() => {}));
  handler = gateway({ origin, assets: path.join(dir, 'image', 'public'), ...(session ? {} : { request }) }).listeners('request')[0];
  const browser = await chromium.launch({ headless }).catch(() => chromium.launch({ headless, channel: 'chrome' }));
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: headless ? { width: 1600, height: 1000 } : null });
  await context.addCookies([{ name: '__Host-sfx-session', value: session ?? `${'A'.repeat(43)}=`, url: `${origin}/`, secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const page = await context.newPage();
  return {
    name: 'web', origin, context, page,
    size: async (/** @type {number} */ width, /** @type {number} */ height) => page.setViewportSize({ width, height }),
    theme: async (/** @type {string} */ t) => page.evaluate((x) => localStorage.setItem('sfx.theme', x), t),
    close: async () => { await browser.close(); server.close(); rmSync(dir, { recursive: true, force: true }); },
  };
}

/** The desktop app from this checkout, in sandboxed Electron, its session answered as a verified one (desktop/test/session-fixture.mjs). */
export async function desktopClient() {
  const { desktopRoot } = await import('../../desktop/src/paths.mjs');
  const { verifiedSession, chooseTheme } = await import('../../desktop/test/session-fixture.mjs');
  const profile = mkdtempSync(path.join(tmpdir(), 'sfx-capture-desktop-'));
  const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: profile, SFX_SESSION_HOME: path.join(profile, 'empty'), SFX_API_CONFIG: path.join(profile, 'empty.json') };
  for (const k of ['ELECTRON_RUN_AS_NODE', 'ELECTRON_DISABLE_SANDBOX', 'SFX_API_ENDPOINT']) delete env[k];
  const app = await electron.launch({ args: [desktopRoot], env, chromiumSandbox: true, timeout: 60000 });
  const page = await app.firstWindow();
  await page.waitForURL((u) => u.protocol === 'http:', { waitUntil: 'load' });
  await verifiedSession(app);
  return {
    name: 'desktop', origin: new URL(page.url()).origin, context: app.context(), page,
    size: async (/** @type {number} */ width, /** @type {number} */ height) => {
      // Set the content bounds of the capture window itself. A maximized
      // BrowserWindow ignores setContentSize, even when the request succeeds.
      const window = await app.browserWindow(page);
      try {
        await window.evaluate((w, s) => {
          if (w.isMaximized()) w.unmaximize();
          w.setMaximizable(false);
          w.setContentSize(s.width, s.height);
        }, { width, height });
      } finally { await window.dispose(); }
      await page.waitForFunction((s) => innerWidth === s.width && innerHeight === s.height, { width, height }, { timeout: 5000 });
    },
    theme: async (/** @type {string} */ t) => { await chooseTheme(page, t); await page.evaluate((x) => localStorage.setItem('sfx.theme', x), t); },
    close: async () => { await app.close(); rmSync(profile, { recursive: true, force: true }); },
  };
}
