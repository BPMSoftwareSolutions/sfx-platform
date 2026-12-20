// @ts-check
/**
 * Formal verification, as the design runs it: every obligation a capability's circuit carries, derived by rule or declared as data, and
 * each method that discharges one, run by the shared engine (circuit maintenance's fixtureRunOf and evaluate) over the capability's own
 * SEJ. No verdict is typed: a disposition is what a method's run gives under the claim rules (data/dispositions.json claims), so a check
 * never says more than it did, and a result whose digest has moved is STALE. The page and the check run the same functions on the
 * bundle; each result is worked out once and kept.
 *
 *   const V = contextOf(D)
 *   capabilityWorldOf(V, cap, state)             the capability at one of its states, as SEJ
 *   obligationsOf(V, cap, s)           the obligations it carries there: derived by rule, then declared (those an act declares, once declared)
 *   resultOf(V, cap, ob, method, s)    a method's run on an obligation, at the scene's state (pins, records, invocations)
 *   dispositionOf(V, cap, ob, s)       what the obligation stands at: its methods' current results, never collapsed into a score
 */
import { fixtureRunOf, applySejEdits, circuitDocOfSej } from './from-sej.js';
import { evaluate } from './sej.js';
import { canonical, sha256 } from './declaration.js';
import { verifyFixture } from './inspection.js';

const lit = (/** @type {any} */ value) => ({ op: 'literal', value });
const at = (/** @type {string} */ path) => ({ op: 'path', path });
/** @param {any} v */
const digest = (v) => sha256(canonical(v));

/** Inputs outside the SEJ that can change how verifyFixture classifies an outcome. @param {any} view */
export function inspectionInputs(view) {
  const kernel = view.kernel ?? view.kernels?.kernels?.[0]?.id;
  return [view.continues ?? false, view.doc?.then?.variants ?? null,
    view.kernels?.kernels?.find((/** @type {any} */ k) => k.id === kernel) ?? kernel ?? null];
}

/** @param {any} D the bundle */
export function contextOf(D) {
  /** @type {Map<string, any>} */ const memo = new Map();
  const once = (/** @type {string} */ k, /** @type {() => any} */ f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
  return { D, once, cap: (/** @type {string} */ id) => D.capabilities.find((/** @type {any} */ c) => c.id === id) };
}

// ------------------------------------------------------------------ worlds: a capability at one of its states, as SEJ

/** The state a capability stands at, by id. @param {any} cap @param {string} id */
export const stateOfCapability = (cap, id) => cap.states.find((/** @type {any} */ x) => x.id === id) ?? cap.states[0];
/** The state of a capability that holds a revision: the last that does. @param {any} cap @param {number} n */
const stateAtRevision = (cap, n) => [...cap.states].reverse().find((/** @type {any} */ x) => x.revision === n) ?? cap.states[0];

/**
 * The capability at a state. A subject (a design's simulated declaration, as the coding agent keeps one) is read into one source: its
 * input, its event (the provider it reuses), its selection at the revision as a value step binding the event's answer by the name the
 * selection reads it under, and an outcome for each it declares, selected by that value. A design's own SEJ has the state's edits applied.
 * A declaration is the one the bundle read by rule (verify-reader.js), with a copy's exchange applied. A writing is the foundry's. A circuit
 * is one any page draws (verify-circuit.js): its SEJ as the page read it, the scenarios on the screen beside it, and the examples it carries.
 * @param {any} V @param {any} cap @param {any} state
 */
export function capabilityWorldOf(V, cap, state) {
  return V.once(`world|${cap.id}|${state.id}`, () => {
    const R = cap.reads, D = V.D;
    if (R.kind === 'subject') {
      const S = D.docs[R.from], rev = S.revisions.find((/** @type {any} */ r) => r.n === state.revision);
      const ev = S.event, bind = String(ev.binding).split('.')[0];
      const source = {
        id: S.id, revision: state.revision, intent: S.obligation,
        given: S.given.map((/** @type {any} */ g) => ({ name: g.name, type: g.type, ...(cap.least?.[g.name] !== undefined ? { schema: { type: g.type, minimum: cap.least[g.name] } } : {}) })),
        steps: [
          { name: ev.step, provider: ev.reuse, expression: { op: 'object', fields: Object.fromEntries(Object.entries(ev.passes).map(([k, v]) => [k, at(String(v))])) } },
          { name: cap.decide, expression: { op: 'let', bindings: { [bind]: at(ev.step) }, value: rev.selection } },
        ],
        outcomes: S.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.tone === cap.success ? 'success' : 'failure', when: { op: 'equals', left: at(cap.decide), right: lit(o.id) } })),
        providers: [providerAt(D, ev.reuse, state.contracts?.[ev.reuse] ?? 1, ev.returns)],
      };
      const examples = S.examples.map((/** @type {any} */ x) => ({ id: x.id, label: x.label, given: x.given, answers: { [ev.step]: x.inventory }, expect: { outcome: x.expect[rev.requirement] } }));
      return { sources: { [S.id]: source }, root: S.id, kernel: cap.kernel, examples, requirement: rev.requirement, revision: state.revision, note: rev.note };
    }
    if (R.kind === 'sej') {
      const base = D.docs[R.from];
      let sources = { [base.id]: structuredClone(base) };
      for (const e of state.edits ?? []) sources = applySejEdits(sources, D.docs[e].edits);
      const src = sources[base.id];
      // Each provider: a capability under verification answers what its own world answers, at the state this one binds it at; any
      // other is the catalogue's, at its revision.
      src.providers = [...new Set(src.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.provider))].map((p) => {
        const other = V.cap(p);
        if (!other) return providerAt(D, p, state.contracts?.[p] ?? 1, null);
        const w = capabilityWorldOf(V, other, stateOfCapability(other, cap.binds[p])), o = w.sources[w.root];
        return { id: p, request: takes(o), answer: { enum: o.outcomes.map((/** @type {any} */ x) => x.id) } };
      });
      const examples = (src.examples ?? []).map((/** @type {any} */ x, /** @type {number} */ i) => ({ id: `${cap.example}-${i + 1}`, ...x }));
      return { sources, root: base.id, kernel: cap.kernel, examples, edits: state.edits ?? [] };
    }
    if (R.kind === 'declaration') {
      const d = D.declarations[cap.id], sources = structuredClone(d.sources);
      // A copy that exchanges two destinations of a route: each arm that selected one selects the other.
      if (state.exchange) {
        const [a, b] = state.exchange;
        for (const s of Object.values(sources)) for (const st of /** @type {any} */ (s).steps) {
          const t = st.expression?.op === 'lookup' ? st.expression.value.value : null;
          if (t) for (const k of Object.keys(t)) t[k] = t[k] === a ? b : t[k] === b ? a : t[k];
        }
      }
      return { sources, root: d.root, kernel: cap.kernel, examples: [], transitions: d.transitions, declaration: d, copy: !!state.exchange };
    }
    if (R.kind === 'circuit') {
      const c = D.docs[R.from], src = c.source;
      return { sources: { ...c.world, [src.id]: src }, root: src.id, kernel: cap.kernel, examples: c.examples, edits: [] };
    }
    if (R.kind === 'writing') {
      const F = D.foundry, wid = F.roles[state.writing], w = F.writings[wid];
      return { sources: w.sources, root: w.root, kernel: cap.kernel, examples: [], writing: wid };
    }
    throw new Error(`${cap.id}: no reader for ${R.kind}`);
  });
}

