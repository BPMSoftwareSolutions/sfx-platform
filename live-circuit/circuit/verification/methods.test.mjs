// Formal verification's Test 3, over the subject and the data: every obligation of every capability at every state has a disposition,
// each from a method's run through the claim rules (data/dispositions.json claims) and never more than that method may claim; every
// example reaches the outcome it declares with no run caught; each state's SEJ edits apply to the source they name, and each act that
// repairs leaves what it repairs holding; a result whose covered digest moves is STALE; and the declaration read by rule leaves no hole.
// Nothing here is typed: every expectation is read from the data and the claim rules.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fixtureRunOf } from '../sej/js/from-sej.js';
import { canonical, sha256 } from '../sej/js/declaration.js';
import { contextOf, stateOfCapability as stateOf, capabilityWorldOf as worldOf, obligationsOf, resultOf, keptRunOf as ranOf, dispositionOf, coveredDigestOf as digestOf } from '../sej/js/verify.js';
import { bundle } from './design.mjs';

const D = bundle(), V = contextOf(D), Dp = D.dispositions, C = Dp.claims;
const known = new Set(Dp.dispositions.map((/** @type {any} */ x) => x.id));
test('An empty declared domain cannot establish a bounded or exhaustive result', () => {
  const { cap, s, obs } = every.find(x => x.obs.some(o => o.methods.includes('bounded')));
  const ob = obs.find(o => o.methods.includes('bounded'));
  const domain = { fields: { empty: { values: [] } }, complete: true };
  const result = resultOf(contextOf(D), cap, { ...ob, domain }, 'bounded', s);
  assert.equal(result.of, 0);
  assert.equal(result.disposition, null);
  assert.equal(result.reason, 'EMPTY_DOMAIN');
});
/** Every obligation an act could declare for a capability, declared. @param {any} cap */
const declaredAll = (cap) => D.obligations.declared.filter((/** @type {any} */ o) => o.capability === cap.id && o.declare).map((/** @type {any} */ o) => `${cap.id}|${o.id}`);
/** A scene's state with only this capability at a state, every obligation declared, and no evidence beyond the revision. @param {any} cap @param {string} st */
const at = (cap, st) => ({ st: { [cap.id]: st }, declared: declaredAll(cap), ran: /** @type {any[]} */ ([]) });
/** Each capability at each of its states, with every obligation it carries there and every method run on each. */
const every = D.capabilities.flatMap((/** @type {any} */ cap) => cap.states.map((/** @type {any} */ st) => {
  const s = at(cap, st.id), obs = obligationsOf(V, cap, s);
  for (const ob of obs) for (const m of ob.methods) s.ran.push(ranOf(V, cap, ob, m, s));
  return { cap, st, s, obs };
}));

/**
 * What a method may claim of a result, by the claim rules: its own holds and fails; a bounded check PROVED only over a complete domain, an
 * assumption named only where a provider's contract is what admits the counterexample, a proof's claim only with a receipt for what it
 * covers, and unobserved only where a reading or a record has not been seen.
 * @param {string} method @param {any} r
 */
function mayClaim(method, r) {
  const own = C[method.split(':')[0]], may = new Set([own.holds, own.fails].filter((x) => x !== undefined));
  if (r.complete) may.add(C.exhaustive.holds);
  if (r.assumption) may.add(C.assumption.fails);
  if ('receipt' in r && !r.receipt) { may.clear(); may.add(C.unproved.fails); }
  // A decision over a contract never read, or a value it can't follow, claims nothing, unless a witness it found replays.
  if (r.unknown) { may.clear(); if (r.witness) may.add(own.fails); }
  if ((r.rows ?? r.ties ?? []).some((/** @type {any} */ x) => x.observed === false || x.kept === false)) may.add(C.unobserved.fails);
  // Nothing claimed is always allowed, and only with its reason.
  if (r.reason) may.add(null);
  return may;
}
const reasons = new Set(Dp.reasons.map((/** @type {any} */ x) => x.id));

