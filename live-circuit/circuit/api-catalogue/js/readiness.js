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
 * An objective with no fixture (the page ships no recorded answer) runs nothing here: until its run is read it stands unverified, its ties not reached.
 *
 *   the gain     what each stage saves once it is done, beside the way the last generations were made: worked out from the publisher's recorded
 *                runs and what the stage itself found (data/readiness.json `gains`), never typed. A stage that found nothing, or is held, saves
 *                nothing and says nothing.
 *
 * In the page the scenes run on the kernel: runRequestOf is what run-objective-scenarios takes for the composition, takenOf folds what it
 * answered in, and from then on each objective stands as that run left it. The page executes no scene itself.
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
  return { open: null, scene: null, tie: null, world: applySejEdits(world, draftedEdits(D)), translated: false, resolved: false, added: [], composed: false, ran: false, repaired: [], filled: [], reported: false, P: null, receipts: [], exercised: false, gain: false, running: false, seen: null, last: null };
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
  if (Y.seen && !opt.basisOnly) return standingSeen(D, Y, o);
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

// ------------------------------------------------------------------ the run, in the page

/** Whether Run is offered: in the page, once the catalogue it reads serves the capability that runs the scenes. @param {any} D */
export const runsHere = (D) => !D.liveCatalogue || basisIds(D).has(D.readiness.waits.run);
/** Whether the publisher takes the change set whole: in the page, once its newest receipt says it takes any number of changes. @param {any} D */
export const takesHere = (D) => !D.liveCatalogue || D.readiness.publishes === true;
/** What the composition holds that the person has not staged: the SEJ kept for a need, which nothing publishes for them. @param {any} D @param {any} Y */
export const unstagedOf = (D, Y) => { const staged = new Set(D.readiness.changeSet.drafts); return D.liveCatalogue ? draftsOf(D, Y).filter((/** @type {any} */ d) => !staged.has(d.id)) : []; };
/** Whether Publish is offered: in the page, for a change set that is the person's own, whole. @param {any} D @param {any} Y */
export const publishesHere = (D, Y) => !D.liveCatalogue || (takesHere(D) && D.readiness.changeSet.drafts.length > 0 && !unstagedOf(D, Y).length);

/** Whether a staged draft's document is a declaration's SEJ, which the run can execute, rather than a document of the catalogue's form. @param {any} d */
const sejOfDraft = (d) => d.document?.id === d.id && Array.isArray(d.document.steps) && Array.isArray(d.document.outcomes);

/**
 * What run-objective-scenarios takes to run every scene on this composition: the design's files at its commit, each acceptance and each
 * declaration the change set holds as SEJ with its digest, the composition they come to, and what the catalogue, the person's own drafts and
 * the proposed kernel profiles answer. A draft the person staged is theirs, not the SEJ kept for it: that SEJ is never sent for it. A draft
 * whose document is SEJ is held by the set, so it is sent as its own document, by the digest the composition names it by, and executed; any
 * other is named among what answers.
 * @param {any} D @param {any} Y
 */
export function runRequestOf(D, Y) {
  const C = compositionOf(D, Y), { scenes, ...design } = D.readiness.design, staged = new Set(D.readiness.changeSet.drafts);
  const on = objectivesOf(D).filter((/** @type {any} */ o) => Y.world[o.acceptance]), acc = acceptanceIds(D);
  const sources = [...on.map((/** @type {any} */ o) => Y.world[o.acceptance]), ...Object.values(Y.world).filter((/** @type {any} */ s) => !acc.has(s.id) && !staged.has(s.id))];
  const theirs = D.staged.drafts.filter((/** @type {any} */ d) => staged.has(d.id) && sejOfDraft(d)), sent = new Set(theirs.map((/** @type {any} */ d) => d.id));
  return {
    design: { ...design, files: [...new Set([...on.map((/** @type {any} */ o) => `${scenes}/${o.scene}.json`), ...on.flatMap((/** @type {any} */ o) => Object.values(o.records).map((/** @type {any} */ r) => r.file))])] },
    composition: C.digest, acceptance: on.map((/** @type {any} */ o) => o.acceptance), basis: { generation: C.basis, catalog: C.catalog }, kernels: D.readiness.kernels,
    changes: C.drafts.map((d) => [d.id, d.digest]).sort(),
    declarations: [...sources.map((/** @type {any} */ source) => ({ id: source.id, digest: dig(source), source })), ...theirs.map((/** @type {any} */ d) => ({ id: d.id, digest: d.digest, source: d.document }))],
    served: [...new Set([...basisIds(D), ...[...staged].filter((id) => !sent.has(id)), ...Object.keys(D.readiness.kernels)])],
  };
}

