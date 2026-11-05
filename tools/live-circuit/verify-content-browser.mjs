// Explicit local fixtures qualify the client. They are not operational acceptance.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
const require = createRequire(new URL('../../desktop/package.json', import.meta.url));
const { chromium } = require('playwright');
const output = new URL('../../artifacts/ov3-content/client-qualification/', import.meta.url);
await mkdir(output, { recursive: true });
const raw = Buffer.from('<!doctype html><html lang="en"><title>Estate café</title><p>Résumé — original bytes.</p></html>');
const digest = value => 'sha256:' + createHash('sha256').update(value).digest('hex');
const pageItem = (id, title, status) => ({ contractId: 'content-revision.v1', sourceReference: { kind: 'owned-artifact', artifactId: id }, contentRevision: 'r1',
  title, filename: id + '.html', contentDigest: digest(raw), byteLength: raw.length, mediaType: 'text/html', encoding: 'utf-8', publicationState: status,
  collectionId: 'field-notes', collectionName: 'Field notes', updatedAt: '2026-11-05T12:00:00Z', dependencyManifest: { manifestDigest: digest(Buffer.from('[]')), entries: [] } });
const pages = [pageItem('article-a', 'Working with an agent estate', 'private'), pageItem('article-b', 'Publication guide', 'published')];
let mode = 'unavailable', mismatch = false, denied = false;
const calls = [], requests = [], errors = [];
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://fixture.invalid'); requests.push({ method: req.method, path: url.pathname });
  if (url.pathname === '/workspace/session') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ authenticated: true, expiresAt: new Date(Date.now() + 3600000).toISOString() }));
  if (url.pathname.startsWith('/workspace/')) {
    const response = await declaredWorkspaceResponse(url, req.method, async route => {
      calls.push(route);
      if (denied) return Response.json({ error: { code: 'CONTENT_DENIED' } }, { status: 403 });
      if (mode === 'unavailable') return Response.json({ error: { code: 'OPERATION_NOT_DECLARED' } }, { status: 404 });
      if (route.includes('/body')) return new Response(mismatch ? Buffer.alloc(raw.length) : raw, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      if (route.includes('/artifacts?')) return Response.json({ contractId: 'content-library.v1', coverage: 'complete', nextCursor: null, items: pages });
      const selected = pages.find(item => route.split('?')[0].endsWith('/' + item.sourceReference.artifactId));
      return selected ? Response.json(selected) : Response.json({ error: { code: 'CONTENT_NOT_FOUND' } }, { status: 404 });
    });
    return res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
  }
  const asset = CIRCUIT_FILES.get(url.pathname);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': asset[1] }); res.end(await readFile(new URL('../../live-circuit/circuit/' + asset[0], import.meta.url)));
});
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1512, height: 982 }, acceptDownloads: true });
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/circuit/content');
  await page.locator('#content-error-title').filter({ hasText: 'Content service is not available yet' }).waitFor();
  assert.equal(await page.locator('#library-empty').isVisible(), false);
  assert.equal(await page.locator('#publish-content').isDisabled(), true);
  assert.equal(await page.locator('[data-status=published]').isDisabled(), true);
  await page.evaluate(() => { window.contentLandmarks = [document.querySelector('main'), document.querySelector('.page-inspector'), document.querySelector('.content-surface')]; });
  await page.screenshot({ path: new URL('01-service-unavailable.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: true });
  mode = 'ready'; await page.locator('#retry-content').click(); await page.locator('#content-rows tr').nth(1).waitFor();
  assert.equal(await page.locator('[data-status=published]').isDisabled(), false);
  assert.equal(await page.evaluate(() => window.contentLandmarks.every(node => node.isConnected)), true);
  await page.locator('#content-search').fill('agent'); assert.equal(await page.locator('#content-rows tr').count(), 1);
  await page.getByRole('button', { name: 'Working with an agent estate', exact: true }).click();
  await page.locator('#inspector-title').filter({ hasText: 'Working with an agent estate' }).waitFor();
  await page.screenshot({ path: new URL('02-library.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: true });
  await page.locator('#open-preview').click();
  assert.equal(await page.locator('#preview-view').isVisible(), true);
  assert.equal(await page.locator('#full-page').isDisabled(), true);
  assert.equal(await page.locator('#document-frame').isHidden(), true, 'Unavailable preview leaves the client-mounted frame hidden');
  assert.equal(await page.locator('#document-frame').getAttribute('src'), 'about:blank', 'Unavailable preview does not navigate to document bytes');
  assert.equal(await page.locator('[srcdoc]').count(), 0, 'Original HTML never enters a privileged document');
  await page.locator('#back-content').click(); assert.equal(await page.locator('#content-search').inputValue(), 'agent');
  const pendingDownload = page.waitForEvent('download'); await page.locator('#download-content').click();
  const downloaded = await pendingDownload; assert.deepEqual(await readFile(await downloaded.path()), raw);
  mismatch = true; await page.locator('#download-content').click();
  await page.locator('#content-error-title').filter({ hasText: 'This revision could not be verified' }).waitFor();
  assert.equal(await page.locator('#inspector-title').innerText(), 'Working with an agent estate');
  mismatch = false; await page.locator('#open-reference').click(); await page.locator('#reference-value').fill('article-b');
  await page.locator('#reference-form').getByRole('button', { name: 'Open page', exact: true }).click();
  await page.locator('#inspector-title').filter({ hasText: 'Publication guide' }).waitFor();
  await page.locator('#open-reference').click(); await page.keyboard.press('Escape');
  assert.equal(await page.locator('#open-reference').evaluate(node => node === document.activeElement), true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: new URL('03-narrow.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: true });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'No page-level horizontal overflow');
  denied = true; await page.locator('#refresh-content').click();
  await page.locator('#content-error-title').filter({ hasText: 'Page not available' }).waitFor();
  assert.equal(await page.locator('#content-rows tr').count(), 0);
  assert.equal(await page.locator('#inspector-title').innerText(), 'Select a page');
  assert.deepEqual(errors, []); assert(requests.every(x => x.method === 'GET'));
  assert(calls.every(route => route.startsWith('/sfx/v1/content/')));
  const result = { result: 'PASS', kind: 'local-client-fixture', operationalAcceptance: false,
    checks: ['mounted panes survive unavailable read', 'failure is not empty', 'search and selection', 'preview explicitly gated', 'exact-byte download', 'integrity failure retains metadata', 'reference dialog and Escape focus', 'narrow layout', 'denial clears protected state', 'GET only with no reader jobs'], requests: requests.length, apiReads: calls.length };
  await writeFile(new URL('result.json', output), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result, null, 2));
} finally { await browser.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
