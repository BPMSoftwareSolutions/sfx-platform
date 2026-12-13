// @ts-check
/**
 * The Lifecycle view (?view=lifecycle): the capability foundation design's lifecycle (designs/capability-foundation js/view.js at
 * sfx-website 5bc7d284, adopted whole by decision 14 of the API catalogue plan) on the page's own state. Pure: the page draws what it answers
 * (js/lifecycle-draw.js), and the tests replay every use case's scene through the page's own step, beat by beat.
 *
 *   D.lifecycle  its documents (data/lifecycle, js/data.js lifecycleOf): the lifecycle, its use cases, needs, kinds, words and look; each
 *                circuit it draws; its SEJ world and the specs it reads; the places its sibling designs are in the shell; and the runs read.
 *                A run is a capability-lifecycle run's output, as the run output read answers it, held to contracts/lifecycle-run.schema.json.
 *                None is kept: with no run read, readiness is dark and each state says which receipt lights it.
 *   S.L          { use, run, runId, through, open, cap, choice, modal, frame, estate, full, zoom, applied, part, trial, kept }
 *
 * Everything SEJ is the one engine's (sej/js): a fixture runs resolved through a kernel (from-sej.js fixtureRunOf), the strip, the spec and
 * its findings, the world the repair agent reads. The dock is the shell's (js/dock.js): this view answers only the world it reads, what it is
 * told, and the capability it is on. A provider's standing is read, never recorded: served where the estate lists it (where: estate) or the
 * active generation names it; a recorded standing stands only until those reads answer, and is said to be unread until then.
 */
import { preview } from '../../sej/js/sej.js';
import { stripOfPairs } from '../../sej/js/sej-strip.js';
import { gherkinOf, structureOfGherkin, scaffoldOfFeature, undecidedOf, featureFindingsOf, telemetryOf } from '../../sej/js/feature.js';
import { sourceOfCircuit } from '../../sej/js/dock.js';
import { circuitDocOfSej, fixtureRunOf, scaffoldSej, applySejEdits } from '../../sej/js/from-sej.js';
import { repairPlanOf } from '../../sej/js/repair.js';
import { fill } from '../../sej/js/model.js';
import { problems } from '../../contract-check.js';
import { sha256 } from './sha256.js';
import { publishedOf } from './engineering-runs.js';
import { kernelOfProvider } from '../../sej/js/kernels.js';
import { emblemsDrawn } from '../../workbench/js/circuit-of.js';

// ------------------------------------------------------------------ what the Lifecycle is

/** The circuit the Lifecycle is, named by its document's path. @param {any} D */
export const main = (D) => D.lifecycle.lifecycle.circuit.split('/').pop().slice(0, -5);

const NO_EMBLEMS = {};
/**
 * A Lifecycle circuit as it is drawn: each emblem it pins ({ id, sha256 }) as the circuit read resolves one (workbench/js/circuit-of.js
 * emblemsDrawn), the console's picture of that subject (D.lifecycle.emblems, the console's registry the page reads), or none. The document
 * stays as written: a trial starts from it, and it holds its contract. @param {any} D @param {any} c
 */
export const drawnCircuit = (D, c) => emblemsDrawn(c, D.lifecycle.emblems ?? NO_EMBLEMS);
/** A part of a circuit, from a pointer into its source or its document: the spec piece feature.js specOfPart reveals beside it. @param {string} at */
export const partOf = (at) => {
  const m = /^\/(operations|steps|then\/variants|outcomes)\/([^/]+)/.exec(at);
  return !m ? 'then' : m[1] === 'operations' || m[1] === 'steps' ? 'operation:' + m[2] : 'variant:' + m[2];
};
/** @param {any} d @param {any} x */
const specOf = (d, x) => (x?.source ? (d.specs[x.source] ?? null) : x?.story ? x : null);
/** What a subject's number is called: a catalogue's generation, or a capability's revision. @param {any} W @param {any} subject */
export const numbered = (W, subject) => (subject.kind === 'generation' ? W.lens.generation : W.lens.revision) + ' ' + subject.revision;
/** The word that opens a sibling's beat names the design it happened in (verbs.open<Design>), else says where it happened. @param {any} W @param {string} ref */
export const openWord = (W, ref) => W.verbs['open' + ref.split('/')[0].replace(/(?:^|-)([a-z])/g, (_, c) => c.toUpperCase())] ?? W.verbs.open;
/** Where a sibling's beat happened is here: the place its design is in the shell (data/lifecycle/sources.json places). @param {any} D @param {string} ref */
export const placeOf = (D, ref) => D.lifecycle.places[ref.split('/')[0]] ?? null;
/** The use case open. @param {any} D @param {any} s */
export const useOf = (D, s) => D.lifecycle.uses.uses.find((/** @type {any} */ u) => u.id === s.use) ?? D.lifecycle.uses.uses[0];
/** The run open, where one is read. @param {any} D @param {any} s */
export const runOf = (D, s) => (s.run ? (D.lifecycle.runs[s.run] ?? null) : null);
/** Whether an outcome of the Lifecycle's circuit is one it fails with. @param {any} D @param {string} id */
const failing = (D, id) => D.lifecycle.circuits[main(D)].then.variants.find((/** @type {any} */ v) => v.id === id)?.classification === 'failure';
/** Every path an expression reads from its scope. @param {any} x @returns {string[]} */
const pathsOf = (x) => (Array.isArray(x) ? x.flatMap(pathsOf) : x && typeof x === 'object' ? [...(x.op === 'path' && !x.from ? [x.path] : []), ...Object.values(x).flatMap(pathsOf)] : []);
/** The stage that hands its provider the subject's source: the one its spec is shown on, and the spec opens from. @param {any} D */
export const specStageOf = (D) => D.lifecycle.lifecycle.stages.find((/** @type {any} */ x) => pathsOf(x.request).includes('subject.source')) ?? null;
/** Every provider the Lifecycle names, on its lanes and nested. @param {any} D */
export const providersOf = (D) => [...D.lifecycle.lifecycle.foundations.flatMap((/** @type {any} */ f) => f.providers), ...D.lifecycle.lifecycle.nested];

