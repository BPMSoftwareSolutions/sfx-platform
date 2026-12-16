// Test 12 of the frontend kernel plan: an accepted merge written at the module's boundary revision. The kept writings are test
// evidence only (`docs/frontend-kernel/design/scenes.json.gz`); each check reads them independently of the code that draws them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { problems } from '../../contract-check.js';
import { validateDecomposition } from '../js/decompose.js';
import { inspectionOf } from '../js/inspect.js';
import { beatsOf, seek, viewHtml } from '../js/frontend.js';
import { dataOfKept } from './replay.mjs';

const E = dataOfKept();
const id = 'run-analysis-app';
const B = E.inspections[id], X = E.decompositions[B.id];
const checked = inspectionOf(E, id), written = (/** @type {string} */ pair) => inspectionOf(E, id, { pair });
const boundaries = (B.pairs ?? []).filter((/** @type {any} */ p) => p.boundary);
const sej = JSON.parse(readFileSync(new URL('../../../../.sej.schema.json', import.meta.url), 'utf8'));
const source = { $defs: sej.$defs, $ref: '#/$defs/source' };
/** @param {any} I @param {string} c */
const circuitIn = (I, c) => I.circuits.find((/** @type {any} */ x) => x.id === `${id}-${c}`) ?? I.circuits.find((/** @type {any} */ x) => x.id === c);
/** @param {any} c */
const names = (c) => c.source.steps.map((/** @type {any} */ s) => s.name);
/** The steps from one name to another, in the circuit's order. @param {any} c @param {string} from @param {string} to */
const runOf = (c, from, to) => { const n = names(c), i = n.indexOf(from), j = n.indexOf(to); assert.ok(i >= 0 && j >= i, `${c.id}: ${from}..${to}`); return c.source.steps.slice(i, j + 1); };
/** Every path an expression reads, rewritten by `f`. @param {any} v @param {(p: string) => string} f @returns {any} */
const repath = (v, f) => Array.isArray(v) ? v.map((x) => repath(x, f))
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'path' && v.op === 'path' && typeof x === 'string' ? f(x) : repath(x, f)])) : v;
const head = (/** @type {string} */ p) => p.split('.')[0], rest = (/** @type {string} */ p) => p.slice(head(p).length);
/**
 * The guard a step is written under (decision 19): `when` on a step that calls or runs, and on a value an `if` whose `else` is null.
 * @param {any} st
 */
const guardOf = (st) => st.when ?? (st.expression?.op === 'if' && st.expression.else === null ? st.expression.when : null);
/** A run's one guard, or undefined when its steps aren't all written under the same one. @param {any[]} steps */
const runGuardOf = (steps) => { const g = [...new Set(steps.map((s) => JSON.stringify(guardOf(s))))]; return g.length === 1 ? JSON.parse(g[0]) : undefined; };
/** A step with its guard set aside. @param {any} st @param {any} g */
const unguarded = ({ when, ...st }, g) => (g && st.expression?.op === 'if' && JSON.stringify(st.expression.when) === JSON.stringify(g) ? { ...st, expression: st.expression.then } : st);
/**
 * A run as code: each step's form with its name and its run's guard set aside, a read inside the run by its place in it, and a read
 * from outside it by `outside` (the given it arrives as, where the call names it). @param {any[]} steps @param {(h: string) => string} outside
 */
const formOf = (steps, outside) => {
  const at = new Map(steps.map((s, i) => [s.name, i])), g = runGuardOf(steps);
  return steps.map((st) => { const { name, ...s } = unguarded(st, g); return repath(s, (p) => (at.has(head(p)) ? `#${at.get(head(p))}` : outside(head(p))) + rest(p)); });
};

