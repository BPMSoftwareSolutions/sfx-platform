// @ts-check
/**
 * Maintenance's adapter for the repair agent's dock (sej/js/dock.js), on its capability and catalogue pages: its world, its handler and its words,
 * and nothing else of the dock. The dock is the shell's panel `agent` (shell.js mountShell dock); the page draws into its body what this module
 * answers. Pure: the page, the review page and the tests run the same code.
 *
 *   worldOf(S, D)            every circuit the page has read whole, as its SEJ source (dock.js sourceOfCircuit), each repair the person approved
 *                            applied in order; once per estate and per approval
 *   unreadOf(S, D)           why a capability's feature spec isn't read (W.unserved), or null where its circuit holds one: no published read
 *                            serves a capability's spec yet, so the dock says so in place of what it can't check
 *   dockHtmlOf(S, D)         the dock: the open capability's repairs, its circuit checks' own repairs (`fix`), or, with none open, the estate's
 *   repairsPanelOf(S, D)     "Repair across the estate", in the review
 *   countOf(S, D)            how many findings the toolbar's Agent counts on the open capability
 *   repairStep(S, T, D, c, step)   the dock's commands: open, estate, visit, inspect, start, approve, approveRule, auto, pilot, pause
 *   authoredHtmlOf(S, D)     the approved repairs in the change set, each capability's declaration whole, as author-capability takes it
 *   authorRequestOf(S, D, cap)    { command, request } author-capability takes for one capability's approved source, or null with why not
 *   authoredAnswerOf(ran)    what its run answered: { ok, status, digest, code }
 *
 * Approving a repair keeps the source it leaves in the state (S.repair.sources). Nothing is sent until the person says Author them, and then one
 * author-capability admission goes per capability, with the definition digest the catalogue read as its expected digest. A capability the page
 * did not read whole is never authored: its declaration would lose what was not read.
 */
import * as dock from '../../sej/js/dock.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { repairPlanOf } from '../../sej/js/repair.js';
import { J } from '../../sej/js/data.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { paintOf } from '../../agent/js/syntax.js';
import { findingsOf } from './model.js';
import { btn, icon } from './lens.js';
import { RUNS } from './runs.js';

/** The engine's own data the dock and its strip read (sej/data: the recipes, how a circuit is drawn from SEJ, the kernels' operators), beside
 * this page's. @type {WeakMap<any, any>} */
const engines = new WeakMap();
/** @param {any} D */
const engineOf = (D) => { if (!engines.has(D)) engines.set(D, { ...D, repairs: J.repairs, sej: J.sej, kernel: { sej: J.operators.sej } }); return engines.get(D); };

/** The circuits the page has read whole, by ID: a circuit whose reads were refused is no source. @param {any} S */
const readOf = (S) => Object.keys(S.E.circuits).filter((k) => live(S.E.circuits[k]) && !S.E.circuits[k].unread?.['/']);

/** Every circuit read, as its SEJ source, once per estate. @type {WeakMap<any, Record<string, any>>} */
const bases = new WeakMap();
/** The world with the approved repairs applied, once per estate and per approval. @type {WeakMap<any, WeakMap<any, Record<string, any>>>} */
const worlds = new WeakMap();
/** @param {any} S @param {any} D */
export function worldOf(S, D) {
  if (!bases.has(S.E)) bases.set(S.E, Object.fromEntries(readOf(S).map((k) => [k, dock.sourceOfCircuit(S.E, engineOf(D), k)])));
  const base = /** @type {Record<string, any>} */ (bases.get(S.E)), held = S.repair?.sources;
  if (!held || !Object.keys(held).length) return base;
  if (!worlds.has(S.E)) worlds.set(S.E, new WeakMap());
  const by = /** @type {WeakMap<any, Record<string, any>>} */ (worlds.get(S.E));
  if (!by.has(held)) by.set(held, { ...base, ...held });
  return /** @type {Record<string, any>} */ (by.get(held));
}

/** Why a capability's spec isn't read, or null where its source holds one. @param {any} S @param {any} D */
export const unreadOf = (S, D) => (/** @type {string} */ k) => (worldOf(S, D)[k]?.feature ? null : D.surface.agent.repair.unserved);

/** Every spec the page holds, by ID. @param {any} S @param {any} D */
const specsOf = (S, D) => Object.fromEntries(Object.entries(worldOf(S, D)).filter(([, s]) => s.feature).map(([k, s]) => [k, s.feature]));

/** The recipes, with the rules the person put on autopilot. @param {any} S @param {any} D */
const recipesOf = (S, D) => J.repairs.recipes.map((/** @type {any} */ r) => (S.repair?.auto?.[r.rule] ? { ...r, auto: true } : r));

