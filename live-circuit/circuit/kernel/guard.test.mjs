// Test 8 of the frontend kernel plan (docs/frontend-kernel/README.md): the frontend kernel's modules (kernel/js/) and the view that draws
// it (agent/js/frontend.js, and the dock adapter that draws its conversation, agent/js/repairs.js) hold no string literal that is a word of two or more words the data says, a file path the owner's listing or a
// module names, a source's id or a capability's id; and every glyph the data names, and every glyph a module names, is in the console's
// sprite. What is forbidden is read from the data and the kept evidence: kernel/registry.json's documents, the view's words and look
// (agent/frontend/data/), the rules the kept evidence holds (docs/frontend-kernel/design/scenes.json.gz) and the coding agent's commands
// (agent/data/commands.json). Nothing here is typed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdir, readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { W } from '../agent/js/data.js';

const at = (/** @type {string} */ p) => new URL(p, import.meta.url);
const json = async (/** @type {string} */ p) => JSON.parse(await readFile(at(p), 'utf8'));

/** The modules guarded, each as text without its comments and the module each import names (code, not data). @returns {Promise<[string, string][]>} */
async function modules() {
  const files = [...(await readdir(at('js/'))).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`), '../agent/js/frontend.js', '../agent/js/board.js', '../agent/js/ties.js', '../agent/js/frontend-loop.js', '../agent/js/repairs.js'];
  return Promise.all(files.map(async (f) => /** @type {[string, string]} */ ([f, (await readFile(at(f), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1').replace(/\b(?:from|import)\s*\(?\s*'[^'\n]*'\s*\)?/g, '')])));
}
/** A module's string literals: quoted strings and the fixed text of template literals. @param {string} text */
function literalsOf(text) {
  const out = [];
  for (const m of text.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) out.push(m[1] ?? m[2]);
  for (const m of text.matchAll(/`((?:[^`\\]|\\.)*)`/g)) out.push(...m[1].split(/\$\{[^}]*\}/));
  return out.map((s) => s.trim()).filter(Boolean);
}
/** Every string a document holds, its members' values all the way down. @param {any} v @returns {string[]} */
const stringsOf = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(stringsOf) : v && typeof v === 'object' ? Object.values(v).flatMap(stringsOf) : []);

// The data: every document the kernel's registry lists, the view's words and look, and the rules the kept evidence holds.
const reg = await json('registry.json');
const docs = await Promise.all(reg.documents.map((/** @type {any} */ d) => json(d.file)));
const kept = JSON.parse(gunzipSync(await readFile(at('../../../docs/frontend-kernel/design/scenes.json.gz'))).toString('utf8'));
const data = [...docs, W.frontend, W.frontendLook, W.frontendTies, kept.mechanics];
const ofKind = (/** @type {string} */ as) => reg.documents.flatMap((/** @type {any} */ d, /** @type {number} */ i) => (d.as === as ? [docs[i]] : []));

/** What no module may hold. */
function forbidden() {
  const words = new Set(data.flatMap(stringsOf).map((s) => s.trim()).filter((s) => /\S\s+\S/.test(s) && !/^[^\s]*\.schema\.json$/.test(s)));
  // Each file the owner's listing names, as the view names it (its folder, then its name) and where it is kept (its folder's path).
  const listed = ofKind('inventory')[0].folders.flatMap((/** @type {any} */ f) => f.files.flatMap((/** @type {any[]} */ x) => [`${f.id}/${x[0]}`, f.path ? `${f.path}/${x[0]}` : '']));
  const paths = new Set([...listed, ...ofKind('module').flatMap((/** @type {any} */ m) => [m.file, m.copy])].filter((p) => typeof p === 'string' && p.includes('/')));
  const sources = new Set(ofKind('source').map((/** @type {any} */ s) => s.id));
  const capabilities = new Set(W.commands.commands.map((/** @type {any} */ c) => c.id));
  return { words, paths, sources, capabilities };
}

test('no module holds a word of the data, a file path, a source id or a capability id as a string literal', async () => {
  const F = forbidden();
  assert(F.words.size > 100 && F.paths.size > 100 && F.sources.size && F.capabilities.size, 'the guard reads what it guards from the data');
  const found = [];
  for (const [file, text] of await modules()) {
    for (const l of literalsOf(text)) {
      if (/\S\s+\S/.test(l)) for (const w of F.words) if (l.includes(w)) found.push(`${file}: the word "${w}" in "${l}"`);
      for (const p of F.paths) if (l.includes(p)) found.push(`${file}: the path ${p} in "${l}"`);
      if (F.sources.has(l)) found.push(`${file}: the source ${l}`);
      if (F.capabilities.has(l)) found.push(`${file}: the capability ${l}`);
    }
  }
  assert.deepEqual(found, []);
});

test('every glyph the data names, and every glyph a module names, is in the console\'s sprite', async () => {
  const glyphs = await json('../console/data/glyphs.json');
  const sprite = new Set([...String(glyphs.sprite).matchAll(/id="i-([a-z0-9-]+)"/g)].map((m) => m[1]));
  /** @type {string[]} */
  const named = [];
  const walk = (/** @type {any} */ v, /** @type {string} */ key = '') => {
    if (typeof v === 'string') { if (key === 'glyph' || /Glyphs?$/.test(key)) named.push(v); return; }
    if (Array.isArray(v)) { v.forEach((x) => walk(x, key)); return; }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, /Glyphs$/.test(key) ? key : k);
  };
  for (const doc of data) walk(doc);
  for (const [, text] of await modules()) for (const m of text.matchAll(/icon\(\s*'([a-z0-9-]+)'/g)) named.push(m[1]);
  assert(named.length > 20, 'the data names glyphs');
  assert.deepEqual([...new Set(named)].filter((g) => !sprite.has(g)), []);
});