test('every boundary pair writes an accepted merge, and only at its sites', () => {
  assert.ok(boundaries.length, 'the kept inspection has a boundary pair');
  for (const P of boundaries) {
    assert.ok(Number.isInteger(P.boundary.revision) && P.boundary.revision > 1, P.id);
    for (const e of P.boundary.extract) {
      const p = X.proposals.find((/** @type {any} */ y) => y.id === e.proposal);
      assert.equal(p?.kind, 'merge', `${P.id} writes ${e.proposal}`);
      assert.equal(p.verdict.proposed, 'accept', `${P.id} writes ${e.proposal}`);
      assert.equal(e.sites.length, p.sites.length, `${P.id}: one extracted run per site of ${p.id}`);
      for (const s of e.sites) {
        // The extracted run lies inside the merge's site in the same circuit of the checked writing.
        const site = p.sites.find((/** @type {any} */ y) => y.at.circuit === s.circuit);
        assert.ok(site, `${P.id}: ${s.circuit} is a site of ${p.id}`);
        const c = circuitIn(checked, s.circuit), within = runOf(c, site.at.from, site.at.to).map((/** @type {any} */ x) => x.name);
        for (const st of runOf(c, s.from, s.to)) assert.ok(within.includes(st.name), `${P.id}: ${st.name} is inside ${p.id}'s site in ${s.circuit}`);
      }
    }
  }
  validateDecomposition(checked, X);
  // A decision is what lets the writer move the boundary: a declined proposal, or a site the merge doesn't name, is refused.
  const split = X.proposals.find((/** @type {any} */ p) => p.kind !== 'merge');
  const at = (/** @type {(P: any) => void} */ f) => { const pairs = structuredClone(checked.pairs); f(pairs.find((/** @type {any} */ p) => p.boundary)); return { ...checked, pairs }; };
  assert.throws(() => validateDecomposition(at((P) => { P.boundary.extract[0].proposal = split.id; }), X), /no merge the evidence accepts/);
  const other = checked.circuits.find((/** @type {any} */ c) => c.id.startsWith(`${id}-`) && c.source.steps.length > 1 &&
    !X.proposals.some((/** @type {any} */ p) => p.sites.some((/** @type {any} */ s) => `${id}-${s.at.circuit}` === c.id)));
  const elsewhere = other.id.slice(id.length + 1), [first, second] = names(other);
  assert.throws(() => validateDecomposition(at((P) => { P.boundary.extract[0].sites[0] = { circuit: elsewhere, from: first, to: second }; }), X), /names no site in/);
});

test('the boundary writing runs the extracted code once, from a call under each site\'s guard, every other step keeping its name', () => {
  for (const P of boundaries) {
    const W = written(P.id), moved = new Set();
    assert.equal(W.pair, P.id);
    for (const e of P.boundary.extract) {
      const builder = circuitIn(W, e.as);
      assert.ok(builder && !circuitIn(checked, e.as), `${P.id} writes ${e.as} as a circuit of its own`);
      moved.add(builder.id);
      for (const s of e.sites) {
        const was = circuitIn(checked, s.circuit), now = circuitIn(W, s.circuit), run = runOf(was, s.from, s.to);
        const inRun = new Set(run.map((/** @type {any} */ x) => x.name)), last = run.at(-1).name;
        moved.add(now.id);
        // One `runs` step takes the run's place, under the guard the run's steps were written under.
        const calls = now.source.steps.filter((/** @type {any} */ x) => !names(was).includes(x.name));
        assert.equal(calls.length, 1, `${s.circuit}: one call in place of the run`);
        const call = calls[0];
        assert.equal(call.runs, builder.id, `${s.circuit}: ${call.name} runs ${builder.id}`);
        const guard = runGuardOf(run);
        assert.notEqual(guard, undefined, `${s.circuit}: the run is written under one guard`);
        assert.deepEqual(call.when ?? null, guard, `${s.circuit}: the call keeps the run's guard`);
        // Every step outside the run keeps its name and place; what read the run's answer reads the call's.
        const outside = names(was).filter((n) => !inRun.has(n));
        const i = names(was).indexOf(s.from);
        assert.deepEqual(names(now), [...outside.slice(0, i), call.name, ...outside.slice(i)], `${s.circuit}: every other step keeps its name`);
        for (const st of was.source.steps.filter((/** @type {any} */ x) => !inRun.has(x.name))) {
          const expected = repath(st, (p) => {
            if (!inRun.has(head(p))) return p;
            assert.equal(head(p), last, `${s.circuit}: ${st.name} reads only the run's answer`);
            return `${call.name}.value${rest(p)}`;
          });
          assert.deepEqual(now.source.steps.find((/** @type {any} */ x) => x.name === st.name), expected, `${s.circuit}: ${st.name}`);
        }
      }
    }
    // Nothing else moved.
    for (const c of W.circuits) if (!moved.has(c.id)) assert.deepEqual(c.source, circuitIn(checked, c.id)?.source, `${P.id}: ${c.id} is as checked`);
    assert.equal(W.circuits.length, checked.circuits.length + P.boundary.extract.length);
    // Every circuit of the writing holds the repository's SEJ contract, the guard of decision 19 included.
    for (const c of W.circuits) assert.deepEqual(problems(source, c.source), [], c.id);
  }
});

