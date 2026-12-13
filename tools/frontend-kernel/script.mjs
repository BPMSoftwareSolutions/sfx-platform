// Replay the entry document and its callers through the same module URL and bootDocument as
// both clients. Only an uninstalled candidate needs a preview of its two routes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { chromium, _electron } from '../../desktop/node_modules/playwright/index.mjs';
import { CIRCUIT_FILES, moduleScript } from '../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT, text } from './compose.mjs';
import { sha256, canonical } from '../../live-circuit/circuit/sej/js/declaration.js';
import { inventoryOf, inspect, documentFile } from './migration.mjs';
import { resolveInputs } from './retained.mjs';

const row = await inspect(inventoryOf().find(item => item.file === process.argv[2]));
if (!row.match || !row.covered || row.uncovered.length || row.missingHosts.length || row.holes || row.problem)
  throw Error(row.next);
const payload = text(documentFile(row.relative, row.retired)), doc = JSON.parse(payload);
const url = '/circuit/' + row.relative, data = url.slice(0, -3) + '.sej.json';
const routes = new Map(CIRCUIT_FILES);
if (!row.retired) {
  routes.set(url, [row.relative, 'text/javascript', moduleScript(data, doc, sha256(payload))]);
  routes.set(data, [row.relative, 'application/json', Buffer.from(payload)]);
}
import { createDownloadHandler } from '../../live-circuit/circuit/download-host.mjs';

const timeout = 10_000;
const captureKey = '__frontendQualificationTransition';
const relativeUrl = url => url.pathname + url.search + url.hash;

function readState({ checks, wait, lifecycle, captureKey }) {
  const read = ([selector, property]) => {
    const nodes = document.querySelectorAll(selector);
    if (property === 'count') return nodes.length;
    if (property === 'texts') return Array.from(nodes, node => node.textContent.trim());
    const node = nodes[0];
    if (!node) return null;
    if (property.startsWith('attr:')) return node.getAttribute(property.slice(5));
    switch (property) {
      case 'text': return node.textContent.trim();
      case 'hostMatches': return node.textContent.trim() === location.host;
      case 'focused': return node === document.activeElement;
      case 'visible': return !!node.getClientRects().length && getComputedStyle(node).visibility === 'visible';
      case 'empty': return node.value === '';
      default: throw new Error('Unknown observation property: ' + property);
    }
  };
  const snapshot = () => Object.fromEntries(Object.entries(checks).map(([key, check]) => [key, read(check)]));
  if (lifecycle) {
    sessionStorage.removeItem(captureKey);
    window.addEventListener(lifecycle, event => {
      sessionStorage.setItem(captureKey, JSON.stringify({ trusted: event.isTrusted, ...snapshot() }));
    }, { once: true });
    return;
  }
  const result = snapshot();
  return !wait || Object.entries(checks).every(([key, [, , expected]]) =>
    JSON.stringify(result[key]) === JSON.stringify(expected)) ? result : null;
}

function perform(page, origin, scenario, { kind = 'observe', selector, key, event, persisted }) {
  const navigation = { timeout, waitUntil: 'load' };
  switch (kind) {
    case 'goto': return page.goto(new URL(scenario.path, origin).href, navigation);
    case 'click': return page.locator(selector).click({ timeout });
    case 'press': return page.locator(selector).press(key, { timeout });
    case 'back': return page.goBack(navigation);
    case 'reload': return page.reload(navigation);
    case 'dispatchTransition':
      return page.evaluate(({ event, persisted }) => {
        window.dispatchEvent(new PageTransitionEvent(event, { persisted }));
      }, { event, persisted });
    case 'observe': return undefined;
    default: throw new Error('Unknown action: ' + kind);
  }
}