/** What a source takes, as a contract. @param {any} src */
const takes = (src) => ({ type: 'object', required: src.given.map((/** @type {any} */ g) => g.name), properties: Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.schema ?? { type: g.type }])) });

/** A provider's contracts at a revision (data/providers.json); a revision with no answer keeps the one its subject declares. @param {any} D @param {string} id @param {number} n @param {any} declared */
function providerAt(D, id, n, declared) {
  const P = D.providers.providers.find((/** @type {any} */ p) => p.id === id);
  const revs = (P?.revisions ?? []).filter((/** @type {any} */ r) => r.n <= n).reverse();
  const request = revs.find((/** @type {any} */ r) => r.request)?.request, answer = revs.find((/** @type {any} */ r) => r.answer)?.answer ?? declared;
  return { id, ...(request ? { request } : {}), ...(answer ? { answer } : {}) };
}

// ------------------------------------------------------------------ obligations

/**
 * Every obligation the capability carries at the scene's state: those its circuit implies, derived by the rules (data/obligations.json
 * derive: each call a face, each value step that reads an answer total, the outcomes exclusive and exhaustive, its examples), then those
 * declared for it while the requirement they state is the revision's. One an act declares (`declare`) is carried once it is declared.
 * @param {any} V @param {any} cap @param {any} s the scene's state
 */
export function obligationsOf(V, cap, s) {
  const st = stateOfCapability(cap, s.st[cap.id]), world = capabilityWorldOf(V, cap, st), O = V.D.obligations, src = world.sources[world.root];
  return V.once(`obs|${cap.id}|${st.id}|${(s.declared ?? []).filter((/** @type {string} */ x) => x.startsWith(`${cap.id}|`)).join(',')}`, () => {
    const out = [];
    for (const r of O.derive.filter((/** @type {any} */ x) => x.for.includes(cap.reads.kind))) {
      // A provider that is a scenario on the screen runs through the same kernel: it has no face of its own to decide.
      if (r.kind === 'face') for (const x of src.steps.filter((/** @type {any} */ y) => y.provider && !V.cap(y.provider) && !(y.provider !== world.root && world.sources[y.provider])))
        out.push({ ...r, id: `${r.id}-${x.name}`, step: x.name, provider: x.provider, ends: [`field:${firstPassed(x)}`, `operation:${x.name}`], covers: ['given', `operation:${x.name}`, `request:${x.provider}`] });
      if (r.kind === 'total') for (const x of src.steps.filter((/** @type {any} */ y) => !y.provider && !y.runs && !y.statement)) {
        for (const p of src.steps.filter((/** @type {any} */ y) => y.provider && JSON.stringify(x.expression).includes(`"path":"${y.name}"`)))
          out.push({ ...r, id: `${r.id}-${x.name}`, step: x.name, reads: p.name, provider: p.provider, ends: [`operation:${p.name}`, `operation:${x.name}`], covers: [`operation:${x.name}`, `answer:${p.provider}`] });
      }
      if (r.kind === 'exclusive' && selectedBy(src)) out.push({ ...r, ends: [`operation:${selectedBy(src)}`, 'then'], covers: [`operation:${selectedBy(src)}`, 'outcomes'] });
      if (r.kind === 'examples' && world.examples.length) out.push({ ...r, ends: ['given', 'then'],
        covers: cap.reads.kind === 'circuit' ? ['source', 'examples', 'inspection'] : ['source', 'examples'] });
    }
    for (const d of O.declared.filter((/** @type {any} */ x) => x.capability === cap.id)) {
      if (d.requirement && d.requirement !== world.requirement) continue;
      if (d.declare && !(s.declared ?? []).includes(`${cap.id}|${d.id}`)) continue;
      out.push(d);
    }
    return out;
  });
}
/** The input field a step passes first, where its tie starts. @param {any} st */
const firstPassed = (st) => Object.values(st.expression?.fields ?? {}).map((/** @type {any} */ x) => x.path).find(Boolean) ?? '';
/** The value step the outcomes select on, when every outcome is that value equal to a literal. @param {any} src */
export function selectedBy(src) {
  const on = src.outcomes.map((/** @type {any} */ o) => (o.when?.op === 'equals' && o.when.left?.op === 'path' && o.when.right?.op === 'literal' ? o.when.left.path : null));
  return on.length && on.every((/** @type {any} */ x) => x && x === on[0]) ? on[0] : null;
}

