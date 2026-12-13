// Real browser, actual login page, synthetic HTTP service and injected failures.
// This qualifies acceptance machinery; it does not claim a real identity login.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { recordBrowserPageErrors } from './browser-page-errors.mjs';
import { submitBrowserSession } from './browser-session-submission.mjs';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';

const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const root = new URL('../../live-circuit/circuit/', import.meta.url);
const form = '[data-pp-form="sign-in"]';
let mode = 'rejected';
const server = http.createServer(async (req, res) => {
  if (req.url === '/workspace/session') {
    if (req.method === 'POST' && mode === 'pending') return;
    if (req.method === 'POST' && mode === 'network') { req.socket.destroy(); return; }
    res.writeHead(req.method === 'POST' ? mode === 'unavailable' ? 503 : 401 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(req.method === 'POST' ? { disposition: mode === 'unavailable' ? 'IDENTITY_UNAVAILABLE' : 'AUTHENTICATION_REJECTED' } : { authenticated: false }));
    return;
  }
  const asset = CIRCUIT_FILES.get(new URL(req.url, 'http://localhost').pathname);
  if (!asset) { res.writeHead(404); res.end(); return; }
  const [file, type, generated] = asset;
  res.writeHead(200, { 'content-type': type });
  res.end(generated ?? await fs.readFile(new URL(file, root)));
});
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.SFX_BROWSER_EXECUTABLE });
  for (const name of ['rejected', 'unavailable', 'network', 'missing', 'pending', 'script']) {
    mode = name;
    const page = await browser.newPage(), reports = [];
    const pageErrors = recordBrowserPageErrors(page, () => name);
    await page.goto(origin + '/circuit/login');
    await page.locator(form + ' input[name="username"]').fill('private-fixture-identifier');
    if (name !== 'missing') await page.locator(form + ' input[name="password"]').fill('private-fixture-password');
    if (name === 'script') await page.evaluate(selector => document.querySelector(selector).addEventListener('submit', event => {
      event.preventDefault(); event.stopImmediatePropagation(); throw new Error('private-fixture-password');
    }, { capture: true }), form);
    const before = Object.fromEntries(['request', 'response', 'requestfailed', 'pageerror', 'close'].map(event => [event, page.listenerCount(event)]));
    const result = submitBrowserSession(page, origin, { phase: name, submit: () => page.locator(form + ' button[type="submit"]').click(),
      requestTimeout: name === 'missing' ? 1000 : 30000,
      responseTimeout: name === 'pending' ? 200 : 145000, onProgress: entry => reports.push(entry) });
    if (name === 'rejected' || name === 'unavailable') {
      const response = await result;
      assert.equal(response.status(), name === 'rejected' ? 401 : 503);
      assert.equal((await response.json()).disposition, name === 'rejected' ? 'AUTHENTICATION_REJECTED' : 'IDENTITY_UNAVAILABLE');
      assert(reports.some(entry => entry.requestSent));
    } else {
      const code = { network: 'SIGN_IN_REQUEST_FAILED', missing: 'SIGN_IN_REQUEST_NOT_SENT', pending: 'SIGN_IN_RESPONSE_TIMEOUT', script: 'SIGN_IN_PAGE_ERROR' }[name];
      await assert.rejects(result, error => error.code === code && error.authentication.requestSent === ['network', 'pending'].includes(name));
    }
    for (const [event, count] of Object.entries(before)) assert.equal(page.listenerCount(event), count, 'Listener leaked: ' + event);
    assert(!JSON.stringify(reports).includes('private-fixture'), 'Credentials leaked into authentication evidence');
    if (name === 'script') {
      const details = pageErrors.snapshot(value => String(value).replaceAll('private-fixture-password', '[private]'));
      assert.equal(pageErrors.count, 1);
      assert.equal(details[0].phase, 'script');
      assert.equal(details[0].path, '/circuit/login');
      assert(details[0].stack.includes('Error: [private]') && details[0].stack.includes('at '), 'Real page error must retain its source stack');
      assert(!JSON.stringify(details).includes('private-fixture-password'), 'Private value leaked in browser error detail');
      assert(Number.isFinite(Date.parse(details[0].at)));
    } else assert.equal(pageErrors.count, 0);
    await page.close(); console.log('PASS: browser submission ' + name);
  }
} finally {
  await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
// Same candidate gate also proves navigation/session failures retain run evidence.
await import('./verify-acceptance-evidence-browser.mjs');
