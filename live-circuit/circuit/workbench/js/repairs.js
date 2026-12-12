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
 *   repairStep(S, T, D, c, step)   the dock's commands: open, estate, visit, inspect, start, approve, approveRule, auto, pilot, pause, sweep
 *   authoredHtmlOf(S, D)     the approved repairs in the change set, each capability's declaration whole, as author-capability takes it
 *   authorRequestOf(S, D, cap)    { command, request } author-capability takes for one capability's approved source, or null with why not
 *   authoredAnswerOf(ran)    what its run answered: { ok, status, digest, code }
 *   revealOf(S, D)           the open part's SEJ beside the piece of its capability's spec it comes from, linked; what no read carried, said
 *   fixturesHtmlOf(S, D)     the open capability's fixtures in its Run lens, each run drawn as the engine runs it, every provider mocked
 *   fixturesStep(S, T, D, which)   run its fixtures (which: true for all, or one fixture's label to show alone)
 *   keptRepairOf(R)          what of the dock's state the tab keeps with the change set across a reload, and restores (the approvals), or null
 *
 * Approving a repair keeps the source it leaves in the state (S.repair.sources), with the definition digest the catalogue read for its capability
 * as it was approved (S.repair.digests). Nothing is sent until the person says Author them, and then one author-capability admission goes per
 * capability, with that digest as its expected digest: a capability without one is not sent. A capability the page did not read whole is never
 * authored: its declaration would lose what was not read.
 */
import { engineOf } from './engine.js';
import { applySejEdits, fixtureRunOf } from '../../sej/js/from-sej.js';
import { answered, fixtureHtmlOf, linkedRevealHtmlOf } from '../../sej/js/sej-strip.js';
import { specOfPart } from '../../sej/js/feature.js';
import { repairPlanOf } from '../../sej/js/repair.js';
import { J } from '../../sej/js/data.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { paintOf } from '../../agent/js/syntax.js';
import { findingsOf, toAuthorOf } from './model.js';
import { btn, icon } from './lens.js';
import { RUNS } from './runs.js';
import * as dock from '../../sej/js/dock.js';

/** The circuits the page has read whole, by ID: a circuit whose reads were refused is no source. @param {any} S */
const readOf = (S) => Object.keys(S.E.circuits).filter((k) => live(S.E.circuits[k]) && !S.E.circuits[k].unread?.['/']);

/** Every circuit read, as its SEJ source, once per estate. @type {WeakMap<any, Record<string, any>>} */
const bases = new WeakMap();
/** The world with the approved repairs applied, once per estate and per approval. @type {WeakMap<any, WeakMap<any, Record<string, any>>>} */
const worlds = new WeakMap();
/** An approved source stands in the world only on a circuit this page read whole; the rest wait, kept, until theirs is read. @param {any} S @param {any} D */
export function worldOf(S, D) {
  if (!bases.has(S.E)) bases.set(S.E, Object.fromEntries(readOf(S).map((k) => [k, dock.sourceOfCircuit(S.E, engineOf(D), k)])));
  const base = /** @type {Record<string, any>} */ (bases.get(S.E)), held = S.repair?.sources;
  if (!held || !Object.keys(held).length) return base;
  if (!worlds.has(S.E)) worlds.set(S.E, new WeakMap());
  const by = /** @type {WeakMap<any, Record<string, any>>} */ (worlds.get(S.E));
  if (!by.has(held)) by.set(held, { ...base, ...Object.fromEntries(Object.entries(held).filter(([k]) => k in base)) });
  return /** @type {Record<string, any>} */ (by.get(held));
}

/**
 * How many parts of its capability's declaration an approval changes, as author-capability is sent them: each step whose expression it changed,
 * each outcome whose selection it changed or added, each input it added. What it changed in the spec alone goes nowhere yet (specNotSent).
 * @param {any} S @param {any} D @param {string} cap
 */
export function approvedChangesOf(S, D, cap) {
  worldOf(S, D);
  const was = bases.get(S.E)?.[cap], now = S.repair?.sources?.[cap];
  if (!was || !now) return 0;
  const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
  return now.steps.filter((/** @type {any} */ s) => s.expression && !same(was.steps.find((/** @type {any} */ x) => x.name === s.name)?.expression, s.expression)).length
    + now.outcomes.filter((/** @type {any} */ o) => !same(was.outcomes.find((/** @type {any} */ x) => x.id === o.id)?.when, o.when)).length
    + now.given.filter((/** @type {any} */ g) => !was.given.some((/** @type {any} */ x) => x.name === g.name)).length;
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
/**
 * Where the sweep stands. On the page's own sweep (js/sweep-of.js, made from this page's reads) a class whose route is the reader
 * (sej/data/repairs.json routes) is settled already, for this page's reader is that reader and reads its field (js/graph-of.js: every scenario a
 * capability lists, and the scenario each step runs). On a sweep read elsewhere (the design's estate, in a replay) it settles when the person
 * reads it. The rest are where the person took them.
 * @param {any} R @param {any} D
 */
const sweepStateOf = (R, D) => (D.sweep?.read?.tool !== D.surface.agent.sweep.tool ? (R?.sweep ?? {})
  : { ...(R?.sweep ?? {}), read: { ...Object.fromEntries(J.repairs.classes.filter((/** @type {any} */ c) => c.route === 'read').map((/** @type {any} */ c) => [c.class, true])), ...(R?.sweep?.read ?? {}) } });

/** What the dock is given, from this page's data and state: the sweep across both designations where the page has read it (D.sweep). @param {any} S @param {any} D */
const dockOf = (S, D) => ({ ...base(S, D), state: { ...(S.repair ?? {}), sweep: sweepStateOf(S.repair, D) }, plan: planOf(S, D),
  sweep: D.sweep ?? null, classes: J.repairs.classes, kernels: J.kernels, designation: (/** @type {string} */ k) => S.E.circuits[k]?.namespace ?? null });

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

/**
 * The approvals, each capability with the definition digest the catalogue read for it as it was first approved: the one author-capability must
 * still find, so a declaration changed since (a reload included) is refused, never overwritten. A capability approved again is authored again.
 * @param {any} D @param {any} R the dock's state before @param {any} N after
 */
const approvedOf = (D, R, N) => ({ ...N,
  digests: Object.fromEntries(Object.keys(N.sources).map((k) => [k, N.digests?.[k] ?? digestOf(D, k)])),
  answers: Object.fromEntries(Object.entries(N.answers ?? {}).filter(([k]) => N.sources[k] === R.sources?.[k])) });


/**
 * What of the dock's state the tab keeps with the change set, so a reload loses no approval: what the person approved, the digests it stands on,
 * what was learned and done, and what the estate answered; not where the dock stands. Null when nothing is approved. What a tab kept is restored
 * through it too: an approval stands in the world once its capability's circuit is read (worldOf), and waits, kept, until then. @param {any} R
 */
export const keptRepairOf = (R) => (Object.keys(R?.sources ?? {}).length
  ? { items: R.items ?? {}, learned: R.learned ?? [], auto: R.auto ?? {}, done: R.done ?? {}, sources: R.sources, digests: R.digests ?? {}, answers: R.answers ?? {}, ...(R.pilot ? { pilot: R.pilot } : {}), ...(R.digest ? { digest: R.digest } : {}) }
  : null);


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
  // The sweep across both designations: a class opened, read, approved as a pattern, or put on autopilot (sej/js/dock.js sweepViewOf).
  if (c.sweep) return { ...T, repair: { ...R, sweep: { ...R.sweep, [c.sweep.act]: { ...R.sweep?.[c.sweep.act], [c.sweep.cls]: true } } } };
  if (c.approveRule) {
    // The proved repairs of one rule on this capability, approved as one.
    let N = R;
    for (const it of Object.values(R.items).filter((/** @type {any} */ x) => x.key === S.cap && x.finding.rule === c.approveRule && x.state === 'proved')) N = { ...N, sources: applied(S, D, N, it.key, it.repair.edits), items: { ...N.items, [it.id]: { ...it, state: 'approved' } }, learned: [...N.learned, learnedOf(S, D, N, it, it.repair.edits, null)] };
    return { ...T, repair: approvedOf(D, R, N) };
  }
  if (c.start) {
    const it = allOf(S, D).find((x) => x.id === c.start);
    return it ? { ...T, sel: it.key === S.cap ? it.finding.part : S.sel, editor: null, panel: null, repair: { ...R, items: { ...R.items, [it.id]: { ...it, state: 'proved' } } } } : T;
  }
  if (c.approve) {
    const it = R.items[c.approve] ?? allOf(S, D).find((x) => x.id === c.approve);
    if (!it) return T;
    const d = it.repair.edits.length ? null : String(S.form?.[`rp-${it.id}`] ?? dock.draftOf(worldOf(S, D), it, dockOf(S, D)).words), edits = d ? dock.wordsOf(it, d) : it.repair.edits;
    return { ...T, repair: approvedOf(D, R, { ...R, sources: applied(S, D, R, it.key, edits), items: { ...R.items, [it.id]: { ...it, state: 'approved' } }, learned: [...R.learned, learnedOf(S, D, R, it, edits, d)] }) };
  }
  if (c.auto || c.pilot) {
    // A pattern approved as one, or on autopilot: every repair of the rule whose proof holds, applied with the engine's own edits; one whose proof
    // fails is an exception, left for the person. Autopilot keeps a digest of what it did.
    const rule = c.auto ?? c.pilot, pilot = !!c.pilot && dock.stableOf(planOf(S, D), rule, dockOf(S, D));
    if (c.pilot && !pilot) return T;
    let N = R, n = 0, out = 0; /** @type {Record<string, number>} */ const caps = {};
    for (const it of dock.patternOf(worldOf(S, D), planOf(S, D), rule, dockOf(S, D))) { if (!it.holds) { out += 1; continue; } N = { ...N, sources: applied(S, D, N, it.key, it.edits) }; n += 1; caps[it.key] = (caps[it.key] ?? 0) + 1; }
    return { ...T, repair: approvedOf(D, R, { ...N, done: { ...N.done, [rule]: (N.done[rule] ?? 0) + n }, ...(pilot ? { auto: { ...N.auto, [rule]: true }, pilot: { ...N.pilot, [rule]: true }, digest: [...(N.digest ?? []), { rule, repaired: n, exceptions: out, capabilities: caps }] } : {}) }) };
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
  // Without the digest the estate holds, a declaration changed since could not be caught, so nothing is sent.
  const expected = S.repair?.digests?.[cap] ?? digestOf(D, cap);
  if (!expected) return { why: fill(W.undigested, { cap }) };
  const steps = ops.map((/** @type {any} */ o) => {
    const s = src.steps.find((/** @type {any} */ x) => x.name === o.name);
    let configuration; try { configuration = o.configuration ?? JSON.parse(o.binding); } catch { configuration = { statement: o.binding }; }
    return { name: o.name, platform: slots.find((/** @type {any} */ x) => x.id === o.slot)?.platform ?? null, configuration: s?.expression ? { ...configuration, expression: s.expression } : configuration };
  });
  const declaration = { id: cap, intent: c.words?.intent ?? null, outcome: c.words?.outcome ?? null, given: { fields: src.given.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, required: f.required !== false })) }, then: { variants: src.outcomes.map((/** @type {any} */ o) => o.id) }, steps };
  return { command: RUNS.author.capability, request: { declaration, expectedDigest: expected } };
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
    const q = authorRequestOf(S, D, cap), a = S.repair?.answers?.[cap], sent = S.repair?.sent?.[cap];
    const said = sent != null && !a ? `<p class="ed-note ok" data-t="rp-sent:${esc(cap)}">${icon('check-circle')}${esc(fill(W.sent, { cap, id: String(sent).padStart(4, '0') }))}</p>` : a ? `<p class="ed-note" data-t="rp-answer:${esc(cap)}">${icon(a.ok ? 'check-circle' : 'alert')}${esc(fill(W.answers[a.ok ? a.status : 'other'] ?? W.answers.other, { cap, digest: a.digest ?? '', code: a.code ?? '' }))}${a.missing.length ? ` ${esc(fill(W.missing, { missing: a.missing.join(', ') }))}` : ''}</p>` : '';
    const body = 'why' in q ? `<p class="ed-note">${icon('alert')}${esc(q.why)}</p>` : `<pre class="sej-out" data-t="rp-declaration:${esc(cap)}">${paint(JSON.stringify(q.request, null, 2))}</pre>`;
    // What the person approved in the spec alone has nowhere to go yet: the declaration author-capability composes carries no spec.
    const spec = JSON.stringify(S.repair.sources[cap]?.feature ?? null) !== JSON.stringify(bases.get(S.E)?.[cap]?.feature ?? null) ? `<p class="ed-note" data-t="rp-spec-unsent:${esc(cap)}">${icon('alert')}${esc(fill(W.specNotSent, { cap }))}</p>` : '';
    return `<li class="cs-cap" data-t="rp-authored:${esc(cap)}"><h4>${icon(D.kinds.kinds.capability.glyph)}${esc(cap)}</h4>${body}${spec}${said}</li>`;
  }).join('');
  const ready = toAuthorOf(S).some((cap) => !('why' in authorRequestOf(S, D, cap)));
  return `<section class="lens panel" data-t="rp-authored" aria-label="${esc(W.authored)}"><header class="lens-head tone-violet"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(W.authored)}</h2><p>${esc(fill(W.authoredSub, { n: caps.length }))}</p></div><div class="chips">${btn('rp-author', { repair: { author: true } }, `${icon('publish')}<span>${esc(W.author)}</span>`, 'act primary', !ready || !!S.repair?.authoring)}</div></header><ul class="cs-list">${rows}</ul></section>`;
}