/** What a state carries for a capability beyond its revision: the kernels' pins, the records kept, the readings invoked, the fixtures retained. @param {any} s @param {string} id */
export const extrasOf = (s, id) => ({ pins: s.pins?.[id] ?? null, records: s.records?.[id] ?? null, invoked: s.invoked?.[id] ?? null, retained: s.retained?.[id] ?? null });

/**
 * The digest of what an obligation covers at the scene's state: each part it names, as SEJ (a step, the input, the outcomes, a provider's
 * request or answer, the whole world, the examples, the declaration) and the evidence it rests on (pins, records, invocations).
 * @param {any} V @param {any} cap @param {any} ob @param {any} s
 */
export function coveredDigestOf(V, cap, ob, s) {
  const world = capabilityWorldOf(V, cap, stateOfCapability(cap, s.st[cap.id])), src = world.sources[world.root], x = extrasOf(s, cap.id);
  /** @type {Record<string, (id: string) => any>} */
  const part = {
    given: () => src.given, operation: (id) => src.steps.find((/** @type {any} */ y) => y.name === id) ?? null, outcomes: () => src.outcomes,
    request: (id) => src.providers?.find((/** @type {any} */ p) => p.id === id)?.request ?? null, answer: (id) => src.providers?.find((/** @type {any} */ p) => p.id === id)?.answer ?? null,
    source: () => world.sources, examples: () => [...world.examples, ...(x.retained ?? [])], writing: () => world.writing, declaration: () => world.declaration?.digest ?? world.sources,
    pins: () => x.pins, records: () => x.records, invoked: () => x.invoked,
    inspection: () => inspectionInputs(V.D.docs[cap.reads.from].view),
  };
  return digest((ob.covers ?? ['source']).map((/** @type {string} */ c) => [c, part[c.split(':')[0]](c.split(':').slice(1).join(':'))]));
}

// ------------------------------------------------------------------ results and dispositions

/**
 * A method's run on an obligation at the scene's state: worked out once by the shared engine, and kept.
 * @param {any} V @param {any} cap @param {any} ob @param {string} method @param {any} s
 */
export function resultOf(V, cap, ob, method, s) {
  const st = stateOfCapability(cap, s.st[cap.id]), x = extrasOf(s, cap.id);
  return V.once(`result|${cap.id}|${st.id}|${ob.id}|${method}|${canonical(x)}`, () => ({ ...runMethod(V, cap, ob, method, capabilityWorldOf(V, cap, st), x), method, digest: coveredDigestOf(V, cap, ob, s) }));
}

/**
 * What an obligation stands at: each method run on it, the result it gave where what it covers is unchanged, else STALE. A counterexample
 * any current method found stands; otherwise the strongest claim a current method holds. A method that could claim nothing (a proof with
 * no receipt) adds nothing. Nothing run: none. The scene keeps each run light (what ran, at which state, over which digest); its result is
 * worked out again from that, once, and kept.
 * @param {any} V @param {any} cap @param {any} ob @param {any} s
 */
export function dispositionOf(V, cap, ob, s) {
  const Dp = V.D.dispositions, now = coveredDigestOf(V, cap, ob, s);
  const ran = (s.ran ?? []).filter((/** @type {any} */ r) => r.cap === cap.id && r.ob === ob.id);
  if (!ran.length) return { id: null, results: [] };
  const results = ran.map((/** @type {any} */ r) => ({ ...r, current: r.digest === now, result: resultAt(V, cap, ob, r) }));
  const current = results.filter((r) => r.current).map((r) => r.result).filter((r) => r.disposition);
  if (!results.some((r) => r.current)) return { id: Dp.stale, results };
  if (!current.length) return { id: null, results };
  const fail = current.find((/** @type {any} */ r) => Dp.failing.includes(r.disposition));
  if (fail) return { id: fail.disposition, results };
  const best = [...current].sort((a, b) => Dp.rank.indexOf(a.disposition) - Dp.rank.indexOf(b.disposition))[0];
  return { id: best.disposition, results };
}

/** A run as the scene keeps it: the method, the state and evidence it ran at, and the digest it covered. @param {any} V @param {any} cap @param {any} ob @param {string} method @param {any} s */
export const keptRunOf = (V, cap, ob, method, s) => ({ cap: cap.id, ob: ob.id, method, st: stateOfCapability(cap, s.st[cap.id]).id, x: extrasOf(s, cap.id), digest: resultOf(V, cap, ob, method, s).digest });
/** The result a kept run gave, worked out again at the state it ran at. @param {any} V @param {any} cap @param {any} ob @param {any} r a kept run */
export const resultAt = (V, cap, ob, r) => resultOf(V, cap, ob, r.method, { st: { [cap.id]: r.st }, pins: { [cap.id]: r.x.pins }, records: { [cap.id]: r.x.records }, invoked: { [cap.id]: r.x.invoked }, retained: { [cap.id]: r.x.retained } });

// ------------------------------------------------------------------ lights: a run on its circuit