test('each extracted run is the same code at every site, and the circuit written once is that code', () => {
  for (const P of boundaries) {
    const W = written(P.id);
    for (const e of P.boundary.extract) {
      const builder = circuitIn(W, e.as), steps = builder.source.steps, answer = steps.at(-1), body = steps.slice(0, -1);
      // It answers what was read of the run afterwards: its last step's answer.
      assert.deepEqual(answer.expression, { op: 'object', fields: { failed: false, value: { op: 'path', path: body.at(-1).name } } });
      const given = new Set(builder.source.given.map((/** @type {any} */ g) => g.name));
      const code = formOf(body, (h) => { assert.ok(given.has(h), `${e.as} reads ${h}, which it isn't given`); return `given:${h}`; });
      for (const s of e.sites) {
        const run = runOf(circuitIn(checked, s.circuit), s.from, s.to);
        const call = circuitIn(W, s.circuit).source.steps.find((/** @type {any} */ x) => x.runs === builder.id);
        // The call gives the circuit exactly what the run read from outside it, by name.
        assert.deepEqual(Object.keys(call.expression.fields).sort(), [...given].sort(), s.circuit);
        const by = new Map(Object.entries(call.expression.fields).map(([g, x]) => [/** @type {any} */ (x).path, g]));
        const site = formOf(run, (h) => { assert.ok(by.has(h), `${s.circuit}: the call gives ${h}`); return `given:${by.get(h)}`; });
        assert.deepEqual(site, code, `${s.circuit}: the same forms over the same values, a guard aside`);
      }
    }
  }
});

test('the request builders are counted from both writings: two as written, one once written at the boundary', () => {
  for (const P of boundaries) for (const e of P.boundary.extract) {
    const W = written(P.id), body = circuitIn(W, e.as).source.steps.slice(0, -1);
    const code = JSON.stringify(formOf(body, () => 'outside'));
    // Every place a writing writes that code: a run of steps in any circuit that is the same forms over the same values.
    const places = (/** @type {any} */ I) => I.circuits.reduce((/** @type {number} */ n, /** @type {any} */ c) => {
      const st = c.source.steps;
      for (let i = 0; i + body.length <= st.length; i++) if (JSON.stringify(formOf(st.slice(i, i + body.length), () => 'outside')) === code) n++;
      return n;
    }, 0);
    assert.equal(places(checked), e.sites.length, 'as written');
    assert.equal(places(checked), 2);
    assert.equal(places(W), 1, 'written at the boundary');
  }
  // The structure board draws the same counts, and a decision alone writes nothing.
  const scene = 'inspect-structure', k = beatsOf(E.scenes[scene]).findIndex((/** @type {any} */ b) => b.id === 'builders') + 1;
  assert.ok(k > 0);
  const S = seek(E, scene, k);
  const counts = (/** @type {any} */ s) => [...viewHtml(E, s).matchAll(/<title>Request builders: (\d+)\./g)].map((m) => Number(m[1]));
  assert.deepEqual(counts(S), [2, 1]);
  const merge = X.proposals.find((/** @type {any} */ p) => p.kind === 'merge');
  const declined = { ...S, insp: { ...S.insp, decisions: { ...S.insp.decisions, [merge.id]: { ...S.insp.decisions?.[merge.id], decision: 'decline' } } } };
  assert.deepEqual(counts(declined), [2, 2]);
});
