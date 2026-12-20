// @ts-check
/**
 * The API catalogue maintenance screens: their state, the one step every command goes through (a person's click and a scene's are the same
 * command, read from the part's data-cmd), and the markup each state draws. Narrow and deep: the catalogue opens on its own circuits, its
 * generations, its commands and its host; any of them opens one level deeper, lit with what it touches, its lens beneath; a command opens
 * on its scenario circuit, drawn by the circuit maintenance design's own engine. Below them, the engineering the platform runs on, each area
 * one level deeper (js/areas.js): its infrastructure, its credentials, its declarations and its releases, every change to them made here.
 * Google Cloud, the platform sfx-api runs on, is managed for scale on one canvas of its own (js/gcp-draw.js), a tab of its own.
 * SQL is its own view, one click from anywhere, laid out as SSMS is (js/sql.js). Pure: the page renders it, and the scene replays play every scene through it.
 */
import { drawCircuit } from '../../workbench/js/draw.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { lightsOf } from '../../workbench/js/lights.js';
import { kernelsOf } from '../../sej/js/kernels.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { declaredWith } from '../../sej/js/published.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { popupOf as enginePopupOf } from '../../workbench/js/app.js';
import { drawCatalogue } from './canvas.js';
import { activate, activeOf, addCommand, catalogueOf, commandOf, edit, findingsOf, genOf, publish, publishableOf, stateOf, tryOf } from './model.js';
import { trackOf } from './sej-view.js';
import { catalogPopupOf, cmdKey, commitOf, formOf, loadRevision, lensOf, partOf } from './lens.js';
import { areaLensOf, areaOf, areaPopupOf, drawArea, engStep } from './areas.js';
import { drawGcp, gcpCrumbOf, gcpLensOf, gcpPopupOf, gcpStep, isGcp } from './gcp-draw.js';
import { drawEstimate, estimateCrumbOf, estimateLensOf, estimatePopupOf, estimateStep } from './estimate-draw.js';
import { gcpOf } from './gcp.js';
import { engineeringOf } from './engineering.js';
import { sqlOf, sqlStep, tabOf } from '../../sql/sql.js';
import { drawSql } from '../../sql/sql-draw.js';
import { consumerLensOf, consumerOf, consumerPopupOf, consumerStep, drawConsumer, makeOf } from './consumer.js';
import { specOf, specPopOf } from './declare-draw.js';
import { drawVault, isVault, vaultLensOf, vaultStep } from './vault.js';
import { repairsPanelOf, repairStep, worldOf } from './dock.js';
import { lcInitial, lcStep, viewOf as lcViewOf } from './lifecycle.js';
import { drawLifecycle, lcCrumbOf, lcPopupOf } from './lifecycle-draw.js';
import { crumbOf as pubCrumbOf, drawPublishing, publishingLensOf, publishingPopupOf, publishingStep } from './publishing-draw.js';
import { publishingOf } from './publishing.js';
import { livePublishing, readsMoreHistory } from './publishing-of.js';
import { drawReadiness, readinessCrumbOf, readinessLensOf, readinessPopupOf, readinessStep } from './readiness-draw.js';
import { readinessOf } from './readiness.js';
import { liveReadinessState } from './readiness-of.js';

/**
 * What the publishing view reads (js/publishing.js, drawn by js/publishing-draw.js): D with the catalogue's store in place of D.active, D.runs
 * and D.staged. In the scene replays the store is the design's, as its readers took it on 2026-12-17 (design-answers.mjs); in the page, the
 * store as the page reads it (js/publishing-of.js), available as soon as the active catalogue is verified.
 * @param {any} D
 */
export const publishingD = (D) => (!D.store ? D : D.liveCatalogue ? { ...D, ...D.store, publishing: livePeople(D), surface: { ...D.surface, publishing: liveWords(D.surface.publishing) } } : { ...D, ...D.store });
/**
 * Who is publishing, in the page: the signed-in person alone (publishing.json `people`' own entry), an operator once the active catalogue is
 * read, since that read is the operator query (docs/sla/product-contract.md). The host's binding still decides each action on admission
 * (CAT-AUTHORITY). The design's teammate and reader are its scenes' people, and never drawn here.
 * @param {any} D
 */
