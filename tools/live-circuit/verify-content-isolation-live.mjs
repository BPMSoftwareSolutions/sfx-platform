// Live staged API and isolated host; the shared workspace UI is served locally.
// This verifies real delivery, not deployment of the browser or native release.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { configuration } from '../../clients/api/sfx-api.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { contentOrigin, createPrivateContentView } from '../../clients/api/content-view.mjs';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
const require = createRequire(new URL('../../desktop/package.json', import.meta.url));
const { chromium } = require('playwright');
const connection = configuration({ auth: 'user' }), secret = randomBytes(24).toString('hex');
const output = new URL('../../artifacts/ov3-content/isolated-live/', import.meta.url); await mkdir(output, { recursive: true });
const reads = [], errors = []; let origin;
const forward = async route => { reads.push(route.split('?')[0]); return fetch(connection.endpoint + route, { headers: { authorization: 'Bearer ' + connection.token }, redirect: 'error', signal: AbortSignal.timeout(90000) }); };
const server = createServer(async (req, res) => {
  res.setHeader('cache-control', 'no-store'); res.setHeader('referrer-policy', 'no-referrer');
  res.setHeader('content-security-policy', `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; frame-src ${contentOrigin}; form-action ${contentOrigin}; object-src 'none'; base-uri 'none'`);
  try {
    if (req.headers.cookie !== 'live-content-check=' + secret) return res.writeHead(403).end();
    const url = new URL(req.url, origin); let response;
    if (url.pathname === '/workspace/session') {
      const read = await forward('/sfx/v1/session'), identity = await read.json();
      response = Response.json({ authenticated: read.ok, expiresAt: identity.sessionExpiresAt ?? identity.expiresAt }, { status: read.status });
    } else if (url.pathname === '/workspace/content/views' && req.method === 'POST') {
      if (req.headers.origin !== origin) return res.writeHead(403).end();
      const chunks = []; let count = 0;
      for await (const chunk of req) { count += chunk.length; if (count > 4096) return res.writeHead(413).end(); chunks.push(chunk); }
      response = await createPrivateContentView(JSON.parse(Buffer.concat(chunks).toString()), { token: connection.token });
    } else if (url.pathname.startsWith('/workspace/')) response = await declaredWorkspaceResponse(url, req.method, forward);
    if (response) return res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
    const asset = CIRCUIT_FILES.get(url.pathname); if (!asset) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': asset[1] }); res.end(await readFile(new URL('../../live-circuit/circuit/' + asset[0], import.meta.url)));
  } catch { if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' }).end('{"error":"LIVE_CHECK_READ_FAILED"}'); else res.destroy(); }
});
server.listen(0, '127.0.0.1'); await once(server, 'listening'); origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1050 } });
  await context.addCookies([{ name: 'live-content-check', value: secret, url: origin, httpOnly: true }]);
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  page.on('console', message => { if (message.type() === 'error') console.log(JSON.stringify({ stage: 'browser-error', message: message.text().slice(0, 1000) })); });
  const documents = [
    ['article', 'sha256:64e737ccc2f15c2f7e18420f7240fa59f95f4baa734a8196195e4f0333b5ee9a'],
    ['converted', 'sha256:6af7f9cfcc6eb43e0ba0211eaaa881dbedd7613676ff39fb793612408363e55a'],
    ['topology', 'sha256:91d1825a29c410cc6b8fee13e4a892877918d2f03b6e924c02f1ecb5e092bed6']
  ];
  const results = [];
  for (const [kind, digest] of documents) {
    await page.goto(origin + '/circuit/content?contentDigest=' + encodeURIComponent(digest));
    await page.locator('#source-json').filter({ hasText: digest }).waitFor({ state: 'attached', timeout: 120000 });
    console.log(JSON.stringify({ stage: 'descriptor', kind }));
    const response = page.waitForResponse(r => r.url().startsWith(contentOrigin + '/private/') && r.request().isNavigationRequest(), { timeout: 120000 });
    const viewResponse = page.waitForResponse(r => r.url().endsWith('/workspace/content/views'), { timeout: 90000 });
    await page.locator('#open-preview').click();
    console.log(JSON.stringify({ stage: 'private-view', kind, status: (await viewResponse).status() }));
    const delivered = await response; assert.equal(delivered.status(), 200);
    console.log(JSON.stringify({ stage: 'document', kind, status: delivered.status() }));
    const frame = page.frameLocator('#document-frame');
    await frame.locator('body').waitFor();
    const boundary = await frame.locator('body').evaluate(() => {
      let cookies, parent;
      try { cookies = document.cookie; } catch (e) { cookies = e.name; }
      try { parent = window.parent.document.title; } catch (e) { parent = e.name; }
      return { origin: self.origin, cookies, parent, native: typeof window.sidefx, node: typeof require };
    });
    assert.deepEqual(boundary, { origin: 'null', cookies: 'SecurityError', parent: 'SecurityError', native: 'undefined', node: 'undefined' });
    const csp = delivered.headers()['content-security-policy']; assert.match(csp, /connect-src 'none'/); assert.doesNotMatch(csp, /allow-same-origin/);
    if (kind !== 'topology') {
      await frame.getByRole('heading', { name: kind === 'converted' ? 'OV3 Conversion Delivery' : 'OV3 Content Delivery', exact: true }).waitFor(); assert.match(csp, /script-src 'none'/);
      await page.locator('#preview-mobile').click(); assert.ok((await page.locator('#document-frame').boundingBox()).width <= 390);
      await page.locator('#preview-desktop').click();
      await page.waitForFunction(() => document.querySelector('#document-frame').clientWidth > 390);
    } else {
      await frame.locator('#capability-title').filter({ hasText: 'read-owned-html-source' }).waitFor();
      await frame.locator('#zoom-in').click(); assert.equal(await frame.locator('#zoom-label').innerText(), '110%');
      await frame.locator('#zoom-fit').click(); assert.equal(await frame.locator('#zoom-label').innerText(), '100%');
      await frame.locator('#components a').first().click(); await frame.locator('#inspector dl').waitFor();
      assert.equal(await frame.locator('img.circuit').evaluate(img => img.complete && img.naturalWidth > 0), true);
    }
    const anonymous = await browser.newContext();
    assert.equal((await anonymous.request.get(delivered.url())).status(), 404); await anonymous.close();
    const popup = page.waitForEvent('popup'); await page.locator('#full-page').click(); const full = await popup;
    await full.waitForURL(contentOrigin + '/private/**', { timeout: 120000 }); await full.locator('body').waitFor();
    assert.equal(await full.evaluate(() => self.origin), 'null'); await full.close();
    console.log(JSON.stringify({ stage: 'layout', kind, bounds: await frame.locator('body').evaluate(() => ({ viewport: innerWidth, body: document.body.clientWidth, root: document.documentElement.clientWidth, bounds: document.body.getBoundingClientRect().toJSON() })) }));
    await page.screenshot({ path: new URL(kind + '.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: true });
    results.push({ kind, contentDigest: digest, delivered: true, opaqueOrigin: true, anonymousDenied: true, fullPage: true });
    console.log(JSON.stringify(results.at(-1)));
  }
  assert.deepEqual(errors, []);
  const receipt = { result: 'PASS', observedAt: new Date().toISOString(), scope: 'local shared workspace UI; live API and isolated staging host', browserReleased: false,
    contentOrigin, results, APIReadCount: reads.length, runAdmissions: 0 };
  await writeFile(new URL('result.json', output), JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify(receipt));
} finally { await browser.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
