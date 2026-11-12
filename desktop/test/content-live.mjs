// Operational private rendering against the published API and isolated host.
// Uses the existing OS session without logging out or replacing it.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
const output = path.join(desktopRoot, '.test-output/content-live'); await mkdir(output, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'sidefx-content-live-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX;
const app = await electron.launch({ args: [desktopRoot, '--endpoint=https://sfx-api-test.azurewebsites.net'], env, chromiumSandbox: true, timeout: 60000 });
const results = [], errors = [];
try {
  const page = await app.firstWindow(); page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => { if (m.type() === 'error') console.log(JSON.stringify({ stage: 'browser-error', message: m.text().slice(0, 1000) })); });
  await page.locator('#auth-dialog').waitFor({ state: 'hidden', timeout: 60000 });
  await page.locator('[data-view=content]').click();
  const frame = page.frameLocator('#content-frame');
  for (const [kind, digest] of [
    ['article', 'sha256:64e737ccc2f15c2f7e18420f7240fa59f95f4baa734a8196195e4f0333b5ee9a'],
    ['converted', 'sha256:6af7f9cfcc6eb43e0ba0211eaaa881dbedd7613676ff39fb793612408363e55a'],
    ['topology', 'sha256:91d1825a29c410cc6b8fee13e4a892877918d2f03b6e924c02f1ecb5e092bed6']
  ]) {
    await frame.locator('#open-reference').click(); await frame.locator('#reference-kind').selectOption('retained-digest');
    await frame.locator('#reference-value').fill(digest); await frame.locator('#reference-form button[type=submit]').click();
    await frame.locator('#source-json').filter({ hasText: digest }).waitFor({ state: 'attached', timeout: 120000 });
    console.log(JSON.stringify({ stage: 'descriptor', kind }));
    const delivery = page.waitForResponse(r => r.url().startsWith('https://sidefx-content-staging.azurewebsites.net/private/'), { timeout: 120000 });
    await frame.locator('#open-preview').click(); assert.equal((await delivery).status(), 200);
    const document = frame.frameLocator('#document-frame'); await document.locator('body').waitFor();
    const boundary = await document.locator('body').evaluate(() => {
      let cookies, parent;
      try { cookies = window.document.cookie; } catch (e) { cookies = e.name; }
      try { parent = window.parent.document.title; } catch (e) { parent = e.name; }
      return { origin: self.origin, native: typeof window.sidefx, node: typeof require, cookies, parent };
    });
    assert.deepEqual(boundary, { origin: 'null', native: 'undefined', node: 'undefined', cookies: 'SecurityError', parent: 'SecurityError' });
    if (kind === 'topology') {
      await document.locator('#zoom-in').click(); assert.equal(await document.locator('#zoom-label').innerText(), '110%');
      assert.equal(await document.locator('img.circuit').evaluate(img => img.complete && img.naturalWidth > 0), true);
    } else await document.getByRole('heading', { name: kind === 'converted' ? 'OV3 Conversion Delivery' : 'OV3 Content Delivery', exact: true }).waitFor();
    const opening = app.waitForEvent('window', { timeout: 120000 }); await frame.locator('#full-page').click(); const full = await opening;
    await full.waitForURL('https://sidefx-content-staging.azurewebsites.net/private/**', { timeout: 120000 });
    assert.equal(await full.evaluate(() => self.origin), 'null'); assert.equal(await full.evaluate(() => typeof window.sidefx), 'undefined');
    assert.equal(await full.evaluate(() => typeof require), 'undefined'); await full.close();
    await page.screenshot({ path: path.join(output, kind + '.png') });
    results.push({ kind, contentDigest: digest, preview: true, opaqueOrigin: true, nativeBridgeAbsent: true, fullPage: true });
    console.log(JSON.stringify(results.at(-1)));
  }
  assert.deepEqual(errors, []);
  const receipt = { result: 'PASS', kind: 'native-source-app-live-services', observedAt: new Date().toISOString(), released: false, results };
  await writeFile(path.join(output, 'result.json'), JSON.stringify(receipt, null, 2) + '\n'); console.log(JSON.stringify(receipt));
} finally { await app.close(); }
