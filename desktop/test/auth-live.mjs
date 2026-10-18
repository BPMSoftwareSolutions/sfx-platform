// Opt-in real identity qualification. Private credentials arrive over stdin only.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
import { releaseVersion } from '../scripts/release-version.mjs';

const executablePath = process.env.SFX_DESKTOP_EXECUTABLE;
assert.equal(process.platform, 'win32', 'WINDOWS_LIVE_AUTH_QUALIFICATION');
assert(executablePath, 'EXACT_PACKAGED_EXECUTABLE_REQUIRED');
assert(!process.stdin.isTTY, 'PRIVATE_STDIN_REQUIRED');
let input = '';
for await (const chunk of process.stdin) { input += chunk; assert(input.length < 16384, 'PRIVATE_INPUT_TOO_LARGE'); }
const credential = JSON.parse(input); input = '';
assert(credential.endpoint?.startsWith('https://') && credential.identifier && credential.password, 'PRIVATE_INPUT_INVALID');
const output = path.resolve(process.argv[2] || path.join(desktopRoot, '.test-output/auth-live'));
await mkdir(output, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'sfx-live-auth-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_SESSION_HOME: path.join(profile, 'sessions'), SFX_API_CONFIG: path.join(profile, 'empty.json') };
for (const key of ['ELECTRON_RUN_AS_NODE', 'ELECTRON_DISABLE_SANDBOX', 'SFX_API_ENDPOINT']) delete env[key];
let app, page, stage = 'launch';
const report = { schema: 'sidefx.desktop-live-auth.v1', result: 'FAIL', at: new Date().toISOString(),
  platform: process.platform, arch: process.arch, osVersion: os.version(), osRelease: os.release(), endpoint: credential.endpoint, packaged: true,
  executableSha256: createHash('sha256').update(await readFile(executablePath)).digest('hex'),
  applicationArchiveSha256: createHash('sha256').update(await readFile(path.join(path.dirname(executablePath), 'resources/app.asar'))).digest('hex'),
  installerSha256: process.env.SFX_DESKTOP_INSTALLER_SHA256 || null,
  checks: {}, freshRun: false, humanAcceptance: false, screenReaderAcceptance: false };
const launch = async () => {
  app = await electron.launch({ executablePath, args: [], env, chromiumSandbox: true, timeout: 60000 });
  page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide());
  page.setDefaultTimeout(60000);
  assert.equal(await app.evaluate(({ app }) => app.isPackaged), true);
  report.version = await app.evaluate(({ app }) => app.getVersion());
  assert.equal(report.version, releaseVersion(JSON.parse(await readFile(path.join(desktopRoot, 'package.json')))));
};
const ready = () => page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor();
try {
  await launch();
  await page.locator('#endpoint').fill(credential.endpoint);
  assert.equal(await page.evaluate(async () => (await fetch('/api/circuit/v1/capabilities')).status), 401);
  await app.evaluate(() => {
    const original = globalThis.fetch;
    globalThis.authRequestEvidence = [];
    globalThis.fetch = async (...args) => {
      const response = await original(...args);
      globalThis.authRequestEvidence.push({ path: new URL(args[0]).pathname, method: args[1]?.method || 'GET', status: response.status });
      return response;
    };
  });
  await page.getByRole('button', { name: 'Use workspace', exact: true }).click();
  stage = 'wrong-password';
  await page.locator('#username').fill(credential.identifier);
  await page.locator('#password').fill(randomUUID());
  await page.locator('#auth-submit').click();
  await page.waitForFunction(() => !document.querySelector('#auth-submit').disabled);
  assert.match(await page.locator('#auth-error').innerText(), /username and password/i, 'Real credential rejection must be displayed');
  assert.equal(await page.locator('#password').inputValue(), '');
  report.checks.credentialRejection = true;
  stage = 'real-sign-in';
  await page.locator('#password').fill(credential.password);
  await page.locator('#auth-submit').click();
  await ready();
  assert.equal(await page.locator('#password').inputValue(), '');
  assert.equal(await page.locator('#workspace').evaluate(n => n.inert), false);
  await page.frameLocator('#explorer-frame').locator('#capability').waitFor();
  const requests = await app.evaluate(() => globalThis.authRequestEvidence);
  const login = requests.findIndex(r => r.path === '/auth/v1/login' && r.status === 200);
  const verification = requests.findIndex(r => r.path === '/auth/v1/session' && r.status === 200);
  assert(login >= 0 && verification > login, 'REMOTE_VERIFICATION_ORDER');
  assert(requests.slice(0, verification).every(r => r.path.startsWith('/auth/')), 'PROTECTED_READ_BEFORE_VERIFICATION');
  report.checks.realSignInAndVerification = true;
  report.checks.protectedExplorerRead = true;
  report.requests = requests;
  await page.screenshot({ path: path.join(output, 'signed-in.png') });
  stage = 'same-account-reauth';
  await page.locator('[data-view=providers]').click();
  await page.locator('[data-field=instructions]').fill('Release qualification draft; do not submit.');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('desktop:session-required', { reason: 'SESSION_REJECTED' }));
  await page.getByRole('heading', { name: 'Sign in again', exact: true }).waitFor();
  await page.locator('#password').fill(credential.password);
  await page.locator('#auth-submit').click();
  await ready();
  assert.equal(await page.locator('[data-field=instructions]').inputValue(), 'Release qualification draft; do not submit.');
  assert(!(await app.evaluate(() => globalThis.authRequestEvidence)).some(r => r.method !== 'GET' && !r.path.startsWith('/auth/')));
  report.checks.sameAccountDraftWithRealReauthentication = true;
  report.checks.noExecutionSubmitted = true;
  stage = 'saved-session-restart';
  await app.close(); app = null;
  await launch(); await ready();
  await page.frameLocator('#explorer-frame').locator('#capability').waitFor();
  report.checks.encryptedSessionRestoredAndRemotelyVerified = true;
  await app.evaluate(({ app }, endpoint) => {
    const path = process.getBuiltinModule('node:path');
    const require = process.getBuiltinModule('node:module').createRequire(path.join(app.getAppPath(), 'package.json'));
    const { platformRoot } = require(path.join(app.getAppPath(), 'src/paths.mjs'));
    const { sessionStore } = require(path.join(platformRoot(), 'tools/sfx-api/session-store.mjs'));
    if (process.platform !== 'win32') throw new Error('REVOCATION_PROBE_REQUIRES_WINDOWS_DPAPI_ADAPTER');
    globalThis.revocationProbe = { endpoint, token: sessionStore().read(endpoint).token };
  }, credential.endpoint);
  stage = 'logout-and-revocation';
  await page.locator('[data-view=connection]').click();
  await page.locator('#logout').click();
  await page.locator('#auth-login-form').waitFor();
  const revokedStatus = await app.evaluate(async () => {
    const { endpoint, token } = globalThis.revocationProbe;
    delete globalThis.revocationProbe;
    return (await fetch(endpoint + '/auth/v1/session', { headers: { authorization: 'Bearer ' + token }, redirect: 'error' })).status;
  });
  assert.equal(revokedStatus, 401, 'LOGOUT_DID_NOT_REVOKE_SESSION');
  report.checks.remoteRevocationConfirmed = true;
  assert.equal((await page.evaluate(() => window.sidefx.status())).value.state, 'disconnected');
  report.checks.localSessionRemoved = true;
  report.result = 'PASS';
} catch (error) {
  if (app) report.requests = await app.evaluate(() => globalThis.authRequestEvidence || []).catch(() => []);
  if (page && !page.isClosed()) report.visibleError = await page.locator('#auth-error').innerText().catch(() => '');
  report.failure = { stage, message: String(error.message).replaceAll(credential.password, '[private]').slice(0, 1500) };
  process.exitCode = 1;
} finally {
  // A failed assertion still revokes this test's isolated session when possible.
  if (app) {
    await page?.evaluate(() => window.sidefx.logout()).catch(() => {});
    await app.close().catch(() => {});
  }
  credential.password = '';
  await writeFile(path.join(output, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
}