async function observe(page, origin, scenario) {
  const base = new URL(origin);
  const errors = [];
  const violations = [];
  const pageError = error => errors.push(error.message.replaceAll(base.host, '<workspace>'));
  const guard = async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method()) || url.origin !== base.origin) {
      violations.push({ method: request.method(), path: url.pathname });
      return route.abort();
    }
    if (scenario.abortReads?.includes(url.pathname)) return route.abort();
    return route.fallback();
  };
  page.on('pageerror', pageError);
  await page.route('**/*', guard);
  try {
    if (scenario.viewport) await page.setViewportSize(scenario.viewport);
    const observations = [];
    for (const step of scenario.steps) {
      const { action, checks = {}, capture } = step;
      if (process.env.SFX_TRACE) console.log(action);
      try {
        if (capture) {
          await page.evaluate(readState, {
            checks: capture.checks, lifecycle: capture.event, captureKey,
          });
        }
        const watch = (step.responses ?? []).map(path => page.waitForResponse(response => {
          const url = new URL(response.url());
          return url.origin === base.origin && relativeUrl(url) === path;
        }, { timeout }).then(response => {
          assert.equal(response.status(), 200, path);
          return { path, status: response.status() };
        }));
        const [responses] = await Promise.all([
          Promise.all(watch), perform(page, base, scenario, step),
        ]);
        if (step.path !== undefined) {
          await page.waitForURL(url => url.origin === base.origin && relativeUrl(url) === step.path, { timeout, waitUntil: 'load' });
        }
        const state = await page.waitForFunction(readState, { checks, wait: true }, { timeout, polling: 40 });
        const observation = await state.jsonValue();
        await state.dispose();
        if (step.path !== undefined) observation.path = relativeUrl(new URL(page.url()));
        if (responses.length) observation.responses = responses;
        if (capture) {
          const retained = await page.evaluate(key => {
            const value = JSON.parse(sessionStorage.getItem(key));
            sessionStorage.removeItem(key);
            return value;
          }, captureKey);
          const expected = Object.fromEntries(Object.entries(capture.checks).map(([key, [, , value]]) => [key, value]));
          assert.deepEqual(retained, { trusted: capture.trusted ?? true, ...expected });
          observation.transition = retained;
        }
        assert.deepEqual(violations, [], 'Only same-origin reads are permitted');
        assert.deepEqual(errors, [], 'Page errors');
        observations.push({ action, observation });
      } catch (error) {
        throw new Error(action + ': ' + error.message.replaceAll(base.host, '<workspace>'), { cause: error });
      }
    }
    if (scenario.overlap) observations.overlap = await overlap(page, scenario);
    assert.deepEqual(violations, []);
    return observations;
  } finally {
    await page.unroute('**/*', guard);
    page.off('pageerror', pageError);
  }
}

