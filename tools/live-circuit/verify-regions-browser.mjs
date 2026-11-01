// Exercise the shared Explorer with its data requests held, then refused.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { startAuthenticatedFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';

const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const browser = await chromium.launch({ headless: true, executablePath: process.env.SFX_BROWSER_EXECUTABLE });
let observer, releaseReads;
try {
  observer = await startAuthenticatedFixtureObserver();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.context().addCookies([{ name: '__Host-sfx-session', value: observer.session.token,
    domain: new URL(observer.base).hostname, path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const pending = new Promise(resolve => { releaseReads = resolve; });
  await page.route(/\/(api\/circuit\/v1\/|healthz|events)/, async route => {
    const request = route.request();
    requests.push({ path: new URL(request.url()).pathname, method: request.method() });
    await pending;
    if (new URL(request.url()).pathname === '/api/circuit/v1/session') return route.continue();
    await route.fulfill({ status: 503, json: { error: 'TEST_DATA_UNAVAILABLE' } });
  });
  await page.goto(observer.base + '/circuit/explorer?capability=say-hello-world', { waitUntil: 'domcontentloaded' });
  for (const selector of ['#region-header header', '#tree #picker', '#region-middle #circuit-frame',
    '#context #observe', '#region-footer footer']) await page.locator(selector).waitFor({ state: 'attached' });
  assert(await page.locator('#observe').isDisabled());
  await page.locator('#tab-run').focus();
  await page.keyboard.press('End');
  assert.equal(await page.locator('#tab-evidence').getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  await page.locator('#observe').waitFor({ state: 'visible' });
  releaseReads();
  await page.locator('#catalog-status').filter({ hasText: 'TEST_DATA_UNAVAILABLE' }).waitFor();
  await page.locator('#empty').filter({ hasText: 'TEST_DATA_UNAVAILABLE' }).waitFor();
  assert(await page.locator('#observe').isVisible());
  assert(await page.locator('#observe').isDisabled());
  assert(requests.some(request => request.path.endsWith('/scenario')));
  assert(requests.every(request => request.path !== '/api/circuit/v1/region' && request.method === 'GET'));
  await page.route('**/api/circuit/v1/capabilities', route => route.fulfill({ json: {
    capabilities: [{ capabilityId: 'retried-capability', namespaceId: 'fixture' }]
  } }));
  await page.getByRole('button', { name: 'Retry capability list' }).click();
  await page.locator('#capabilities option[value="retried-capability"]').waitFor({ state: 'attached' });
  assert(await page.locator('#catalog-status').isHidden());
  await page.route('**/api/circuit/v1/capabilities', route => route.fulfill({
    status: 401, json: { error: 'DESKTOP_SIGN_IN_REQUIRED' }
  }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#catalog-status').filter({ hasText: 'Sign in to your workspace' }).waitFor();
  assert(await page.locator('#observe').isDisabled());
  await page.route('**/api/circuit/v1/page?*', route => route.fulfill({ json: {
    layout: { regions: [{ regionId: 'server-chosen-pane' }] },
    sections: [{ sectionId: 'fixture-content', regionId: 'server-chosen-pane',
      component: { kind: 'text', version: 1 }, props: { role: 'paragraph', text: 'Declared content' } }]
  } }));
  await page.goto(observer.base + '/circuit/page.html');
  await page.locator('#page-root > #fixture-content').filter({ hasText: 'Declared content' }).waitFor();
  assert.equal(await page.locator('[data-region="server-chosen-pane"]').count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS: all Explorer panes mount before any data response, remain interactive after refusal, and never request region definitions.');
} finally {
  releaseReads?.();
  await browser.close();
  observer?.stop();
}
