// @ts-check
/**
 * Run analysis: its state, the one `step` every command goes through (a person's click, a key, a scene's beat), what the state reads
 * (`readsOf`), and `view`, which draws the whole workspace for a state as markup. The state holds the tabs (each its own document's state),
 * the layout, the selection the evidence inspector shows, the investigation, the clock, and every read's answer by its key. Every tab and
 * selection is kept through every move.
 *
 * Reads are named, never made, here: `readsOf(S, D)` says every read the open documents need, each by its key (its route and query), and
 * the page (or a scene's replay) makes each one not yet answered and folds its answer back in with `{ answered }`. A read admits nothing.
 * Only the person's word admits a run: a step that does names it in `S.send`, which the page admits through POST /runs and answers with
 * `{ admitted }`. A command the catalogue does not publish is kept as its absence, with its code, and drawn as not available yet.
 *
 * Adopted from the run analysis design's js/app.js as the platform's own. Its departure: the design's state owns a world made from its
 * fixture and a T-SQL engine over it, and answers every view in the page; the platform's state holds only what the reads answered and what
 * the person typed, and its SQL is the API catalogue's one workspace (live-circuit/circuit/sql/), opened on the identity database.
 */
import { PER_S, ticksOf, fromWall, wall } from './time.js';
import { queryOf, readOf, pageOf, catalogueRead, searchOf, ROLLING } from './runs.js';
import { partsOf, textOf, midnight, addDays, addMonths, typedPart, steppedPart } from './when.js';
import { frame } from './views/frame.js';
import { cursorOf } from './views/run.js';
import { builtOf } from './inspect.js';
import { capabilitiesOf } from '../../experience-timeline.js';
import { repairStep, authoredStep } from './dock.js';
import { compareReadsOf } from './views/compare.js';
import { analyzeReadsOf } from './views/analyze.js';
import { newrunReadsOf, newrunStep, admittedStep, ranStep, guidedOf } from './views/newrun.js';
import { sessionRead } from './views/session.js';
import { saveStep, packageStep, packedStep, packingReadsOf, reopenStep, packageReadsOf, packageTabStep } from './investigation.js';
import { claimReadsOf, claimStep, findingsOf, predicateOf } from './claims.js';
import { objectRead } from './views/object.js';
import { sqlStep, sqlRanStep, sqlAnsweredStep, sqlReadsOf } from './views/sql.js';

/** The read every open tab needs to draw, and the tree's. Each { key, id, path }. @param {any} S @param {any} D */
export function readsOf(S, D) {
  /** @type {any[]} */
  const out = [];
  const add = (/** @type {any} */ r) => { if (r && !out.some((x) => x.key === r.key)) out.push(r); };
  // The object tree: the identity database's objects, as Object Explorer reads them.
  add(inventoryRead(D));
  // Package evidence: each cited run's rows, read for the package where no document has read them yet.
  for (const r of packingReadsOf(S, D)) add(r);
  const t = activeOf(S);
  // Check a claim: the kept claim, or the claims to pick from; each proposition's run, its lease, waits and capture; its capability's runs
  // near it; the blocking view's lease and the capture's days; the claims grain grouped for Across claims.
  if (t?.kind === 'claim') for (const r of claimReadsOf(S, D, t)) add(r);
  // A Run document: the run with its events and graphs, the runs, requests and attempts grains' rows for it, and each circuit it reached.
  if (t?.kind === 'run') { const R = runReadsOf(S, D, t); for (const r of [R.run, R.row, R.request, R.attempts, ...R.circuits]) add(r); add(followRead(S, D, t)); }
  // A comparison: each pinned run's reads, as a Run document makes them. Analyze: its population, every page, then the brushed windows' testimonies.
  if (t?.kind === 'compare') for (const r of compareReadsOf(S, D, t)) add(r);
  if (t?.kind === 'analyze') for (const r of analyzeReadsOf(S, D, t)) add(r);
  // An evidence package: read back by its digest, and once its rows are checked, each read they came from, asked again.
  if (t?.kind === 'package') for (const r of packageReadsOf(S, D, t)) add(r);
  // An agent session: the authoring session, as read-authoring-session answers it.
  if (t?.kind === 'session') add(sessionRead(D, t.session));
  // New run: the circuit catalogue, the source run's reads, the chosen capability's circuit, the models a binding names, a recovery's request.
  if (t?.kind === 'newrun') for (const r of newrunReadsOf(S, D, t)) add(r);
  // An object: Object Explorer's read of it whole. SQL Studio: each table its join editor draws or suggests, and each its agent's drafts name.
  if (t?.kind === 'object') add(objectRead(D, t.object));
  if (t?.kind === 'sql') for (const r of sqlReadsOf(S, D, t)) add(r);
  if (t?.kind === 'explorer') {
    const r = explorerRead(S, D, t);
    add(r);
    // Nothing in the person's own runs: the same query over all history, so the page says where the rows are.
    const a = answerOf(S, r.key);
    if (a.state === 'ok' && a.value.rows.length === 0 && t.q.scope === 'mine') add(readOf(D, { ...t.q, scope: 'all', page: { ...t.q.page, size: 1, pages: 1, after: null } }, { zone: S.zone }));
    // An export pages through every continuation.
    if (t.exporting && !t.exporting.done) add(readOf(D, { ...t.q, page: { size: Math.max(...D.look.explorer.pageSizes), pages: 1, after: t.exporting.after } }, { zone: S.zone }));
    // What the search box suggests for the text typed, asked after the person's pause (its wait), and the calendar's month of days.
    const sr = suggestRead(S, D, t);
    if (sr) add(sr);
    if (t.pick?.view === 'days') add(daysRead(S, D, t));
  }
  return out;
}

/**
 * The read of what the search box suggests while the text typed is not yet searched for and the list is not closed for it: the values of
 * the grain's suggestion column (grains.json suggestField) in the rest of the query, the search left out, that start with the text or
 * contain it. None for text that names ids or a digest, or holds a space, or for a grain without that column: the box offers only to
 * search. The page asks for it `wait` milliseconds after the last key and abandons the one before. @param {any} S @param {any} D @param {any} t
 */