// Deliberately finish an older read last. Check that the current declaration
// survives, then fail a current request and verify an unbound recovery.
async function overlap(page, scenario) {
  const { read, completed, digest, content, failure } = scenario.overlap;
  const requests = [], errors = [];
  const is = path => item => new URL(item.url()).pathname === path;
  const seen = () => page.waitForResponse(is(completed), { timeout });
  const pop = () => page.evaluate(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
  const node = page.locator(content);
  const before = await node.textContent();
  let release;
  const paused = new Promise(resolve => { release = resolve; });
  const intercept = async route => {
    const request = route.request();
    if (!is(read)(request)) return route.fallback();
    requests.push(new URL(request.url()).searchParams.get('expectedPageDigest'));
    if (requests.length === 1) { await paused; return route.abort(); }
    if (requests.length === 3) return route.abort();
    return route.fallback();
  };
  const note = e => errors.push(e.message);
  page.on('pageerror', note);
  await page.route('**/*', intercept);
  try {
    await Promise.all([page.waitForRequest(is(read), { timeout }), pop()]);
    await Promise.all([seen(), pop()]);
    await node.waitFor({ timeout });
    const failed = page.waitForEvent('requestfailed', { predicate: is(read), timeout });
    release();
    await failed;
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    assert.equal(await page.locator(failure).count(), 0);
    assert.equal(await node.textContent({ timeout }), before);
    await pop();
    await page.locator(failure).waitFor({ timeout });
    const notice = await page.locator(failure).textContent();
    await Promise.all([seen(), pop()]);
    await node.waitFor({ timeout });
    assert.equal(await node.textContent({ timeout }), before);
    assert.deepEqual(requests, [digest, digest, digest, null]);
    assert.deepEqual(errors, []);
    return { notice, requests };
  } finally {
    release();
    await page.unroute('**/*', intercept);
    page.off('pageerror', note);
  }
}

const { scenario } = resolveInputs(doc.evidence);
const downloads = createDownloadHandler();
const server = createServer(async (req, res) => {
  const address = new URL(req.url, 'http://localhost');
  const key = address.pathname;
  const send = (data, type) => res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(data);
  if (key === '/qualification') return send('<!doctype html><body></body>', 'text/html; charset=utf-8');
  if ([scenario, ...(scenario.routes ?? [])].some(s => key === new URL(s.path, 'http://localhost').pathname))
    return send(fs.readFileSync(path.join(CIRCUIT, scenario.entry)), 'text/html; charset=utf-8');
  if (key === '/favicon.ico') return res.writeHead(204).end();
  const retained = scenario.reads?.[key + address.search];
  if (retained) return send(JSON.stringify(retained), 'application/json; charset=utf-8');
  if (await downloads(req, res, address)) return;
  const asset = routes.get(key);
  if (!asset) return res.writeHead(404).end();
  send(asset[2] ?? fs.readFileSync(path.join(CIRCUIT, asset[0])), asset[1]);
});

// Self-contained so the installed Node import and both clients replay the
// same calls. A retained callback position is checked by reference only.
async function observeValues({ url, json }) {
  const api = await import(url);
  return JSON.parse(json).map(({ name, args, identity, callbacks }) => {
    if (!Object.hasOwn(api, name)) throw Error('Missing export ' + name);
    const actual = [...args];
    for (const i of Object.values(callbacks ?? {})) {
      if (!Number.isSafeInteger(i) || i < 0 || args[i]?.$callback !== i) throw Error('Invalid callback reference');
      actual[i] = () => { throw Error('Unexpected callback invocation'); };
    }
    let value;
    try { value = typeof api[name] === 'function' ? api[name](...actual) : api[name]; }
    catch (error) { return { action: name, observation: { error: error.message } }; }
    for (const [key, i] of Object.entries(callbacks ?? {})) {
      if (!Object.hasOwn(value, key) || value[key] !== actual[i]) throw Error('Changed callback reference');
      value = { ...value, [key]: args[i] };
    }
    const observation = { value };
    if (identity) observation.argument = value && typeof value === 'object' ? args.indexOf(value) : -1;
    return { action: name, observation };
  });
}

async function compare(client, open) {
  async function exercise(reference) {
    if (process.env.SFX_TRACE) console.log(client, reference ? 'original' : 'generated');
    const page = await open(), requests = new Set();
    page.on('request', r => requests.add(new URL(r.url()).pathname));
    try {
      // Use the same address so that the real importer and module share
      // exactly one instance. Only the comparison gets the original bytes.
      if (reference) await page.route('**' + url, route => route.fulfill({
        contentType: 'text/javascript', path: path.join(CIRCUIT, row.retired ? 'retirement' : '.', row.relative),
      }));
      const origin = 'http://127.0.0.1:' + server.address().port;
      const observations = [];
      if (row.pattern === 'values') {
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(origin + '/qualification');
        // Observations have already round-tripped as JSON. Transfer one
        // string so the browser driver need not marshal each event field.
        const results = await page.evaluate(observeValues, { url, json: JSON.stringify(scenario.calls) });
        assert.deepEqual(errors, []);
        observations.push(...results);
      } else if (doc.written.original.kind === 'library') {
        const { observe: inspectPanes } = await import('./panes.mjs');
        const html = fs.readFileSync(path.join(CIRCUIT, scenario.entry), 'utf8');
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(origin + '/qualification');
        const result = await inspectPanes(page, url, { ...scenario.args, html });
        assert.deepEqual(errors, []);
        assert.ok(![...requests].some(p => p.startsWith('/workspace/')));
        for (const [action, observation] of Object.entries(result)) observations.push({ action, observation });
      } else {
        for (const route of [scenario, ...(scenario.routes ?? [])]) {
          const observed = await observe(page, origin, route);
          observations.push(...observed);
          if (observed.overlap) observations.overlap = observed.overlap;
        }
      }
      assert.ok(requests.has(url));
      if (!reference) {
        assert.ok(requests.has(data) && requests.has('/circuit/kernel/js/kernel.js'));
        assert.ok(![...requests].some(p => p.startsWith('/circuit/retirement/')));
      } else assert.ok(!requests.has(data));
      return observations;
    } finally { await page.close(); }
  }
  const a = await exercise(true), b = await exercise(false);
  assert.deepEqual(b, a);
  if (row.pattern === 'values' && row.retired) {
    assert.deepEqual(await observeValues({ url: pathToFileURL(path.join(CIRCUIT, row.relative)).href,
      json: JSON.stringify(scenario.calls) }), a);
  }
  const steps = doc.evidence.examples.flatMap(e => e.steps);
  assert.equal(a.length, steps.length);
  for (const [i, step] of steps.entries()) {
    assert.equal(a[i].action, step.action);
    assert.equal(sha256(canonical(a[i])), step.original);
    assert.equal(sha256(canonical(b[i])), step.generated);
  }
  console.log(client, row.file, a.length, 'startup and interaction checks matched');
}

server.listen(0, '127.0.0.1');
await once(server, 'listening');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-script-'));
try {
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
  try { await compare('Chromium', () => browser.newPage()); }
  finally { await browser.close(); }
  const main = path.join(scratch, 'main.cjs');
  fs.writeFileSync(main, "require('electron').app.on('window-all-closed', () => {});");
  const electron = await _electron.launch({
    executablePath: createRequire(new URL('../../desktop/package.json', import.meta.url))('electron'),
    args: ['--user-data-dir=' + path.join(scratch, 'session'), main], chromiumSandbox: true, timeout: 20000,
  });
  try {
    await compare('Electron', async () => {
      const window = electron.waitForEvent('window', { timeout: 12000 });
      await electron.evaluate(async ({ app, BrowserWindow }) => {
        await app.whenReady();
        const frame = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false, sandbox: true, contextIsolation: true, nodeIntegration: false } });
        await frame.loadURL('about:blank');
      });
      return window;
    });
  } finally { await electron.close(); }
} finally {
  server.closeAllConnections();
  server.close();
  fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
}
