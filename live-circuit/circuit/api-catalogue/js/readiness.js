// @ts-check
/**
 * Prepublication verification of a consumer's design, as one pure model over D.readiness (in the page, what js/readiness-of.js projects from
 * data/readiness.json and the catalogue as read; in the scene replays, the design's records, kept in the tests): the stages are the steps of the process's own
 * capability (its SEJ, data/sej, drawn as the view's spine), in its order. Each stage is computed here and nowhere else:
 *
 *   objective    each of the consumer's scenes as acceptance the catalogue can observe: its acceptance circuit,
 *                written as SEJ and created from it, the records its expectations read, its controlled fixture and its ties.
 *   graph        every capability, provider, kernel profile and contract the acceptance reaches, followed through each declaration it calls,
 *                each where it is declared (the store at the basis, a staged draft, the change set's SEJ, a proposed kernel profile, a provider
 *                a declaration names) or missing; a missing one is added to the change set from the SEJ kept for it.
 *   composition  the store at the basis with the change set over it, apart from the active catalogue: its digest, and what declaration
 *                validation finds (a name an expression reads that nothing binds; a provider nothing declares).
 *   scenarios    every acceptance run on that composition, through a kernel, with recorded provider answers and each declaration the
 *                composition holds as SEJ executed, never mocked; each tie read off the run by frontend kernel's tiesOfRun, its expected end
 *                independent of what it checks or a verification gap.
 *   report       which objectives pass, fail or remain unverified, at each level, beside what the basis alone gives.
 *   publication  the change set as one request and one generation through the publishing model (js/publishing.js), its activation planned by
 *                dependency and reusing the basis's evidence, then the end-to-end ties exercised on the real integrations.
 *
 * An objective with no fixture (the page ships no recorded answer) runs nothing here: it stands unverified, its ties not reached.
 *
 * Pure: the view (js/readiness-draw.js) draws from it, scenes.test.mjs and readiness.test.mjs hold it.
 */
import { applySejEdits, circuitDocOfSej, fixtureRunOf, readsOf } from '../../sej/js/from-sej.js';
import { canonical } from '../../sej/js/declaration.js';
import { tiesOfRun } from '../../agent/js/ties.js';
import { sha256 } from './sha256.js';
import * as PB from './publishing.js';

const enc = new TextEncoder();
/** @param {any} v */
const dig = (v) => `sha256:${sha256(typeof v === 'string' ? v : canonical(v))}`;

/** The process's own capability, its SEJ. @param {any} D */
export const spineOf = (D) => D.readySej[D.readiness.capability];
/** The stages, in the order its steps run. @param {any} D @returns {string[]} */
export const stagesOf = (D) => spineOf(D).steps.map((/** @type {any} */ s) => s.name);
/** The objectives, in the consumer's story order. @param {any} D */
export const objectivesOf = (D) => D.readiness.objectives;
/** One objective, by its scene. @param {any} D @param {string} id */
export const objectiveOf = (D, id) => D.readiness.objectives.find((/** @type {any} */ o) => o.scene === id) ?? null;
/** The ids of the acceptance sources. @param {any} D */
const acceptanceIds = (D) => new Set(objectivesOf(D).map((/** @type {any} */ o) => o.acceptance));

/** The step of a source, by name. @param {any} src @param {string} name */
const stepOf = (src, name) => src.steps.find((/** @type {any} */ s) => s.name === name);
/** The edits that write each defect as it was drafted. @param {any} D */
const draftedEdits = (D) => D.readiness.defects.filter((/** @type {any} */ d) => D.readySej[d.source]).map((/** @type {any} */ d) => ({ source: d.source, step: { ...stepOf(D.readySej[d.source], d.step), expression: d.drafted } }));

/**
 * Where the process starts: the change set's SEJ as it was drafted (each defect written as it was), nothing translated, nothing resolved.
 * @param {any} D
 */