/**
 * A provider's standing, from the reads the page makes: served where the estate lists it (where: estate) or the active generation names it,
 * else what it was recorded as, a recorded served become needed; unread where that read has not answered.
 * @param {any} D @param {any} S @param {any} p
 */
export function standingOf(D, S, p) {
  const listed = p.where === 'estate' ? (D.declarations == null ? null : new Set(D.estate ?? [])) : D.active ? new Set((S.gens ?? []).find((/** @type {any} */ g) => g.id === S.pointer)?.commands ?? []) : null;
  if (!listed) return { standing: p.standing, unread: true };
  if (listed.has(p.capability)) return { standing: 'served', unread: false };
  return { standing: p.standing === 'served' ? 'add' : p.standing, unread: false };
}

// ------------------------------------------------------------------ the state

/** The state the Lifecycle starts from: a use case open on its own subject, no run read. @param {any} D @param {{ use?: string, run?: string }} [start] */
export function lcInitial(D, start = {}) {
  const uses = D.lifecycle.uses.uses, use = uses.some((/** @type {any} */ u) => u.id === start.use) ? start.use : uses[0].id;
  return { use, run: start.run && D.lifecycle.runs[start.run] ? start.run : null, runId: null, through: null, open: 'use:' + use, cap: main(D), choice: null, modal: null, frame: null, estate: false, full: false, zoom: 1, applied: [], part: null, trial: null, kept: {} };
}

/** A part chosen: a stage, a state, a lane, a provider, a use case, a component or an invocation opens; a dialog or a framed beat opens over it. @param {any} D @param {any} L @param {string} t */
export function select(D, L, t) {
  const s = { ...L, frame: null, modal: null }, at = t.indexOf(':'), kind = at < 0 ? t : t.slice(0, at), id = at < 0 ? '' : t.slice(at + 1);
  if (kind === 'frame') return { ...s, frame: id };
  if (['sej', 'opsej', 'spec', 'fixtures'].includes(kind)) return { ...s, modal: t };
  if (kind === 'act') return ['decision', 'wrong', 'right'].includes(id) ? { ...s, choice: id === 'decision' ? null : id, modal: 'decision' } : s;
  s.open = t;
  if (kind === 'use' || kind === 'stage' || kind === 'state') s.cap = main(D);
  if (kind === 'capability' && D.lifecycle.circuits[id]) s.cap = id;
  return s;
}

/** A part of the circuit open, pressed on its drawing: a stage, an outcome's selection or a provider opens as its chip does; any other shows itself. @param {any} D @param {any} L @param {string} t */
export function partAct(D, L, t) {
  const at = t.indexOf(':'), kind = at < 0 ? t : t.slice(0, at), id = at < 0 ? '' : t.slice(at + 1), root = main(D);
  const c = D.lifecycle.circuits[L.cap], op = c.operations.find((/** @type {any} */ o) => o.name === id || o.slot === id);
  if (L.cap === root && op) return lcAct(D, L, 'stage:' + op.name);
  if (L.cap === root && kind === 'variant' && D.lifecycle.lifecycle.selects[id]) return lcAct(D, L, 'opsej:' + id);
  if (kind === 'provider' && providersOf(D).some((p) => p.capability === id)) return lcAct(D, L, 'capability:' + id);
  // A binding is kept as JSON text; it's shown parsed, so its expressions read in colour and never as an escaped string.
  const parsed = (/** @type {any} */ x) => { try { return { ...x, binding: JSON.parse(x.binding) }; } catch { return x; } };
  const value = (op && parsed(op)) || c.providers?.find((/** @type {any} */ p) => p.id === id) || c.given?.fields?.find((/** @type {any} */ x) => x.name === id) || c.then?.variants?.find((/** @type {any} */ x) => x.id === id) || c[kind] || c;
  return { ...L, frame: null, part: { title: t, value }, modal: 'part' };
}

// A retained outline can predate the executable writing. Draw the writing when
// present, including its approved edits. A trial starts from this very document.
const blueprints = new WeakMap();
/** @param {any} D @param {any} L @param {string} id */
export function blueprintOf(D, L, id) {
  const source = lcWorldOf(D, L)[id];
  if (!source) return D.lifecycle.circuits[id];
  if (!blueprints.has(source)) blueprints.set(source, {
    ...circuitDocOfSej(source, { derives: D.engine.sej.derives }), $schema: 'contracts/lifecycle-circuit.schema.json',
  });
  return blueprints.get(source);
}

/** An edited trial must never run the unchanged source on behalf of the draft.
 * @param {any} D @param {any} L @param {string} id */
export function inspectBlueprint(D, L, id) {
  const world = { ...lcWorldOf(D, L) };
  for (const [key, doc] of Object.entries(L.kept ?? {})) {
    if (JSON.stringify(doc) === JSON.stringify(blueprintOf(D, L, key))) continue;
    const original = world[key];
    const source = sourceOfCircuit({ circuits: { [key]: doc }, roles: [] }, D.engine, key);
    world[key] = { ...source, examples: source.examples ?? original?.examples, providers: source.providers ?? original?.providers };
  }
  return fixtureContext(D, world[id], world);
}

/** The circuit a revision is tried on, as text, and what is said of it. @param {any} D @param {any} L @param {string} id */
const trialOf = (D, L, id) => ({ id, text: L.kept[id] ? JSON.stringify(L.kept[id], null, 2) : JSON.stringify(blueprintOf(D, L, id), null, 2), said: L.kept[id] ? 'draft' : 'original' });

/**
 * A revision of a circuit kept in this tab, once it holds the circuit contract and names only the slots and providers it declares; what is
 * said of it either way. Nothing is sent. @param {any} D @param {any} L @param {string} text
 */
