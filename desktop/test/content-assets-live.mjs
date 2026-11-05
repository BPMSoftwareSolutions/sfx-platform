// Native delivery of an actual owned package, with CSS, SVG and a private font.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
const output = path.join(desktopRoot, '.test-output/content-assets-live'); await mkdir(output, { recursive: true });
const env = { ...process.env, SFX_DESKTOP_USER_DATA: await mkdtemp(path.join(os.tmpdir(), 'sidefx-assets-live-')) };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX;
const app = await electron.launch({ args: [desktopRoot, '--endpoint=https://sfx-api-test.azurewebsites.net'], env, chromiumSandbox: true, timeout: 60000 });
const inspect = async body => body.evaluate(async () => {
  await document.fonts.ready;
  let parent; try { parent = window.parent.document.title; } catch (e) { parent = e.name; }
  return { origin: self.origin, color: getComputedStyle(document.body).color, image: document.querySelector('img').naturalWidth,
    font: [...document.fonts].find(x => x.family === 'OV3Qualification')?.status,
    native: typeof window.sidefx, node: typeof require, script: typeof window.assetScriptRan, cookies: document.cookie, parent };
});
const check = result => {
  assert.equal(result.origin, 'https://sidefx-content-staging.azurewebsites.net'); assert.equal(result.color, 'rgb(18, 52, 86)');
  assert.equal(result.image, 500); assert.equal(result.font, 'loaded'); assert.equal(result.native, 'undefined');
  assert.equal(result.node, 'undefined'); assert.equal(result.script, 'undefined'); assert.equal(result.cookies, '');
};
try {
  const page = await app.firstWindow(); page.setDefaultTimeout(120000);
  await page.locator('#auth-dialog').waitFor({ state: 'hidden' }); await page.locator('[data-view=content]').click();
  const ui = page.frameLocator('#content-frame');
  await ui.locator('#open-reference').click(); await ui.locator('#reference-kind').selectOption('owned-artifact');
  await ui.locator('#reference-value').fill('fdba1ceb-31f8-500d-129b-e1a8481fbecf'); await ui.locator('#reference-form button[type=submit]').click();
  await ui.locator('#source-json').filter({ hasText: '9987dc3a95bb510aa7d4e2a0baea8e664955706947d18284b7acd5e1e0da3a91' }).waitFor({ state: 'attached' });
  await ui.locator('#open-preview').click(); const doc = ui.frameLocator('#document-frame');
  await doc.getByRole('heading', { name: 'OV3 Asset Delivery', exact: true }).waitFor();
  const preview = await inspect(doc.locator('body')); check(preview); assert.equal(preview.parent, 'SecurityError');
  await page.screenshot({ path: path.join(output, 'preview.png') });
  const opening = app.waitForEvent('window'); await ui.locator('#full-page').click(); const full = await opening;
  full.setDefaultTimeout(120000); await full.getByRole('heading', { name: 'OV3 Asset Delivery', exact: true }).waitFor();
  const standalone = await inspect(full.locator('body')); check(standalone);
  await full.screenshot({ path: path.join(output, 'full-page.png') }); await full.close();
  const result = { result: 'PASS', observedAt: new Date().toISOString(), scope: 'native source app; actual owned package and live services', released: false, preview, standalone };
  await writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result));
} finally { await app.close(); }