export function readinessOf(D) {
  /** @type {Record<string, any>} */
  const world = {};
  for (const id of D.readiness.changeSet.proposed) if (D.readySej[id]) world[id] = D.readySej[id];
  return { open: null, scene: null, tie: null, world: applySejEdits(world, draftedEdits(D)), translated: false, resolved: false, added: [], composed: false, ran: false, repaired: [], filled: [], reported: false, P: null, receipts: [], exercised: false, last: null };
}

// ------------------------------------------------------------------ objective

/** Translate every scene: its acceptance source created from the SEJ kept for it, the circuit drawn from that. @param {any} Y @param {any} D */
export function translateOf(Y, D) {
  const edits = objectivesOf(D).filter((/** @type {any} */ o) => !Y.world[o.acceptance] && D.readySej[o.acceptance]).map((/** @type {any} */ o) => ({ source: o.acceptance, create: D.readySej[o.acceptance] }));
  return { ...Y, translated: true, world: applySejEdits(Y.world, edits), last: { before: Y.world, edits } };
}

/** The circuit a source draws, created from its SEJ. @param {any} D @param {any} src */
export const circuitOf = (D, src) => circuitDocOfSej(src, { derives: D.engine.sej.derives });

/** An objective's fixture (its given or its answers) with every record in place. @param {any} o @param {any} [v] */
const resolved = (o, v = o.fixture.answers) => {
  const put = (/** @type {any} */ v) => (Array.isArray(v) ? v.map(put) : v && typeof v === 'object' ? ('$record' in v && Object.keys(v).length === 1 ? o.values[v.$record] : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, put(x)]))) : v);
  return put(v);
};

/** The needs of the consumer a scene's beats rely on. @param {any} D @param {string} scene */
export const needsOfScene = (D, scene) => D.readiness.consumerNeeds.filter((/** @type {any} */ n) => n.beats.some((/** @type {string} */ b) => b.startsWith(`${scene}#`)));

// ------------------------------------------------------------------ graph

/** The store's capabilities at the basis. @param {any} D @returns {Set<string>} */
export const basisIds = (D) => new Set(PB.indexAt({ ...D, active: D.readyStore }, D.readiness.basis).map((/** @type {any} */ e) => e.id));
/** The kernels the composition runs on: the host's, with each kernel profile the change set proposes. @param {any} D @param {boolean} [proposed] */
export const kernelsOf = (D, proposed = true) => ({ ...D.engine.kernels, profiles: { ...D.engine.kernels.profiles, ...(proposed ? Object.fromEntries(Object.entries(D.readiness.kernels).map(([p, k]) => [p, { kernel: k }])) : {}) } });
/** The need a capability or provider serves. @param {any} D @param {string} id */
export const needOf = (D, id) => Object.entries(D.readiness.needs).find(([, ids]) => /** @type {string[]} */ (ids).includes(id))?.[0] ?? null;
/** The layer a need lands on. @param {any} D @param {string | null} need */
export const layerOf = (D, need) => { const n = D.readiness.consumerNeeds.find((/** @type {any} */ x) => x.id === need); return n ? D.readiness.layers[n.for] : null; };

/**
 * Every capability, provider and kernel profile the acceptance reaches, each where it is declared (the store first, then a staged draft, then
 * the change set's SEJ), followed through each declaration the change set holds as SEJ. One of the consumer's needs names a capability the
 * catalogue does not serve and the change set holds no SEJ for: it is unpublished, published on its own and never added here.
 * @param {any} D @param {any} Y
 * @returns {{ nodes: any[], edges: [string, string][], missing: string[], unpublished: string[], contracts: number }}
 */
