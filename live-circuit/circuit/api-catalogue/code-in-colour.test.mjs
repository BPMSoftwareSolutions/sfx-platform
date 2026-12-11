// Code in colour, as it is typed. The owner, 2026-12-10: "All components that accept JSON needs to ensure the JSON is displayed with the
// right CSS colors." Every field the catalogue's editors draw that takes JSON (its word or its example names JSON, or SEJ, which is written
// in JSON) shows it in colour as it is typed, drawn by the coding agent's module (agent/js/syntax.js editOf) with the JSON profile, and no
// other field does. Which field takes JSON is the screen's own words, read from what it draws, never named here. The stylesheets are held
// in ../code-in-colour.test.mjs, for every page that shows JSON.
// The live catalogue is the five declarations generation 25 published (docs/maintenance/evidence/2026-12-09/api-catalogue), and the
// estate's capability IDs as the estate listed them (2026-12-08/api-catalogue-engineering).
import test from 'node:test';
import assert from 'node:assert/strict';
import { A } from './js/data.js';
import { initial, step, view } from './js/app.js';
import { statusOf } from './js/consumer.js';
import { valuesOf } from '../agent/js/syntax.js';
import { estateIds, liveD, retainedActive } from './retained.mjs';

const D = liveD(retainedActive(), [...estateIds], {});
const id = retainedActive().documents[1].document.capabilityId;

/** A markup's text as it reads: its tags dropped and its characters given back. @param {string} html */
const said = (html) => html.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/**
 * Every field a screen draws: its word, its example, the form it fills, whether it is in colour as it is typed, and what its colours say.
 * @param {string} html
 */
function fieldsOf(html) {
  return [...html.matchAll(/<label class="fld"><span>([^<]*)<\/span>([\s\S]*?)<\/label>/g)].map(([, word, field]) => ({
    word: said(word),
    hint: said(/placeholder="([^"]*)"/.exec(field)?.[1] ?? ''),
    form: /data-form="([^"]*)"/.exec(field)?.[1] ?? '',
    coloured: /^<span class="ca-edit\b[^"]*" data-language="([^"]+)">[\s\S]*<textarea class="ca-edit-ta"[^>]* data-form=/.exec(field)?.[1] ?? null,
    paint: said(/<span class="ca-edit-paint"[^>]*><code>([\s\S]*?)<\/code><\/span>/.exec(field)?.[1] ?? ''),
  }));
}

/** Each editor the catalogue opens that holds fields, drawn on the live catalogue, by what it is. */
function editors() {
  const S = step(initial(D, {}), { sel: 'command:' + id }, D);
  const fresh = step(initial(D, {}), { edit: 'new' }, D);
  /** @type {[string, any][]} */
  const out = [
    ['a fixture', step(S, { edit: 'fixture' }, D)],
    ['revised steps', step(S, { edit: 'steps' }, D)],
    ...[...D.kinds.templates.map((/** @type {any} */ t) => t.id), 'ports'].map((t) => /** @type {[string, any]} */ ([`a new command (${t})`, step(fresh, { form: { template: t } }, D)])),
  ];
  for (const C of Object.values(A.consumers)) {
    const S0 = initial(D, { consumer: C.id });
    const m = C.makes.find((/** @type {any} */ x) => x.kind === 'command' && x.fixtures?.length && statusOf(S0, D, x) === 'open');
    if (m) out.push([`${C.id}'s ${m.id}`, step(S0, { make: m.id }, D)]);
  }
  return out;
}

test('every field that takes JSON is in colour as it is typed, in the JSON profile, and no other field is', () => {
  const json = valuesOf(D.languages);
  let coloured = 0;
  for (const [what, S] of editors()) {
    const fields = fieldsOf(view(S, D));
    assert(fields.length, `${what} draws no field`);
    for (const f of fields) {
      const takes = /\b(JSON|SEJ)\b/.test(`${f.word} ${f.hint}`);
      assert.equal(f.coloured, takes ? json : null, `${what}: ${f.form} (“${f.word}”) ${takes ? 'takes JSON and is drawn plain' : 'takes no JSON and is drawn in colour'}`);
      if (takes) coloured += 1;
    }
  }
  assert(coloured >= 10, `only ${coloured} fields take JSON across the editors`);
});

test("a field's colours say what the person typed, half-typed JSON included, and the field keeps its part for the scenes", () => {
  const S = step(step(initial(D, {}), { sel: 'command:' + id }, D), { edit: 'fixture' }, D);
  for (const text of ['{"symbol": "MSFT"', '{\n  "symbol": "MSFT",\n  "n": 3\n}']) {
    const html = view(step(S, { form: { input: text } }, D), D);
    assert.equal(fieldsOf(html).find((f) => f.form === 'input')?.paint, text);
    assert.match(html, /<textarea class="ca-edit-ta"[^>]* data-t="input:input" data-form="input"/);
  }
});