export function storeOf(D, L, text) {
  const id = L.trial.id;
  try {
    const doc = JSON.parse(text), off = problems(D.lifecycle.contracts.circuit, doc);
    for (const op of doc.operations ?? []) {
      if (op.slot && !doc.slots?.some((/** @type {any} */ x) => x.id === op.slot)) off.push(op.slot);
      for (const p of [op.calls, op.provider]) if (p && !doc.providers?.some((/** @type {any} */ x) => x.id === p)) off.push(p);
    }
    if (off.length) return { ...L, trial: { ...L.trial, text, said: 'invalid', why: off.join('\n') } };
    return { ...L, kept: { ...L.kept, [id]: doc }, trial: { ...L.trial, text, said: 'stored', why: 'sha256:' + sha256(JSON.stringify(doc)) } };
  } catch (e) {
    return { ...L, trial: { ...L.trial, text, said: 'invalid', why: /** @type {Error} */ (e).message } };
  }
}

/**
 * One press on the Lifecycle, as the design's view answers it; the page's step routes {lc} here. Opening, selecting and reading admit
 * nothing: Run it and Save evidence are the page's own.
 * @param {any} D @param {any} L @param {string} t
 */
export function lcAct(D, L, t) {
  const root = main(D), d = D.lifecycle;
  if (t === 'estate') return { ...L, estate: !L.estate };
  if (t === 'closeFrame') return { ...L, frame: null };
  if (t === 'dismiss') return { ...L, modal: null, part: null };
  if (t === 'full') return { ...L, full: !L.full, zoom: 1 };
  if (t === 'plus' || t === 'minus') return { ...L, zoom: Math.max(1, L.zoom * (t === 'plus' ? 1.4 : 1 / 1.4)) };
  if (t === 'fit') return { ...L, zoom: 1 };
  if (t === 'home') return { ...L, cap: root, estate: false, open: 'use:' + L.use, modal: null, frame: null };
  if (t.startsWith('part:')) return partAct(D, L, t.slice(5));
  if (t === 'checkpoint') {
    const r = runOf(D, L), w = r && visibleWork(D, L).find((x) => x.checkpoint || x.resume);
    const cp = w?.checkpoint ?? (w?.resume && d.runs[w.resume.run]?.work.find((/** @type {any} */ y) => y.checkpoint?.digest === w.resume.digest)?.checkpoint);
    return cp ? { ...L, part: { title: d.surface.lens.checkpoint, value: cp }, modal: 'part' } : L;
  }
  if (t.startsWith('context:')) {
    const [, id, i] = t.split(':'), x = d.lifecycle.foundations.find((/** @type {any} */ f) => f.id === id)?.context[Number(i)];
    return x ? { ...L, part: { title: x.word, value: x }, modal: 'part' } : L;
  }
  if (t.startsWith('trial:')) return d.circuits[t.slice(6)] ? { ...L, modal: 'trial', trial: trialOf(D, L, t.slice(6)) } : L;
  if (t === 'reset') return L.trial ? { ...L, kept: Object.fromEntries(Object.entries(L.kept).filter(([k]) => k !== L.trial.id)), trial: { ...L.trial, text: JSON.stringify(blueprintOf(D, L, L.trial.id), null, 2), said: 'original' } } : L;
  if (/^(receipt|detail):/.test(t)) return { ...L, modal: t };
  if (t.startsWith('use:') && t.slice(4) !== L.use && d.uses.uses.some((/** @type {any} */ u) => u.id === t.slice(4))) {
    // Another use case: its own subject, and the run read stays open only where it is that use case's.
    const run = runOf(D, L)?.use === t.slice(4) ? L.run : null;
    return { ...lcInitial(D, { use: t.slice(4) }), run, runId: run ? L.runId : null, through: run ? L.through : null, applied: L.applied, kept: L.kept };
  }
  const s = select(D, L, t);
  if (t.startsWith('capability:')) return { ...s, estate: false, cap: d.circuits[t.slice(11)] ? t.slice(11) : root };
  return s;
}

// ------------------------------------------------------------------ the run as far as it has gone

/** The receipts a run inherits from the runs it follows, each read. @param {any} D @param {any} r @returns {any[]} */
export function inherited(D, r) {
  const parent = r?.follows ? D.lifecycle.runs[r.follows.run] : null;
  if (!parent) return [];
  return [...inherited(D, parent), ...parent.stages.filter((/** @type {any} */ x) => x.receipt).map((/** @type {any} */ x) => ({ ...x, light: 'prior', calls: [], invoked: [], receipt: { ...x.receipt, run: x.receipt.run || parent.id } }))];
}
/** Every stage the run has reached through the invocation open: inherited receipts, then each stage as far as its invocations have gone. @param {any} D @param {any} s */
export function visible(D, s) {
  const r = runOf(D, s);
  if (!r) return [];
  const end = r.executions.findIndex((/** @type {any} */ x) => x.key === s.through), seen = new Set(r.executions.slice(0, end + 1).map((/** @type {any} */ x) => x.key));
  return [...inherited(D, r), ...r.stages.flatMap((/** @type {any} */ x) => {
    if (x.light === 'prior') return [x];
    const invoked = x.invoked.filter((/** @type {string} */ k) => seen.has(k));
    if (!invoked.length) return [];
    if (invoked.length === x.invoked.length) return [x];
    return [{ stage: x.stage, light: 'busy', calls: x.calls, invoked, observed: r.work.find((/** @type {any} */ w) => w.key === invoked.at(-1)).observed, expected: x.expected }];
  })];
}
/** The work of every invocation the run has reached. @param {any} D @param {any} s */
const visibleWork = (D, s) => { const r = runOf(D, s), seen = new Set(visible(D, s).flatMap((x) => x.invoked)); return r ? r.work.filter((/** @type {any} */ w) => seen.has(w.key)) : []; };
/** Whether the run has reached its last invocation. @param {any} D @param {any} s */
export const endedRun = (D, s) => { const r = runOf(D, s); return !!r && s.through === r.executions.at(-1).key; };