export function graphOf(D, Y) {
  const store = basisIds(D), drafts = new Set(D.readiness.changeSet.drafts), acc = acceptanceIds(D);
  /** @type {Map<string, any>} */ const nodes = new Map();
  /** @type {[string, string][]} */ const edges = [];
  /** @param {string} id @param {any} src the declaration that calls it */
  const where = (id, src) => (store.has(id) ? 'active' : drafts.has(id) ? 'staged' : Y.world[id] && !acc.has(id) ? 'proposed' : D.readiness.kernels[id] ? 'kernel' : (src?.providers ?? []).some((/** @type {any} */ p) => p.id === id) ? 'external' : D.readySej[id] || !needOf(D, id) ? 'missing' : 'unpublished');
  const seen = new Set();
  /** @param {any} src */
  const walk = (src) => {
    if (seen.has(src.id)) return;
    seen.add(src.id);
    for (const s of src.steps) {
      const p = s.provider ?? s.runs;
      if (!p) continue;
      edges.push([src.id, p]);
      if (!nodes.has(p)) nodes.set(p, { id: p, status: where(p, src), need: needOf(D, p), by: [] });
      nodes.get(p).by.push(src.id);
      if (nodes.get(p).status === 'proposed') walk(Y.world[p]);
    }
  };
  for (const o of objectivesOf(D)) if (Y.world[o.acceptance]) walk(Y.world[o.acceptance]);
  // The consumer's own needs land in its integration, not in the catalogue: each stands as itself.
  for (const n of D.readiness.consumerNeeds.filter((/** @type {any} */ x) => layerOf(D, x.id) === 'consumer')) nodes.set(n.id, { id: n.id, status: 'consumer', need: n.id, by: [] });
  const all = [...nodes.values()].map((n) => ({ ...n, layer: layerOf(D, n.need) ?? (n.status === 'external' ? 'external' : 'catalogue') }));
  const contracts = [...seen].filter((id) => !acc.has(id)).reduce((a, id) => a + 1 + (Y.world[id]?.providers ?? []).length, 0);
  const at = (/** @type {string} */ s) => all.filter((n) => n.status === s).map((n) => n.id);
  return { nodes: all, edges, missing: at('missing'), unpublished: at('unpublished'), contracts };
}

/** Add what the graph found missing to the change set, each from the SEJ kept for it. @param {any} Y @param {any} D */
export function addMissingOf(Y, D) {
  const missing = graphOf(D, Y).missing.filter((id) => D.readySej[id]);
  const edits = missing.map((id) => ({ source: id, create: D.readySej[id] }));
  const world = applySejEdits(Y.world, edits);
  return { ...Y, resolved: !graphOf(D, { ...Y, world }).missing.length, added: [...Y.added, ...missing], world, last: edits.length ? { before: Y.world, edits } : Y.last };
}

// ------------------------------------------------------------------ composition

/** The store the process reads, at the basis: the publishing model's own inputs, from the store read at that generation. @param {any} D */
export const D93 = (D) => ({ ...D, rates: PB.ratesOf(D), active: D.readyStore, runs: D.readyRuns, staged: { drafts: draftsOf(D), carried: [] } });

/** A change-set declaration as the publisher takes it: its document, its digest and size, its fixtures, its outline. @param {any} D @param {any} src */
function sejDraft(D, src) {
  const text = canonical(src), cls = (/** @type {string} */ id) => src.outcomes.find((/** @type {any} */ o) => o.id === id)?.classification;
  return {
    id: src.id, of: null, document: src, digest: dig(text), bytes: enc.encode(text).length, route: null, outline: circuitOf(D, src),
    fixtures: (src.examples ?? []).map((/** @type {any} */ ex) => { const t = canonical(ex); return { digest: dig(t), bytes: enc.encode(t).length, outcome: ex.expect.outcome, proves: cls(ex.expect.outcome) === 'failure' ? 'refusal' : 'success', body: ex }; }),
    calls: src.steps.map((/** @type {any} */ s) => s.provider).filter((/** @type {any} */ p) => p && D.readySej[p]),
  };
}
/** Every declaration of the change set, as the publisher takes it (the staged drafts as staged, the SEJ as it is kept now). @param {any} D @param {any} [Y] */
export function draftsOf(D, Y = null) {
  const world = Y?.world ?? D.readySej, acc = acceptanceIds(D);
  const ids = Y ? Object.keys(Y.world) : D.readiness.changeSet.proposed, store = basisIds(D), staged = new Set(D.readiness.changeSet.drafts);
  return [...D.staged.drafts.filter((/** @type {any} */ d) => staged.has(d.id)), ...ids.filter((id) => world[id] && !acc.has(id) && !store.has(id) && !staged.has(id)).map((id) => sejDraft(D, world[id]))];
}

