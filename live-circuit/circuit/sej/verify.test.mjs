// @ts-check
// Verify wherever a circuit is drawn (js/verify-circuit.js): held over the SEJ the API catalogue keeps, each read as Fixtures reads it.
// Opening derives the obligations by rule and works out the decisions, with no example run. Each disposition is one a method may
// claim under dispositions.json; a contract or a type the circuit doesn't carry claims nothing; and the examples method agrees with
// the Fixtures check of every example. Soundness (the audit of December 20): a PROVED face holds for every input its contract
// admits, as the runtime validator judges the request; every COUNTEREXAMPLE carries a witness that replays through fixtureRunOf;
// and an invalid, incomplete or erroring example, or one that reached its expected outcome with a refusal, claims nothing, with its reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { inspectionOf, verifyFixture } from './js/inspection.js';
import { fixtureButton, fixtureSvg } from './js/inspect.js';
import { verificationOf, obligationStandingOf, verifyStripHtml } from './js/verify-circuit.js';
import { resultOf, checkClaimOf } from './js/verify.js';
import { fixtureRunOf } from './js/from-sej.js';
import { validate } from './js/schema.js';
import { evaluate } from './js/sej.js';
import rules from './data/verify.json' with { type: 'json' };
import dispositions from './data/dispositions.json' with { type: 'json' };
import navigation from '../shell/data/navigation.json' with { type: 'json' };

const dir = new URL('../api-catalogue/data/sej/', import.meta.url);
const kept = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
const C = dispositions.claims, ids = new Set(dispositions.dispositions.map((x) => x.id));
const reasons = new Set((dispositions.reasons ?? []).map((/** @type {any} */ x) => x.id));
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
      if (r.disposition === C.decision.fails) assert.ok((r.missing.length || r.wrong.length || r.extra.length) && r.witness, `${source.id}: ${ob.id} fails on what it read, with its witness`);
      if (r.disposition === null) assert.ok(reasons.has(r.reason), `${source.id}: ${ob.id} claims nothing, and says why (${r.reason})`);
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
    // Only a check that fails on its own terms is a counterexample; any other that doesn't succeed claims nothing, with its reason.
    const claims = r.checks.map((/** @type {any} */ c) => checkClaimOf(c).claim);
    const expected = claims.includes('fails') ? C.fixtures.fails : claims.every((/** @type {string} */ s) => s === 'holds') ? C.fixtures.holds : null;
    assert.equal(r.disposition, expected, `${source.id}: ${states.join(', ')}`);
    if (expected === null) assert.ok(reasons.has(r.reason), `${source.id}: ${r.reason}`);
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

// ------------------------------------------------------------------ soundness: what a claim rests on is checked against what runs

const L = (/** @type {any} */ value) => ({ op: 'literal', value }), P = (/** @type {string} */ path) => ({ op: 'path', path });
/** A circuit with one call, its request composed field by field. @param {any} fields @param {any} request @param {any[]} [given] */
const oneCall = (fields, request, given = [{ name: 'a', type: 'string' }]) => ({
  id: 'probe', revision: 1, given, steps: [{ name: 'call', provider: 'prov', expression: { op: 'object', fields } }],
  outcomes: [{ id: 'OK', classification: 'success', when: L(true) }], providers: [{ id: 'prov', request }],
});
/** Every obligation of a circuit as it stands, each method run. @param {any} source */
const standing = (source) => {
  const view = inspectionOf({ source }), v = /** @type {any} */ (verificationOf(view));
  return { view, v, rows: obligationStandingOf(v, new Set(v.obligations.map((/** @type {any} */ o) => o.id))) };
};
/** A witness run as Fixtures runs a case. @param {any} source @param {any} view @param {any} w */
const replay = (source, view, w) => fixtureRunOf(source, { label: 'witness', given: w.given, answers: w.answers ?? {} }, { world: view.world, kernels: view.kernels, kernel: view.kernel });
const selectCapability = () => structuredClone(kept.find((x) => x.id === 'select-capability-for-objective'));