/**
 * Why an answer is not this composition's run, or null when it is: the design's commit, the composition and every acceptance asked for, each
 * answered once. @param {any} request @param {any} output held to contracts/objective-scenarios.schema.json first
 */
export function strayOf(request, output) {
  if (output.refused) return output.refused;
  if (output.composition !== request.composition) return 'OBJECTIVE_COMPOSITION_DIFFERS';
  if (output.design.commit !== request.design.commit) return 'OBJECTIVE_DESIGN_DIFFERS';
  return canonical(output.results.map((/** @type {any} */ r) => r.acceptance).sort()) === canonical([...request.acceptance].sort()) ? null : 'OBJECTIVE_SCENES_DIFFER';
}

/** A run of every scene, read: each objective stands as it left it. @param {any} Y @param {{ run: string, ms: number, output: any }} seen */
export const takenOf = (Y, { run, ms, output }) => ({ ...Y, ran: true, running: false, seen: { run, ms, composition: output.composition, results: output.results }, reported: false, last: null });

/** Where an objective stands by the run read: its ties as the kernel observed them, an end that reads the same step still a gap. @param {any} D @param {any} Y @param {any} o */
function standingSeen(D, Y, o) {
  const r = Y.seen.results.find((/** @type {any} */ x) => x.acceptance === o.acceptance), acc = Y.world[o.acceptance];
  const ends = new Map((r?.ties ?? []).map((/** @type {any} */ t) => [t.id, t]));
  const ties = o.ties.map((/** @type {any} */ t, /** @type {number} */ i) => {
    const e = ends.get(t.id), on = e?.reached ? { reached: true, expected: e.expected, observed: e.observed, same: e.same } : { reached: false, same: false };
    return { ...t, n: i + 1, ...on, gap: gapOf(D, acc, t), pending: t.level === 'end-to-end' };
  });
  if (!r || r.state === 'unverified') return { state: 'unverified', run: null, ties, why: r?.why ?? null };
  const run = { steps: r.steps, outcome: r.outcome, holds: r.outcome !== null && r.outcome === r.expect, caught: r.caught };
  const failing = r.state !== 'passes' || run.caught || !run.holds || ties.some((/** @type {any} */ t) => t.level === 'behavior' && (!t.reached || !t.same || t.gap));
  return { state: failing ? 'fails' : 'passes', run, ties, caught: r.caught };
}