/**
 * What declaration validation finds in a source: a name an expression reads that no input, earlier step or binding gives; a call to a provider
 * nothing in the composition declares. @param {any} src @param {(p: string) => boolean} declared
 */
export function structuralOf(src, declared) {
  /** @type {{ source: string, step: string, rule: string, name: string }[]} */ const out = [];
  const bound = new Set([...(src.given ?? []).map((/** @type {any} */ g) => g.name), ...(src.named ?? []).map((/** @type {any} */ t) => t.id)]);
  for (const s of src.steps) {
    for (const x of [s.expression, s.when, s.each].filter(Boolean)) for (const n of readsOf(x, new Set(), bound)) if (!bound.has(n) && !(s.each && n === 'item')) out.push({ source: src.id, step: s.name, rule: 'unbound', name: n });
    const p = s.provider ?? s.runs;
    if (p && !declared(p) && !(src.providers ?? []).some((/** @type {any} */ x) => x.id === p)) out.push({ source: src.id, step: s.name, rule: 'undeclared', name: p });
    bound.add(s.name);
  }
  return out;
}

/** The isolated composition: the basis with the change set over it, its digest, and what validation finds. @param {any} D @param {any} Y */
export function compositionOf(D, Y) {
  const store = basisIds(D), acc = acceptanceIds(D), drafts = draftsOf(D, Y);
  const ids = new Set([...store, ...drafts.map((d) => d.id), ...Object.keys(D.readiness.kernels)]);
  const sources = Object.values(Y.world).filter((/** @type {any} */ s) => !acc.has(s.id) && !store.has(s.id));
  const findings = sources.flatMap((s) => structuralOf(s, (p) => ids.has(p)));
  const g = D.readyStore.generations.find((/** @type {any} */ x) => x.generation === D.readiness.basis);
  const digest = dig({ basis: g.digest, changes: drafts.map((d) => [d.id, d.digest]).sort(), kernels: D.readiness.kernels });
  return { basis: D.readiness.basis, catalog: g.digest, store: store.size, drafts, ids, findings, digest, bytes: drafts.reduce((a, d) => a + d.bytes + d.fixtures.reduce((b, /** @type {any} */ f) => b + f.bytes, 0), 0) };
}

/** Repair a defect: the step restored as data/sej keeps it. @param {any} Y @param {any} D @param {string} id */
export function repairOf(Y, D, id) {
  const d = D.readiness.defects.find((/** @type {any} */ x) => x.id === id);
  if (!d || !Y.world[d.source] || Y.repaired.includes(id)) return Y;
  const edits = [{ source: d.source, step: stepOf(D.readySej[d.source], d.step) }];
  return { ...Y, repaired: [...Y.repaired, id], world: applySejEdits(Y.world, edits), last: { before: Y.world, edits } };
}
/** Fill a gap: the tie's expected end read from its records again, as the objective's file keeps it. @param {any} Y @param {any} D @param {string} id */
export const fillOf = (Y, D, id) => (Y.filled.includes(id) ? Y : { ...Y, filled: [...Y.filled, id] });

// ------------------------------------------------------------------ scenarios

/**
 * A source as the composition runs it: each call to a declaration the composition holds as SEJ executed as that declaration (runs), every other
 * call left to its recorded answer. @param {any} src @param {Record<string, any>} world
 */
const execOf = (src, world) => ({ ...src, steps: src.steps.map((/** @type {any} */ s) => (s.provider && world[s.provider] ? { name: s.name, runs: s.provider, ...(s.expression ? { expression: s.expression } : {}), ...(s.when ? { when: s.when } : {}) } : s)) });