test('A face is a counterexample, with a witness that replays, wherever an admitted input breaks the request', () => {
  const unguarded = selectCapability();
  delete unguarded.steps[0].when;
  /** @type {Record<string, any>} */ const cases = {
    'a field its contract forbids': oneCall({ a: P('a'), extra: L('x') }, { type: 'object', additionalProperties: false, required: ['a'], properties: { a: { type: 'string' } } }),
    'a value outside an enum with no type': oneCall({ a: P('a'), mode: L('c') }, { type: 'object', required: ['a', 'mode'], properties: { a: { type: 'string' }, mode: { enum: ['a', 'b'] } } }),
    'an optional input into a required field': oneCall({ a: P('a') }, { type: 'object', required: ['a'], properties: { a: { type: 'string' } } }, [{ name: 'a', type: 'string', required: false }]),
    'a nested requirement the input does not promise': unguarded,
    'a bound the input does not promise': oneCall({ a: P('a') }, { type: 'object', properties: { a: { type: 'string', minLength: 1 } } }),
    'a required field the step leaves out': oneCall({ a: P('a') }, { type: 'object', required: ['a', 'b'], properties: { a: { type: 'string' }, b: { type: 'string' } } }),
  };
  for (const [name, source] of Object.entries(cases)) {
    const { view, rows } = standing(source), face = rows.find((x) => x.ob.kind === 'face');
    assert.equal(face?.disposition, C.decision.fails, `${name}: ${face?.disposition} (${face?.result?.reason})`);
    const w = face.result.witness;
    assert.ok(w && w.given, `${name}: the counterexample carries its witness`);
    const r = replay(source, view, w);
    assert.deepEqual([r.caught?.side, r.caught?.step], ['request', face.ob.step], `${name}: the witness replays to the request: ${JSON.stringify(r.caught)}`);
  }
});

test('A face only its step guard protects claims nothing, and says why', () => {
  const { rows } = standing(selectCapability()), face = rows.find((x) => x.ob.kind === 'face');
  assert.equal(face?.disposition, null);
  assert.equal(face?.result.reason, 'GUARDED');
});

test('A face that holds for every admitted input is PROVED, and the strip says its scope and what it assumes', () => {
  const source = oneCall({ a: P('a'), mode: L('a'), n: P('n') }, {
    type: 'object', additionalProperties: false, required: ['a', 'mode', 'n'],
    properties: { a: { type: 'string', minLength: 1 }, mode: { enum: ['a', 'b'] }, n: { type: 'number', minimum: 0 } },
  }, [{ name: 'a', type: 'string', schema: { type: 'string', minLength: 2, pattern: '^[a-z]+$' } }, { name: 'n', type: 'integer', schema: { type: 'integer', minimum: 1 } }]);
  const { v, rows } = standing(source), face = rows.find((x) => x.ob.kind === 'face');
  assert.equal(face?.disposition, C.decision.holds, JSON.stringify(face?.result));
  const html = verifyStripHtml(v, new Set(), 'probe');
  assert.ok(C.decision.scope && html.includes(C.decision.scope.slice(0, 24)), 'the strip names the method\'s scope');
  for (const id of C.decision.assumes ?? []) assert.ok(html.includes(dispositions.assumptions.find((/** @type {any} */ a) => a.id === id).about.slice(0, 24)), id);
});

/** Inputs a circuit's own contract admits, at their edges: written here, apart from the verifier's search, and held to its contract by the runtime validator. @param {any[]} given */
function admittedInputs(given) {
  /** @param {any} s @param {number} depth @returns {any[]} */
  const edges = (s, depth) => {
    if (!s || s === true) return ['', 'x', 0, -1, 1.5, true, null, [], {}, { k: 1 }];
    if (s.const !== undefined) return [s.const];
    if (s.enum) return [...s.enum];
    const types = s.type ? [].concat(s.type) : ['string', 'integer', 'number', 'boolean', 'null', 'array', 'object'];
    return types.flatMap((t) => {
      if (t === 'string') return ['', 'a', 'ab', 'abc', 'Z9 ', '0'.repeat(Math.max(0, s.minLength ?? 0)), 'q'.repeat(Math.max(1, s.maxLength ?? 3))];
      if (t === 'integer') return [0, 1, -1, 2, s.minimum ?? 7, s.maximum ?? -7];
      if (t === 'number') return [0, 0.5, -1.5, s.minimum ?? 3.25];
      if (t === 'boolean') return [true, false];
      if (t === 'null') return [null];
      if (t === 'array') return depth > 1 ? [[]] : [[], ...edges(s.items, depth + 1).slice(0, 4).map((x) => [x]), ...edges(s.items, depth + 1).slice(0, 2).map((x) => [x, x])];
      if (t === 'object') {
        if (depth > 1) return [{}];
        const props = Object.entries(s.properties ?? {}), req = s.required ?? [];
        const base = Object.fromEntries(props.filter(([k]) => req.includes(k)).map(([k, x]) => [k, edges(x, depth + 1).find((y) => !validate(x, y).length)]));
        return [{}, base, { ...base, extra: 1 }, ...props.flatMap(([k, x]) => edges(x, depth + 1).slice(0, 4).map((y) => ({ ...base, [k]: y }))), ...req.map((k) => { const { [k]: _, ...rest } = base; return rest; })];
      }
      return [];
    });
  };
  /** @type {any[]} */ let out = [{}];
  for (const g of given) {
    const schema = g.schema ?? (g.type ? { type: g.type } : true);
    const values = [...edges(schema, 0).filter((x) => !validate(schema, x).length), ...(g.required === false ? [undefined] : [])];
    out = out.flatMap((p) => values.map((x) => (x === undefined ? p : { ...p, [g.name]: x }))).slice(0, 600);
  }
  return out;
}