const livePeople = (D) => ({ ...D.publishing, people: D.publishing.people.slice(0, 1).map((/** @type {any} */ p) => ({ ...p, operator: !!(D.active || D.index) })) });
/** The live page distinguishes the list from verified details (js/publishing-of.js). @param {any} W */
const liveWords = (W) => ({ ...W, rows: { ...W.rows, generations: { ...W.rows.generations, n: W.live.generations } }, heads: { ...W.heads, overview: { ...W.heads.overview, sub: W.live.overview } }, tiles: { ...W.tiles, reads: { ...W.tiles.reads, sub: W.live.reads }, image: { ...W.tiles.image, ...W.live.image } } });
/** Whether the store is read, so the publishing view can stand on it. @param {any} D */
const storeRead = (D) => !!D.store?.active?.generations?.length;
/**
 * What the readiness view reads (js/readiness.js, drawn by js/readiness-draw.js): publishingD's, with what is verified and against what. In the
 * scene replays that is the design's, its records and its store as its readers took them (design-answers.mjs); in the page, the documents it
 * ships projected onto the catalogue as read (js/readiness-of.js), which the page puts in D.ready once both are.
 * @param {any} D
 */
export const readyD = (D) => (D.ready ? { ...publishingD(D), ...D.ready } : publishingD(D));
/** Whether what the readiness view verifies is read. @param {any} D */
const readyRead = (D) => storeRead(D) && !!(D.liveCatalogue ? D.ready : D.readiness);

/** The state a scene (or the prototype) starts from. @param {any} D @param {any} [start] */
export function initial(D, start = {}) {
  /** @type {any} */
  const S = { view: 'catalogue', cap: null, area: null, wb: null, sel: null, editor: null, panel: null, form: {}, changes: [], found: [], decl: [], ran: null, authored: {}, consumer: Object.keys(D.consumers)[0] ?? null, run: null, toast: null, n: 0, framed: !!start.framed, ...catalogueOf(D), X: engineeringOf(D), G: gcpOf(D), Q: sqlOf(D, start.ui) };
  if (start.cap) { S.view = 'circuit'; S.cap = start.cap; }
  if (start.area) { S.view = 'area'; S.area = start.area; }
  if (start.consumer) { S.view = 'consumer'; S.consumer = start.consumer; }
  if (start.sel) S.sel = start.sel;
  // The Lifecycle (js/lifecycle.js): a use case open on its own subject, no run read until one is.
  if (D.lifecycle) S.L = lcInitial(D, start.lifecycle);
  if (start.view === 'lifecycle' && S.L) S.view = 'lifecycle';
  // A publishing scene starts on the catalogue as its store keeps it, at the generation it names.
  S.P = start.basis && storeRead(D) ? publishingOf(publishingD(D), start) : null;
  if (start.basis) S.view = 'publish';
  // A readiness scene starts on the readiness process, nothing translated yet.
  if (start.ready) { S.view = 'ready'; S.Y = readinessOf(readyD(D)); }
  if (start.sql) return sqlStep(S, { sql: start.sql }, D);
  return S;
}

/** An editor opened on the command a state is on. @param {any} S @param {any} D @param {string} id */
function openEditor(S, D, id) {
  const key = id === 'new' ? null : cmdKey(S);
  if (id !== 'new' && !key) return S;
  // A new command is the catalogue's, from wherever the top bar's New command is pressed: its editor opens in the catalogue's lens.
  const where = id === 'new' && S.view !== 'catalogue' && S.view !== 'circuit' ? { view: 'catalogue', area: null, sel: null } : {};
  return { ...S, ...where, editor: { id, key }, panel: null, form: formOf(S, D, id, key) };
}

/**
 * One command. Returns the next state; never touches the page.
 * @param {any} S @param {any} c @param {any} D
 */
