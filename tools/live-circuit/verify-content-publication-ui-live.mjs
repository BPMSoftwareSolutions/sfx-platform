// Real publish/compare/update/withdraw UI journey. Only the harmless delivery
// qualification article is published, and finally always withdraws it.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { contentLiveHost } from './content-live-host.mjs';
const require = createRequire(new URL('../../desktop/package.json', import.meta.url));
const { chromium } = require('playwright');
const original = 'sha256:64e737ccc2f15c2f7e18420f7240fa59f95f4baa734a8196195e4f0333b5ee9a';
const revised = process.env.SFX_CONTENT_QUALIFICATION_REVISION;
assert.match(revised ?? '', /^sha256:[a-f0-9]{64}$/); assert.notEqual(revised, original);
const output = new URL('../../artifacts/ov3-content/publication-ui-live/', import.meta.url); await mkdir(output, { recursive: true });
const host = await contentLiveHost(), browser = await chromium.launch({ channel: 'msedge', headless: true });
let publicationId;
const hash = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
const publicBytes = async url => { const response = await fetch(url, { redirect: 'error' }); assert.equal(response.status, 200); return Buffer.from(await response.arrayBuffer()); };
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1100 } }); await context.addCookies([host.cookie]);
  const page = await context.newPage(), errors = []; page.setDefaultTimeout(120000); page.on('pageerror', error => errors.push(error.message));
  const capture = name => page.screenshot({ path: fileURLToPath(new URL(name + '.png', output)), fullPage: true });
  const open = async digest => { await page.goto(host.origin + '/circuit/content?contentDigest=' + encodeURIComponent(digest)); await page.locator('#source-json').filter({ hasText: digest }).waitFor({ state: 'attached' }); };
  await open(original); await page.waitForFunction(() => !document.querySelector('#publish-content').disabled);
  await page.locator('#publish-content').click(); await page.locator('#publication-path').fill('ui-delivery-' + randomUUID());
  assert.equal(await page.locator('#publication-review-title').innerText(), 'Review publication');
  assert.match(await page.locator('#publication-scope-copy').innerText(), /Other pages.*stay private/); await capture('review');
  const interruption = process.env.SFX_CONTENT_INTERRUPT_BEFORE === '1' ? 'before' : 'after';
  host.interruptWrite(interruption); await page.locator('#confirm-publication').click();
  await page.locator('#publication-feedback').filter({ hasText: 'final result is not confirmed' }).waitFor();
  if (interruption === 'after') { assert.equal(host.outcomes.at(-1).status, 200); publicationId = host.outcomes.at(-1).body.publicationId; }
  console.log(JSON.stringify({ stage: 'interrupted-' + interruption, publicationId }));
  await page.reload(); await page.locator('#check-pending-publication').waitFor();
  assert.equal(await page.locator('#publish-content').isDisabled(), true);
  await page.locator('#check-pending-publication').click();
  if (interruption === 'before') { await page.locator('#retry-pending-publication').waitFor(); await page.locator('#retry-pending-publication').click(); }
  await page.locator('#publication-review-title').filter({ hasText: 'Your page is live' }).waitFor();
  publicationId = host.outcomes.at(-1).body.publicationId;
  const canonicalUrl = await page.locator('#publication-success-url').inputValue();
  assert.equal(hash(await publicBytes(canonicalUrl)), original); await capture('published');
  assert.equal(host.outcomes.length, 1); await page.locator('#cancel-publication').click();
  console.log(JSON.stringify({ stage: 'reconciled-without-second-write', publicationId }));
  await open(revised); await page.locator('#publication-select option[value="' + publicationId + '"]').waitFor({ state: 'attached' });
  await page.locator('#publication-select').selectOption(publicationId);
  assert.match(await page.locator('#inspector-summary').innerText(), /^Private/);
  assert.equal(hash(await publicBytes(canonicalUrl)), original);
  await page.locator('#compare-publication').click();
  await page.frameLocator('#comparison-selected-frame').getByRole('heading', { name: 'Confirm an update', exact: true }).waitFor();
  await page.frameLocator('#comparison-live-frame').getByRole('heading', { name: 'Manage publication', exact: true }).waitFor();
  assert.equal(await page.frameLocator('#comparison-live-frame').getByRole('heading', { name: 'Confirm an update', exact: true }).count(), 0);
  await capture('compare'); await page.locator('#close-comparison').click();
  await page.locator('#update-publication').click(); await page.locator('#confirm-publication').click();
  await page.locator('#publication-review-title').filter({ hasText: 'Your page is live' }).waitFor();
  assert.equal(await page.locator('#publication-success-url').inputValue(), canonicalUrl);
  assert.equal(hash(await publicBytes(canonicalUrl)), revised); await page.locator('#cancel-publication').click();
  console.log(JSON.stringify({ stage: 'different-revision-stable-url', publicationId }));
  await page.locator('#read-publication-history').click(); await page.locator('#publication-history li').filter({ hasText: original.slice(7, 19) }).waitFor();
  assert.equal(await page.locator('#publication-history button').count(), 2); await capture('history');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#withdraw-publication').click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await capture('withdraw-mobile');
  await page.locator('#confirm-publication').click(); await page.locator('#publication-review-title').filter({ hasText: 'Page unpublished' }).waitFor();
  assert.equal((await fetch(canonicalUrl)).status, 404);
  assert.equal((await host.api('/sfx/v1/content/resolve?contentDigest=' + encodeURIComponent(original))).status, 200);
  assert.equal((await host.api('/sfx/v1/content/resolve?contentDigest=' + encodeURIComponent(revised))).status, 200);
  assert.deepEqual(errors, []);
  assert.equal(host.calls.some(x => x.route.startsWith('/sfx/v1/runs')), false);
  const receipt = { result: 'PASS', observedAt: new Date().toISOString(), scope: 'local shared UI; actual staging API and isolated host', released: false,
    publicationId, interruption, originalDigest: original, revisedDigest: revised, writes: host.outcomes, checks: ['review', 'uncertain response', 'reload and receipt recovery',
      'no duplicate write', 'anonymous exact HTML', 'new revision stays private', 'original document comparison', 'explicit stable URL update', 'history', 'narrow withdrawal review', 'withdrawal', 'private originals retained', 'no run admissions'] };
  await writeFile(new URL('result.json', output), JSON.stringify(receipt, null, 2) + '\n'); console.log(JSON.stringify(receipt));
} finally {
  publicationId ||= host.outcomes.find(x => x.status === 200)?.body.publicationId;
  if (publicationId) {
    const state = await (await host.api('/sfx/v1/content/publications/' + publicationId)).json(), current = state.items?.[0];
    if (current?.state === 'published') {
      const response = await host.api('/sfx/v1/content/publications/' + publicationId + '/withdraw', 'POST', JSON.stringify({ idempotencyKey: randomUUID(), expectedPublicationRevision: current.publicationRevision }));
      console.log(JSON.stringify({ stage: 'cleanup', status: response.status, outcome: await response.json() }));
    }
  }
  await browser.close(); await host.close();
}