export function suggestRead(S, D, t) {
  const typed = S.form[`search:${t.id}`] ?? '';
  const text = typed.trim();
  if (!text || typed === t.q.search || (t.sug?.off && t.sug.for === typed)) return null;
  const field = D.grains.suggestField;
  const n = searchOf(text);
  if (!D.grains.grains[t.q.grain].columns.some((/** @type {any} */ c) => c.id === field) || /\s/.test(text) || n.ids.length || n.digests.length) return null;
  const r = readOf(D, { ...t.q, search: '', group: null, page: { size: 1, pages: 1, after: null } }, { zone: S.zone, suggest: { field, text, max: D.look.explorer.suggest.max } });
  return { ...r, wait: D.look.explorer.suggest.wait };
}

/**
 * What the search box lists for the text typed, or null while it is closed: searching ids and words for it first, then, as read-run-grain
 * answered, filtering by the values that start with it or contain it, each counted, and the values themselves with the text's place in each;
 * how many more match, or that none does. While the suggestions are not answered, `answer` says why (reading, absent, refused).
 * @param {any} S @param {any} D @param {any} t
 * @returns {{ text: string, items: any[], more: number, none: boolean, read: any, answer: any } | null}
 */
export function suggestionsOf(S, D, t) {
  const typed = S.form[`search:${t.id}`] ?? '';
  const text = typed.trim();
  if (!text || typed === t.q.search || (t.sug?.off && t.sug.for === typed)) return null;
  /** @type {any[]} */
  const items = [{ op: 'search', value: text }];
  const read = suggestRead(S, D, t);
  if (!read) return { text, items, more: 0, none: false, read: null, answer: null };
  const a = answerOf(S, read.key);
  const g = a.state === 'ok' ? a.value.suggest : null;
  if (!g) return { text, items, more: 0, none: false, read, answer: a.state === 'ok' ? { state: 'departs', code: 'ANSWER_DEPARTS_FROM_CONTRACT' } : a };
  if (!g.values.length) return { text, items, more: 0, none: true, read, answer: a };
  const low = text.toLowerCase();
  if (g.starts) items.push({ op: 'starts', value: text, n: g.starts });
  items.push({ op: 'has', value: text, n: g.has });
  for (const v of g.values) items.push({ op: 'is', value: v.value, n: v.count, at: v.value.toLowerCase().indexOf(low) });
  return { text, items, more: g.more, none: false, read, answer: a };
}

/**
 * The read the date picker's calendar marks its days from: the query as it stands grouped by day on the zone's clock, its time member the
 * month shown (from its first midnight to the next month's), at the time field filtered on (the default where the filter is by overlap).
 * One read per month shown. @param {any} S @param {any} D @param {any} t
 */
export function daysRead(S, D, t) {
  const z = D.look.zones[S.zone];
  const first = (/** @type {string} */ month) => fromWall(`${month}-01 00:00:00`, z)[0] ?? null;
  const f = t.q.time?.field;
  const field = f && D.surface.explorer.fields[f] && f !== 'overlap' ? f : D.grains.timeField;
  return readOf(D, { ...t.q, time: { field, from: first(t.pick.month), to: first(addMonths(t.pick.month, 1)) }, group: 'day', page: { size: 1, pages: 1, after: null } }, { zone: S.zone });
}
/** The calendar's days as read-run-grain counted them, by date, and the answer's state. @param {any} S @param {any} D @param {any} t */
export function daysOf(S, D, t) {
  const r = daysRead(S, D, t);
  const a = answerOf(S, r.key);
  /** @type {Map<string, number>} */
  const m = new Map();
  if (a.state === 'ok') for (const g of a.value.groups ?? []) if (g.key != null) m.set(g.key, g.count);
  return { counts: m, answer: a, read: r };
}

/** The identity database's objects, as Object Explorer reads them. @param {any} D */
export const inventoryRead = (D) => {
  const r = catalogueRead(D, 'inventory');
  return { key: r.route, id: r.id, path: r.route };
};
/** Only a kept claim has a read. Opening it never records a finding. @param {any} D @param {string} id */
export function claimRead(D, id) {
  const r = catalogueRead(D, 'claim'), path = r.route.replace('{id}', encodeURIComponent(id));
  return { key: path, path, id: r.id };
}
/** The read an Explorer tab draws. @param {any} S @param {any} D @param {any} t */
export const explorerRead = (S, D, t) => readOf(D, t.q, { zone: S.zone, chart: t.charts && t.q.grain === 'runs' });

/**
 * The reads a Run document makes: the run read (the run, its events page by page and each graph a marker names, as the console reads them,
 * made by the page as one), the rows the runs, requests and attempts grains hold for it, and once the run is read, the circuit of each
 * capability its own executions ran, as Maintenance asks for and reads it (capabilitiesOf, workbench/js/reads.js circuitRead).
 * @param {any} S @param {any} D @param {any} t
 */
export function runReadsOf(S, D, t) {
  const id = t.run;
  const path = `/workspace/runs/${encodeURIComponent(id)}`;
  const run = { key: `run:${id}`, id: path, path, via: 'run', run: id };
  const grain = (/** @type {string} */ g) => ({ ...readOf(D, { ...queryOf(D, 'all'), grain: g, where: [{ field: 'run', op: 'is', value: id }] }, { zone: 'utc' }), grain: g });
  const a = answerOf(S, run.key);
  /** @type {Map<string, string | null>} */
  const caps = new Map();
  if (a.state === 'ok') {
    // The run read can name no capability (staging answers an API catalogue run with its id alone): its admission names it then.
    const top = a.value.run?.capability?.subject ? a.value.run.capability
      : (a.value.events ?? []).find((/** @type {any} */ e) => e?.kind === 'run.admitted')?.payload?.capability;
    if (top?.subject) caps.set(top.subject, top.namespace ?? null);
    // Each capability the run's own executions ran, as Maintenance asks for them: never one only a graph the run ran outside its own
    // invocations reached (the API catalogue publisher's fixture graphs), which no execution draws.
    const built = /** @type {any} */ (builtOf(a.value));
    if (!built.refused) for (const c of capabilitiesOf(built)) if (!caps.has(c.capability)) caps.set(c.capability, c.namespace ?? null);
  }
  const circuits = [...caps].map(([cap, namespace]) => { const p = `/workspace/circuits/${encodeURIComponent(cap)}`; return { key: `circuit:${cap}`, id: p, path: p, via: 'circuit', cap, namespace }; });
  return { run, row: grain('runs'), request: grain('requests'), attempts: grain('attempts'), circuits };
}

