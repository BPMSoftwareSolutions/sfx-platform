// Measure Foundry's Estate opening and List press against staging, in a visible signed-in window: deployed web in Chrome, or
// with --desktop this checkout's desktop app on its own staging session and a fresh profile.
// GET only: every other method is refused here, so no run is admitted and nothing is written.
// node --import ./tools/frontend-kernel/register.mjs tools/foundry/open.mjs [--desktop] [--org BPMSoftwareSolutions] [--origin https://...]
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { sessionStore } from '../../clients/api/session-store.mjs';

const arg = (name, fallback) => { const at = process.argv.indexOf(name); return at > 0 ? process.argv[at + 1] : fallback; };

async function web(origin) {
  const store = sessionStore(), token = store.read(store.selected().endpoint)?.token;
  if (!token) throw Error('A signed-in staging session is required.');
  const { chromium } = await import('../../desktop/node_modules/playwright/index.mjs');
  const browser = await chromium.launch({ headless: false, channel: 'chrome' }).catch(() => chromium.launch({ headless: false }));
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 }, serviceWorkers: 'block' });
  await context.addCookies([{ name: '__Host-sfx-session', value: token, url: origin + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  return { origin, page: await context.newPage(), close: () => browser.close() };
}

// The desktop reads the person's own session store (clients/api/session-store.mjs); only its window profile is fresh.
async function desktop() {
  const { _electron: electron } = await import('../../desktop/node_modules/playwright/index.mjs');
  const { desktopRoot } = await import('../../desktop/src/paths.mjs');
  const profile = mkdtempSync(path.join(tmpdir(), 'sfx-foundry-desktop-'));
  const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: profile };
  for (const k of ['ELECTRON_RUN_AS_NODE', 'ELECTRON_DISABLE_SANDBOX', 'SFX_API_ENDPOINT']) delete env[k];
  const app = await electron.launch({ args: [desktopRoot], env, chromiumSandbox: true, timeout: 60000 });
  const page = await app.firstWindow();
  await page.waitForURL(u => u.protocol === 'http:', { waitUntil: 'load' });
  return { origin: new URL(page.url()).origin, page, close: async () => { await app.close(); rmSync(profile, { recursive: true, force: true }); } };
}

export async function measure({ origin = 'https://sidefx-web-staging.azurewebsites.net', org = 'BPMSoftwareSolutions', wait = 240000, app = 'web' } = {}) {
  assert.equal(sessionStore().selected().endpoint, 'https://api-staging.sidefx.io');
  const C = app === 'desktop' ? await desktop() : await web(origin);
  origin = C.origin;
  const { page } = C;
  try {
    const refused = [], errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const r = route.request();
      if (!['GET', 'HEAD'].includes(r.method())) { refused.push(r.method() + ' ' + new URL(r.url()).pathname); return route.abort(); }
      return route.continue();
    });
    await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
    const nav = await page.goto(origin + '/circuit/estate-foundry', { waitUntil: 'commit' });
    assert.ok(nav?.ok(), 'Navigation failed');
    const revision = await nav.headerValue('x-sfx-frontend-revision');
    const connect = page.locator('[data-t="connect"]');
    await connect.waitFor({ timeout: 60000 });
    const drawn = await page.evaluate(() => Math.ceil(performance.now()));
    // The page's own files by folder: how many, and when the first started and the last ended.
    const files = await page.evaluate(() => {
      const areas = {};
      for (const e of performance.getEntriesByType('resource')) {
        const path = new URL(e.name).pathname;
        if (!path.startsWith('/circuit/')) continue;
        const row = areas[path.split('/').slice(2, -1).join('/') || '.'] ??= { files: 0, first: Infinity, last: 0 };
        row.files++; row.first = Math.min(row.first, Math.floor(e.startTime)); row.last = Math.max(row.last, Math.ceil(e.responseEnd));
      }
      return areas;
    });
    await connect.click();
    const field = page.locator('[data-form="organization"]');
    await field.fill(org);
    const list = page.locator('[data-t="public"]');
    const pressed = await page.evaluate(() => performance.now());
    await list.click();
    // The circuit replaces the form immediately. Only the notice after the
    // index check or refused admission ends this read-only measurement.
    await page.locator('.fy-grant [role="status"]').waitFor({ timeout: wait });
    const answered = await page.evaluate(() => performance.now());
    const notice = await page.evaluate(() => document.querySelector('.fy-grant [role="status"]')?.textContent?.trim() ?? null);
    const reads = await page.evaluate(at => performance.getEntriesByType('resource')
      .filter(e => e.startTime >= at && !new URL(e.name).pathname.startsWith('/circuit/'))
      .map(e => ({ path: new URL(e.name).pathname, ms: Math.ceil(e.duration), bytes: e.encodedBodySize, decoded: e.decodedBodySize })), pressed);
    const result = { start: new Date().toISOString(), app, origin, revision, drawnMs: drawn,
      circuitFiles: Object.values(files).reduce((n, r) => n + r.files, 0), areas: files,
      listMs: Math.ceil(answered - pressed), notice, reads, refused, errors };
    console.log(JSON.stringify(result, null, 2));
    return result;
  } finally { await C.close(); }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await measure({ origin: arg('--origin'), org: arg('--org'), app: process.argv.includes('--desktop') ? 'desktop' : 'web' });
