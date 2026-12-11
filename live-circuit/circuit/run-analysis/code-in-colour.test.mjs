// JSON in colour, shown or typed. The owner, 2026-12-10: "All components that accept JSON needs to ensure the JSON is displayed with the
// right CSS colors." Every JSON value Run analysis's documents show is drawn by the coding agent's module (agent/js/syntax.js) with the JSON
// profile look.json `languages` names: in a frame the document draws (paintOf, a finding's cited rows), or on its line (inlineOf, a value
// in the inspector); a field that takes JSON shows it in colour as it is typed (editOf). The claims are the coding agent design's retained
// claims with their findings (docs/coding-agent/design/scenes.json.gz), answered as read-run-claim answers them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems } from '../contract-check.js';
import { R, answers } from './js/data.js';
import { initial, readsOf, step, view, activeOf } from './js/app.js';
import { field, jsonHtml } from './js/ui.js';
import { editOf, inlineOf, paintOf, valuesOf } from '../agent/js/syntax.js';

const E = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
const L = R.languages, json = valuesOf(L);

/** A markup's text as it reads: its tags dropped and its characters given back. @param {string} html */
const said = (html) => html.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

test("Run analysis reads the JSON profile where look.json `languages` says the profiles are kept, and only the ones it uses", () => {
  assert.deepEqual(Object.keys(L), R.look.languages.uses);
  assert.equal(json, 'json');
});

test("a kept claim's findings show each row they cite as JSON in colour, the row exactly", () => {
  let rows = 0;
  for (const value of Object.values(E.claims)) {
    const { id, run } = value.claim;
    const S = initial(R, { tabs: [{ kind: 'claim', claim: id, run }] });
    const r = readsOf(S, R).find((x) => x.path.endsWith('/' + id));
    assert(r);
    const html = view(step(S, { answered: { key: r.key, state: 'ok', value } }, R), R);
    const claim = /<section class="cl" data-t="claim:[\s\S]*<\/section>/.exec(html)?.[0] ?? '';
    const pres = [...claim.matchAll(/<pre\b[^>]*>([\s\S]*?)<\/pre>/g)].map((m) => m[1]);
    const cited = value.findings.flatMap((/** @type {any} */ f) => f.evidence);
    assert.equal(pres.length, cited.length, `${id}: every cited row is drawn`);
    for (const [i, row] of cited.entries()) {
      assert.match(pres[i], new RegExp(`^<code class="ca-paint wb-ls-tab-\\d+" data-language="${json}">`), `${id}: cited row ${i + 1} is drawn plain`);
      assert.equal(said(pres[i]), JSON.stringify(row, null, 2), `${id}: cited row ${i + 1} says the row exactly`);
      rows += 1;
    }
  }
  assert(rows > 0, 'no retained finding cites a row');
});

test('the inspector shows a value that is JSON in colour on its line, and any other text as it is', () => {
  const S0 = initial(R, {}), t = activeOf(S0);
  const r = readsOf(S0, R).find((x) => x.path.includes('/run-grains/'));
  assert(r, 'the explorer reads its grain');
  const G = R.grains.grains[t.q.grain];
  const texts = G.columns.filter((/** @type {any} */ c) => c.kind === 'text').map((/** @type {any} */ c) => c.id);
  assert(texts.length >= 2, `${t.q.grain} has two text columns`);
  // A text column holding a JSON document, as a row cited by a retained finding is one, and another holding words.
  const doc = Object.values(E.claims).flatMap((/** @type {any} */ v) => v.findings.flatMap((/** @type {any} */ f) => f.evidence))[0];
  const row = { key: 'k-1', [texts[0]]: JSON.stringify(doc), [texts[1]]: 'not { json' };
  const answer = { grain: t.q.grain, at: '2026-12-10T12:00:00.0000000Z', rows: [row], matched: 1, start: 0, loaded: 1, continuation: null, statement: { text: 'SELECT 1', parameters: {} } };
  assert.deepEqual(problems(answers.get(r.id), answer), [], 'the answer holds its contract');
  const S = step(step(S0, { answered: { key: r.key, state: 'ok', value: answer } }, R), { select: { kind: 'row', grain: t.q.grain, key: 'k-1', tab: t.id } }, R);
  const insp = /<header class="insp-h">[\s\S]*/.exec(view(S, R))?.[0] ?? '';
  const words = (/** @type {string} */ id) => String(G.columns.find((/** @type {any} */ c) => c.id === id).word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const dd = (/** @type {string} */ id) => new RegExp(`<dt>${words(id)}</dt><dd>([\\s\\S]*?)</dd>`).exec(insp)?.[1] ?? '';
  assert.ok(dd(texts[0]).startsWith(inlineOf(L, doc)), 'the JSON document is drawn in colour, compact');
  assert.match(dd(texts[0]), /data-cmd="[^"]*copy/, 'and copied as it was held');
  assert.ok(dd(texts[1]).startsWith('<code class="wrap">not { json</code>'), 'words stay words');
});

test('a field that takes JSON is in colour as it is typed; a JSON value in a frame is in colour, a text as it was written', () => {
  const S = { form: { body: '{"a": 1}' } };
  assert.equal(field(S, 'body', { area: 4, lang: json, L, hint: '{ }' }), editOf(L, json, '{"a": 1}', 'data-t="input:body" data-form="body" rows="4" placeholder="{ }"'));
  assert.equal(field(S, 'body', { lang: json, L, label: 'Body' }), `<label class="fld"><span>Body</span>${editOf(L, json, '{"a": 1}', 'data-t="input:body" data-form="body" rows="1" placeholder=""')}</label>`);
  assert.match(field(S, 'body', { area: 4, mono: true }), /^<textarea /, 'a field that takes no code stays plain');
  const v = { run: 'r-1', at: null, steps: [1, 2] };
  assert.equal(jsonHtml(L, v), paintOf(L, json, JSON.stringify(v, null, 2)));
  assert.equal(jsonHtml(L, '{"kept":true}'), paintOf(L, json, '{"kept":true}'));
});