// ------------------------------------------------------------------ fixtures and the world the repair agent reads

/**
 * A fixture runs resolved through a kernel, as a real run is: the kernel its providers' profiles name (sej/data/kernels.json), else the
 * first the host keeps; each call answers the kernel that resolved it, the fixture's answer in place of its code. The world is the one the
 * repair agent reads, so a provider that is a capability in it is held to what its own source takes.
 * @param {any} D @param {any} src @param {any} x @param {any} [world]
 */
export const fixtureOf = (D, src, x, world = lcWorldOf(D)) => fixtureRunOf(src, x, fixtureContext(D, src, world));

/** @param {any} D @param {any} source @param {any} world */
export function fixtureContext(D, source, world) {
  const kernels = D.engine.kernels;
  const kernel = (source?.providers ?? []).map((/** @type {any} */ p) => kernels.profiles?.[p.id]?.kernel).find(Boolean) ?? kernels.kernels[0].id;
  return { source, world, kernels, kernel };
}
const bases = new WeakMap(), worlds = new WeakMap(), plans = new WeakMap(), found = new WeakMap();
/**
 * The world: every SEJ source the Lifecycle reads, each with its feature spec, then every repair the person approved on this view, applied in
 * order as SEJ and spec edits. @param {any} D @param {any} [L]
 */
export function lcWorldOf(D, L) {
  const d = D.lifecycle;
  if (!bases.has(d)) bases.set(d, Object.fromEntries(Object.entries(d.sources).map(([k, x]) => [k, d.specs[k] ? { ...x, feature: d.specs[k] } : x])));
  const applied = L?.applied;
  if (!applied?.length) return bases.get(d);
  if (!worlds.has(applied)) worlds.set(applied, applySejEdits(bases.get(d), applied));
  return worlds.get(applied);
}
/**
 * What the dock is told on this view: the engine's recipes (with the rules the person put on autopilot), the specs the Lifecycle reads, what
 * it learned, the words and the person's state; the estate's plan once per world. @param {any} D @param {any} S
 */
export function lcOptsOf(D, S) {
  const R = D.engine.repairs, A = D.engine.surface.agent.repair, st = S.R ?? {}, world = lcWorldOf(D, S.L);
  const recipes = R.recipes.map((/** @type {any} */ r) => (st.auto?.[r.rule] ? { ...r, auto: true } : r));
  if (!plans.has(world)) plans.set(world, repairPlanOf(world, { recipes, specs: D.lifecycle.specs }));
  return { recipes, specs: D.lifecycle.specs, learned: [...(R.learned ?? []), ...(st.learned ?? [])], stable: R.stable, drafts: A.drafts, noStep: A.noStep, state: st, plan: plans.get(world) };
}
/** The capability the dock is on: the one the person or the agent went to, else the one open on the screen, else the use case's subject. @param {any} D @param {any} S */
export function lcKeyOf(D, S) {
  const world = lcWorldOf(D, S.L);
  return [S.R?.at, S.L.cap !== main(D) ? S.L.cap : null, useOf(D, S.L).subject.id].find((k) => k && world[k]) ?? null;
}
/** Where a capability's spec and its SEJ disagree, its fixtures run to say how each scenario ends. @param {any} D @param {string} id */
export function findingsOf(D, id, src = D.lifecycle.sources[id]) {
  if (!found.has(src)) found.set(src, featureFindingsOf(D.lifecycle.specs[id], src, { runs: Object.fromEntries((src.examples ?? []).map((/** @type {any} */ x) => [x.label, fixtureOf(D, src, x)])), specs: D.lifecycle.specs }));
  return found.get(src);
}

// ------------------------------------------------------------------ the view

/** @param {string} word @param {any} value @param {string} [glyph] */
const fact = (word, value, glyph = 'info') => ({ word, value: String(value), glyph });

/**
 * What the Lifecycle shows for one state: its rows of chips (the circuit's stages, readiness, the foundational lanes, the use cases, the
 * components), the circuit open lit with the run, the run's invocations, the lens on what is open, the strip of what the step did to its
 * expressions, and the dialog open. @param {any} D @param {any} S
 */