// ------------------------------------------------------------------ a part's SEJ beside its spec, and the fixtures

/** A sel's kind and key. @param {string} sel */
const kindOf = (sel) => { const i = sel.indexOf(':'); return i < 0 ? { kind: sel, key: '' } : { kind: sel.slice(0, i), key: sel.slice(i + 1) }; };

/**
 * The SEJ a part holds in its source (worldOf, so with each approved repair in place): a step's expression, what selects an outcome. Unread
 * where no read carried what would hold it: a step whose binding the circuit marks unread, a statement whose text no read carried, an outcome
 * whose selection the circuit doesn't carry.
 * @param {any} c the circuit @param {any} src its source @param {string} kind @param {string} key @returns {{ expression: any, unread: boolean }}
 */
function sejOfPart(c, src, kind, key) {
  if (kind === 'operation') {
    const i = (c.operations ?? []).findIndex((/** @type {any} */ o) => o.name === key), op = c.operations?.[i];
    const st = (src.steps ?? []).find((/** @type {any} */ s) => s.name === (op?.for ?? key));
    const expression = st?.expression ?? null;
    return { expression, unread: !expression && (st?.statement ? st.statement.text == null : !!(c.unread?.['/operations/binding'] ?? c.unread?.[`/operations/${i}/binding`])) };
  }
  if (kind === 'variant') {
    const expression = (src.outcomes ?? []).find((/** @type {any} */ o) => o.id === key)?.when ?? null, v = (c.then?.variants ?? []).find((/** @type {any} */ x) => x.id === key);
    return { expression, unread: !expression && !(v && 'when' in v) };
  }
  return { expression: null, unread: false };
}