/** The states a run read answers once the run has ended. */
const ENDED = ['completed', 'failed', 'canceled', 'stopped'];
/** The last cursor a run's read holds. @param {any} a the run read's answer */
const lastCursorOf = (a) => (a?.state === 'ok' ? (a.value?.events ?? []).reduce((/** @type {number} */ m, /** @type {any} */ e) => Math.max(m, e?.cursor ?? 0), 0) : 0);
/**
 * While a Run document's run is still going and the document follows it, the read of what arrives on the run's event stream after the last
 * cursor the run read holds: answered once records arrive, or once the run ends, and then named again after the new last cursor. A dropped
 * connection names none; reconnecting names it again from the last cursor held. @param {any} S @param {any} D @param {any} t
 */
export function followRead(S, D, t) {
  if (!t.follow?.connected) return null;
  const a = answerOf(S, `run:${t.run}`);
  if (a.state !== 'ok' || ENDED.includes(a.value?.run?.state)) return null;
  const after = lastCursorOf(a);
  const path = `/workspace/runs/${encodeURIComponent(t.run)}/events/stream?after=${after}`;
  return { key: `follow:${t.run}:${after}`, id: path, path, via: 'follow', run: t.run, after };
}

/**
 * A read's answer as the state keeps it: reading (asked, not answered), ok (with its value), absent (the catalogue does not publish its
 * command), refused (any other code) or departs (an answer that does not hold to its contract).
 * @param {any} S @param {string} key @returns {{ state: string, value?: any, code?: string, first?: string, id?: string }}
 */
export const answerOf = (S, key) => S.answers[key] ?? { state: 'reading' };
/** A grain read's answer, its rows as the views draw them. @param {any} S @param {any} D @param {any} r */
export function grainOf(S, D, r) {
  const a = answerOf(S, r.key);
  return a.state === 'ok' ? { ...a, value: pageOf(D, a.value) } : { ...a, id: r.id };
}

let SEQ = 0;
/** A new tab's id. @param {any} S */
const tabId = (S) => `t${S.next++}`;

/**
 * The state a page or a scene starts in. @param {any} D @param {any} [start] { tabs?: [...], zone?, active? } @param {number} [now] ticks
 */
export function initial(D, start = {}, now = 0) {
  /** @type {any} */
  const S = {
    now, boot: now, zone: start.zone ?? 'utc', utc: false, next: 1, tabs: [], active: null,
    layout: { ...D.look.layout.start }, sel: null, form: {}, palette: null, menu: null, toast: null,
    inv: { name: null, versions: [], notes: [], cohorts: [], snapshots: [], packages: [] },
    tree: { open: [...D.look.tree.open] }, density: 'compact', answers: {}, send: [], fx: [],
  };
  const tabs = start.tabs ?? [{ kind: 'explorer', scope: 'all' }];
  let s = S;
  for (const t of tabs) s = step(s, { open: t }, D);
  if (start.active != null) s = { ...s, active: s.tabs[start.active]?.id ?? s.active };
  return s;
}

/** The active tab. @param {any} S */
export const activeOf = (S) => S.tabs.find((/** @type {any} */ t) => t.id === S.active) ?? null;
/** Replace a tab by its id. @param {any} S @param {string} id @param {(t: any) => any} f */
const withTab = (S, id, f) => ({ ...S, tabs: S.tabs.map((/** @type {any} */ t) => (t.id === id ? f(t) : t)) });

/**
 * One command. Every click, key, answer and beat comes here. @param {any} S @param {any} c @param {any} D
 * @returns {any}
 */
export function step(S, c, D) {
  // What the page carried out is gone; a toast lasts one command.
  S = { ...S, send: [], fx: [], menu: c.menuKeep ? S.menu : null, toast: c.answered || c.now != null ? S.toast : null };
  if (c.now != null) return { ...S, now: c.now };
  if (c.wait != null) return { ...S, now: S.now + Math.round(c.wait * PER_S) };
  if (c.answered) return answered(S, c.answered, D);
  const t = activeOf(S);
  if (c.form) {
    // A statement edited loses the selection made in it: Execute runs what's there now, never text that has gone.
    const edited = new Set(Object.keys(c.form).filter((k) => k.startsWith('sql:') && c.form[k] !== S.form[k]).map((k) => k.slice(4)));
    const tabs = edited.size ? S.tabs.map((/** @type {any} */ x) => (edited.has(x.id) && x.sel ? { ...x, sel: null } : x)) : S.tabs;
    return { ...S, tabs, form: guidedOf(S, D, partsTyped(S, { ...S.form, ...c.form }, c.form, D), c.form) };
  }
  if (c.tab) return { ...S, active: c.tab, palette: null };
  if (c.close) return closeTab(S, c.close);
  if (c.open) { const O = openTab(S, c.open, D); return c.select ? { ...O, sel: c.select } : O; }
  if (c.treeToggle) return { ...S, tree: { ...S.tree, open: S.tree.open.includes(c.treeToggle) ? S.tree.open.filter((/** @type {string} */ k) => k !== c.treeToggle) : [...S.tree.open, c.treeToggle] } };
  if (c.density) return { ...S, density: c.density };
  if (c.theme || c.cam) return S;
  if (c.copy) return { ...S, toast: { kind: 'copied', text: c.copy }, fx: [{ copy: c.copy }] };
  if (c.refreshCatalog) return { ...S, answers: Object.fromEntries(Object.entries(S.answers).filter(([k]) => k !== inventoryRead(D).key)) };
  if (c.reread) return { ...S, answers: Object.fromEntries(Object.entries(S.answers).filter(([k]) => k !== c.reread)) };
  if (c.palette !== undefined) return { ...S, palette: c.palette ? { q: '' } : null };
  if (c.menu !== undefined) return { ...S, menu: c.menu };
  if (c.zone) return { ...S, zone: c.zone === 'toggle' ? (S.zone === 'utc' ? 'local' : 'utc') : c.zone };
  if (c.showUtc !== undefined) return { ...S, utc: !!c.showUtc };
  if (c.layout) return { ...S, layout: layoutOf(S.layout, c.layout, D) };
  if (c.max !== undefined) return { ...S, layout: { ...S.layout, max: S.layout.max === c.max ? null : c.max } };
  if (c.split) return { ...S, layout: { ...S.layout, split: c.split === 'toggle' ? (S.layout.split === 'v' ? 'h' : 'v') : c.split } };
  if (c.pane) return { ...S, layout: { ...S.layout, pane: c.pane } };
  if (c.narrow !== undefined) return { ...S, layout: { ...S.layout, narrow: !!c.narrow } };
  if (c.detach) return withTab(S, c.detach, (x) => ({ ...x, detached: !x.detached }));
  if ('select' in c && Object.keys(c).length === 1) return { ...S, sel: c.select };
  if (c.note) return { ...S, inv: { ...S.inv, notes: [...S.inv.notes, { at: S.now, text: S.form[c.note] ?? '' }] }, form: { ...S.form, [c.note]: '' } };
  if (c.asSql) return asSql(S, D, t);
  // The repair agent's dock (js/dock.js): its commands, and what an author-capability run it named answered.
  if (c.repair) return repairStep(S, D, c.repair);
  if (c.authored) return authoredStep(S, c.authored.cap, c.authored.ran);
  // What POST /runs answered for a New run submission, and what any other run the page admitted answered.
  if (c.admitted) return admittedStep(S, D, c.admitted);
  if (c.ran) return sqlRanStep(ranStep(S, c.ran), D, c.ran.key);
  // The investigation (js/investigation.js): saved as a version, packaged as evidence, each kept on the person's word; opened again fresh.
  if (c.saveInvestigation) return saveStep(S, D);
  if (c.package === true) return packageStep(S, D);
  if (c.reopen) return reopenStep(S, D, c.reopen);
  if (!t) return S;
  const N = kindStep(S, t, c, D);
  return c.select ? { ...N, sel: c.select } : N;
}

