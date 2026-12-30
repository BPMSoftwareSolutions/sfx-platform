// The engine's coverage verifier (sej/js/coverage.js), held to the consumer contract the experience contract gives verify-circuit-coverage
// (agent/frontend/data/resolution/experience-contract.json): every condition tried at each boundary value its inputs' contracts admit (each
// constant and enumerated value, both values of a boolean, and either side of each compared number within its bounds); each input no
// outcome's condition reaches named with what each condition answered there, and an input no contract bounds named as unbounded, never
// guessed; COVERED only when every input tried reaches an outcome and none is unbounded, the circuit named by its digest; and the same circuit
// always the same answer, digest for digest.
//
// First on the design's own example: the transformation agent Build builds, rebuilt with the engine alone from the design's kept evidence
// (docs/frontend-kernel/design/resolution.json.gz): the feature as the Build scene's own keystrokes typed it, compiled to its SEJ scaffold, and
// the edits each stage of data/build.json keeps. Before the engineer declares UNTRANSFORMED, one input reaches no outcome; once it is declared
// and its condition written, every input reaches one. Each answer is the circuit-coverage.v1 example the design kept for it
// (docs/coverage/design/contract-examples.json), digest for digest. Then on small circuits, one per boundary the contract names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { coverageOf, inputWords } from './js/coverage.js';
import { applySejEdits } from './js/from-sej.js';
import { featureOfGherkin, formatGherkin } from './js/feature.js';
import { sha256, canonical } from './js/declaration.js';
import { problems } from '../contract-check.js';

const CONTRACT = 'live-circuit/circuit/agent/frontend/contracts/flow/circuit-coverage.v1.schema.json';
const schema = JSON.parse(await readFile(new URL(`../../../${CONTRACT}`, import.meta.url), 'utf8'));
// Each contract's examples are design sample data, kept apart from the client and never served.
const examples = JSON.parse(await readFile(new URL('../../../docs/coverage/design/contract-examples.json', import.meta.url), 'utf8')).contracts[CONTRACT][''];
const consumer = JSON.parse(await readFile(new URL('../agent/frontend/data/resolution/experience-contract.json', import.meta.url), 'utf8'))
  .consumers?.find((/** @type {any} */ c) => c.id === 'verify-circuit-coverage');
const kept = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/frontend-kernel/design/resolution.json.gz', import.meta.url))).toString('utf8'));
const doc = (/** @type {string} */ name) => JSON.parse(kept[name]);

/** A circuit file as a project keeps it: the SEJ alone, its ports, fixtures and feature in files of their own. @param {any} src */
const sejOf = ({ providers, examples: _, feature, ...rest }) => rest;
/** What the coverage verifier answers for a circuit, in its contract's words: COVERED only with no gap and nothing unbounded. @param {any} src @param {string} project */
function answerOf(src, project) {
  const c = coverageOf(src);
  return { contractId: schema.properties.contractId.const, project, circuit: sha256(canonical(sejOf(src))), reads: c.reads, tried: c.tried,
    gaps: c.gaps, unbounded: c.unbounded, status: schema.properties.status.enum[c.gaps.length || c.unbounded.length ? 1 : 0] };
}
/** An answer held to circuit-coverage.v1. @param {any} answer @param {string} where */
const held = (answer, where) => assert.deepEqual(problems(schema, answer), [], `${where} breaks circuit-coverage.v1`);

// ------------------------------------------------------------------ the design's example, rebuilt from its kept evidence