/** A source's circuit, as circuit maintenance's engine reads an SEJ source into one. @param {any} V @param {any} world @param {string} id */
export const circuitOfWorld = (V, world, id) => { const src = world.sources[id]; if (!docs.has(src)) docs.set(src, circuitDocOfSej(src)); return docs.get(src); };
/** @type {WeakMap<any, any>} */
const docs = new WeakMap();
/**
 * A run of the shared engine (fixtureRunOf) as the lights read one (circuit maintenance's lights.js): each step passed, skipped, or failed
 * where the run was caught (at its port, where a request broke its provider's contract), and the outcome it reached with its classification.
 * @param {any} r a fixtureRunOf result @param {any} src the source it ran @param {string} kernel
 */
export function lightsOfRun(r, src, kernel) {
  const o = src.outcomes.find((/** @type {any} */ x) => x.id === r.outcome);
  return {
    kernel, given: r.given,
    steps: r.steps.map((/** @type {any} */ y) => ({ op: y.name, result: y.skipped ? 'skip' : r.caught?.step === y.name ? 'fail' : 'ok', ...(r.caught?.step === y.name && r.caught.side === 'request' ? { at: 'port' } : {}), answer: y.calls?.[0]?.answer, value: y.value })),
    outcome: o ? { id: o.id, classification: o.classification } : { id: null, classification: 'unmatched' },
  };
}

/**
 * A point a bounded check failed on, kept as a fixture: its input, the answers it was given, and the outcome the obligation expects there
 * (its `expects`, over the point's scope). @param {any} ob @param {any} p a point of a bounded result @param {string} id
 */
export function fixtureOfPoint(ob, p, id) {
  const expect = ob.expects ? evaluate(ob.expects, { input: p.given, outcome: p.outcome }) : null;
  return { id, label: id, given: p.given, answers: p.answers, expect: { outcome: expect } };
}

/**
 * What a fixture does downstream: every capability that binds this one, run on the fixture's input (each field it takes and the fixture
 * lacks, from its own first example), the step that calls this one answered by this one's run at the scene's state, and each other call by
 * its provider's model over the store as the fixture's answers have it.
 * @param {any} V @param {any} cap @param {any} fx @param {any} s
 */
export function downstreamOf(V, cap, fx, s) {
  const D = V.D, world = capabilityWorldOf(V, cap, stateOfCapability(cap, s.st[cap.id])), mine = fixtureRunOf(world.sources[world.root], fx, { world: world.sources, kernels: D.cm.kernels, kernel: world.kernel });
  return D.capabilities.filter((/** @type {any} */ c) => c.binds?.[cap.id]).map((/** @type {any} */ c) => {
    const w = capabilityWorldOf(V, c, stateOfCapability(c, s.st[c.id])), src = w.sources[w.root], ex = w.examples[0] ?? { given: {} };
    const given = Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, fx.given[g.name] ?? ex.given[g.name]]));
    const store = { ...D.providers.store.state, ...Object.fromEntries(Object.entries(Object.values(fx.answers)[0] ?? {}).filter(([k]) => k in D.providers.store.state)) };
    /** @type {any} */ const answers = {};
    for (let i = 0; i < src.steps.length + 1; i++) {
      const r = fixtureRunOf(src, { label: fx.label, given, answers }, { world: w.sources, kernels: D.cm.kernels, kernel: w.kernel });
      if (r.caught?.side !== 'unmocked') return { cap: c.id, given, store, run: r, world: w, upstream: mine };
      const y = r.steps.find((/** @type {any} */ z) => z.name === r.caught.step), model = D.providers.providers.find((/** @type {any} */ p) => p.id === y.provider)?.model;
      answers[y.name] = y.provider === cap.id ? mine.outcome : model ? evaluate(model, { state: store, request: y.calls[0].request }).answer : null;
    }
    throw new Error(`${c.id}: the downstream run never settles`);
  });
}

// ------------------------------------------------------------------ the methods

/**
 * Runs one method on one obligation. Each answers the disposition its claim rule allows (data/dispositions.json claims) and what it read.
 * @param {any} V @param {any} cap @param {any} ob @param {string} method @param {any} world @param {any} x the state's evidence
 */
