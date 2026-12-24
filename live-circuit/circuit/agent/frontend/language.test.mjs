// Edit a circuit in its language (edit-circuit-in-language.v1): the shared engine's language projector and expression reader
// (sej/js/expression.js) over the circuit the scene starts on, the one Prove proved (the kept backend project), by each of the four
// profiles Project code serves, and the language views' wiring (agent/js/language.js). Java's division, where the scene compares the two,
// is a double's against SEJ's integer, on the fixture's scope as its run left it.
//   - Preserve identity: every expression a draft can stand at, each field a step sends and each outcome's condition, is written by every
//     profile at the range its projection maps to its pointer, and read back to the very SEJ it came from.
//   - Every refusal the reader names (language.json words.codes) is reached, in every profile, by a draft that holds it: each draft written
//     from SEJ by the profile's own forms, never typed in one language.
//   - The projection verifier names Java's division against the kernel's where the design says: the scene's compare-values draft, 0.5
//     against SEJ's integer 0, at the pointer the scene shows.
//   - In a project, each press that runs a provider waits on the need whose capability the scene's step names as its provider, until the
//     catalogue serves it; nothing opens or changes meanwhile.
//   - Nothing language.json holds (a profile, its language or file, an outcome, a contract) is written in agent/js/language.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { projectCircuit, projectAt, readExpression, firstDifference, valueOf, nodeAt } from '../../sej/js/expression.js';
import { preview } from '../../sej/js/sej.js';
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { canonical } from '../../sej/js/declaration.js';
import { fill } from '../../sej/js/model.js';
import { initial, beatsOf, apply, begin, act } from '../js/resolution-view.js';
import { worldOf, workOf } from '../js/build.js';
import { langNeedOf } from '../js/language.js';
import { projectExperience } from '../js/project-experience.js';
import { bundle } from './resolution-design.mjs';