export function viewOf(D, S) {
  const d = D.lifecycle, s = S.L, L = d.lifecycle, W = d.surface, F = W.lens, K = d.kinds, P = D.surface.lifecycle;
  const U = useOf(D, s), R = runOf(D, s), root = main(D), steps = visible(D, s), last = steps.at(-1), ended = endedRun(D, s);
  const held = ended && failing(D, R.end.outcome), missing = R?.end.obligations.find((/** @type {any} */ o) => !o.met);
  const at = s.open.indexOf(':'), kind = s.open.slice(0, at), id = s.open.slice(at + 1);
  const stage = L.stages.find((/** @type {any} */ x) => x.id === (kind === 'state' ? L.states.find((/** @type {any} */ y) => y.id === id)?.stage : kind === 'stage' ? id : last?.stage));
  const active = steps.find((x) => x.stage === stage?.id);
  const lane = L.foundations.find((/** @type {any} */ f) => (f.id === id && kind === 'foundation') || (kind === 'capability' && f.providers.some((/** @type {any} */ p) => p.capability === id)));
  const provider = lane?.providers.find((/** @type {any} */ p) => p.capability === id) ?? L.nested.find((/** @type {any} */ p) => kind === 'capability' && p.capability === id);
  const proved = (/** @type {any} */ x) => steps.find((y) => y.receipt?.kind === x.receipt && y.receipt.proves === x.id && y.stage === x.stage);
  const usedBy = (/** @type {any} */ x) => new Set(x.runs.flatMap((/** @type {string} */ k) => d.runs[k]?.executions.map((/** @type {any} */ y) => y.capability) ?? [])), used = usedBy(U);
  const relevant = (/** @type {any} */ f) => (lane ? lane === f : kind === 'component' ? f.owner === id : L.throughout.includes(f.id) || (kind === 'use' ? f.providers.some((/** @type {any} */ p) => used.has(p.capability)) : stage?.foundations.includes(f.id)));
  const chip = (/** @type {string} */ k, /** @type {any} */ x, /** @type {string} */ light, /** @type {any[]} */ facts, extra = {}) => ({ kind: k, id: x.id, word: x.word, glyph: x.glyph, light, target: k + ':' + x.id, popup: { title: x.word, facts }, ...extra });
  const row = (/** @type {string} */ rid, /** @type {any[]} */ chips) => ({ id: rid, word: W.rows[rid].word, glyph: W.rows[rid].glyph, chips });
  // With no run read, a state says which receipt lights it.
  const receiptSaid = (/** @type {any} */ x) => proved(x)?.receipt.id || (R ? W.empty.receipt : fill(P.lights, { receipt: x.receipt }));
  const rows = [
    row('circuit', L.stages.map((/** @type {any} */ x) => chip('stage', x, steps.find((y) => y.stage === x.id)?.light || 'off', [fact(F.result, x.result)]))),
    row('states', L.states.map((/** @type {any} */ x) => chip('state', x, proved(x)?.light || 'off', [fact(F.accept, x.establishes), fact(F.status, K.lights[proved(x)?.light || 'off'].word), fact(F.receipt, receiptSaid(x), 'receipt')]))),
    row('foundations', L.foundations.map((/** @type {any} */ f) => chip('foundation', f, relevant(f) ? 'current' : 'off', [fact(F.result, f.brief), fact(F.owner, L.components.find((/** @type {any} */ c) => c.id === f.owner).word)], { count: f.providers.length }))),
    row('uses', d.uses.uses.map((/** @type {any} */ x) => chip('use', x, x.id === U.id || (lane && lane.providers.some((/** @type {any} */ p) => usedBy(x).has(p.capability))) ? 'current' : 'off', [fact(F.promise, x.request.promise), fact(F.criterion, x.closes, 'target')]))),
    row('components', L.components.map((/** @type {any} */ x) => chip('component', x, lane?.owner === x.id ? 'current' : 'off', [fact(F.owner, x.owns)]))),
  ];
  const selected = rows.flatMap((r) => r.chips).find((x) => x.target === s.open);
  const lens = { kind, id, word: selected?.word || provider?.capability || id, glyph: selected?.glyph || K.kinds.capability.glyph, about: selected?.popup.facts[0].value || provider?.does || W.empty.ready, tiles: /** @type {any[]} */ ([]), actions: /** @type {any[]} */ ([]) };
  const tile = (/** @type {string} */ tid, /** @type {string} */ word, /** @type {string} */ glyph, /** @type {any} */ value, facts = [fact(word, value, glyph)], target = 'detail:' + tid, tone = 'plain') =>
    lens.tiles.push({ id: tid, word, glyph, value, popup: { title: word, facts }, target, tone });
  const action = (/** @type {string} */ aid, /** @type {string} */ word, /** @type {string} */ glyph, /** @type {string} */ target, primary = false, disabled = false) => lens.actions.push({ id: aid, word, glyph, target, primary, ...(disabled ? { disabled } : {}) });
  // Run it: capability-lifecycle admitted on the person's word, only where a published read serves it; otherwise said not available yet,
  // with what it calls for.
  const served = publishedOf(S, D, root);
  const runIt = (/** @type {boolean} */ primary) => {
    action('run', P.run, 'play', 'lc-run', primary, !served);
    if (!served) tile('run', P.notYet, 'gap', fill(P.callsFor, { command: root, fields: d.circuits[root].given.fields.map((/** @type {any} */ f) => f.name).join(', ') }));
  };
  if (kind === 'use') {
    for (const [k, v] of Object.entries(U.request)) tile(k, F[k], /** @type {any} */ ({ promise: 'chat', audience: 'user', criterion: 'target' })[k], v);
    tile('subject', F.subject, 'revision', U.subject.id + ' · ' + numbered(W, U.subject), [fact(F.source, U.subject.source)]);
    runIt(true);
  }
  if (kind === 'component') for (const f of L.foundations.filter(relevant)) tile(f.id, f.word, f.glyph, f.brief, undefined, 'foundation:' + f.id);
  if (lane || provider) {
    if (provider) {
      const st = standingOf(D, S, provider), m = K.standings[st.standing];
      tile('standing', F.standing, m.glyph, m.word, [fact(F.standing, m.word, m.glyph), ...(st.unread ? [fact(F.status, P.unread, 'gap')] : [])], undefined, m.tone);
      tile('owner', F.owner, 'database', provider.where);
      if (provider.digest) tile('digest', F.digest, 'digest', provider.digest);
      if (provider.need) tile('need', F.need, 'gap', provider.need);
    } else
      for (const key of K.kinds.foundation.lens) {
        const v = key === 'callers' ? lane.stages.join(', ') : key === 'effect' ? K.effects[lane.contract.effect].word : lane.contract[key];
        tile(key, F[key], /** @type {any} */ ({ input: 'input-mark', result: 'receipt', effect: 'bolt', accept: 'verified', failure: 'alert', callers: 'route' })[key], v);
      }
    const candidate = provider || lane.providers.find((/** @type {any} */ p) => p.circuit);
    if (candidate?.circuit) {
      action('circuit', W.verbs.circuit, 'route', 'capability:' + candidate.capability);
      action('trial', W.verbs.trial, 'flask', 'trial:' + candidate.capability);
    }
    if (lane?.providers.some((/** @type {any} */ p) => used.has(p.capability))) runIt(false);
  }
  if (kind === 'stage' || kind === 'state') {
    if (kind === 'state') { const x = L.states.find((/** @type {any} */ y) => y.id === id); lens.about = proved(x) ? active.observed : R ? W.empty.receipt + ' · ' + x.receipt : fill(P.lights, { receipt: x.receipt }); }
    if (active?.expected) tile('expected', F.expected, 'target', active.expected);
    if (active) tile('observed', F.observed, 'eye', active.observed);
    const receipt = kind === 'state' ? proved(L.states.find((/** @type {any} */ x) => x.id === id))?.receipt : active?.receipt;
    if (receipt) tile('receipt', F.receipt, 'receipt', receipt.kind, undefined, 'receipt:' + receipt.id, 'green');
    else if (kind === 'state') tile('receipt', F.receipt, 'gap', W.empty.receipt);
    if (held && missing) {
      tile('promise', F.promise, 'chat', U.request.promise);
      tile('obligation', F.obligation, 'alert', missing.word, undefined, undefined, 'amber');
      if (U.decision) action('decision', W.verbs.decision, 'proposal', 'act:decision', true);
    }
    if (active?.beat) action('open', openWord(W, active.beat), 'external', 'frame:' + active.beat);
    if (stage) {
      const inv = L.invariants.filter((/** @type {any} */ x) => x.stages.includes(stage.id) || x.foundations.some((/** @type {string} */ k) => stage.foundations.includes(k)));
      if (inv.length) tile('invariants', F.invariants, 'shield', String(inv.length), inv.map((/** @type {any} */ x) => fact(x.word, x.requirement, x.glyph)));
    }
  }
  const shown = new Set(steps.flatMap((x) => x.invoked));
  const executions = (R?.executions ?? []).filter((/** @type {any} */ x) => !x.parent || shown.has(x.key)).map((/** @type {any} */ { key, capability, parent, depth, by }) => {
    const step = steps.find((x) => x.invoked.includes(key)), work = R.work.find((/** @type {any} */ x) => x.key === key);
    return { key, capability, parent, depth, by, ...(d.paths[capability] ? { blueprint: d.paths[capability] } : {}), light: parent ? (work?.checkpoint ? 'held' : step.light === 'busy' && key !== s.through ? 'done' : step.light) : ended ? last.light : 'busy', ...(work ? { work } : {}) };
  });
  const focused = executions.find((/** @type {any} */ x) => x.key === (kind === 'execution' ? id : s.through)), work = focused?.work;
  const checkpoint = work?.checkpoint || ((held || R?.follows) && d.runs[R.follows?.run || R.id]?.work.find((/** @type {any} */ w) => w.checkpoint && (!work?.resume || w.checkpoint.digest === work.resume.digest))?.checkpoint);
  if (kind === 'execution' && focused) {
    lens.word = work?.word || focused.capability;
    lens.about = work?.observed || U.request.promise;
    action('circuit', W.verbs.circuit, 'route', 'capability:' + focused.capability);
    if (work?.source) action('open', openWord(W, work.source), 'external', 'frame:' + work.source);
  }
  // The SEJ a work wrote or changed: on its own lens, and on its stage's, opened whole in colour with its before, after and preview.
  const sejOf = (/** @type {string} */ key) => R?.work.find((/** @type {any} */ w) => w.key === key && w.sej);
  const written = kind === 'execution' && focused ? sejOf(focused.key) : (kind === 'stage' || kind === 'state') && active ? active.invoked.map(sejOf).find(Boolean) : null;
  if (written) tile('sej', F.sej, 'braces', written.sej[0].word, written.sej.map((/** @type {any} */ x) => fact(x.word, x.at, 'braces')), 'sej:' + written.key, 'blue');
  // The stage's own expression on the lifecycle circuit: what it hands its provider, revealed on click.
  if (kind === 'stage' && stage) tile('expression', F.expression, 'braces', stage.operation, [fact(F.request, stage.provider, 'braces')], 'opsej:' + stage.id, 'blue');
  // The stage that hands its provider the subject's source shows the subject's feature spec; a stage whose work ran fixtures shows them run,
  // every provider mocked; a capability with a spec shows where its spec and its SEJ disagree (sej/js/feature.js featureFindingsOf).
  if (kind === 'stage' && stage && stage === specStageOf(D) && d.specs[U.subject.id]) tile('spec', F.spec, 'contract', d.specs[U.subject.id].title, [fact(F.subject, U.subject.id, 'contract')], 'spec:' + U.subject.id, 'blue');
  const fx = (kind === 'stage' || kind === 'state') && active ? active.invoked.map((/** @type {string} */ k) => R.work.find((/** @type {any} */ w) => w.key === k && w.fixtures)).find(Boolean) : null;
  if (fx) tile('fixtures', F.fixtures, 'fixture', String(fx.fixtures.reduce((/** @type {number} */ n, /** @type {any} */ x) => n + d.sources[x.source].examples.length, 0)), fx.fixtures.map((/** @type {any} */ { source }) => d.sources[source]).map((/** @type {any} */ x) => fact(x.id, x.examples.map((/** @type {any} */ y) => y.label).join(' · '), 'fixture')), 'fixtures:' + fx.key, 'green');
  const inspected = kind === 'capability' ? id : kind === 'use' ? U.subject.id : null;
  if (inspected && d.specs[inspected] && d.sources[inspected]) {
    const f = findingsOf(D, inspected), words = D.engine.surface.panels.feature.rules, rules = D.engine.sej.feature.rules;
    tile('findings', F.findings, f.length ? 'finding' : 'verified', String(f.length), f.length ? f.map((/** @type {any} */ x) => fact(rules[x.rule].level, words[x.rule].replace(/\{(\w+)\}/g, (/** @type {string} */ _, /** @type {string} */ k) => x.vars[k] ?? ''), 'finding')) : [fact(F.findings, W.empty.findings, 'verified')], undefined, f.some((/** @type {any} */ x) => rules[x.rule].level === 'block') ? 'amber' : 'green');
  }
  if (['execution', 'stage', 'state'].includes(kind) && checkpoint) {
    const fields = [fact(F.conversation, checkpoint.conversation, 'chat'), fact(F.turn, checkpoint.turn, 'timeline'), fact(F.checkpoint, checkpoint.id, 'pin'), fact(F.saved, checkpoint.retained, 'ledger'), fact(F.next, checkpoint.next, 'resume'), fact(F.digest, checkpoint.digest, 'digest')];
    tile('checkpoint', F.checkpoint, 'pin', checkpoint.id, fields, undefined, 'violet');
  }
  if (kind === 'stage' && active) lens.about = active.observed;
  if (kind === 'state' && held && missing && !proved(L.states.find((/** @type {any} */ x) => x.id === id))) lens.about = missing.word;
  if (kind === 'stage' && active?.light === 'busy') lens.word = work?.word || lens.word;
  if (R?.answer && focused && [R.answer.producer, R.answer.observer, R.answer.reader].includes(focused.key) && ['execution', 'stage', 'state'].includes(kind)) {
    const answer = d.answers[R.id];
    tile('answer', F.answer, 'chat', R.answer.digest, answer ? [...answer.paragraphs.flatMap((/** @type {any} */ p) => [fact(F.result, p.text, 'chat'), ...p.citations.map((/** @type {any} */ c) => fact(c.word, c.passage, 'link'))]), fact(F.digest, answer.digest, 'digest')] : [fact(F.digest, R.answer.digest, 'digest')]);
  }
  const lit = /** @type {any[]} */ ([]), route = /** @type {any[]} */ ([]);
  if (s.cap === root)
    for (const x of steps) {
      lit.push({ part: x.stage, light: x.light });
      if (x.light === 'prior') continue;
      const op = d.circuits[s.cap].operations.find((/** @type {any} */ o) => o.name === x.stage);
      for (const p of x.calls) {
        // Out through the port to the provider, into the runtime kernel that runs it, and back.
        const a = 'operation:' + op.name, b = 'slot:' + op.slot, c = 'provider:' + p, k = 'kernel:' + kernelOfProvider(D.engine.kernels, p, null)?.kernel;
        for (const [from, to] of [[a, b], [b, c], [c, k], [k, c], [c, b], [b, a]]) route.push({ from, to });
      }
    }
  // What this step did to the expressions of the circuit it builds or updates, on the screen at every such step, without a click: the one
  // engine's strip (sej/js/sej-strip.js) of the expressions the step names, each kept where it was written.
  const pairsOf = (/** @type {any[]} */ items) => items.map((x) => {
    const answer = 'answer' in x ? x.answer : x.example && x.after !== null ? (preview(x.after, x.example).value ?? null) : undefined;
    return { at: x.at, label: x.word, before: x.before, after: x.after, runs: x.example ? [{ given: x.example.input ?? x.example, before: x.was !== undefined ? { value: x.was } : null, after: answer !== undefined ? { value: answer } : null }] : [] };
  });
  // The feature spec a work begins from or changes, upstream, and the telemetry that follows it, downstream, for the strip's own blocks.
  function specChange(list = /** @type {any[]} */ ([])) {
    const lines = (/** @type {any} */ x) => (specOf(d, x) ? gherkinOf(specOf(d, x)).split('\n').filter(Boolean) : []);
    const names = (/** @type {any} */ x) => (specOf(d, x) ? telemetryOf(specOf(d, x), d.sources[specOf(d, x).id]).signals.map((/** @type {any} */ y) => y.name + (y.labels ? '{' + Object.values(y.labels).join(',') + '}' : '')) : []);
    const diff = (/** @type {(x: any) => string[]} */ f) => list.map(({ before, after }) => [f(before), f(after)]).reduce((a, [b, c]) => ({ removed: [...a.removed, ...b.filter((l) => !c.includes(l))], added: [...a.added, ...c.filter((l) => !b.includes(l))] }), { removed: /** @type {string[]} */ ([]), added: /** @type {string[]} */ ([]) });
    const sp = diff(lines), tm = diff(names);
    return { spec: sp.added.length + sp.removed.length ? { ...sp, isNew: list.every((x) => !specOf(d, x.before)) } : null, telemetry: tm.added.length + tm.removed.length ? { ...tm, broken: [] } : null };
  }
  const doing = R?.work.find((/** @type {any} */ w) => w.key === s.through);
  const strip = doing && (doing.sej || doing.unchanged) ? { work: doing.key, view: { ...stripOfPairs(doing.word, pairsOf(doing.sej ?? []), { example: U.subject.id }), ...specChange(doing.spec) } } : null;
  return { open: { kind, id }, canvas: { rows }, circuit: { id: s.cap, blueprint: d.paths[s.cap], at: last?.stage || null, lit, route }, estate: R ? { run: R.id, chips: executions } : null, lens, dialog: dialogOf(D, S, { U, R, steps, pairsOf, specChange }), strip };
}

