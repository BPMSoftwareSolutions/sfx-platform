// The Coding agent's whole page is SEJ (js/page.sej.json), opened by the frontend kernel at the page's own address. The rule that reads code writes
// it from the page's source, so nothing in it is written by hand: here it is written again and must come out the same. What the page may reach is
// data in that document, and the kernel refuses the rest.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/page-sej.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { test } from 'node:test';
import { chromium } from '../../../desktop/node_modules/playwright/index.mjs';
import { CIRCUIT } from '../../../tools/frontend-kernel/compose.mjs';
import { attachmentOf, linkedReader } from '../../../tools/frontend-kernel/writing/linked.mjs';
import { contractOf, wholeOf } from '../kernel/js/contract.js';
import { sha256 } from '../sej/js/declaration.js';
import { CIRCUIT_FILES } from '../web-assets.mjs';
import { featuresOf, json, servesOf } from './frontend/interface-binding.mjs';
import { closureOf } from './js/converted.js';
import { selectFile } from './js/project-files.js';

const FILE = 'agent/js/page.js';
const read = (/** @type {string} */ f) => fs.readFileSync(path.join(CIRCUIT, f), 'utf8').replaceAll('\r\n', '\n');
const source = read('retirement/' + FILE);
const page = JSON.parse(read('agent/js/page.sej.json')), parts = page.parts.map((/** @type {string} */ f) => JSON.parse(read(f)));
const doc = wholeOf(page, parts), reader = await linkedReader();
/** What the rule writes from a module and the files it imports. @param {string} root @param {string} text */
async function writtenFrom(root, text) {
  const held = await closureOf(root, async (/** @type {string} */ f) => {
    if (f === root) return text;
    const asset = /** @type {any} */ (CIRCUIT_FILES.get('/circuit/retirement/' + f) ?? CIRCUIT_FILES.get('/circuit/' + f));
    return asset[2] && asset[0].endsWith('.sej.json') ? asset[2].toString() : read(asset[0]);
  });
  const [file, ...links] = [...held].map(([p, code]) => attachmentOf({ name: p === root ? root.replace('/js/', '/') : 'client/' + p, path: p, source: code }));
  return /** @type {any} */ (reader.read({ file, links, frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } })).written;
}

test('the page is what the rule writes from its source: every circuit, with nothing left as code', async () => {
  const written = JSON.parse(JSON.stringify(await writtenFrom(FILE, source)));
  assert.deepEqual(written.holes, []);
  // Each file it imports is noted with its digest on the day it was written. A change to one of those is not a change to the page.
  for (const { controller } of [doc.module, written]) for (const binding of controller.bindings) delete binding.digest;
  const { sources, ...rest } = doc.module, bare = Object.fromEntries(Object.entries(sources).map(([id, { serves, ...circuit }]) => [id, circuit]));
  assert.deepEqual(Object.keys(written.sources).sort(), Object.keys(bare).sort());
  for (const [id, circuit] of Object.entries(written.sources)) assert.deepEqual(bare[id], circuit, id);
  assert.deepEqual({ ...rest, sources: bare }, written);
});

test('every circuit says which feature and scenarios it serves and the contracts it is held to, as the line map binds the lines it came from', () => {
  const { sources, trace } = doc.module, features = featuresOf(), serves = servesOf(trace, json('frontend/data/interface/page.binding.json').units, features);
  for (const [id, circuit] of Object.entries(sources)) {
    assert.ok(Object.keys(circuit.serves ?? {}).length, `${id} serves nothing`);
    assert.deepEqual(circuit.serves, serves[id], id);
  }
});

test('the page is kept in one document for each feature: a circuit stands with the feature it serves most, and only what opens the page stays in the page', () => {
  const features = featuresOf(), { app, original } = page.module;
  assert.deepEqual(Object.keys(page.module.sources), [app.ports[original.call].source]);
  for (const part of parts) for (const [id, { serves }] of Object.entries(part.module.sources)) {
    const [[most]] = Object.entries(serves).sort((a, b) => b[1].scenarios.length - a[1].scenarios.length || (a[0] < b[0] ? -1 : 1));
    assert.equal(part.feature, 'agent/' + features.get(most).file, id);
  }
  assert.equal(new Set(parts.map((/** @type {any} */ p) => p.feature)).size, parts.length);
});

test('a page whose parts do not join is refused: a circuit in two of them, a port without its circuit, a part of another page', () => {
  const [first, ...others] = parts, circuit = Object.keys(first.module.sources)[0];
  assert.throws(() => wholeOf(page, [...parts, first]), /A circuit stands twice/);
  assert.throws(() => wholeOf(page, others), /A port without its circuit/);
  assert.throws(() => wholeOf(page, [{ ...first, of: 'agent/js/opening.sej.json' }, ...others]), /A part of another page/);
  const holds = contractOf(JSON.parse(fs.readFileSync(new URL('../../../.sej.schema.json', import.meta.url), 'utf8')));
  assert.deepEqual(holds(first), []);
  const { [circuit]: gone, ...trace } = first.module.trace;
  assert.notDeepEqual(holds({ ...first, module: { ...first.module, trace } }), []);
  const { feature, ...unnamed } = first;
  assert.notDeepEqual(holds(unnamed), []);
});