function runMethod(V, cap, ob, method, world, x) {
  const D = V.D, [engine, option] = method.split(':'), C = D.dispositions.claims[engine], src = world.sources[world.root];
  const run = (/** @type {any} */ fx, kernel = world.kernel, w = world) => fixtureRunOf(w.sources[w.root], fx, { world: w.sources, kernels: D.cm.kernels, kernel });
  const pass = (/** @type {boolean} */ ok) => (ok ? C.holds : C.fails);

  if (engine === 'decision') {
    if (ob.kind === 'face') {
      const st = src.steps.find((/** @type {any} */ y) => y.name === ob.step), req = (src.providers ?? []).find((/** @type {any} */ p) => p.id === ob.provider)?.request;
      const types = Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.type ?? g.schema?.type ?? null]));
      // A request composed as anything but its fields (a path, a merge, one per item) can't be decided field by field: it claims nothing.
      if (!st?.expression?.fields) return { disposition: null, passed: [], missing: [], wrong: [], contract: req ?? null, composed: true };
      const passed = Object.entries(st.expression.fields).map(([k, v]) => ({ field: k, from: /** @type {any} */ (v).path ?? null, type: typeOfPassed(types, /** @type {any} */ (v)), wants: req?.properties?.[k]?.type ?? null }));
      // A provider the verifier knows, declared with no request contract, admits every request: its face holds for every input. One whose
      // contract it never read is unknown, not empty: the decision claims nothing, never PROVED.
      if (!req && !D.providers.providers.some((/** @type {any} */ p) => p.id === ob.provider)) return { disposition: null, passed, missing: [], wrong: [], contract: null, unknown: true };
      const missing = (req?.required ?? []).filter((/** @type {string} */ k) => !passed.some((p) => p.field === k));
      const wrong = passed.filter((p) => p.wants && p.type && !admits(p.wants, p.type));
      // A field whose type the SEJ doesn't say (a path into an answer, an expression) is unread: what is missing or wrong still fails, but it holds nothing.
      const unread = passed.filter((p) => p.wants && !p.type);
      return { disposition: missing.length || wrong.length ? C.fails : unread.length ? null : C.holds, passed, missing, wrong, unread, contract: req ?? null };
    }
    if (ob.kind === 'exclusive') {
      const on = selectedBy(src), guards = src.outcomes.map((/** @type {any} */ o) => o.when.right?.value ?? null);
      const leaves = [...new Set(literalLeaves(src.steps.find((/** @type {any} */ y) => y.name === on)?.expression, D.obligations.predicates ?? []))];
      const distinct = new Set(guards).size === guards.length, covered = leaves.every((v) => guards.includes(v));
      // A value the decision can't read (an expression it doesn't follow) is no counterexample: unless two outcomes share a guard, it claims nothing.
      const unknown = !leaves.length || leaves.includes(undefined);
      if (on && distinct && unknown && leaves.every((v) => v === undefined || guards.includes(v))) return { disposition: null, on, guards, leaves, distinct, covered, unknown };
      return { disposition: pass(!!on && distinct && covered), on, guards, leaves, distinct, covered };
    }
    if (ob.kind === 'faces') {
      const rows = world.transitions.map((/** @type {any} */ t) => ({ ...t, same: t.upstream === t.downstream }));
      return { disposition: pass(rows.every((/** @type {any} */ r) => r.same)), rows, held: rows.filter((/** @type {any} */ r) => r.same).length, of: rows.length };
    }
    if (ob.kind === 'cycles') {
      const next = (/** @type {string} */ id) => world.transitions.filter((/** @type {any} */ t) => t.from === id).map((/** @type {any} */ t) => t.to);
      const cycles = [];
      for (const id of Object.keys(world.sources)) { const seen = new Set([id]), stack = next(id); while (stack.length) { const n = /** @type {string} */ (stack.pop()); if (n === id) { cycles.push(id); break; } if (!seen.has(n)) { seen.add(n); stack.push(...next(n)); } } }
      return { disposition: pass(!cycles.length), cycles, scenarios: Object.keys(world.sources).length, transitions: world.transitions.length };
    }
  }

  if (engine === 'fixtures') {
    // A circuit a page draws: each example checked as its Fixtures strip checks it (inspection.js verifyFixture). Only one that ends in
    // the success it expects holds. One that fails is a counterexample. One that can't run here, or ends at a declared failure, claims nothing.
    if (cap.reads.kind === 'circuit') {
      const view = D.docs[cap.reads.from].view, checks = world.examples.map((/** @type {any} */ e) => ({ label: e.label, expected: e.expect?.outcome ?? null, ...verifyFixture(view, e) }));
      const held = checks.filter((/** @type {any} */ c) => c.state === 'success').length, failed = checks.filter((/** @type {any} */ c) => c.state === 'failed').length;
      return { disposition: failed ? C.fails : checks.length && held === checks.length ? C.holds : null, checks, held, failed, of: checks.length };
    }
    const runs = [...world.examples, ...(x.retained ?? [])].map((/** @type {any} */ e) => ({ id: e.id, label: e.label, retained: !world.examples.includes(e), run: run(e) }));
    const held = runs.filter((/** @type {any} */ r) => r.run.holds).length;
    return { disposition: pass(held === runs.length), runs, held, of: runs.length };
  }

  if (engine === 'bounded') {
    const dom = ob.domain ?? D.obligations.domains[ob.kind], R = world.declaration?.readingOf ?? {};
    // A domain whose obligation enters a scenario by a field (`enter`): the scenario the root's transition for that value selects, run
    // on its own, and whether the root itself would send that combination there.
    const enter = (/** @type {any} */ fx) => {
      const t = world.transitions.find((/** @type {any} */ y) => y.from === world.root && y.variant === fx.given[ob.enter]), w = { ...world, root: t.to };
      const { [ob.enter]: _, ...given } = fx.given;
      return { r: run({ ...fx, given, answers: answersFor(w, null) }, world.kernel, w), sent: scenarioPathOf(run({ ...fx, given, answers: answersFor(world, null) }))[0] === t.to };
    };
    /** @type {any[]} */ const points = [];
    let outside = 0;
    for (const p of pointsOf(dom, ob, world)) {
      // A declaration's statements are answered as the routing model answers them: rows the reading found, none here.
      const fx = { label: `point ${points.length + 1}`, given: p.given, answers: world.declaration ? answersFor(world, null) : p.answers };
      const { r, sent } = ob.enter ? enter(fx) : { r: run(fx), sent: null };
      // What a contract refuses to admit (a request or an answer it doesn't hold) is outside the domain, never a counterexample.
      if (r.caught?.side === 'answer' || r.caught?.side === 'request') { outside++; continue; }
      const refused = r.caught?.side === 'refused' ? r.caught.step : null, path = scenarioPathOf(r), verifier = path.at(-1) ?? null;
      const scope = { input: fx.given, answer: ob.reads ? p.answers[ob.reads] ?? null : null, outcome: r.outcome, reached: reachedOf(r), refused, verifier, reading: verifier ? R[verifier] ?? null : null, sent };
      const holds = ob.property ? evaluate(ob.property, scope) === true : !refused && r.outcome !== null;
      points.push({ n: points.length + 1, given: fx.given, answers: fx.answers, outcome: r.outcome, reached: scope.reached, path, verifier, sent, refused, error: r.caught?.errors?.[0]?.message ?? null, holds, x: evaluate(ob.axes?.x ?? lit(null), scope), y: evaluate(ob.axes?.y ?? lit(null), scope) });
    }
    const bad = points.filter((p) => !p.holds);
    // A counterexample that only an answer its provider's contract admits can reach is an assumption about that provider.
    const assumption = bad.length && ob.kind === 'total' ? { provider: ob.provider, ...(D.obligations.assumptions[ob.provider] ?? {}) } : null;
    const disposition = !points.length ? null : !bad.length ? (dom.complete ? D.dispositions.claims.exhaustive.holds : C.holds) : assumption ? D.dispositions.claims.assumption.fails : C.fails;
    return { disposition, points, failed: bad.length, of: points.length, outside, first: bad[0] ?? null, assumption, complete: !!dom.complete, sent: ob.enter ? points.filter((p) => p.sent).length : null, behaving: ob.enter ? points.filter((p) => p.outcome !== null).length : null };
  }

  if (engine === 'proof') {
    // The prover's receipt for exactly what the obligation covers now: one asked about a state that covers the same digest. None, and nothing is claimed.
    const d = digestOfWorld(D, ob, world);
    const receipt = D.receipts.receipts.find((/** @type {any} */ r) => r.obligation === ob.id && r.capability === cap.id && digestOfWorld(D, ob, capabilityWorldOf(V, cap, stateOfCapability(cap, r.state))) === d) ?? null;
    return { disposition: receipt ? (receipt.result === D.dispositions.claims.proof.unsat ? C.holds : C.fails) : D.dispositions.claims.unproved.fails, receipt, covers: d, query: { assert: { op: 'equals', left: ob.property, right: lit(false) }, over: (ob.domain ?? D.obligations.domains[ob.kind])?.over ?? null } };
  }

  if (engine === 'kernels') {
    const K = D.evidence.kernels, fx = world.examples.find((/** @type {any} */ e) => e.id === ob.example);
    const observations = K.kernels.map((/** @type {any} */ k) => {
      const rev = x.pins?.[k.id] ?? world.revision, w = capabilityWorldOf(V, cap, stateAtRevision(cap, rev)), r = run(fx, k.id, w);
      const value = evaluate(ob.value, { input: fx.given, answer: fx.answers[ob.reads], outcome: r.outcome });
      return { kernel: k.id, revision: rev, profile: digest(w.sources[w.root]), run: r, observed: shaped(k.shape, { kernel: k.id, outcome: r.outcome, ...fx.given, ...value, runtime: k.runtime }) };
    });
    const cmp = D.docs[K.compare.from], cr = fixtureRunOf(cmp, { label: K.compare.label, given: { capabilityId: cap.id, kernels: K.kernels.map((/** @type {any} */ k) => k.id).sort() }, answers: { [K.compare.answers]: { observations: observations.map((o) => o.observed) } } }, { world: {}, kernels: D.cm.kernels });
    return { disposition: pass(cr.outcome === K.compare.agree), observations, compare: { id: cmp.id, outcome: cr.outcome, run: cr }, declared: digest(src), example: fx };
  }

  if (engine === 'interleavings') {
    const spec = (ob.explore ?? []).find((/** @type {any} */ e) => e.id === option) ?? ob.explore[0];
    const ex = V.once(`explore|${cap.id}|${canonical(world.edits ?? [])}|${spec.id}`, () => explore(V, world, spec));
    const judged = ex.schedules.map((/** @type {any} */ sc) => ({ ...sc, holds: evaluate(ob.property, { initial: ex.store, state: sc.state, runs: sc.runs, serial: ex.serialStates }) === true }));
    const violating = judged.filter((/** @type {any} */ sc) => !sc.holds).length;
    return { disposition: pass(violating === 0), schedules: judged, of: judged.length, violating, serial: ex.serialStates.length, instances: spec.instances.length, spec: spec.id, store: ex.store, first: judged.find((/** @type {any} */ sc) => !sc.holds) ?? null };
  }

  if (engine === 'trace') {
    const T = world.declaration.delivery, rows = T.rows;
    return { disposition: pass(rows.every((/** @type {any} */ r) => r.same) && T.authority.held), rows, held: rows.filter((/** @type {any} */ r) => r.same).length, of: rows.length, authority: T.authority, captured: T.captured };
  }

  if (engine === 'invocations') {
    const I = D.evidence.invocations, real = world.declaration.invocation, invoked = x.invoked ?? [];
    const rows = I.readings.map((/** @type {string} */ reading) => {
      const ev = real.reading === reading ? real : invoked.includes(reading) ? { ...I.simulated, reading, contractId: `${I.contract.prefix}${reading}${I.contract.suffix}` } : null;
      const r = run({ label: reading, given: { reading, capabilityId: (ev ?? I.simulated).capabilityId }, answers: answersFor(world, ev) });
      const path = scenarioPathOf(r), verifier = ev ? world.declaration.byContract[ev.contractId] : null;
      return { reading, observed: !!ev, real: ev === real, reached: reachedOf(r), path, contract: ev?.contractId ?? null, verifier, same: !!ev && path.at(-1) === verifier };
    });
    const seen = rows.filter((r) => r.observed);
    const disposition = seen.some((r) => !r.same) ? C.fails : seen.length < rows.length ? D.dispositions.claims.unobserved.fails : C.holds;
    return { disposition, rows, observed: seen.length, of: rows.length, real: rows.filter((r) => r.real).length };
  }

  if (engine === 'reconcile') {
    const F = D.evidence.fulfillment, r = run(F.run), kept = x.records ?? F.recorded;
    const scope = { input: F.run.given, run: Object.fromEntries(r.steps.map((/** @type {any} */ y) => [y.name, y.calls?.[0]?.answer ?? y.value ?? null])), outcome: r.outcome };
    const ties = F.ties.map((/** @type {any} */ t) => {
      const rec = F.records.find((/** @type {any} */ y) => y.id === t.record), has = kept.includes(t.record);
      const expected = evaluate(t.expected, scope), observed = has ? evaluate(t.observed, { record: rec.body }) : null;
      return { ...t, kept: has, expected, observed, same: has && canonical(expected) === canonical(observed) };
    });
    const disposition = ties.some((t) => t.kept && !t.same) ? C.fails : ties.some((t) => !t.kept) ? D.dispositions.claims.unobserved.fails : C.holds;
    return { disposition, run: r, ties, held: ties.filter((t) => t.same).length, of: ties.length };
  }

  if (engine === 'parity') {
    const F = D.foundry, P = F.parity[world.writing];
    const rows = F.cases.map((/** @type {any} */ k) => ({ id: k.id, from: k.from, differences: F.runs[world.writing][k.id].differences, same: !F.runs[world.writing][k.id].differences.length }));
    const reached = ob.kind === 'reached';
    return { disposition: reached ? pass(P.reached.length === P.outcomes.length) : pass(!P.differ.length), rows, held: P.held, of: P.cases, reached: P.reached, outcomes: P.outcomes, scope: F.scope };
  }
  throw new Error(`${ob.id}: no method ${method}`);
}
/** What an obligation covers in a world, for a receipt: the obligation's covered parts as the world holds them. @param {any} D @param {any} ob @param {any} world */
function digestOfWorld(D, ob, world) {
  const src = world.sources[world.root];
  return digest({ property: ob.property, steps: (ob.covers ?? []).filter((/** @type {string} */ c) => c.startsWith('operation:')).map((/** @type {string} */ c) => src.steps.find((/** @type {any} */ y) => y.name === c.slice(10)) ?? null), outcomes: src.outcomes });
}
/** What a receipt must cover for an obligation at a world: the bundle checks each receipt names one of these. */
export const receiptDigestOf = digestOfWorld;