/** A read answered: kept by its key, and an export carried on to its next page or finished. @param {any} S @param {any} a @param {any} D */
function answered(S, a, D) {
  let N = { ...S, answers: { ...S.answers, [a.key]: { state: a.state, value: a.value, code: a.code, first: a.first, ...(a.need ? { need: a.need } : {}) } } };
  if (a.key.startsWith('follow:')) N = arrived(N, a);
  // A package being made is packed once every row it reads has answered.
  if (N.packing) N = packedStep(N, D);
  // SQL Studio's agent carries its loop on once the catalog reads its checks need have answered.
  N = sqlAnsweredStep(N, D);
  return S.tabs.filter((/** @type {any} */ x) => x.exporting && !x.exporting.done).reduce((/** @type {any} */ s, /** @type {any} */ x) => exportAnswered(s, x, a, D), N);
}

/**
 * What a run's event stream answered, folded into its run read: each record not held yet added in cursor order, each one held already dropped
 * and counted on the documents following it, and the run as the stream's end left it. A stream that broke loses the connection, and
 * says why. @param {any} S @param {any} a
 */
function arrived(S, a) {
  const id = a.key.slice('follow:'.length, a.key.lastIndexOf(':'));
  const k = `run:${id}`, was = S.answers[k];
  const onTabs = (/** @type {(f: any) => any} */ f) => ({ ...S, tabs: S.tabs.map((/** @type {any} */ x) => (x.kind === 'run' && x.run === id ? { ...x, follow: f(x.follow ?? {}) } : x)) });
  if (a.state !== 'ok') return onTabs((f) => ({ ...f, connected: false, lostAt: S.now, lostCode: a.code ?? a.state }));
  if (was?.state !== 'ok') return S;
  const held = new Set((was.value.events ?? []).map((/** @type {any} */ e) => e?.cursor));
  const got = a.value?.events ?? [];
  const fresh = got.filter((/** @type {any} */ e) => !held.has(e?.cursor));
  const value = { ...was.value, run: a.value?.run ?? was.value.run, events: [...(was.value.events ?? []), ...fresh].sort((x, y) => (x?.cursor ?? 0) - (y?.cursor ?? 0)), graphs: [...(was.value.graphs ?? []), ...(a.value?.graphs ?? [])] };
  const N = { ...S, answers: { ...S.answers, [k]: { ...was, value } } };
  return { ...N, tabs: N.tabs.map((/** @type {any} */ x) => (x.kind === 'run' && x.run === id ? { ...x, follow: { ...x.follow, dupes: (x.follow?.dupes ?? 0) + (got.length - fresh.length) } } : x)) };
}

/** A command for the active document. @param {any} S @param {any} t @param {any} c @param {any} D */
function kindStep(S, t, c, D) {
  switch (t.kind) {
    case 'explorer': return explorerStep(S, t, c, D);
    case 'run': return runStep(S, t, c, D);
    case 'newrun': return newrunStep(S, D, t, c);
    case 'claim': return claimStep(S, D, t, c);
    case 'package': return packageTabStep(S, D, t, c);
    case 'sql': return sqlStep(S, D, t, c);
    default: return withTab(S, t.id, (x) => ({ ...x, ...(c.set ?? {}) }));
  }
}

/** The layout after a change: a pane shown or hidden, a splitter moved, or the default. @param {any} L @param {any} c @param {any} D */
function layoutOf(L, c, D) {
  if (c.restore) return { ...D.look.layout.start };
  const n = { ...L };
  if (c.left === 'toggle') n.leftOpen = !L.leftOpen; else if (typeof c.left === 'number') n.left = Math.max(D.look.layout.min.left, c.left);
  if (c.right === 'toggle') n.rightOpen = !L.rightOpen; else if (typeof c.right === 'number') n.right = Math.max(D.look.layout.min.right, c.right);
  if (typeof c.results === 'number') n.results = Math.max(0.15, Math.min(0.85, c.results));
  if (c.save) n.saved = { ...L, saved: undefined };
  if (c.load && L.saved) return { ...L.saved, saved: L.saved };
  return n;
}

