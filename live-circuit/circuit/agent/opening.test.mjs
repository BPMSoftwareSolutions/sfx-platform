// What the Coding agent's page opens with (js/opening.sej.json) and what its address names (js/address.sej.json), opened in a browser as the
// page opens them: their circuits run on the frontend kernel. frontend/data/interface/converse-with-agent.v1.feature,
// work-in-project.v1.feature and read-page-address.v1.feature say the scenarios.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/opening.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../../desktop/node_modules/playwright/index.mjs';
import { agentAddress } from '../sej/js/fixture-drafts.js';
import { sha256 } from '../sej/js/declaration.js';
import { matchesResult } from '../sej/js/feature-rules.js';
import { applySejEdits } from '../sej/js/from-sej.js';
import { validate } from '../sej/js/schema.js';
import { fixtureRun } from '../kernel/js/kernel.js';
import { compileOf } from './js/build.js';
import { CIRCUIT_FILES } from '../web-assets.mjs';

const CIRCUIT = fileURLToPath(new URL('../', import.meta.url)), FILE = 'agent/js/opening.sej.json';

/** The app's own files, to somebody signed in. Every read of the API is refused, as when it can't be reached. */
const server = http.createServer((req, res) => {
  const key = new URL(req.url ?? '/', 'http://localhost').pathname, asset = CIRCUIT_FILES.get(key);
  if (key === '/') return void res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><body></body>');
  if (key === '/workspace/session') return void res.writeHead(200, { 'content-type': 'application/json' }).end('{"authenticated":true}');
  if (!asset) return void res.writeHead(key.startsWith('/api/') ? 503 : 404, { 'content-type': 'application/json' }).end('{}');
  res.writeHead(200, { 'content-type': asset[1] }).end(asset[2] ?? fs.readFileSync(path.join(CIRCUIT, asset[0])));
});
/** @type {import('playwright').Browser} */
let browser;
before(async () => {
  browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
  await new Promise(done => server.listen(0, '127.0.0.1', () => done(null)));
});
after(async () => { await browser?.close(); server.closeAllConnections(); server.close(); });

/** An address, opened on a device that kept these, and used. Nothing on the page fails.
 * @template T @param {string} address @param {(page: import('playwright').Page) => Promise<T>} use @param {Record<string, string>} [device] @returns {Promise<T>} */
async function opened(address, use, device = {}) {
  const context = await browser.newContext(), page = await context.newPage(), /** @type {string[]} */ errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(kept => { for (const [k, v] of Object.entries(kept)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, device);
  await page.goto(`http://127.0.0.1:${/** @type {any} */ (server.address()).port}${address}`, { waitUntil: 'networkidle' });
  const answer = await use(page);
  await context.close();
  assert.deepEqual(errors, []);
  return answer;
}
/** The page as it stands: everything drawn, and what the composer holds. @param {import('playwright').Page} page */
const drawn = (page) => page.evaluate(() => ({ html: document.body.innerHTML,
  composer: /** @type {HTMLTextAreaElement | null} */ (document.querySelector('.ca-root textarea'))?.value ?? null }));

test('read-page-address: its SEJ is what the compiler writes from the feature, and every case of the feature holds on the kernel', async () => {
  const doc = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'agent/js/address.sej.json'), 'utf8')), source = doc.module.sources['read-page-address'];
  const { spec } = /** @type {any} */ (compileOf({ build: { words: {} } }, fs.readFileSync(path.join(CIRCUIT, doc.feature), 'utf8')));
  const { feature, ...compiled } = applySejEdits({}, [{ source: spec.id, feature: spec }])[spec.id];
  assert.deepEqual(source, { ...compiled, id: 'read-page-address' });
  assert.deepEqual(source.examples.map((/** @type {any} */ f) => f.label), spec.scenarios.flatMap((/** @type {any} */ s) => s.fixtures));
  for (const f of source.examples) {
    const run = /** @type {any} */ (await fixtureRun(source, f, { world: doc.module.sources }));
    assert.equal(run.outcome, f.expect.outcome, f.label);
    assert.ok(matchesResult(run.result, f.expect.check), f.label);
    assert.deepEqual(validate(source.answer, run.result), [], f.label);
  }
});

test('it stands whole as SEJ: nothing left as code, and the profiles name the adapter that runs it', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(CIRCUIT, FILE), 'utf8'));
  assert.deepEqual(doc.module.holes, []);
  assert.deepEqual(Object.keys(doc.module.original.out), ['open']);
  const digest = sha256(fs.readFileSync(path.join(CIRCUIT, 'kernel/js/controller.js'), 'utf8').replaceAll('\r\n', '\n'));
  for (const profile of Object.values(doc.profiles)) assert.equal(/** @type {any} */ (profile).digest, digest);
});

