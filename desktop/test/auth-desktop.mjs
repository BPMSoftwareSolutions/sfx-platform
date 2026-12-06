// Sign-in on the desktop through the one shell both apps draw (sfx-website design
// sfx-platform-web-desktop-application-parity at 566d6a7f): its sign-in sheet stands over the page, which takes no
// input beneath it. Renderer acceptance answers the desktop bridge by explicit IPC fixtures that keep main's contract
// (status verifies a saved session before saying it is verified); no test bridge ships. The native identity and the
// operating system's protected store are exercised apart, at the end.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
const output = path.join(desktopRoot, '.test-output/sign-in'); await mkdir(output, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'sfx-signin-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_SESSION_HOME: path.join(profile, 'empty'), SFX_API_CONFIG: path.join(profile, 'empty.json') };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_API_ENDPOINT;
const executablePath = process.env.SFX_DESKTOP_EXECUTABLE;
const app = await electron.launch({ ...(executablePath ? { executablePath } : {}), args: executablePath ? [] : [desktopRoot], env, chromiumSandbox: true, timeout: 60000 });
const menu = id => app.evaluate(({ Menu }, id) => Menu.getApplicationMenu().getMenuItemById(id).click(), id);
const errors = [];
try {
  const page = await app.firstWindow(); page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(15000);
  const sheet = page.locator('[data-pp-form="sign-in"]'), field = name => sheet.locator(`[name=${name}]`);
  const alert = sheet.locator('[role=alert]'), submit = sheet.locator('button[type=submit]');
  const beneath = () => page.locator('.pp-shell-page').evaluate(n => Boolean(n.closest('[inert]')));
  // First run: Explorer at its address, the sheet over it with the default workspace, the page beneath taking no input,
  // and the native host refusing protected reads before any verification.
  await page.waitForURL(u => new URL(u).pathname === '/circuit/explorer');
  await sheet.waitFor();
  assert.equal(await field('workspace').inputValue(), 'https://api-staging.sidefx.io');
  assert.equal(await beneath(), true, 'The page beneath the sheet takes no input');
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.screenshot({ path: path.join(output, '01-workspace.png') });
  assert.equal(await page.evaluate(async () => (await fetch('/workspace/circuits')).status), 401, 'Actual native host refuses protected requests before remote verification');
  await app.evaluate(({ ipcMain }) => {
    globalThis.authFixture = { endpoint: 'https://api-staging.sidefx.io', saved: false, verified: false, reason: 'LOGIN_REQUIRED', mode: 'ok', principalId: 'principal-a', loginCalls: 0, hold: false };
    const f = globalThis.authFixture;
    const metadata = () => ({ endpoint: f.endpoint, principalId: f.principalId, expiresAt: new Date(Date.now() + 3600000).toISOString(), platform: process.platform, release: '0.0.0-fixture' });
    // As main answers: a saved session is verified before it is said to be; a failed verification says why.
    const status = () => {
      if (f.saved && !f.verified) {
        if (f.mode === 'network') return { ...metadata(), state: 'session-available', verified: false, reason: 'IDENTITY_UNAVAILABLE' };
        f.verified = true;
      }
      return { ...metadata(), state: f.saved ? 'session-available' : 'disconnected', verified: f.verified, ...(f.verified ? { sessionApi: null } : { reason: f.reason }) };
    };
    const handlers = {
      status,
      connect: endpoint => { if (!/^https:\/\/[^?#@]+$/.test(endpoint)) throw new Error('HTTPS_ENDPOINT_REQUIRED'); f.endpoint = endpoint; return status(); },
      login: async () => {
        f.loginCalls++; if (f.hold) await new Promise(resolve => { f.release = resolve; });
        if (f.mode === 'credentials') throw new Error('AUTHENTICATION_REJECTED'); if (f.mode === 'network') throw new Error('IDENTITY_UNAVAILABLE'); if (f.mode === 'storage') throw new Error('SECURE_SESSION_STORE_UNAVAILABLE');
        f.saved = true; f.verified = true; return status();
      },
      verify: async () => { f.verified = false; const s = status(); if (!s.verified) throw new Error(s.reason ?? 'SESSION_VERIFICATION_REQUIRED'); return s; },
      logout: () => { f.saved = false; f.verified = false; f.reason = 'LOGIN_REQUIRED'; return { remoteRevocationConfirmed: false }; }
    };
    for (const [name, fn] of Object.entries(handlers)) { ipcMain.removeHandler('desktop:' + name); ipcMain.handle('desktop:' + name, async (_e, arg) => { try { return { ok: true, value: await fn(arg) }; } catch (e) { return { ok: false, error: e.message }; } }); }
  });
  // The session ends, as main announces it: the session is no longer verified, and every window is told why.
  const ended = reason => app.evaluate(({ BrowserWindow }, reason) => { globalThis.authFixture.verified = false; globalThis.authFixture.reason = reason;
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('desktop:session-required', { reason }); }, reason);
  const fixture = values => app.evaluate((_, values) => Object.assign(globalThis.authFixture, values), values);
  let loads = 0; page.on('load', () => loads++);

  // The workspace must be HTTPS: the desktop refuses another, and says so on the sheet.
  await sheet.locator('[data-pp-do=change]').click();
  await field('workspace').fill('http://invalid.example');
  await field('username').fill('fixture-user'); await field('password').fill('fixture-password');
  await submit.click();
  await alert.filter({ hasText: 'Enter the HTTPS address' }).waitFor();
  await field('workspace').fill('https://workspace-fixture.invalid');
  await page.screenshot({ path: path.join(output, '02-sign-in.png') });
  // The password shows and hides.
  await field('password').fill('fixture-password');
  await sheet.locator('[data-pp-do=show]').click();
  assert.equal(await field('password').getAttribute('type'), 'text'); assert.equal(await sheet.locator('[data-pp-do=show]').getAttribute('aria-pressed'), 'true');
  await sheet.locator('[data-pp-do=show]').click();
  assert.equal(await field('password').getAttribute('type'), 'password');
  // Refused credentials: the sheet says so, keeps the username, empties the password and puts the person back in it.
  await fixture({ mode: 'credentials' });
  await submit.click();
  await alert.filter({ hasText: 'was not accepted' }).waitFor();
  assert.equal(await field('password').inputValue(), ''); assert.equal(await field('username').inputValue(), 'fixture-user');
  assert.equal(await page.evaluate(() => document.activeElement?.name), 'password', 'A refused sign-in returns the person to the password');
  await page.screenshot({ path: path.join(output, '03-rejected.png') });
  // One sign-in at a time: while one is under way the sheet takes no second.
  await fixture({ mode: 'ok', hold: true });
  await field('password').fill('fixture-password'); await submit.click();
  await page.waitForFunction(() => document.querySelector('[data-pp-form="sign-in"] button[type=submit]')?.disabled === true);
  await sheet.evaluate(form => form.requestSubmit());
  assert.equal(await app.evaluate(() => globalThis.authFixture.loginCalls), 2, 'A second submit while signing in signs in no second time');
  await app.evaluate(() => { globalThis.authFixture.hold = false; globalThis.authFixture.release(); });
  // Signed in, the page loads again under the session, the sheet gone.
  await page.waitForLoadState('load');
  await page.locator('[data-pp-bar="brand"]').waitFor();
  await sheet.waitFor({ state: 'detached' });
  assert.equal(await beneath(), false, 'Signed in, the page takes input');

  // Providers keeps a draft through a sign-in of the same principal. The desktop ships no provider contract: open one,
  // then draft against it.
  const contractFile = path.join(output, 'provider-contract.json');
  await writeFile(contractFile, JSON.stringify({ contract: 'provider-configuration-contract', version: 1, id: 'opened.model', title: 'Opened model contract', fields: [{ id: 'instructions', label: 'Instruction segment', widget: 'multiline', required: true }] }));
  await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, contractFile);
  await menu('place-providers');
  await page.waitForURL(u => new URL(u).pathname === '/circuit/providers');
  await page.locator('#import-contract').click();
  await page.locator('[data-field=instructions]').fill('Principal A private draft');
  await page.evaluate(() => { window.keptPage = true; });
  await ended('SESSION_EXPIRED');
  await sheet.waitFor();
  await alert.filter({ hasText: 'expired' }).waitFor();
  assert.equal(await beneath(), true, 'The page beneath the sheet takes no input');
  await page.screenshot({ path: path.join(output, '04-reauth.png') });
  await page.keyboard.press('Escape'); assert.equal(await sheet.count(), 1, 'Escape does not put the sheet away while the session is needed');
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); assert(await page.evaluate(() => Boolean(document.activeElement?.closest('[data-pp-form="sign-in"]'))), 'The sheet keeps keyboard focus'); }
  await field('username').fill('fixture-user'); await field('password').fill('fixture-password'); await submit.click();
  await sheet.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.keptPage), true, 'A sign-in of the same principal keeps the page');
  assert.equal(await page.locator('[data-field=instructions]').inputValue(), 'Principal A private draft');

  // A read the workspace refused asks for the session to be checked again. With the identity service down the sheet
  // says so; once it is back, Reload opens the page with no second sign-in.
  await fixture({ mode: 'network' });
  await ended('SESSION_CHECK_REQUIRED');
  await sheet.waitFor();
  await alert.filter({ hasText: 'identity service is unavailable' }).waitFor();
  await page.screenshot({ path: path.join(output, '05-unavailable.png') });
  const loginCount = await app.evaluate(() => globalThis.authFixture.loginCalls);
  await fixture({ mode: 'ok' });
  await menu('command-reload');
  await page.waitForLoadState('load');
  await page.locator('[data-pp-bar="brand"]').waitFor();
  await page.waitForTimeout(500);
  assert.equal(await sheet.count(), 0, 'Back, the session is verified again without signing in');
  assert.equal(await app.evaluate(() => globalThis.authFixture.loginCalls), loginCount);
  // A refused read while the session still verifies (a service refusing access) puts up no sheet and loads nothing again.
  const loadsBefore = loads;
  await ended('SESSION_CHECK_REQUIRED');
  await page.waitForTimeout(1000);
  assert.equal(await sheet.count(), 0, 'A verified session refused by a service is not asked to sign in again');
  assert.equal(loads, loadsBefore, 'Verified identity with refused service access must not create a reauthentication/reload loop');

  // A rejected session, then another principal signs in: the page loads again, with neither principal A's draft nor
  // the contract A opened.
  await page.locator('#import-contract').click();
  await page.locator('[data-field=instructions]').fill('Principal A private draft');
  await ended('SESSION_REJECTED');
  await sheet.waitFor();
  await alert.filter({ hasText: 'sign in again' }).waitFor();
  assert(!(await alert.innerText()).includes('expired'));
  await fixture({ principalId: 'principal-b' });
  await field('username').fill('different-user'); await field('password').fill('fixture-password'); await submit.click();
  await page.waitForFunction(() => window.keptPage !== true);
  await page.locator('#provider-diff').waitFor();
  assert.equal(await page.locator('[data-field=instructions]').count(), 0);
  assert.equal(await page.locator('#provider-form').isHidden(), true);

  // Sign out, from the account: the sheet stands over the page and says the server's revocation was not confirmed.
  await page.locator('.pp-account > summary').click();
  await page.locator('.pp-account a[href="#sign-out"]').click();
  await sheet.waitFor();
  await alert.filter({ hasText: 'revocation could not be confirmed' }).waitFor();
  // The protected store unavailable: the sheet says so, at the window's least size too, nothing scrolling across.
  await fixture({ mode: 'storage' });
  await field('username').fill('fixture-user'); await field('password').fill('fixture-password'); await submit.click();
  await alert.filter({ hasText: 'Protected session storage is unavailable' }).waitFor();
  await page.setViewportSize({ width: 1000, height: 680 }); await page.screenshot({ path: path.join(output, '06-storage-minimum.png') });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
  // A restored session takes the verification path before a page that needs it opens (Explorer; Providers needs none):
  // the identity service down, the sheet says so; back, Reload opens the page.
  await fixture({ saved: true, verified: false, mode: 'network' });
  await page.setViewportSize({ width: 1440, height: 860 }); await page.goto(new URL('/circuit/explorer', page.url()).href);
  await sheet.waitFor();
  await alert.filter({ hasText: 'identity service is unavailable' }).waitFor();
  await page.screenshot({ path: path.join(output, '07-saved-session-unavailable.png') });
  await fixture({ mode: 'ok' });
  await menu('command-reload');
  await page.waitForLoadState('load');
  await page.locator('[data-pp-bar="brand"]').waitFor();
  await page.waitForTimeout(500);
  assert.equal(await sheet.count(), 0, 'Back, the restored session opens the page');
  // Exercise actual native identity + OS storage separately from the UI fixtures.
  const nativeCheck = await app.evaluate(async ({ app, safeStorage }) => {
    const path = process.getBuiltinModule('node:path');
    const require = process.getBuiltinModule('node:module').createRequire(path.join(app.getAppPath(), 'package.json'));
    const { createIdentity } = require(path.join(app.getAppPath(), 'src/session.mjs'));
    const { platformRoot } = require(path.join(app.getAppPath(), 'src/paths.mjs'));
    const endpoint = 'https://native-auth-fixture.invalid', token = Buffer.alloc(32, 9).toString('base64');
    const session = { sessionId: '11111111-1111-4111-8111-111111111111', principalId: '22222222-2222-4222-8222-222222222222', expiresAt: new Date(Date.now() + 3600000).toISOString() };
    const original = globalThis.fetch; let outage = false;
    globalThis.fetch = async (url, init) => {
      if (outage) throw new Error('fixture transport failure');
      if (url.endsWith('/sfx/v1/session/logout')) return Response.json({ disposition: 'REVOKED' });
      if (!url.endsWith('/sfx/v1/session')) throw Error('UNEXPECTED_IDENTITY_ROUTE');
      return Response.json(init.method === 'POST' ? { ...session, status: 'AUTHENTICATED', token, tokenType: 'Bearer' }
        : { ...session, status: 'READ', kind: 'user', sessionExpiresAt: session.expiresAt });
    };
    let identity, restored;
    try {
      identity = await createIdentity(platformRoot(), app.getPath('userData'), safeStorage); identity.connect(endpoint);
      if (process.platform !== 'win32' && (!safeStorage.isEncryptionAvailable() || safeStorage.getSelectedStorageBackend?.() === 'basic_text')) {
        let refused = false; try { await identity.login({ username: 'fixture', password: 'fixture' }); } catch (e) { refused = e.message === 'SECURE_SESSION_STORE_UNAVAILABLE'; }
        if (!refused) throw new Error('UNPROTECTED_STORE_ACCEPTED');
        return { result: 'PASS', store: 'Electron safeStorage unavailable; sign-in correctly refused', persistenceQualified: false, identityService: 'fixture' };
      }
      await identity.login({ username: 'fixture', password: 'fixture' });
      let blocked = false; try { identity.connection(); } catch { blocked = true; }
      if (!blocked) throw new Error('LOGIN_OPENED_PROTECTED_TRANSPORT');
      const safe = await identity.verify(); if (JSON.stringify(safe).includes(token)) throw new Error('RENDERER_TOKEN_EXPOSURE');
      restored = await createIdentity(platformRoot(), app.getPath('userData'), safeStorage);
      if (restored.status().state !== 'session-available') throw new Error('OS_STORE_RESTORE_FAILED');
      blocked = false; try { restored.connection(); } catch { blocked = true; }
      if (!blocked) throw new Error('RESTORE_OPENED_PROTECTED_TRANSPORT');
      outage = true; try { await restored.verify(); } catch {}
      if (restored.status().state !== 'session-available') throw new Error('OUTAGE_DESTROYED_SESSION');
      outage = false; await restored.verify(); if (restored.connection().token !== token) throw new Error('NATIVE_TRANSPORT_TOKEN_MISSING');
      const signedOut = await restored.logout(); if (signedOut.remoteRevocationConfirmed !== true) throw new Error('FIXTURE_LOGOUT_FAILED');
      return { result: 'PASS', store: process.platform === 'win32' ? 'Windows DPAPI' : 'Electron safeStorage', identityService: 'fixture' };
    } finally { identity?.dispose(); restored?.dispose(); globalThis.fetch = original; }
  });
  assert.deepEqual(errors, []);
  await writeFile(path.join(output, 'verification.json'), JSON.stringify({ result: 'PASS', platform: process.platform, packaged: !!executablePath, services: 'fixtures', nativeCheck, realApiAuthentication: false, humanAcceptance: false, screenshots: 7, checks: ['first run', 'endpoint validation', 'password visibility', 'duplicate suppression', 'refusal returns to the password', 'page inert beneath the sheet', 'same-principal draft', 'different-principal isolation', 'identity outage and Reload', 'refused service without reload loop', 'focus trap', 'local logout disclosure', 'storage failure', 'minimum window', 'saved-session restore'] }, null, 2));
  console.log('PASS: desktop sign-in through the shell sheet, fixtures, keyboard flow, isolated context and screenshots; real API login and human acceptance remain separate.');
} finally { await app.close(); }