/** Open a tab, or bring forward the one already open on the same thing. @param {any} S @param {any} o @param {any} D */
export function openTab(S, o, D) {
  const same = S.tabs.find((/** @type {any} */ x) => (o.kind === 'run' && x.kind === 'run' && x.run === o.run) || (o.kind === 'session' && x.kind === 'session' && x.session === o.session) || (o.kind === 'object' && x.kind === 'object' && x.object === o.object) || (o.kind === 'package' && x.kind === 'package' && x.package === o.package));
  if (same) return { ...S, active: same.id, palette: null, ...(o.sel ? { sel: o.sel } : {}) };
  const id = tabId(S);
  /** @type {any} */
  let tab;
  if (o.kind === 'explorer') {
    const q = { ...queryOf(D, o.scope ?? 'all'), ...(o.q ?? {}) };
    tab = { id, kind: 'explorer', q, checked: [], focus: null, cols: null, charts: true, origin: o.origin ?? null, exporting: null };
  } else if (o.kind === 'run') {
    tab = { id, kind: 'run', run: o.run, view: o.view ?? 'circuit', exec: o.exec ?? 'root', cursor: o.cursor ?? null, attempt: o.attempt ?? null, playing: false, part: o.part ?? null, lens: 'tree', overlay: false, zoom: 'run', follow: { connected: true, freezeAt: null, lastCursor: null } };
  } else if (o.kind === 'sql') {
    const from = S.tabs.find((/** @type {any} */ x) => x.id === o.from);
    const n = S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql').length + 1;
    // A query runs on a session of its own, named for the tab that opened it; New query in this session shares the one in front.
    const front = activeOf(S);
    const session = o.session === 'same' && front?.kind === 'sql' ? front.session : id;
    tab = { id, kind: 'sql', n, title: o.title ?? null, text: o.text ?? '', from: from ? { tab: from.id, kind: from.kind, title: titleOf(D, from) } : null, session, runs: [], view: 'results', resultsOpen: true, actualPlan: false, sel: null, editor: 'text', agent: null, convs: 0 };
    S = { ...S, form: { ...S.form, [`sql:${id}`]: o.text ?? '' } };
  } else if (o.kind === 'claim') {
    tab = { id, kind: 'claim', claim: o.claim ?? null, run: o.run ?? null, view: 'inquiry', prop: 0, line: null, entries: [], subjects: {}, chain: null, by: null, recorded: null, at: S.now };
  } else if (o.kind === 'compare') {
    tab = { id, kind: 'compare', runs: o.runs ?? [], baseline: o.baseline ?? o.runs?.[0] ?? null, align: o.align ?? 'identity', diff: null, view: 'grid' };
  } else if (o.kind === 'analyze') {
    tab = { id, kind: 'analyze', q: o.q ?? queryOf(D, 'all'), dim: o.dim ?? 'capability', metric: 'p95', bucket: o.bucket ?? 'day', brush: null, focus: o.focus ?? null };
  } else if (o.kind === 'newrun') {
    tab = { id, kind: 'newrun', source: o.source ?? null, cap: o.cap ?? null, mode: o.source ? 'fork' : 'current', submitted: [], view: 'form', from: o.from ?? null, within: o.within ?? null, seed: S.now, bindings: {}, lose: false, idem: null, controls: [] };
  } else if (o.kind === 'session') {
    tab = { id, kind: 'session', session: o.session, station: null, round: null };
  } else if (o.kind === 'object') {
    tab = { id, kind: 'object', object: o.object, view: 'columns' };
  } else if (o.kind === 'package') {
    tab = { id, kind: 'package', package: o.package, digest: o.digest ?? null, row: null, verified: null, again: null, reruns: {} };
  } else return S;
  return { ...S, tabs: [...S.tabs, tab], active: id, palette: null, ...(o.sel ? { sel: o.sel } : {}) };
}

/** Close a tab; the one before it becomes active. @param {any} S @param {string} id */
function closeTab(S, id) {
  const i = S.tabs.findIndex((/** @type {any} */ x) => x.id === id);
  if (i < 0) return S;
  const tabs = S.tabs.filter((/** @type {any} */ y) => y.id !== id);
  return { ...S, tabs, active: S.active === id ? tabs[Math.max(0, i - 1)]?.id ?? null : S.active };
}

/** A tab's title. @param {any} D @param {any} x */
export function titleOf(D, x) {
  const w = D.surface.tabs;
  if (x.kind === 'explorer') return `${D.grains.grains[x.q.grain].word} · ${x.q.scope === 'mine' ? D.surface.explorer.mine : D.surface.explorer.all}`;
  if (x.kind === 'run') return w.run.replace('{id}', x.run.slice(0, 8));
  if (x.kind === 'sql') return x.title ?? w.sql.replace('{n}', x.n);
  if (x.kind === 'claim') return w.claim;
  if (x.kind === 'compare') return w.compare.replace('{n}', x.runs.length);
  if (x.kind === 'analyze') return w.analyze;
  if (x.kind === 'newrun') return w.newrun;
  if (x.kind === 'session') return w.session.replace('{id}', x.session);
  if (x.kind === 'object') return x.object;
  if (x.kind === 'package') return w.package.replace('{n}', x.package);
  return '';
}

/**
 * Open as SQL: an Explorer's statement, the command's own, as its answer gave it: its text declares each parameter with its type and the
 * value it ran with, so it runs as it is. @param {any} S @param {any} D @param {any} t
 */
function asSql(S, D, t) {
  if (t?.kind === 'run') { const a = answerOf(S, runReadsOf(S, D, t).row.key); return a.state === 'ok' ? openTab(S, { kind: 'sql', from: t.id, text: a.value.statement.text }, D) : S; }
  // A claim: the predicate of the line open, its parameters declared with the values it read with.
  if (t?.kind === 'claim') { const l = findingsOf(S, D, t).props[t.prop ?? 0]?.lines.find((/** @type {any} */ x) => x.id === t.line); return l ? openTab(S, { kind: 'sql', from: t.id, text: predicateOf(l) }, D) : S; }
  if (t?.kind !== 'explorer') return S;
  const a = answerOf(S, explorerRead(S, D, t).key);
  if (a.state !== 'ok') return S;
  return openTab(S, { kind: 'sql', from: t.id, text: a.value.statement.text }, D);
}

/* ------------------------------------------------------------------ run */
/**
 * A Run document's commands: a view, the cursor moved (Play recording moves it and admits nothing), an execution or a part chosen, the lens's
 * mode, the waterfall's zoom, an attempt. @param {any} S @param {any} t @param {any} c @param {any} D
 */