/**
 * One objective's acceptance, run on a composition: on the proposed one (the change set over the basis), or the basis alone. A call to what the
 * composition does not hold gets no answer, so the run stops there.
 * @param {any} D @param {any} Y @param {any} o @param {{ basisOnly?: boolean }} [opt]
 */
export function acceptanceRunOf(D, Y, o, opt = {}) {
  const acc = Y.world[o.acceptance] ?? D.readySej[o.acceptance], basis = !!opt.basisOnly;
  const accIds = acceptanceIds(D);
  /** @type {Record<string, any>} */
  const sej = basis ? {} : Object.fromEntries(Object.entries(Y.world).filter(([k]) => !accIds.has(k)));
  const world = Object.fromEntries(Object.entries(sej).map(([k, s]) => [k, execOf(s, sej)]));
  const store = basisIds(D), drafts = new Set(D.readiness.changeSet.drafts), kernels = new Set(Object.keys(D.readiness.kernels));
  const held = (/** @type {string} */ p, /** @type {any} */ src) => store.has(p) || (!basis && (drafts.has(p) || kernels.has(p))) || (src.providers ?? []).some((/** @type {any} */ x) => x.id === p);
  /** The answers a source's run gets on this composition. @param {any} src @param {any} answers @returns {any} */
  const keep = (src, answers) => Object.fromEntries(src.steps.flatMap((/** @type {any} */ s) => {
    const a = answers?.[s.name];
    if (a === undefined || !s.provider) return s.statement && a !== undefined ? [[s.name, a]] : [];
    if (world[s.provider]) return [[s.name, { answers: keep(sej[s.provider], a.answers), expect: a.expect }]];
    return held(s.provider, src) ? [[s.name, a]] : [];
  }));
  const fixture = { label: o.fixture.label, given: resolved(o, o.fixture.given), answers: keep(acc, resolved(o)), expect: o.fixture.expect };
  return fixtureRunOf(execOf(acc, world), fixture, { world, kernels: kernelsOf(D, !basis) });
}

/** What a tie's end reads of the run: each step's answer by its name, each call's request as calls.<step>. @param {any} src @param {any} x @returns {string[]} */
const stepsRead = (src, x) => { const names = src.steps.map((/** @type {any} */ s) => s.name); return readsOf(x, new Set(), new Set([...names, ...names.map((/** @type {string} */ n) => `calls.${n}`)])).filter((n) => names.includes(n.replace(/^calls\./, ''))); };

/**
 * Whether a tie's expected end is independent of what it checks: it reads only records, inputs, or the answer of a declaration other than the
 * one its observed end reads; and its observed end reads behavior, not only a recorded answer (that is the recording, checked against itself).
 * @param {any} D @param {any} src the acceptance @param {any} t @returns {null | 'same-step' | 'recorded'}
 */
export function gapOf(D, src, t) {
  const e = stepsRead(src, t.expected), o = stepsRead(src, t.observed);
  if (e.some((n) => o.includes(n))) return 'same-step';
  // A step behaves when the acceptance computes it, a declaration of the change set answers it, or what is read is the request a call formed.
  const behaves = (/** @type {string} */ n) => { if (n.startsWith('calls.')) return true; const s = stepOf(src, n); return !s.provider || !!D.readySej[s.provider]; };
  return t.level === 'behavior' && o.length && !o.some(behaves) ? 'recorded' : null;
}

/** An objective's ties as they stand: a gap not filled yet keeps its drafted expected end. @param {any} D @param {any} Y @param {any} o */
export const tiesOfObjective = (D, Y, o) => o.ties.map((/** @type {any} */ t) => { const g = D.readiness.gaps.find((/** @type {any} */ x) => x.objective === o.scene && x.tie === t.id); return g && !Y.filled.includes(g.id) ? { ...t, expected: t[g.drafted] } : t; });

/**
 * Each tie of an objective read off a run, with whether its expected end is independent. @param {any} D @param {any} Y @param {any} o @param {any} run
 * @param {{ live?: boolean }} [opt] on the run the activation exercises, end-to-end ties are read too
 */
