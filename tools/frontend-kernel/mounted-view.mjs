// Replay recorded public calls through the same module URL and bootDocument as
// both clients. Only an uninstalled candidate needs a preview of its two routes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { chromium, _electron } from '../../desktop/node_modules/playwright/index.mjs';
import { CIRCUIT_FILES, moduleScript } from '../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT, text } from './compose.mjs';
import { sha256, canonical } from '../../live-circuit/circuit/sej/js/declaration.js';
import { inventoryOf, inspect, documentFile } from './migration.mjs';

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
const original = row.retired ? '/circuit/retirement/' + row.relative : '/reference/' + row.relative;
if (!row.retired) for (const name of [row.relative, ...doc.imports])
  routes.set('/reference/' + name, CIRCUIT_FILES.get('/circuit/' + name));
const server = createServer((req, res) => {
  const key = new URL(req.url, 'http://localhost').pathname;
  if (key === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><main></main>');
  const asset = routes.get(key);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': asset[1] }).end(asset[2] ?? fs.readFileSync(path.join(CIRCUIT, asset[0])));
});

async function compare(client, open) {
  async function exercise(address) {
    const page = await open(), errors = [], requests = new Set();
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => requests.add(new URL(r.url()).pathname));
    try {
      await page.goto('http://127.0.0.1:' + server.address().port);
      const results = await page.evaluate(async ({ address, call, region, steps }) => {
        const api = await import(address);
        const root = document.querySelector('main');
        root.id = region;
        const observations = steps.map(({ args, absent }) => {
          if (absent) root.remove();
          else if (!root.isConnected) document.body.append(root);
          const answer = api[call](...args);
          return { html: root.innerHTML, returns: typeof answer };
        });
        return { names: Object.keys(api), values: Object.fromEntries(Object.entries(api).filter(([, v]) => typeof v !== 'function')), observations };
      }, { address, call: doc.written.original.call, region: doc.boundary.mount.regionId,
        steps: doc.evidence.examples.flatMap(e => e.steps) });
      assert.deepEqual(errors, []);
      if (address === url) {
        assert.ok(requests.has(data) && requests.has('/circuit/kernel/js/kernel.js'));
        assert.ok(!requests.has(original) && ![...requests].some(p => p.startsWith('/circuit/retirement/')));
      }
      return results;
    } finally { await page.close(); }
  }
  const a = await exercise(original), b = await exercise(url);
  assert.deepEqual(b, a);
  const steps = doc.evidence.examples.flatMap(e => e.steps);
  assert.ok(a.observations.some(o => o.html.length));
  for (const [i, step] of steps.entries()) {
    assert.equal(sha256(canonical(a.observations[i].html)), step.original);
    assert.equal(sha256(canonical(b.observations[i].html)), step.generated);
  }
  console.log(client, row.file, a.names.join(', '), steps.length, 'calls matched');
}

server.listen(0, '127.0.0.1');
await once(server, 'listening');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-mounted-'));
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
        const frame = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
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
