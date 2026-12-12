// @ts-check
/**
 * The API catalogue's adapter for the repair agent's dock (sej/js/dock.js): its world, where each repair lands, its handler and its words,
 * and nothing else of the dock. The dock is the shell's panel `agent` (shell.js mountShell dock): the page draws into its body what
 * dockHtmlOf answers, and keeps the shell's dock and the state's `R.open` in step, as Maintenance does (workbench/js/repairs.js). Pure: the
 * page and the tests run the same code.
 *
 *   worldOf(S, D)          every capability the page holds a source of, as it stands: each capability a consumer declares (the vault's and
 *                          the dock's edits applied, js/vault.js usedSourceOf), each make's source (a command make written by its template
 *                          when it keeps none), each command added in this tab (S.sources), and each capability under classified data
 *   focusOf(S, D)          the capability the screen is on: open in the authoring editor, selected, the open circuit, the make of a selected
 *                          need, or the one the person or the agent last went to
 *   dockHtmlOf(S, D)       the dock: the capability in focus, its findings, each repair with its proof; with none in focus, the estate's
 *   repairsPanelOf(S, D)   "Repair across the estate", below the canvas
 *   countOf(S, D)          how many repairs stand open on the capability in focus
 *   repairStep(S, T, D, c) open, estate, visit and inspect, start, approve, approveRule, auto, pilot, pause
 *
 * Each repair is worked out on the capability as the repairs before it left it, then landed through the page's own paths: a declaration's
 * edits and a classified capability's are kept with the vault's (V.edits), a command's are applied to its source (S.sources). Every approval
 * is kept as a learned example. Nothing is sent: what the person approves is authored through author-capability, as every authoring is.
 *
 * On the Lifecycle (js/lifecycle.js) the dock reads the Lifecycle's world: every SEJ source it reads with its spec, every repair approved there
 * applied in order (S.L.applied), as the capability foundation design's dock does. It is on the capability the person or the agent went to,
 * else the one open, else the use case's subject; the estate's repairs open inside it, with its own close; words a person gives for a
 * repair (a spec's says) are approved as words and learned with them, so the agent drafts the next ones from them.
 */
import * as dock from '../../sej/js/dock.js';
import { repairOf } from '../../sej/js/repair.js';
import { featureFindingsOf } from '../../sej/js/feature.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { esc } from '../../sej/js/draw.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { paintOf } from '../../agent/js/syntax.js';
import { newCommandOf } from './model.js';
import { declOf, declsOf } from './declare.js';
import { classifiedOf, usedSourceOf } from './vault.js';
import { lcKeyOf, lcOptsOf, lcWorldOf } from './lifecycle.js';

/** What the person has done with the agent's repairs. @param {any} S */
const R = (S) => ({ open: false, items: {}, learned: [], auto: {}, done: {}, pilot: {}, digest: [], ...S.R });
/** Whether the Lifecycle is open: its world, its focus and its repairs are its own. @param {any} S */
const onLifecycle = (S) => S.view === 'lifecycle' && !!S.L;

/** The source a command make's template writes, where the make keeps none. @param {any} D @param {any} m */
const madeOf = (D, m) => newCommandOf(D, { template: m.template, id: m.id, target: m.target ?? D.kinds.templates.find((/** @type {any} */ t) => t.id === m.template)?.calls ?? '' }).source;

/** Every capability the dock reads, as its SEJ source with its spec. @param {any} S @param {any} D @returns {Record<string, any>} */
export function worldOf(S, D) {
  if (onLifecycle(S)) return lcWorldOf(D, S.L);
  const w = /** @type {Record<string, any>} */ ({});
  for (const d of declsOf(D)) w[d.id] = usedSourceOf(S, D, d.id);
  for (const m of Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes)) {
    if (m.source) w[m.id] = m.source;
    else if (m.kind === 'command') w[m.id] = madeOf(D, m);
  }
  for (const [k, src] of Object.entries(S.sources ?? {})) w[k] = src;
  for (const id of classifiedOf(D)) w[id] = usedSourceOf(S, D, id);
  return w;
}
/** What the dock is told: the recipes and words it reads by reference, the person's state and what it has learned. @param {any} S @param {any} D */
const optsOf = (S, D) => {
  if (onLifecycle(S)) return lcOptsOf(D, S);
  const E = D.engine, W = E.surface.agent.repair;
  return { recipes: E.repairs.recipes, specs: D.features, learned: [...(E.repairs.learned ?? []), ...R(S).learned], stable: E.repairs.stable, drafts: W.drafts, noStep: W.noStep, state: R(S) };
};
/** What it draws with: the page's colour, icons and buttons. @param {any} S @param {any} D */
const drawOf = (S, D) => ({ D: D.engine, W: D.engine.surface.agent.repair, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), icon, btn, form: S.form, rules: {}, entries: Object.keys(worldOf(S, D)).length, chips: D.look.lens.most });