export function step(S, c, D) {
  // The page's clock moving a running query on, the caret moving, and a live run's ID keep what the screen says.
  if (c.tick != null || c.finish || c.caret || c.running) return sqlStep(S, c, D) ?? S;
  const T = { ...S, toast: null, fx: null, n: S.n + 1 };
  // The repair agent's dock, on every view (js/dock.js); a finding's own repair (Google Cloud's) names it by its id.
  if (c.repair && typeof c.repair === 'object') return repairStep(S, T, D, c.repair);
  const lc = lcStep(S, T, c, D);
  if (lc) return lc;
  // In the live page, page.js handles the publisher actions and Read again (queries only).
  if (S.view === 'publish' && D.liveCatalogue && (['publish', 'rebase', 'read'].includes(c.pub) || c.activate != null || c.rollback != null || c.person)) return T;
  // The page controller verifies the declarations before opening a document.
  if (S.view === 'publish' && D.liveCatalogue && c.doc && S.P) return { ...T, form: {}, P: { ...S.P, open: `cmd:${c.doc}` } };
  if (c.pub === 'view' && (!storeRead(D) || (D.liveCatalogue && !S.P))) return { ...T, view: 'publish', P: D.liveCatalogue && storeRead(D) ? livePublishing(publishingD(D)) : S.P, sel: null, editor: null, panel: null };
  // Readiness before publication: until what it verifies is read, the view stands and says what it waits on.
  if (c.ready === 'view' && !readyRead(D)) return { ...T, view: 'ready', sel: null, editor: null, panel: null };
  if (c.ready === 'view' && D.liveCatalogue) return { ...T, view: 'ready', Y: liveReadinessState(readyD(D), S.Y), sel: null, editor: null, panel: null };
  if (S.view === 'ready' && !S.Y && (c.ready || c.sel !== undefined || c.up)) return T;
  const rd = readyRead(D) ? readinessStep(T, c, readyD(D)) : null;
  if (rd) return rd;
  const pb = storeRead(D) ? publishingStep(T, c, publishingD(D)) : null;
  if (pb) return pb;
  const Tw = D.surface.toasts, refresh = D.catalogue.host?.store?.refreshSeconds ?? '—';
  const q = sqlStep(T, c, D);
  if (q) return q;
  const k = consumerStep(T, c, D, S);
  if (k) return k;
  const es = estimateStep(T, c, D);
  if (es) return es;
  const g = gcpStep(T, c, D);
  if (g) return g;
  const v = vaultStep(T, c, D);
  if (v) return v;
  const e = engStep(T, c, D);
  if (e) return e;
  if (c.go === 'catalogue') return { ...T, view: 'catalogue', sel: S.view === 'circuit' && commandOf(S.E, S.cap) ? `command:${S.cap}` : S.view === 'catalogue' ? S.sel : null, editor: null, panel: null, form: {} };
  if (c.go === 'circuit') { const cap = cmdKey(S) ?? S.cap; return cap ? step(S, { open: cap }, D) : T; }
  if (c.open) return { ...T, view: 'circuit', cap: c.open, sel: null, editor: null, panel: null, form: {} };
  if (c.sel !== undefined) return { ...T, sel: c.sel, editor: null, panel: null, form: {} };
  if (c.panel !== undefined) return { ...T, view: S.view === 'sql' ? 'catalogue' : S.view, panel: c.panel === S.panel ? null : c.panel, editor: null, form: {} };
  if (c.edit) return openEditor(c.edit === 'new' ? { ...T, view: 'catalogue', sel: null } : T, D, c.edit);
  if (c.up) {
    if (S.editor) return { ...T, editor: null, form: {} };
    if (S.panel) return { ...T, panel: null };
    if ((S.view === 'circuit' || S.view === 'area') && S.sel) return { ...T, sel: null, form: {} };
    if (S.view === 'circuit' || S.view === 'area') return step(S, { go: 'catalogue' }, D);
    if (S.sel) return { ...T, sel: null };
    return T;
  }
  if (c.act) {
    if (D.liveCatalogue && ['publish', 'activate', 'rollback', 'forward', 'try'].includes(c.act)) return T;
    const A = D.surface.lens.actions[c.act];
    if (!A) return T;
    if (c.act === 'back') return step(S, { go: 'catalogue' }, D);
    if (c.act === 'try') {
      const id = cmdKey(S);
      if (!id) return T;
      const result = tryOf(S, D, id);
      return { ...T, view: 'circuit', cap: id, sel: null, editor: null, panel: null, run: { cap: id, result, n: (S.run?.n ?? 0) + 1 }, toast: fill(Tw.ran, { id, outcome: result.outcome.id }) };
    }
    if (c.act === 'publish') {
      if (!publishableOf(S, D)) return T;
      const next = publish(T, D);
      const { g, ...rest } = next;
      return { ...rest, view: 'catalogue', sel: `gen:${g.id}`, panel: null, editor: null, form: {}, toast: fill(Tw.published, { id: g.id }) };
    }
    if (c.act === 'activate' || c.act === 'rollback' || c.act === 'forward') {
      const id = partOf(S.sel).key;
      if (!genOf(S, id)) return T;
      const next = activate(T, D, id);
      const { v, ...rest } = next;
      const word = !v.ok ? fill(Tw.refused, { id, code: v.refusals[0].code }) : c.act === 'rollback' ? fill(Tw.rolledBack, { id, refresh }) : fill(Tw.activated, { id, refresh });
      return { ...rest, toast: word };
    }
    if (A.editor) return openEditor(T, D, A.editor);
    return T;
  }
  if (Object.hasOwn(c, 'revisionFile')) return loadRevision(T, D, c.revisionFile);
  if (c.opt) return { ...T, form: trackOf(S.form, { [c.opt.name]: c.opt.value }, true) };
  if (c.form) return { ...T, form: trackOf(S.form, c.form, false) };
  if (c.cancel) return { ...T, editor: null, form: {} };
  if (c.commit) {
    const r = commitOf(S, D);
    const next = r.add ? addCommand(T, D, r.add) : edit(T, r.edits, D);
    return { ...next, basis: next.changes.length ? (S.basis ?? D.active?.catalogDigest ?? null) : null, editor: null, form: {}, sel: r.sel, view: r.add ? 'catalogue' : S.view, toast: fill(Tw.staged, { n: next.changes.length }) };
  }
  return T;
}

