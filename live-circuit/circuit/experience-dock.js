// @ts-check
/**
 * The repair agent's dock on the capability experience's two pages: one capability's dock in each state of the walk (experience/data/repair/
 * walk.json), as the view data the repair-dock and dock-estate blocks draw with no code (experience/contracts/dock.schema.json). Worked out in
 * the page's memory when the dock first opens, and its estate when the walk first reaches it; nothing is stored, served or written, in either
 * client. Environment-neutral: the page, the Node tests and the desktop check run the same code.
 *
 * Everything the dock shows is the shared engine's (sej/js/): the findings, repairs and proofs dockViewOf answers, the estate's rows and
 * pattern cards estateViewOf answers, the strip stripOfSources answers, each repair proved by proveRepair and planned by repairPlanOf. The
 * walk's steps are the design's: the agent opens every repair of the walk's rule (proved), the person approves them as one, then approves
 * the pattern across the estate, where every repair of the rule whose proof holds is applied and the rest are left. Every word is the shared
 * surface's (workbench/data/surface.json agent.repair), the walk's or the experience's (words.json dock); code is classified by the app's JSON
 * profile (wb-ls-syn-<role> spans), each code kept once per capability and named by key. Across the estate it also draws the sweep across
 * both designations (walk.json sweep): each designation with its count, and each finding's class with its count, its route and where its
 * repair lands, the vocabulary's (data/kinds.json derive.findings).
 *
 *   worldOf(documents, specs) → { world, unread, circuits }
 *       documents: the capability documents the page has read (console-documents.js capabilityDocument), each made into Maintenance's circuit
 *       (workbench/js/circuit-of.js, kept as circuits) and then its SEJ source (sej/js/dock.js worldOfCircuits); specs: each capability's
 *       canonical feature spec by id, as an object or its Gherkin, or { why } where its read failed. A capability whose spec was not read stays
 *       out of the world, and unread says why: a failed read in the experience's words (words.json dock.specFailed), one no read serves in the
 *       shared surface's.
 *   dockFor(world, cap, o) → { cap, codes, state(id) → panel, world(id), authoring(id) → [{ key, source, ids }], learned(ids) → [learned example] }
 *       o: { unread: the sentence the dock's head says of what its world lacks, or null; entries: how many entries the catalogue lists, or
 *       null while unread; person: what the person has approved, once the estate has authored it ({ approved: { ids, learned, refused },
 *       done: { n, refused } }), each refused repair by its id with why }. Without person, approved and done are worked out in memory over
 *       the world with the repairs applied, as the design does; with it, over the world the page read again after the authoring.
 *   requestsOf(dock, id, circuits, digests) → [{ key, ids, command, request } | { key, ids, why }]
 *       what one of the person's two approvals (the walk's approved state, or its done state) admits: one author-capability per capability,
 *       its request made by Maintenance's (workbench/js/repairs.js authorRequestOf) from the circuit as read and the source with the approved
 *       repairs applied, with the definition digest the catalogue read as the one it must still be; a capability not read whole is never sent,
 *       and says why
 *   docksOf(world, cap, o) → { cap, codes, states }   every state of the walk, the document dock.schema.json holds (as caps[cap])
 *   example(dock) → the dock whose closed state carries every part the walk draws, still hidden: for the tests only, never a client
 */
import { worldOfCircuits, dockViewOf, estateViewOf, patternOf, varsOf, rid } from './sej/js/dock.js';
import { proveRepair, repairPlanOf } from './sej/js/repair.js';
import { stripOfSources } from './sej/js/sej-strip.js';
import { fill } from './sej/js/model.js';
import { J } from './sej/js/data.js';
import { W as M } from './workbench/js/data.js';
import { circuitOf } from './workbench/js/circuit-of.js';
import { authorRequestOf } from './workbench/js/repairs.js';
import { compileGrammar } from './agent/js/source-syntax.js';
import { valuesOf } from './agent/js/syntax.js';
import { walk, W as X, K } from './experience-data.js';

