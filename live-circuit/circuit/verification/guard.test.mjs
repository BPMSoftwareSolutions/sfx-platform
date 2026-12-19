// Formal verification's Test 4: no module names anything the data holds as a literal (a capability, a state, an obligation, an act, a
// disposition, a record, a provider, an outcome), nor a glyph where a glyph goes (each glyph is a role in data/glyphs.json); and every glyph
// the data names is in the console's sprite.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { iconNames } from '../console-data.js';
import { glyphFindings } from '../sej/js/glyph-guard.js';
import forms from '../sej/data/glyph-forms.json' with { type: 'json' };
import roles from './data/glyphs.json' with { type: 'json' };
import { bundle } from './design.mjs';

const D = bundle();
const sprite = new Set(iconNames);
const HERE = new URL('./', import.meta.url);
// The page's own modules, and the verifier and declaration reader it shares with every page through the engine.
const MODULES = [...fs.readdirSync(new URL('js/', HERE)).map((name) => 'js/' + name), '../sej/js/verify.js', '../sej/js/verify-reader.js', 'design.mjs', ...(fs.existsSync(new URL('capture.js', HERE)) ? ['capture.js'] : [])];

test('Every glyph the data names is in the app\'s sprite', () => {
  const glyphs = new Set();
  (function walk(/** @type {any} */ x) {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach(walk);
    for (const [k, v] of Object.entries(x)) { if (k === 'glyph' && typeof v === 'string') glyphs.add(v); else walk(v); }
  })({ s: D.surface, c: D.capabilities, d: D.dispositions, a: D.acts, sc: D.scenes, sh: D.shell.places, sb: D.shell.bar });
  const missing = [...glyphs, ...Object.entries(D.glyphs).filter(([k]) => !k.startsWith('$')).map(([, v]) => v)].filter((g) => !sprite.has(g));
  assert.deepEqual(missing, [], `no glyph ${missing.join(', ')} in the app's sprite`);
});

test('Nothing the data holds is written in the page\'s code', () => {
  // A method's engine and an obligation's kind are the verifier's own vocabulary: the code names them. An obligation whose id is one of
  // them is named by its kind, never by its id.
  const engines = new Set([...Object.keys(D.surface.methods), ...D.obligations.derive.map((/** @type {any} */ o) => o.kind), ...D.obligations.declared.map((/** @type {any} */ o) => o.kind)]);
  const ids = new Set([
    ...D.capabilities.flatMap((/** @type {any} */ c) => [c.id, ...c.states.map((/** @type {any} */ x) => x.id)]),
    ...[...D.obligations.declared, ...D.obligations.derive].map((/** @type {any} */ o) => o.id).filter((/** @type {string} */ o) => !engines.has(o)),
    ...D.acts.map((/** @type {any} */ a) => a.id), ...D.dispositions.dispositions.map((/** @type {any} */ x) => x.id),
    ...D.evidence.fulfillment.records.map((/** @type {any} */ r) => r.id), ...D.providers.providers.map((/** @type {any} */ p) => p.id),
    ...Object.values(D.docs).flatMap((/** @type {any} */ x) => (x?.outcomes ?? []).map((/** @type {any} */ o) => o.id)),
  ]);
  /** @type {string[]} */ const found = [];
  for (const f of MODULES) {
    fs.readFileSync(new URL(f, HERE), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*)/.test(l)) return;
      for (const m of l.matchAll(/'([^'\\]{2,80})'|"([^"\\]{2,80})"/g)) { const v = m[1] ?? m[2]; if (ids.has(v)) found.push(`${f}:${i + 1} names ${v}, which the data holds`); }
    });
  }
  const files = MODULES.filter((f) => f.startsWith('js/')).map((name) => ({ name, text: fs.readFileSync(new URL(name, HERE), 'utf8') }));
  found.push(...glyphFindings({ files, sprite, roles, forms }));
  assert.deepEqual(found, [], `nothing the data holds is written in the page's code:\n  ${found.join('\n  ')}`);
});
