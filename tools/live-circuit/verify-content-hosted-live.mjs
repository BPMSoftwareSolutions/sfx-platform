// Qualifies the deployed hosted UI using the current user's existing session.
// Session material remains in memory; only harmless qualification pages publish.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { configuration } from '../../clients/api/sfx-api.mjs';
const { chromium } = createRequire(new URL('../../desktop/package.json', import.meta.url))('playwright');
const connection = configuration({ auth: 'user' }), origin = 'https://sidefx-web-staging.azurewebsites.net';
const original = 'sha256:64e737ccc2f15c2f7e18420f7240fa59f95f4baa734a8196195e4f0333b5ee9a';
const revised = 'sha256:3e937d8c29549e61f6d2a2168237764606d93a22aca7b680b87e49bd937eca02';
const hash = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
const api = async (path, input) => fetch(connection.endpoint + '/sfx/v1/content/' + path, { method: input ? 'POST' : 'GET', signal: AbortSignal.timeout(195000),
  headers: { authorization: 'Bearer ' + connection.token, ...(input && { 'content-type': 'application/json' }) }, ...(input && { body: JSON.stringify(input) }) });
const output = new URL('../../artifacts/ov3-content/hosted-live/', import.meta.url); await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true }), normalizedPath = 'hosted-qualification-' + randomUUID();
let publicationId, release;
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1050 }, acceptDownloads: true });
  await context.addCookies([{ name: '__Host-sfx-session', value: connection.token, url: origin, secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const page = await context.newPage(), errors = [], calls = []; page.setDefaultTimeout(120000);
  page.on('pageerror', error => errors.push(error.message)); page.on('request', r => calls.push({ method: r.method(), path: new URL(r.url()).pathname }));
  const capture = name => page.screenshot({ path: fileURLToPath(new URL(name + '.png', output)), fullPage: true });
  const open = async digest => {
    const response = await page.goto(origin + '/circuit/content?contentDigest=' + encodeURIComponent(digest)); assert.equal(response.status(), 200);
    release ||= response.headers()['x-sfx-frontend-revision']; assert.equal(response.headers()['x-sfx-frontend-revision'], release);
    await page.locator('#source-json').filter({ hasText: digest }).waitFor({ state: 'attached' });
  };
  await open(original); assert.ok(release); await page.locator('#open-preview').click();
  await page.frameLocator('#document-frame').getByRole('heading', { name: 'OV3 Content Delivery', exact: true }).waitFor();
  await capture('private');
  const downloading = page.waitForEvent('download'); await page.locator('#download-content').click(); const downloaded = await downloading;
  assert.equal(hash(await readFile(await downloaded.path())), original);
  await page.locator('#publish-content').click(); await page.locator('#publication-path').fill(normalizedPath); await capture('review');
  await page.locator('#confirm-publication').click(); await page.locator('#publication-review-title').filter({ hasText: 'Your page is live' }).waitFor();
  const canonicalUrl = await page.locator('#publication-success-url').inputValue(); await capture('published');
  const listed = await (await api('publications')).json(); publicationId = listed.items.find(x => x.normalizedPath === normalizedPath)?.publicationId; assert.ok(publicationId);
  const anon = await browser.newContext({ viewport: { width: 390, height: 844 } }), reader = await anon.newPage();
  const delivered = await reader.goto(canonicalUrl); assert.equal(delivered.status(), 200); assert.equal(hash(await delivered.body()), original);
  assert.equal(await reader.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await reader.screenshot({ path: fileURLToPath(new URL('public-mobile.png', output)), fullPage: true });
  await page.locator('#cancel-publication').click(); await open(revised);
  await page.locator('#publication-select option[value="' + publicationId + '"]').waitFor({ state: 'attached' }); await page.locator('#publication-select').selectOption(publicationId);
  assert.match(await page.locator('#inspector-summary').innerText(), /^Private/);
  assert.equal(hash(Buffer.from(await (await fetch(canonicalUrl)).arrayBuffer())), original);
  await page.locator('#compare-publication').click();
  await page.frameLocator('#comparison-selected-frame').getByRole('heading', { name: 'Confirm an update', exact: true }).waitFor();
  await page.frameLocator('#comparison-live-frame').getByRole('heading', { name: 'Manage publication', exact: true }).waitFor();
  await capture('compare'); await page.locator('#close-comparison').click();
  await page.locator('#update-publication').click(); await page.locator('#confirm-publication').click();
  await page.locator('#publication-review-title').filter({ hasText: 'Your page is live' }).waitFor();
  assert.equal(await page.locator('#publication-success-url').inputValue(), canonicalUrl); assert.equal(hash(Buffer.from(await (await fetch(canonicalUrl)).arrayBuffer())), revised);
  await page.locator('#cancel-publication').click(); await page.locator('#read-publication-history').click();
  await page.locator('#publication-history li').filter({ hasText: original.slice(7, 19) }).waitFor();
  await page.locator('#withdraw-publication').click(); await page.locator('#confirm-publication').click();
  await page.locator('#publication-review-title').filter({ hasText: 'Page unpublished' }).waitFor();
  await reader.reload(); await reader.getByRole('heading', { name: 'Page not available', exact: true }).waitFor();
  assert.equal((await fetch(canonicalUrl)).status, 404); assert.equal((await api('resolve?' + new URLSearchParams({ contentDigest: revised }))).status, 200);
  assert.deepEqual(errors, []); assert.equal(calls.some(x => x.path === '/workspace/runs'), false);
  const result = { result: 'PASS', observedAt: new Date().toISOString(), origin, frontendRevision: release, publicationId, state: 'withdrawn',
    checks: ['deployed private preview', 'exact original download', 'explicit publish review', 'anonymous digest confirmation', 'mobile public reading', 'new revision private', 'isolated comparison', 'stable URL update', 'revision history', 'withdrawal', 'private original retained', 'no capability admission'] };
  await writeFile(new URL('result.json', output), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result));
} finally {
  if (!publicationId) { const listed = await (await api('publications')).json(); publicationId = listed.items?.find(x => x.normalizedPath === normalizedPath)?.publicationId; }
  if (publicationId) {
    const current = (await (await api('publications/' + publicationId)).json()).items?.[0];
    if (current?.state === 'published') { const removed = await api('publications/' + publicationId + '/withdraw', { idempotencyKey: randomUUID(), expectedPublicationRevision: current.publicationRevision }); console.log(JSON.stringify({ cleanup: removed.status, publicationId })); }
  }
  await browser.close();
}
