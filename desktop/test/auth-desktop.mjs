// Renderer acceptance uses explicit IPC/service fixtures; no test bridge ships.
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
const errors = [];
try {
  const page = await app.firstWindow(); page.on('pageerror', e => errors.push(e.message));
  await page.locator('#auth-change').click(); await page.locator('#endpoint').waitFor();
  assert.equal(await page.locator('#endpoint').inputValue(), 'https://sfx-api-test.azurewebsites.net');
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.screenshot({ path: path.join(output, '01-workspace.png') });
  assert.equal(await page.locator('#workspace').evaluate(n => n.inert), true);
  assert.equal(await page.evaluate(async () => (await fetch('/workspace/circuits')).status), 401, 'Actual native host refuses protected requests before remote verification');
  await app.evaluate(({ ipcMain }) => {
    globalThis.authFixture = { endpoint: '', saved: false, mode: 'ok', principalId: 'principal-a', loginCalls: 0, verifyCalls: 0, hold: false };
    const f = globalThis.authFixture;
    const metadata = () => ({ disposition: 'AUTHENTICATED', endpoint: f.endpoint, principalId: f.principalId, expiresAt: new Date(Date.now() + 3600000).toISOString(), platform: process.platform });
    const handlers = {
      status: () => ({ ...metadata(), state: f.saved ? 'session-available' : 'disconnected' }),
      connect: endpoint => { if (!/^https:\/\/[^?#@]+$/.test(endpoint)) throw new Error('HTTPS_ENDPOINT_REQUIRED'); f.endpoint = endpoint; return { ...metadata(), state: f.saved ? 'session-available' : 'disconnected' }; },
      login: async () => { f.loginCalls++; if (f.hold) await new Promise(resolve => { f.release = resolve; }); if (f.mode === 'credentials') throw new Error('AUTHENTICATION_REJECTED'); if (f.mode === 'network') throw new Error('IDENTITY_UNAVAILABLE'); if (f.mode === 'storage') throw new Error('SECURE_SESSION_STORE_UNAVAILABLE'); f.saved = true; return metadata(); },
      verify: async () => { f.verifyCalls++; if (f.holdVerify) await new Promise(resolve => { f.releaseVerify = resolve; }); if (f.mode === 'network') throw new Error('IDENTITY_UNAVAILABLE'); if (f.mode === 'rejected') throw new Error('SESSION_REJECTED'); return metadata(); },
      logout: () => { f.saved = false; return { remoteRevocationConfirmed: false }; }
    };
    for (const [name, fn] of Object.entries(handlers)) { ipcMain.removeHandler('desktop:' + name); ipcMain.handle('desktop:' + name, async (_e, arg) => { try { return { ok: true, value: await fn(arg) }; } catch (e) { return { ok: false, error: e.message }; } }); }
  });
  let circuitLoads = 0;
  await page.route(url => url.pathname === '/circuit/explorer', route => { circuitLoads++; return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Fixture circuit read</title><h1>Fixture circuit</h1><button>Run (fixture)</button>' }); });
  await page.locator('#endpoint').fill('http://invalid.example'); await page.getByRole('button', { name: 'Use workspace', exact: true }).click();
  await page.locator('#auth-error').filter({ hasText: 'Enter an HTTPS' }).waitFor();
  await page.locator('#endpoint').fill('https://workspace-fixture.invalid'); await page.getByRole('button', { name: 'Use workspace', exact: true }).click();
  await page.locator('#username').waitFor(); assert.equal(circuitLoads, 0);
  await page.screenshot({ path: path.join(output, '02-sign-in.png') });
  await page.locator('#username').fill('fixture-user'); await page.locator('#password').fill('fixture-password');
  await page.getByRole('button', { name: 'Show password', exact: true }).click(); assert.equal(await page.locator('#password').getAttribute('type'), 'text');
  await page.getByRole('button', { name: 'Hide password', exact: true }).click();
  await app.evaluate(() => { globalThis.authFixture.mode = 'credentials'; });
  await page.locator('#auth-submit').click(); await page.locator('#auth-error').filter({ hasText: 'Check your username' }).waitFor();
  assert.equal(await page.locator('#password').inputValue(), ''); assert.equal(await page.locator('#username').inputValue(), 'fixture-user');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'password');
  await page.screenshot({ path: path.join(output, '03-rejected.png') });
  await app.evaluate(() => { Object.assign(globalThis.authFixture, { mode: 'ok', hold: true, holdVerify: true }); });
  await page.locator('#password').fill('fixture-password'); await page.locator('#auth-submit').click();
  assert.equal(await page.locator('#auth-submit').innerText(), 'Signing in…'); assert.equal(await page.locator('#auth-submit').isDisabled(), true);
  await page.locator('#auth-login-form').evaluate(form => form.requestSubmit());
  assert.equal(await app.evaluate(() => globalThis.authFixture.loginCalls), 2);
  await app.evaluate(() => { globalThis.authFixture.hold = false; globalThis.authFixture.release(); });
  await page.getByRole('heading', { name: 'Verifying session', exact: true }).waitFor(); assert.equal(circuitLoads, 0);
  await app.evaluate(() => { globalThis.authFixture.holdVerify = false; globalThis.authFixture.releaseVerify(); });
  await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor();
  await page.frameLocator('#explorer-frame').getByRole('heading', { name: 'Fixture circuit' }).waitFor(); assert.equal(circuitLoads, 1);
  // The desktop ships no provider contract: open one, then draft against it.
  const contractFile = path.join(output, 'provider-contract.json');
  await writeFile(contractFile, JSON.stringify({ contract: 'provider-configuration-contract', version: 1, id: 'opened.model', title: 'Opened model contract', fields: [{ id: 'instructions', label: 'Instruction segment', widget: 'multiline', required: true }] }));
  await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, contractFile);
  await page.locator('[data-view=providers]').click(); await page.locator('#import-contract').click();
  await page.locator('[data-field=instructions]').fill('Principal A private draft');
  await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].webContents.send('desktop:session-required', { reason: 'SESSION_EXPIRED' }); });
  await page.getByRole('heading', { name: 'Sign in again', exact: true }).waitFor();
  assert.equal(await page.locator('#workspace').evaluate(n => n.inert), true); assert.equal(await page.locator('#explorer-frame').getAttribute('src'), null);
  await page.screenshot({ path: path.join(output, '04-reauth.png') });
  await page.keyboard.press('Escape'); assert.equal(await page.locator('#auth-dialog').evaluate(n => n.open), true);
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); assert(await page.evaluate(() => !!document.activeElement.closest('#auth-dialog')), 'Dialog keeps keyboard focus'); }
  await page.locator('#password').fill('fixture-password'); await page.locator('#auth-submit').click();
  await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor();
  assert.equal(await page.locator('[data-field=instructions]').inputValue(), 'Principal A private draft');
  await app.evaluate(({ BrowserWindow }) => { globalThis.authFixture.mode = 'network'; BrowserWindow.getAllWindows()[0].webContents.send('desktop:session-required', { reason: 'SESSION_CHECK_REQUIRED' }); });
  await page.getByRole('heading', { name: 'Workspace unavailable', exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, '05-unavailable.png') });
  const loginCount = await app.evaluate(() => globalThis.authFixture.loginCalls);
  await app.evaluate(() => { globalThis.authFixture.mode = 'ok'; }); await page.locator('#auth-retry').click();
  await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor();
  assert.equal(await app.evaluate(() => globalThis.authFixture.loginCalls), loginCount);
  await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].webContents.send('desktop:session-required', { reason: 'SESSION_REJECTED' }); });
  await page.getByRole('heading', { name: 'Sign in again', exact: true }).waitFor(); assert(!(await page.locator('#auth-subtitle').innerText()).includes('expired'));
  await app.evaluate(() => { globalThis.authFixture.principalId = 'principal-b'; });
  await page.locator('#username').fill('different-user'); await page.locator('#password').fill('fixture-password'); await page.locator('#auth-submit').click();
  await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor();
  // Another principal sees neither principal A's draft nor the contract A opened.
  assert.equal(await page.locator('[data-field=instructions]').count(), 0);
  assert.equal(await page.locator('#provider-form').isHidden(), true);
  const loadsBeforeRefusal = circuitLoads;
  await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].webContents.send('desktop:session-required', { reason: 'SESSION_CHECK_REQUIRED' }); });
  await page.locator('#connection-notice').filter({ hasText: 'service refused access' }).waitFor();
  assert.equal(circuitLoads, loadsBeforeRefusal, 'Verified identity with refused service access must not create a reauthentication/reload loop');
  await page.locator('[data-view=connection]').click(); await page.locator('#logout').click();
  await page.locator('#auth-error').filter({ hasText: 'Server revocation could not be confirmed' }).waitFor();
  await app.evaluate(() => { globalThis.authFixture.mode = 'storage'; });
  await page.locator('#username').fill('fixture-user'); await page.locator('#password').fill('fixture-password'); await page.locator('#auth-submit').click();
  await page.locator('#auth-error').filter({ hasText: 'Protected session storage is unavailable' }).waitFor();
  await page.setViewportSize({ width: 1000, height: 680 }); await page.screenshot({ path: path.join(output, '06-storage-minimum.png') });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
  // A restored session must take the verification path before creating frames.
  await app.evaluate(() => { Object.assign(globalThis.authFixture, { saved: true, mode: 'network' }); });
  const loadsBeforeRestore = circuitLoads;
  await page.setViewportSize({ width: 1440, height: 860 }); await page.reload();
  await page.getByRole('heading', { name: 'Workspace unavailable', exact: true }).waitFor();
  assert.equal(circuitLoads, loadsBeforeRestore);
  await page.screenshot({ path: path.join(output, '07-saved-session-unavailable.png') });
  await app.evaluate(() => { globalThis.authFixture.mode = 'ok'; }); await page.locator('#auth-retry').click();
  await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor();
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
  await writeFile(path.join(output, 'verification.json'), JSON.stringify({ result: 'PASS', platform: process.platform, packaged: !!executablePath, services: 'fixtures', nativeCheck, realApiAuthentication: false, humanAcceptance: false, screenshots: 7, checks: ['first run', 'endpoint validation', 'password visibility', 'duplicate suppression', 'verification before entry', 'generic rejection', 'same-principal draft', 'different-principal isolation', 'saved-session retry', 'focus trap', 'local logout disclosure', 'storage failure', 'minimum window', 'saved-session restore'] }, null, 2));
  console.log('PASS: desktop sign-in fixtures, keyboard flow, isolated context and screenshots; real API login and human acceptance remain separate.');
} finally { await app.close(); }
