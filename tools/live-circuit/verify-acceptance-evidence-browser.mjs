// Real browser and product session guard; synthetic execution/identity service.
// These controls qualify evidence custody, not the live SDA or estate.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { acceptanceEvidence, observeExecution } from './acceptance-evidence.mjs';
import { sampleBrowserFrames, recordSessionChecks } from './browser-acceptance-evidence.mjs';

const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-browser-evidence-'));
let mode = 'authenticated', streamReady, complete;
const issuedAt = Date.now(), expiresAt = new Date(issuedAt + 86400000).toISOString();
const server = http.createServer(async (req, res) => {
  const json = value => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(value)); };
  if (req.url === '/workspace/session') {
    res.statusCode = mode === 'unavailable' ? 503 : 200;
    return json({ authenticated: mode === 'authenticated', expiresAt,
      disposition: mode === 'unavailable' ? 'IDENTITY_UNAVAILABLE' : mode === 'ended' ? 'SESSION_ENDED' : 'AUTHENTICATED', token: 'must-not-be-retained' });
  }
  const match = /^\/workspace\/runs\/([^/]+)(.*)$/.exec(req.url);
  if (match) {
    const [, runId, suffix] = match;
    if (suffix === '/events/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const event = (cursor, kind) => ({ cursor, eventId: `urn:sfx-api:run-event:${runId}:${cursor}`, kind });
      res.write('event: run.started\ndata: ' + JSON.stringify(event(1, 'run.started')) + '\n\n');
      complete = () => res.end('event: run.exited\ndata: ' + JSON.stringify(event(2, 'run.exited')) + '\n\nevent: end\ndata: ' + JSON.stringify({ runId, cursor: 2, state: 'completed' }) + '\n\n');
      streamReady(); return;
    }
    return json(suffix === '/output' ? { disposition: 'SUCCESS' } : { runId, state: 'completed' });
  }
  if (req.url.startsWith('/circuit/login')) { res.setHeader('content-type', 'text/html'); res.end('<h1>Sign in</h1>'); return; }
  if (req.url === '/circuit/explorer') {
    res.setHeader('content-type', 'text/html');
    res.end('<main><span id="mode">LIVE</span><select id="scenario"><option>scenario-1</option></select><span id="observe-status">Running</span><div id="cm-map"><svg><g class="cm-lights cm-live"><rect data-current="true" data-kind="provider" data-node-id="provider:real-dom"/></g></svg></div></main><script type="module">import "/circuit/session-guard.js";window.guardReady=true;</script>'); return;
  }
  if (['/circuit/session-guard.js', '/circuit/access-policy.mjs'].includes(req.url)) {
    res.setHeader('content-type', 'text/javascript'); res.end(await fs.readFile(new URL('../../live-circuit' + req.url, import.meta.url))); return;
  }
  res.writeHead(404); res.end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.SFX_BROWSER_EXECUTABLE });
  const day = await browser.newPage();
  await day.clock.install({ time: issuedAt });
  await day.clock.pauseAt(issuedAt + 1000);
  await day.goto(origin + '/circuit/explorer'); await day.waitForFunction(() => window.guardReady);
  mode = 'unavailable';
  const unavailable = day.waitForResponse(r => r.url().endsWith('/workspace/session') && r.status() === 503);
  await day.clock.fastForward(86400000 - 2000);
  await unavailable;
  assert.equal(new URL(day.url()).pathname, '/circuit/explorer');
  assert.equal(await day.locator('#mode').innerText(), 'LIVE');
  await day.clock.fastForward(1000);
  await day.waitForURL(url => url.pathname === '/circuit/login');
  await day.close();
  console.log('PASS: valid session survives an unavailable check up to its issued 24-hour expiry');
  for (const failure of ['ended', 'detached']) {
    mode = 'authenticated';
    const proof = acceptanceEvidence(path.join(directory, failure)), page = await browser.newPage();
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    const sessions = recordSessionChecks(page, proof);
    await page.goto(origin + '/circuit/explorer'); await page.waitForFunction(() => window.guardReady);
    const sampler = await sampleBrowserFrames(page, proof);
    await sampler.waitFor(frames => frames.some(frame => frame.current.some(node => node.kind === 'provider')));
    const ready = new Promise(resolve => { streamReady = resolve; });
    const observed = observeExecution({ origin, runId: 'run-' + failure, cookie: 'fixture', evidence: proof });
    await ready;
    if (failure === 'detached') {
      await page.evaluate(() => document.querySelector('main').replaceChildren());
    } else {
      mode = failure; await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForURL(url => url.pathname === '/circuit/login');
    }
    await assert.rejects(proof.check('ui', 'Injected view loss', () => sampler.waitFor(() => false, 1000)),
      error => ['ui', 'session'].includes(error.boundary));
    // The stream finishes only AFTER the page failure; evidence must survive it.
    complete(); const result = await observed.require(); assert.equal(result.run.state, 'completed');
    await sampler.stop(); await sessions.close();
    const records = JSON.parse(await fs.readFile(path.join(directory, failure, 'session-checks.json')));
    if (failure !== 'detached') {
      assert(records.some(record => record.kind === 'navigation' && record.path === '/circuit/login'));
      assert(records.some(record => record.status === 200 &&
        (record.authenticated === false || record.bodyUnavailable === true)), 'Retain the status even when navigation evicts the response body: ' + JSON.stringify(records));
    }
    assert(!JSON.stringify(records).includes('must-not-be-retained'));
    assert(sampler.frames.length > 0, 'Navigation must not erase prior browser observations');
    assert.deepEqual(errors, [], 'Acceptance instrumentation must not throw after teardown');
    const boundaries = JSON.parse(await fs.readFile(path.join(directory, failure, 'boundaries.json')));
    assert.equal(boundaries[0].result, 'failed'); assert.equal(boundaries[1].result, 'passed');
    await page.close(); console.log('PASS: browser failure preserves observed execution: ' + failure);
  }
} finally {
  await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  await fs.rm(directory, { recursive: true, force: true });
}