const B = doc('data/build.json'), scene = doc('data/scenes/build.json'), beats = scene.chapters.flatMap((/** @type {any} */ c) => c.beats);
/** What a typing leaves in a field: the text, appended, or put after the one place it names. @param {string} was @param {any} a */
function typed(was, a) {
  if (a.after == null) return a.append ? was + a.text : a.text;
  const at = was.indexOf(a.after);
  assert(at >= 0 && was.indexOf(a.after, at + 1) < 0, `${a.type}: what it types after is not in the field exactly once`);
  return was.slice(0, at + a.after.length) + a.text + was.slice(at + a.after.length);
}
/** The typing into a field of the Build scene's, as its beats do it. @param {string} field */
const typingsOf = (field) => (/** @type {any} */ a) => a.type === `input:${field}`;
/** The feature as the Build scene's keystrokes left it at the end of a beat, each Format press laying it out. @param {string} last */
function featureAt(last) {
  let text = '';
  for (const b of beats) {
    for (const a of b.do) { if (typingsOf('build-feature')(a)) text = typed(text, a); if (a.click === 'build:format') text = formatGherkin(text); }
    if (b.id === last) return text;
  }
  throw new Error(`no beat ${last}`);
}
/** The circuit compiled from a feature, then each kept stage's edits that have their place in it, in the data's order. @param {string} text @param {string[]} stages */
function circuitAt(text, stages) {
  const { spec } = featureOfGherkin(text);
  let w = applySejEdits({}, [{ source: spec.id, feature: spec }]);
  for (const id of stages) {
    const outcomes = new Set(w[spec.id].outcomes.map((/** @type {any} */ o) => o.id));
    w = applySejEdits(w, doc(B.stages.find((/** @type {any} */ s) => s.id === id).edits).filter((/** @type {any} */ e) => !e.change?.startsWith('/outcomes/') || outcomes.has(e.change.split('/')[2])));
  }
  return w[spec.id];
}
const project = beats.flatMap((/** @type {any} */ b) => b.do).find(typingsOf('build-name')).text;
const asked = beats.find((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'build:cover')).id;
const settled = beats.find((/** @type {any} */ b) => b.serves.scenario === 'settle-outcome').id;
const before = circuitAt(featureAt(asked), ['bind', 'complete', 'conditions']);
const closed = circuitAt(featureAt(settled), ['bind', 'complete', 'conditions']);
const built = circuitAt(featureAt(settled), ['bind', 'complete', 'conditions', 'fixtures', 'repair']);

test('the coverage verifier is the consumer the experience contract names, serving the scenarios Build covers by', () => {
  assert(consumer, 'the experience contract names no verify-circuit-coverage consumer');
  assert.deepEqual(consumer.produces, ['circuit-coverage.v1']);
  assert.deepEqual(consumer.serves, beats.filter((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'build:cover') || b.shows.require['build.coverage.covered']).map((/** @type {any} */ b) => b.serves.scenario));
  assert.equal(examples.length, 2, 'the design keeps an UNCOVERED and a COVERED example');
  for (const [i, x] of examples.entries()) held(x, `example ${i + 1}`);
});

test("the design's example: before UNTRANSFORMED is declared, the one input no outcome reaches is named with what each condition answered", () => {
  // The feature the scene's keystrokes leave once the outcome is settled is the one the design keeps.
  assert.equal(featureAt(settled), kept[B.features[0]]);
  const answer = answerOf(before, project);
  held(answer, 'the answer before');
  assert.deepEqual(answer, examples.find((/** @type {any} */ x) => x.status === 'UNCOVERED'), 'the UNCOVERED example, digest for digest');
  assert.equal(inputWords(answer.gaps[0]), 'decide.open 0 · decompose.unassigned 1');
});

test("the design's example: once UNTRANSFORMED is declared and its condition written, every input reaches one outcome", () => {
  const now = answerOf(closed, project);
  held(now, 'the answer once closed');
  assert.equal(now.status, 'COVERED');
  assert.deepEqual(now.gaps, []);
  assert.deepEqual(now.unbounded, []);
  assert.equal(now.tried, 4);
  // The outcome settled reads no value the others don't: the same inputs are tried as before, and the one left unreached now reaches it.
  assert.deepEqual(coverageOf(closed).reads, coverageOf(before).reads, 'the outcome settled reads no new value');
  // The circuit as built, its fixtures written and its request repaired, is the COVERED example, digest for digest.
  assert.deepEqual(answerOf(built, project), examples.find((/** @type {any} */ x) => x.status === 'COVERED'));
});

// ------------------------------------------------------------------ the boundaries the contract names, on small circuits

const path = (/** @type {string} */ p) => ({ op: 'path', path: p });
const lit = (/** @type {any} */ v) => ({ op: 'literal', value: v });
const eq = (/** @type {any} */ l, /** @type {any} */ r) => ({ op: 'equals', left: l, right: r });
const gt = (/** @type {any} */ l, /** @type {any} */ r) => ({ op: 'greater-than', left: l, right: r });
const iff = (/** @type {any} */ w, /** @type {any} */ t, /** @type {any} */ e) => ({ op: 'if', when: w, then: t, else: e });
/** A circuit of one step whose bound port answers what `answer` declares, the outcomes given, and its given. @param {Record<string, any>} answer @param {[string, any][]} outcomes */
const circuit = (answer, outcomes, given = /** @type {any[]} */ ([])) => ({
  id: 'probe', given, steps: [{ name: 'check', provider: 'checker', expression: { op: 'object', fields: {} } }],
  outcomes: outcomes.map(([id, when]) => ({ id, when })), providers: [{ id: 'checker', answer: { type: 'object', properties: answer } }],
});
const valuesOf = (/** @type {any} */ src, /** @type {string} */ p) => coverageOf(src).reads.find((r) => r.path === p)?.values;