/** The engine's own data, as its strip and repairs read it. */
const D = { sej: J.sej, kernel: { sej: J.operators.sej }, repairs: J.repairs };
/** The shared surface's words for the dock. */
const R = M.surface.agent.repair;
/** The app's JSON profile, compiled once. */
const classify = compileGrammar(M.languages[valuesOf(M.languages)].grammar ?? {});
/** Each spec rule's short name and its kind's glyph, by the rule (Maintenance's checks, test.spec). */
const rules = Object.fromEntries(M.checks.rules.filter((/** @type {any} */ r) => r.test?.spec).map((/** @type {any} */ r) => [r.test.spec, { short: r.short, glyph: M.kinds.kinds[r.kind]?.glyph ?? X.dock.ruleGlyph }]));
/** Each state of the walk, by its id. */
const byState = Object.fromEntries(walk.states.map((/** @type {any} */ s) => [s.id, s]));
/** The design's look of the dock's actions, tiles and rules (words.json dock). */
const L = X.dock;
/** The walk's states in its order: closed, the agent opened, its repairs written, approved as one, across the estate, and done there. */
const [CLOSED, OPEN, WRITTEN, APPROVED, ESTATE, DONE] = walk.states.map((/** @type {any} */ s) => s.id);
// An approved repair stands in the shared engine's dock as the walk's approved state names it (sej/js/dock.js reads an item's state so).

/** The sweep across both designations, as the estate draws it: each class's route and landing the vocabulary's, each act's look the words'. */
const SW = walk.sweep, F = K.derive.findings;
const sweep = {
  title: SW.title, goal: SW.goal, from: SW.from,
  designations: SW.designations.map((/** @type {any} */ d) => ({ id: d.id, label: d.label, glyph: d.glyph, n: String(d.count), read: d.read })),
  classes: SW.findings.map((/** @type {any} */ x) => ({ class: x.class, glyph: F[x.class].glyph, short: F[x.class].short, n: String(x.count), about: fill(L.sweepAbout, { n: x.count, of: x.of }),
    says: F[x.class].says, act: SW.words[F[x.class].act], actGlyph: L.acts[F[x.class].act].glyph, route: F[x.class].route, lands: F[x.class].lands, landsLabel: SW.words.lands })),
};

/** Code in colour: each line its tokens, each token its role in the JSON profile. @param {any} v */
const linesOf = (v) => classify(JSON.stringify(v, null, 2)).map((line) => line.map((t) => (t.role ? { r: t.role, t: t.text } : { t: t.text })));

/**
 * The world the dock repairs: every capability the page has read whose spec is held, as its SEJ source. @param {any[]} documents
 * @param {Record<string, any>} specs
 */
export function worldOf(documents, specs) {
  const held = documents.filter((d) => specs[d.id] && !specs[d.id].why);
  const circuits = Object.fromEntries(documents.map((d) => [d.id, circuitOf(d)]));
  const world = worldOfCircuits(Object.fromEntries(held.map((d) => [d.id, circuits[d.id]])), { features: Object.fromEntries(held.map((d) => [d.id, specs[d.id]])), D });
  // A read that failed says its reason; a spec no read serves is said once, of every capability it leaves out.
  const failed = documents.filter((d) => specs[d.id]?.why).map((d) => fill(X.dock.specFailed, { capability: d.id, why: specs[d.id].why }));
  const unserved = documents.filter((d) => !specs[d.id]);
  const said = !unserved.length ? [] : [unserved.length === 1 ? fill(R.specUnread, { cap: unserved[0].id, why: R.unserved }) : fill(R.specsUnread, { n: unserved.length, why: R.unserved })];
  const unread = [...failed, ...said].join(' ') || null;
  return { world, unread, circuits };
}

/**
 * What one of the person's approvals admits, capability by capability. @param {{ authoring(id: string): { key: string, source: any, ids: string[] }[] }} dock
 * @param {string} id @param {Record<string, any>} circuits @param {Record<string, string>} [digests]
 */
export function requestsOf(dock, id, circuits, digests = {}) {
  return dock.authoring(id).map((x) => {
    const S = { E: { circuits: { [x.key]: circuits[x.key] } }, repair: { sources: { [x.key]: x.source } } };
    return { key: x.key, ids: x.ids, ...authorRequestOf(S, { surface: M.surface, catalogue: { digests } }, x.key) };
  });
}