const D = bundle();
/** The scene that edits a circuit in its language: the one that ends on an edit applied. */
const scene = /** @type {string} */ (Object.keys(D.scenes).find((id) => D.scenes[id].ends?.edited));
const start = initial(D, scene);
/** The circuit Build built, where the scene starts. */
const src = /** @type {any} */ (Object.values(worldOf(D, workOf(start.build)))[0]);
const token = (/** @type {string} */ k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
/** Every expression a draft can stand at. */
const slots = [...src.steps.flatMap((/** @type {any} */ st) => Object.keys(st.expression?.fields ?? {}).map((f) => `/steps/${token(st.name)}/expression/fields/${token(f)}`)),
  ...src.outcomes.map((/** @type {any} */ o) => `/outcomes/${token(o.id)}/when`)];
const profiles = Object.entries(D.language.profiles);

test('the scene starts on the circuit Build built, with every language profile named by its digest', () => {
  assert.ok(scene, 'a scene ends on an edit applied');
  assert.ok(src?.steps.length > 0 && src.outcomes.length > 0, 'Build built a circuit with steps and outcomes');
  assert.ok(profiles.length > 1, 'more than one language writes it');
  for (const [id, P] of profiles) assert.ok(P.id === id && /^sha256:[0-9a-f]{64}$/.test(P.digest) && D.languages[P.colour], `${id} is named by its digest and painted in colour`);
});

test('a project\'s own address reads Edit\'s words and profiles as the design\'s check does, from the same served documents', () => {
  const X = projectExperience({ id: scene, name: scene, glyph: D.glyphs.language, entry: null, code: {}, from: null });
  assert.equal(canonical(X.language), canonical(D.language));
});

test('every expression of the circuit, written by every profile, reads back to the SEJ it came from', () => {
  for (const [id, P] of profiles) {
    const pr = projectCircuit(src, P);
    for (const p of slots) {
      const text = projectAt(src, P, p), r = pr.ranges.find((/** @type {any} */ x) => x.pointer === p);
      assert.ok(r, `${id}: no range of ${pr.file} stands for ${p}`);
      assert.equal(pr.text.slice(r.from, r.to), text, `${id}: the range mapped to ${p} is not the expression written there`);
      const x = readExpression(text, P, src, p);
      assert.ok(!x.refused, `${id}: ${p} written as ${JSON.stringify(text)} is refused: ${JSON.stringify(x.refused)}`);
      assert.equal(canonical(x.sej), canonical(nodeAt(src, p)), `${id}: ${p} reads back to other SEJ`);
    }
  }
});

test('every refusal the reader names is reached in every profile by a draft that holds it', () => {
  // A condition comparing a step's value: drafts are written from it by each profile's own forms.
  const isStep = (/** @type {string} */ name) => src.steps.some((/** @type {any} */ st) => st.name === name);
  const cmp = src.outcomes.find((/** @type {any} */ o) => o.when?.left?.op === 'path' && isStep(o.when.left.path.split('.')[0]) && o.when.right?.op === 'literal' && o.when.right.value !== null);
  assert.ok(cmp, 'an outcome compares a step\'s value');
  // A field that reads a member of a step's answer, a provider's whose answer contract names its members.
  const answered = (/** @type {string} */ name) => { const st = src.steps.find((/** @type {any} */ x) => x.name === name); return !!st?.provider && (src.providers ?? []).some((/** @type {any} */ q) => q.id === st.provider && q.answer?.properties); };
  const mem = slots.find((p) => { const x = nodeAt(src, p); return x?.op === 'path' && x.path.includes('.') && answered(x.path.split('.')[0]); });
  assert.ok(mem, 'a field reads a member of a step\'s answer');
  const at = `/outcomes/${token(cmp.id)}/when`, first = slots[0], [root] = cmp.when.left.path.split('.'), [mroot, member] = nodeAt(src, mem).path.split('.');
  for (const [id, P] of profiles) {
    const write = (/** @type {any} */ sej) => projectAt({ ...src, outcomes: src.outcomes.map((/** @type {any} */ o) => (o.id === cmp.id ? { ...o, when: sej } : o)) }, P, at);
    const form = P.forms.find((/** @type {any} */ f) => f.match.op === cmp.when.op && f.form.indexOf('{left}') < f.form.indexOf('{right}'));
    assert.ok(form, `${id} writes ${cmp.when.op}`);
    const left = write(cmp.when.left), right = write(cmp.when.right);
    // A comparison written infix that doesn't chain (its form's assoc is none), over a given integer field and a literal.
    const none = P.forms.find((/** @type {any} */ f) => f.assoc === 'none' && f.match.op !== 'if' && f.form.startsWith('{left}') && f.form.endsWith('{right}'));
    const whole = (src.given ?? []).find((/** @type {any} */ g) => g.type === 'integer');
    assert.ok(none && whole, `${id} writes a comparison that doesn't chain, over a given whole number`);
    const compared = write({ op: none.match.op, left: { op: 'path', path: whole.name }, right: { op: 'literal', value: 0 } }), zero = write({ op: 'literal', value: 0 });
    /** Each draft, where it stands. @type {Record<string, [string, string]>} */
    const drafts = {
      // A call no form of the profile reads.
      unsupported: [at, fill(form.form, { left: `${root}${root}${P.group[0]}${left}${P.group[1]}`, right })],
      // A step the feature doesn't declare.
      undeclared: [at, write({ ...cmp.when, left: { ...cmp.when.left, path: `${root}${root}` } })],
      // The condition read where the first step's field stands, before the step it reads has answered.
      unanswered: [first, write(cmp.when)],
      // A member the step's answer contract lacks.
      member: [mem, projectAt({ ...src, steps: src.steps.map((/** @type {any} */ st) => ({ ...st, expression: JSON.parse(JSON.stringify(st.expression ?? null).replaceAll(`"${mroot}.${member}"`, `"${mroot}.${member}${member}"`)) })) }, P, mem)],
      // A string where a condition takes a boolean.
      type: [at, write({ op: 'literal', value: root })],
      // The comparison chained to another.
      chained: [at, fill(none.form, { left: compared, right: zero })],
      // The comparison with nothing on its right.
      syntax: [at, fill(form.form, { left, right: '' })],
    };
    assert.deepEqual(Object.keys(drafts).sort(), Object.keys(D.language.words.codes).sort(), 'a draft for every refusal the reader names');
    for (const [code, [p, text]] of Object.entries(drafts)) {
      const x = readExpression(text, P, src, p);
      assert.equal(x.refused?.code, code, `${id}: ${JSON.stringify(text)} at ${p} is ${x.refused ? `refused for ${x.refused.code}` : 'read'}, not refused for ${code}`);
      assert.ok(x.refused.from <= x.refused.to && x.refused.to <= text.length, `${id}: the ${code} refusal names a range of the draft`);
    }
  }
});

test('the projection verifier names Java\'s division against the kernel\'s where the scene compares them', () => {
  const beats = beatsOf(D.scenes[scene]), b = beats.find((/** @type {any} */ x) => x.shows.require['lang.first.pointer']);
  assert.ok(b, 'a beat shows where the two first differ');
  // The draft the beat compares, in the language its view is written in, at the expression its first difference stands under.
  let s = start;
  for (const [k, x] of beats.entries()) { s = begin(D, s, k); for (const a of x.do) s = act(D, s, a); if (x === b) break; }
  const d = s.lang.draft, P = D.language.profiles[d.profile], want = b.shows.require['lang.first.pointer'];
  assert.ok(want.startsWith(d.pointer), `${want} stands under the draft at ${d.pointer}`);
  const x = readExpression(d.text, P, src, d.pointer);
  assert.ok(!x.refused, `${JSON.stringify(d.text)} reads`);
  // Each fixture's scope where the condition is read: its given and what each step answered or worked out on its run (language.js inputScope).
  const found = src.examples.map((/** @type {any} */ f) => {
    const run = fixtureRunOf(src, f), scope = { ...(f.given ?? {}), ...Object.fromEntries((run.steps ?? []).map((/** @type {any} */ st) => [st.name, st.calls?.[0]?.answer ?? st.value ?? null])) };
    return { f, scope, first: firstDifference(x.tree, x.sej, P, scope) };
  }).filter((y) => y.first);
  assert.equal(found.length, b.shows.require['lang.native.count'] ?? 1, 'the two differ on as many fixtures as the beat shows');
  const [{ f, scope, first }] = found;
  assert.equal(`${d.pointer}${first.pointer}`, want, `on ${f.label} they first differ at ${d.pointer}${first.pointer}, not ${want}`);
  // The design's README: Java's division is a double's, against SEJ's integer.
  assert.ok(Number.isInteger(first.sej) && typeof first.native === 'number' && !Number.isInteger(first.native), `${P.language} gives ${first.native} and the kernel ${first.sej}`);
  assert.equal(preview(nodeAt(x.sej, first.pointer), { input: scope }).value, first.sej, 'the kernel\'s value is the kernel\'s own evaluation');
  assert.notEqual(valueOf(x.tree, P, scope), undefined, 'the language works the whole expression out');
});

test('in a project, each press that runs a provider waits on its need until the catalogue serves it, and nothing opens', () => {
  // The providers the feature declares that run outside the page (every one but the editor module the page is).
  const F = D.experience.features.find((/** @type {any} */ f) => f.scene === scene).feature;
  const outside = new Set(F.providers.filter((/** @type {any} */ p) => p.kind !== 'module').map((/** @type {any} */ p) => p.id));
  const live = { ...D, takes: { transform: [] } }, met = new Set();
  let s = start;
  for (const [k, b] of beatsOf(D.scenes[scene]).entries()) {
    s = begin(D, s, k);
    for (const a of b.do) {
      const need = a.click?.startsWith('lang:') ? langNeedOf(D, a.click.slice(5)) : null;
      if (need) {
        const n = D.needs.find((/** @type {any} */ x) => x.id === need);
        assert.ok(n, `${a.click} waits on ${need}, which no need is`);
        const by = n.by.filter((/** @type {string} */ c) => outside.has(c));
        assert.ok(by.length, `${b.id}: ${a.click} waits on ${need}, met by ${n.by.join(', ')}, none of them a provider the feature declares`);
        for (const c of by) met.add(c);
        const y = apply(live, s, a.click);
        assert.ok(canonical(y.lang) === canonical(s.lang) && canonical(y.build) === canonical(s.build), `${b.id}: ${a.click} changed the project while its provider isn't served`);
        assert.equal(y.said.at(-1)?.evidence?.[0]?.from, need, `${b.id}: ${a.click} doesn't name the need it waits on`);
      }
      s = act(D, s, a);
    }
  }
  assert.deepEqual([...outside].filter((c) => !met.has(c)), [], 'every provider the feature declares outside the page has a press that waits on it');
});

test('nothing language.json holds is written in agent/js/language.js', () => {
  const L = D.language, ids = new Set([...Object.keys(L.profiles), ...Object.values(L.profiles).flatMap((/** @type {any} */ p) => [p.language, p.file]), ...Object.values(L.outcomes), ...Object.values(L.contracts), L.window, L.model]);
  /** @type {string[]} */ const found = [];
  readFileSync(new URL('../js/language.js', import.meta.url), 'utf8').split('\n').forEach((l, i) => {
    if (/^\s*(\/\/|\*)/.test(l)) return;
    for (const m of l.matchAll(/'([^'\\]{2,80})'|"([^"\\]{2,80})"/g)) { const v = m[1] ?? m[2]; if (ids.has(v)) found.push(`js/language.js:${i + 1} names ${v}`); }
  });
  assert.deepEqual(found, []);
});