/** The type a request field is passed as: an input's declared type, or a literal's own. Anything else is unread. @param {Record<string, any>} types @param {any} v */
function typeOfPassed(types, v) {
  if (v?.op === 'path') return types[v.path] ?? null;
  if (v?.op === 'literal') return v.value === null ? 'null' : Array.isArray(v.value) ? 'array' : Number.isInteger(v.value) ? 'integer' : typeof v.value;
  return null;
}
/** Whether a contract's type admits one passed: the same, an integer where a number is wanted, or one of a list. @param {any} wants @param {string} type */
const admits = (wants, type) => (Array.isArray(wants) ? wants : [wants]).some((w) => w === type || (w === 'number' && type === 'integer'));

/**
 * The literal values an expression can end at: through if, let and literal; a predicate (one the evaluator answers only true or false)
 * at either; anything else an unknown. @param {any} x @param {string[]} predicates @returns {any[]}
 */
function literalLeaves(x, predicates) {
  if (!x) return [undefined];
  if (x.op === 'literal') return [x.value];
  if (x.op === 'if') return [...literalLeaves(x.then, predicates), ...literalLeaves(x.else, predicates)];
  if (x.op === 'let') return literalLeaves(x.value, predicates);
  if (predicates.includes(x.op)) return [true, false];
  return [undefined];
}

