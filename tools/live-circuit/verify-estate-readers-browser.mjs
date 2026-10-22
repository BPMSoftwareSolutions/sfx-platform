// Hosted application qualification. Only identity and SDA results are fixtures;
// no browser routes are intercepted and no application state is injected.
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { startIdentityFixture } from '../../live-circuit/circuit/identity-fixture.mjs';
import { startReaderApiFixture } from '../../live-circuit/circuit/estate-reader-fixture.mjs';
assert(process.env.SFX_BROWSER_TEST_MODULE, 'SFX_BROWSER_TEST_MODULE_REQUIRED');
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const output = path.resolve(process.argv[2] ?? 'artifacts/estate-web-readers'); await mkdir(output, { recursive: true });
const identity = await startIdentityFixture(), session = identity.issue(), api = await startReaderApiFixture();
const observer = await startFixtureObserver({ SFX_IDENTITY_ENDPOINT: identity.endpoint, SDA_API_ENDPOINT: api.endpoint, SDA_API_TOKEN: api.token });
let browser, page; const errors = [], writes = [], checks = [], screenshots = [];
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.SFX_BROWSER_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1500, height: 1100 }, reducedMotion: 'reduce' });
  await context.addCookies([{ name: '__Host-sfx-session', value: session.token, domain: 'localhost', path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!['GET', 'HEAD'].includes(r.method())) writes.push(r.method() + ' ' + new URL(r.url()).pathname); });
  const settled = () => page.locator('#connection').filter({ hasText: /(?:Live|Retained) observation/ }).waitFor();
  const capture = async (name, expected) => {
    await page.locator('#screen').evaluate(node => node.scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: path.join(output, name + '.png') });
    screenshots.push({ file: name + '.png', expected, at: new Date().toISOString(), url: page.url() });
  };
  await page.goto(observer.base + '/circuit/estate?mode=retained'); await settled();
  assert.equal(await page.getByRole('button', { name: 'Running', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.cap-card').count(), 0);
  await capture('01-current-empty', 'Running default has no current fixture admissions.');
  // The URL already selected retained mode. Re-selecting it starts another read
  // whose render can overwrite the interval while this test is editing it.
  assert.equal(await page.locator('#mode').inputValue(), 'retained');
  await page.locator('#start').fill(api.start); await page.locator('#end').fill('2026-10-14T12:10:00.000Z');
  const selected = page.waitForResponse(r => r.url().includes('/estate-execution/snapshot?') && new URL(r.url()).searchParams.get('start') === api.start);
  await page.getByRole('button', { name: 'Read interval', exact: true }).click(); await selected; await settled();
  assert.equal(await page.locator('.cap-card').count(), 2); assert.match(await page.locator('.activity-summary').innerText(), /Showing 2 of 3/);
  await page.locator('.graph-lines path').first().waitFor({ state: 'attached' });
  await capture('02-running-nested', 'Only parent and nested child capabilities, with the reported call.');
  await page.getByRole('button', { name: 'All capabilities', exact: true }).click(); assert.equal(await page.locator('.cap-card').count(), 3);
  await capture('03-all', 'All restores the uninvoked idle capability.');
  await page.getByRole('button', { name: 'Invoked', exact: true }).click(); assert.equal(await page.locator('.cap-card').count(), 2);
  await capture('04-invoked', 'Invoked retains the completed parent alongside child and independent CLI evidence.');
  await page.reload(); await settled(); assert.equal(await page.getByRole('button', { name: 'Invoked', exact: true }).getAttribute('aria-pressed'), 'true');
  checks.push('Running default, nested context, All/Invoked and URL refresh persistence');
  await page.getByRole('button', { name: 'Running', exact: true }).click();
  api.state.completed = true;
  const complete = page.waitForResponse(r => r.url().includes('/estate-execution/snapshot?'));
  await page.getByRole('button', { name: 'Refresh', exact: true }).click(); await complete; await settled();
  assert.equal(await page.locator('.cap-card').count(), 0); await capture('05-completed-running', 'Completed trees disappear from Running.');
  await page.getByRole('button', { name: 'Invoked', exact: true }).click(); assert.equal(await page.locator('.cap-card').count(), 2);
  await capture('06-completed-invoked', 'Completed trees remain under Invoked.');
  checks.push('Refresh removes completed trees while preserving retained Invoked evidence');
  api.state.completed = false;
  const nav = name => page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name, exact: true }).click();
  await nav('Intervals');
  for (const [name, at, count, returned] of [['07-before-child', '2026-10-14T12:00:02.000Z', 1, 0], ['08-after-return', '2026-10-14T12:06:00.000Z', 3, 1]]) {
    const read = page.waitForResponse(r => r.url().includes('/estate-execution/snapshot?') && new URL(r.url()).searchParams.get('at') === at);
    await page.getByRole('slider', { name: 'Selected instant' }).fill(String(Date.parse(at))); await read; await settled();
    assert.equal(await page.locator('.time-track').count(), count);
    assert.equal(await page.locator('.time-track[aria-label*="Returned (reader report)"]').count(), returned);
    await capture(name, `${count} visible admissions and ${returned} reported returns at ${at}.`);
  }
  checks.push('Real slider requests new owner reads and withholds future admissions/outcomes');
  await nav('Estate'); await page.getByRole('button', { name: 'Inspect fixture-reader-child', exact: true }).click();
  await page.getByRole('button', { name: 'Provenance →', exact: true }).click();
  assert.match(await page.locator('#screen').innerText(), /api-root-1/); await capture('09-child-provenance', 'Nested child preserves actual parent and call-site identity.');
  await nav('Coverage'); assert.match(await page.locator('#screen').innerText(), /Partial capture coverage/);
  await capture('10-coverage', 'Coverage and missing historical context remain explicit.');
  checks.push('Child provenance and partial coverage');
  api.state.status = 403;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.locator('#connection').filter({ hasText: 'ESTATE RESTRICTED' }).waitFor();
  assert.equal(await page.locator('.cap-card').count(), 0); assert(!await page.locator('#screen').innerText().then(t => t.includes('api-root-1')));
  await capture('11-access-refused', 'Resource refusal clears private topology and execution evidence.');
  checks.push('Resource denial removes private evidence');
  assert.deepEqual(errors, []); assert.deepEqual(writes, []);
  const result = { result: 'PASS', checkedAt: new Date().toISOString(), basis: 'Synthetic identity and SDA results; actual hosted browser/session/Run API path', checks, errors, rendererWrites: writes, screenshots };
  await writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  console.log({ ...result, screenshots: screenshots.length });
} catch (error) { await page?.screenshot({ path: path.join(output, 'failed.png') }).catch(() => {}); throw error;
} finally { await browser?.close(); observer.stop(); api.stop(); identity.stop(); }