function runStep(S, t, c, D) {
  if (c.view) return withTab(S, t.id, (x) => ({ ...x, view: c.view }));
  if (c.follow) return followStep(S, t, c.follow);
  let N = S;
  if (c.cursor !== undefined) { const k = cursorOf(S, D, t, c.cursor); N = withTab(N, t.id, (x) => ({ ...x, cursor: k, playing: c.keepPlaying ? x.playing && k != null : false })); }
  if (c.exec !== undefined) N = withTab(N, t.id, (x) => ({ ...x, exec: c.exec, part: c.part ?? null }));
  if (c.exec !== undefined && c.part) N = { ...N, sel: { kind: 'part', run: t.run, exec: c.exec, part: c.part } };
  if (c.cursor !== undefined || c.exec !== undefined) return N;
  if (c.sel !== undefined) { const off = t.part === c.sel; return { ...withTab(S, t.id, (x) => ({ ...x, part: off ? null : c.sel })), sel: off ? null : { kind: 'part', run: t.run, exec: t.exec, part: c.sel } }; }
  if (c.play !== undefined) return withTab(S, t.id, (x) => ({ ...x, playing: !!c.play, cursor: c.play && x.cursor == null ? 1 : x.cursor }));
  if (c.lens) return withTab(S, t.id, (x) => ({ ...x, lens: c.lens }));
  if (c.zoom) return withTab(S, t.id, (x) => ({ ...x, zoom: c.zoom }));
  if (c.attempt) return withTab(S, t.id, (x) => ({ ...x, attempt: c.attempt }));
  return S;
}

/**
 * Following a run: the connection dropped (the stream is let go, and nothing more is read) or made again (read from the last cursor held,
 * whatever the stream answered before it broke, and how many records it sends again counted), or the drawing frozen at the last cursor
 * held while records keep arriving, and followed again. @param {any} S @param {any} t @param {any} f
 */
function followStep(S, t, f) {
  const last = lastCursorOf(answerOf(S, `run:${t.run}`));
  let N = withTab(S, t.id, (x) => ({ ...x, follow: {
    ...x.follow,
    ...(f.connected === false ? { connected: false, lostAt: S.now, lostCode: null } : {}),
    ...(f.connected === true ? { connected: true, lostAt: null, lostCode: null, resumedFrom: last, dupes: 0 } : {}),
    ...(f.freeze === true ? { freezeAt: S.now, frozenCursor: last } : f.freeze === false ? { freezeAt: null, frozenCursor: null } : {}),
  } }));
  if (f.connected === true) N = { ...N, answers: Object.fromEntries(Object.entries(N.answers).filter(([k, v]) => !(k.startsWith(`follow:${t.run}:`) && /** @type {any} */ (v).state !== 'ok'))) };
  return N;
}

/* ------------------------------------------------------------------ explorer */
/**
 * A part of the date picker's time typed (from-h:<tab>, to-f:<tab>, …): written into its From or To field's text, which stays the one
 * truth, and kept nowhere else. An empty To takes its date from From, an empty From today's, on the zone's clock.
 * @param {any} S @param {Record<string, string>} form @param {Record<string, string>} c @param {any} D
 */
function partsTyped(S, form, c, D) {
  let out = form;
  for (const k of Object.keys(c)) {
    const m = /^(from|to)-([hmsf]):(.+)$/.exec(k);
    if (!m) continue;
    const [, side, part, tab] = m;
    out = { ...out, [`${side}:${tab}`]: typedPart(editedOf(S, out, side, tab), /** @type {any} */ (part), c[k], dateFor(S, out, side, tab, D)) };
    delete out[k];
  }
  return out;
}
/**
 * The text a part of an end's time is set on. A To picked as a whole day reads as the start of the next day; its time is set on the day
 * picked, so typing 17 after picking the 11th means the 11th at 17:00. @param {any} S @param {any} form @param {string} side @param {string} tab
 */
function editedOf(S, form, side, tab) {
  const text = form[`${side}:${tab}`] ?? '';
  const day = side === 'to' ? S.tabs.find((/** @type {any} */ x) => x.id === tab)?.pick?.wholeDay : null;
  const p = partsOf(text);
  return day && p && p.date === addDays(day, 1) && !p.h && !p.m && !p.s && !p.f ? textOf({ ...p, date: day }) : text;
}
/** The date a side's time is set on while its field holds none. @param {any} S @param {any} form @param {string} side @param {string} tab @param {any} D */
function dateFor(S, form, side, tab, D) {
  const today = wall(S.now, D.look.zones[S.zone]).date;
  return side === 'to' ? partsOf(form[`from:${tab}`])?.date ?? today : today;
}

