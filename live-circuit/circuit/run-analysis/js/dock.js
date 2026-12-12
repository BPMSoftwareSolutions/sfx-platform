// @ts-check
/**
 * Run analysis's adapter for the repair agent's dock (sej/js/dock.js): its world, its handler and its words, and nothing else of the dock. The
 * dock is the shell's panel `agent` (shell.js mountShell dock): the page draws into its body what this module answers, and the shell's
 * Agent (Ctrl J) opens and closes it. Pure: the page and the scene replay run the same code.
 *
 *   worldOf(S, D)          every circuit the page has read that carries its feature spec, as its SEJ source with its spec (dock.js
 *                          worldOfCircuits), with every edit of every repair the person approved applied in order
 *   capOf(S, D)            the capability the dock opens on: the one visited or inspected in the dock; else a Run document's run's, a Compare
 *                          document's last run's, or New run's (its form's, else its source run's); with none, nothing
 *   dockHtmlOf(S, D)       the dock: one capability's repairs, or the estate's; under it, what the last approval did, drawn by the shared strip
 *   repairStep(S, D, c)    { open | estate | visit | inspect | start | approve | approveRule | auto | pilot | pause }
 *
 * An approval changes the world at once, as the design's does, and names one author-capability admission per capability it changed, in
 * S.send: the capability's declaration whole with the approved expressions in place and the definition digest its circuit read carried as the
 * one the estate must still hold (Maintenance's authorRequestOf). A capability whose circuit was not read whole, or carried no digest, is not
 * sent; the dock says why. The page authors nothing else.
 */
import * as dock from '../../sej/js/dock.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { repairPlanOf } from '../../sej/js/repair.js';
import { stripOfSources, stripHtmlOf } from '../../sej/js/sej-strip.js';
import { J } from '../../sej/js/data.js';
import { esc } from '../../sej/js/draw.js';
import { fill } from '../../sej/js/model.js';
import { paintOf } from '../../agent/js/syntax.js';
import { authorRequestOf, authoredAnswerOf } from '../../workbench/js/repairs.js';
import { icon, btn as raBtn } from './ui.js';
import { answerOf, activeOf } from './app.js';
import { engineOf } from './views/run.js';

const NONE = /** @type {any[]} */ (Object.freeze([]));

/** The engine's dock calls its button helper with a fifth argument that says it is off. @param {string} t @param {any} c @param {string} inner @param {string} [cls] @param {any} [off] */
const btn = (t, c, inner, cls = '', off = false) => raBtn(t, c, inner, cls, off && typeof off === 'object' ? off : { off: !!off });

/** Every circuit the page has read, by its capability: the answers of its circuit reads that hold one. @param {any} S */
export function circuitsOf(S) {
  /** @type {Record<string, any>} */
  const out = {};
  for (const [k, a] of Object.entries(S.answers)) if (k.startsWith('circuit:') && /** @type {any} */ (a).state === 'ok' && /** @type {any} */ (a).value?.id) out[k.slice(8)] = /** @type {any} */ (a).value;
  return out;
}

/** The world made once from the circuits read: the same circuit answers make the same world. @type {{ from: any[], world: Record<string, any> } | null} */
let base = null;
/** @param {any} S @param {any} D */
function baseOf(S, D) {
  const all = circuitsOf(S), with_ = Object.keys(all).filter((k) => all[k].feature).sort(), from = with_.map((k) => all[k]);
  if (base && base.from.length === from.length && base.from.every((c, i) => c === from[i])) return base.world;
  const circuits = Object.fromEntries(with_.map((k) => [k, all[k]]));
  const world = dock.worldOfCircuits(circuits, { features: Object.fromEntries(with_.map((k) => [k, all[k].feature])), D: engineOf(D) });
  base = { from, world };
  return world;
}
/** The world with the approved repairs applied, once per approval. @type {WeakMap<any[], { b: any, w: any }>} */
const worlds = new WeakMap();
/** @param {any} S @param {any} D */
export function worldOf(S, D) {
  const b = baseOf(S, D), ed = S.repair?.applied ?? NONE;
  if (!ed.length) return b;
  const hit = worlds.get(ed);
  if (hit && hit.b === b) return hit.w;
  const w = applySejEdits(b, ed);
  worlds.set(ed, { b, w });
  return w;
}

