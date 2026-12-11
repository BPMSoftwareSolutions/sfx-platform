// Run it says each input as the circuit carries it: its name, whether it is required, and its type. The live circuit is read from the
// details read (js/circuit-of.js), which carries no input's type: each is null there, named in the circuit's `unread` as
// /given/fields/type. A type no read carried is said as not read yet, in surface.json's words, never as "null". The estate the run stands
// on is the design's (docs/maintenance/design/workbench.json.gz): design reference for these tests only. Neither client reads it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { W } from './js/data.js';
import { initial, step, view } from './js/app.js';
import { live } from '../sej/js/model.js';
import { loadEngine } from './js/panels.js';
import { composed } from './js/experience.js';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/workbench.json.gz', import.meta.url))).toString('utf8'));
const D = { ...design, ...W, mcp: design.mcp, review: { ...design.review, checks: W['review-checks'] } };
await loadEngine(D);

/** A markup's text as it reads: its tags dropped and its characters given back. @param {string} html */
const said = (html) => html.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** Each input Run it draws: the form it fills and the words above it. @param {string} html */
const inputsOf = (html) => new Map([.../<div class="ins">([\s\S]*?)<p class="ed-note">/.exec(html)?.[1].matchAll(/<label class="fld"><span>([^<]*)<\/span>[\s\S]*?data-form="(in-[^"]+)"/g) ?? []].map(([, word, form]) => [form.slice(3), said(word)]));

/** A capability of the estate that takes inputs, whose UI/UX contract is not composed (a composed one's own form takes them instead). */
const cap = Object.keys(D.circuits).find((c) => (D.circuits[c].given?.fields ?? []).filter(live).length > 1 && !composed(D.circuits[c].experience));
const runIt = (/** @type {any} */ dd) => view(step(initial(dd, { cap }), { panel: 'run' }, dd), dd);

test('Run it says each input with the type its circuit declares', () => {
  assert(cap, 'no capability in the estate takes inputs');
  const words = inputsOf(runIt(D));
  const fields = D.circuits[cap].given.fields.filter(live);
  assert.equal(words.size, fields.length);
  for (const f of fields) assert.equal(words.get(f.name), `${f.name}${f.required ? ' *' : ''} · ${f.type}`);
});

test('Run it says an input whose type no read carried as not read yet, never as null', () => {
  // The circuit as the live read builds it: each input's type null, and /given/fields/type unread.
  const c = D.circuits[cap];
  const unread = { ...c, given: { ...c.given, fields: c.given.fields.map((/** @type {any} */ f) => ({ ...f, type: null })) }, unread: { ...c.unread, '/given/fields/type': 'contract-unread' } };
  const dd = { ...D, circuits: { ...D.circuits, [cap]: unread } };
  const words = inputsOf(runIt(dd));
  const none = D.surface.panels.run.typeUnread;
  assert.equal(typeof none, 'string', 'surface.json says how Run it names a type not read yet (panels.run.typeUnread)');
  for (const f of unread.given.fields.filter(live)) {
    assert.equal(words.get(f.name), `${f.name}${f.required ? ' *' : ''} · ${none}`);
    assert.doesNotMatch(words.get(f.name) ?? '', /\b(null|undefined)\b/);
  }
});