/** The dialog open over the view. @param {any} D @param {any} S @param {any} v */
function dialogOf(D, S, { U, R, steps, pairsOf, specChange }) {
  const d = D.lifecycle, s = S.L, L = d.lifecycle, F = d.surface.lens, m = s.modal;
  if (!m) return null;
  if (m === 'decision' && U.decision) return { is: 'decision', question: U.decision.question, right: U.decision.right, wrong: U.decision.wrong, reason: s.choice ? U.decision.reason : null };
  // A component of the lifecycle circuit, clicked: the expression it holds, previewed on this run as far as it has gone.
  if (m.startsWith('opsej:')) {
    const id = m.slice(6), receipts = Object.fromEntries(steps.filter((/** @type {any} */ x) => x.receipt).map((/** @type {any} */ x) => [x.stage, x.receipt.digest])), st = L.stages.find((/** @type {any} */ x) => x.id === id);
    const expressions = st
      ? [{ word: F.request, at: '/operations/' + st.operation + '/configuration/request', before: null, after: st.request, example: { input: { request: U.request, subject: U.subject, receipts } } }]
      : [{ word: id, at: '/then/variants/' + id + '/when/expression', before: null, after: L.selects[id], example: { input: { obligations: R?.end.obligations ?? [] } } }];
    return { is: 'sej', work: st ? st.id : id.toLowerCase(), word: st ? st.word : id, sources: [], view: stripOfPairs(st ? st.word : id, pairsOf(expressions), { example: U.subject.id }), reveal: { cap: main(D), part: st ? 'operation:' + st.operation : 'variant:' + id } };
  }
  if (m.startsWith('sej:')) {
    const w = R?.work.find((/** @type {any} */ x) => x.key === m.slice(4));
    if (!w?.sej) return null;
    return { is: 'sej', work: w.key, word: w.word, sources: [...new Set(w.sej.map((/** @type {any} */ x) => x.source).filter(Boolean))], view: { ...stripOfPairs(w.word, pairsOf(w.sej), { example: U.subject.id }), ...specChange(w.spec) }, reveal: { cap: d.capOf[R.id + '/' + w.key] ?? U.subject.id, part: partOf(w.sej[0].at) } };
  }
  if (m.startsWith('spec:')) {
    const cap = m.slice(5), spec = d.specs[cap];
    if (!spec) return null;
    const text = gherkinOf(spec), { source } = undecidedOf(spec, scaffoldSej(scaffoldOfFeature(spec)));
    return { is: 'spec', cap, word: spec.title, gherkin: text, outline: structureOfGherkin(text), scaffold: { ...source, feature: spec } };
  }
  if (m.startsWith('fixtures:')) {
    const w = R?.work.find((/** @type {any} */ x) => x.key === m.slice(9));
    if (!w?.fixtures) return null;
    return { is: 'fixtures', work: w.key, word: w.word, runs: w.fixtures.map((/** @type {any} */ x) => d.sources[x.source]).flatMap((/** @type {any} */ src) => src.examples.map((/** @type {any} */ x) => ({ cap: src.id, run: fixtureOf(D, src, x, lcWorldOf(D, s)) }))) };
  }
  if (m.startsWith('receipt:')) {
    const list = steps.filter((/** @type {any} */ x) => x.receipt), x = list.find((/** @type {any} */ y) => y.receipt.id === m.slice(8));
    if (!x) return null;
    const r = x.receipt;
    return { is: 'receipt', id: r.id, receipt: r.kind, run: r.run || R.id, stage: x.stage, proves: r.proves ?? null, basis: R.subject, digest: r.digest, previous: list.find((/** @type {any} */ y) => y.receipt.digest === r.previous)?.receipt.id || null };
  }
  // A lens tile's facts, a part of a circuit, and a revision tried are the page's own dialogs (js/lifecycle-draw.js), as they were the design's mount's.
  return null;
}