/** What a fixture run answered at a part: a step's value or the request it composed, or whether the run ended at an outcome. @param {any} run @param {string} kind @param {string} name */
const answerAt = (run, kind, name) => {
  if (kind === 'variant') return run.caught ? null : { value: run.outcome === name };
  const st = run.steps.find((/** @type {any} */ s) => s.name === name);
  if (!st) return null;
  if (st.kind === 'statement') return st.unmocked ? null : { value: st.answer };
  if (st.kind === 'value') return 'refused' in st ? { refused: st.refused } : { value: st.value };
  if (st.skipped) return { none: true };
  const bad = st.calls.find((/** @type {any} */ x) => x.refused !== undefined);
  return bad ? { refused: bad.refused } : { value: st.each ? st.calls.map((/** @type {any} */ x) => x.request) : st.calls[0]?.request ?? null };
};

/** Each fixture the source keeps, run with every provider mocked and resolved through a kernel (sej/js/from-sej.js fixtureRunOf). @param {any} world @param {any} src */
const runsOf = (world, src) => (src?.examples ?? []).map((/** @type {any} */ fx) => fixtureRunOf(src, fx, { world, kernels: J.kernels }));

/**
 * The open part's SEJ beside the piece of its capability's feature spec it comes from, linked (sej-strip.js linkedRevealHtmlOf of feature.js
 * specOfPart): its expression in colour, previewed on each fixture the source keeps; a part that holds none says so and why; one whose SEJ no
 * read carried says it is not read yet. Where no read carried the spec, the reveal says that beside the SEJ, in place of the spec.
 * @param {any} S @param {any} D
 */