export function tiesOn(D, Y, o, run, opt = {}) {
  const acc = Y.world[o.acceptance] ?? D.readySej[o.acceptance], ties = tiesOfObjective(D, Y, o);
  const K = kernelsOf(D);
  const r = tiesOfRun(acc, run, ties, o.values, { designated: (p) => K.profiles[p]?.kernel ?? null, board: o.scene });
  return ties.map((/** @type {any} */ t, /** @type {number} */ i) => ({ ...t, n: i + 1, ...r[t.id], gap: gapOf(D, acc, t), pending: t.level === 'end-to-end' && !opt.live }));
}

/**
 * Where an objective stands (kept per composition, so a screen drawn again runs nothing again): unverified until its acceptance runs; failing when the run stops or a behavior tie misses, waits or is a gap;
 * passing in isolation with its end-to-end ties pending; ready once those hold on the real integrations.
 * @param {any} D @param {any} Y @param {any} o @param {{ basisOnly?: boolean, live?: boolean }} [opt]
 */
/** @type {WeakMap<object, Map<string, any>>} */
const standings = new WeakMap();
export function standingOf(D, Y, o, opt = {}) {
  if (!o.fixture) return { state: 'unverified', run: null, ties: o.ties.map((/** @type {any} */ t, /** @type {number} */ i) => ({ ...t, n: i + 1, reached: false, pending: t.level === 'end-to-end', gap: gapOf(D, Y.world[o.acceptance] ?? D.readySej[o.acceptance], t) })) };
  if (!Y.ran && !opt.basisOnly) return { state: 'unverified', run: null, ties: [] };
  // A run depends only on the SEJ the composition holds, the gaps filled and whether it is the activation's: kept by those.
  const on = opt.basisOnly ? D.readiness : Y.world, key = [o.scene, !!opt.basisOnly, !!opt.live, Y.filled.join()].join('|');
  if (!standings.has(on)) standings.set(on, new Map());
  const held = /** @type {Map<string, any>} */ (standings.get(on));
  if (!held.has(key)) held.set(key, standingNow(D, Y, o, opt));
  return held.get(key);
}
/** @param {any} D @param {any} Y @param {any} o @param {{ basisOnly?: boolean, live?: boolean }} opt */
function standingNow(D, Y, o, opt) {
  const run = acceptanceRunOf(D, Y, o, opt), ties = tiesOn(D, Y, o, run, opt);
  const behavior = ties.filter((t) => t.level === 'behavior'), e2e = ties.filter((t) => t.level === 'end-to-end');
  const failing = run.caught || !run.holds || behavior.some((t) => !t.reached || !t.same || t.gap);
  const state = failing ? 'fails' : e2e.every((t) => !t.pending && t.reached && t.same) ? 'ready' : 'passes';
  return { state, run, ties, caught: run.caught };
}

// ------------------------------------------------------------------ report

/**
 * The readiness report: each objective's standing on the proposed composition and on the basis alone; each level's ties; what declaration
 * validation found; the basis's own fixtures (its activation's evidence). @param {any} D @param {any} Y
 */
export function reportOf(D, Y) {
  const rows = objectivesOf(D).map((/** @type {any} */ o) => ({ o, now: standingOf(D, Y, o, { live: Y.exercised }), basis: standingOf(D, Y, o, { basisOnly: true }) }));
  const ev = D.readyRuns.evidence.find((/** @type {any} */ e) => e.generation === D.readiness.basis);
  const obs = ev ? Object.values(ev.observations ?? ev.obs ?? {}).flat() : [];
  const count = (/** @type {string} */ level, /** @type {(t: any) => boolean} */ f) => rows.reduce((a, r) => a + r.now.ties.filter((/** @type {any} */ t) => t.level === level && f(t)).length, 0);
  return {
    rows,
    ready: rows.filter((r) => r.now.state === 'ready').length,
    passes: rows.filter((r) => r.now.state === 'passes' || r.now.state === 'ready').length,
    fails: rows.filter((r) => r.now.state === 'fails').length,
    unverified: rows.filter((r) => r.now.state === 'unverified').length,
    basisReady: rows.filter((r) => r.basis.state !== 'fails').length,
    basisFixtures: { run: ev?.run ?? null, n: obs.length, passed: obs.filter((/** @type {any} */ x) => x?.passed).length, empty: obs.filter((/** @type {any} */ x) => x?.passed && x.outcome == null).map((/** @type {any} */ x) => x.capability) },
    declaration: compositionOf(D, Y).findings.length,
    behavior: { n: count('behavior', () => true), held: count('behavior', (t) => t.reached && t.same && !t.gap) },
    e2e: { n: count('end-to-end', () => true), held: count('end-to-end', (t) => !t.pending && t.reached && t.same) },
  };
}