/** What Save evidence keeps: the run as far as it has gone, read from the run output, never a simulation. @param {any} D @param {any} S */
export function evidenceOf(D, S) {
  const s = S.L, r = runOf(D, s), u = useOf(D, s), steps = visible(D, s), ended = endedRun(D, s);
  if (!r) return null;
  return { request: u.request, subject: u.subject, run: r.id, runId: s.runId, scenarioDigest: r.digest, circuit: D.lifecycle.circuits[main(D)].source?.definition ?? null, follows: r.follows, steps, executions: viewOf(D, S).estate.chips, states: steps.flatMap((x) => (x.receipt?.proves ? [x.receipt.proves] : [])), obligations: ended ? r.end.obligations : [], outcome: ended ? r.end.outcome : null };
}

/**
 * The Lifecycle's part of the page's step: {go: 'lifecycle'} opens it; {lc} presses a part on it; {lcThrough} moves it to an invocation of a
 * run read; on the view, a part of the circuit drawn ({sel}) opens as its chip does, and {up} closes what covers the view.
 * @param {any} S @param {any} T @param {any} c @param {any} D
 */
export function lcStep(S, T, c, D) {
  if (!D.lifecycle || !S.L) return null;
  if (c.go === 'lifecycle') return { ...T, view: 'lifecycle', sel: null, editor: null, panel: null };
  if (c.lcThrough) {
    // A run read opens on its own use case.
    const r = D.lifecycle.runs[c.lcThrough.run], use = r?.use && r.use !== S.L.use && D.lifecycle.uses.uses.some((/** @type {any} */ u) => u.id === r.use) ? r.use : null;
    return { ...T, view: 'lifecycle', L: { ...S.L, ...(use ? { use, open: 'use:' + use, cap: main(D) } : {}), run: c.lcThrough.run, through: c.lcThrough.execution, runId: c.lcThrough.runId ?? S.L.runId } };
  }
  if (typeof c.lc === 'string') {
    if (c.lc === 'store') return S.L.trial ? { ...T, L: storeOf(D, S.L, String(S.form?.['lc-trial'] ?? S.L.trial.text)) } : T;
    const L = lcAct(D, S.L, c.lc), form = c.lc === 'reset' || c.lc.startsWith('trial:') ? Object.fromEntries(Object.entries(S.form ?? {}).filter(([k]) => k !== 'lc-trial')) : S.form;
    return { ...T, view: 'lifecycle', panel: null, form, L };
  }
  if (S.view !== 'lifecycle') return null;
  if (c.sel !== undefined) return c.sel ? { ...T, L: partAct(D, S.L, c.sel) } : T;
  if (c.up) {
    if (S.L.modal) return { ...T, L: { ...S.L, modal: null, part: null } };
    if (S.L.frame) return { ...T, L: { ...S.L, frame: null } };
    if (S.L.cap !== main(D) || S.L.estate) return { ...T, L: lcAct(D, S.L, 'home') };
    return T;
  }
  return null;
}
