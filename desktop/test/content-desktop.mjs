// Native shell integration over explicit service fixtures, not live acceptance.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
const output = path.join(desktopRoot, '.test-output/content'); await mkdir(output, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'sidefx-content-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_SESSION_HOME: path.join(profile, 'empty'), SFX_API_CONFIG: path.join(profile, 'none.json') };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_API_ENDPOINT;
const executablePath = process.env.SFX_DESKTOP_EXECUTABLE;
const app = await electron.launch({ ...(executablePath ? { executablePath } : {}), args: executablePath ? [] : [desktopRoot], env, chromiumSandbox: true, timeout: 60000 });
const errors = [], writes = [];
try {
  const page = await app.firstWindow(); page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!['GET', 'HEAD'].includes(request.method())) writes.push(request.method()); });
  await page.getByRole('button', { name: 'Continue with local drafts' }).click();
  await page.locator('[data-view=content]').click();
  assert.equal(await page.locator('#content-frame').getAttribute('src'), null);
  assert.equal(await page.locator('#content-locked').isVisible(), true);
  await app.evaluate(({ ipcMain }) => {
    const identity = () => ({ endpoint: 'https://content-fixture.invalid', principalId: 'fixture-principal', sessionApi: 'declared', expiresAt: new Date(Date.now() + 3600000).toISOString(), platform: process.platform });
    for (const [name, fn] of Object.entries({ connect: () => ({ ...identity(), state: 'disconnected' }), login: identity, verify: identity, logout: () => ({ remoteRevocationConfirmed: true }) })) {
      ipcMain.removeHandler('desktop:' + name); ipcMain.handle('desktop:' + name, () => ({ ok: true, value: fn() }));
    }
    globalThis.contentDownloadRequests = [];
    ipcMain.removeHandler('desktop:download-content');
    ipcMain.handle('desktop:download-content', (event, selection) => {
      if (event.senderFrame !== event.sender.mainFrame) throw new Error('NATIVE_CALLER_REJECTED');
      globalThis.contentDownloadRequests.push(selection); return { ok: true, value: { saved: true } };
    });
  });
  await page.route('**/circuit/explorer?**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Explorer fixture</title><a href="/circuit/content">Content</a>' }));
  await page.route('**/workspace/session', route => route.fulfill({ json: { authenticated: true, expiresAt: new Date(Date.now() + 3600000).toISOString() } }));
  const item = { contractId: 'content-revision.v1', sourceReference: { kind: 'owned-artifact', artifactId: 'page-a' }, contentRevision: 'r1', contentDigest: 'sha256:' + 'a'.repeat(64),
    byteLength: 100, mediaType: 'text/html', encoding: 'utf-8', filename: 'page.html', title: 'Native content fixture', publicationState: 'private', dependencyManifest: { manifestDigest: 'sha256:' + 'b'.repeat(64), entries: [] } };
  await page.route('**/workspace/content/**', route => route.fulfill({ json: new URL(route.request().url()).pathname.endsWith('/artifacts') ? { contractId: 'content-library.v1', items: [item], coverage: 'complete', nextCursor: null } : item }));
  await page.locator('#content-signin').click(); await page.locator('#endpoint').fill('https://content-fixture.invalid');
  await page.getByRole('button', { name: 'Use workspace', exact: true }).click();
  await page.locator('#username').fill('fixture'); await page.locator('#password').fill('fixture'); await page.locator('#auth-submit').click();
  await page.locator('#auth-dialog').waitFor({ state: 'hidden' });
  // Selecting a new account clears the prior workspace selection.
  await page.locator('[data-view=content]').click();
  const frame = page.frameLocator('#content-frame');
  await frame.getByRole('button', { name: 'Native content fixture', exact: true }).click();
  await frame.locator('#inspector-title').filter({ hasText: 'Native content fixture' }).waitFor();
  assert.equal(await frame.locator('body').getAttribute('data-desktop'), 'true');
  await frame.locator('#download-content').click();
  await frame.locator('#content-notice').filter({ hasText: 'Verified original HTML saved.' }).waitFor();
  const native = await app.evaluate(() => globalThis.contentDownloadRequests);
  assert.deepEqual(native, [{ sourceReference: item.sourceReference, contentRevision: 'r1', contentDigest: item.contentDigest }]);
  await frame.locator('#content-search').fill('Native');
  await page.locator('[data-view=explorer]').click();
  await page.frameLocator('#explorer-frame').getByRole('link', { name: 'Content', exact: true }).click();
  assert.equal(await page.locator('#content').isVisible(), true);
  assert.equal(await frame.locator('#content-search').inputValue(), 'Native');
  assert.equal(await frame.locator('#publish-content').isDisabled(), true);
  await page.screenshot({ path: path.join(output, 'content-native.png') });
  await page.locator('[data-view=connection]').click(); await page.locator('#logout').click();
  await page.locator('#auth-dialog').waitFor();
  assert.equal(await page.locator('#content-frame').getAttribute('src'), null);
  assert.deepEqual(errors, []); assert.deepEqual(writes, []);
  const result = { result: 'PASS', kind: 'native-shell-service-fixture', operationalAcceptance: false,
    checks: ['Content locked before session verification', 'shared Content frame', 'native download bridge passes only immutable selector', 'cross-workspace navigation retains selection', 'publishing disabled', 'sign-out clears Content frame', 'no capability admissions'] };
  await writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result, null, 2));
} finally { await app.close(); }
