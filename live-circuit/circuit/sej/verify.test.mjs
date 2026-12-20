// @ts-check
// Verify wherever a circuit is drawn (js/verify-circuit.js): held over the SEJ the API catalogue keeps, each read as Fixtures reads it.
// Opening derives the obligations by rule and works out the decisions, with no example run. Each disposition is one a method may
// claim under dispositions.json; a contract or a type the circuit doesn't carry claims nothing; and the examples method agrees with
// the Fixtures check of every example.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { inspectionOf, verifyFixture } from './js/inspection.js';
import { fixtureButton, fixtureSvg } from './js/inspect.js';
import { verificationOf, obligationStandingOf, verifyStripHtml } from './js/verify-circuit.js';
import { resultOf } from './js/verify.js';
import { evaluate } from './js/sej.js';
import rules from './data/verify.json' with { type: 'json' };
import dispositions from './data/dispositions.json' with { type: 'json' };
import navigation from '../shell/data/navigation.json' with { type: 'json' };

const dir = new URL('../api-catalogue/data/sej/', import.meta.url);
const kept = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
const C = dispositions.claims, ids = new Set(dispositions.dispositions.map((x) => x.id));
const views = kept.map((source) => ({ source, view: inspectionOf({ source }) }));

test('Verify is drawn beside every Fixtures control, for the same circuit, resolving nothing while drawing', () => {
  const target = { id: 'a-circuit', resolve: () => assert.fail('premature resolution') };
  for (const markup of [fixtureButton(target), fixtureSvg(target, 0, 0)]) {
    const controls = [...markup.matchAll(/data-sej-fixtures="[^"]*" data-sej-target="([^"]*)"( data-sej-mode="verify")?/g)];
    assert.equal(controls.length, 2, markup);
    assert.deepEqual(controls.map((m) => [m[1], !!m[2]]), [['a-circuit', false], ['a-circuit', true]], 'Fixtures first, then Verify');
    assert.match(markup, new RegExp(`aria-label="${rules.words.control} a-circuit"`));
  }
});

test('Each predicate the decision reads answers only true or false, as the evaluator runs it', () => {
  const lit = (/** @type {any} */ value) => ({ op: 'literal', value });
  /** @type {Record<string, any[]>} the predicate on operands that make it true, then false */
  const cases = {
    some: [{ from: lit([1, 2]), as: 'x', where: lit(true) }, { from: lit([1, 2]), as: 'x', where: lit(false) }],
    every: [{ from: lit([1, 2]), as: 'x', where: lit(true) }, { from: lit([1, 2]), as: 'x', where: lit(false) }],
    includes: [{ in: lit([1, 2]), value: lit(1) }, { in: lit([1, 2]), value: lit(3) }],
    intersects: [{ left: lit([1]), right: lit([1, 2]) }, { left: lit([3]), right: lit([1, 2]) }],
    equals: [{ left: lit(1), right: lit(1) }, { left: lit(1), right: lit(2) }],
    'structural-equals': [{ left: lit({ a: 1 }), right: lit({ a: 1 }) }, { left: lit({ a: 1 }), right: lit({ a: 2 }) }],
    'greater-than': [{ left: lit(2), right: lit(1) }, { left: lit(1), right: lit(2) }],
    matches: [{ value: lit('ab'), pattern: 'a.' }, { value: lit('ab'), pattern: 'b' }],
  };
  assert.deepEqual([...rules.predicates].sort(), Object.keys(cases).sort(), 'each predicate has its case');
  for (const op of rules.predicates) assert.deepEqual(cases[op].map((x) => evaluate({ op, ...x }, {})), [true, false], op);
});

test('Opening derives the obligations by rule and works out the decisions, with no example run', () => {
  assert.ok(kept.length > 0);
  let decided = 0, waiting = 0;
  for (const { source, view } of views) {
    const v = verificationOf(view);
    assert.ok(v, `${source.id}: its SEJ is read`);
    const kinds = new Set(rules.derive.map((r) => r.kind));
    for (const ob of v.obligations) assert.ok(kinds.has(ob.kind), `${source.id}: ${ob.id} is derived by a rule`);
    // One face for every provider call that isn't a scenario on the screen, the examples once it carries any.
    const calls = source.steps.filter((/** @type {any} */ s) => s.provider && !(view.world ?? {})[s.provider]).length;
    assert.equal(v.obligations.filter((/** @type {any} */ o) => o.kind === 'face').length, calls, `${source.id}: a face per call`);
    assert.equal(v.obligations.some((/** @type {any} */ o) => o.kind === 'examples'), view.examples.length > 0, `${source.id}: examples`);
    for (const x of obligationStandingOf(v, new Set())) {
      if (x.method === 'decision') {
        decided++;
        assert.ok([C.decision.holds, C.decision.fails, null].includes(x.disposition), `${source.id}: ${x.ob.id} ${x.disposition}`);
      } else {
        waiting++;
        assert.equal(x.waits, true);
        assert.equal(x.disposition, null, `${source.id}: ${x.ob.id} claims nothing before Run`);
        assert.equal(x.result, null, `${source.id}: no example ran on opening`);
      }
    }
  }
  assert.ok(decided > 0 && waiting > 0, `decisions ${decided}, waiting ${waiting}`);
});

test('A face claims only what the contract the circuit carries decides', () => {
  let held = 0, unread = 0;
  for (const { source, view } of views) {
    const v = /** @type {any} */ (verificationOf(view));
    for (const ob of v.obligations.filter((/** @type {any} */ o) => o.kind === 'face')) {
      const r = resultOf(v.V, v.cap, ob, 'decision', v.s);
      const declared = (source.providers ?? []).find((/** @type {any} */ p) => p.id === ob.provider)?.request;
      if (!declared) {
        assert.equal(r.disposition, null, `${source.id}: ${ob.id} has no contract here, so it claims nothing`);
        unread++;
        continue;
      }
      // PROVED only when every field it passes is of a type the contract admits and nothing it requires is missing.
      if (r.disposition === C.decision.holds) {
        assert.deepEqual([r.missing.length, r.wrong.length, r.unread.length], [0, 0, 0], `${source.id}: ${ob.id}`);
        held++;
      }
      if (r.disposition === C.decision.fails) assert.ok(r.missing.length || r.wrong.length, `${source.id}: ${ob.id} fails on what it read`);
      if (r.disposition === null) assert.ok(r.composed || r.unread.length, `${source.id}: ${ob.id} claims nothing only for what it can't read`);
    }
  }
  assert.ok(held + unread > 0);
});

test('Run checks each example as Fixtures checks it, and claims no more than the checks did', () => {
  let ran = 0;
  for (const { source, view } of views) {
    const v = /** @type {any} */ (verificationOf(view));
    const ob = v.obligations.find((/** @type {any} */ o) => o.kind === 'examples');
    if (!ob) continue;
    const x = obligationStandingOf(v, new Set([ob.id])).find((y) => y.ob.id === ob.id), r = /** @type {any} */ (x).result;
    assert.equal(r.checks.length, view.examples.length);
    r.checks.forEach((/** @type {any} */ c, /** @type {number} */ i) => assert.equal(c.state, verifyFixture(view, view.examples[i]).state, `${source.id}: ${c.label}`));
    const states = r.checks.map((/** @type {any} */ c) => c.state);
    const expected = states.includes('failed') ? C.fixtures.fails : states.every((/** @type {string} */ s) => s === 'success') ? C.fixtures.holds : null;
    assert.equal(r.disposition, expected, `${source.id}: ${states.join(', ')}`);
    ran += r.checks.length;
  }
  assert.ok(ran > 0);
});

test('An intermediate scenario cannot prove a capability and cannot reuse its final result', () => {
  const view = views.find(x => x.source.id === 'derive-circuit-group')?.view;
  const check = (/** @type {any} */ input) => obligationStandingOf(verificationOf(input), new Set(['examples'])).find(x => x.method === 'fixtures')?.result;
  const complete = check(view), midway = check({ ...view, continues: true });
  assert.equal(complete.disposition, C.fixtures.holds);
  assert.ok(midway.checks.length && midway.checks.every((/** @type {any} */ x) => x.state === 'scenarioMatch'));
  assert.equal(midway.held, 0);
  assert.equal(midway.disposition, null);
  assert.notEqual(complete.digest, midway.digest);
  assert.notEqual(complete.digest, check({ ...view, kernel: 'unread' }).digest);
});

test('A missing deciding expression leaves exclusivity unclaimed', () => {
  const source = structuredClone(kept.find(x => x.id === 'establish-fulfillment'));
  const on = source.outcomes[0].when.left.path;
  source.steps = source.steps.filter((/** @type {any} */ x) => x.name !== on);
  const rows = obligationStandingOf(verificationOf(inspectionOf({ source })), new Set());
  const decision = rows.find(x => x.ob.kind === 'exclusive')?.result;
  assert.equal(decision.unknown, true);
  assert.equal(decision.disposition, null);
});

test('The strip draws only the claim rules\' dispositions and links Explorer\'s Verify and Ledger at their addresses', () => {
  const explorer = navigation.places.find((/** @type {any} */ p) => p.id === 'explorer');
  const at = (/** @type {string} */ id) => explorer.views.items.find((/** @type {any} */ v) => v.id === id).address;
  for (const { source, view } of views) {
    const v = /** @type {any} */ (verificationOf(view)), all = new Set(v.obligations.map((/** @type {any} */ o) => o.id));
    for (const ran of [new Set(), all]) {
      const html = verifyStripHtml(v, ran, source.id);
      for (const [, d] of html.matchAll(/class="sv-disp"[^>]*>([^<]*)</g)) assert.ok(ids.has(d) || [rules.words.waiting, rules.words.unclaimed].includes(d), `${source.id}: ${d}`);
      if (v.obligations.length) {
        assert.ok(html.includes(`href="${at('verify')}?capability=${encodeURIComponent(source.id)}"`), source.id);
        assert.ok(html.includes(`href="${at('ledger')}?capability=${encodeURIComponent(source.id)}"`), source.id);
      }
    }
  }
  assert.match(verifyStripHtml(null, new Set(), 'x'), new RegExp(rules.words.unread.slice(0, 20)));
});
