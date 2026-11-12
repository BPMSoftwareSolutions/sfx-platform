// Native source-app qualification over the actual publication and content hosts.
// Uses the existing OS session; only harmless qualification content is published.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
import { configuration } from '../../clients/api/sfx-api.mjs';
const original = 'sha256:64e737ccc2f15c2f7e18420f7240fa59f95f4baa734a8196195e4f0333b5ee9a';
const revised = 'sha256:3e937d8c29549e61f6d2a2168237764606d93a22aca7b680b87e49bd937eca02';
const output = path.join(desktopRoot, '.test-output/content-publication-live'); await mkdir(output, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'sidefx-publication-live-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile }; delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX;
const connection = configuration({ auth: 'user' });
const api = async (route, input) => fetch(connection.endpoint + '/sfx/v1/content/' + route, { method: input ? 'POST' : 'GET',
  headers: { authorization: 'Bearer ' + connection.token, ...(input && { 'content-type': 'application/json' }) }, ...(input && { body: JSON.stringify(input) }) });
const app = await electron.launch({ args: [desktopRoot, '--endpoint=https://sfx-api-test.azurewebsites.net'], env, chromiumSandbox: true, timeout: 60000 });
let publicationId; const errors = [], normalizedPath = 'native-delivery-' + randomUUID();
try {
  const page = await app.firstWindow(); page.setDefaultTimeout(120000); page.on('pageerror', error => errors.push(error.message));
  await page.locator('#auth-dialog').waitFor({ state: 'hidden' }); await page.locator('[data-view=content]').click();
  const ui = page.frameLocator('#content-frame');
  const open = async digest => {
    await ui.locator('#open-reference').click(); await ui.locator('#reference-kind').selectOption('retained-digest');
    await ui.locator('#reference-value').fill(digest); await ui.locator('#reference-form button[type=submit]').click();
    await ui.locator('#source-json').filter({ hasText: digest }).waitFor({ state: 'attached' });
  };
  await open(original); await ui.locator('#publish-content').click();
  await ui.locator('#publication-path').fill(normalizedPath); await ui.locator('#confirm-publication').click();
  await ui.locator('#publication-review-title').filter({ hasText: 'Your page is live' }).waitFor();
  const canonicalUrl = await ui.locator('#publication-success-url').inputValue();
  const publicationRead = await (await api('publications')).json();
  publicationId = publicationRead.items.find(x => x.normalizedPath === normalizedPath)?.publicationId; assert.match(publicationId, /^[a-f0-9-]{36}$/);
  console.log(JSON.stringify({ stage: 'native-published', publicationId }));
  const opening = app.waitForEvent('window'); await ui.locator('#open-publication-url').click(); const full = await opening;
  await full.waitForURL(canonicalUrl); await full.getByRole('heading', { name: 'OV3 Content Delivery', exact: true }).waitFor();
  assert.deepEqual(await full.evaluate(() => ({ origin: self.origin, native: typeof window.sidefx, node: typeof require })), { origin: 'null', native: 'undefined', node: 'undefined' });
  await full.screenshot({ path: path.join(output, 'public.png') }); await full.close();
  await ui.locator('#cancel-publication').click(); await open(revised);
  assert.match(await ui.locator('#inspector-summary').innerText(), /^Private/);
  await ui.locator('#compare-publication').click();
  await ui.frameLocator('#comparison-selected-frame').getByRole('heading', { name: 'Confirm an update', exact: true }).waitFor();
  await ui.frameLocator('#comparison-live-frame').getByRole('heading', { name: 'Manage publication', exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'compare.png') }); await ui.locator('#close-comparison').click();
  await ui.locator('#update-publication').click(); await ui.locator('#confirm-publication').click();
  await ui.locator('#publication-review-title').filter({ hasText: 'Your page is live' }).waitFor();
  assert.equal(await ui.locator('#publication-success-url').inputValue(), canonicalUrl);
  const publicRead = await fetch(canonicalUrl); assert.equal(publicRead.status, 200);
  assert.equal('sha256:' + createHash('sha256').update(Buffer.from(await publicRead.arrayBuffer())).digest('hex'), revised);
  await ui.locator('#cancel-publication').click(); await ui.locator('#withdraw-publication').click(); await ui.locator('#confirm-publication').click();
  await ui.locator('#publication-review-title').filter({ hasText: 'Page unpublished' }).waitFor(); assert.equal((await fetch(canonicalUrl)).status, 404);
  const history = await (await api('publications/' + publicationId + '/history')).json(); assert.equal(history.matchingCount, 3);
  assert.deepEqual(errors, []);
  const result = { result: 'PASS', observedAt: new Date().toISOString(), kind: 'native-source-app-live-services', released: false, publicationId,
    checks: ['native publication review', 'anonymous delivery confirmation', 'isolated native public window', 'no native bridge', 'private newer revision', 'original comparison', 'stable URL update', 'withdrawal', 'retained history'] };
  await writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result));
} finally {
  if (!publicationId) { const state = await (await api('publications')).json(); publicationId = state.items?.find(x => x.normalizedPath === normalizedPath)?.publicationId; }
  if (publicationId) {
    const state = await (await api('publications/' + publicationId)).json(), current = state.items?.[0];
    if (current?.state === 'published') { const response = await api('publications/' + publicationId + '/withdraw', { idempotencyKey: randomUUID(), expectedPublicationRevision: current.publicationRevision }); console.log(JSON.stringify({ stage: 'cleanup', status: response.status, outcome: await response.json() })); }
  }
  await app.close();
}