test('Soundness oracle: no input a contract admits breaks a face the verifier PROVED', () => {
  const proved = [
    oneCall({ a: P('a') }, { type: 'object', required: ['a'], properties: { a: { type: 'string' } } }),
    oneCall({ a: P('a'), k: L(3) }, { type: 'object', additionalProperties: false, properties: { a: { type: ['string', 'null'] }, k: { type: 'number', maximum: 3 } } }, [{ name: 'a', type: 'string', required: false }]),
    oneCall({ o: P('o') }, { type: 'object', required: ['o'], properties: { o: { type: 'object', required: ['id'], properties: { id: { type: 'string', minLength: 1 } } } } },
      [{ name: 'o', type: 'object', schema: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: { type: 'string', minLength: 3 } } } }]),
    oneCall({ xs: P('xs') }, { type: 'object', properties: { xs: { type: 'array', minItems: 1, items: { type: 'integer' } } } },
      [{ name: 'xs', type: 'array', schema: { type: 'array', minItems: 2, items: { type: 'integer', minimum: 0 } } }]),
  ];
  let held = 0, runs = 0;
  for (const source of [...kept, ...proved]) {
    const view = inspectionOf({ source }), v = verificationOf(view);
    if (!v) continue;
    for (const x of obligationStandingOf(v, new Set()).filter((y) => y.ob.kind === 'face' && y.disposition === C.decision.holds)) {
      held++;
      const bases = view.examples.length ? view.examples : [{ answers: {} }];
      for (const given of admittedInputs(source.given)) for (const b of bases) {
        const r = fixtureRunOf(source, { label: 'oracle', given, answers: b.answers ?? {} }, { world: view.world, kernels: view.kernels, kernel: view.kernel });
        runs++;
        assert.ok(!(r.caught?.side === 'request' && r.caught.step === x.ob.step), `${source.id}: ${x.ob.id} is PROVED, yet ${JSON.stringify(given)} breaks its request: ${JSON.stringify(r.caught?.errors)}`);
      }
    }
  }
  assert.ok(held >= 4 && runs > 0, `${held} PROVED faces, ${runs} runs`);
});

test('Exclusivity is a counterexample only with an input that reaches the uncovered value', () => {
  const eq = (/** @type {string} */ v) => ({ op: 'equals', left: P('decide'), right: L(v) });
  const dead = { id: 'dead', revision: 1, given: [], steps: [{ name: 'decide', expression: { op: 'if', when: L(true), then: L('A'), else: L('Z') } }], outcomes: [{ id: 'A', classification: 'success', when: eq('A') }] };
  const x = standing(dead).rows.find((r) => r.ob.kind === 'exclusive');
  assert.equal(x?.disposition, null, 'a value no input reaches is no counterexample');
  assert.equal(x?.result.reason, 'UNREACHED_IN_BOUND');
  const live = { ...dead, id: 'live', given: [{ name: 'k', type: 'string' }], steps: [{ name: 'decide', expression: { op: 'if', when: { op: 'equals', left: P('k'), right: L('z') }, then: L('Z'), else: L('A') } }] };
  const { view, rows } = standing(live), y = rows.find((r) => r.ob.kind === 'exclusive');
  assert.equal(y?.disposition, C.decision.fails);
  const run = replay(live, view, y.result.witness);
  assert.equal(run.outcome, null, 'the witness ends at no outcome');
  assert.equal(run.steps.find((/** @type {any} */ s) => s.name === 'decide')?.value, 'Z');
  const covered = { ...live, id: 'covered', outcomes: [...live.outcomes, { id: 'Z', classification: 'failure', when: eq('Z') }] };
  assert.equal(standing(covered).rows.find((r) => r.ob.kind === 'exclusive')?.disposition, C.decision.holds);
});