const conversation = 'c-0262dcd1cd6a', project = 'p-1b7f3c', asked = agentAddress({ scenario: 'compile-gherkin' });
/** What this device kept of a conversation, a project's page and a new conversation: a draft for each. */
const device = Object.fromEntries([conversation, 'project-' + project, 'new'].map(id => ['sfx.agent.screen.' + id, JSON.stringify({ open: [], anchor: null, follow: true, draft: 'Kept for ' + id })]));

describe('in Chromium', { concurrency: 4 }, () => {
test('open-page: the bars, the page and the panel stand before anything is read', async () => {
  const { html } = await opened('/circuit/agent', drawn);
  assert.match(html, /class="ca-surface"/);
  assert.match(html, /class="ca-root"/);
});

test('keep-place, open-address: what the address names opens as this device left it', async () => {
  for (const [address, id] of [['', 'new'], ['?conversation=' + conversation, conversation], ['?project=' + project, 'project-' + project]]) {
    const { composer } = await opened('/circuit/agent' + address, drawn, device);
    assert.equal(composer, 'Kept for ' + id, address);
  }
  await opened('/circuit/agent?frontend=project', drawn, device);
});

test('review-fixture: the composer holds the request, and the draft this device kept is left alone', async () => {
  for (const address of [asked, asked + '&conversation=&project=']) {
    const { composer, kept } = await opened(address, async page => ({ ...await drawn(page), kept: await page.evaluate(() => localStorage.getItem('sfx.agent.screen.new')) }), device);
    assert.match(composer ?? '', /compile-gherkin/, address);
    assert.equal(kept, device['sfx.agent.screen.new'], address);
  }
});

test('review-elsewhere: an address that names something else opens that, and the composer takes no request', async () => {
  for (const [address, id] of [['&conversation=' + conversation, conversation], ['&project=' + project, 'project-' + project]]) {
    const { composer } = await opened(asked + address, drawn, device);
    assert.equal(composer, 'Kept for ' + id, address);
  }
  const { html } = await opened(asked + '&frontend=project', drawn, device);
  assert.doesNotMatch(html, /compile-gherkin/);
});

test('agent-panel: Agent opens the agent beside the page, and Agent again closes it', async () => {
  const [open, closed, reopened] = await opened('/circuit/agent', async page => {
    const seen = [];
    for (let i = 0; i < 3; i++) {
      await page.locator('[href="#agent"]').first().click();
      seen.push(await page.evaluate(() => ({ panel: !!document.querySelector('.pp-dock-body .ca-dock-surface'), html: document.body.innerHTML })));
    }
    return seen;
  });
  assert.deepEqual([open.panel, closed.panel, reopened.panel], [true, false, true]);
  assert.equal(reopened.html, open.html, 'the panel comes back as it was');
});

test('change-theme: the page and the agent’s panel take the theme as it is chosen', async () => {
  const themes = await opened('/circuit/agent', async page => {
    await page.locator('[href="#agent"]').first().click();
    const themes = () => page.evaluate(() => [...document.querySelectorAll('.ca-surface')].map(e => /** @type {HTMLElement} */ (e).dataset.theme));
    const before = await themes();
    await page.evaluate(async () => { const { theme } = await import(/** @type {any} */ ('/circuit/shell.js')); await theme.set(theme.now() === 'dark' ? 'light' : 'dark'); });
    return { before, after: await themes() };
  });
  assert.equal(new Set(themes.before).size, 1);
  assert.equal(new Set(themes.after).size, 1);
  assert.equal(themes.after.length, 2);
  assert.notEqual(themes.after[0], themes.before[0]);
});

test('agent-window: with a project open, Agent opens a window of its workspace and the shell’s panel stays empty', async () => {
  const { presses } = await opened('/?frontend=project', page => page.evaluate(async file => {
    const { openSej } = await import(/** @type {any} */ ('/circuit/kernel/js/open-sej.js')), { open } = await openSej(file);
    let inWorkspace = true, kept = 0;
    const page = open(() => { kept++; return null; }, () => inWorkspace), /** @type {any[]} */ presses = [];
    let told = 0;
    page.dock.changed = () => { told++; };
    const press = () => { document.querySelector(/** @type {any} */ ('[href="#agent"]')).click(); presses.push({ window: page.dock.window, body: !!page.dock.body, told, panel: document.querySelector('.pp-dock')?.childElementCount ?? 0, shell: page.shell.docked() }); };
    press(); press(); inWorkspace = false; press();
    return { presses, kept, names: Object.keys(page), files: page.files instanceof Map, selection: page.selection, asked: page.fixturePrompt, S: JSON.stringify(page.S), root: page.root === page.surface.firstChild, busy: page.root.getAttribute('aria-busy') };
  }, FILE));
  assert.deepEqual(presses.map(p => [p.window, p.body, p.told, p.shell]), [[true, true, 1, true], [false, false, 2, false], [false, true, 3, true]]);
});
});