/** The estate's repair plan, once per world. @type {WeakMap<any, any>} */
const plans = new WeakMap();
/** @param {any} S @param {any} D */
const planOf = (S, D) => { const w = worldOf(S, D); if (!plans.has(w)) plans.set(w, repairPlanOf(w, { recipes: recipesOf(S, D), specs: specsOf(S, D) })); return plans.get(w); };

/** What the dock is given whatever is open. @param {any} S @param {any} D */
const base = (S, D) => {
  const W = D.surface.agent.repair;
  return { recipes: recipesOf(S, D), specs: specsOf(S, D), learned: [...(J.repairs.learned ?? []), ...(S.repair?.learned ?? [])], stable: J.repairs.stable, drafts: W.drafts, noStep: W.noStep, unread: unreadOf(S, D),
    // A capability a block-level circuit check stands on is held back: nothing is approved on it until a person repairs that first.
    blocked: (/** @type {string} */ k) => !!S.E.circuits[k] && findingsOf(S.E, k, D).some((f) => f.rule.severity === 'danger') };
};
/** What the dock is given, from this page's data and state. @param {any} S @param {any} D */
const dockOf = (S, D) => ({ ...base(S, D), state: S.repair ?? {}, plan: planOf(S, D) });

/** The helpers the dock draws with: this page's words, colour, icons and buttons. @param {any} S @param {any} D */
const drawOf = (S, D) => ({
  D: engineOf(D), W: D.surface.agent.repair, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), icon, btn, form: S.form,
  rules: Object.fromEntries(D.checks.rules.filter((/** @type {any} */ r) => r.test.spec).map((/** @type {any} */ r) => [r.test.spec, { short: r.short, glyph: D.kinds.kinds[r.kind]?.glyph ?? 'wand' }])),
  entries: D.catalogue?.entries ?? '—', chips: D.look.agent.checks * 2,
});

/** The open capability's circuit checks that carry a repair of their own, offered as the dock's structural fixes. @param {any} S @param {any} D */
const circuitFixesOf = (S, D) => findingsOf(S.E, S.cap, D).filter((f) => !f.rule.test?.spec && f.rule.repair?.edit).map((f) => ({ rule: f.rule.id, title: f.rule.title, key: f.key ?? null }));

/** The open capability's dock view, or null with none open. @param {any} S @param {any} D */
const viewOf = (S, D) => (S.cap && S.E.circuits[S.cap] ? dock.dockViewOf(worldOf(S, D), S.cap, { ...dockOf(S, D), circuit: circuitFixesOf(S, D) }) : null);

/** The dock: on a capability, its repairs; on the catalogue, the estate's. @param {any} S @param {any} D */
export const dockHtmlOf = (S, D) => {
  const v = viewOf(S, D);
  return v ? dock.dockHtmlOf(v, drawOf(S, D)) : `<aside class="ag-dock rp-dock" aria-label="${esc(D.surface.agent.repair.panel)}">${repairsPanelOf(S, D)}</aside>`;
};

/** Across the estate: each rule's counts, its pattern cards, the digest and the held queue. @param {any} S @param {any} D */
export const repairsPanelOf = (S, D) => dock.estateHtmlOf(dock.estateViewOf(worldOf(S, D), dockOf(S, D)), drawOf(S, D));

/** How many findings the toolbar's Agent counts on the open capability: its repairs still open and its circuit checks' fixes. @param {any} S @param {any} D */
export const countOf = (S, D) => { const v = viewOf(S, D); return v ? v.items.filter((/** @type {any} */ x) => x.state !== 'approved').length + v.circuit.length : 0; };

/** Every repair the dock can name on this page: the open capability's, and the estate plan's. @param {any} S @param {any} D */
const allOf = (S, D) => [...(viewOf(S, D)?.items ?? []), ...planOf(S, D).items.map((/** @type {any} */ x) => ({ ...x, id: dock.rid(x.key, x.finding) }))];

/** A repair's edits applied to the capability as the repairs before it left it: the source it leaves, held for author-capability. @param {any} S @param {any} D @param {any} R @param {string} cap @param {any[]} edits */
const applied = (S, D, R, cap, edits) => ({ ...R.sources, [cap]: applySejEdits(worldOf({ ...S, repair: R }, D), edits)[cap] });

/** A settled repair, kept as a learned example. @param {any} S @param {any} D @param {any} R @param {any} it @param {any[]} edits @param {string | null} words */
const learnedOf = (S, D, R, it, edits, words) => ({ id: `learned-${R.learned.length + (J.repairs.learned ?? []).length + 1}`, rule: it.finding.rule, vars: dock.varsOf(worldOf(S, D), it, D.surface.agent.repair.noStep), edits, ...(words ? { words } : {}), by: 'person' });