test('Every obligation of every capability at every state stands at a disposition its methods may claim', () => {
  let n = 0;
  for (const { cap, st, s, obs } of every) {
    assert.ok(obs.length > 0, `${cap.id} at ${st.id} carries no obligation`);
    for (const ob of obs) {
      assert.ok(ob.methods?.length, `${cap.id}/${ob.id}: no method discharges it`);
      for (const m of ob.methods) {
        const r = resultOf(V, cap, ob, m, s);
        assert.ok(r.disposition === null || known.has(r.disposition), `${cap.id}/${ob.id} by ${m} at ${st.id}: ${r.disposition} is no disposition`);
        assert.ok(mayClaim(m, r).has(r.disposition), `${cap.id}/${ob.id} by ${m} at ${st.id} claims ${r.disposition}, more than ${m} may claim (${[...mayClaim(m, r)].join(', ')})`);
        if (r.disposition === null) assert.ok(reasons.has(r.reason), `${cap.id}/${ob.id} by ${m} at ${st.id} claims nothing, and must say why (${r.reason})`);
        // A decision's or an example's counterexample carries the witness that replays it.
        if (r.disposition === C.decision.fails && ['decision', 'fixtures'].includes(m.split(':')[0])) assert.ok(r.witness, `${cap.id}/${ob.id} by ${m} at ${st.id}: a counterexample with no witness`);
        n++;
      }
      const d = dispositionOf(V, cap, ob, s);
      assert.ok(d.id !== null && d.id !== Dp.stale, `${cap.id}/${ob.id} at ${st.id}: every method run, it stands at ${d.id}`);
      // A failing result any current method found stands; otherwise the strongest claim held, never collapsed past what a method gave.
      const given = d.results.map((/** @type {any} */ x) => x.result.disposition);
      assert.ok(given.includes(d.id), `${cap.id}/${ob.id} at ${st.id} stands at ${d.id}, which no method gave (${given.join(', ')})`);
      if (given.some((/** @type {string} */ g) => Dp.failing.includes(g))) assert.ok(Dp.failing.includes(d.id), `${cap.id}/${ob.id} at ${st.id}: a failure is collapsed into ${d.id}`);
    }
  }
  assert.ok(n > 0);
});

test('Every example runs through its kernel uncaught, one that misses is never passed, and each reaches its outcome once repaired', () => {
  let ran = 0;
  for (const { cap, st, s, obs } of every) {
    const w = worldOf(V, cap, st), last = cap.states.at(-1) === st;
    const missed = [];
    for (const e of w.examples) {
      const r = fixtureRunOf(w.sources[w.root], e, { world: w.sources, kernels: D.cm.kernels, kernel: w.kernel });
      assert.equal(r.caught ?? null, null, `${cap.id} at ${st.id}: ${e.label ?? e.id} is caught at ${r.caught?.step} (${r.caught?.side})`);
      if (!r.holds) missed.push(`${e.label ?? e.id} ends at ${r.outcome}`);
      ran++;
    }
    // A revision its own examples break stands at a failure by the method that runs them; the capability's last state breaks none.
    if (missed.length) {
      // The method that runs a capability's examples is the verifier's own vocabulary (data/dispositions.json claims), as each engine is.
      const ob = obs.find((/** @type {any} */ o) => o.methods.some((/** @type {string} */ m) => m.split(':')[0] === 'fixtures'));
      assert.ok(ob && Dp.failing.includes(dispositionOf(V, cap, ob, s).id), `${cap.id} at ${st.id}: ${missed.join('; ')}, and no obligation fails for it`);
    }
    assert.ok(!last || !missed.length, `${cap.id} ends at ${st.id} with ${missed.join('; ')}`);
  }
  assert.ok(ran > 0);
});

