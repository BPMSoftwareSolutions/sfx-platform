// The ontology maintenance surface's contract suite, the same for the web and desktop apps, as console-contracts and
// experience-contracts are theirs. It reads ontology/registry.json and the contracts as data: every file in ontology/ is
// registered once and served at /circuit/ontology/<file>, the page and its modules are served, none of the kept
// evidence is served, every contract is one the checker reads in full, every registered document holds its contract,
// every block type a page names is one the surface or the console declares, every glyph its data names is in the
// console's sprite, and every source a page names is one it reads, one the engine projects or the page's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { problems, unknown } from './contract-check.js';
import { CIRCUIT_FILES } from './web-assets.mjs';
import { iconNames, blocks as consoleBlocks } from './console-data.js';

const circuit = new URL('./', import.meta.url), home = new URL('./ontology/', import.meta.url), consoleHome = new URL('./console/', import.meta.url);
const evidence = new URL('../../docs/ontology-maintenance/evidence/', import.meta.url);
const read = async (file, at = home) => JSON.parse(await readFile(new URL(file, at), 'utf8'));
const registry = await read('registry.json'), consoleRegistry = await read('registry.json', consoleHome);
const documents = ['registry.json', ...registry.documents.map(d => d.file)];
const listed = [...documents, ...registry.contracts];
const filesIn = async dir => (await readdir(dir, { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => path.join(e.parentPath, e.name));
const contractOf = file => registry.contracts.includes(file) ? read(file) : read(file, consoleHome);
const loaded = await Promise.all(registry.documents.map(async d => ({ ...d, doc: await read(d.file) })));
const pages = loaded.filter(d => d.as === 'page'), own = new Set(loaded.filter(d => d.as === 'block').map(d => d.doc.id));

test('the registry lists every file in the ontology folder once, and the gateway serves each', async () => {
  const onDisk = (await filesIn(home)).map(f => path.relative(fileURLToPath(home), f).replaceAll('\\', '/'));
  assert.deepEqual(new Set(onDisk), new Set(listed));
  assert.equal(new Set(listed).size, listed.length);
  for (const file of listed) assert.equal(CIRCUIT_FILES.get('/circuit/ontology/' + file)?.[0], 'ontology/' + file, file);
});

test('the gateway serves the surface at every screen and its page, stylesheet and modules', async () => {
  for (const { doc } of pages) assert.equal(CIRCUIT_FILES.get('/circuit/ontology/' + doc.id)?.[0], 'ontology.html', doc.id);
  for (const file of ['ontology.html', 'ontology.css', 'ontology.js', 'ontology-data.js', 'ontology-review.js', 'ontology-scope.js'])
    assert([...CIRCUIT_FILES.values()].some(([f]) => f === file), file);
});

test('none of the kept evidence is served', async () => {
  const served = new Set([...CIRCUIT_FILES.values()].map(([file]) => path.resolve(fileURLToPath(circuit), file)));
  const kept = await filesIn(evidence);
  assert(kept.length, 'the kept evidence is there to hold to this');
  for (const file of kept) assert(!served.has(path.resolve(file)), file);
});

test("every console contract the registry names is one of the console's own", () => {
  for (const file of registry.console) assert(consoleRegistry.contracts.includes(file), file);
});

for (const file of registry.contracts) test(file + ' is JSON Schema 2020-12 the checker reads in full', async () => {
  const contract = await read(file);
  assert.equal(contract.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(unknown(contract), []);
});

test('every projection the registry names is held to one of its contracts', () => {
  for (const [kind, file] of Object.entries(registry.projections)) assert(registry.contracts.includes(file), kind);
});

for (const file of documents) test(file + ' holds the contract its $schema names', async () => {
  const doc = await read(file), contract = await contractOf(doc.$schema);
  assert.deepEqual(problems(contract, doc), []);
});

test('every block type a page names is the surface\'s own or the console\'s', () => {
  const named = new Set();
  const walk = v => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (typeof v.block === 'string') named.add(v.block); Object.values(v).forEach(walk); } };
  for (const { doc } of pages) walk(doc);
  for (const id of named) assert(own.has(id) || consoleBlocks[id], id);
});

test("every glyph the surface's data names is in the console's sprite", () => {
  const glyphs = new Set(), sprite = new Set(iconNames);
  // A block's slot fields name field kinds (glyph: value), not glyphs: only a part's icon and a document's glyph are glyphs.
  const walk = (v, inSlots) => {
    if (Array.isArray(v)) return v.forEach(x => walk(x, inSlots));
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (!inSlots && (k === 'icon' || k === 'glyph') && typeof x === 'string' && !x.includes('@')) glyphs.add(x);
      walk(x, inSlots || k === 'slots');
    }
  };
  for (const { doc } of loaded) walk(doc, false);
  assert(glyphs.size, 'the data names glyphs');
  for (const g of glyphs) assert(sprite.has(g), g);
});

test('every source a page names is one it reads, one the engine projects, or its own', () => {
  // The page's own: its inputs and their controls, the identity map, its vars, and what a list it repeats over names each member.
  const projected = ['review', 'vocabulary', 'classification', 'subjects', 'graphs', 'changes', 'open', 'history', 'listed'];
  for (const { doc } of pages) {
    const named = new Set(Object.keys(doc.reads ?? {}));
    const local = new Set(['inputs', 'control', 'controls', 'select', 'key', 'index', 'n', 'first', 'last', 'item', ...Object.keys(doc.vars ?? {})]);
    const text = JSON.stringify(doc);
    for (const m of text.matchAll(/"as":\s*"([a-z][a-z0-9-]*)"/g)) local.add(m[1]);
    for (const m of text.matchAll(/@([a-z][a-z0-9-]*)(?=[/"}?])/g))
      assert(named.has(m[1]) || projected.includes(m[1]) || local.has(m[1]), `${doc.id}: @${m[1]}`);
  }
});