/** Every spec the world holds, by capability. @param {any} w */
const specsOf = (w) => Object.fromEntries(Object.entries(w).filter(([, s]) => s.feature).map(([k, s]) => [k, s.feature]));
/** The recipes, with the rules the person put on autopilot. @param {any} S */
const recipesOf = (S) => J.repairs.recipes.map((/** @type {any} */ r) => (S.repair?.auto?.[r.rule] ? { ...r, auto: true } : r));
/** The estate's plan, once per world. @type {WeakMap<any, any>} */
const plans = new WeakMap();
/** @param {any} S @param {any} D */
const planOf = (S, D) => { const w = worldOf(S, D); if (!plans.has(w)) plans.set(w, repairPlanOf(w, { recipes: recipesOf(S), specs: specsOf(w) })); return plans.get(w); };
/** What the dock is given. @param {any} S @param {any} D */
function optsOf(S, D) {
  const W = D.cm.surface.agent.repair, w = worldOf(S, D), read = circuitsOf(S);
  return { recipes: recipesOf(S), specs: specsOf(w), learned: [...(J.repairs.learned ?? []), ...(S.repair?.learned ?? [])], stable: J.repairs.stable, drafts: W.drafts, noStep: W.noStep,
    state: S.repair ?? {}, plan: planOf(S, D),
    // A capability whose circuit was read without its spec: nothing is checked against a spec no read carried, and the dock says so.
    unread: (/** @type {string} */ k) => (w[k]?.feature ? null : read[k] ? W.unserved : null) };
}
/** What the shared dock draws with: Maintenance's words and strip, this page's colour, icons and buttons. @param {any} S @param {any} D */
const drawOf = (S, D) => ({
  D: engineOf(D), W: D.cm.surface.agent.repair, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), icon, btn, form: S.form,
  rules: Object.fromEntries(D.cm.checks.rules.filter((/** @type {any} */ r) => r.test?.spec).map((/** @type {any} */ r) => [r.test.spec, { short: r.short, glyph: D.cm.kinds.kinds[r.kind]?.glyph ?? 'wand' }])),
  entries: Object.keys(circuitsOf(S)).length, chips: D.cm.look.agent.checks * 2,
});

/** A run's capability, as its run read or its runs row names it. @param {any} S @param {string | null} id */
function capOfRun(S, id) {
  if (!id) return null;
  const a = answerOf(S, `run:${id}`);
  return a.state === 'ok' ? a.value?.run?.capability?.subject ?? null : null;
}
/** @param {any} S @param {any} D */
export function capOf(S, D) {
  if (S.repair?.at) return S.repair.at;
  const t = activeOf(S);
  if (!t) return null;
  if (t.kind === 'run') return capOfRun(S, t.run);
  if (t.kind === 'compare') return capOfRun(S, t.runs?.[t.runs.length - 1] ?? null);
  if (t.kind === 'newrun') return t.cap ?? capOfRun(S, t.source);
  return null;
}

/** What the last approval did to the first capability it touched, before and after. @param {any} S @param {any} D */
function stripOf(S, D) {
  const R = S.repair;
  if (!R?.last) return '';
  const h = drawOf(S, D), W = D.cm.surface.panels.strip;
  return `<section class="sej-strip" data-t="rp-strip" aria-label="${esc(W.title)}"><h2>${esc(W.title)}</h2>${stripHtmlOf(stripOfSources(R.last.before, R.last.after, { D: h.D }), { D: h.D, W, paint: h.paint })}</section>`;
}
/** What author-capability was asked and answered for each capability approved here, or why it was not sent. @param {any} S @param {any} D */
function authoredOf(S, D) {
  const W = D.cm.surface.agent.repair, R = S.repair ?? {};
  const caps = Object.keys(R.sources ?? {});
  if (!caps.length) return '';
  return `<ol class="rp-list" data-t="rp-authored">${caps.map((cap) => {
    const q = requestOf(S, D, cap), a = R.answers?.[cap];
    const said = a ? fill(W.answers[a.ok ? a.status : 'other'] ?? W.answers.other, { cap, digest: a.digest ?? '', code: a.code ?? '' }) : 'why' in q ? q.why : fill(W.authoring, { cap });
    return `<li class="rp-item" data-t="rp-authored:${esc(cap)}">${icon(a?.ok ? 'check-circle' : 'why' in q || (a && !a.ok) ? 'alert' : 'publish')}<span>${esc(said)}</span></li>`;
  }).join('')}</ol>`;
}