test('Each state\'s SEJ edits apply to the sources they name, and each act that repairs leaves what it repairs holding', () => {
  for (const cap of D.capabilities) for (const st of cap.states) {
    if (!st.edits?.length) continue;
    const before = worldOf(V, cap, cap.states[0]), after = worldOf(V, cap, st);
    for (const e of st.edits) for (const x of D.docs[e].edits) {
      assert.ok(after.sources[x.source], `${e}: no source ${x.source}`);
      assert.notEqual(sha256(canonical(after.sources[x.source])), sha256(canonical(before.sources[x.source])), `${e} changes nothing in ${x.source}`);
    }
  }
  let repairs = 0;
  for (const a of D.acts) {
    const cap = V.cap(a.cap), found = a.when.found ?? [];
    // A repair moves the capability to a state because of a failure it found; an act that moves it to a copy to show a failure is no repair.
    if (!a.does.st || !found.length || !found.every((/** @type {string} */ f) => Dp.failing.includes(f))) continue;
    for (const from of a.when.st ?? []) {
      const was = every.find((x) => x.cap === cap && x.st.id === from), now = every.find((x) => x.cap === cap && x.st.id === a.does.st);
      const broke = was.obs.filter((/** @type {any} */ ob) => (!a.when.ob || a.when.ob.includes(ob.id)) && found.includes(dispositionOf(V, cap, ob, was.s).id));
      assert.ok(broke.length > 0, `${a.id}: nothing at ${from} stands at ${found.join(' or ')}`);
      for (const ob of broke) {
        const o = now.obs.find((/** @type {any} */ x) => x.id === ob.id);
        assert.ok(o, `${a.id}: ${ob.id} is gone at ${a.does.st}`);
        const d = dispositionOf(V, cap, o, now.s).id;
        assert.ok(!Dp.failing.includes(d) && d !== Dp.stale, `${a.id}: ${ob.id} stands at ${d} after the repair`);
        repairs++;
      }
    }
  }
  assert.ok(repairs > 0, 'no act repairs anything');
});

test('A result whose covered digest moves is STALE, and one whose digest holds is not', () => {
  let stale = 0, held = 0;
  for (const cap of D.capabilities) for (const [i, st] of cap.states.entries()) {
    const next = cap.states[i + 1];
    if (!next) continue;
    const was = every.find((x) => x.cap === cap && x.st === st), s = { ...at(cap, next.id), ran: was.s.ran };
    for (const ob of was.obs) {
      const o = obligationsOf(V, cap, s).find((/** @type {any} */ x) => x.id === ob.id);
      if (!o) continue;
      const moved = digestOf(V, cap, o, s) !== digestOf(V, cap, ob, was.s), d = dispositionOf(V, cap, o, s).id;
      if (moved) { assert.equal(d, Dp.stale, `${cap.id}/${ob.id} from ${st.id} to ${next.id}: its digest moved, and it stands at ${d}`); stale++; }
      else { assert.notEqual(d, Dp.stale, `${cap.id}/${ob.id} from ${st.id} to ${next.id}: nothing it covers moved, and it is STALE`); held++; }
    }
  }
  assert.ok(stale > 0 && held > 0, `${stale} went stale, ${held} held`);
});

test('The declaration read by rule leaves no hole: every step and outcome credited to the rule that wrote it', () => {
  const caps = D.capabilities.filter((/** @type {any} */ c) => c.reads.kind === 'declaration');
  assert.ok(caps.length > 0);
  for (const cap of caps) {
    const d = D.declarations[cap.id];
    assert.ok(d.sources[d.root], `${cap.id}: no root ${d.root}`);
    for (const [id, src] of Object.entries(d.sources)) {
      const cr = d.credits[id] ?? {};
      for (const y of /** @type {any} */ (src).steps) assert.ok(cr[`operation:${y.name}`], `${cap.id}/${id}: no rule wrote ${y.name}`);
      for (const o of /** @type {any} */ (src).outcomes) assert.ok(cr[`outcome:${o.id}`], `${cap.id}/${id}: no rule wrote outcome ${o.id}`);
      for (const y of /** @type {any} */ (src).steps.filter((/** @type {any} */ z) => z.runs)) assert.ok(d.sources[y.runs], `${cap.id}/${id}: ${y.name} runs ${y.runs}, which the declaration lacks`);
    }
    for (const r of d.delivery.rows) assert.ok(r.declared.digest, `${cap.id}/${r.scenario}: no statement digest`);
  }
});
