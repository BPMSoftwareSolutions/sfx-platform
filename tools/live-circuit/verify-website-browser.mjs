// Candidate UI exercised through the actual host and a synthetic identity
// service. No real identity, estate data or SDA execution is claimed here.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { startIdentityFixture } from '../../live-circuit/circuit/identity-fixture.mjs';
import { authorizeEnrollment } from '../sfx-api/sfx-api.mjs';

assert(process.env.SFX_BROWSER_TEST_MODULE, 'SFX_BROWSER_TEST_MODULE_REQUIRED');
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const out = path.resolve(process.argv[2] || 'artifacts/website-browser'); await mkdir(out, { recursive: true });
const identity = await startIdentityFixture();
const observer = await startFixtureObserver({ SFX_IDENTITY_ENDPOINT: identity.endpoint, SDA_API_TOKEN: identity.machine });
let browser;
const checks = [], errors = [], consoleMessages = [];
const check = name => { checks.push(name); console.log('PASS ' + name); };
try {
  browser = await chromium.launch({ executablePath: process.env.SFX_BROWSER_EXECUTABLE, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => consoleMessages.push(message.text()));
  const requests = [];
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  for (const route of ['/', '/get-started', '/circuit/login']) {
    requests.length = 0; await page.goto(observer.base + route); await page.waitForLoadState('networkidle');
    assert(!requests.some(p => p === '/events' || p.startsWith('/api/circuit/') && p !== '/api/circuit/v1/session'));
    assert.equal(await page.locator('h1').count(), 1);
    await page.screenshot({ path: path.join(out, route === '/' ? 'home-desktop.png' : route === '/get-started' ? 'access-desktop.png' : 'login-desktop.png'), fullPage: true });
  }
  check('Public pages make no circuit, estate, region or runtime reads');
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', '/get-started', '/circuit/login']) {
      await page.goto(observer.base + route);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${route} overflows at ${width}`);
      if (width === 390) await page.screenshot({ path: path.join(out, (route === '/' ? 'home' : route.slice(1).replace('/', '-')) + '-mobile.png'), fullPage: true });
    }
    if (width < 850) {
      const menu = page.getByRole('button', { name: 'Menu', exact: true });
      await menu.focus(); await page.keyboard.press('Enter'); assert.equal(await menu.getAttribute('aria-expanded'), 'true');
      await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Platform');
      await page.keyboard.press('Escape'); assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    }
  }
  check('Responsive pages fit desktop, tablet and phone; menu works by keyboard');
  const target = '/circuit/explorer?capability=fixture&run=retained';
  await page.goto(observer.base + target);
  assert.equal(new URL(page.url()).pathname, '/circuit/login');
  assert.equal(new URL(page.url()).searchParams.get('return'), target);
  assert.equal(await page.locator('.component-hit').count(), 0);
  await page.locator('#identifier').fill('fixture-operator');
  await page.locator('#password').fill('fixture-password-1234');
  await page.getByRole('button', { name: 'Show password', exact: true }).click();
  assert.equal(await page.locator('#password').getAttribute('type'), 'text');
  await page.getByRole('button', { name: 'Hide password', exact: true }).click();
  await page.locator('#submit').focus(); await page.keyboard.press('Enter');
  await page.waitForURL(observer.base + target);
  const cookie = (await context.cookies()).find(c => c.name === '__Host-sfx-session');
  assert(cookie?.httpOnly && cookie.secure && cookie.sameSite === 'Strict');
  const storage = await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));
  assert(!storage.includes(cookie.value) && !storage.includes('fixture-password-1234'));
  check('Deep link signs in with HttpOnly cookie, returns to selection and does not repeat Run');
  await page.goto(observer.base + '/operator/enrollment');
  await page.waitForURL(observer.base + '/operator');
  assert.equal(await page.locator('#enrollment-form').count(), 0);
  await page.locator('#request-admission').click();
  await page.locator('#admission-request').waitFor({ state: 'visible' });
  const command = await page.locator('#admission-command').inputValue();
  assert(!command.includes(identity.machine));
  const requestId = /--request ([a-f0-9]{48})/.exec(command)?.[1]; assert(requestId);
  await authorizeEnrollment({ endpoint: observer.base, token: identity.machine }, requestId);
  await page.locator('#check-admission').click(); await page.waitForURL(observer.base + '/operator/enrollment');
  await page.screenshot({ path: path.join(out, 'enrollment-desktop.png'), fullPage: true });
  check('Normal login cannot open enrollment; machine admission enables only its browser');
  const fill = async (identifier = 'browser-fixture', confirmation = 'browser-password-1234') => {
    await page.locator('#identifier').fill(identifier); await page.locator('#password').fill('browser-password-1234'); await page.locator('#confirmation').fill(confirmation);
  };
  await fill('browser-fixture', 'nonmatching-password'); await page.locator('#enroll').click();
  assert((await page.locator('#status').innerText()).includes('do not match')); assert.equal(identity.calls.length, 0);
  assert.equal(await page.locator('#password').inputValue(), ''); assert.equal(await page.locator('#confirmation').inputValue(), '');
  let release;
  identity.setBehavior(async ({ json }) => { await new Promise(resolve => { release = resolve; }); json(201, { contractId: 'ide-enrollment-result.v1', disposition: 'ENROLLED' }); });
  await fill(); await page.locator('#enroll').click(); await page.locator('#pending').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#password').inputValue(), '');
  assert.equal(await page.locator('#enroll').isEnabled(), false);
  await page.screenshot({ path: path.join(out, 'enrollment-pending.png'), fullPage: true });
  await page.waitForFunction(() => document.querySelector('#pending').hidden === false);
  // Wait for the fixture's explicit request arrival, never a fabricated stage.
  while (!release) await new Promise(resolve => setTimeout(resolve, 10));
  release(); await page.getByRole('heading', { name: 'User enrolled', exact: true }).waitFor();
  assert.equal((await context.cookies()).find(c => c.name === cookie.name).value, cookie.value);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('denied'); } } }));
  await page.locator('#copy-sign-in').click();
  assert.equal(await page.locator('#sign-in-url').inputValue(), observer.base + '/circuit/login');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'sign-in-url');
  await page.screenshot({ path: path.join(out, 'enrollment-confirmed.png'), fullPage: true });
  check('Local confirmation, indeterminate pending, secret clearing, real result and selectable safe link');
  identity.setBehavior(({ json }) => json(409, { contractId: 'ide-enrollment-result.v1', disposition: 'ALREADY_ENROLLED' }));
  await page.locator('#another').click(); assert.equal(await page.locator('#identifier').inputValue(), '');
  await fill(); await page.locator('#enroll').click(); await page.getByRole('heading', { name: 'Username already enrolled' }).waitFor();
  assert((await page.locator('#result-detail').innerText()).includes('existing password is unchanged'));
  await page.screenshot({ path: path.join(out, 'enrollment-existing.png'), fullPage: true });
  check('Duplicate enrollment reports preserved identity and password');
  for (const [http, disposition, text] of [[422, 'ENROLLMENT_REJECTED', 'not accepted'], [503, 'IDENTITY_UNAVAILABLE', 'unavailable'], [400, null, 'Correct'], [401, null, 'Operator authorization'], [429, null, 'Too many']]) {
    await page.goto(observer.base + '/operator/enrollment');
    identity.setBehavior(({ json }) => json(http, disposition ? { contractId: 'ide-enrollment-result.v1', disposition } : {}));
    await fill(); await page.locator('#enroll').click();
    await page.waitForFunction(expected => document.querySelector('#status').textContent.includes(expected), text);
    assert.equal(await page.locator('#password').inputValue(), ''); assert.equal(await page.locator('#identifier').inputValue(), 'browser-fixture');
  }
  await page.goto(observer.base + '/operator/enrollment'); identity.setBehavior(({ res }) => res.destroy());
  await fill(); await page.locator('#enroll').click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('could not be confirmed'));
  assert.equal(await page.locator('#password').inputValue(), '');
  check('Refusals and unconfirmed responses never render success or automatically retry');
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: path.join(out, `enrollment-${width}.png`), fullPage: true });
  }
  await page.locator('#end-operator').click(); await page.waitForURL(observer.base + '/get-started');
  await page.goto(observer.base + '/operator/enrollment'); await page.waitForURL(observer.base + '/operator');
  await page.goto(observer.base + '/circuit/login'); await page.locator('#sign-out').click();
  await page.locator('#sign-in').waitFor({ state: 'visible' });
  assert(!(await context.cookies()).some(c => c.name === cookie.name));
  assert.equal((await context.request.get(observer.base + '/events')).status(), 401);
  check('End operator access and sign-out restore the access gates');
  assert.deepEqual(errors, []);
  for (const secret of ['browser-password-1234', 'fixture-password-1234', cookie.value, identity.machine])
    assert(!(consoleMessages.join('\n') + observer.output()).includes(secret));
  await writeFile(path.join(out, 'receipt.json'), JSON.stringify({ basis: 'candidate host and browser with synthetic identity service; no live SDA acceptance', checks, errors }, null, 2));
} finally { await browser?.close(); observer.stop(); identity.stop(); }