export function revealOf(S, D) {
  if (!S.sel || !S.cap) return '';
  const world = worldOf(S, D), src = world[S.cap], c = S.E.circuits[S.cap];
  if (!src || !c) return '';
  const W = D.surface.panels.reveal, { kind, key } = kindOf(S.sel), part = D.kinds.kinds[['named', 'unmatched'].includes(kind) ? 'then' : kind];
  if (!part) return '';
  const paint = (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), word = `${part.label}${key ? ` ${key}` : ''}`;
  const { expression, unread } = sejOfPart(c, src, kind, key);
  const head = `<h3>${esc(fill(expression ? W.title : unread ? W.unreadTitle : W.none, { part: word }))}</h3>`;
  const runs = expression ? runsOf(world, src) : [];
  const body = !expression
    ? `<p class="ed-note" data-t="reveal-${unread ? 'unread' : 'none'}">${unread ? icon('alert') : ''}${esc(unread ? W.unread[kind] : W.why[kind] ?? W.why.other)}</p>`
    : `<pre class="sej-out" data-t="reveal-sej">${paint('json', JSON.stringify(expression, null, 2))}</pre>${runs.length
      ? `<div class="strip-answers"><small>${esc(W.on)}</small><ul>${runs.map((/** @type {any} */ r) => `<li><span>${esc(r.label)}</span>${answered(paint, answerAt(r, kind, key), D.surface.panels.strip)}</li>`).join('')}</ul></div>`
      : `<p class="ed-note">${esc(W.noExample)}</p>`}`;
  const spec = src.feature ?? null, why = spec ? null : unreadOf(S, D)(S.cap);
  const specNote = why ? `<p class="ed-note" data-t="reveal-spec-unread">${icon('alert')}${esc(fill(D.surface.agent.repair.specUnread, { cap: S.cap, why }))}</p>` : '';
  const sej = `<section class="lens reveal" data-t="reveal" data-reveal="${esc(S.sel)}">${head}${body}${specNote}</section>`;
  return linkedRevealHtmlOf(specOfPart(spec, S.sel, { requestSuffix: J.sej.derives.requestSuffix }), sej, { D: engineOf(D), W: D.surface.panels.feature, paint, icon, cmd: (id) => JSON.stringify({ open: id }) });
}

