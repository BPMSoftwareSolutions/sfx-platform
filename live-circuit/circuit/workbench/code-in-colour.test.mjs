// Code in colour, as it is typed. The owner, 2026-12-10: "All components that accept JSON needs to ensure the JSON is displayed with the
// right CSS colors." Every field Maintenance draws that takes JSON shows it in colour as it is typed, drawn by the coding agent's module
// (agent/js/syntax.js editOf) with the JSON profile kinds.json `languages` names, and no other field does. Which field takes JSON is read
// from the screen and the data, never named here: its word or its example names JSON (or SEJ, which is written in JSON), or it is a run's
// input whose type's control is JSON (kinds.json `types`). A field whose words name another language Maintenance keeps a profile for (a
// feature spec's Gherkin, kinds.json `languages`) is drawn in that language's colours. Every screen of every scene of the design is held to
// it, through Maintenance's own step, and Run it on a capability whose input takes JSON. The estate the scenes stand on is the design's
// (docs/maintenance/design/workbench.json.gz): design reference for these tests only. Neither client reads it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { W } from './js/data.js';
import { beatsOf, act } from './js/scene.js';
import { initial, step, view } from './js/app.js';
import { live } from '../sej/js/model.js';
import { D } from './design.mjs';
import { screenOf } from './replay.mjs';
import { valuesOf } from '../agent/js/syntax.js';

/** A markup's text as it reads: its tags dropped and its characters given back. @param {string} html */
const said = (html) => html.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Every field a screen draws: its word, its example, the form it fills, and the profile it is in colour in (null where it is plain). @param {string} html */
const fieldsOf = (html) => [...html.matchAll(/<label class="fld"><span>([^<]*)<\/span>([\s\S]*?)<\/label>/g)].map(([, word, field]) => ({
  word: said(word),
  hint: said(/placeholder="([^"]*)"/.exec(field)?.[1] ?? ''),
  form: /data-form="([^"]*)"/.exec(field)?.[1] ?? '',
  coloured: /^<span class="ca-edit\b[^"]*" data-language="([^"]+)">[\s\S]*<textarea class="ca-edit-ta"[^>]* data-form=/.exec(field)?.[1] ?? null,
}));

/** Whether a field takes JSON: its words name JSON or SEJ, or it is a run's input whose type's control is JSON. @param {{ word: string, hint: string }} f */
const takesJSON = (f) => /\b(JSON|SEJ)\b/.test(`${f.word} ${f.hint}`) || W.kinds.types[/ · ([a-z]+)$/.exec(f.word)?.[1] ?? '']?.control === 'json';

/** The language a field takes: JSON by the rule above, else the profile one of whose fences its words name; null where it takes none. @param {{ word: string, hint: string }} f */
const takesOf = (f) => (takesJSON(f) ? valuesOf(W.languages) : Object.keys(W.languages).find((l) => l !== valuesOf(W.languages) && W.languages[l].fences.some((/** @type {string} */ x) => new RegExp(`\\b${x}\\b`, 'i').test(`${f.word} ${f.hint}`))) ?? null);

/** Holds every field of a screen to the rule, and returns the forms it found in colour. @param {string} where @param {string} html */
function held(where, html) {
  const found = [];
  for (const f of fieldsOf(html)) {
    const lang = takesOf(f);
    assert.equal(f.coloured, lang, `${where}: ${f.form} (“${f.word}”) ${lang ? `takes ${lang} and is drawn ${f.coloured ? `in ${f.coloured}` : 'plain'}` : 'takes no code and is drawn in colour'}`);
    if (f.coloured) found.push(f.form);
  }
  return found;
}

test("Maintenance reads the JSON profile where kinds.json `languages` says the profiles are kept, and only the ones it uses", () => {
  assert.deepEqual(Object.keys(W.languages), W.kinds.languages.uses);
  assert.equal(valuesOf(W.languages), 'json');
});

test('on every screen of every scene, every field that takes JSON or Gherkin is in its colours as it is typed, and no other field is', () => {
  const coloured = new Set();
  for (const [id, scene] of Object.entries(D.scenes)) {
    // A scene is held as far as it plays: a start or an act the page cannot do yet is the scene replay's finding (scenes.test.mjs), not
    // this one's.
    let S, ended = true;
    try { S = initial(D, scene.start); } catch { continue; }
    scene: for (const [i, b] of beatsOf(scene).entries()) {
      for (const a of b.do) {
        const html = screenOf(S, D);
        for (const form of held(`${id} before beat ${i + 1} (${b.id})`, html)) coloured.add(form);
        try { S = act(S, a, D, html); } catch { ended = false; break scene; }
      }
    }
    if (ended) for (const form of held(`${id} at its end`, screenOf(S, D))) coloured.add(form);
  }
  assert(coloured.has('args'), `a call's arguments were never drawn in colour (${[...coloured].join(', ') || 'none'})`);
  assert(coloured.has('feature'), `a feature spec's Gherkin was never drawn in colour (${[...coloured].join(', ') || 'none'})`);
});

test("Run it draws each input whose type takes JSON in colour, and what the person types is what its colours say", () => {
  const json = Object.entries(W.kinds.types).filter(([, t]) => /** @type {any} */ (t).control === 'json').map(([k]) => k);
  const cap = Object.keys(D.circuits).find((c) => (D.circuits[c].given?.fields ?? []).filter(live).some((/** @type {any} */ f) => json.includes(f.type)));
  assert(cap, 'no capability in the estate takes an input whose type is JSON');
  const f = D.circuits[cap].given.fields.filter(live).find((/** @type {any} */ x) => json.includes(x.type));
  const S = step(initial(D, { cap }), { panel: 'run' }, D);
  assert(held(`Run it on ${cap}`, view(S, D)).includes(`in-${f.name}`));
  const text = '{\n  "symbol": "MSFT",\n  "n": 3\n}';
  const html = view(step(S, { form: { [`in-${f.name}`]: text } }, D), D);
  const field = /<span class="ca-edit-paint"[^>]*><code>([\s\S]*?)<\/code><\/span><textarea class="ca-edit-ta"[^>]* data-t="input:in-([^"]+)"/.exec(html);
  assert.equal(field?.[2], f.name);
  assert.equal(said(field?.[1] ?? ''), text);
});
