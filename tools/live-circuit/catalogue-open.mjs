// One cold navigation of the deployed staging catalogue. No runs, saved browser
// state or response bodies in the report. Uses the same session as parity-record.
import { chromium } from '../../desktop/node_modules/playwright/index.mjs';
import { sessionStore } from '../../clients/api/session-store.mjs';

const web = 'https://sidefx-web-staging.azurewebsites.net', api = 'https://api-staging.sidefx.io';
const store = sessionStore();
if (store.selected().endpoint !== api) throw Error('Select the staging API before measuring its catalogue.');
const token = store.read(api)?.token;
if (!token) throw Error('A signed-in staging session is required.');
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
try {
  const context = await browser.newContext({ viewport: { width: 1760, height: 1100 }, serviceWorkers: 'block' });
  await context.addCookies([{ name: '__Host-sfx-session', value: token, url: web + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const page = await context.newPage();
  let blocked = 0, errors = 0;
  page.on('pageerror', () => errors++);
  await page.route('**/*', route => {
    if (['GET', 'HEAD'].includes(route.request().method())) return route.continue();
    blocked++;
    return route.abort();
  });
  await page.addInitScript(() => {
    const marks = window.catalogueTiming = {};
    const selectors = { controls: '[data-t="top:sql"]', generation: '[data-t^="gen:"]', commands: '[data-t^="command:"]' };
    new MutationObserver(() => {
      for (const [name, selector] of Object.entries(selectors)) {
        if (marks[name] == null && document.querySelector(selector)) marks[name] = Math.round(performance.now());
      }
    }).observe(document, { subtree: true, childList: true });
    performance.setResourceTimingBufferSize(1500);
  });
  const start = new Date().toISOString();
  const nav = await page.goto(web + '/circuit/api-catalogue', { waitUntil: 'commit' });
  if (!nav?.ok()) throw Error('Could not open the staging catalogue.');
  const revision = await nav.headerValue('x-sfx-frontend-revision');
  await page.waitForFunction(() => window.catalogueTiming?.commands, null, { timeout: 105000 }).catch(() => {});
  const result = await page.evaluate(() => {
    const reads = performance.getEntriesByType('resource').filter(e => new URL(e.name).pathname.startsWith('/workspace/'));
    const active = reads.find(e => new URL(e.name).pathname === '/workspace/host-catalog/active');
    return {
      readyMs: window.catalogueTiming,
      activeReadMs: active ? Math.round(active.duration) : null,
      activeStatus: active?.responseStatus,
      commands: document.querySelectorAll('[data-t^="command:"]').length,
      completedOutputs: reads.filter(e => new URL(e.name).pathname.endsWith('/output')).length,
    };
  });
  console.log(JSON.stringify({ start, revision, ...result, blocked, errors }, null, 2));
  if (blocked || errors || !result.commands || !result.activeReadMs || !result.readyMs?.controls) process.exitCode = 1;
} finally {
  await browser.close();
}
