// Uses owned originals retained through the installed artifact-change writer.
// Checks actual authenticated/anonymous asset delivery; withdraws its publication.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { contentLiveHost } from './content-live-host.mjs';
const { chromium } = createRequire(new URL('../../desktop/package.json', import.meta.url))('playwright');
const host = await contentLiveHost(), browser = await chromium.launch({ channel: 'msedge', headless: true });
const output = new URL('../../artifacts/ov3-content/assets-live/', import.meta.url); await mkdir(output, { recursive: true });
const digest = value => 'sha256:' + createHash('sha256').update(value).digest('hex');
let publicationId;
try {
  const library = await (await host.api('/sfx/v1/content/artifacts?collectionId=e55ad4df-2013-4c23-bfca-a05eb1f63617')).json();
  const item = library.items.find(x => x.filename === 'asset article.html'); assert.ok(item, 'run the declared artifact qualification preparation first');
  const detail = await (await host.api('/sfx/v1/content/artifacts/' + item.sourceReference.artifactId)).json();
  assert.equal(detail.dependencyStatus, 'COMPLETE'); assert.equal(detail.dependencyManifest.entries.length, 4); assert.equal(detail.renderingProfileVersion, '2');
  assert.equal(detail.dependencyManifest.entries.some(x => x.path === 'private.html'), false);
  const context = await browser.newContext({ viewport: { width: 1400, height: 1000 } }); await context.addCookies([host.cookie]);
  const page = await context.newPage(); page.setDefaultTimeout(120000); const responses = [];
  page.on('response', r => { if (r.url().startsWith('https://sidefx-content-staging.azurewebsites.net/private/')) responses.push(r); });
  await page.goto(host.origin + '/circuit/content?artifactId=' + item.sourceReference.artifactId);
  await page.locator('#source-json').filter({ hasText: item.contentDigest }).waitFor({ state: 'attached' });
  await page.locator('#open-preview').click();
  const document = page.frameLocator('#document-frame'); await document.getByRole('heading', { name: 'OV3 Asset Delivery', exact: true }).waitFor();
  await document.locator('body').evaluate(async () => { await document.fonts.ready; });
  const loaded = await document.locator('body').evaluate(() => {
    let parent; try { parent = window.parent.document.title; } catch (e) { parent = e.name; }
    return { origin: self.origin, color: getComputedStyle(document.body).color, image: document.querySelector('img').naturalWidth,
      font: document.fonts.check('48px OV3Qualification', 'AAA'), fonts: [...document.fonts].map(x => ({ family: x.family, status: x.status })),
      native: typeof window.sidefx, node: typeof require, script: typeof window.assetScriptRan, cookies: document.cookie, parent };
  });
  assert.equal(loaded.origin, 'https://sidefx-content-staging.azurewebsites.net'); assert.equal(loaded.color, 'rgb(18, 52, 86)');
  assert.ok(loaded.image > 0); assert.equal(loaded.font, true); assert.equal(loaded.fonts.find(x => x.family === 'OV3Qualification')?.status, 'loaded');
  assert.equal(loaded.native, 'undefined'); assert.equal(loaded.node, 'undefined'); assert.equal(loaded.script, 'undefined'); assert.equal(loaded.cookies, ''); assert.equal(loaded.parent, 'SecurityError');
  const documentResponse = responses.find(x => x.request().isNavigationRequest()); assert.ok(documentResponse);
  const base = new URL('.', documentResponse.url());
  for (const entry of detail.dependencyManifest.entries) {
    const url = new URL(entry.path, base).href, response = responses.find(x => x.url() === url); assert.ok(response, 'browser fetched ' + entry.path); assert.equal(response.status(), 200);
    assert.equal(digest(await response.body()), entry.contentDigest); assert.equal((await fetch(url)).status, 404);
  }
  await page.screenshot({ path: fileURLToPath(new URL('private.png', output)), fullPage: true });
  await page.locator('#publish-content').click(); await page.locator('#publication-path').fill('assets-delivery-' + randomUUID());
  await page.locator('#confirm-publication').click(); await page.locator('#publication-review-title').filter({ hasText: 'Your page is live' }).waitFor();
  publicationId = host.outcomes.at(-1).body.publicationId;
  const canonicalUrl = await page.locator('#publication-success-url').inputValue(), publicBase = new URL('.', canonicalUrl);
  const anonymous = await browser.newContext({ viewport: { width: 390, height: 844 } }), publicPage = await anonymous.newPage();
  await publicPage.goto(canonicalUrl); await publicPage.evaluate(async () => { await document.fonts.ready; });
  assert.equal(await publicPage.evaluate(() => document.fonts.check('48px OV3Qualification', 'AAA')), true);
  assert.equal(await publicPage.locator('img').evaluate(x => x.naturalWidth > 0), true);
  assert.equal(await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(digest(Buffer.from(await (await fetch(canonicalUrl)).arrayBuffer())), item.contentDigest);
  for (const entry of detail.dependencyManifest.entries) {
    const response = await fetch(new URL(entry.path, publicBase)); assert.equal(response.status, 200); assert.equal(digest(Buffer.from(await response.arrayBuffer())), entry.contentDigest);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  assert.equal((await fetch(new URL('private.html', publicBase))).status, 404);
  await publicPage.screenshot({ path: fileURLToPath(new URL('public-mobile.png', output)), fullPage: true });
  await page.locator('#cancel-publication').click(); await page.locator('#withdraw-publication').click(); await page.locator('#confirm-publication').click();
  await page.locator('#publication-review-title').filter({ hasText: 'Page unpublished' }).waitFor();
  await publicPage.reload(); await publicPage.getByRole('heading', { name: 'Page not available', exact: true }).waitFor();
  for (const entry of detail.dependencyManifest.entries) assert.equal((await fetch(new URL(entry.path, publicBase))).status, 404);
  assert.equal((await host.api('/sfx/v1/content/artifacts/' + item.sourceReference.artifactId + '/revisions/' + encodeURIComponent(item.contentRevision) + '/assets?path=styles%2Farticle.css')).status, 200);
  const result = { result: 'PASS', observedAt: new Date().toISOString(), scope: 'actual owned artifact writer output; local shared UI; staging API and isolated host', released: false,
    artifactId: item.sourceReference.artifactId, contentDigest: item.contentDigest, manifest: detail.dependencyManifest, publicationId, state: 'withdrawn', loaded,
    checks: ['CSS import', 'relative SVG', 'authenticated font', 'private asset anonymous denial', 'script/native/app-cookie isolation', 'public exact bytes', 'mobile reading', 'unlisted sibling denial', 'withdrawal of every asset', 'private assets retained'] };
  await writeFile(new URL('result.json', output), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result));
} finally {
  publicationId ||= host.outcomes.find(x => x.status === 200)?.body.publicationId;
  if (publicationId) {
    const state = await (await host.api('/sfx/v1/content/publications/' + publicationId)).json(), current = state.items?.[0];
    if (current?.state === 'published') { const response = await host.api('/sfx/v1/content/publications/' + publicationId + '/withdraw', 'POST', JSON.stringify({ idempotencyKey: randomUUID(), expectedPublicationRevision: current.publicationRevision })); console.log(JSON.stringify({ stage: 'cleanup', status: response.status, outcome: await response.json() })); }
  }
  await browser.close(); await host.close();
}