/**
 * The open capability's fixtures, in its Run lens: a chip for each one the source keeps, which lights the circuit along its run once they have
 * run; one action to write another and one to run them all with every provider mocked; and each run drawn by sej-strip.js fixtureHtmlOf. A
 * capability that keeps none says so, and nothing runs. @param {any} S @param {any} D
 */
export function fixturesHtmlOf(S, D) {
  const src = worldOf(S, D)[S.cap];
  if (!src) return '';
  const W = D.surface.panels.run, F = D.surface.panels.fixture, G = J.sej.fixture.glyphs, fx = src.examples ?? [], runs = S.run?.cap === S.cap ? S.run.fixtures ?? [] : [];
  const paint = (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t);
  const chips = fx.map((/** @type {any} */ x) => btn(`fx:${String(x.label).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, { fixtures: x.label }, `${icon(G.fixture)}<span>${esc(x.label)}</span>`, `chip${S.run?.result?.fixture === x.label ? ' on' : ''}`, !runs.length)).join('');
  const drawn = runs.map((/** @type {any} */ r) => fixtureHtmlOf(r, { D: engineOf(D), W: F, paint, icon, kernels: J.kernels.kernels })).join('');
  return `<div class="fx-panel" data-t="fixtures"><h3>${icon(G.fixture)}${esc(W.fixtures)}</h3><p class="ed-note">${esc(fx.length ? F.about : W.noFixtures)}</p><div class="chips">${chips}${btn('fx:add', { act: 'add-fixture' }, `${icon('plus')}<span>${esc(W.addFixture)}</span>`, 'act')}${btn('fx:run', { fixtures: true }, `${icon('play')}<span>${esc(W.runFixtures)}</span>`, 'act primary', !fx.length)}</div>${drawn}</div>`;
}

/**
 * Each fixture the open capability's source keeps, run in the page from what it read, with every provider mocked: no run is admitted.
 * @param {any} S @param {any} D
 */
export const fixtureRunsOf = (S, D) => { const world = worldOf(S, D); return runsOf(world, world[S.cap]); };