/** The parts of a circuit lit with the open one: an operation with its slot and providers, a slot or provider with the operations through it. @param {any} c @param {string} sel */
function relatedOf(c, sel) {
  const { kind, key } = partOf(sel);
  const rel = new Set([sel]);
  const add = (/** @type {any} */ op) => { rel.add(`operation:${op.name}`); if (op.slot) rel.add(`slot:${op.slot}`); for (const p of [op.provider, op.calls]) if (p) rel.add(`provider:${p}`); };
  for (const op of (c.operations ?? []).filter(live)) if ((kind === 'operation' && op.name === key) || (kind === 'slot' && op.slot === key) || (kind === 'provider' && (op.provider === key || op.calls === key))) add(op);
  if (kind === 'field' || kind === 'given') { rel.add('given'); for (const f of c.given?.fields ?? []) rel.add(`field:${f.name}`); }
  if (kind === 'variant' || kind === 'then') { rel.add('then'); for (const v of c.then?.variants ?? []) rel.add(`variant:${v.id}`); }
  return rel;
}

/** An active command carries its own graph. The dock's unrelated drafts cannot be part of its revision.
 * Keep the board's document and fixtures so an edited command still fails a published digest check.
 * @param {any} S @param {any} D */
export function commandInspection(S, D) {
  const entry = D.active?.originals.get(S.cap);
  const wire = D.liveCatalogue === true;
  return { doc: S.E.circuits[S.cap], wire, cases: commandOf(S.E, S.cap)?.fixtures,
    world: wire && entry ? {} : worldOf(S, D),
    ...(entry ? declaredWith(entry.document.graphSource) : {}) };
}

/** A command's circuit as drawn now, lit by its last try, by the circuit maintenance design's engine. @param {any} S @param {any} D */
export function circuitOf(S, D) {
  const c = S.E.circuits[S.cap];
  // Every provider stands under the runtime kernel that runs it, drawn and lit with the same kernels (decision 17): the engine's, with a
  // profile for each provider whose port declares an entry in a language.
  const K = { kernels: kernelsOf(S.E.providers?.ports, D.engine.kernels) };
  const lay = layoutCircuit(c, [], D.engine.look.layout, { edit: false, ...K });
  const r = S.run?.cap === S.cap ? S.run.result : null;
  const E = { ...S.E, roles: [] };
  const lights = r ? lightsOf(E, D.engine, S.cap, r, null, K) : new Map();
  const observed = r ? fill(D.engine.surface.circuit.observed, { id: r.outcome.id, n: r.steps.filter((/** @type {any} */ s) => s.result !== 'skip').length, of: r.steps.length }) : null;
  const svg = drawCircuit(lay, { D: D.engine, c, cap: S.cap, inspect: () => ({ ...commandInspection(S, D), ...K }), sel: S.sel, related: S.sel ? relatedOf(c, S.sel) : new Set(), findings: new Map(), lights, observed });
  return { lay, svg, lights };
}

