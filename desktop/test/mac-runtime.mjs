// Test code only: the shipped bridge receives no test or credential-inspection API.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { desktopRoot } from '../src/paths.mjs';

assert.equal(process.platform, 'darwin');
const profile = process.env.SFX_MAC_TEST_PROFILE;
assert(profile && process.env.SFX_DESKTOP_EXECUTABLE, 'INSTALLED_MAC_AND_PRIVATE_TEST_PROFILE_REQUIRED');
const phase = process.argv[2];
assert(['write', 'read'].includes(phase));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_SESSION_HOME: path.join(profile, 'unused'),
  SFX_API_CONFIG: path.join(profile, 'empty.json') };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_API_ENDPOINT;
const application = await electron.launch({ executablePath: env.SFX_DESKTOP_EXECUTABLE, args: [], env, chromiumSandbox: true, timeout: 60000 });
try {
  const page = await application.firstWindow();
  // Explorer at its address, the shell's sign-in sheet over it: no session in this profile yet.
  await page.locator('[data-pp-form="sign-in"]').waitFor();
  const runtime = await application.evaluate(({ app, BrowserWindow, Menu, safeStorage }) => ({
    packaged: app.isPackaged, arch: process.arch, resources: process.resourcesPath, userData: app.getPath('userData'),
    sandbox: BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences().sandbox,
    secureStorage: safeStorage.isEncryptionAvailable(),
    roles: Menu.getApplicationMenu().items.flatMap(item => [item.role, ...(item.submenu?.items.map(child => child.role) || [])])
  }));
  assert.equal(runtime.packaged, true); assert.equal(runtime.arch, process.arch);
  assert.equal(runtime.userData, profile); assert.equal(runtime.sandbox, true);
  assert(runtime.secureStorage); assert(runtime.roles.includes('quit')); assert(runtime.roles.includes('copy'));
  assert(runtime.resources.startsWith('/Applications/SideFX.app/'));
  const windowId = await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].id);
  await page.evaluate(() => { document.documentElement.dataset.macRetained = 'same-page'; });
  await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  assert.equal(await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()), false);
  await application.evaluate(({ app }) => app.emit('activate'));
  assert.equal(await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].id), windowId);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.macRetained), 'same-page');
  assert.equal(await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()), true);
  const storage = await application.evaluate(async ({ app, safeStorage }, phase) => {
    // Playwright's main-process eval has no dynamic-import callback. Node's
    // createRequire loads the same packaged ES module (as the real entry does).
    const path = process.getBuiltinModule('node:path');
    const require = process.getBuiltinModule('node:module').createRequire(path.join(app.getAppPath(), 'package.json'));
    const module = require(path.join(app.getAppPath(), 'src/session.mjs'));
    const identity = await module.createIdentity(path.join(process.resourcesPath, 'platform'), app.getPath('userData'), safeStorage);
    const endpoint = 'https://mac-qualification.invalid';
    const token = Buffer.alloc(32, 7).toString('base64');
    identity.connect(endpoint);
    // Exercise the actual identity/store path, with only the remote service stubbed.
    const original = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (url === endpoint + '/sfx/v1/session' && init.method === 'POST') return new Response(JSON.stringify({
        status: 'AUTHENTICATED', token, tokenType: 'Bearer', principalId: '11111111-1111-4111-8111-111111111111',
        sessionId: '22222222-2222-4222-8222-222222222222', expiresAt: new Date(Date.now() + 3600000).toISOString()
      }), { headers: { 'x-sfx-identity-realm': 'mac-test' } });
      if (url === endpoint + '/sfx/v1/session/logout') return new Response('{}');
      if (url === endpoint + '/sfx/v1/session') return new Response(JSON.stringify({
        status: 'READ', kind: 'user', principalId: '11111111-1111-4111-8111-111111111111', sessionId: '22222222-2222-4222-8222-222222222222', sessionExpiresAt: new Date(Date.now() + 3600000).toISOString()
      }), { headers: { 'x-sfx-identity-realm': 'mac-test' } });
      throw new Error('UNEXPECTED_TEST_REQUEST');
    };
    try {
      if (phase === 'write') await identity.login({ username: 'fixture', password: 'fixture' });
      await identity.verify();
      const restored = identity.connection().token === token;
      if (phase === 'read') {
        await identity.logout();
        if (identity.status().state !== 'disconnected') throw new Error('LOGOUT_DID_NOT_CLEAR');
      }
      const unavailable = await module.createIdentity(path.join(process.resourcesPath, 'platform'), path.join(app.getPath('userData'), 'denied'),
        { isEncryptionAvailable: () => false });
      unavailable.connect(endpoint);
      let refused = false;
      try { await unavailable.login({ username: 'fixture', password: 'fixture' }); }
      catch (error) { refused = error.message === 'SECURE_SESSION_STORE_UNAVAILABLE'; }
      return { restored, unavailableStoreRefused: refused };
    } finally { globalThis.fetch = original; }
  }, phase);
  assert.equal(storage.restored, true); assert.equal(storage.unavailableStoreRefused, true);
  const sessionFiles = await readdir(path.join(profile, 'sessions'));
  if (phase === 'write') {
    assert(sessionFiles.some(file => file.endsWith('.encrypted')));
    for (const file of sessionFiles) assert(!(await readFile(path.join(profile, 'sessions', file))).includes(Buffer.alloc(32, 7).toString('base64')), 'SESSION_NOT_PLAINTEXT');
  } else assert(!sessionFiles.some(file => file.endsWith('.encrypted')), 'LOGOUT_REMOVES_CIPHERTEXT');
  await mkdir(path.join(desktopRoot, '.test-output'), { recursive: true });
  await writeFile(path.join(desktopRoot, '.test-output', 'mac-runtime-' + phase + '.json'), JSON.stringify({
    result: 'PASS', phase, runtime, lifecycle: 'close hides; activate restores the same page; quit exits',
    storage, identityService: 'fixture', liveAuthentication: false
  }, null, 2) + '\n');
} finally { await application.close(); }