/**
 * What the person or the agent does with a repair. The page toggles the shell's dock for `open`; here the state only follows it.
 * @param {any} S @param {any} T the state after the step's bookkeeping @param {any} D @param {any} c @param {(S: any, c: any, D: any) => any} step
 */
export function repairStep(S, T, D, c, step) {
  const R = { items: {}, learned: [], auto: {}, done: {}, sources: {}, ...(S.repair ?? {}) };
  if (c.open !== undefined) return { ...T, repair: { ...R, open: c.open === 'toggle' ? !R.open : c.open } };
  if (c.estate) return { ...step(S, { go: 'review' }, D), panel: 'repairs', repair: { ...R, open: false } };
  if (c.visit) return { ...T, repair: { ...R, at: c.visit } };
  if (c.inspect) return { ...step(S, { open: c.inspect }, D), repair: { ...R, open: true } };
  if (c.pause) return { ...T, repair: { ...R, pilot: { ...R.pilot, [c.pause]: false } } };
  if (c.approveRule) {
    // The proved repairs of one rule on this capability, approved as one.
    let N = R;
    for (const it of Object.values(R.items).filter((/** @type {any} */ x) => x.key === S.cap && x.finding.rule === c.approveRule && x.state === 'proved')) N = { ...N, sources: applied(S, D, N, it.key, it.repair.edits), items: { ...N.items, [it.id]: { ...it, state: 'approved' } }, learned: [...N.learned, learnedOf(S, D, N, it, it.repair.edits, null)] };
    return { ...T, repair: N };
  }
  if (c.start) {
    const it = allOf(S, D).find((x) => x.id === c.start);
    return it ? { ...T, sel: it.key === S.cap ? it.finding.part : S.sel, editor: null, panel: null, repair: { ...R, items: { ...R.items, [it.id]: { ...it, state: 'proved' } } } } : T;
  }
  if (c.approve) {
    const it = R.items[c.approve] ?? allOf(S, D).find((x) => x.id === c.approve);
    if (!it) return T;
    const d = it.repair.edits.length ? null : String(S.form?.[`rp-${it.id}`] ?? dock.draftOf(worldOf(S, D), it, dockOf(S, D)).words), edits = d ? dock.wordsOf(it, d) : it.repair.edits;
    return { ...T, repair: { ...R, sources: applied(S, D, R, it.key, edits), items: { ...R.items, [it.id]: { ...it, state: 'approved' } }, learned: [...R.learned, learnedOf(S, D, R, it, edits, d)] } };
  }
  if (c.auto || c.pilot) {
    // A pattern approved as one, or on autopilot: every repair of the rule whose proof holds, applied with the engine's own edits; one whose proof
    // fails is an exception, left for the person. Autopilot keeps a digest of what it did.
    const rule = c.auto ?? c.pilot, pilot = !!c.pilot && dock.stableOf(planOf(S, D), rule, dockOf(S, D));
    if (c.pilot && !pilot) return T;
    let N = R, n = 0, out = 0; /** @type {Record<string, number>} */ const caps = {};
    for (const it of dock.patternOf(worldOf(S, D), planOf(S, D), rule, dockOf(S, D))) { if (!it.holds) { out += 1; continue; } N = { ...N, sources: applied(S, D, N, it.key, it.edits) }; n += 1; caps[it.key] = (caps[it.key] ?? 0) + 1; }
    return { ...T, repair: { ...N, done: { ...N.done, [rule]: (N.done[rule] ?? 0) + n }, ...(pilot ? { auto: { ...N.auto, [rule]: true }, pilot: { ...N.pilot, [rule]: true }, digest: [...(N.digest ?? []), { rule, repaired: n, exceptions: out, capabilities: caps }] } : {}) } };
  }
  return T;
}

// ------------------------------------------------------------------ authoring what was approved

/** The definition digest the catalogue's read gave a capability, or null. @param {any} D @param {string} cap */
const digestOf = (D, cap) => (D.catalogue?.digests ?? {})[cap] ?? null;

/**
 * What author-capability takes for one capability's approved source: its declaration whole (its intent, its inputs, its outcomes, its steps as
 * the catalogue's step form writes them: each with its slot's platform and its configuration, the approved expression in place), with the
 * digest the catalogue read as the one it must still be. Null, with why, for a capability the page did not read whole.
 * @param {any} S @param {any} D @param {string} cap @returns {{ command: string, request: any } | { why: string }}
 */