test('Only an example that fails on its own terms is a counterexample; any other says why it claims nothing', () => {
  const contract = { type: 'object', required: ['a'], properties: { a: { type: 'string' } } };
  /** @param {any} example @param {any} [answer] */
  const circuit = (example, answer) => ({ ...oneCall({ a: P('a') }, contract), id: 'examples', providers: [{ id: 'prov', request: contract, ...(answer ? { answer } : {}) }], examples: [example] });
  const ok = { label: 'ok', given: { a: 'v' }, answers: { call: { x: 1 } }, expect: { outcome: 'OK' } };
  /** @type {[string, any, string | null][]} each case, and the reason it claims nothing for (null: a counterexample) */
  const cases = [
    ['a mocked answer its contract refuses', circuit(ok, { type: 'object', required: ['y'] }), 'INVALID_FIXTURE'],
    ['an answer the example leaves out', circuit({ ...ok, answers: {} }), 'NOT_RUN'],
    ['an expected outcome the circuit never reaches', circuit({ ...ok, expect: { outcome: 'ELSEWHERE' } }), null],
    ['a request the provider refuses', circuit({ ...ok, given: { a: 7 } }), null],
  ];
  for (const [name, source, reason] of cases) {
    const ex = standing(source).rows.find((r) => r.ob.kind === 'examples');
    assert.equal(ex?.disposition, reason ? null : C.fixtures.fails, `${name}: ${ex?.disposition} (${ex?.result?.reason})`);
    if (reason) assert.equal(ex?.result.reason, reason, name);
    else assert.ok(ex?.result.witness?.label, `${name}: the counterexample names the example that replays it`);
  }
  assert.equal(standing(circuit(ok)).rows.find((r) => r.ob.kind === 'examples')?.disposition, C.fixtures.holds);
});

test('An example that reaches its expected outcome with a refusal is evidence, never a pass and never a counterexample', () => {
  const view = { source: { outcomes: [{ id: 'RETURNED', classification: 'success' }] } };
  const check = { state: 'failed', cause: 'refusal', expected: 'RETURNED', run: { outcome: 'RETURNED', kernel: 'node' } };
  assert.deepEqual(checkClaimOf(check), { claim: null, reason: 'EXPECTED_REFUSAL' });
  assert.ok(view);
});

test('The claim rules keep an inconclusive result apart from a failing one, and give every reason its words', () => {
  assert.ok(!dispositions.failing.includes('NOT_OBSERVABLE') && dispositions.inconclusive.includes('NOT_OBSERVABLE'));
  for (const id of ['CONTRACT_UNREAD', 'COMPOSED', 'UNDECIDED', 'GUARDED', 'WITNESS_NOT_REPLAYED', 'UNREACHED_IN_BOUND', 'NOT_RUN', 'INVALID_FIXTURE', 'ERROR', 'EXPECTED_REFUSAL', 'DECLARED_FAILURE', 'INTERMEDIATE', 'PARTIAL', 'EMPTY_DOMAIN', 'VACUOUS', 'NO_RECEIPT'])
    assert.ok(reasons.has(id), id);
  for (const [m, c] of Object.entries(C)) if (/** @type {any} */ (c).holds === 'PROVED') assert.ok(/** @type {any} */ (c).scope, `${m}: a PROVED claim names its scope`);
});