/** @param {Record<string, any>} world @param {string} cap @param {{ unread?: string | null, entries?: number | null, person?: any }} [o] */
export function dockFor(world, cap, o = {}) {
  const specs = Object.fromEntries(Object.entries(world).filter(([, s]) => s.feature).map(([k, s]) => [k, s.feature]));
  const base = { recipes: J.repairs.recipes, specs, learned: J.repairs.learned ?? [], stable: J.repairs.stable, drafts: R.drafts, noStep: R.noStep };
  const rule = walk.rule, person = o.person ?? {};
  /** @type {Record<string, any>} */
  const codes = {};
  const keys = new Map();
  const codeOf = (/** @type {any} */ v) => { const text = JSON.stringify(v); if (!keys.has(text)) { const k = `c${keys.size}`; keys.set(text, k); codes[k] = linesOf(v); } return keys.get(text); };
  const step = (/** @type {string} */ id) => { const s = byState[id]; return s.say ? { say: s.say, by: s.by, who: walk.words.by[s.by], ...(s.by === 'repair' ? { agent: true } : {}) } : null; };

  /** A change of the strip as data: where, and its value before and after, in colour. @param {any} b @param {any} a */
  const stripOf = (b, a) => stripOfSources(b, a, { D }).changes.map((/** @type {any} */ c) => ({ at: c.at, ...(c.has.before ? { before: codeOf(c.before) } : {}), ...(c.has.after ? { after: codeOf(c.after) } : {}) }));

  /** One repair as the panel draws it, its words filled, its actions the states they lead to. @param {any} it @param {Record<string, string>} [refused] */
  const rowOf = (it, refused = {}) => {
    const held = refused[it.id] ? fill(X.dock.notStored, { why: refused[it.id] }) : it.repair.held && J.repairs.held[it.repair.held] ? fill(R.held, { why: J.repairs.held[it.repair.held] }) : null;
    const d = it.draft, done = it.state === APPROVED;
    const acts = done ? [] : [
      ...(it.repair.edits.length && !it.state ? [{ to: WRITTEN, glyph: L.start.glyph, label: R.start, kind: L.start.kind }] : []),
      ...(it.repair.edits.length && !it.grouped ? [{ to: APPROVED, glyph: L.approve.glyph, label: R.approve, kind: L.approve.kind }] : []),
    ];
    return {
      id: it.id, rule: it.finding.rule, does: fill(it.repair.recipe?.does ?? '', it.finding.vars), done, ...(done ? { cls: 'is-done' } : {}),
      ...(it.repair.edits.length ? { edits: codeOf(it.repair.edits) } : {}),
      ...(it.proof ? { proof: { counts: `${it.proof.cleared}:${it.proof.raised}:${it.proof.changed.length}`, holds: it.proof.holds, words: fill(R.proof, { cleared: it.proof.cleared, raised: it.proof.raised, fixtures: it.proof.changed.length ? R.fixturesChanged : R.fixturesSame }) } } : {}),
      ...(held && (!d || refused[it.id]) ? { held } : {}),
      ...(d ? { draft: { words: d.words, cites: d.cites.join(' '), note: fill(R.draft, { from: d.cites.length ? fill(R.fromExamples, { n: d.cites.length }) : R.fromData }) } } : {}),
      ...(done ? { approved: R.approved } : {}),
      acts,
    };
  };

  const view = (/** @type {any} */ w, /** @type {any} */ S) => ({ ...base, learned: [...base.learned, ...(S.learned ?? [])], state: S });
  /** The capability's dock in one state. @param {any} w @param {any} S @param {string} id @param {any} [strip] @param {Record<string, string>} [refused] */
  const panelOf = (w, S, id, strip, refused) => {
    const v = dockViewOf(w, cap, view(w, S)), out = !w[cap];
    return {
      title: fill(R.title, { cap }), ask: R.ask, panel: R.panel, close: CLOSED, step: step(id),
      ...(o.unread ? { unread: o.unread } : {}),
      groups: v.groups.map((/** @type {any} */ g) => ({ rule: g.rule, label: fill(R.approveRule, { n: g.n }), to: APPROVED })),
      items: v.items.map((/** @type {any} */ it) => rowOf(it, refused)),
      // A capability out of the world was checked against nothing: never said to need no repair.
      ...(v.items.length || out ? {} : { none: R.none }),
      ...(strip?.length ? { strip: { title: walk.words.strip, before: walk.words.before, after: walk.words.after, changes: strip } } : {}),
      estate: { label: R.estate, to: id === DONE ? DONE : ESTATE },
    };
  };

  /** The estate in one state. @param {any} w @param {any} S @param {Record<string, string>} [refused] */
  const estateOf = (w, S, refused) => {
    const v = estateViewOf(w, view(w, S)), rl = (/** @type {string} */ r) => rules[r] ?? { short: r, glyph: L.ruleGlyph };
    const chips = M.look.agent.checks * 2, total = Object.values(v.done).reduce((/** @type {number} */ a, b) => a + Number(b), 0);
    return {
      title: R.estate, counts: fill(R.counts, { caps: v.keys.length, entries: o.entries ?? X.unread, done: total, held: v.plan.items.length }), note: R.submitNote,
      head: R.rows,
      rows: Object.entries(v.plan.byRule).map(([r, b]) => ({ rule: r, counts: `${b.found}:${b.proved}:${b.auto}:${b.held}`, cells: [b.found, b.proved, b.auto, b.held, v.done[r] ?? 0].map(String) })),
      cards: v.cards.map((/** @type {any} */ c) => ({
        rule: c.rule, short: rl(c.rule).short, glyph: rl(c.rule).glyph, card: `${c.its.length}:${c.proved}`, about: fill(R.card, { n: c.its.length, caps: c.caps.length }),
        tiles: [['found', c.b.found], ['proved', c.proved], ['auto', c.auto], ['held', c.b.held]].map(([k, n]) => ({ glyph: L.tiles[k].glyph, word: R.tiles[k], n: String(n) })),
        holds: c.proved === c.its.length, totals: fill(R.totals, { holds: c.proved, fails: c.its.length - c.proved }),
        caps: c.caps.slice(0, chips), ...(c.caps.length > chips ? { more: fill(R.more, { n: c.caps.length - chips }) } : {}),
        ...(c.words !== undefined ? { words: c.words } : {}),
        sample: { note: fill(R.sample, { cap: c.sample.key }), changes: stripOf(c.sample.before, c.sample.after) },
        acts: c.proved && !c.pilot && c.rule === rule && !v.done[rule] ? [{ to: DONE, glyph: L.approve.glyph, label: fill(R.autoAll, { n: c.proved }), kind: L.approve.kind }] : [],
      })),
      chips: v.keys.map((/** @type {string} */ k) => ({ cap: k, n: String(v.plan.items.filter((/** @type {any} */ x) => x.key === k).length) })),
      queueTitle: R.queue, queue: v.queue.map((/** @type {any} */ it) => rowOf(it, refused)),
      ...(v.learned.length ? { learnedTitle: R.learned, learned: codeOf(v.learned) } : {}),
      sweep,
    };
  };

  // What the agent finds, and opens: every repair of the walk's rule on this capability that writes an edit, proved.
  const found = dockViewOf(world, cap, view(world, {})).items.filter((/** @type {any} */ x) => x.finding.rule === rule && x.repair.edits.length);
  const R1 = { items: Object.fromEntries(found.map((/** @type {any} */ x) => [x.id, { ...x, state: 'proved' }])), learned: [] };
  /** The world with this capability's repairs applied, in memory. */
  let w1 = world;
  for (const x of found) w1 = proveRepair(w1, cap, x.repair.edits, { specs }).world;
  /** What the person approves as one: every repair the agent opened, each kept as a learned example. */
  const R2of = (/** @type {string[]} */ ids, /** @type {any[]} */ learned) => ({ items: Object.fromEntries(found.filter((/** @type {any} */ x) => ids.includes(x.id)).map((/** @type {any} */ x) => [x.id, { ...x, state: APPROVED }])), learned });
  const learnedOf = (/** @type {any[]} */ its) => its.map((/** @type {any} */ x, /** @type {number} */ i) => ({ id: `learned-${base.learned.length + i + 1}`, rule, vars: varsOf(world, x, R.noStep), edits: x.repair.edits, by: 'person' }));
  const A = person.approved, R2 = A ? R2of(A.ids, A.learned ?? []) : R2of(found.map((/** @type {any} */ x) => x.id), learnedOf(found));
  /** The world the person's approval stands on: read again after the estate authored it, or worked out in memory. */
  const wA = A ? world : w1;
  /** The pattern across the estate: every repair of the rule whose proof holds, applied (in memory, or as the estate authored it). */
  const plan = () => repairPlanOf(wA, { recipes: base.recipes, specs });
  const pattern = () => patternOf(wA, plan(), rule, view(wA, R2));
  let w3 = null, n = 0;
  const doneWorld = () => {
    if (w3) return w3;
    if (person.done) { w3 = world; n = person.done.n; return w3; }
    w3 = wA;
    for (const it of pattern()) { if (!it.holds) continue; w3 = proveRepair(w3, it.key, it.edits, { specs }).world; n += 1; }
    return w3;
  };

  /** @type {Record<string, () => any>} */
  const make = {
    [CLOSED]: () => ({ title: fill(R.title, { cap }), ask: R.ask, panel: R.panel, close: CLOSED, step: null, hidden: true, ...(o.unread ? { unread: o.unread } : {}), groups: [], items: [], estate: { label: R.estate, to: ESTATE } }),
    [OPEN]: () => panelOf(world, {}, OPEN),
    [WRITTEN]: () => panelOf(world, R1, WRITTEN, stripOf(world[cap], w1[cap])),
    [APPROVED]: () => panelOf(wA, R2, APPROVED, undefined, A?.refused),
    [ESTATE]: () => ({ ...panelOf(wA, R2, ESTATE, undefined, A?.refused), across: estateOf(wA, R2, A?.refused) }),
    [DONE]: () => { const w = doneWorld(), R3 = { ...R2, done: { [rule]: n } }; return { ...panelOf(w, R3, DONE, undefined, person.done?.refused), across: estateOf(w, R3, person.done?.refused) }; },
  };
  /** @type {Record<string, any>} */
  const states = {};
  return {
    cap,
    codes,
    /** One state's panel, worked out the first time it is asked for. @param {string} id */
    state(id) {
      if (!states[id]) states[id] = Object.assign(make[id](), id === CLOSED ? { toggle: OPEN } : { toggle: CLOSED, on: L.on });
      return states[id];
    },
    /** The world one state stands on: as read, with this capability's repairs applied, or with the pattern applied across the estate. @param {string} id */
    world: (id) => (id === APPROVED || id === ESTATE ? wA : id === DONE ? doneWorld() : world),
    /** The learned examples the person's approval of these repairs keeps. @param {string[]} ids */
    learned: (ids) => learnedOf(found.filter((/** @type {any} */ x) => ids.includes(x.id))),
    /**
     * What one of the person's approvals hands author-capability: each capability's source with the repairs it approves applied, and the
     * ids of those repairs. @param {string} id the walk's approved state, or its done state
     */
    authoring(id) {
      if (id === APPROVED) return found.length ? [{ key: cap, source: w1[cap], ids: found.map((/** @type {any} */ x) => x.id) }] : [];
      const its = pattern().filter((/** @type {any} */ x) => x.holds), by = [...new Set(its.map((/** @type {any} */ x) => x.key))];
      return by.map((k) => {
        let w = wA;
        const mine = its.filter((/** @type {any} */ x) => x.key === k);
        for (const x of mine) w = proveRepair(w, k, x.edits, { specs }).world;
        return { key: k, source: w[k], ids: mine.map((/** @type {any} */ x) => x.id ?? rid(k, x.finding)) };
      });
    },
  };
}

/** Every state of the walk for one capability: the document the contract holds as caps[cap]. @param {Record<string, any>} world @param {string} cap @param {any} [o] */
export function docksOf(world, cap, o = {}) {
  const d = dockFor(world, cap, o);
  const states = Object.fromEntries(walk.states.map((/** @type {any} */ s) => [s.id, d.state(s.id)]));
  return { cap, codes: d.codes, states };
}

/**
 * The dock whose closed state is made of every part the walk draws (the approved state's repairs and step, the written state's strip, the
 * estate's cards), still hidden: what the tests draw to hold every part to the stylesheet and the words. Never a client's.
 * @param {{ cap: string, codes: any, states: Record<string, any> }} dock
 */
export const example = (dock) => ({ ...dock, states: { ...dock.states, [CLOSED]: { ...dock.states[APPROVED], strip: dock.states[WRITTEN].strip, across: dock.states[ESTATE].across, hidden: true, toggle: OPEN } } });