/** The capability the screen is on. @param {any} S @param {any} D */
export function focusOf(S, D) {
  if (onLifecycle(S)) return lcKeyOf(D, S);
  const sel = String(S.sel ?? ''), at = sel.indexOf(':'), k = at < 0 ? '' : sel.slice(0, at), id = at < 0 ? '' : sel.slice(at + 1);
  if (S.editor?.declare) return S.editor.declare;
  if (k === 'cls' || k === 'command' || k === 'use') return id;
  if (S.view === 'circuit' && S.cap) return S.cap;
  if (k === 'need') return Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes).find((/** @type {any} */ m) => m.meets.includes(id))?.id ?? null;
  return R(S).at ?? null;
}

/** The capability in focus's dock view, or null with none. @param {any} S @param {any} D */
const viewOf = (S, D) => { const w = worldOf(S, D), key = focusOf(S, D); return key && w[key] ? dock.dockViewOf(w, key, optsOf(S, D)) : null; };

/** The dock, drawn into the shell's body: the capability in focus, or with none, the estate's repairs. @param {any} S @param {any} D */
export const dockHtmlOf = (S, D) => {
  // On the Lifecycle the estate's repairs open inside the dock, with its own close.
  if (onLifecycle(S) && R(S).estate) { const W = D.engine.surface.agent.repair; return `<aside class="ag-dock rp-dock" aria-label="${esc(W.estate)}"><header>${icon('sparkle')}<div><b>${esc(W.panel)}</b><small>${esc(W.ask)}</small></div>${btn('rp-close', { repair: { open: false } }, icon('x'), 'tb icon-only')}</header>${repairsPanelOf(S, D)}</aside>`; }
  const v = viewOf(S, D);
  return v ? dock.dockHtmlOf(v, drawOf(S, D)) : `<aside class="ag-dock rp-dock" aria-label="${esc(D.engine.surface.agent.repair.panel)}">${repairsPanelOf(S, D)}</aside>`;
};
/** Across the estate: the pattern cards, the digest and the held queue. @param {any} S @param {any} D */
export const repairsPanelOf = (S, D) => dock.estateHtmlOf(dock.estateViewOf(worldOf(S, D), optsOf(S, D)), drawOf(S, D));
/** How many repairs stand open on the capability in focus. @param {any} S @param {any} D */
export const countOf = (S, D) => (viewOf(S, D)?.items ?? []).filter((/** @type {any} */ x) => x.state !== 'approved').length;

/** A capability's edits landed through the page's own paths. @param {any} S @param {any} D @param {string} key @param {any[]} edits */
function land(S, D, key, edits) {
  const V = { secrets: {}, uses: {}, turn: 0, edits: [], ...S.V };
  if (declOf(D, key) || classifiedOf(D).includes(key)) return { ...S, V: { ...V, edits: [...V.edits, ...edits] } };
  return { ...S, sources: { ...S.sources, [key]: applySejEdits({ [key]: worldOf(S, D)[key] }, edits)[key] } };
}
/** Each repair of a rule on one capability, worked out on the capability as the repairs before it left it, and landed. @param {any} S @param {any} D @param {any[]} its */
function landAll(S, D, its) {
  let next = S;
  for (const it of its) {
    const w = worldOf(next, D), src = w[it.key], f = featureFindingsOf(src.feature, src, { specs: D.features }).find((x) => dock.rid(it.key, x) === it.id);
    if (f) next = land(next, D, it.key, repairOf(f, src, { recipes: D.engine.repairs.recipes, world: w }).edits);
  }
  return next;
}

/** What the person or the agent does with a repair. @param {any} S @param {any} T @param {any} D @param {any} c */
export function repairStep(S, T, D, c) {
  if (onLifecycle(S)) return lcRepairStep(S, T, D, c);
  const r = R(S), w = worldOf(S, D), o = optsOf(S, D), learn = (/** @type {any} */ it) => ({ id: `learned-${r.learned.length + 1}`, rule: it.finding.rule, vars: it.finding.vars, edits: it.repair.edits, by: 'person' });
  if (c.open !== undefined) return { ...T, R: { ...r, open: c.open === 'toggle' ? !r.open : c.open, ...(c.at ? { at: c.at } : {}) } };
  if (c.estate) return { ...T, panel: 'repairs', editor: null, R: { ...r, open: false } };
  if (c.visit || c.inspect) return { ...T, panel: null, R: { ...r, at: c.visit ?? c.inspect, open: true } };
  if (c.pause) return { ...T, R: { ...r, pilot: { ...r.pilot, [c.pause]: false } } };
  const key = focusOf(S, D), here = key && w[key] ? dock.dockViewOf(w, key, o).items : [], all = [...here, ...dock.estateViewOf(w, o).queue];
  if (c.start) { const it = all.find((x) => x.id === c.start); return it ? { ...T, R: { ...r, items: { ...r.items, [it.id]: { ...it, state: 'proved' } } } } : T; }
  if (c.approve) { const it = r.items[c.approve] ?? all.find((x) => x.id === c.approve); return it ? { ...landAll(T, D, [it]), R: { ...r, items: { ...r.items, [it.id]: { ...it, state: 'approved' } }, learned: [...r.learned, learn(it)] } } : T; }
  if (c.approveRule) {
    const its = Object.values(r.items).filter((/** @type {any} */ x) => x.key === key && x.finding.rule === c.approveRule && x.state === 'proved');
    return { ...landAll(T, D, its), R: { ...r, items: { ...r.items, ...Object.fromEntries(its.map((/** @type {any} */ x) => [x.id, { ...x, state: 'approved' }])) }, learned: [...r.learned, ...its.map(learn)] } };
  }
  if (c.auto || c.pilot) {
    const rule = c.auto ?? c.pilot, plan = dock.estateViewOf(w, o).plan, its = dock.patternOf(w, plan, rule, o).filter((x) => x.holds);
    if (c.pilot && !dock.stableOf(plan, rule, o)) return T;
    return { ...landAll(T, D, its), R: { ...r, done: { ...r.done, [rule]: (r.done[rule] ?? 0) + its.length }, ...(c.pilot ? { auto: { ...r.auto, [rule]: true }, pilot: { ...r.pilot, [rule]: true } } : {}) } };
  }
  return T;
}