export function authorRequestOf(S, D, cap) {
  const W = D.surface.agent.repair, c = S.E.circuits[cap], src = S.repair?.sources?.[cap];
  if (!c || !src) return { why: fill(W.unreadWhole, { cap }) };
  const ops = (c.operations ?? []).filter(live), slots = (c.slots ?? []).filter(live);
  // What the declaration takes must all have been read: the circuit, its steps and their bindings, its inputs and their types, its outcomes, its
  // intent. A part no read carried would be sent as nothing, and the estate would store the capability without it.
  const unread = Object.keys(c.unread ?? {}).some((p) => p === '/' || /^\/(operations|slots|given|then|words\/intent)(\/|$)/.test(p));
  const missing = ops.some((/** @type {any} */ o) => !o.configuration && typeof o.binding !== 'string') || src.given.some((/** @type {any} */ f) => !f.type) || !c.words?.intent;
  if (unread || missing) return { why: fill(W.unreadWhole, { cap }) };
  const steps = ops.map((/** @type {any} */ o) => {
    const s = src.steps.find((/** @type {any} */ x) => x.name === o.name);
    let configuration; try { configuration = o.configuration ?? JSON.parse(o.binding); } catch { configuration = { statement: o.binding }; }
    return { name: o.name, platform: slots.find((/** @type {any} */ x) => x.id === o.slot)?.platform ?? null, configuration: s?.expression ? { ...configuration, expression: s.expression } : configuration };
  });
  const declaration = { id: cap, intent: c.words?.intent ?? null, outcome: c.words?.outcome ?? null, given: { fields: src.given.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, required: f.required !== false })) }, then: { variants: src.outcomes.map((/** @type {any} */ o) => o.id) }, steps };
  return { command: RUNS.author.capability, request: { declaration, expectedDigest: digestOf(D, cap) } };
}

/** What an author-capability run answered: authored or unchanged, with the digest the estate stores; else its status or code. @param {{ output?: any, code?: string | null }} ran */
export function authoredAnswerOf(ran) {
  const a = ran.output ?? null, status = a?.status ?? null;
  return { ok: RUNS.author.done.includes(status), status, digest: a?.digest ?? null, missing: a?.missing ?? [], code: status ?? ran.code ?? null };
}

/** The approved repairs in the change set: each capability's declaration whole, and what author-capability answered it. @param {any} S @param {any} D */
export function authoredHtmlOf(S, D) {
  const W = D.surface.agent.repair, caps = Object.keys(S.repair?.sources ?? {});
  if (!caps.length) return '';
  const paint = (/** @type {string} */ t) => paintOf(D.languages, 'json', t);
  const rows = caps.map((cap) => {
    const q = authorRequestOf(S, D, cap), a = S.repair?.answers?.[cap];
    const said = a ? `<p class="ed-note" data-t="rp-answer:${esc(cap)}">${icon(a.ok ? 'check-circle' : 'alert')}${esc(fill(W.answers[a.ok ? a.status : 'other'] ?? W.answers.other, { cap, digest: a.digest ?? '', code: a.code ?? '' }))}${a.missing.length ? ` ${esc(fill(W.missing, { missing: a.missing.join(', ') }))}` : ''}</p>` : '';
    const body = 'why' in q ? `<p class="ed-note">${icon('alert')}${esc(q.why)}</p>` : `<pre class="sej-out" data-t="rp-declaration:${esc(cap)}">${paint(JSON.stringify(q.request, null, 2))}</pre>`;
    // What the person approved in the spec alone has nowhere to go yet: the declaration author-capability composes carries no spec.
    const spec = JSON.stringify(S.repair.sources[cap]?.feature ?? null) !== JSON.stringify(bases.get(S.E)?.[cap]?.feature ?? null) ? `<p class="ed-note" data-t="rp-spec-unsent:${esc(cap)}">${icon('alert')}${esc(fill(W.specNotSent, { cap }))}</p>` : '';
    return `<li class="cs-cap" data-t="rp-authored:${esc(cap)}"><h4>${icon(D.kinds.kinds.capability.glyph)}${esc(cap)}</h4>${body}${spec}${said}</li>`;
  }).join('');
  const ready = caps.some((cap) => !('why' in authorRequestOf(S, D, cap)) && !S.repair?.answers?.[cap]?.ok);
  return `<section class="lens panel" data-t="rp-authored" aria-label="${esc(W.authored)}"><header class="lens-head tone-violet"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(W.authored)}</h2><p>${esc(fill(W.authoredSub, { n: caps.length }))}</p></div><div class="chips">${btn('rp-author', { repair: { author: true } }, `${icon('publish')}<span>${esc(W.author)}</span>`, 'act primary', !ready || !!S.repair?.authoring)}</div></header><ul class="cs-list">${rows}</ul></section>`;
}