test('what the workspace holds of an open file has no field the page\'s kernel refuses to copy', () => {
  // The page copies this state at every press that changes it. A refused name stops the press with nothing said on the screen.
  const refused = /const blocked = new Set\((\[[^\]]*\])\)/.exec(read('kernel/js/controller.js'))?.[1] ?? '';
  assert.match(refused, /'caller'/);
  const open = selectFile({ tabs: [], expanded: [] }, { path: 'circuits/a.sej.json' });
  assert.deepEqual(Object.keys(open).filter((name) => refused.includes(`'${name}'`)), []);
});

test('the page names each file it opens later, and the kernel it was held to', () => {
  const later = [...source.matchAll(/\bimport\('([^']+)'\)/g)].map(m => path.posix.join('agent/js', m[1]));
  assert.deepEqual(doc.loads, [...new Set(later)].sort());
  const digest = sha256(read('kernel/js/controller.js'));
  for (const [host, profile] of Object.entries(doc.profiles)) assert.equal(profile.digest, digest, host);
});

const REACH = `export async function opens(file) { const m = await import(file); return m.named; }
export async function asks(path, options) { const r = await fetch(path, options); return r.text(); }
export function keeps(id, value) { localStorage.setItem(\`sfx.project.\${id}.draft\`, value); return localStorage.getItem(\`sfx.project.\${id}.draft\`); }
export function fails(code) { return Object.assign(new Error(code), { status: 409, code }).status; }`;

test('a page reaches only what its document names: the files it opens, the paths it asks and how, and what it keeps', async () => {
  const written = await writtenFrom('reach.js', REACH);
  assert.deepEqual(written.holes, []);
  const { registry, contracts, profiles } = doc, asked = /** @type {string[]} */ ([]);
  const body = JSON.stringify({ written, registry, contracts, profiles, loads: ['named.js'],
    exchangeBindings: { operations: { '/workspace/': { kind: 'session', methods: ['GET', 'POST'] }, '/circuit/': { kind: 'session', methods: ['GET'] } } } });
  const server = http.createServer((req, res) => {
    const key = new URL(req.url ?? '/', 'http://localhost').pathname, js = { 'content-type': 'text/javascript' };
    if (key === '/') return void res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html>');
    if (key === '/circuit/named.js' || key === '/circuit/other.js') return void res.writeHead(200, js).end(`export const named = '${key}';`);
    if (key === '/reach.json') return void res.writeHead(200, { 'content-type': 'application/json' }).end(body);
    const asset = /** @type {any} */ (CIRCUIT_FILES.get(key));
    if (asset) return void res.writeHead(200, { 'content-type': asset[1] }).end(asset[2] ?? fs.readFileSync(path.join(CIRCUIT, asset[0])));
    if (key !== '/favicon.ico') asked.push(`${req.method} ${req.url}`); // the browser asks for its own icon
    res.writeHead(200, { 'content-type': 'text/plain' }).end('answered');
  });
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
  try {
    await new Promise(done => server.listen(0, '127.0.0.1', () => done(null)));
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${/** @type {any} */ (server.address()).port}/`);
    const said = await page.evaluate(async () => {
      const kernel = '/circuit/kernel/js/controller.js', { controllerFactory } = await import(kernel), { written, ...given } = await (await fetch('/reach.json')).json();
      const reach = await controllerFactory(written, { ...given, modules: new Map(), window, url: location.origin + '/circuit/reach.js' })();
      const tried = async (/** @type {() => any} */ f) => { try { return await f(); } catch (e) { return 'refused: ' + /** @type {Error} */ (e).message; } };
      return {
        named: await tried(() => reach.opens('./named.js')),
        other: await tried(() => reach.opens('./other.js')),
        read: await tried(() => reach.asks('/workspace/conversations?x=1')),
        sent: await tried(() => reach.asks('/workspace/conversations', { method: 'POST', body: '{}' })),
        removed: await tried(() => reach.asks('/workspace/conversations', { method: 'DELETE' })),
        elsewhere: await tried(() => reach.asks('/admin')),
        climbed: await tried(() => reach.asks('/workspace/../admin')),
        written: await tried(() => reach.asks('/circuit/registry.json', { method: 'POST' })),
        away: await tried(() => reach.asks('https://example.com/workspace/conversations')),
        kept: await tried(() => reach.keeps('p-1', 'wide')),
        unkept: await tried(() => reach.keeps('p 1/../other', 'x')),
        failure: await tried(() => reach.fails('PROJECT_CHANGED')),
      };
    });
    assert.deepEqual(said, {
      named: '/circuit/named.js', other: 'refused: Unregistered load', read: 'answered', sent: 'answered',
      removed: 'refused: Unregistered detail read', elsewhere: 'refused: Unregistered detail read', climbed: 'refused: Unregistered detail read',
      written: 'refused: Unregistered detail read', away: 'refused: Unregistered detail read',
      kept: 'wide', unkept: 'refused: Unbound page effect preference', failure: 409,
    });
    assert.deepEqual(asked, ['GET /workspace/conversations?x=1', 'POST /workspace/conversations']);
  } finally { await browser.close(); server.closeAllConnections(); server.close(); }
});