/**
 * What the person or the agent does in the dock on the Lifecycle, as the capability foundation design's dock answers it: each repair's edits
 * applied to the Lifecycle's world (S.L.applied); words a person gives approved as words, and learned with the values they were given for.
 * Opening or closing the dock closes what covers the view, so the dock and the view stand side by side. @param {any} S @param {any} T @param {any} D @param {any} c
 */
function lcRepairStep(S, T, D, c) {
  const r = R(S), w = worldOf(S, D), o = optsOf(S, D), key = focusOf(S, D), Wr = D.engine.surface.agent.repair, applied = S.L.applied ?? [];
  const learn = (/** @type {any} */ it, /** @type {any[]} */ edits, /** @type {string | null} */ words) => ({ id: `learned-${o.learned.length + 1}`, rule: it.finding.rule, vars: dock.varsOf(w, it, Wr.noStep), edits, ...(words ? { words } : {}), by: 'person' });
  const to = (/** @type {any} */ next, /** @type {any[]} */ edits = []) => ({ ...T, R: next, L: { ...S.L, applied: edits.length ? [...applied, ...edits] : applied } });
  if (c.open !== undefined) return { ...T, R: { ...r, open: c.open === 'toggle' ? !r.open : c.open, estate: false, at: c.at ?? null }, L: { ...S.L, modal: null, frame: null } };
  if (c.estate) return to({ ...r, estate: true });
  if (c.visit) return to({ ...r, at: c.visit });
  if (c.inspect) return to({ ...r, estate: false, at: c.inspect });
  if (c.pause) return to({ ...r, pilot: { ...r.pilot, [c.pause]: false } });
  const all = [...(key && w[key] ? dock.dockViewOf(w, key, o).items : []), ...o.plan.items.map((/** @type {any} */ x) => ({ ...x, id: dock.rid(x.key, x.finding) }))];
  if (c.start) { const it = all.find((x) => x.id === c.start); return it ? to({ ...r, items: { ...r.items, [it.id]: { ...it, state: 'proved' } } }) : T; }
  if (c.approve) {
    const it = r.items[c.approve] ?? all.find((x) => x.id === c.approve);
    if (!it) return T;
    const words = it.repair.edits.length ? null : String(S.form?.[`rp-${it.id}`] ?? dock.draftOf(w, it, o).words), edits = words ? dock.wordsOf(it, words) : it.repair.edits;
    return to({ ...r, items: { ...r.items, [it.id]: { ...it, state: 'approved' } }, learned: [...r.learned, learn(it, edits, words)] }, edits);
  }
  if (c.approveRule) {
    const its = Object.values(r.items).filter((/** @type {any} */ x) => x.key === key && x.finding.rule === c.approveRule && x.state === 'proved');
    return to({ ...r, items: { ...r.items, ...Object.fromEntries(its.map((/** @type {any} */ x) => [x.id, { ...x, state: 'approved' }])) }, learned: [...r.learned, ...its.map((/** @type {any} */ x) => learn(x, x.repair.edits, null))] }, its.flatMap((/** @type {any} */ x) => x.repair.edits));
  }
  if (c.auto || c.pilot) {
    // A pattern approved as one, or on autopilot (a stable pattern only): every repair of the rule whose proof holds; one that fails is an
    // exception, left for the person. Autopilot keeps a digest of what it did.
    const rule = c.auto ?? c.pilot, pilot = !!c.pilot && dock.stableOf(o.plan, rule, o);
    if (c.pilot && !pilot) return T;
    const its = dock.patternOf(w, o.plan, rule, o), ok = its.filter((x) => x.holds), caps = /** @type {Record<string, number>} */ ({});
    for (const x of ok) caps[x.key] = (caps[x.key] ?? 0) + 1;
    const next = { ...r, done: { ...r.done, [rule]: (r.done[rule] ?? 0) + ok.length }, ...(pilot ? { auto: { ...r.auto, [rule]: true }, pilot: { ...r.pilot, [rule]: true }, digest: [...r.digest, { rule, repaired: ok.length, exceptions: its.length - ok.length, capabilities: caps }] } : {}) };
    return to(next, ok.flatMap((x) => x.edits));
  }
  return T;
}