// ------------------------------------------------------------------ publication

/** The publishing model's state for the change set: the basis read, every declaration of the change set staged. @param {any} D @param {any} Y */
export function stagedOf(D, Y) {
  const DD = { ...D93(D), staged: { drafts: draftsOf(D, Y), carried: [] } };
  let P = PB.publishingOf(DD, { faults: D.readiness.publication.faults.map((/** @type {any} */ f) => ({ on: f.on, after: f.receipt === 'lost' ? Infinity : 0 })) });
  for (const d of DD.staged.drafts) P = PB.stageOf(P, DD, { draft: d.id });
  return { DD, P };
}

/**
 * Publish the change set as one request, once per press: when the receipt is lost, the same request again (the same key) is answered with the
 * candidate the first one made.
 * @param {any} Y @param {any} D
 */
export function publishOf(Y, D) {
  const { DD, P: P0 } = stagedOf(D, Y);
  const r = PB.publishOf(Y.P ?? P0, DD);
  return { ...Y, P: r.P, receipts: [...Y.receipts, r.receipt], last: null };
}
/** Activate the candidate: its plan reuses the basis's evidence for every fixture the change set cannot reach. @param {any} Y @param {any} D */
export function activateOf(Y, D) {
  const DD = { ...D93(D), staged: { drafts: draftsOf(D, Y), carried: [] } }, n = candidateOf(Y);
  if (n == null) return Y;
  const r = PB.activateOf(Y.P, DD, n);
  return { ...Y, P: r.P, receipts: [...Y.receipts, r.receipt] };
}
/** The generation the change set made. @param {any} Y */
export const candidateOf = (Y) => Y.P?.gens.find((/** @type {any} */ g) => g.made === 'design')?.generation ?? null;
/** Its activation plan. @param {any} Y @param {any} D */
export const planOfChange = (Y, D) => { const n = candidateOf(Y); return n == null ? null : PB.planOf(Y.P, { ...D93(D), staged: { drafts: draftsOf(D, Y), carried: [] } }, n); };
/** Exercise every end-to-end tie on the real integrations, now active. @param {any} Y */
export const exerciseOf = (Y) => ({ ...Y, exercised: true });

/** Every integration an end-to-end tie names, with the objectives that reach it and the attempts it took. @param {any} D */
export const integrationsOf = (D) => Object.entries(D.readiness.integrations).map(([id, x]) => ({ id, ...x, ties: objectivesOf(D).flatMap((/** @type {any} */ o) => o.ties.filter((/** @type {any} */ t) => t.integration === id).map((/** @type {any} */ t) => ({ scene: o.scene, tie: t.id }))) }));

/** The generations from the first the runs record up to the basis, each with what it changed: how the basis was reached. @param {any} D */
export const generationsOf = (D) => D.readyStore.generations.filter((/** @type {any} */ g) => g.changed).map((/** @type {any} */ g) => ({ generation: g.generation, changed: (g.changed.detail ?? []).map((/** @type {any} */ x) => x.id) }));
/** The publisher's runs that left no receipt. @param {any} D */
export const unansweredOf = (D) => D.readyRuns.runs.filter((/** @type {any} */ r) => !r.receipt);