/** The popup a part opens on hover or focus, with the tool a capability it names is offered as, from its spec. @param {any} S @param {any} D @param {string} t */
export const popupOf = (S, D, t) => popOf(S, D, t) + specPopOf(specOf(S, D, t.split(':').at(-1) ?? null));
/** @param {any} S @param {any} D @param {string} t */
function popOf(S, D, t) {
  if (S.view === 'area' && areaOf(D, S.area).kind === 'gcp') return gcpPopupOf(S, D, t);
  if (S.view === 'area' && areaOf(D, S.area).kind === 'estimate') return estimatePopupOf(S, D, t);
  if (S.view === 'area' || S.view === 'sql') return areaPopupOf(S, D, t);
  if (S.view === 'consumer') return consumerPopupOf(S, D, t);
  if (S.view === 'lifecycle') return lcPopupOf(S, D, lcViewOf(D, S), t);
  if (S.view === 'publish') return S.P ? publishingPopupOf(S, publishingD(D), t) : '';
  if (S.view === 'ready') return S.Y ? readinessPopupOf(S, readyD(D), t) : '';
  if (S.view === 'circuit') return enginePopupOf({ view: 'circuit', E: { ...S.E, roles: [] }, cap: S.cap, last: S.run?.cap === S.cap ? { [S.cap]: S.run.result } : {}, history: { estate: null } }, D.engine, t);
  return catalogPopupOf(S, D, t);
}

/**
 * The whole screen for one state, with what the step just played did to the SEJ (a scene's beat: js/scene.js stripAt) drawn at the head of
 * the lens, under that step's work. @param {any} S @param {any} D @param {string} [strip]
 */