/** What stopped the scenes, each thing once however many scenes it stops: a capability nothing declares, a step, or a tie whose ends differ. @param {any} D @param {any} Y */
export function stopsOf(D, Y) {
  /** @type {Map<string, { id: string, at: string[] }>} */ const out = new Map();
  for (const o of objectivesOf(D)) {
    const st = standingOf(D, Y, o);
    if (st.state !== 'fails') continue;
    const c = st.caught, step = c && Y.world[o.acceptance].steps.find((/** @type {any} */ s) => s.name === c.step), by = step?.provider ?? step?.runs;
    const ids = c ? [by ?? `${o.acceptance}.${c.step}`] : st.ties.filter((/** @type {any} */ t) => t.level === 'behavior' && (!t.reached || !t.same || t.gap)).map((/** @type {any} */ t) => `${o.scene}.${t.id}`);
    for (const id of ids) { if (!out.has(id)) out.set(id, { id, at: [] }); /** @type {any} */ (out.get(id)).at.push(o.scene); }
  }
  return [...out.values()];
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

/** What each stage leaves done. @param {any} Y @returns {Record<string, boolean>} */
export const doneOf = (Y) => ({ objective: Y.translated, graph: Y.resolved, composition: Y.composed, scenarios: Y.ran, report: Y.reported, publication: Y.exercised });

// ------------------------------------------------------------------ what it saves

/** How long a recorded run took, from its admission to its receipt. @param {any} r */
const tookOf = (r) => Date.parse(r.completed) - Date.parse(r.admitted);
/** @param {number[]} v */
const sumOf = (v) => v.reduce((a, b) => a + b, 0);
/** What making one generation takes: it is published, then activated. */
const GENERATION = ['publish', 'activate'];

/** How many changes a publication made at once. @param {any} r */
const changesIn = (r) => r.receipt?.change?.changes?.length ?? 1;

/**
 * The newest generation the publisher made of several changes at once, with its publication and its activation as their runs record them; null
 * until both have finished and been read. @param {any} D
 */
export function setMadeOf(D) {
  const done = D.readyRuns.runs.filter((/** @type {any} */ r) => r.receipt && r.completed);
  for (const made of done.filter((/** @type {any} */ r) => r.receipt.operation === 'publish' && changesIn(r) > 1).reverse()) {
    const moved = done.find((/** @type {any} */ r) => r.receipt.operation === 'activate' && r.receipt.status === 'ACTIVATED' && r.receipt.candidate === made.receipt.candidate);
    if (moved) return { generation: made.receipt.generation, changes: changesIn(made), runs: [made, moved] };
  }
  return null;
}

/**
 * The way the generations before this were made, as the publisher's runs record it: each run that finished with how long it took, the ones that
 * left no receipt, the generations they made, and what one generation of one change costs (its publication's and its activation's average, in
 * all; nothing while neither has been read). @param {any} D
 */
export function recordedOf(D) {
  const sets = new Set(D.readyRuns.runs.filter((/** @type {any} */ r) => changesIn(r) > 1).map((/** @type {any} */ r) => r.receipt.generation));
  const runs = D.readyRuns.runs.filter((/** @type {any} */ r) => r.receipt && r.completed && !sets.has(r.receipt.generation)).map((/** @type {any} */ r) => ({ run: r.run, operation: r.receipt.operation, generation: r.receipt.generation, ms: tookOf(r) }));
  /** @type {Record<string, number[]>} */ const by = {};
  for (const r of runs) (by[r.operation] ??= []).push(r.ms);
  const averages = Object.fromEntries(Object.entries(by).map(([op, v]) => [op, Math.round(sumOf(v) / v.length)]));
  return { runs, ms: sumOf(runs.map((/** @type {any} */ r) => r.ms)), averages, generationMs: GENERATION.every((op) => averages[op]) ? sumOf(GENERATION.map((op) => averages[op])) : 0, lost: unansweredOf(D).map((/** @type {any} */ r) => r.run),
    generations: D.liveCatalogue ? [...new Set(runs.filter((/** @type {any} */ r) => r.operation === 'publish').map((/** @type {any} */ r) => r.generation))] : generationsOf(D).map((/** @type {any} */ g) => g.generation) };
}

/** What a stage caught: in the page what validation and the run found; on the design's evidence, the defects and gaps it was drafted with. @param {any} D @param {any} Y @param {string} stage */
function caughtBy(D, Y, stage) {
  if (D.liveCatalogue) return stage === 'composition' ? compositionOf(D, Y).findings.map((f) => ({ id: f.name, at: `${f.source}.${f.step}` })) : stopsOf(D, Y);
  const G = D.readiness.gains[stage];
  return [...D.readiness.defects.filter((/** @type {any} */ d) => G.levels.includes(d.level)).map((/** @type {any} */ d) => ({ id: d.id, at: `${d.source}.${d.step}` })), ...(G.gaps ? D.readiness.gaps.map((/** @type {any} */ g) => ({ id: g.id, at: `${g.objective}.${g.tie}` })) : [])];
}

/**
 * How each measure (data/readiness.json `gains`) is worked out: what the way before takes, what this way takes, and the records both are read
 * from. A measure in time is in milliseconds, one in things is a count.
 * @type {Record<string, (D: any, Y: any, stage: string) => { before: number, here: number, n: number, from: any }>}
 */
const measures = {
  /** The ties written as acceptance, each otherwise written by hand. */
  written: (D, Y) => { const on = objectivesOf(D).filter((/** @type {any} */ o) => Y.world[o.acceptance]).map((/** @type {any} */ o) => ({ scene: o.scene, acceptance: o.acceptance, ties: o.ties.length })), n = sumOf(on.map((/** @type {any} */ x) => x.ties)); return { before: n, here: 1, n, from: on }; },
  /** Everything the scenes call that the basis does not serve, found in one pass, where each generation before brought one. */
  resolved: (D, Y) => { const on = graphOf(D, Y).nodes.filter((x) => D.readiness.gains.graph.statuses.includes(x.status)).map((x) => ({ id: x.id, status: x.status, need: x.need })); return { before: on.length, here: 1, n: on.length, from: { generations: recordedOf(D).generations, found: on } }; },
  /** What the stage caught before anything was published: each would take another generation to mend. In the page, this way is the run that caught it. */
  caught: (D, Y, stage) => {
    const on = caughtBy(D, Y, stage), R = recordedOf(D), run = stage === 'scenarios' ? Y.seen : null;
    return { before: on.length * R.generationMs, here: run?.ms ?? 0, n: on.length, from: { caught: on, ...(run ? { run: run.run } : {}), averages: R.averages, runs: R.runs } };
  },
  /** The evidence the report read: the basis's own fixtures and every publisher run. */
  read: (D, Y) => { const B = reportOf(D, Y).basisFixtures, n = B.n + D.readyRuns.runs.length; return { before: n, here: 1, n, from: { evidence: B.run, fixtures: B.n, withNoOutcome: B.empty, runs: D.readyRuns.runs.map((/** @type {any} */ r) => r.run) } }; },
  /** Every declaration of the change set as one generation, the runs it took, where each would be one of its own. In the page those are the
   *  publisher's, for the newest set it made; on the design's evidence, the publishing model's. */
  published: (D, Y) => {
    const made = D.liveCatalogue ? setMadeOf(D) : null;
    if (made) {
      const R = recordedOf(D), here = made.runs.map((/** @type {any} */ r) => ({ run: r.run, operation: r.receipt.operation, status: r.receipt.status, ms: tookOf(r) }));
      return { before: R.generationMs && made.changes * R.generationMs, here: sumOf(here.map((x) => x.ms)), n: made.changes, from: { generation: made.generation, here, averages: R.averages, runs: R.runs } };
    }
    const n = draftsOf(D, Y).length, R = recordedOf(D), here = Y.P.runs.filter((/** @type {any} */ r) => r.ms != null).map((/** @type {any} */ r) => ({ run: r.run, operation: r.receipt?.operation ?? r.lost?.op, status: r.receipt?.status ?? null, ms: r.ms })); return { before: n * R.generationMs, here: sumOf(here.map((/** @type {any} */ r) => r.ms)), n, from: { here, averages: R.averages, runs: R.runs } }; },
};

/**
 * What a stage saved, once it is done: the way before beside this one, in its measure's unit (the time between them, or every thing the person
 * no longer does), with the records both are read from. Null while it is not done, and where this way saves nothing.
 * @param {any} D @param {any} Y @param {string | null} stage
 */
export function gainOf(D, Y, stage) {
  const G = stage ? D.readiness.gains[stage] : null;
  // In the page the change set is gone once it is active, so Publication is done when the publisher's own runs say so.
  if (!G || !(D.liveCatalogue && stage === 'publication' ? setMadeOf(D) : doneOf(Y)[/** @type {string} */ (stage)])) return null;
  const v = measures[G.measure](D, Y, /** @type {string} */ (stage)), saved = G.unit === 'time' ? v.before - v.here : v.n;
  return saved > 0 ? { stage, unit: G.unit, ...v, saved } : null;
}
/** The time saved by every stage done so far; in the page not Publication, which tells of a set already made. @param {any} D @param {any} Y */
export const savedOf = (D, Y) => sumOf(stagesOf(D).filter((s) => !(D.liveCatalogue && s === 'publication')).map((s) => gainOf(D, Y, s)).filter((g) => g?.unit === 'time').map((g) => /** @type {any} */ (g).saved));

/** The generations from the first the runs record up to the basis, each with what it changed: how the basis was reached. @param {any} D */
export const generationsOf = (D) => D.readyStore.generations.filter((/** @type {any} */ g) => g.changed).map((/** @type {any} */ g) => ({ generation: g.generation, changed: (g.changed.detail ?? []).map((/** @type {any} */ x) => x.id) }));
/** The publisher's runs that left no receipt. @param {any} D */
export const unansweredOf = (D) => D.readyRuns.runs.filter((/** @type {any} */ r) => !r.receipt);