/**
 * Every point of a domain (data/obligations.json domains): the product of its fields' values, each put into the input or into the answer
 * of the step it names, a value equal to the domain's `absent` left out, so an optional field is tried missing too.
 * @param {any} d @param {any} ob @param {any} world
 */
function pointsOf(d, ob, world) {
  const fields = Object.entries(d.fields).map(([k, f]) => [k, /** @type {any} */ (f).values ?? Array.from({ length: /** @type {any} */ (f).to - /** @type {any} */ (f).from + 1 }, (_, i) => /** @type {any} */ (f).from + i), /** @type {any} */ (f).into]);
  /** @type {any[]} */ let out = [{}];
  for (const [k, vs] of fields) out = out.flatMap((p) => /** @type {any[]} */ (vs).map((v) => ({ ...p, [/** @type {string} */ (k)]: v })));
  return out.filter((p) => !d.where || evaluate(d.where, { input: p }) === true).map((p) => {
    /** @type {any} */ const given = { ...(d.given ?? {}) }, answers = {};
    for (const [k, , into] of fields) {
      if (p[/** @type {string} */ (k)] === d.absent) continue;
      const to = into === 'answer' ? ob.reads : into;
      if (to === 'input') given[/** @type {string} */ (k)] = p[/** @type {string} */ (k)];
      else /** @type {any} */ (answers)[to] = { .../** @type {any} */ (answers)[to], [/** @type {string} */ (k)]: p[/** @type {string} */ (k)] };
    }
    return { given, answers };
  });
}