test('cover-outcomes: only the last local result takes its bounds from the declared answer', () => {
  const answer = { type:'object', required:['status'], properties:{ status:{ enum:['HELD','REFUSED'] } } };
  const local = { name:'decision', expression:{ op:'object', fields:{ status:path('requested') } } };
  const src = { ...circuit({}, [['HELD',eq(path('decision.status'),lit('HELD'))]]), steps:[local], answer };
  const c = coverageOf(src);
  assert.deepEqual(c.reads, [{ path:'decision.status', values:['HELD','REFUSED'] }]);
  assert.equal(c.tried,2);
  assert.deepEqual(c.gaps.map(g => g.input), [{'decision.status':'REFUSED'}]);
  const complete = { ...src, outcomes:[...src.outcomes,{ id:'REFUSED', when:eq(path('decision.status'),lit('REFUSED')) }] };
  assert.deepEqual(coverageOf(complete), { ...c, gaps:[] });
  for (const change of [
    { answer:undefined }, { answer:{ ...answer, required:[] } },
    { steps:[local,{ name:'more', expression:lit(null) }] },
    { steps:[{ ...local, provider:'unbound' }] }, { steps:[{ ...local, runs:'nested' }] },
    { steps:[{ ...local, when:lit(false) }] }, { steps:[{ ...local, each:{} }] },
    { steps:[{ ...local, carrier:{} }] }, { steps:[{ name:'decision' }] }
  ]) assert.deepEqual(coverageOf({ ...complete, ...change }).unbounded, ['decision.status']);
});

test('each constant, each enumerated value and both values of a boolean are tried', () => {
  const src = circuit({ fixed: { const: 'x' }, kind: { enum: ['a', 'b', 'c'] }, ok: { type: 'boolean' } },
    [['DONE', iff(eq(path('check.fixed'), lit('x')), iff(path('check.ok'), eq(path('check.kind'), lit('a')), lit(false)), lit(false))], ['OTHER', iff(path('check.ok'), lit(false), lit(true))]]);
  const c = coverageOf(src);
  // Each value read in one order, whatever order the conditions are written in.
  assert.deepEqual(c.reads, [{ path: 'check.fixed', values: ['x'] }, { path: 'check.kind', values: ['a', 'b', 'c'] }, { path: 'check.ok', values: [false, true] }]);
  assert.equal(c.tried, 1 * 2 * 3, 'every combination is tried');
  assert.deepEqual(c.gaps.map((g) => g.input), [{ 'check.fixed': 'x', 'check.ok': true, 'check.kind': 'b' }, { 'check.fixed': 'x', 'check.ok': true, 'check.kind': 'c' }]);
  held(answerOf(src, project), 'the enumerated answer');
});

test('either side of each compared number is tried, within the bounds its contract gives', () => {
  // Bounded below: the least, and each compared number and its neighbours that the bound admits.
  assert.deepEqual(valuesOf(circuit({ open: { type: 'integer', minimum: 0 } }, [['DONE', gt(path('check.open'), lit(0))]]), 'check.open'), [0, 1]);
  // Bounded on both sides: the least, the greatest and either side of each compared number, in order.
  assert.deepEqual(valuesOf(circuit({ n: { type: 'integer', minimum: 0, maximum: 10 } }, [['DONE', gt(path('check.n'), lit(5))]]), 'check.n'), [0, 4, 5, 6, 10]);
  // Every number any condition compares it with, each once.
  assert.deepEqual(valuesOf(circuit({ n: { type: 'integer', minimum: 0, maximum: 10 } }, [['DONE', gt(path('check.n'), lit(5))], ['NONE', eq(path('check.n'), lit(0))], ['SAME', eq(lit(5), path('check.n'))]]), 'check.n'), [0, 1, 4, 5, 6, 10]);
  // Exclusive bounds: the first and last value inside them.
  assert.deepEqual(valuesOf(circuit({ n: { type: 'integer', exclusiveMinimum: 0, exclusiveMaximum: 10 } }, [['DONE', gt(lit(3), path('check.n'))]]), 'check.n'), [1, 2, 3, 4, 9]);
  // A number's neighbours are half a unit either side.
  assert.deepEqual(valuesOf(circuit({ r: { type: 'number', minimum: 0, maximum: 1 } }, [['DONE', gt(path('check.r'), lit(0.5))]]), 'check.r'), [0, 0.5, 1]);
  // Unbounded on both sides, a compared number still gives its sides: nothing beyond them is guessed.
  assert.deepEqual(valuesOf(circuit({ n: { type: 'integer' } }, [['DONE', eq(path('check.n'), lit(7))]]), 'check.n'), [6, 7, 8]);
});