/** @param {any} S @param {any} D */
export function dockHtmlOf(S, D) {
  const R = S.repair;
  if (!R?.open) return '';
  const h = drawOf(S, D), w = worldOf(S, D), key = capOf(S, D), W = D.cm.surface.agent.repair;
  const tail = `${stripOf(S, D)}${authoredOf(S, D)}`;
  if (R.estate) return `<aside class="ag-dock rp-dock is-estate" aria-label="${esc(W.estate)}"><header>${icon('sparkle')}<div><b>${esc(W.panel)}</b><small>${esc(W.ask)}</small></div>${btn('rp-close', { repair: { open: false } }, icon('x'), 'tb icon-only')}</header>${dock.estateHtmlOf(dock.estateViewOf(w, optsOf(S, D)), h)}${tail}</aside>`;
  const html = dock.dockHtmlOf(key && w[key] ? dock.dockViewOf(w, key, optsOf(S, D)) : key && circuitsOf(S)[key] ? { key, items: [], groups: [], circuit: [], unread: W.unserved, designation: null } : null, h);
  return tail ? html.replace(/<\/aside>$/, `${tail}</aside>`) : html;
}

/**
 * What author-capability takes for one capability's approved source: its declaration whole and the digest its circuit read carried, as
 * Maintenance composes it, or why it is not sent. @param {any} S @param {any} D @param {string} cap
 */
function requestOf(S, D, cap) {
  const c = circuitsOf(S)[cap], digest = c?.source?.authority?.digest ?? null;
  return authorRequestOf({ E: { circuits: c ? { [cap]: c } : {} }, repair: { sources: { [cap]: S.repair?.sources?.[cap] }, digests: S.repair?.digests ?? {} } }, { ...D.cm, catalogue: { digests: digest ? { [cap]: digest } : {} } }, cap);
}
/** The run an approval names: author-capability, by its role, with one capability's declaration. @param {any} D @param {string} cap @param {any} request */
const sendOf = (D, cap, request) => ({ key: `author:${cap}`, as: 'author', id: D.commands.catalogue.runs.find((/** @type {any} */ r) => r.as === 'author').id, cap, request });

/** What an author-capability run answered, kept against its capability. @param {any} S @param {string} cap @param {{ output?: any, code?: string | null }} ran */
export function authoredStep(S, cap, ran) {
  const a = authoredAnswerOf(ran), R = S.repair ?? {};
  return { ...S, repair: { ...R, answers: { ...R.answers, [cap]: a }, ...(a.ok && a.digest ? { digests: { ...R.digests, [cap]: a.digest } } : {}) } };
}

