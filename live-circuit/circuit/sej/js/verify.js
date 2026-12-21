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
import { fixtureRunOf, applySejEdits, circuitDocOfSej, takesOf } from './from-sej.js';
import { evaluate } from './sej.js';
import { canonical, sha256 } from './declaration.js';
import { verifyFixture, causeOfCaught } from './inspection.js';
import { validate, keywordsOutside } from './schema.js';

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

/**
 * This module's own text, pinned (sha256 of verify.js with this line's value empty, line ends as \n). verification/methods.test.mjs fails
 * when the text moves until it is pinned again, so a result says which verifier worked it out. The evaluator, the validator and the
 * fixtures' classification it calls are assumptions it names (dispositions.json assumptions), not part of the pin.
 */
export const VERIFIER_MODULE = 'sha256:759bcd776ad8e78a2ec7c99092a7a947b85e8223c9f201d39560275bad89491c';
const verifiers = new WeakMap();
/** The verifier a result comes from: this module's pin and the claim and derivation rules it reads. @param {any} D @returns {string} */
export function verifierOf(D) {
  if (!verifiers.has(D)) verifiers.set(D, digest({ module: VERIFIER_MODULE, dispositions: D.dispositions ?? null, derive: D.obligations?.derive ?? null }));
  return verifiers.get(D);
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
    if (R.kind === 'scenario') {
      // A page project's scenario (verify-scenario.js): its Event's operations as one circuit over the revision's own, its outcome
      // variants, the fixtures that prove each, and what each fixture saw in its frame.
      const c = D.docs[R.from];
      return { sources: { ...c.world, [c.source.id]: c.source }, root: c.source.id, kernel: cap.kernel, examples: [], outcomes: c.outcomes, fixtures: c.fixtures, observed: c.observed ?? {}, edits: [] };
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
      // Each outcome variant of a page scenario is one obligation: a refusal is told apart from a success by what the page shows.
      if (r.kind === 'variants') for (const o of world.outcomes ?? []) out.push({ ...r, id: `${r.id}-${o.id}`, variant: o.id, label: o.label, classification: o.classification, ends: ['then'], covers: ['source', `fixtures:${o.id}`] });
    }
    for (const d of O.declared.filter((/** @type {any} */ x) => x.capability === cap.id)) {
      if (d.requirement && d.requirement !== world.requirement) continue;
      if (d.declare && !(s.declared ?? []).includes(`${cap.id}|${d.id}`)) continue;
      out.push(d.property && src?.steps ? { ...d, covers: coversOf(src, d) } : d);
    }
    return out;
  });
}

/** The steps a part of SEJ reads by name: each path's first segment that no `from` qualifies. @param {any} x @param {Set<string>} [out] */
function namesRead(x, out = new Set()) {
  if (Array.isArray(x)) for (const y of x) namesRead(y, out);
  else if (x && typeof x === 'object') {
    if (x.op === 'path' && !x.from && typeof x.path === 'string') out.add(x.path.split('.')[0]);
    for (const y of Object.values(x)) namesRead(y, out);
  }
  return out;
}

/**
 * What a declared property, run over the circuit, rests on, worked out rather than written: what it reads (the steps its obligation
 * names, the answer it reads, the outcomes) closed over every step those read; every step before the last of them, since any can end
 * the run first; each such step's provider, its request and its answer contract; the input and the outcomes. Its declared parts stay.
 * @param {any} src @param {any} ob
 */
function coversOf(src, ob) {
  const names = src.steps.map((/** @type {any} */ y) => y.name), by = new Map(src.steps.map((/** @type {any} */ y) => [y.name, y]));
  const want = new Set((ob.covers ?? []).filter((/** @type {string} */ c) => c.startsWith('operation:')).map((/** @type {string} */ c) => c.slice(10)));
  if (ob.reads) want.add(ob.reads);
  for (const n of namesRead([ob.property, src.outcomes.map((/** @type {any} */ o) => o.when)])) if (by.has(n)) want.add(n);
  for (const queue = [...want]; queue.length;) for (const m of namesRead(by.get(queue.pop()))) if (by.has(m) && !want.has(m)) { want.add(m); queue.push(m); }
  const steps = names.slice(0, Math.max(-1, ...[...want].map((n) => names.indexOf(n))) + 1);
  const providers = [...new Set(steps.map((/** @type {string} */ n) => by.get(n).provider).filter(Boolean))];
  return [...new Set([...(ob.covers ?? []), 'given', ...steps.map((/** @type {string} */ n) => `operation:${n}`), ...providers.flatMap((p) => [`request:${p}`, `answer:${p}`]), 'outcomes'])];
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
    // A variant's fixtures and what each saw: a fixture changed, or seen again differently, leaves the earlier result STALE.
    fixtures: (id) => { const mine = (world.fixtures ?? []).filter((/** @type {any} */ f) => !id || f.outcome === id); return [mine, mine.map((/** @type {any} */ f) => world.observed?.[f.id] ?? null)]; },
  };
  // The verifier that works the result out is part of what it rests on: a change to it, or to its rules, leaves every result STALE.
  return digest([...(ob.covers ?? ['source']).map((/** @type {string} */ c) => [c, part[c.split(':')[0]](c.split(':').slice(1).join(':'))]), ['verifier', verifierOf(V.D)]]);
}

// ------------------------------------------------------------------ results and dispositions

/**
 * A method's run on an obligation at the scene's state: worked out once by the shared engine, and kept.
 * @param {any} V @param {any} cap @param {any} ob @param {string} method @param {any} s
 */