/** @param {any} S @param {any} t @param {any} c @param {any} D */
function explorerStep(S, t, c, D) {
  // The date picker stays open only while it is what the person works in.
  const picking = Object.keys(c).some((k) => k.startsWith('pick'));
  if (t.pick && !picking) { S = withTab(S, t.id, (x) => ({ ...x, pick: null })); t = activeOf(S); }
  const set = (/** @type {any} */ q) => withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, ...q, page: q.page ?? { ...x.q.page, pages: 1, after: null } } }));
  const A = () => { const a = answerOf(S, explorerRead(S, D, t).key); return a.state === 'ok' ? pageOf(D, a.value) : null; };
  if (picking) return pickStep(S, t, c, D);
  if (c.sugMove || c.sugOff || c.sugPick || c.searchEnter) return suggestStep(S, t, c, D, set);
  if (c.grain) return set({ grain: c.grain, sort: [], where: [] });
  if (c.scope) return set({ scope: c.scope });
  // The box holds what is searched for, so a search cleared or set elsewhere leaves nothing typed for the suggestions to answer.
  if (c.search !== undefined) { const text = c.search === true ? S.form[`search:${t.id}`] ?? '' : c.search; const N = set({ search: text }); return { ...N, form: { ...N.form, [`search:${t.id}`]: text } }; }
  if (c.time !== undefined) return set({ time: timeOf(S, t, c.time, D) });
  if (c.where) return set({ where: c.where.add ? [...t.q.where, c.where.add] : c.where.remove != null ? t.q.where.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== c.where.remove) : c.where.clear ? [] : t.q.where });
  if (c.clearScope) { const N = set({ scope: 'all', where: [], time: null, search: '' }); return { ...N, form: { ...N.form, [`search:${t.id}`]: '' } }; }
  if (c.sort) {
    const was = t.q.sort.find((/** @type {any} */ k) => k.field === c.sort);
    const k = { field: c.sort, dir: was?.dir === 'desc' ? 'asc' : 'desc' };
    return set({ sort: c.add ? [...t.q.sort.filter((/** @type {any} */ x) => x.field !== c.sort), k] : [k] });
  }
  if (c.pageSize) return set({ page: { size: Number(c.pageSize), pages: 1, after: null } });
  if (c.more) return withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, page: { ...x.q.page, pages: (x.q.page.pages ?? 1) + 1 } } }));
  if (c.nextPage) { const a = A(); return a?.continuation ? withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, page: { size: x.q.page.size, pages: 1, after: a.continuation } } })) : S; }
  if (c.firstPage) return withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, page: { size: x.q.page.size, pages: 1, after: null } } }));
  if (c.freeze !== undefined) return withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, membership: c.freeze ? 'frozen' : 'live', frozenAt: c.freeze ? (A()?.at ?? S.now) : null, time: c.freeze && x.q.time?.rolling ? { field: x.q.time.field, from: S.now - x.q.time.rolling * 10_000, to: S.now } : x.q.time } }));
  if (c.group !== undefined) return withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, group: c.group || null } }));
  if (c.charts !== undefined) return withTab(S, t.id, (x) => ({ ...x, charts: !!c.charts }));
  if (c.cols) return withTab(S, t.id, (x) => ({ ...x, cols: { ...(x.cols ?? {}), ...c.cols } }));
  if (c.focus !== undefined) return { ...withTab(S, t.id, (x) => ({ ...x, focus: c.focus })), sel: c.focus ? { kind: 'row', grain: t.q.grain, key: c.focus, tab: t.id } : S.sel };
  if (c.check !== undefined) return withTab(S, t.id, (x) => ({ ...x, checked: x.checked.includes(c.check) ? x.checked.filter((/** @type {string} */ k) => k !== c.check) : [...x.checked, c.check] }));
  if (c.checkAll !== undefined) { const a = A(); return withTab(S, t.id, (x) => ({ ...x, checked: c.checkAll ? (a?.rows ?? []).map((/** @type {any} */ r) => r.key) : [], checkedAll: !!c.checkAll })); }
  if (c.compareChecked) { const runs = t.checked; return runs.length > 1 ? openTab(S, { kind: 'compare', runs }, D) : S; }
  if (c.analyzeQuery) return openTab(S, { kind: 'analyze', q: t.q }, D);
  if (c.export) return withTab(S, t.id, (x) => ({ ...x, exporting: { after: null, rows: [], done: false, matched: null } }));
  if (c.saveCohort) { const a = A(); return { ...S, inv: { ...S.inv, cohorts: [...S.inv.cohorts, { name: S.form[`cohort:${t.id}`] || `${D.surface.inv.cohort} ${S.inv.cohorts.length + 1}`, q: t.q, at: a?.at ?? S.now, keys: t.checked.length ? t.checked : (a?.rows ?? []).map((/** @type {any} */ r) => r.key) }] } }; }
  return S;
}

/**
 * The date picker: open on a side at the month its date is in, a side chosen, a month or a year moved, a month chosen, a day picked (From at
 * its time or midnight, then To is next; To at its time, or, with none yet, up to the start of the next day, so the day picked is whole),
 * the day under the keyboard moved, a part of the time stepped, a preset (the start of the day, now, To the same as From), or both cleared.
 * Applying is the explorer's own { time: { typed } }, which closes it. @param {any} S @param {any} t @param {any} c @param {any} D
 */
function pickStep(S, t, c, D) {
  const z = D.look.zones[S.zone];
  const today = wall(S.now, z).date;
  const key = (/** @type {string} */ side) => `${side}:${t.id}`;
  const withPick = (/** @type {(p: any) => any} */ f) => withTab(S, t.id, (x) => ({ ...x, pick: x.pick ? f(x.pick) : null }));
  const write = (/** @type {Record<string, string>} */ f, /** @type {(p: any) => any} */ g = (p) => p) => ({ ...withPick(g), form: { ...S.form, ...f } });
  if (c.pick !== undefined) {
    if (!c.pick) return withTab(S, t.id, (x) => ({ ...x, pick: null }));
    const side = c.pick.side ?? 'from';
    const date = partsOf(S.form[key(side)])?.date ?? partsOf(S.form[key(side === 'from' ? 'to' : 'from')])?.date ?? today;
    return withTab(S, t.id, (x) => ({ ...x, pick: { side, view: 'days', month: date.slice(0, 7), year: Number(date.slice(0, 4)), focus: date } }));
  }
  if (!t.pick) return S;
  if (c.pickSide) return withPick((p) => ({ ...p, side: c.pickSide }));
  if (c.pickShift) return withPick((p) => { const month = addMonths(p.month, c.pickShift); return { ...p, month, focus: `${month}-01` }; });
  if (c.pickView) return withPick((p) => ({ ...p, view: c.pickView, year: Number(p.month.slice(0, 4)) }));
  if (c.pickYear) return withPick((p) => ({ ...p, year: p.year + c.pickYear }));
  if (c.pickMonth) return withPick((p) => ({ ...p, view: 'days', month: c.pickMonth, year: Number(c.pickMonth.slice(0, 4)), focus: `${c.pickMonth}-01` }));
  if (c.pickFocus) return withPick((p) => { const focus = addDays(p.focus, c.pickFocus); return { ...p, focus, month: focus.slice(0, 7) }; });
  if (c.pickToday) return withPick((p) => ({ ...p, view: 'days', month: today.slice(0, 7), focus: today }));
  if (c.pickDay) {
    const side = t.pick.side;
    const was = partsOf(S.form[key(side)]);
    const text = side === 'from' ? textOf({ ...(was ?? midnight(c.pickDay)), date: c.pickDay }) : was ? textOf({ ...was, date: c.pickDay }) : textOf(midnight(addDays(c.pickDay, 1)));
    return write({ [key(side)]: text }, (p) => ({ ...p, side: side === 'from' ? 'to' : 'from', focus: c.pickDay, wholeDay: side === 'to' && !was ? c.pickDay : side === 'to' ? null : p.wholeDay ?? null }));
  }
  if (c.pickTime) return write({ [key(c.pickTime.side)]: steppedPart(editedOf(S, S.form, c.pickTime.side, t.id), c.pickTime.part, c.pickTime.by, dateFor(S, S.form, c.pickTime.side, t.id, D)) });
  if (c.pickPreset) {
    const { side, preset } = c.pickPreset;
    if (preset === 'same') return write({ [key('to')]: S.form[key('from')] ?? '' });
    const was = partsOf(editedOf(S, S.form, side, t.id)) ?? midnight(dateFor(S, S.form, side, t.id, D));
    if (preset === 'start') return write({ [key(side)]: textOf({ ...midnight(was.date), suffix: was.suffix }) });
    const w = wall(S.now, z);
    const [h, m, sf] = w.time.split(':');
    const [sec, f] = sf.split('.');
    return write({ [key(side)]: textOf({ date: w.date, h: Number(h), m: Number(m), s: Number(sec), f, suffix: '' }) });
  }
  if (c.pickClear) return write({ [key('from')]: '', [key('to')]: '' }, (p) => ({ ...p, side: 'from' }));
  return S;
}

