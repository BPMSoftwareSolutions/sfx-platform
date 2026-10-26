import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const root = process.argv[2];
const { privateFixture } = await import(pathToFileURL(path.join(root, 'deploy/staging/common.mjs')));
const { chromium } = await import(pathToFileURL(path.join(root, 'desktop/node_modules/playwright/index.mjs')));
const fixture = await privateFixture();
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const events = [], started = Date.now();
const record = (kind, value = {}) => { const entry = { ms: Date.now() - started, kind, ...value }; events.push(entry); console.log(JSON.stringify(entry)); };
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', error => record('pageerror', { name: error.name }));
  const match = request => new URL(request.url()).pathname === '/api/circuit/v1/session';
  page.on('request', request => { if (match(request)) record('request', { method: request.method() }); });
  page.on('requestfailed', request => { if (match(request)) record('requestfailed', { method: request.method(), code: request.failure()?.errorText }); });
  page.on('response', response => { if (match(response.request())) record('response', { method: response.request().method(), status: response.status() }); });
  const health = await (await fetch(fixture.endpoint + '/healthz')).json();
  record('release', { release: health.release });
  await page.goto(fixture.endpoint + '/circuit/login');
  await page.locator('#identifier').fill(fixture.identifier);
  await page.locator('#password').fill(fixture.password + '-wrong');
  record('form', await page.locator('#sign-in').evaluate(form => ({ valid: form.checkValidity(), identifierPresent: !!form.querySelector('#identifier').value, passwordPresent: !!form.querySelector('#password').value, disabled: form.querySelector('#submit').disabled })));
  const response = page.waitForResponse(r => match(r.request()) && r.request().method() === 'POST', { timeout: 145000 });
  await page.locator('#submit').click();
  const rejected = await response;
  const body = await rejected.json();
  record('result', { status: rejected.status(), disposition: /^[A-Z_]+$/.test(body.disposition ?? '') ? body.disposition : null });
} catch (error) {
  record('failure', { name: error.name });
  process.exitCode = 1;
} finally {
  await browser.close();
  fs.writeFileSync(new URL('./live-sign-in-probe.json', import.meta.url), JSON.stringify(events, null, 2));
}