test("an input of the circuit's given is tried at the boundaries of its own schema, a step's answer at its bound port's", () => {
  const src = circuit({ deep: { type: 'object', properties: { flag: { type: 'boolean' } } } }, [['DONE', iff(path('check.deep.flag'), eq(path('request.count'), lit(2)), lit(false))]],
    [{ name: 'request', schema: { type: 'object', properties: { count: { type: 'integer', minimum: 1, maximum: 3 } } } }]);
  assert.deepEqual(coverageOf(src).reads, [{ path: 'check.deep.flag', values: [false, true] }, { path: 'request.count', values: [1, 2, 3] }]);
});

test('each input no outcome reaches is named with what each condition answered there, in the outcomes\' order', () => {
  const src = circuit({ open: { type: 'integer', minimum: 0 } }, [['ZERO', eq(path('check.open'), lit(0))], ['LATER', lit(null)]]);
  const c = coverageOf(src);
  assert.deepEqual(c.gaps, [{ input: { 'check.open': 1 }, conditions: [{ outcome: 'ZERO', value: false }, { outcome: 'LATER', value: null }] }], 'an open condition answers null');
  assert.equal(inputWords(c.gaps[0]), 'check.open 1');
  const answer = answerOf(src, project);
  held(answer, 'the answer with a gap');
  assert.equal(answer.status, 'UNCOVERED');
  // Once a condition holds at that input, the input reaches an outcome and nothing is named.
  const closedNow = circuit({ open: { type: 'integer', minimum: 0 } }, [['ZERO', eq(path('check.open'), lit(0))], ['LATER', gt(path('check.open'), lit(0))]]);
  assert.deepEqual(coverageOf(closedNow).gaps, []);
  assert.equal(answerOf(closedNow, project).status, 'COVERED');
});

test('a value no contract bounds is named as unbounded, never guessed, and the circuit is never COVERED while one is', () => {
  const src = circuit({ name: { type: 'string' }, ok: { type: 'boolean' }, count: { type: 'integer' }, limit: { type: 'integer' } },
    [['YES', iff(path('check.ok'), eq(path('check.name'), lit('x')), lit(false))], ['NO', iff(path('check.ok'), lit(false), lit(true))], ['MORE', gt(path('check.count'), path('check.limit'))], ['ELSE', eq(path('elsewhere.value'), lit(1))]]);
  const c = coverageOf(src);
  // A string with no enum, two numbers compared only with each other, and a value neither a bound port nor the given declares: nothing to
  // try at any of them.
  assert.deepEqual(c.unbounded, ['check.count', 'check.limit', 'check.name', 'elsewhere.value']);
  assert.deepEqual(c.reads, [{ path: 'check.ok', values: [false, true] }], 'only bounded values are tried');
  assert.equal(c.tried, 2);
  for (const g of c.gaps) assert.deepEqual(Object.keys(g.input), ['check.ok'], 'no unbounded value is given a guessed one');
  const answer = answerOf(src, project);
  held(answer, 'the unbounded answer');
  assert.equal(answer.status, 'UNCOVERED');
  // Nothing bounded at all: nothing is tried, no gap is invented, and every value read is named.
  const none = coverageOf(circuit({ name: { type: 'string' } }, [['YES', eq(path('check.name'), lit('x'))]]));
  assert.deepEqual(none, { reads: [], tried: 0, gaps: [], unbounded: ['check.name'] });
});

test('the same circuit always gets the same answer, digest for digest, and is left as it was', () => {
  for (const src of [before, closed, built]) {
    const was = canonical(src), copy = JSON.parse(JSON.stringify(src));
    // The same circuit with every object's members written in another order, its conditions' included: the same SEJ by its digest.
    const reverse = (/** @type {any} */ v) => Array.isArray(v) ? v.map(reverse) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reverse(x)])) : v;
    const reordered = reverse(copy);
    assert.equal(sha256(canonical(reordered)), sha256(canonical(src)), 'the same SEJ by its digest');
    const first = answerOf(src, project), again = answerOf(src, project), other = answerOf(reordered, project);
    assert.equal(canonical(again), canonical(first));
    assert.equal(sha256(canonical(other)), sha256(canonical(first)));
    assert.equal(canonical(src), was, 'the verifier changes nothing of the circuit it tries');
  }
});