export function resultOf(V, cap, ob, method, s) {
  const st = stateOfCapability(cap, s.st[cap.id]), x = extrasOf(s, cap.id);
  return V.once(`result|${cap.id}|${st.id}|${ob.id}|${method}|${canonical(x)}`, () => ({ ...runMethod(V, cap, ob, method, capabilityWorldOf(V, cap, st), x), method, digest: coveredDigestOf(V, cap, ob, s), verifier: verifierOf(V.D) }));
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
  // Nothing claimed: why, from the first current result that says.
  const why = results.filter((r) => r.current).map((r) => r.result.reason).find(Boolean) ?? null;
  if (!current.length) return { id: null, results, reason: why };
  const fail = current.find((/** @type {any} */ r) => Dp.failing.includes(r.disposition));
  if (fail) return { id: fail.disposition, results };
  // An inconclusive result (nothing seen yet) never outranks a claim a method holds, and never counts as failing.
  const held = current.filter((/** @type {any} */ r) => Dp.rank.includes(r.disposition));
  if (held.length) return { id: [...held].sort((a, b) => Dp.rank.indexOf(a.disposition) - Dp.rank.indexOf(b.disposition))[0].disposition, results };
  return { id: current[0].disposition, results };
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
    if (ob.kind === 'face') return faceOf(D, world, src, ob, C);
    if (ob.kind === 'exclusive') return exclusiveOf(D, world, src, C);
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

  if (engine === 'fixtures' && cap.reads.kind === 'scenario') {
    // A page scenario's variant: each fixture that proves it ran on node-page in a frame of its own, and is decided here from what its
    // expectations saw there. The kernel's outcome is kept beside it and decides nothing. A variant no fixture proves has nothing seen.
    const variant = world.outcomes.find((/** @type {any} */ o) => o.id === ob.variant), mine = world.fixtures.filter((/** @type {any} */ f) => f.outcome === ob.variant);
    if (!mine.length) return { disposition: D.dispositions.claims.unobserved.fails, checks: [], held: 0, failed: 0, of: 0 };
    const checks = mine.map((/** @type {any} */ fx, /** @type {number} */ i) => {
      const c = { label: fx.label, ordinal: i + 1, expected: fx.outcome, fixture: fx.id, ...pageCheckOf(variant, fx, world.observed[fx.id]) }, k = checkClaimOf(c);
      return { ...c, claim: k.claim, because: k.reason };
    });
    return claimOfChecks(C, checks, mine);
  }

  if (engine === 'fixtures') {
    // A circuit a page draws: each example checked as its Fixtures strip checks it (inspection.js verifyFixture). Only one that ends in
    // the success it expects holds. One that fails is a counterexample. One that can't run here, or ends at a declared failure, claims nothing.
    if (cap.reads.kind === 'circuit') {
      const view = D.docs[cap.reads.from].view;
      const checks = world.examples.map((/** @type {any} */ e, /** @type {number} */ i) => {
        const c = { label: e.label, ordinal: i + 1, expected: e.expect?.outcome ?? null, ...verifyFixture(view, e) }, k = checkClaimOf(c);
        return { ...c, claim: k.claim, because: k.reason };
      });
      return claimOfChecks(C, checks, world.examples);
    }
    const runs = [...world.examples, ...(x.retained ?? [])].map((/** @type {any} */ e) => ({ id: e.id, label: e.label, retained: !world.examples.includes(e), run: run(e) }));
    // A run caught where only the fixture is at fault (an answer its contract refuses, one left out) claims nothing, as a circuit's example does.
    const checks = runs.map((/** @type {any} */ r, /** @type {number} */ i) => {
      const c = { label: r.label ?? r.id, ordinal: i + 1, expected: r.run.expect?.outcome ?? null, state: r.run.holds ? 'success' : 'failed', run: r.run,
        ...(r.run.holds ? {} : { cause: !r.run.kernel ? 'unsupported' : r.run.caught ? causeOfCaught(r.run.caught, r.run) : 'outcome' }) };
      const k = checkClaimOf(c);
      return { claim: k.claim, because: k.reason, label: c.label, ordinal: c.ordinal };
    });
    const { checks: _, ...claimed } = claimOfChecks(C, checks, runs.map((/** @type {any} */ r) => ({ given: r.run.given, answers: [...world.examples, ...(x.retained ?? [])].find((/** @type {any} */ e) => e.id === r.id)?.answers ?? {} })));
    return { ...claimed, runs, held: runs.filter((/** @type {any} */ r) => r.run.holds).length, of: runs.length };
  }

  if (engine === 'bounded') {
    const dom = ob.domain ?? D.obligations.domains[ob.kind], R = world.declaration?.readingOf ?? {};
    // A domain whose obligation enters a scenario by a field (`enter`): the scenario the root's transition for that value selects, run
    // on its own, and whether the root itself would send that combination there.
    const enter = (/** @type {any} */ fx) => {
      const t = (world.transitions ?? []).find((/** @type {any} */ y) => y.from === world.root && y.variant === fx.given[ob.enter]);
      // A value the root sends nowhere is outside the domain, never a run.
      if (!t) return { r: null, sent: null };
      const w = { ...world, root: t.to };
      const { [ob.enter]: _, ...given } = fx.given;
      return { r: run({ ...fx, given, answers: answersFor(w, null) }, world.kernel, w), sent: scenarioPathOf(run({ ...fx, given, answers: answersFor(world, null) }))[0] === t.to };
    };
    /** @type {any[]} */ const points = [];
    let outside = 0;
    for (const p of pointsOf(dom, ob, world)) {
      // A declaration's statements are answered as the routing model answers them: rows the reading found, none here.
      const fx = { label: `point ${points.length + 1}`, given: p.given, answers: world.declaration ? answersFor(world, null) : p.answers };
      const { r, sent } = ob.enter ? enter(fx) : { r: run(fx), sent: null };
      if (!r) { outside++; continue; }
      // What a contract refuses to admit (a request or an answer it doesn't hold) is outside the domain, never a counterexample.
      if (r.caught?.side === 'answer' || r.caught?.side === 'request') { outside++; continue; }
      const refused = r.caught?.side === 'refused' ? r.caught.step : null, path = scenarioPathOf(r), verifier = path.at(-1) ?? null;
      const scope = { input: fx.given, answer: ob.reads ? p.answers[ob.reads] ?? null : null, outcome: r.outcome, reached: reachedOf(r), refused, verifier, reading: verifier ? R[verifier] ?? null : null, sent };
      const holds = ob.property ? evaluate(ob.property, scope) === true : !refused && r.outcome !== null;
      // Engaged: the property held by more than a branch that is `true` whatever the point is.
      const engaged = ob.property ? !holds || !vacuousAt(ob.property, scope) : true;
      points.push({ n: points.length + 1, given: fx.given, answers: fx.answers, outcome: r.outcome, reached: scope.reached, path, verifier, sent, refused, error: r.caught?.errors?.[0]?.message ?? null, holds, engaged, x: evaluate(ob.axes?.x ?? lit(null), scope), y: evaluate(ob.axes?.y ?? lit(null), scope) });
    }
    const bad = points.filter((p) => !p.holds), engaged = points.filter((p) => p.engaged).length;
    // A counterexample that only an answer its provider's contract admits can reach is an assumption about that provider.
    const assumption = bad.length && ob.kind === 'total' ? { provider: ob.provider, ...(D.obligations.assumptions[ob.provider] ?? {}) } : null;
    // Exhaustive only over every value each field's contract admits, worked out here; a domain's own word for it is never taken.
    const complete = completeOf(dom, ob, world);
    // A declaration's routes read as SQL Server answers them only where the reader found them exact: one that differs on a value its
    // contract admits makes every point a run of the wrong reading.
    const sql = world.declaration ? Object.entries(world.declaration.sql ?? {}).map(([scenario, x]) => ({ scenario, .../** @type {any} */ (x) })) : null;
    const reason = !points.length ? 'EMPTY_DOMAIN' : sql?.some((x) => x.exact === false) ? 'MODEL_DIFFERS' : !bad.length && !engaged ? 'VACUOUS' : null;
    const disposition = reason ? null : !bad.length ? (complete ? D.dispositions.claims.exhaustive.holds : C.holds) : assumption ? D.dispositions.claims.assumption.fails : C.fails;
    return { disposition, ...(reason ? { reason } : {}), ...(sql ? { sql: sql.filter((x) => x.exact !== true) } : {}), points, failed: bad.length, of: points.length, outside, engaged, first: bad[0] ?? null, assumption, complete, fixed: dom.given ?? null, sent: ob.enter ? points.filter((p) => p.sent).length : null, behaving: ob.enter ? points.filter((p) => p.outcome !== null).length : null };
  }

  if (engine === 'proof') {
    // The prover's receipt for exactly what the obligation covers now: one asked about a state that covers the same digest. None, and nothing is claimed.
    const d = digestOfWorld(D, ob, world);
    const receipt = D.receipts.receipts.find((/** @type {any} */ r) => r.obligation === ob.id && r.capability === cap.id && digestOfWorld(D, ob, capabilityWorldOf(V, cap, stateOfCapability(cap, r.state))) === d) ?? null;
    return { disposition: receipt ? (receipt.result === D.dispositions.claims.proof.unsat ? C.holds : C.fails) : D.dispositions.claims.unproved.fails, ...(receipt ? {} : { reason: 'NO_RECEIPT' }), receipt, covers: d, query: { assert: { op: 'equals', left: ob.property, right: lit(false) }, over: (ob.domain ?? D.obligations.domains[ob.kind])?.over ?? null } };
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
    const ex = V.once(`explore|${cap.id}|${canonical(world.edits ?? [])}|${spec.id}|${spec.budget ?? BOUND.schedules}`, () => explore(V, world, spec));
    const judged = ex.schedules.map((/** @type {any} */ sc) => ({ ...sc, holds: evaluate(ob.property, { initial: ex.store, state: sc.state, runs: sc.runs, serial: ex.serialStates }) === true }));
    const violating = judged.filter((/** @type {any} */ sc) => !sc.holds).length;
    // Past its budget, a property that held on every schedule seen claims nothing; a schedule that breaks it is a counterexample still.
    const over = ex.exceeded && !violating;
    return { disposition: over ? null : pass(violating === 0), ...(over ? { reason: 'BUDGET_EXCEEDED' } : {}), exceeded: ex.exceeded, budget: ex.budget, states: ex.states, schedules: judged, of: judged.length, violating, serial: ex.serialStates.length, instances: spec.instances.length, spec: spec.id, store: ex.store, first: judged.find((/** @type {any} */ sc) => !sc.holds) ?? null };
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
  const src = world.sources[world.root], named = (/** @type {string} */ k) => (ob.covers ?? []).filter((/** @type {string} */ c) => c.startsWith(k + ':')).map((/** @type {string} */ c) => c.slice(k.length + 1));
  // The provider contracts it covers too: a proof that rests on what an answer may be is a proof about that contract.
  const contracts = ['request', 'answer'].flatMap((k) => named(k).map((p) => [k, p, src.providers?.find((/** @type {any} */ x) => x.id === p)?.[k] ?? null]));
  return digest({ property: ob.property, steps: named('operation').map((n) => src.steps.find((/** @type {any} */ y) => y.name === n) ?? null), outcomes: src.outcomes, ...(contracts.length ? { contracts } : {}) });
}
/** What a receipt must cover for an obligation at a world: the bundle checks each receipt names one of these. */
export const receiptDigestOf = digestOfWorld;

// ------------------------------------------------------------------ examples: only a check that fails on its own terms is a counterexample

/** A failed check's cause that faults the fixture or the tool, not the circuit, and the reason it claims nothing for (data/dispositions.json reasons). */
const NOT_CLAIMED = /** @type {Record<string, string>} */ ({ invalidAnswer: 'INVALID_FIXTURE', incomplete: 'NOT_RUN', unsupported: 'NOT_RUN', refusal: 'EXPECTED_REFUSAL', error: 'ERROR' });
/** Which reason a method that claims nothing gives, when its checks give several: the one that most needs the person first. */
const FIRST = ['ERROR', 'INVALID_FIXTURE', 'NOT_RUN', 'EXPECTED_REFUSAL', 'DECLARED_FAILURE', 'INTERMEDIATE'];

/**
 * What one example's check claims: holds when it ends in the success it expects; fails when the circuit fails on the example's own terms
 * (a request its provider refuses, an expression the circuit refuses, an outcome or a response it doesn't expect); otherwise nothing, with
 * the reason (an invalid or incomplete fixture, an operation the page can't run, an error of the check, a refusal at the expected outcome,
 * a declared failure, an intermediate scenario). @param {any} c a check, as inspection.js verifyFixture gives it @returns {{ claim: 'holds' | 'fails' | null, reason: string | null }}
 */
export function checkClaimOf(c) {
  if (c.state === 'success') return { claim: 'holds', reason: null };
  if (c.state === 'failure') return { claim: null, reason: 'DECLARED_FAILURE' };
  if (c.state === 'scenarioMatch') return { claim: null, reason: 'INTERMEDIATE' };
  if (c.state !== 'failed') return { claim: null, reason: 'NOT_RUN' };
  if (!c.cause) return { claim: null, reason: 'ERROR' };
  return NOT_CLAIMED[c.cause] ? { claim: null, reason: NOT_CLAIMED[c.cause] } : { claim: 'fails', reason: null };
}
/** A value read along a path, key by key; "length" reads an array's length. @param {any} v @param {(string | number)[]} [path] */
const valueAt = (v, path = []) => path.reduce((x, k) => (x == null ? undefined : k === 'length' && Array.isArray(x) ? x.length : x[k]), v);
/** The first item of an array whose members, by key or index, equal these. @param {any} v @param {Record<string, any> | undefined} find */
const foundIn = (v, find) => (!find ? v : Array.isArray(v) ? v.find((item) => item != null && Object.entries(find).every(([k, w]) => canonical(item[k] ?? null) === canonical(w))) : undefined);
/** What an expectation reads of a probe's value. @param {any} v @param {any} e */
const readOf = (v, e) => valueAt(foundIn(v, e.find), e.at);
/**
 * What one page fixture's check is, from what its frame saw (docs/frontend-kernel/project-scenarios.md): for each expectation, its probe's
 * value after the Event, read as it says, against the value it names or the one it had before the Event. Every expectation held: the
 * variant's success, or, for a refusal, a refusal at the outcome it expects (evidence, never a pass), or a declared failure. One that
 * didn't: the page fails on the fixture's own terms. A frame that didn't run, or a step or probe it couldn't make, faults the fixture.
 * @param {any} variant @param {any} fx @param {any} seen what the frame reported: { ran, before, after, completed, error }
 */
export function pageCheckOf(variant, fx, seen) {
  if (!seen?.ran) return { state: 'notRun', reason: seen?.error ?? null };
  if (seen.error) return { state: 'failed', cause: 'incomplete', reason: seen.error };
  const rows = fx.expect.map((/** @type {any} */ e, /** @type {number} */ i) => {
    const saw = readOf(seen.after?.[i], e), wanted = e.unchanged ? readOf(seen.before?.[i], e) : e.equals;
    return { says: e.says, saw: saw ?? null, wanted: wanted ?? null, holds: saw !== undefined && canonical(saw) === canonical(wanted ?? null) };
  });
  const completed = seen.completed ?? [];
  if (rows.some((r) => !r.holds)) return { state: 'failed', cause: 'outcome', rows, completed };
  if (variant.classification === 'success') return { state: 'success', rows, completed };
  if (variant.classification === 'refusal') return { state: 'failed', cause: 'refusal', rows, completed };
  return { state: 'failure', rows, completed };
}
/** The examples method's result over its checks: a counterexample names the example that replays it. @param {any} C @param {any[]} checks @param {any[]} examples */
function claimOfChecks(C, checks, examples) {
  const held = checks.filter((c) => c.claim === 'holds').length, failing = checks.filter((c) => c.claim === 'fails');
  const base = { checks, held, failed: failing.length, of: checks.length };
  if (failing.length) {
    const f = failing[0], e = examples[f.ordinal - 1] ?? {};
    return { disposition: C.fails, ...base, witness: { label: f.label, ordinal: f.ordinal, given: e.given ?? null, answers: e.answers ?? {} } };
  }
  if (checks.length && held === checks.length) return { disposition: C.holds, ...base };
  const because = checks.map((c) => c.because).filter(Boolean);
  return { disposition: null, ...base, reason: FIRST.find((r) => because.includes(r)) ?? 'PARTIAL' };
}

// ------------------------------------------------------------------ the face: a sound static check, and a witness that replays

/** The keywords the runtime validator (schema.js validate) enforces, and those it reads as annotations. It lets any other pass, so none is ever taken as proved. */
const ENFORCED = ['type', 'const', 'enum', 'minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'minItems', 'maxItems', 'uniqueItems', 'items', 'contains',
  'required', 'properties', 'additionalProperties', 'minProperties', 'maxProperties', 'allOf', 'anyOf', 'oneOf', 'not', 'if', 'then', 'else', '$ref', '$defs', 'definitions'];
const ANNOTATIONS = ['$schema', '$id', '$comment', '$anchor', 'title', 'description', 'examples', 'default', 'deprecated', 'readOnly', 'writeOnly'];
const READ = [...ENFORCED, ...ANNOTATIONS];
/** Every JSON type a schema with no type admits; number holds the integers. */
const ALL = ['null', 'boolean', 'object', 'array', 'number', 'string'];
/** The bound each search states: the runs a face's witness search may make, the inputs a decision's may try. */
export const BOUND = { face: 400, decision: 256, schedules: 5000 };
/** A field the input leaves out: the request carries null in its place. */
const ABSENT = Symbol('absent');

/** A schema with its local $ref resolved against its root; the keywords beside a $ref kept, as allOf. Unresolvable: undefined. @param {any} s @param {any} root @param {number} [n] @returns {any} */
function resolvedIn(s, root, n = 0) {
  if (s === true || s == null) return {};
  if (s === false || typeof s !== 'object' || !s.$ref) return s;
  const [file, frag] = String(s.$ref).split('#');
  if (file || n > 16) return undefined;
  const t = String(frag ?? '').replace(/^\//, '').split('/').filter(Boolean).reduce((/** @type {any} */ a, k) => (a == null ? a : a[k.replace(/~1/g, '/').replace(/~0/g, '~')]), root);
  const inner = t === undefined ? undefined : resolvedIn(t, root, n + 1);
  if (inner === undefined) return undefined;
  const { $ref: _, ...rest } = s;
  return Object.keys(rest).length ? { ...rest, allOf: [...(rest.allOf ?? []), inner] } : inner;
}
/** A schema with its root's definitions beside it, so a local $ref resolves when it is validated on its own. @param {any} s @param {any} root */
const withDefs = (s, root) => (s && typeof s === 'object' && root && typeof root === 'object' ? { ...s, ...(root.$defs ? { $defs: root.$defs } : {}), ...(root.definitions ? { definitions: root.definitions } : {}) } : s);
/** A schema that constrains nothing. @param {any} s */
const trivial = (s) => s === true || s == null || (typeof s === 'object' && Object.keys(s).every((k) => ANNOTATIONS.includes(k)));

/**
 * Whether every value S admits is one T admits: shown structurally, keyword by keyword, as the validator judges them. It answers true
 * only when it can show it; a keyword it doesn't follow, or a part it can't show, answers false, never true.
 * @param {any} S @param {any} T @param {any} rs S's root @param {any} rt T's root @param {number} [depth] @returns {boolean}
 */
export function implies(S, T, rs, rt, depth = 0) {
  if (depth > 12) return false;
  const s = resolvedIn(S, rs), t = resolvedIn(T, rt);
  if (s === undefined || t === undefined) return false;
  if (s === false) return true;
  if (t === false) return false;
  if (Object.keys(t).some((k) => !READ.includes(k))) return false;
  if (['oneOf', 'not', 'if', 'then', 'else', 'contains'].some((k) => k in t)) return false;
  if (t.allOf && !t.allOf.every((/** @type {any} */ x) => implies(s, x, rs, rt, depth + 1))) return false;
  if (t.anyOf && !t.anyOf.some((/** @type {any} */ x) => implies(s, x, rs, rt, depth + 1))) return false;
  const { allOf: _a, anyOf: _b, $defs: _c, definitions: _d, ...core } = t;
  return within(s, core, rs, rt, depth);
}
/** @param {any} s @param {any} t T with no combinator @param {any} rs @param {any} rt @param {number} depth @returns {boolean} */
function within(s, t, rs, rt, depth) {
  // S lies within each of its parts, and within the union of its alternatives.
  const part = (/** @type {any} */ x) => { const r = resolvedIn(x, rs); return r === false ? true : r === undefined ? false : within(r, t, rs, rt, depth + 1); };
  if (s.allOf?.some(part)) return true;
  if ((s.anyOf ?? s.oneOf)?.every(part)) return true;
  // A finite S: each of its values, judged by the validator itself, where it judges every keyword T holds.
  const finite = s.const !== undefined ? [s.const] : Array.isArray(s.enum) ? s.enum : null;
  if (finite) return !keywordsOutside(t, READ).length && !JSON.stringify(t).includes('"$ref"') && finite.every((v) => !validate(t, v).length);
  const types = s.type ? [].concat(s.type) : ALL;
  return types.every((ty) => typeWithin(ty, s, t, rs, rt, depth));
}
/** @param {string} ty @param {any} s @param {any} t @param {any} rs @param {any} rt @param {number} depth @returns {boolean} */
function typeWithin(ty, s, t, rs, rt, depth) {
  if (t.type) { const tt = /** @type {string[]} */ ([].concat(t.type)); if (!tt.includes(ty) && !(ty === 'integer' && tt.includes('number'))) return false; }
  if (t.const !== undefined || t.enum) {
    const vs = ty === 'null' ? [null] : ty === 'boolean' ? [true, false] : null;
    return !!vs && vs.every((v) => !validate(t, v).length);
  }
  if (ty === 'string') return (t.minLength == null || (s.minLength ?? 0) >= t.minLength) && (t.maxLength == null || (s.maxLength != null && s.maxLength <= t.maxLength)) && (t.pattern == null || s.pattern === t.pattern);
  if (ty === 'number' || ty === 'integer') return (t.minimum == null || (s.minimum != null && s.minimum >= t.minimum)) && (t.maximum == null || (s.maximum != null && s.maximum <= t.maximum));
  if (ty === 'array') {
    if (t.minItems != null && (s.minItems ?? 0) < t.minItems) return false;
    if (t.maxItems != null && !(s.maxItems != null && s.maxItems <= t.maxItems)) return false;
    if (t.uniqueItems && !(s.uniqueItems || (s.maxItems != null && s.maxItems <= 1))) return false;
    return !(t.items && typeof t.items === 'object') || implies(s.items && typeof s.items === 'object' ? s.items : true, t.items, rs, rt, depth + 1);
  }
  if (ty === 'object') {
    const sp = s.properties ?? {}, tp = t.properties ?? {}, req = s.required ?? [], sap = s.additionalProperties, tap = t.additionalProperties;
    const member = (/** @type {string} */ k) => (Object.hasOwn(sp, k) ? sp[k] : sap === false ? false : sap && typeof sap === 'object' ? sap : true);
    if ((t.required ?? []).some((/** @type {string} */ k) => !req.includes(k))) return false;
    if (Object.keys(tp).some((k) => !implies(member(k), tp[k], rs, rt, depth + 1))) return false;
    if (tap === false && (sap !== false || Object.keys(sp).some((k) => !Object.hasOwn(tp, k)))) return false;
    if (tap && typeof tap === 'object' && (Object.keys(sp).some((k) => !Object.hasOwn(tp, k) && !implies(sp[k], tap, rs, rt, depth + 1))
      || (sap !== false && !implies(sap && typeof sap === 'object' ? sap : true, tap, rs, rt, depth + 1)))) return false;
    if (t.minProperties != null && new Set(req).size < t.minProperties) return false;
    if (t.maxProperties != null && !(sap === false && Object.keys(sp).length <= t.maxProperties)) return false;
  }
  return true;
}

/**
 * What a request field can hold, as the input contract says: a literal its own value; a path to an input (no step before it writing the
 * same name) the input's schema there, and null where the input may leave it out. Anything else is unread: null.
 * @param {any} src @param {any} st @param {any} v @returns {{ segs: string[], alts: any[] } | null}
 */
function sourceOfField(src, st, v) {
  if (v?.op === 'literal') return { segs: [], alts: [{ schema: { const: v.value ?? null }, root: {} }] };
  if (v?.op !== 'path' || v.from || src.carries || st.each) return null;
  const segs = String(v.path ?? '').split('.').filter(Boolean), g = src.given.find((/** @type {any} */ x) => x.name === segs[0]);
  if (!g || src.steps.slice(0, src.steps.indexOf(st)).some((/** @type {any} */ y) => String(y.name).split('.')[0] === segs[0])) return null;
  const root = takesOf({ given: [g] }).properties[g.name];
  let s = root, absent = g.required === false;
  for (const seg of segs.slice(1)) {
    const r = resolvedIn(s, root);
    // Only a member of what is surely an object is read by its name: anything else might answer for it (a string's length).
    const ts = r && r.type ? /** @type {string[]} */ ([].concat(r.type)) : [];
    if (!r || r.allOf || r.anyOf || r.oneOf || !ts.length || ts.some((t) => t !== 'object' && t !== 'null')) return null;
    if (ts.includes('null')) absent = true;
    if (r.properties && Object.hasOwn(r.properties, seg)) { absent ||= !(r.required ?? []).includes(seg); s = r.properties[seg]; }
    else { absent = true; s = r.additionalProperties === false ? false : r.additionalProperties && typeof r.additionalProperties === 'object' ? r.additionalProperties : true; }
  }
  return { segs, alts: [...(s === false ? [] : [{ schema: s, root }]), ...(absent ? [ABSENT] : [])] };
}

/**
 * Values to try for a schema, toward where another refuses them: its edges, and the target's (one under a minimum, one over a maximum,
 * one beside an enum). Whether each lies within the source is the validator's to say, after.
 * @param {any} S @param {any} T @param {any} root S's root @param {number} [depth] @returns {any[]}
 */
function samplesOf(S, T, root, depth = 0) {
  const s = resolvedIn(S, root) ?? {}, t = T && typeof T === 'object' ? T : {};
  if (s === false) return [];
  if (s.const !== undefined) return [s.const];
  if (Array.isArray(s.enum)) return [...s.enum];
  /** @type {any[]} */ const out = [];
  for (const x of [...(s.anyOf ?? []), ...(s.oneOf ?? []), ...(s.allOf ?? [])]) out.push(...samplesOf(x, T, root, depth + 1));
  const near = (/** @type {any} */ n, /** @type {number} */ d) => (n == null ? [] : [n + d]);
  for (const ty of s.type ? /** @type {string[]} */ ([].concat(s.type)) : [...ALL, 'integer']) {
    if (ty === 'null') out.push(null);
    else if (ty === 'boolean') out.push(true, false);
    else if (ty === 'string') {
      const lo = s.minLength ?? 0, hi = s.maxLength ?? lo + 8;
      for (const n of new Set([lo, lo + 1, hi, ...near(t.minLength, -1), ...near(t.maxLength, 1)])) if (n >= lo && n <= hi) out.push('a'.repeat(n), 'Z'.repeat(n), '0'.repeat(n));
      out.push('', ' ', 'a', 'A', '0', 'abc', 'a b');
      if (typeof t.const === 'string') out.push(`${t.const}x`);
      if (Array.isArray(t.enum)) out.push(...t.enum.filter((/** @type {any} */ x) => typeof x === 'string').map((/** @type {string} */ x) => `${x}x`), 'x');
    } else if (ty === 'integer' || ty === 'number') {
      out.push(0, 1, -1, 2, ...near(s.minimum, 0), ...near(s.maximum, 0), ...near(t.minimum, -1), ...near(t.maximum, 1));
      if (ty === 'number') out.push(0.5, -0.5, 1.5, ...near(t.minimum, -0.5), ...near(t.maximum, 0.5), ...near(s.minimum, 0.5));
      if (Array.isArray(t.enum)) out.push(...t.enum.filter((/** @type {any} */ x) => typeof x === 'number').map((/** @type {number} */ x) => x + 1));
    } else if (ty === 'array') {
      if (depth > 2) { out.push([]); continue; }
      const items = samplesOf(s.items && typeof s.items === 'object' ? s.items : true, t.items && typeof t.items === 'object' ? t.items : true, root, depth + 1).slice(0, 12);
      const good = items.filter((x) => !validate(withDefs(s.items && typeof s.items === 'object' ? s.items : true, root), x).length);
      const lo = s.minItems ?? 0, hi = s.maxItems ?? lo + 3, first = good[0];
      out.push([]);
      for (const x of items) out.push(Array.from({ length: Math.max(1, lo) }, (_, i) => (i === 0 ? x : good[i % Math.max(1, good.length)] ?? x)));
      if (first !== undefined) for (const n of new Set([lo, hi, ...near(t.minItems, -1), ...near(t.maxItems, 1)])) if (n >= lo && n <= hi) out.push(Array.from({ length: n }, (_, i) => good[i % good.length]));
      if (first !== undefined && hi >= 2) out.push([first, first]);
    } else if (ty === 'object') {
      if (depth > 2) { out.push({}); continue; }
      const props = s.properties ?? {}, req = /** @type {string[]} */ (s.required ?? []), tp = t.properties ?? {};
      const one = (/** @type {string} */ k) => samplesOf(props[k] ?? true, tp[k] ?? true, root, depth + 1).find((x) => !validate(withDefs(props[k] ?? true, root), x).length);
      const base = Object.fromEntries(req.map((k) => [k, one(k)]).filter(([, x]) => x !== undefined));
      out.push(base, {});
      for (const k of Object.keys(props)) for (const x of samplesOf(props[k], tp[k] ?? true, root, depth + 1).slice(0, 10)) out.push({ ...base, [k]: x });
      for (const k of Object.keys(tp)) { const { [k]: _, ...rest } = base; out.push(rest); if (!Object.hasOwn(props, k)) for (const x of samplesOf(true, tp[k], {}, depth + 1).slice(0, 6)) out.push({ ...base, [k]: x }); }
      if (s.additionalProperties !== false) out.push({ ...base, extra: 'x' });
    }
  }
  const seen = new Set();
  return out.filter((x) => { const k = JSON.stringify(x); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** The input with one value put at a path, or left out there. @param {any} given @param {string[]} segs @param {any} value */
function edited(given, segs, value) {
  const out = structuredClone(given ?? {});
  let at = out;
  for (const k of segs.slice(0, -1)) { if (!at[k] || typeof at[k] !== 'object' || Array.isArray(at[k])) at[k] = {}; at = at[k]; }
  if (value === ABSENT) delete at[segs[segs.length - 1]]; else at[segs[segs.length - 1]] = structuredClone(value);
  return out;
}
/** One input the circuit's contract admits, made from it: each input it requires, at the first value its schema admits. @param {any} src */
function madeInput(src) {
  const takes = takesOf(src), given = /** @type {any} */ ({});
  for (const g of src.given) {
    if (g.required === false) continue;
    const schema = takes.properties[g.name], v = samplesOf(schema, true, schema).find((x) => !validate(withDefs(schema, schema), x).length);
    if (v === undefined) return null;
    given[g.name] = v;
  }
  return validate(takes, given).length ? null : given;
}
/** The inputs a witness starts from: each example's the circuit's contract admits, with its answers; one made from the contract, with each example's answers and none. @param {any} src @param {any} world */
function basesOf(src, world) {
  const takes = takesOf(src), examples = (world.examples ?? []).filter((/** @type {any} */ e) => !e.circuit && !e.reason && e.given && typeof e.given === 'object' && !validate(takes, e.given).length);
  const made = keywordsOutside(takes, READ).length ? null : madeInput(src);
  return [...examples.map((/** @type {any} */ e) => ({ given: e.given, answers: e.answers ?? {}, label: e.label ?? null })),
    ...(made ? [{ given: made, answers: {}, label: null }, ...examples.map((/** @type {any} */ e) => ({ given: made, answers: e.answers ?? {}, label: null }))] : [])];
}
/** A run of a circuit on an input, as Fixtures runs one. @param {any} D @param {any} world @param {any} src @param {any} given @param {any} answers */
const runIn = (D, world, src, given, answers) => fixtureRunOf(src, { label: 'witness', given, answers }, { world: world.sources, kernels: D.cm.kernels, kernel: world.kernel });
/** What a caught run says, in a line. @param {any} caught */
const errorOf = (caught) => (caught?.errors ?? []).map((/** @type {any} */ e) => `${e.at || '/'} ${e.message}`).join('; ');

/**
 * The face of one call: the request it composes, decided against its provider's request contract for every input the circuit admits.
 * PROVED only when every field is shown within what the contract takes, nothing it requires is left out, and nothing it forbids is
 * passed. Otherwise an input the circuit admits is searched for (edges of the input's schema toward the contract's), each run as Fixtures
 * runs it: a COUNTEREXAMPLE only when one is caught at this request, kept as its witness. None found: nothing is claimed, and the reason says
 * whether the step's own guard skipped the call, no run reached it, or the check can't decide it.
 * @param {any} D @param {any} world @param {any} src @param {any} ob @param {any} C
 */
function faceOf(D, world, src, ob, C) {
  const st = src.steps.find((/** @type {any} */ y) => y.name === ob.step), req = (src.providers ?? []).find((/** @type {any} */ p) => p.id === ob.provider)?.request;
  const none = { passed: [], missing: [], wrong: [], extra: [], unread: [], contract: req ?? null };
  // A request composed as anything but its fields (a path, a merge, one per item) can't be decided field by field.
  if (!st?.expression?.fields) return { disposition: null, ...none, composed: true, reason: 'COMPOSED' };
  const fields = st.expression.fields, top = req ? resolvedIn(req, req) : null, tp = top?.properties ?? {}, tap = top?.additionalProperties;
  const wants = (/** @type {string} */ k) => (Object.hasOwn(tp, k) ? tp[k] : tap === false ? false : tap && typeof tap === 'object' ? tap : true);
  /** @type {Map<any, any>} */ const reading = new Map();
  const passed = Object.entries(fields).map(([k, v]) => {
    const r = sourceOfField(src, st, v), w = wants(k);
    const p = { field: k, from: /** @type {any} */ (v)?.path ?? null, type: r ? r.alts.map((a) => (a === ABSENT ? 'null' : a.schema?.const !== undefined ? JSON.stringify(a.schema.const) : [].concat(resolvedIn(a.schema, a.root)?.type ?? 'any').join('|'))).join('|') : null, wants: w && typeof w === 'object' ? [].concat(resolvedIn(w, req)?.type ?? (w.enum ? 'enum' : 'any')).join('|') : null };
    reading.set(p, r);
    return p;
  });
  // A provider the verifier knows, declared with no request contract, admits every request: its face holds vacuously. One whose contract
  // it never read is unknown, not empty: nothing is claimed.
  if (!req) return D.providers.providers.some((/** @type {any} */ p) => p.id === ob.provider) ? { disposition: C.holds, ...none, passed, vacuous: true } : { disposition: null, ...none, passed, unknown: true, reason: 'CONTRACT_UNREAD' };
  const missing = (top?.required ?? []).filter((/** @type {string} */ k) => !Object.hasOwn(fields, k));
  const extra = tap === false ? Object.keys(fields).filter((k) => !Object.hasOwn(tp, k)) : [];
  const unread = passed.filter((p) => !reading.get(p) && !extra.includes(p.field) && !trivial(wants(p.field)));
  const shown = (/** @type {any} */ p) => reading.get(p).alts.every((/** @type {any} */ a) => (a === ABSENT ? implies({ type: 'null' }, wants(p.field), {}, req) : implies(a.schema, wants(p.field), a.root, req)));
  const open = passed.filter((p) => reading.get(p) && !extra.includes(p.field) && !shown(p));
  const n = Object.keys(fields).length;
  const whole = !!top && Object.keys(top).every((k) => READ.includes(k)) && (!top.type || [].concat(top.type).includes(/** @type {never} */ ('object')))
    && !['allOf', 'anyOf', 'oneOf', 'not', 'if', 'then', 'else', 'const', 'enum'].some((k) => k in top) && (top.minProperties == null || n >= top.minProperties) && (top.maxProperties == null || n <= top.maxProperties);
  const facts = { passed, missing, extra, unread, contract: req };
  if (!missing.length && !extra.length && !open.length && !unread.length && whole) return { disposition: C.holds, ...facts, wrong: [] };
  // The edits to try: for each field not shown, the source's values toward the contract's edge, those the contract refuses first.
  /** @type {{ field: string, segs: string[], value: any }[]} */ const edits = [];
  // Every input that reaches the call breaks it: a field it requires left out, one it forbids passed, a literal it refuses.
  let always = missing.length > 0 || extra.length > 0;
  for (const p of open) {
    const r = reading.get(p), w = withDefs(wants(p.field), req);
    for (const a of r.alts) {
      if (a === ABSENT) { if (validate(w, null).length) edits.push({ field: p.field, segs: r.segs, value: ABSENT }); continue; }
      const bad = samplesOf(a.schema, wants(p.field), a.root).filter((x) => validate(w, x).length);
      if (!r.segs.length) always ||= bad.length > 0;
      else for (const x of bad) edits.push({ field: p.field, segs: r.segs, value: x });
    }
  }
  const refuses = always || edits.length > 0;
  const takes = takesOf(src), decidable = !keywordsOutside(takes, READ).length, bases = basesOf(src, world);
  let tried = 0, guarded = false;
  for (const e of [null, ...edits]) for (const b of bases) {
    if (tried >= BOUND.face) break;
    const given = e ? edited(b.given, e.segs, e.value) : b.given;
    // An input the circuit's own contract refuses is never a witness.
    if (e && (!decidable || validate(takes, given).length)) continue;
    tried++;
    const r = runIn(D, world, src, given, b.answers), y = r.steps.find((/** @type {any} */ z) => z.name === st.name);
    // The step's guard skipped the call for an input that would break it.
    if (y?.skipped && (e || always)) guarded = true;
    if (r.caught?.side === 'request' && r.caught.step === st.name) {
      const at = new Set(r.caught.errors.map((/** @type {any} */ x) => String(x.at).split('/')[1]).filter(Boolean));
      const witness = { given, answers: b.answers, step: st.name, error: errorOf(r.caught), example: e ? null : b.label, ...(e ? { edit: { field: e.field, path: e.segs.join('.'), ...(e.value === ABSENT ? { absent: true } : { value: e.value }) } } : {}) };
      return { disposition: C.fails, ...facts, wrong: passed.filter((p) => at.has(p.field) && !extra.includes(p.field)), witness, tried };
    }
  }
  const reason = !refuses ? 'UNDECIDED' : guarded ? 'GUARDED' : 'WITNESS_NOT_REPLAYED';
  return { disposition: null, ...facts, wrong: [], reason, tried, bound: BOUND.face };
}

// ------------------------------------------------------------------ exclusive outcomes: a counterexample only with an input that reaches it

/** Every literal a source compares or selects with: the values an input is most likely to take a branch on. @param {any} src @returns {any[]} */
function literalsOf(src) {
  /** @type {any[]} */ const out = [];
  const walk = (/** @type {any} */ x) => {
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (!x || typeof x !== 'object') return;
    if (x.op === 'literal' && x.value !== null && typeof x.value !== 'object') out.push(x.value, ...(typeof x.value === 'number' ? [x.value + 1, x.value - 1] : []));
    Object.values(x).forEach(walk);
  };
  walk([src.steps, src.outcomes]);
  return [...new Set(out)];
}
/**
 * The outcomes, decided: they select on one value step, each on its own literal. PROVED when the guards are distinct and cover every literal
 * the decision can end at. Otherwise inputs are tried within a stated bound (each input at its examples' values, the source's literals and
 * its schema's edges, with the examples' answers): a COUNTEREXAMPLE only when a run ends the decision at a value no outcome selects, or two
 * do. None reaches one: nothing is claimed, unreached within the bound, or undecided where the decision reads what it can't follow.
 * @param {any} D @param {any} world @param {any} src @param {any} C
 */
function exclusiveOf(D, world, src, C) {
  const on = selectedBy(src), guards = src.outcomes.map((/** @type {any} */ o) => o.when.right?.value ?? null);
  const decide = src.steps.find((/** @type {any} */ y) => y.name === on && !y.provider && !y.runs && !y.statement);
  const leaves = [...new Set(literalLeaves(decide?.expression, D.obligations.predicates ?? []))];
  const distinct = new Set(guards).size === guards.length, covered = leaves.every((v) => guards.includes(v)), unknown = !leaves.length || leaves.includes(undefined);
  const facts = { on, guards, leaves, distinct, covered, unknown };
  if (on && distinct && covered && !unknown) return { disposition: C.holds, ...facts };
  const twice = guards.filter((/** @type {any} */ g, /** @type {number} */ i) => guards.indexOf(g) !== i);
  const takes = takesOf(src), decidable = !keywordsOutside(takes, READ).length, lits = literalsOf(src), examples = (world.examples ?? []).filter((/** @type {any} */ e) => !e.circuit && !e.reason);
  const answers = [...new Map([...examples.map((/** @type {any} */ e) => e.answers ?? {}), {}].map((a) => [canonical(a), a])).values()];
  const each = src.given.map((/** @type {any} */ g) => {
    const schema = takes.properties[g.name], ok = (/** @type {any} */ v) => !validate(withDefs(schema, schema), v).length;
    const vs = [...examples.map((/** @type {any} */ e) => e.given?.[g.name]).filter((/** @type {any} */ v) => v !== undefined), ...lits.filter(ok), ...(decidable ? samplesOf(schema, true, schema).filter(ok) : [])];
    return { name: g.name, values: [...new Map(vs.map((v) => [canonical(v), v])).values(), ...(g.required === false ? [ABSENT] : [])] };
  }).filter((/** @type {any} */ x) => x.values.length);
  const k = Math.max(1, Math.floor(BOUND.decision ** (1 / Math.max(1, each.length))));
  /** @type {any[]} */ let inputs = [{}];
  for (const g of each) inputs = inputs.flatMap((p) => g.values.slice(0, k).map((/** @type {any} */ v) => (v === ABSENT ? p : { ...p, [g.name]: v })));
  inputs = inputs.slice(0, BOUND.decision);
  const bound = { inputs: inputs.length, answers: answers.length };
  if (on) for (const given of inputs) for (const a of answers) {
    const r = runIn(D, world, src, given, a), y = r.steps.find((/** @type {any} */ z) => z.name === on);
    if (r.caught || !y || y.skipped || !('value' in y)) continue;
    if (!guards.includes(y.value) || twice.includes(y.value)) return { disposition: C.fails, ...facts, witness: { given, answers: a, value: y.value, outcome: r.outcome }, bound };
  }
  return { disposition: null, ...facts, reason: unknown ? 'UNDECIDED' : 'UNREACHED_IN_BOUND', bound };
}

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

/** Whether a property holds at a point only by a branch that is the literal `true`: its `if`s followed as the point takes them. @param {any} x @param {any} scope @returns {boolean} */
function vacuousAt(x, scope) {
  if (x?.op === 'if') return vacuousAt(evaluate({ op: 'if', when: x.when, then: lit(true), else: lit(false) }, scope) === true ? x.then : x.else, scope);
  return x?.op === 'literal' && x.value === true;
}

/**
 * Every value a contract admits, where that is finite: a const, an enum, a boolean, null, a bounded integer, or a union of them, each kept
 * only if the whole schema admits it. Anything else: null, and nothing over it is complete. @param {any} s @param {any} root @param {number} [n] @returns {any[] | null}
 */
function admittedOf(s, root, n = 0) {
  const r = resolvedIn(s, root);
  if (r === false) return [];
  if (!r || typeof r !== 'object' || n > 8) return null;
  /** @type {any[] | null} */ let vs = null;
  if ('const' in r) vs = [r.const];
  else if (Array.isArray(r.enum)) vs = r.enum;
  else if (r.anyOf || r.oneOf) {
    const parts = (r.anyOf ?? r.oneOf).map((/** @type {any} */ x) => admittedOf(x, root, n + 1));
    if (parts.some((/** @type {any} */ p) => !p)) return null;
    vs = parts.flat();
  } else {
    const types = Array.isArray(r.type) ? r.type : r.type ? [r.type] : [];
    if (!types.length) return null;
    vs = [];
    for (const t of types) {
      if (t === 'boolean') vs.push(true, false);
      else if (t === 'null') vs.push(null);
      else if (t === 'integer' && Number.isFinite(r.minimum) && Number.isFinite(r.maximum) && r.maximum - r.minimum <= BOUND.decision) for (let i = Math.ceil(r.minimum); i <= r.maximum; i++) vs.push(i);
      else return null;
    }
  }
  const whole = withDefs(r, root), seen = new Set();
  return vs.filter((v) => !validate(whole, v).length && !seen.has(canonical(v)) && seen.add(canonical(v)));
}

/**
 * Whether a bounded domain is every point its contracts admit, so that holding at each is holding for all: no `where` narrows it; each
 * field holds every value its contract admits (the source's input, the answer contract of the step it is read into, or each variant
 * the root can enter), and the field's absence where the contract lets it be absent; every other input is fixed by the domain, and
 * every other member of an answer it fills is a field too. Inputs the domain fixes are its scope (`fixed`), said with the result.
 * @param {any} dom @param {any} ob @param {any} world @returns {boolean}
 */
function completeOf(dom, ob, world) {
  if (dom.where) return false;
  // Exhaustive over a declaration only where its reading of every route is exact on what the contract admits.
  if (world.declaration && Object.values(world.declaration.sql ?? {}).some((/** @type {any} */ x) => x.exact !== true)) return false;
  const src = world.sources[world.root], takes = takesOf(src), fields = dom.fields ?? {};
  if (Object.keys(takes.properties ?? {}).some((k) => !(k in fields) && !(k in (dom.given ?? {})))) return false;
  const answerOf = () => src.providers?.find((/** @type {any} */ p) => p.id === src.steps.find((/** @type {any} */ y) => y.name === ob.reads)?.provider)?.answer ?? null;
  for (const [k, f] of Object.entries(fields)) {
    const F = /** @type {any} */ (f);
    const values = (F.values ?? Array.from({ length: F.to - F.from + 1 }, (_, i) => F.from + i)).map((/** @type {any} */ v) => ('absent' in dom && v === dom.absent ? ABSENT : v));
    /** @type {any[] | null} */ let admitted = null;
    if (ob.enter === k) admitted = (world.transitions ?? []).filter((/** @type {any} */ t) => t.from === world.root).map((/** @type {any} */ t) => t.variant);
    else if (F.into === 'input') {
      admitted = takes.properties?.[k] ? admittedOf(takes.properties[k], takes.properties[k]) : null;
      if (admitted && !(takes.required ?? []).includes(k)) admitted.push(ABSENT);
    } else if (F.into === 'answer') {
      const A = answerOf(), S = A ? resolvedIn(A, A) : null;
      if (!S || S.additionalProperties !== false || Object.keys(S.properties ?? {}).some((p) => !(p in fields))) return false;
      admitted = S.properties?.[k] ? admittedOf(S.properties[k], A) : null;
      if (admitted && !(S.required ?? []).includes(k)) admitted.push(ABSENT);
    }
    if (!admitted?.length) return false;
    const has = new Set(values.map((/** @type {any} */ v) => (v === ABSENT ? 'absent' : canonical(v))));
    if (!admitted.every((v) => has.has(v === ABSENT ? 'absent' : canonical(v)))) return false;
  }
  return Object.keys(fields).length > 0;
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
  // A budget on the schedules walked; every distinct state of the store and the instances, counted once.
  const budget = spec.budget ?? BOUND.schedules, seen = new Set();
  let exceeded = false;
  /** @param {any[]} insts @param {any} state @param {any[]} order */
  const walk = (insts, state, order) => {
    if (schedules.length >= budget) { exceeded = true; return; }
    seen.add(canonical([state, insts.map((i) => [i.id, i.answers, i.sent, !!i.done])]));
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
  return { schedules: schedules.map((sc) => ({ ...sc, serial: serial.includes(sc) })), serialStates: serial.map((sc) => sc.state), store: init, exceeded, budget, states: seen.size };
}
