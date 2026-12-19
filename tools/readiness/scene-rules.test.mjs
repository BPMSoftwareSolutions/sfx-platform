// run-objective-scenarios' rules, held to the page's own engine on the design's eleven scenes: the same outcome, the same stop and the same two
// ends of every tie. The kernel's provider answers its input when an expression refuses (semantic_execution_graph_mechanic_provider), so the
// fold here does too. tools/readiness/kernel-check.py runs the same rules on the SDA Python kernel's own code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { requestOf, engineOf, designOf, digestOf, compositionOf, ranOf, sceneFile } from './design-scenes.mjs';

const run = (/** @type {any} */ request) => ranOf(request).results;
const design = designOf();

/** A tie about which kernel answered a call is the activation's: the recorded answer stood in for it here. */
const hosts = (scene) => new Set(design.readiness.objectives.find((o) => o.scene === scene).ties.filter((t) => JSON.stringify(t).includes('"hosts.')).map((t) => t.id));
/** One scene held to the engine: where it stopped, where it ended and both ends of each tie. */
function held(r, e) {
  assert.deepEqual([r.outcome, r.caught && [r.caught.step, r.caught.side]], [e.run.outcome, e.run.caught && [e.run.caught.step, e.run.caught.side === 'scenario' ? 'declaration' : e.run.caught.side]], r.scene);
  const own = hosts(r.scene), ends = (ties) => ties.filter((t) => t.reached && !own.has(t.id)).map((t) => [t.id, t.expected, t.observed, t.same]);
  assert.deepEqual(ends(r.ties), ends(e.ties), r.scene);
  assert(r.ties.filter((t) => own.has(t.id)).every((t) => !t.reached));
}

test('every scene of the design comes out of the rules as the page’s engine has it, tie by tie', () => {
  const results = run(requestOf(design));
  assert.equal(results.length, 11);
  for (const r of results) held(r, engineOf(design, r.scene));
  assert.deepEqual(results.map((r) => r.state), Array(11).fill('passes'));
  assert.equal(results.flatMap((r) => r.ties).length, design.readiness.objectives.flatMap((o) => o.ties).length);
});

test('each scene file the rules read holds the contract the design keeps it to', () => {
  const contract = JSON.parse(readFileSync(new URL('../../live-circuit/circuit/api-catalogue/contracts/readiness-objective.schema.json', import.meta.url), 'utf8')), files = requestOf(design).files.filter((f) => f.path.startsWith(sceneFile('x').replace(/x\.json$/, '')));
  assert.equal(files.length, 11);
  for (const f of files) assert.deepEqual(problems(contract, JSON.parse(f.text)), [], f.path);
});

const broken = (id, change) => { const s = structuredClone(design.readySej[id]); change(s); return { [id]: s }; };
const stepOf = (s, name) => s.steps.find((x) => x.name === name);
const CASES = [
  ['a tie whose ends differ fails the scene', 'connect', () => broken('account-repository-files', (s) => { stepOf(s, 'accounting').expression = design.readiness.defects.find((d) => d.id === 'digest-order').drafted; })],
  ['a name nothing binds is caught at the call it was written for', 'open', () => broken('make-working-copy', (s) => { stepOf(s, 'clone').expression = design.readiness.defects.find((d) => d.id === 'unbound-entry').drafted; })],
  ['an expression that gives no value is caught by its step', 'open', () => broken('make-working-copy', (s) => { stepOf(s, 'copy').expression = { op: 'map', from: { op: 'path', path: 'commit' }, as: 'x', value: { op: 'path', path: '' } }; })],
  ['a declaration that ends at no outcome stops its caller', 'open', () => broken('make-working-copy', (s) => { s.outcomes = s.outcomes.map((o) => ({ ...o, when: { op: 'literal', value: false } })); })],
];
for (const [name, scene, change] of CASES) test(`${name}, as the engine has it`, () => {
  const sources = change(), [r] = run(requestOf(design, { scenes: [scene], sources })), e = engineOf(design, scene, sources);
  assert.equal(r.state, 'fails');
  if (e.run.caught?.side !== 'refused') held(r, e); else assert.deepEqual([r.caught.step, r.caught.side], [e.run.caught.step, e.run.caught.side]);
});

test('a call with no recorded answer, a declaration not sent and a scene with nothing to run on never pass', () => {
  const asked = requestOf(design, { scenes: ['open'] });
  /** The request changed, every digest made again unless the change is to one. */
  const one = (change, sealed = true) => {
    const q = structuredClone(asked), files = Object.fromEntries(q.files.map((f) => [f.path, JSON.parse(f.text)]));
    change(q, files[sceneFile('open')], files);
    q.files = Object.entries(files).map(([path, v]) => ({ path, text: JSON.stringify(v) }));
    if (sealed) { for (const d of q.declarations) d.digest = digestOf(d.source); q.changes = q.changes.filter(([id]) => q.declarations.some((d) => d.id === id)).map(([id]) => [id, q.declarations.find((d) => d.id === id).digest]); q.composition = compositionOf(q); }
    return run(q)[0];
  };
  const without = (id) => (q) => { q.declarations = q.declarations.filter((d) => d.id !== id); };
  const of = (r) => [r.state, r.caught?.step ?? null, r.caught?.side ?? null];
  assert.equal(one(() => {}).state, 'passes');
  assert.deepEqual(of(one((q, o) => { delete o.fixture.answers.read; })), ['fails', 'read', 'unmocked']);
  assert.deepEqual(of(one(without('make-working-copy'))), ['fails', 'copy', 'undeclared']);
  assert.deepEqual(of(one((q) => { q.served = q.served.filter((s) => s !== 'read-source-repository'); })), ['fails', 'read', 'undeclared']);
  assert.equal(one((q, o) => { o.ties = []; }).state, 'fails');
  assert.equal(one((q, o) => { o.records.pinnedCommit.pointer = '/repository/commits'; }).state, 'fails');
  assert.equal(one((q, o) => { o.fixture.given.credentialRef = 'the token itself'; }).state, 'fails');
  const deep = one((q) => { q.declarations.find((d) => d.id === 'make-working-copy').source.providers[0].request.oneOf = []; });
  assert.deepEqual([...of(deep), deep.caught.errors[0].step, deep.caught.errors[0].side, deep.caught.errors[0].errors], ['fails', 'copy', 'declaration', 'clone', 'request', [{ message: 'holds the rule oneOf, which is not checked' }]]);
  for (const [change, why, sealed] of [
    [(q, o) => { delete o.fixture; }, 'It has no recorded answers to run on.'],
    [without('accept-foundry-open'), 'Its acceptance is not among the declarations sent.'],
    [(q, o, files) => { delete files[sceneFile('open')]; }, 'Its scene was not among the design’s files read.'],
    [(q) => { q.declarations.find((d) => d.id === 'make-working-copy').source.intent = 'Another'; }, 'make-working-copy is not the declaration its digest names.', false],
    [(q) => { q.changes = q.changes.slice(1); }, 'The composition is not the one its digest names.', false],
  ]) assert.deepEqual(((r) => [r.state, r.why, r.ties])(one(change, sealed)), ['unverified', why, []]);
});