// The T-SQL reading (js/verify-reader.js, verification/data/rules.json): SQL Server answers a simple CASE under the database's collation
// (staging: CI_AS), with trailing spaces ignored, after the declared nvarchar(n) truncates the value, and with NULL or an empty field
// matching no arm. The reader says, for every value the input contract admits, where its exact lookup differs from that answer.
const route = (/** @type {any} */ reading) => ({
  capabilityId: 'route-check',
  contracts: [{ id: 'route-check-request', schema: { type: 'object', properties: { reading } } }, { id: 'route-check-out', schema: {} },
    { id: 'route-check-a', schema: { properties: { reading: { const: 'a' } } } }, { id: 'route-check-b', schema: { properties: { reading: { const: 'b' } } } }],
  scenarios: [
    { scenarioId: 'route', root: true, inputId: 'route-check-request', inputContract: 'route-check-request', outcomeContract: 'route-check-out', variants: ['A', 'B'],
      portBindings: [{ configuration: { statement: "DECLARE @reading nvarchar(3)=COALESCE(NULLIF(JSON_VALUE(@input,'$.reading'),N''),N'');\nDECLARE @route nvarchar(64)=CASE @reading WHEN N'abc' THEN N'A' WHEN N'x.y' THEN N'B' ELSE NULL END;\nSELECT @route AS route;" } }] },
    { scenarioId: 'a', inputId: 'route-check-route-A', inputContract: 'route-check-out', outcomeContract: 'route-check-a', portBindings: [{ configuration: { statement: 'SELECT 1' } }] },
    { scenarioId: 'b', inputId: 'route-check-route-B', inputContract: 'route-check-out', outcomeContract: 'route-check-b', portBindings: [{ configuration: { statement: 'SELECT 1' } }] },
  ],
});

test('The T-SQL reading answers a CASE as SQL Server does: case, trailing spaces, nvarchar(n), NULL and empty (the audit, item 11)', async () => {
  const { tsqlRouteOf } = await import('./js/verify-reader.js');
  const arms = [['abc', 'A'], ['x.y', 'B']];
  for (const [v, want] of /** @type {[any, any][]} */ ([['abc', 'A'], ['ABC', 'A'], ['aBc', 'A'], ['abc  ', 'A'], [' abc', null], ['abcdef', 'A'], ['abd', null],
    ['x.y', 'B'], ['X.Y ', 'B'], [null, null], ['', null], ['   ', null], [5, null]]))
    assert.equal(tsqlRouteOf(arms, 3, v), want, JSON.stringify(v));
});

test('The reader says where its lookup differs from SQL Server on a value the contract admits, and an empty statement is refused by name', async () => {
  const { readDeclaration } = await import('./js/verify-reader.js');
  const rules = JSON.parse(readFileSync(new URL('../verification/data/rules.json', import.meta.url), 'utf8'));
  const exact = readDeclaration(route({ enum: ['abc', 'zzz'] }), rules);
  assert.deepEqual(exact.sql.route, { field: 'reading', length: 3, exact: true, differs: [] });
  const loose = readDeclaration(route({ enum: ['abc', 'ABC', 'abc ', 'x.y', 'abcdef', ''] }), rules);
  assert.equal(loose.sql.route.exact, false);
  assert.deepEqual(loose.sql.route.differs.map((/** @type {any} */ d) => d.value), ['ABC', 'abc ', 'x.y', 'abcdef', '']);
  assert.deepEqual(loose.sql.route.differs.find((/** @type {any} */ d) => d.value === 'x.y'), { value: 'x.y', sql: 'B', read: null });
  // A free string admits values no table can list: whether the reading is exact is not known.
  assert.equal(readDeclaration(route({ type: 'string' }), rules).sql.route.exact, null);
  const empty = route({ enum: ['abc'] });
  empty.scenarios[1].portBindings[0].configuration.statement = '';
  assert.throws(() => readDeclaration(empty, rules), /route-check\/a: its statement matches no rule/);
});

test('The strip says once why the examples claim nothing: no closing line repeats a reason an example already gave', () => {
  let seen = 0;
  for (const { source, view } of views) {
    const v = verificationOf(view);
    if (!v) continue;
    const ran = new Set(['examples']), x = obligationStandingOf(v, ran).find((y) => y.ob.kind === 'examples');
    const r = /** @type {any} */ (x)?.result;
    if (!r || x?.disposition || !r.reason || !r.checks?.some((/** @type {any} */ c) => c.because === r.reason)) continue;
    const about = /** @type {any} */ (dispositions.reasons.find((/** @type {any} */ y) => y.id === r.reason)).about;
    const said = verifyStripHtml(v, ran, source.id).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    assert.ok(!said.includes(rules.words.reason.replace('{about}', about)), `${source.id}: ${r.reason} said again`);
    seen++;
  }
  assert.ok(seen > 0, 'a kept circuit whose examples claim nothing for a reason an example gives');
});