/**
 * The search box's suggestions: move through them, close them for the text typed, or choose one (Enter chooses the one lit, or searches).
 * Choosing a value's filter adds it as a chip and empties the box; choosing the search searches.
 * @param {any} S @param {any} t @param {any} c @param {any} D @param {(q: any) => any} set
 */
function suggestStep(S, t, c, D, set) {
  const typed = S.form[`search:${t.id}`] ?? '';
  const items = suggestionsOf(S, D, t)?.items ?? [];
  const lit = t.sug?.for === typed ? t.sug.at : -1;
  const choose = (/** @type {any} */ it) => {
    if (!it || it.op === 'search') return set({ search: typed });
    const N = set({ where: [...t.q.where, { field: D.grains.suggestField, op: it.op, value: it.value }] });
    return { ...N, form: { ...N.form, [`search:${t.id}`]: '' } };
  };
  if (c.sugMove) return withTab(S, t.id, (x) => ({ ...x, sug: { for: typed, at: Math.max(-1, Math.min(items.length - 1, lit + c.sugMove)), off: false } }));
  if (c.sugOff) return withTab(S, t.id, (x) => ({ ...x, sug: { for: typed, at: -1, off: true } }));
  if (c.sugPick) return choose(c.sugPick);
  return choose(items[lit] ?? null);
}

/** A time filter from a command: a quick range, an exact interval typed in the zone shown, a field, or none. @param {any} S @param {any} t @param {any} c @param {any} D */
function timeOf(S, t, c, D) {
  if (c === null || c.clear) return null;
  const was = t.q.time ?? { field: D.grains.timeField };
  if (c.field) return { ...was, field: c.field };
  if (c.rolling) return { field: was.field ?? D.grains.timeField, rolling: /** @type {any} */ (ROLLING)[c.rolling] };
  if (c.typed) {
    const z = D.look.zones[S.zone];
    const read = (/** @type {string} */ s, /** @type {number | undefined} */ pick) => { if (!s) return null; if (/Z|[+-]\d{2}:\d{2}$/.test(s.trim())) return ticksOf(s); const xs = fromWall(s, z); return xs.length ? xs[Math.min(pick ?? 0, xs.length - 1)] : NaN; };
    const from = read(S.form[`from:${t.id}`] ?? '', c.pickFrom), to = read(S.form[`to:${t.id}`] ?? '', c.pickTo);
    return { field: was.field ?? D.grains.timeField, from, to, typed: { from: S.form[`from:${t.id}`] ?? '', to: S.form[`to:${t.id}`] ?? '', zone: S.zone, pickFrom: c.pickFrom ?? 0, pickTo: c.pickTo ?? 0 } };
  }
  if (c.from !== undefined || c.to !== undefined) return { field: was.field ?? D.grains.timeField, from: c.from != null ? ticksOf(c.from) : null, to: c.to != null ? ticksOf(c.to) : null };
  if (c.hours !== undefined) return { ...was, hours: c.hours };
  if (c.weekdays !== undefined) return { ...was, weekdays: c.weekdays };
  return was;
}

/**
 * An export's page answered: its rows kept, and the next page asked after its continuation, until the population ends. Then the file is
 * written by the page (`fx`), with the count the answer gives beside the rows written.
 * @param {any} S @param {any} t @param {any} a @param {any} D
 */
function exportAnswered(S, t, a, D) {
  const want = readOf(D, { ...t.q, page: { size: Math.max(...D.look.explorer.pageSizes), pages: 1, after: t.exporting.after } }, { zone: S.zone });
  if (a.key !== want.key) return S;
  if (a.state !== 'ok') return withTab({ ...S, toast: { kind: 'export-failed', command: want.id, code: a.code ?? a.state } }, t.id, (x) => ({ ...x, exporting: null }));
  const p = pageOf(D, a.value);
  // The rows as the database gave them, instants as its own text.
  const rows = [...t.exporting.rows, ...a.value.rows];
  if (p.continuation) return withTab(S, t.id, (x) => ({ ...x, exporting: { ...x.exporting, rows, after: p.continuation, matched: p.matched } }));
  const cols = D.grains.grains[t.q.grain].columns.filter((/** @type {any} */ c) => c.show).map((/** @type {any} */ c) => c.id);
  const lines = rows.map((/** @type {any} */ r) => JSON.stringify(Object.fromEntries(cols.map((/** @type {string} */ k) => [k, r[k] ?? null]))));
  const matched = typeof p.matched === 'number' ? p.matched : t.exporting.matched;
  return withTab({ ...S, toast: { kind: 'export', rows: lines.length, matched, format: 'JSONL' }, fx: [{ download: { name: `${t.q.grain}.jsonl`, type: 'application/x-ndjson', text: lines.join('\n') } }] }, t.id, (x) => ({ ...x, exporting: null }));
}

/** The whole workspace for a state, as markup, and what the status strip says of the open document. @param {any} S @param {any} D */
export function view(S, D) { return frame(S, D); }

/** A <select>'s choice as a command. @param {string} name @param {string} value */
export function selectCmd(name, value) {
  if (name === 'group') return { group: value };
  if (name === 'pageSize') return { pageSize: Number(value) };
  if (name.startsWith('bind:')) return { bind: { op: name.slice(5), model: value || null } };
  return { set: { [name]: value } };
}

export { SEQ };