/** The outcome a run ends at, deepest first: through every scenario it entered. @param {any} r @returns {string | null} */
export function reachedOf(r) {
  const inner = (r?.steps ?? []).filter((/** @type {any} */ y) => y.kind === 'scenario' && !y.skipped && y.run).at(-1);
  return inner ? reachedOf(inner.run) ?? r.outcome : r?.outcome ?? null;
}
/** The scenarios a run passed through, in order. @param {any} r @returns {string[]} */
export function scenarioPathOf(r) {
  const inner = (r?.steps ?? []).filter((/** @type {any} */ y) => y.kind === 'scenario' && !y.skipped && y.run).at(-1);
  return inner ? [inner.scenario, ...scenarioPathOf(inner.run)] : [];
}
/** The answers a declaration's run needs at every scenario it can enter: each statement answered with the evidence's rows. @param {any} world @param {any} ev */
function answersFor(world, ev) {
  /** @param {string} id @returns {any} */
  const of = (id) => Object.fromEntries(world.sources[id].steps.flatMap((/** @type {any} */ y) => (y.statement ? [[y.name, { rowCount: ev?.rowCount ?? 0, rows: ev?.rows ?? [] }]] : y.runs ? [[y.name, { answers: of(y.runs) }]] : [])));
  return of(world.root);
}
/** An observation in a kernel's own shape: its template's strings filled, a whole {name} taking the value's own type. @param {any} t @param {Record<string, any>} v @returns {any} */
function shaped(t, v) {
  if (typeof t === 'string') { const m = t.match(/^\{(\w+)\}$/); return m ? v[m[1]] ?? null : t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '')); }
  if (Array.isArray(t)) return t.map((y) => shaped(y, v));
  if (t && typeof t === 'object') return Object.fromEntries(Object.entries(t).map(([k, y]) => [k, shaped(y, v)]));
  return t;
}

// ------------------------------------------------------------------ interleavings

/**
 * Every interleaving of instances of a capability over one store. Each instance is the capability's own SEJ run by the shared engine: it
 * runs until a call no answer holds yet, and that call is its next action; an action applies the provider's model (data/providers.json,
 * SEJ over { state, request }) to the store and hands the instance its answer. A provider that is itself a capability under verification
 * runs whole, as one action, against the store as it stands, each of its calls answered by its providers' models. An instance that loses
 * a receipt (`retry`) never sees the first answer of that call and sends it again. Every order of every instance's actions is a schedule.
 * @param {any} V @param {any} world @param {{ id: string, instances: any[] }} spec
 */
function explore(V, world, spec) {
  const D = V.D, src = world.sources[world.root], init = structuredClone(D.providers.store.state);
  const model = (/** @type {string} */ id) => D.providers.providers.find((/** @type {any} */ p) => p.id === id)?.model ?? null;
  const runOf = (/** @type {any} */ w, /** @type {any} */ given, /** @type {any} */ answers) => fixtureRunOf(w.sources[w.root], { label: w.root, given, answers }, { world: w.sources, kernels: D.cm.kernels, kernel: w.kernel });
  /** A call no answer holds yet: the next action. @param {any} r */
  const pending = (r) => { if (r.caught?.side !== 'unmocked') return null; const y = r.steps.find((/** @type {any} */ z) => z.name === r.caught.step); return { step: y.name, provider: y.provider, request: y.calls[0].request }; };
  /** One provider applied to the store. @param {string} provider @param {any} request @param {any} state @returns {{ answer: any, state: any }} */
  const apply = (provider, request, state) => {
    if (model(provider)) return evaluate(model(provider), { state, request });
    const cap = V.cap(provider), w = capabilityWorldOf(V, cap, stateOfCapability(cap, V.cap(world.root).binds[provider]));
    /** @type {any} */ const answers = {};
    let st = state;
    for (let r = runOf(w, request, answers), p = pending(r); ; r = runOf(w, request, answers), p = pending(r)) {
      if (!p) return { answer: r.result, state: st };
      const next = evaluate(model(p.provider), { state: st, request: p.request });
      answers[p.step] = next.answer; st = next.state;
    }
  };
  /** @type {any[]} */ const schedules = [];
  /** @param {any[]} insts @param {any} state @param {any[]} order */
  const walk = (insts, state, order) => {
    // An instance with no call left to make has ended: that is no action of its own, so it never adds a schedule.
    const now = insts.map((i) => { if (i.done) return i; const r = runOf(world, i.given, i.answers), p = pending(r); return p ? { ...i, next: p } : { ...i, done: r }; });
    const open = now.filter((i) => !i.done);
    if (!open.length) { schedules.push({ n: schedules.length + 1, order, state, runs: now.map((i) => ({ id: i.id, given: i.given, outcome: i.done.outcome, answers: i.answers })) }); return; }
    for (const inst of open) {
      const p = inst.next, me = { ...inst, answers: { ...inst.answers }, sent: { ...inst.sent } }, copy = now.map((i) => (i === inst ? me : i));
      const a = apply(p.provider, p.request, state);
      me.sent[p.step] = (me.sent[p.step] ?? 0) + 1;
      // A lost receipt: the instance never sees this answer, so it sends the same call again.
      const lost = me.retry === p.step && me.sent[p.step] === 1;
      if (!lost) me.answers[p.step] = a.answer;
      walk(copy, a.state, [...order, { instance: me.id, step: p.step, provider: p.provider, request: p.request, answer: a.answer, lost, after: a.state }]);
    }
  };
  walk(spec.instances.map((/** @type {any} */ y, /** @type {number} */ i) => ({ id: y.id ?? `${i + 1}`, given: y.given, retry: y.retry ?? null, answers: {}, sent: {}, done: null })), init, []);
  // Serial: each instance's actions together. The stores the serial orders leave are what an atomic hold may leave.
  const serial = schedules.filter((sc) => sc.order.every((/** @type {any} */ a, /** @type {number} */ i) => i === 0 || a.instance === sc.order[i - 1].instance || !sc.order.slice(i).some((/** @type {any} */ b) => b.instance === sc.order[i - 1].instance)));
  return { schedules: schedules.map((sc) => ({ ...sc, serial: serial.includes(sc) })), serialStates: serial.map((sc) => sc.state), store: init };
}