/** What the person or the agent does with a repair. @param {any} S @param {any} D @param {any} c */
export function repairStep(S, D, c) {
  const R = { items: {}, learned: [], auto: {}, done: {}, applied: NONE, sources: {}, answers: {}, ...(S.repair ?? {}) };
  if (c.open !== undefined) { const open = c.open === 'toggle' ? !R.open : !!c.open; return { ...S, repair: { ...R, open, ...(open ? {} : { estate: false, at: null, last: null }) } }; }
  if (c.estate) return { ...S, repair: { ...R, open: true, estate: true } };
  if (c.visit || c.inspect) return { ...S, repair: { ...R, open: true, estate: false, at: c.visit ?? c.inspect } };
  if (c.pause) return { ...S, repair: { ...R, pilot: { ...R.pilot, [c.pause]: false } } };
  const w = worldOf(S, D), o = optsOf(S, D), key = capOf(S, D);
  /**
   * Edits applied and learned from; what they did to the first capability they touch kept for the strip; each capability they change named
   * for author-capability with its source as the approvals leave it. @param {any[]} its @param {any} extra
   */
  const land = (its, extra) => {
    const edits = its.flatMap((x) => x.edits);
    if (!edits.length) return S;
    const applied = [...R.applied, ...edits], after = applySejEdits(w, edits), k = its[0]?.key;
    const items = { ...R.items, ...Object.fromEntries(its.filter((x) => x.it).map((x) => [x.id, { ...x.it, state: 'approved' }])) };
    const learned = [...R.learned, ...its.filter((x) => x.it).map((x, i) => ({ id: `learned-${R.learned.length + (J.repairs.learned ?? []).length + i + 1}`, rule: x.it.finding.rule, vars: dock.varsOf(w, x.it, D.cm.surface.agent.repair.noStep), edits: x.edits, ...(x.words ? { words: x.words } : {}), by: 'person' }))];
    const caps = [...new Set(its.map((x) => x.key))];
    const sources = { ...R.sources, ...Object.fromEntries(caps.map((cap) => [cap, after[cap]])) };
    const N = { ...S, repair: { ...R, applied, items, learned, sources, answers: Object.fromEntries(Object.entries(R.answers).filter(([cap]) => !caps.includes(cap))), ...(k ? { last: { key: k, before: w[k], after: after[k] } } : {}), ...extra } };
    const send = caps.map((cap) => ({ cap, q: requestOf(N, D, cap) })).filter((x) => !('why' in x.q)).map((x) => sendOf(D, x.cap, /** @type {any} */ (x.q).request));
    return { ...N, send: [...N.send, ...send] };
  };
  const all = [...(key && w[key] ? dock.dockViewOf(w, key, o).items : []), ...o.plan.items.map((/** @type {any} */ x) => ({ ...x, id: dock.rid(x.key, x.finding) }))];
  if (c.start) { const it = all.find((x) => x.id === c.start); return it ? { ...S, repair: { ...R, items: { ...R.items, [it.id]: { ...it, state: 'proved' } } } } : S; }
  if (c.approve) {
    const it = R.items[c.approve] ?? all.find((x) => x.id === c.approve);
    if (!it) return S;
    const words = it.repair.edits.length ? null : String(S.form?.[`rp-${it.id}`] ?? dock.draftOf(w, it, o).words);
    return land([{ id: it.id, key: it.key, it, edits: words ? dock.wordsOf(it, words) : it.repair.edits, words }], {});
  }
  if (c.approveRule) return land(Object.values(R.items).filter((/** @type {any} */ x) => x.key === key && x.finding.rule === c.approveRule && x.state === 'proved').map((/** @type {any} */ it) => ({ id: it.id, key: it.key, it, edits: it.repair.edits })), {});
  if (c.auto || c.pilot) {
    // A pattern approved as one, or on autopilot: every repair of the rule whose proof holds; one whose proof fails stays with the person.
    const rule = c.auto ?? c.pilot, pilot = !!c.pilot && dock.stableOf(o.plan, rule, o);
    if (c.pilot && !pilot) return S;
    const its = dock.patternOf(w, o.plan, rule, o), ok = its.filter((/** @type {any} */ x) => x.holds), caps = /** @type {Record<string, number>} */ ({});
    for (const x of ok) caps[x.key] = (caps[x.key] ?? 0) + 1;
    return land(ok.map((/** @type {any} */ x) => ({ id: x.id, key: x.key, it: null, edits: x.edits })), { done: { ...R.done, [rule]: (R.done[rule] ?? 0) + ok.length }, ...(pilot ? { auto: { ...R.auto, [rule]: true }, pilot: { ...R.pilot, [rule]: true }, digest: [...(R.digest ?? []), { rule, repaired: ok.length, exceptions: its.length - ok.length, capabilities: caps }] } : {}) });
  }
  return S;
}