export function view(S, D, strip = '') {
  const T = D.surface.top, V = D.surface.viewbar, K = D.kinds;
  const found = findingsOf(S.E, D);
  const { kind, key } = partOf(S.sel);
  // The trail: the catalogue, then what is open in it, or the command's circuit and the part open on it.
  const crumbs = [btn('crumb:catalogue', { go: 'catalogue' }, `${icon('catalog')}<span>${esc(T.catalogue)}</span>`, `crumb${S.view === 'catalogue' && !S.sel ? ' here' : ''}`)];
  if (S.view === 'catalogue' && S.sel) {
    const word = kind === 'gen' && genOf(S, key) ? `${K.states[stateOf(S, genOf(S, key))].word} · ${key}` : kind === 'host' ? D.surface.catalogue.host[key ?? ''].word : kind === 'domain' ? K.domains[key ?? '']?.word ?? key : key;
    crumbs.push(`<span class="crumb here">${esc(word)}</span>`);
  }
  if (S.view === 'circuit') {
    crumbs.push(btn('crumb:circuit', { open: S.cap }, `${icon(commandOf(S.E, S.cap) ? K.kinds.command.glyph : D.engine.kinds.kinds.capability.glyph)}<span>${esc(S.cap)}</span>`, `crumb${!S.sel ? ' here' : ''}`));
    if (S.sel) crumbs.push(`<span class="crumb here">${esc(`${D.engine.kinds.kinds[kind ?? '']?.label ?? kind}${key ? ` · ${key}` : ''}`)}</span>`);
  }
  if (S.view === 'area') {
    const A = areaOf(D, S.area);
    if (A.within) { const O = areaOf(D, A.within); crumbs.push(btn('crumb:within', { area: A.within }, `${icon(O.glyph)}<span>${esc(O.word)}</span>`, 'crumb')); }
    crumbs.push(btn('crumb:area', { area: S.area }, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `crumb${!S.sel ? ' here' : ''}`));
    if (S.sel) crumbs.push(`<span class="crumb here">${esc(A.kind === 'gcp' ? gcpCrumbOf(S, D) : A.kind === 'estimate' ? estimateCrumbOf(S, D) : kind === 'res' ? (key ?? '').split('#')[1] : key ?? '')}</span>`);
  }
  if (S.view === 'sql') {
    crumbs.push(btn('crumb:sql', { sql: true }, `${icon('database')}<span>${esc(T.sql)}</span>`, `crumb${!tabOf(S) ? ' here' : ''}`));
    if (tabOf(S)) crumbs.push(`<span class="crumb here">${esc(tabOf(S).title)}</span>`);
  }
  if (S.view === 'consumer') {
    const C = consumerOf(S, D);
    crumbs.push(btn('crumb:consumer', { consumer: C.id }, `${icon(C.glyph)}<span>${esc(C.word)}</span>`, `crumb${!S.sel && !S.editor ? ' here' : ''}`));
    const word = kind === 'case' ? C.cases.find((/** @type {any} */ x) => x.id === key)?.title : kind === 'need' ? C.needs.find((/** @type {any} */ n) => n.id === key)?.word : S.editor?.make ? makeOf(C, S.editor.make)?.id : null;
    if (word) crumbs.push(`<span class="crumb here">${esc(word)}</span>`);
  }
  // The Lifecycle's trail: the view, then what is open on it.
  const lv = S.view === 'lifecycle' ? lcViewOf(D, S) : null, lw = D.lifecycle?.surface.viewbar.find((/** @type {any} */ x) => x.here);
  if (lv) crumbs.push(btn('crumb:lifecycle', { lc: 'home' }, `${icon(lw.glyph)}<span>${esc(V.lifecycle)}</span>`, 'crumb'), `<span class="crumb here">${esc(lcCrumbOf(lv))}</span>`);
  // Publishing's trail: the view, then what is open on it.
  if (S.view === 'publish') {
    const Wp = D.surface.publishing;
    crumbs.push(btn('crumb:publish', { see: null }, `${icon('publish')}<span>${esc(Wp.crumb)}</span>`, `crumb${!S.P?.open ? ' here' : ''}`));
    if (S.P?.open) crumbs.push(`<span class="crumb here">${esc(pubCrumbOf(S, publishingD(D)))}</span>`);
  }
  // Readiness's trail: the view, then the stage and the scene or declaration open on it.
  if (S.view === 'ready') {
    const Wr = D.surface.readiness, word = S.Y ? readinessCrumbOf(S, readyD(D)) : '';
    crumbs.push(btn('crumb:ready', { ready: 'up' }, `${icon(Wr.glyph)}<span>${esc(Wr.crumb)}</span>`, `crumb${!word ? ' here' : ''}`));
    if (word) crumbs.push(`<span class="crumb here">${esc(word)}</span>`);
  }
  const refusing = found.some((f) => f.rule.refuses && S.changes.some((/** @type {any} */ ch) => ch.cap === f.key));
  // Who is publishing: the top bar's person opens the people and what each may do (publishing.json `people`). In the page the people are
  // the signed-in person and what the estate says they may do (js/publishing-of.js).
  const who = S.view === 'publish' && S.P ? publishingD(D).publishing.people.find((/** @type {any} */ p) => p.id === S.P.person) : null;
  const person = who ? btn('top:person', { see: 'people' }, `${icon(who.glyph)}<span>${esc(fill(D.surface.publishing.person, { who: who.word }))}</span><span class="pop" role="tooltip"><b>${esc(D.surface.publishing.switchTo)}</b></span>`, `tb${S.P.open === 'people' ? ' on' : ''}`) : '';
  const top = `<header class="top">${S.framed ? '' : `<span class="brand">${icon('brand')}<b>${esc(T.brand)}</b><span>${esc(T.product)}</span></span>`}<nav class="crumbs" aria-label="${esc(T.trail)}">${crumbs.join(`<i class="sep">${icon('chev-right')}</i>`)}</nav><div class="top-acts">${person}${btn('top:sql', { sql: true }, `${icon('database')}<span>${esc(T.sql)}</span>`, `tb${S.view === 'sql' ? ' on' : ''}`)}${btn('top:agent', { repair: { open: 'toggle' } }, `${icon('sparkle')}<span>${esc(T.agent)}</span>`, `tb${S.R?.open ? ' on' : ''}`)}${btn('top:new', { edit: 'new' }, `${icon('plus')}<span>${esc(T.new)}</span>`, 'tb', !!S.publishing)}${btn('top:changes', { panel: 'changes' }, `${icon('proposal')}<span>${esc(T.changes)}</span>${S.changes.length + S.found.length + S.decl.length + S.X.staged.length ? `<i class="count">${S.changes.length + S.found.length + S.decl.length + S.X.staged.length}</i>` : ''}`, `tb${S.panel === 'changes' ? ' on' : ''}`)}${btn('top:publish', { act: 'publish' }, `${icon('publish')}<span>${esc(T.publish)}</span>`, 'tb primary', !publishableOf(S, D) || refusing || !!S.publishing || (D.liveCatalogue && (S.editor || !D.active || (S.basis && S.basis !== D.active.catalogDigest))))}${S.framed ? '' : btn('top:theme', { theme: true }, `${icon('eye')}<span class="sr">${esc(T.theme)}</span>`, 'tb icon-only')}</div></header>`;
  const cap = cmdKey(S) ?? (S.view === 'circuit' ? S.cap : null);
  // Engineering opens the area open (or the first that is neither SQL nor Google Cloud's); Google Cloud is a tab of its own.
  const gcp = S.view === 'area' && isGcp(D, S.area), vault = S.view === 'area' && isVault(D, S.area), plain = (/** @type {string} */ a) => D.kinds.areas[a].kind !== 'sql' && !isGcp(D, a) && !isVault(D, a);
  const safe = D.kinds.areas.order.find((/** @type {string} */ a) => isVault(D, a));
  const cloud = D.kinds.areas.order.find((/** @type {string} */ a) => D.kinds.areas[a].kind === 'gcp');
  const segs = [['catalogue', { go: 'catalogue' }, 'catalog', false, S.view === 'catalogue'], ['circuit', cap ? { open: cap } : { go: 'circuit' }, 'route', !cap, S.view === 'circuit'], ['consumer', { consumer: S.consumer }, consumerOf(S, D)?.glyph ?? 'chat', !S.consumer, S.view === 'consumer'], ...(lw ? [['lifecycle', { go: 'lifecycle' }, lw.glyph, false, S.view === 'lifecycle']] : []), ['area', { area: S.area && plain(S.area) ? S.area : D.kinds.areas.order.find(plain) }, D.surface.catalogue.rows.engineering.glyph, false, S.view === 'area' && !gcp && !vault], ['vault', { area: safe }, D.kinds.areas[safe].glyph, false, vault], ['gcp', { area: cloud }, D.kinds.areas[cloud].glyph, false, gcp], ['sql', { sql: true }, 'database', false, S.view === 'sql'], ['publish', { pub: 'view' }, 'publish', false, S.view === 'publish'], ['ready', { ready: 'view' }, D.surface.readiness.glyph, false, S.view === 'ready']];
  const viewbar = `<div class="viewbar"><div class="seg" role="tablist">${segs.map(([id, c, g, off, here]) => btn(`view:${id}`, c, `${icon(/** @type {string} */ (g))}<span>${esc(id === 'publish' ? D.surface.publishing.seg : id === 'ready' ? D.surface.readiness.seg : V[/** @type {string} */ (id === 'area' ? 'engineering' : id)])}</span>`, `seg-b${here ? ' on' : ''}`, /** @type {boolean} */ (off))).join('')}</div><p class="hint">${esc(S.view === 'publish' ? D.surface.publishing.hint : S.view === 'ready' ? D.surface.readiness.hint : V.hints[gcp ? 'gcp' : vault ? 'vault' : S.view])}</p><div class="cam"${S.view === 'sql' || S.view === 'lifecycle' ? ' hidden' : ''}>${['zoom-out', 'zoom-in', 'fit', 'expand'].map((k) => btn(`cam:${k}`, { cam: k }, `${icon(k)}<span class="sr">${esc(V.cam[k])}</span>`, 'tb icon-only')).join('')}</div></div>`;
  if (S.view === 'sql') return `${S.Q.ui.full ? '' : `${top}${viewbar}`}<main class="stage v-sql${S.Q.ui.full ? ' is-full' : ''}"><div class="canvas" data-canvas="sql">${drawSql(S, D)}</div></main>${S.toast ? `<div class="toast" role="status">${icon('check-circle')}<span>${esc(S.toast)}</span></div>` : ''}`;
  const cloudy = S.view === 'area' && areaOf(D, S.area).kind === 'gcp', costed = S.view === 'area' && areaOf(D, S.area).kind === 'estimate';
  const lcs = lv ? drawLifecycle(S, D, lv) : null;
  // Publishing stands on the store as read; until it is, the view draws its absence and why.
  const PD = S.view === 'publish' ? publishingD(D) : null, RD = S.view === 'ready' && S.Y ? readyD(D) : null;
  const canvas = lcs ? lcs.canvas : S.view === 'ready' ? (RD ? drawReadiness(S, RD) : '') : S.view === 'publish' ? (S.P ? drawPublishing(S, PD) : '') : S.view === 'consumer' ? drawConsumer(S, D) : S.view === 'circuit' ? circuitOf(S, D).svg : cloudy ? drawGcp(S, D) : S.view === 'area' && isVault(D, S.area) ? drawVault(S, D) : costed ? drawEstimate(S, D) : S.view === 'area' ? (({ svg, html }) => svg ?? html)(drawArea(S, D)) : drawCatalogue(S, D).svg;
  const said = strip ? `<section class="lens panel sej-strip" aria-label="${esc(D.surface.strip.title)}" data-t="strip"><header class="lens-head tone-violet"><div class="lens-title"><h2>${esc(D.surface.strip.title)}</h2></div></header>${strip}</section>` : '';
  const below = said + (S.panel === 'repairs' ? repairsPanelOf(S, D) : lcs && !S.panel ? lcs.below : S.view === 'publish' ? (S.P ? publishingLensOf(S, PD) : unreadLensOf(D)) : S.view === 'ready' && S.panel !== 'changes' ? (RD ? readinessLensOf(S, RD) : unreadReadyOf(D)) : S.view === 'consumer' ? consumerLensOf(S, D) : S.view === 'area' && S.panel !== 'changes' ? (cloudy ? gcpLensOf(S, D) : isVault(D, S.area) ? vaultLensOf(S, D) : costed ? estimateLensOf(S, D) : areaLensOf(S, D)) : lensOf(S, D));
  const toast = S.toast ? `<div class="toast" role="status">${icon(D.liveCatalogue ? 'info' : 'check-circle')}<span>${esc(S.toast)}</span></div>` : '';
  return `${top}${viewbar}<main class="stage v-${S.view} has-below"><div class="canvas" data-canvas="${esc(S.view === 'ready' ? 'ready' : S.view === 'publish' ? 'publish' : S.view === 'consumer' ? `consumer:${S.consumer}` : S.view === 'circuit' ? `circuit:${S.cap}` : S.view === 'area' ? `area:${S.area}` : S.view === 'lifecycle' ? 'lifecycle' : 'catalogue')}">${canvas}</div><div class="below">${below}</div>${lcs?.over ?? ''}</main>${toast}`;
}

/** Publishing before the store is read: what it waits on, or why it could not be read. @param {any} D */
function unreadLensOf(D) {
  const why = D.readFailure ?? (D.readingActive || D.readingLatest || readsMoreHistory(D.storeFailure, D.history) ? null : D.storeFailure ?? null);
  return waitingLensOf(D, D.surface.publishing, 'pb-lens', why);
}
/** Readiness before the catalogue and what it verifies are read: what it waits on, or why either could not be. @param {any} D */
const unreadReadyOf = (D) => waitingLensOf(D, D.surface.readiness, 'rd-lens', D.readyFailure ?? D.readFailure ?? null);
/** A view whose reads have not answered. @param {any} D @param {any} W its words @param {string} cls @param {string | null} why */
function waitingLensOf(D, W, cls, why) {
  return `<section class="lens ${cls}" aria-label="${esc(W.title)}"><header class="lens-head tone-${why ? 'warn' : 'info'}"><span class="medal">${icon(why ? 'alert' : 'hourglass')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(why ? fill(W.live.unread, { why }) : W.live.reading)}</p></div>${why ? btn('act:read', { act: 'read' }, esc(D.surface.lens.actions.read.word), 'act', !!D.readingActive) : ''}</header></section>`;
}

export { activeOf };
