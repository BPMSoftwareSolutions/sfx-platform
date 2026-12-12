// Run analysis's guard: no page module holds, as a string literal, a word the page draws (every word of two or more words is in
// data/surface.json and data/grains.json), a command of the API capability catalogue, or a table or column of the identity database
// (the grains' SQL names them, and the kept evidence's inventory answers name every object), and every glyph the data names is in the
// console's sprite. The forbidden names are read from the data and the kept evidence, never typed here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdir, readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { R } from './js/data.js';

const here = new URL('./', import.meta.url);
const kept = new URL('../../../docs/run-analysis/design/scenes.json.gz', import.meta.url);

/** Every page module, as text without its comments. @returns {Promise<[string, string][]>} */
async function modules() {
  /** @type {[string, string][]} */
  const out = [];
  const walk = async (/** @type {string} */ dir) => {
    for (const e of await readdir(new URL(dir, here), { withFileTypes: true })) {
      if (e.isDirectory()) await walk(`${dir}${e.name}/`);
      else if (e.name.endsWith('.js')) out.push([`${dir}${e.name}`, (await readFile(new URL(`${dir}${e.name}`, here), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')]);
    }
  };
  await walk('js/');
  return out;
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

/** What no module may hold: the words, the catalogue's commands, and the database's tables and columns. */
async function forbidden() {
  const words = new Set([...stringsOf(R.surface), ...Object.values(R.grains.grains).flatMap((/** @type {any} */ g) => [g.word, g.one, g.about, ...g.columns.map((/** @type {any} */ c) => c.word)])]
    .map((s) => s.trim()).filter((s) => /\s/.test(s) && !s.startsWith('contracts/')));
  const commands = new Set([...R.commands.catalogue.reads, ...R.commands.catalogue.runs].map((/** @type {any} */ c) => c.id));
  const sql = Object.values(R.grains.grains).flatMap((/** @type {any} */ g) => [g.sql, ...g.columns.map((/** @type {any} */ c) => c.sql)]).join('\n');
  const tables = new Set([...sql.matchAll(/\b(?:from|join|apply)\s+\[?([a-z]+)\]?\.\[?([a-z_]+)\]?/gi)].map((m) => `${m[1]}.${m[2]}`.toLowerCase()));
  const columns = new Set([...sql.matchAll(/\b[a-z]\w*\.([a-z]+_[a-z0-9_]+)\b/gi)].map((m) => m[1].toLowerCase()));
  // The kept evidence's inventory answers name every object the identity database holds, when the scenes are kept. A run's events are
  // the API host's, and an event's kind (run.started) is the API's word for what happened, never a table.
  const scenes = await readFile(kept).then((b) => JSON.parse(gunzipSync(b).toString()), () => null);
  const kinds = new Set(Object.values(scenes?.scenes ?? {}).flatMap((/** @type {any} */ sc) => Object.values(sc.answers)).flatMap((/** @type {any} */ a) => a.value?.events ?? []).map((/** @type {any} */ e) => e.kind));
  for (const v of scenes ? stringsOf(scenes) : []) if (/^[a-z]+\.[a-z_]+$/.test(v) && !kinds.has(v)) tables.add(v);
  return { words, commands, tables, columns };
}

test('no page module holds a word, a catalogue command, a table or a column as a string literal', async () => {
  const F = await forbidden();
  assert(F.words.size && F.commands.size && F.tables.size && F.columns.size, 'the guard reads what it guards from the data');
  const found = [];
  for (const [file, text] of await modules()) {
    for (const l of literalsOf(text)) {
      if (F.words.has(l)) found.push(`${file}: the word "${l}"`);
      if (F.commands.has(l)) found.push(`${file}: the command ${l}`);
      for (const t of F.tables) if (new RegExp(`(^|[^\\w.])${t.replace('.', '\\.')}($|[^\\w])`, 'i').test(l)) found.push(`${file}: the table ${t} in "${l}"`);
      for (const c of F.columns) if (new RegExp(`(^|[^\\w])${c}($|[^\\w])`, 'i').test(l)) found.push(`${file}: the column ${c} in "${l}"`);
    }
  }
  assert.deepEqual(found, []);
});

test('every glyph the data names, and every glyph a module names, is in the console\'s sprite', async () => {
  const glyphs = JSON.parse(await readFile(new URL('../console/data/glyphs.json', import.meta.url), 'utf8'));
  const sprite = new Set([...String(glyphs.sprite).matchAll(/id="i-([a-z0-9-]+)"/g)].map((m) => m[1]));
  /** @type {string[]} */
  const named = [];
  const walk = (/** @type {any} */ v, /** @type {string} */ key = '') => {
    if (typeof v === 'string') { if (/^glyph$|Glyphs?$/.test(key) || key === 'glyph') named.push(v); return; }
    if (Array.isArray(v)) { v.forEach((x) => walk(x, key)); return; }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, /Glyphs$/.test(key) ? key : k);
  };
  for (const doc of Object.values(R)) walk(doc);
  for (const [, text] of await modules()) for (const m of text.matchAll(/icon\(\s*'([a-z0-9-]+)'/g)) named.push(m[1]);
  assert(named.length, 'the data names glyphs');
  assert.deepEqual([...new Set(named)].filter((g) => !sprite.has(g)), []);
});
