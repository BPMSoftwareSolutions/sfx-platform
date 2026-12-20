// @ts-check
/**
 * The catalogue's consumers, and how the catalogue meets every need each has. A consumer is a place of the platform that relies on the catalogue
 * (the coding agent is the first): its use cases and needs were resolved whole into its document at adoption (data/consumers/<id>.json), which
 * also says how each need is made on these screens. The canvas stands its use cases on top, each with the needs it relies on served so far and
 * whether it can run, then every need in a lane by how it is made: a command added with its fixtures, an addition to a contract every kernel
 * holds, a store run in SQL, a capability authored through the catalogue, one the Readiness view keeps as SEJ and publishes with the rest of its
 * change set, or the consumer's own screens. A need several capabilities meet names each of them, and stands as the least of them does. A use case opened lights the needs it
 * relies on; a need opened lights the use cases that rely on it, and its lens makes it: Make it opens the New command editor filled from the
 * data with its fixtures, the foundation editor with its addition and its fixtures in colour, or the SQL view with its whole script; Author it
 * opens the author editor, whose OK the page admits as the catalogue's authoring command on the person's word (page.js), its answer folded in
 * here. Each need's status is read, never assumed: the active catalogue for a command or a foundation, the database's inventory for a store,
 * the estate's catalogue for an authored capability; where that read has not answered it is not read yet, and counts as not served. Off the
 * live catalogue (the scene replays) the design's simulation stands in for the authoring run. Nothing in this file names a consumer, a need or
 * a command: all of it is data. A command that calls a capability the catalogue declares behind it (the consumer's declarations) has it
 * authored here, expression first, by js/declare-draw.js, and drawn where it stands.
 */
import { cut, glyph } from '../../workbench/js/draw.js';
import { chipBox } from '../../workbench/js/ontology.js';
import { esc } from '../../sej/js/draw.js';
import { live } from '../../sej/js/model.js';
import { btn, icon, input } from '../../workbench/js/lens.js';
import { codeOf, inlineOf } from '../../agent/js/syntax.js';
import { navigation } from '../../shell-data.js';
import { activeOf, addCommand, edit, newCommandOf, operationWord, short, tryOf } from './model.js';
import { changesOf, commitOf, editorOf, formOf, jsonIn, namesTarget, objectIn, partOf, tile } from './lens.js';
import { picHtml, rowTile } from './art.js';
import { objectOf } from './engineering.js';
import { fill, sqlStep } from '../../sql/sql.js';
import { sameValue } from './publication.js';
import { canonical } from '../../sej/js/declaration.js';
import { sha256 } from './sha256.js';
import { stripsOf } from './sej-view.js';
import { declBehind, declNext, declOf, declStatus, declsBehind } from './declare.js';
import { declareEditorOf, declareCommit, declareStep, findingsHtmlOf, runBlockOf, specHtmlOf, specLinkOf, specOf, specsNaming } from './declare-draw.js';

/** An authored make stands authored. @param {any} S @param {any} m */
const a0 = (S, m) => !!S.authored[m.id];

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));

// ------------------------------------------------------------------ the model

/** The consumer a state is on (the first, before one is chosen). @param {any} S @param {any} D @returns {any} */
export const consumerOf = (S, D) => D.consumers[S.consumer] ?? Object.values(D.consumers)[0] ?? null;
/** A make, by its ID. @param {any} C @param {string | null} id */
export const makeOf = (C, id) => C.makes.find((/** @type {any} */ m) => m.id === id) ?? null;
/** Every make that meets a need. @param {any} C @param {string | null} need @returns {any[]} */
export const makesFor = (C, need) => C.makes.filter((/** @type {any} */ m) => m.meets.includes(need));
/** The make that meets a need, the first where several do. @param {any} C @param {string | null} need */
export const makeFor = (C, need) => makesFor(C, need)[0] ?? null;
/** A make the catalogue serves under its own name: from a template, or from the SEJ Readiness keeps. @param {any} m */
const catalogued = (m) => m.kind === 'command' || m.kind === 'declared';
/** @param {any} C @param {string | null} id */
const needOf = (C, id) => C.needs.find((/** @type {any} */ n) => n.id === id) ?? null;
/** @param {any} C @param {string | null} id */
const caseOf = (C, id) => C.cases.find((/** @type {any} */ x) => x.id === id) ?? null;

/** How many of a store's objects stand created. @param {any} S @param {any} D @param {any} m */
const madeOf = (S, D, m) => m.objects.filter((/** @type {string} */ o) => { const x = objectOf(S, D, `${m.db}:${o}`); return !!x && x.state !== 'retired'; }).length;

/** The SQL area that reads a database's inventory. @param {any} D @param {string} db */
const storeArea = (D, db) => Object.keys(D.kinds.areas).find((k) => D.kinds.areas[k]?.database === db) ?? null;

/**
 * The read a make's status stands on, in words, where it has not answered (else null): the active catalogue for a command or a foundation,
 * the estate's catalogue for an authored capability, the database's inventory for a store. Off the live catalogue everything is read.
 * @param {any} D @param {any} m @returns {string | null}
 */
export function unreadOf(D, m) {
  const R = D.surface.consumer.reads;
  if (!D.liveCatalogue || !m || m.kind === 'own') return null;
  // The selected index supplies command identities and routes. A foundation still
  // needs the full read and the matching activation observations.
  if (catalogued(m)) return D.active || D.index?.listed ? null : R.active;
  if (m.kind === 'requirement') return m.where === 'estate' ? (D.declarations == null ? R.circuits : null)
    : D.active || D.index?.listed ? null : R.active;
  if (m.kind === 'foundation') return D.active ? null : R.active;
  if (m.kind === 'authored') return D.declarations == null ? R.circuits : null;
  if (m.kind === 'sql') {
    const area = storeArea(D, m.db), gone = area ? D.engineering?.unread?.[area] : null;
    return !area || gone ? fill(R.inventory, { command: (area && D.kinds.areas[area].reads?.[0]) ?? m.db, db: D.engineering?.databases?.find((/** @type {any} */ d) => d.id === m.db)?.name ?? m.db }) : null;
  }
  return null;
}

/** Bind a large input or answer without shipping it as consumer data. @param {any} value */
const wireDigest = value => 'sha256:' + sha256(canonical(value));

/** Only the active revision's observed answers can satisfy a behavior. A binding
 * translates a scene example into a specific command's complete wire fixture.
 * @param {any} D @param {any} m */
export function foundationEvidence(D, m) {
  const a = D.active, proof = D.catalogue.activation;
  const receipt = proof?.runId && a?.catalogDigest && proof.catalogDigest === a.catalogDigest ? proof : null;
  const ids = new Set(a?.manifest.capabilities.map((/** @type {any} */ c) => c.capabilityId));
  const commands = m.commands ?? [];
  // Keep large attachments and whole answers out of the client. Hash each passed wire value
  // at most once, only when a consumer binds the observation by digest.
  /** @type {Map<any, string>} */
  const hashes = new Map();
  const digest = (/** @type {any} */ v) => {
    if (!hashes.has(v)) hashes.set(v, wireDigest(v));
    return hashes.get(v);
  };
  // A receipt position can discharge one obligation only. Never consume a row
  // from another command, substitute an expected answer or count a refusal.
  const used = new Set();
  const rows = receipt ? [...receipt.passed, ...(receipt.mismatched ?? [])] : [];
  const comparisons = m.fixtures.map((/** @type {any} */ f) => {
    const w = f.observation ?? { command: commands[0], input: f.input, expected: { outcome: f.outcome } };
    const pinned = 'inputDigest' in w || 'expectedDigest' in w;
    const valid = commands.includes(w.command) && ids.has(w.command)
      && (!pinned || (!('input' in w || 'expected' in w) && w.inputDigest && w.expectedDigest));
    const candidates = valid ? rows.filter(r => r.command === w.command && !used.has(r.ordinal)
      && (pinned ? digest(r.input) === w.inputDigest : sameValue(r.input, w.input))) : [];
    const match = candidates.find(r => 'outcome' in r && (pinned
      ? digest(r.outcome) === w.expectedDigest : sameValue(r.outcome, w.expected)));
    const actual = match ?? candidates[0];
    const value = match?.outcome;
    const status = value?.status ?? value?.outcome;
    const refused = match && (value == null || value === '' || (typeof value === 'object' && !Object.keys(value).length)
      || (typeof status === 'number' && status >= 400) || status === 'REFUSED' || status === 'NOT_FOUND');
    const observed = !refused && match ? match : undefined;
    if (actual) used.add(actual.ordinal);
    return {
      command: w.command, observed, ordinal: actual?.ordinal,
      state: observed ? 'matched' : refused ? 'refused' : actual ? 'different' : 'pending',
      input: w.inputDigest, expected: w.expectedDigest,
      actualInput: pinned && actual ? digest(actual.input) : null,
      actualAnswer: pinned && actual ? actual.outcomeDigest ?? digest(actual.outcome) : null,
    };
  });
  const observed = comparisons.map((/** @type {any} */ c) => c.observed);
  const matches = observed.map(Boolean);
  const passed = matches.filter(Boolean).length;
  return { run: receipt?.runId, observed, matches, passed, total: matches.length, comparisons,
    served: passed > 0 && passed === matches.length && commands.every((/** @type {string} */ id) => ids.has(id)) };
}

/** The scoped selection has to be proven independently of this by-ID read.
 * @param {any} D @param {any} m */
function inspectionOf(D, m) {
  const key = m.inspection;
  if (!key) return '';
  const W = D.surface.consumer.editor.foundation.provider;
  const read = D.inspection?.request === key && D.inspection.basis === D.active?.catalogDigest ? D.inspection : null;
  const body = read?.body;
  const ok = body?.status === 'READ' && body.providerId === key.id && ['ABSENT', 'DECLARED'].includes(body.reported);
  const report = ok ? fill(W.reported, { status: body.status, state: body.reported }) : read?.reading ? W.reading : W.unavailable;
  const decision = providerDecision(key, body, D.selection, D.active?.manifest.generation);
  return `<section class="cn-inspection">
    <header><b>${esc(W.title)}</b><strong>${esc(W[decision])}</strong></header>
    <div>${esc(W.request)} <code>${esc(key.namespace + '/' + key.id)}</code> · ${esc(W.port)} <code>${esc(key.port)}</code></div>
    <div role="status">${esc(report)}${ok ? ` <small>${esc(fill(W.source, { time: read.received }))}</small>` : ''}</div>
    ${ok && body.definitionDigest ? `<code>${esc(body.definitionDigest)}</code>` : ''}
    <div>${esc(decision === 'verdict' ? W.why : W[decision+'Why'])}</div>
    <details><summary>${esc(W.checks)}</summary><ol>${[W.scope,W.pages,W.known,W.references].map(word=>'<li>'+esc(word)+'</li>').join('')}</ol></details>
  </section>`;
}

/** Show only digests and receipt positions. Never render an attachment or a provider's answer.
 * @param {any} S @param {any} D @param {any} m @param {any} evidence */
function comparisonOf(S, D, m, evidence) {
  const W = D.surface.consumer.editor.foundation;
  const rows = evidence.comparisons;
  const select = S.comparison;
  const first = rows.findIndex((/** @type {any} */ r) => !r.observed);
  const i = select?.make === m.id && select?.digest === D.active?.catalogDigest && rows[select.index]
    ? select.index : Math.max(0, first);
  const r = rows[i];
  if (!r) return `<p class="ed-note">${esc(W.noCases)}</p>`;
  const link = evidence.run ? '<a href="/circuit/explorer?run=' + encodeURIComponent(evidence.run) + '">' +
    esc(fill(W.observed, { run: evidence.run })) + '</a>' : esc(W.unverified);
  const source = D.active ? fill(W.generation, { n: D.active.manifest.generation }) : W.unread;
  const options = m.fixtures.map((/** @type {any} */ f, /** @type {number} */ n) =>
    `<option value="${n}"${n === i ? ' selected' : ''}>${n + 1} · ${esc(f.label ?? f.from)} · ${esc(W[rows[n].state])}</option>`).join('');
  const item = (/** @type {string} */ label, /** @type {string} */ value) =>
    `<div><span>${esc(label)}</span><code>${esc(value)}</code></div>`;
  const mismatch = rows.findIndex((/** @type {any} */ row) => row.state === 'different' || row.state === 'refused');
  const observed = r.ordinal ? fill(W.position, { n: r.ordinal }) : W.noPosition;
  const values = r.input ? `<div class="cn-values">
    <div><b>${esc(W.required)}</b>${item(W.input, r.input)}${item(W.answer, r.expected)}</div>
    <div><b>${esc(observed)}</b>${r.ordinal ? item(W.input, r.actualInput) + item(W.answer, r.actualAnswer)
      : `<p>${esc(evidence.run ? W.noPair : W.unverified)}</p>`}</div>
  </div>` : `<p>${esc(observed)}</p>`;
  return `<section class="cn-compare" data-result="${r.state}">
    <header><strong>${esc(source)}</strong><span>${esc(fill(W.coverage, evidence))}</span><span>${link}</span></header>
    <div class="cn-pick"><label>${esc(W.choose)}<select data-comparison>${options}</select></label>
      <span>${esc(r.command)} · ${esc(W.expects)} <b>${esc(m.fixtures[i].outcome)}</b></span>
      <strong role="status">${esc(W[r.state])}</strong></div>
    ${values}
    ${mismatch < 0 ? '' : '<p role="alert">'+esc(fill(W.firstDifference,{file:m.fixtures[mismatch].label ?? m.fixtures[mismatch].from,n:rows[mismatch].ordinal}))+'</p>'}
    ${m.inspection ? '<details open><summary>'+esc(W.review)+'</summary><p>'+esc(fill(W.revision,{authority:m.addition.authority,digest:m.addition.rules}))+'</p>'+
      (D.readerReview ? '<button type="button" class="act" data-open-reader>'+esc(W.review)+'</button>' : '<p>'+esc(W.noReview)+'</p>')+'</details>' : ''}
  </section>`;
}

/**
 * Where a make stands: served (the active catalogue names it, its store stands created, or the estate's catalogue lists what it authored),
 * published (in a generation the pointer does not name yet), staged, open (nothing makes it yet), unread (the read it stands on has not
 * answered), or own (the consumer's own screens).
 * @param {any} S @param {any} D @param {any} m @returns {'served' | 'published' | 'staged' | 'open' | 'own' | 'unread'}
 */
export function statusOf(S, D, m) {
  if (!m || m.kind === 'own') return 'own';
  if (unreadOf(D, m)) return 'unread';
  // Until a requirement is bound to actual fixture observations it cannot be served by a name alone.
  if (m.kind === 'requirement') return 'open';
  if (catalogued(m)) {
    // A generation whose receipt does not carry its commands (null, not read) names none of them.
    if ((activeOf(S)?.commands ?? []).includes(m.id)) return 'served';
    if (S.gens.some((/** @type {any} */ g) => (g.commands ?? []).includes(m.id))) return 'published';
    return S.E.commands.some((/** @type {any} */ c) => c.id === m.id && live(c)) ? 'staged' : 'open';
  }
  if (m.kind === 'foundation') {
    if (D.liveCatalogue) return foundationEvidence(D, m).served ? 'served' : 'open';
    if ((activeOf(S)?.foundations ?? []).includes(m.id)) return 'served';
    if (S.gens.some((/** @type {any} */ g) => (g.foundations ?? []).includes(m.id))) return 'published';
    return S.found.includes(m.id) ? 'staged' : 'open';
  }
  if (m.kind === 'sql') return madeOf(S, D, m) === m.objects.length ? 'served' : 'open';
  return (D.liveCatalogue ? D.estate.includes(m.declaration.id) : !!S.authored[m.id]) ? 'served' : 'open';
}
/** @param {string} st */
const met = (st) => st === 'served' || st === 'own';
/** The make a need waits on: the first that is not served, else the first. @param {any} S @param {any} D @param {any} C @param {string | null} id */
const waitsOn = (S, D, C, id) => { const list = makesFor(C, id); return list.find((m) => !met(statusOf(S, D, m))) ?? list[0] ?? null; };
/** Where a need stands: as its make does, or the least of them where several meet it. @param {any} S @param {any} D @param {any} C @param {string} id */
export function needStatus(S, D, C, id) {
  const all = makesFor(C, id).map((m) => statusOf(S, D, m)), least = ['unread', 'open', 'staged', 'published'].find((st) => all.includes(/** @type {any} */ (st)));
  return /** @type {ReturnType<typeof statusOf>} */ (least ?? all[0] ?? 'own');
}

/** The needs a use case relies on: every use case's, and each shown at one of its beats. @param {any} C @param {string | null} id @returns {any[]} */
export const reliesOf = (C, id) => C.needs.filter((/** @type {any} */ n) => C.every.needs.includes(n.id) || n.seen.some((/** @type {string} */ b) => b.split('#')[0] === id));
/** The use cases that rely on a need. @param {any} C @param {string | null} id @returns {any[]} */
export const usedBy = (C, id) => C.cases.filter((/** @type {any} */ x) => reliesOf(C, x.id).some((n) => n.id === id));

/** A use case's needs, how many are served, and whether it can run. @param {any} S @param {any} D @param {any} C @param {string} id */
export function caseFacts(S, D, C, id) {
  const needs = reliesOf(C, id), served = needs.filter((n) => met(needStatus(S, D, C, n.id))).length;
  return { needs, served, n: needs.length, open: needs.length - served, ready: served === needs.length };
}

/** A consumer's use cases ready and needs served. @param {any} S @param {any} D @param {any} C */
export function consumerFacts(S, D, C) {
  // A shared need may span every case. Check its observed wire answers once per drawing.
  const served = new Set(C.needs.filter((/** @type {any} */ n) => met(needStatus(S, D, C, n.id))).map((/** @type {any} */ n) => n.id));
  const ready = C.cases.filter((/** @type {any} */ x) => reliesOf(C, x.id).every(n => served.has(n.id))).length;
  return { word: C.word, ready, cases: C.cases.length, served: served.size, needs: C.needs.length, active: activeOf(S)?.id ?? null };
}

/** A consumer's name inside a sentence. @param {any} C */
const inner = (C) => C.word.replace(/^The /, 'the ');
/** Where a need lands, in words. @param {any} D @param {string} where */
const whereOf = (D, where) => D.surface.consumer.where[where] ?? where;
/** The capability a command make calls: its target, or what its template calls. @param {any} D @param {any} m */
const targetOf = (D, m) => m.target ?? D.kinds.templates.find((/** @type {any} */ t) => t.id === m.template)?.calls ?? '';
/** How a make is made here, in words. @param {any} D @param {any} C @param {any} m */
function howOf(D, C, m) {
  const H = D.surface.consumer.how;
  if (m.kind === 'command') return fill(H.command, { id: m.id, route: m.path ? `${m.method} ${m.path}` : D.surface.consumer.runs, operation: operationWord(D, m.path ? { method: m.method, path: m.path, result: m.result } : null), target: targetOf(D, m) });
  if (m.kind === 'declared') return fill(H.declared, m);
  if (m.kind === 'requirement') return m.about;
  if (m.kind === 'foundation' && D.liveCatalogue) return m.commands.join(', ');
  if (m.kind === 'foundation') return fill(H.foundation, { contract: C.contracts[m.contract].word });
  if (m.kind === 'sql') return fill(H.sql, { title: m.title, db: D.engineering.databases.find((/** @type {any} */ d) => d.id === m.db)?.name ?? m.db });
  if (m.kind === 'authored') return fill(H.authored, m);
  return fill(H.own, { consumer: inner(C) });
}
/** The address of the consumer's place in the shell's navigation, or null where the navigation has no such place. @param {any} C */
export const placeOf = (C) => {
  const address = navigation.places.find((/** @type {any} */ p) => p.id === C.place)?.address;
  return address && C.query ? address + '?' + C.query : address ?? null;
};

/**
 * A template's own steps as the live catalogue's step form takes them, the make's ID filled: each operation with its slot's platform and its
 * binding whole, the template's intent as the command's meaning and its answer's contract as its output. The person can change any of it.
 * @param {any} t @param {string} id
 */
function stepsFormOf(t, id) {
  const c = JSON.parse(JSON.stringify(t.circuit).replaceAll('{id}', id));
  const ports = c.operations.map((/** @type {any} */ o) => ({ name: o.name, platform: c.slots.find((/** @type {any} */ s) => s.id === o.slot)?.platform ?? '', configuration: JSON.parse(o.binding) }));
  return { meaning: c.words.intent, output: c.then.contract, ports: JSON.stringify(ports, null, 1) };
}

// Only a local draft. A fixture file cannot supply commands, revisions, steps or
// activation results. Validate every pair before staging a single edit.
/** @param {any} m */
const loadable = m => m?.kind === 'foundation' && m.commands.length === 1 && m.fixtures.length > 0
  && m.fixtures.every((/** @type {any} */ f) => f.observation?.command === m.commands[0] && f.observation.inputDigest && f.observation.expectedDigest);

/** @param {any} S @param {any} D @param {any} m @param {any} rows */
function stageFixtures(S, D, m, rows) {
  const W = D.surface.consumer.editor.foundation;
  const reject = { ...S, toast: W.invalid };
  if (!D.liveCatalogue || !D.active?.catalogDigest || S.publishing || S.basis && S.basis !== D.active.catalogDigest
    || !loadable(m) || !Array.isArray(rows) || rows.length !== m.fixtures.length) return reject;
  const cap = m.commands[0], command = S.E.commands.find((/** @type {any} */ x) => x.id === cap && live(x));
  if (!command || !D.active.originals.has(cap)) return reject;
  const value = command.fixtures.slice();
  for (const [i, row] of rows.entries()) {
    const f = m.fixtures[i], w = f.observation;
    if (!row?.input || !row.expected || Object.keys(row).length !== 2
      || wireDigest(row.input) !== w.inputDigest || wireDigest(row.expected) !== w.expectedDigest) return reject;
    const prior = value.find((/** @type {any} */ v) => sameValue(v.input, row.input));
    if (prior && !sameValue(prior.expected, row.expected)) return reject;
    if (!prior) value.push({ input: row.input, expected: row.expected, outcome: f.outcome });
  }
  const n = value.length - command.fixtures.length;
  if (!n) return { ...S, toast: W.present };
  const change = { verb: 'set', kind: 'command', cap, key: cap, field: 'fixtures', value };
  return { ...edit(S, [change], D), basis: D.active.catalogDigest, toast: fill(W.staged, { n }) };
}

// ------------------------------------------------------------------ the step

/**
 * A consumer's commands: open one (consumer), make a need (make), commit what an editor made (commit, with its make), and open what a make
 * is in (show). Returns null for any other command, which app.js steps.
 * @param {any} T the state after the command's bookkeeping @param {any} c @param {any} D @param {any} S the state before it
 */
export function consumerStep(T, c, D, S) {
  const W = D.surface.consumer;
  if (c.consumer) return { ...T, view: 'consumer', consumer: c.consumer, sel: c.sel ?? null, comparison: null, editor: null, panel: null, form: {} };
  if (c.show) return { ...T, view: 'catalogue', sel: c.show, editor: null, panel: null, form: {} };
  const C = consumerOf(S, D);
  if (!C) return null;
  if (c.compare != null && S.view === 'consumer' && S.sel?.startsWith('need:')) {
    const m = makeFor(C, S.sel.slice(5));
    if (m?.kind !== 'foundation' || !Number.isInteger(c.compare) || !m.fixtures[c.compare]) return S;
    return { ...T, comparison: { make: m.id, digest: D.active?.catalogDigest, index: c.compare } };
  }
  if (c.fixtureList && S.view === 'consumer') {
    const m = makeOf(C, c.fixtureList);
    if (m?.meets.includes(partOf(S.sel).key)) return stageFixtures(T, D, m, c.rows);
    return T;
  }
  // Authoring a capability behind a command (js/declare-draw.js): its editor's tabs, Resolve, the fixture previewed, Stage, and the run.
  const dc = declareStep(T, c, D);
  if (dc) return dc;
  if (c.commit && S.editor?.declare) return declareCommit(T, D, S, makeOf(C, declOf(D, S.editor.declare)?.command ?? null)?.meets[0] ?? '');
  if (c.make) {
    const m = makeOf(C, c.make);
    if (m?.kind === 'declared' || m?.kind === 'requirement' || D.liveCatalogue && m?.kind === 'foundation') return { ...T, sel: 'need:' + m.meets[0], editor: null, panel: null };
    if (!m || statusOf(S, D, m) !== 'open') return T;
    if (m.kind === 'command') {
      const who = Object.fromEntries(Object.keys(D.kinds.callers).map((k) => [`who:${k}`, m.callers.includes(k) ? 'yes' : 'no']));
      // On the live catalogue, a template that names no target is declared by its own steps.
      const t = D.kinds.templates.find((/** @type {any} */ x) => x.id === m.template), steps = D.liveCatalogue && t && !namesTarget(t) ? stepsFormOf(t, m.id) : {};
      const d = D.liveCatalogue && m.declarationForm;
      const declared = d ? { ...d, template: 'ports', routeInput: JSON.stringify(d.routeInput), ports: JSON.stringify(d.ports, null, 1) } : {};
      return { ...T, view: 'consumer', panel: null, editor: { id: 'new', key: null, make: m.id }, form: { ...formOf(T, D, 'new', null), template: m.template, id: m.id, target: m.target ?? '', domain: m.domain, method: m.method, path: m.path, ...who, ...steps, ...declared } };
    }
    if (m.kind === 'sql') return sqlStep(T, { draft: { db: m.db, title: m.title, text: m.lines.join('\n') } }, D);
    if (m.kind === 'authored' && !m.after.every((/** @type {string} */ id) => statusOf(S, D, makeOf(C, id)) === 'served')) return T;
    return { ...T, panel: null, editor: { id: m.kind === 'foundation' ? 'foundation' : 'author', key: null, make: m.id }, form: {} };
  }
  // What the catalogue's authoring command answered, the page having admitted it on the person's word: a success variant of its template
  // stores the declaration's digest; any other answer says so and leaves the editor open.
  if (c.authored) {
    const m = makeOf(C, c.authored.make);
    if (!m) return T;
    const a = authoredOf(D, C, m, c.authored.ran), sel = `need:${m.meets[0]}`;
    if (!a.ok) return { ...T, toast: fill(W.toasts.authorRefused, { id: m.id, by: m.by, outcome: a.outcome ?? a.code, why: a.why }) };
    return { ...T, authored: { ...S.authored, [m.id]: a }, editor: null, form: {}, sel, toast: fill(W.toasts.authored, { id: m.id, by: m.by, outcome: a.outcome, digest: short(a.digest ?? '') }) };
  }
  if (c.commit && S.editor?.make) {
    const m = makeOf(C, S.editor.make);
    if (!m) return T;
    const sel = `need:${m.meets[0]}`;
    if (m.kind === 'command') {
      const r = commitOf(S, D), fixtures = madeFixtures(D, m, S.form ?? {});
      if (!r.add || !fixtures) return T;
      const next = addCommand(T, D, { ...r.add, fixtures });
      return { ...next, view: 'consumer', editor: null, form: {}, sel, toast: fill(W.toasts.made, { id: r.add.id, n: m.fixtures.length, staged: next.changes.length + next.found.length }) };
    }
    if (m.kind === 'foundation') {
      if (D.liveCatalogue) return { ...T, editor: null, form: {}, sel };
      const found = S.found.includes(m.id) ? S.found : [...S.found, m.id];
      return { ...T, found, editor: null, form: {}, sel, toast: fill(W.toasts.founded, { word: m.word, staged: T.changes.length + found.length }) };
    }
    if (m.kind === 'authored') {
      // On the live catalogue the page admits it (page.js); here, in the scene replays, the authoring command runs its circuit as served and the
      // estate stores the declaration as given, under its digest.
      if (D.liveCatalogue) return T;
      const r = tryOf(T, D, m.by), digest = `sha256:${sha256(JSON.stringify(wholeOf(m)))}`;
      const run = sha256(`${m.by}|${digest}|${T.n}`).slice(0, 8);
      return { ...T, authored: { ...S.authored, [m.id]: { digest, outcome: r.outcome.id, by: m.by, run } }, editor: null, form: {}, sel, toast: fill(W.toasts.authored, { id: m.id, by: m.by, outcome: r.outcome.id, digest: short(digest) }) };
    }
  }
  return null;
}

// ------------------------------------------------------------------ the canvas

/** A consumer's canvas: its use cases, then a lane of needs for each way a need is made. @param {any} S @param {any} D */
export function drawConsumer(S, D) {
  const L = D.look.canvas, Lc = D.look.consumer, W = D.surface.consumer, C = consumerOf(S, D);
  const x0 = L.pad + L.head, width = L.width - L.pad - x0;
  const { kind, key } = partOf(S.sel);
  /** @type {Set<string> | null} */
  const lit = kind === 'case' ? new Set([S.sel, ...reliesOf(C, key).map((n) => `need:${n.id}`)]) : kind === 'need' ? new Set([S.sel, ...usedBy(C, key).map((x) => `case:${x.id}`)]) : null;
  /** @param {string} t */
  const on = (t) => (!lit ? '' : t === S.sel ? ' is-on is-sel' : lit.has(t) ? ' is-on is-rel' : ' is-off');
  // The canvas rises a row of chips at a time, so a long consumer is whole within the view's intro.
  let row = 0;
  /** @param {string} t @param {any} c @param {string} cls @param {string} aria @param {string} inner @param {number} r */
  const link = (t, c, cls, aria, inner, r) => `<g class="${cls}${on(t)}" style="--i:${r}" data-t="${esc(t)}" data-cmd="${cmd(c)}" tabindex="0" role="button" aria-label="${esc(aria)}">${inner}</g>`;
  /** @type {string[]} */
  const body = [];
  /** @type {{ word: string, glyph: string, top: number, h: number, n: string }[]} */
  const rows = [];
  const F = consumerFacts(S, D, C);
  let y = L.pad + L.title;

  // The use cases, each with the needs it relies on served so far.
  {
    const cols = Lc.caseCols, w = (width - (cols - 1) * Lc.gap) / cols, top = y, H = Lc.caseH;
    C.cases.forEach((/** @type {any} */ x, /** @type {number} */ k) => {
      const cx = x0 + (k % cols) * (w + Lc.gap), cy = y + Math.floor(k / cols) * (H + Lc.gap);
      const f = caseFacts(S, D, C, x.id), st = f.ready ? W.ready : W.waiting, bw = w - 28;
      body.push(link(`case:${x.id}`, { sel: `case:${x.id}` }, `chip ac cn-case${f.ready ? ' is-ready' : ''}`, fill(W.caseAria, { title: x.title, served: f.served, n: f.n }),
        `${chipBox(cx, cy, w, H)}${glyph(st.glyph, cx + 12, cy + 11, Lc.pic, `chip-g ${f.ready ? 'tone-ok' : 'tone-warn'}`)}<text class="chip-name" x="${cx + 38}" y="${cy + 25}">${esc(cut(x.short, w - 52, 13))}</text>`
        + `<text class="chip-n" x="${cx + 14}" y="${cy + 48}">${esc(cut(x.title, w - 28, 11))}</text><text class="chip-n" x="${cx + 14}" y="${cy + 67}">${esc(fill(W.steps, { n: x.beats.length }))}</text>`
        + `<text class="chip-n cn-word ${f.ready ? 'tone-ok' : 'tone-warn'}" x="${cx + w - 14}" y="${cy + 67}" text-anchor="end">${esc(fill(st.word, { n: f.open }))}</text>`
        + `<rect class="cn-bar" x="${cx + 14}" y="${cy + H - 30}" width="${bw}" height="${Lc.bar}" rx="${Lc.bar / 2}"/><rect class="cn-bar-fill${f.ready ? ' ok' : ''}" x="${cx + 14}" y="${cy + H - 30}" width="${f.n ? (bw * f.served) / f.n : 0}" height="${Lc.bar}" rx="${Lc.bar / 2}"/>`
        + `<text class="chip-n" x="${cx + 14}" y="${cy + H - 10}">${esc(fill(W.met, f))}</text>`, row + Math.floor(k / cols)));
    });
    const h = Math.ceil(C.cases.length / cols) * (H + Lc.gap) - Lc.gap;
    row += Math.ceil(C.cases.length / cols);
    rows.push({ word: W.cases.word, glyph: W.cases.glyph, top, h, n: fill(W.cases.n, { ready: F.ready, n: F.cases }) });
    y = top + h + L.rowGap;
  }

  // A lane for each way a need is made, each need a chip with where it stands.
  for (const lane of C.lanes) {
    const list = C.needs.filter((/** @type {any} */ n) => makeFor(C, n.id)?.kind === lane.id);
    if (!list.length) continue;
    const cols = Lc.needCols, w = (width - (cols - 1) * Lc.gap) / cols, top = y, H = Lc.needH;
    list.forEach((/** @type {any} */ n, /** @type {number} */ k) => {
      const cx = x0 + (k % cols) * (w + Lc.gap), cy = y + Math.floor(k / cols) * (H + Lc.gap);
      const m = makeFor(C, n.id), st = needStatus(S, D, C, n.id), Sw = W.status[st];
      const all = makesFor(C, n.id), sub = catalogued(m) ? all[0].id + (all.length > 1 ? ` +${all.length - 1}` : '') : m.kind === 'foundation' ? C.contracts[m.contract].word : m.kind === 'sql' ? m.title : m.kind === 'authored' ? m.by : whereOf(D, n.where);
      body.push(link(`need:${n.id}`, { sel: `need:${n.id}` }, `chip ac cn-need st-${st}`, fill(W.needAria, { word: n.word, status: Sw.word }),
        `${chipBox(cx, cy, w, H)}${glyph(Sw.glyph, cx + 10, cy + 10, 15, `chip-g tone-${Sw.tone}`)}<text class="chip-name" x="${cx + 32}" y="${cy + 22}">${esc(cut(n.word, w - 44, 12))}</text>`
        + `<text class="chip-n mono" x="${cx + 12}" y="${cy + 44}">${esc(cut(sub, w - 24, 10.5))}</text><text class="chip-n cn-word tone-${Sw.tone}" x="${cx + 12}" y="${cy + 63}">${esc(Sw.word)}</text>`, row + Math.floor(k / cols)));
    });
    const h = Math.ceil(list.length / cols) * (H + Lc.gap) - Lc.gap;
    row += Math.ceil(list.length / cols);
    rows.push({ word: lane.word, glyph: lane.glyph, top, h, n: fill(W.lane, { served: list.filter((/** @type {any} */ n) => met(needStatus(S, D, C, n.id))).length, n: list.length }) });
    y = top + h + L.rowGap;
  }

  const Wd = L.width, Hd = y - L.rowGap + L.pad;
  const bands = rows.map((r) => `<g class="lvl"><rect class="lvl-band" x="${L.pad - 8}" y="${r.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${r.h + 16}" rx="14"/>${glyph(r.glyph, L.pad + 4, r.top + 10, 22, 'lvl-g')}<text class="lvl-w" x="${L.pad + 34}" y="${r.top + 27}">${esc(r.word)}</text><text class="lvl-n" x="${L.pad + 4}" y="${r.top + 52}">${esc(cut(r.n, L.head - 12, 12))}</text></g>`);
  const head = `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(fill(W.title, F))}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(fill(W.sub, F))}</text>`;
  return `<svg class="estate ac-cat cn" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(fill(W.aria, F))}">${head}${bands.join('')}${body.join('')}</svg>`;
}

// ------------------------------------------------------------------ the lens

/** The lens's head. @param {{ glyph: string, title: string, sub: string, tone: string, chips?: string }} h */
const headOf = (h) => `<header class="lens-head tone-${h.tone}"><span class="medal">${icon(h.glyph)}</span><div class="lens-title"><h2>${esc(h.title)}</h2><p>${esc(h.sub)}</p></div><div class="chips">${h.chips ?? ''}</div></header>`;
/** An action of the consumer's lens. @param {any} D @param {string} id @param {any} c @param {{ primary?: boolean, off?: boolean }} [o] */
const act = (D, id, c, o = {}) => { const A = D.surface.consumer.actions[id]; return btn(`act:${id}`, c, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };
/** The link that opens the consumer's own place in the shell, or nothing where the navigation has no such place. @param {any} D @param {any} C */
const visit = (D, C) => {
  const A = D.surface.consumer.actions.visit, href = placeOf(C);
  const word = fill(A.word, { consumer: inner(C) });
  return href ? `<a class="act" href="${esc(href)}" data-t="act:visit">${icon(A.glyph)}<span>${esc(word)}</span></a>` : '';
};

/** A need as an icon of a row of icons: its status, its name on hover, a link to it. @param {any} S @param {any} D @param {any} C @param {any} n */
function needIcon(S, D, C, n) {
  const st = needStatus(S, D, C, n.id), Sw = D.surface.consumer.status[st];
  return { id: n.id, pic: icon(Sw.glyph, `tone-${Sw.tone}`), word: n.word, pop: `${Sw.word} · ${howOf(D, C, makeFor(C, n.id))}`, tone: Sw.tone, go: { sel: `need:${n.id}` } };
}

/**
 * A make's fixtures, each with the beat of the consumer's scenes it comes from, its input in colour and the outcome it ends at. In the editor on
 * the live catalogue each also takes its expected answer, which the publisher holds every fixture to.
 * @param {any} D @param {any} C @param {any} m @param {any} [S] the state, where the editor is open
 */
function fixturesOf(D, C, m, S) {
  const W = D.surface.consumer.editor, F = D.surface.editors.fixture, asks = !!S && D.liveCatalogue;
  const expectations = D.liveCatalogue && m.kind === 'foundation';
  return `<div class="fld cn-fx${expectations ? ' cn-expected' : ''}"><span>${esc(fill(W.fixtures, { consumer: inner(C) }))}</span><ol class="cn-fixtures">${m.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => `<li><span class="cn-from" data-t="from:${esc(f.from)}">${icon('chat')}<span>${esc(fill(W.from, { at: f.from }))}</span></span>${inlineOf(D.languages, f.input)}<b class="cn-out">${icon('arrow-right')}<span>${expectations ? esc(W.foundation.expects) + ' ' : ''}${esc(f.outcome)}</span></b>${asks ? input(S, `expected:${i}`, F.expected, { ...jsonIn(D), area: true, hint: F.expectedHint }) : ''}</li>`).join('')}</ol></div>`;
}

/**
 * A command make's fixtures as it stages them: each with its input and the beat it comes from, and on the live catalogue with the expected answer
 * the person gave it, as a fixture added to any command has; null until every one is an object. Elsewhere each ends at the outcome it names.
 * @param {any} D @param {any} m @param {Record<string, string>} form
 */
function madeFixtures(D, m, form) {
  if (!D.liveCatalogue) return m.fixtures.map((/** @type {any} */ f) => ({ input: f.input, expected: null, outcome: f.outcome, from: f.from }));
  const expected = m.fixtures.map((/** @type {any} */ _, /** @type {number} */ i) => objectIn(form[`expected:${i}`]));
  if (expected.some((x) => !x)) return null;
  return m.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => ({ input: f.input, expected: expected[i], outcome: JSON.stringify(expected[i]), from: f.from }));
}

/** The lens beneath a consumer's canvas: the consumer, a use case, or a need with its make, and the editor open. @param {any} S @param {any} D */
export function consumerLensOf(S, D) {
  if (S.panel === 'changes') return changesOf(S, D);
  const C = consumerOf(S, D), W = D.surface.consumer, T = W.tiles;
  const { kind, key } = partOf(S.sel);
  /** @type {string[]} */
  const tiles = [];
  /** @type {string[]} */
  const acts = [];
  let head = '', extra = '';
  const laneRows = (/** @type {string} */ t, /** @type {any[]} */ needs) => C.lanes.map((/** @type {any} */ l) => [l, needs.filter((n) => makeFor(C, n.id)?.kind === l.id)]).filter(([, list]) => list.length).map(([l, list]) => rowTile(`${t}-${l.id}`, { word: l.word, glyph: l.glyph, items: list.map((/** @type {any} */ n) => needIcon(S, D, C, n)), sub: fill(W.lane, { served: list.filter((/** @type {any} */ n) => met(needStatus(S, D, C, n.id))).length, n: list.length }) }));
  const x = kind === 'case' ? caseOf(C, key) : null, n = kind === 'need' ? needOf(C, key) : null;
  if (x) {
    const f = caseFacts(S, D, C, x.id);
    head = headOf({ glyph: f.ready ? W.ready.glyph : T.steps.glyph, title: x.title, sub: `${C.word} · ${x.short}`, tone: f.ready ? 'green' : 'blue' });
    tiles.push(tile('case-steps', { ...T.steps, value: fill(T.steps.value, { n: x.beats.length }), sub: fill(T.steps.sub, { chapters: x.chapters.length }), pop: x.chapters.join('\n') }));
    tiles.push(tile('case-needs', { ...T.needs, value: fill(T.needs.value, f), sub: fill(T.needs.sub, f), tone: f.ready ? 'ok' : 'warn', pop: f.needs.map((x) => `${W.status[needStatus(S, D, C, x.id)].word} · ${x.word}`).join('\n') }));
    tiles.push(tile('case-ready', { ...T.readiness, value: f.ready ? T.readiness.yes : T.readiness.no, sub: f.ready ? T.readiness.yesSub : fill(T.readiness.noSub, { n: f.open }), tone: f.ready ? 'ok' : 'warn' }));
    tiles.push(...laneRows('case', f.needs));
    acts.push(visit(D, C));
  } else if (n) {
    const all = makesFor(C, n.id), m = waitsOn(S, D, C, n.id), st = needStatus(S, D, C, n.id), Sw = W.status[st], used = usedBy(C, n.id);
    head = headOf({ glyph: Sw.glyph, title: n.word, sub: `${whereOf(D, n.where)} · ${Sw.word}`, tone: st === 'served' ? 'green' : st === 'open' ? 'amber' : 'blue' });
    tiles.push(tile('need-what', { ...T.what, value: n.what, pop: n.what }));
    tiles.push(tile('need-where', { ...T.where, value: whereOf(D, n.where), sub: n.via ?? undefined }));
    if (n.by?.length) tiles.push(tile('need-by', { ...T.by, value: n.by.join(', '), sub: fill(T.by.sub, { n: n.by.length }), pop: n.by.join('\n') }));
    tiles.push(tile('need-how', { ...T.how, value: howOf(D, C, m), pop: m.about }));
    tiles.push(tile('need-status', { ...T.status, glyph: Sw.glyph, value: Sw.word, sub: fill(Sw.about, { read: unreadOf(D, m) ?? '', consumer: C.word }), tone: Sw.tone }));
    if (used.length) tiles.push(rowTile('need-used', { ...T.used, sub: fill(T.used.sub, { n: used.length }), items: used.map((u) => { const f = caseFacts(S, D, C, u.id); return { id: u.id, pic: icon(f.ready ? W.ready.glyph : W.waiting.glyph, f.ready ? 'tone-ok' : 'tone-warn'), word: u.title, pop: fill(W.met, f), tone: f.ready ? 'ok' : 'warn', go: { sel: `case:${u.id}` } }; }) }));
    if (m.kind === 'command' || m.kind === 'foundation') tiles.push(tile('need-fixtures', { ...T.fixtures, value: fill(T.fixtures.value, { n: m.fixtures.length }), sub: fill(T.fixtures.sub, { consumer: inner(C) }), pop: m.fixtures.map((/** @type {any} */ f) => `${f.from} → ${f.outcome}`).join('\n') }));
    if (m.kind === 'command') {
      const t = targetOf(D, m), cap = C.capabilities.find((/** @type {any} */ c) => c.id === t);
      if (cap) tiles.push(tile('need-capability', { ...T.capability, value: t, sub: T.capability.sub, tone: 'warn', pop: `${cap.word}\n\n${cap.what}` }));
    }
    if (m.kind === 'foundation' && !D.liveCatalogue) {
      const K = C.contracts[m.contract];
      tiles.push(tile('need-contract', { ...T.contract, glyph: K.glyph, value: K.word, pop: K.about }));
      if (K.kernels) tiles.push(rowTile('need-kernels', { ...T.kernels, sub: T.kernels.sub, items: D.catalogue.host.kernels.map((/** @type {string} */ k) => { const Lg = D.scale.languages[k] ?? { word: k }; return { id: k, pic: picHtml(D, Lg.art, 'braces'), word: Lg.word, pop: T.kernels.sub, go: { sel: S.sel } }; }) }));
      else tiles.push(tile('need-kernels', { ...T.kernels, value: T.kernels.none, sub: T.kernels.noneSub }));
    }
    if (m.kind === 'sql') { const k = madeOf(S, D, m); tiles.push(tile('need-objects', { ...T.objects, value: fill(T.objects.value, { n: m.objects.length }), sub: fill(T.objects.sub, { made: k, n: m.objects.length }), tone: k === m.objects.length ? 'ok' : 'plain', pop: m.objects.join('\n') })); }
    if (m.kind === 'authored') {
      const a = S.authored[m.id];
      tiles.push(tile('need-declaration', a ? { ...T.declaration, value: short(a.digest ?? ''), sub: a.outcome, tone: 'ok', pop: a.digest ?? '' } : st === 'served' ? { ...T.declaration, value: m.declaration.id, sub: Sw.about, tone: 'ok' } : { ...T.declaration, value: T.declaration.none, sub: fill(T.declaration.noneSub, { after: m.after.join(', '), n: m.after.length }) }));
      if (a) tiles.push(tile('need-stored', { ...T.stored, value: m.declaration.id, sub: fill(T.stored.sub, { outcome: a.outcome, run: a.run }), tone: 'ok' }));
    }
    if (m.kind === 'own') tiles.push(tile('need-seen', { ...T.seen, value: fill(T.seen.value, { n: n.seen.length }), sub: fill(T.seen.sub, { consumer: inner(C) }), pop: n.seen.join('\n') }));
    if (m.kind === 'command' || m.kind === 'foundation') extra = fixturesOf(D, C, m);
    if (m.kind === 'authored' && a0(S, m)) extra += declarationSejOf(D, m);
    // What it makes, with its feature spec: where the spec and its SEJ disagree.
    const own = m.kind === 'command' ? S.sources?.[m.id] ?? newCommandOf(D, { template: m.template, id: m.id, target: targetOf(D, m) }).source : m.kind === 'authored' ? m.source : null;
    if (own?.feature) extra += specLinkOf(S, D, own.feature) + findingsHtmlOf(D, m, own);
    // A store or provider a capability's statements read: the specs that name it.
    if (m.kind === 'sql') extra += specsNaming(S, D, m.id).map((id) => specLinkOf(S, D, specOf(S, D, id))).join('');
    // The capability a command calls that the catalogue declares behind it, and the providers of its steps, each where it stands; and the
    // command run on its fixture once Run it is pressed (off the live catalogue: on it, nothing is simulated).
    const dec = m.kind === 'command' ? declBehind(D, m.id) : null;
    if (dec) {
      const Wd = W.declare, ds = declStatus(S, dec.id), Sd = Wd.status[ds];
      for (const p of declsBehind(D, m.id).filter((x) => x.providerOf)) { const Sp = Wd.status[declStatus(S, p.id)]; tiles.push(tile(`need-declared:${p.id}`, { word: Wd.providerTile, glyph: Sp.glyph, value: p.id, sub: Sp.word, tone: Sp.tone, pop: `${p.word}\n\n${Sp.about}` })); }
      tiles.push(tile('need-declared', { word: Wd.tile, glyph: Sd.glyph, value: dec.id, sub: Sd.word, tone: Sd.tone, pop: `${dec.word}\n\n${Sd.about}` }));
      if (S.ran?.id === dec.id && !D.liveCatalogue) extra += runBlockOf(S, D, dec);
      // A capability inspected once declared: where its feature spec and its expressions disagree.
      extra += specLinkOf(S, D, dec.source.feature);
      if (ds !== 'open') extra += findingsHtmlOf(D, dec);
    }
    if (m.kind === 'foundation' || m.kind === 'authored') extra += `<div class="fld cn-fx"><span>${esc(m.kind === 'foundation' ? (D.liveCatalogue ? W.editor.foundation.behavior : W.editor.foundation.addition) : W.editor.author.declaration)}</span>${codeOf(D.languages, m.kind === 'foundation' ? m.addition : wholeOf(m))}</div>`;
    // What it can do from here: make it, or open what makes it; and see it where the consumer shows it.
    if (m.kind === 'requirement') {
      const ids = m.where === 'estate' ? D.estate : activeOf(S)?.commands;
      for (const id of m.commands) {
        if (st !== 'unread' && ids?.includes(id) && m.where === 'catalogue') acts.push(btn('open:' + id, { open: id }, esc(id), 'act'));
      }
      extra += `<p class="ed-note">${esc(m.about)}</p>`;
    }
    else if (D.liveCatalogue && m.kind === 'foundation') {
      const F = W.editor.foundation, evidence = foundationEvidence(D, m);
      extra = comparisonOf(S, D, m, evidence) + inspectionOf(D, m) + '<p class="ed-note">' + esc(F.declare) + '</p>' + extra;
      if (loadable(m) && !evidence.served && D.active?.originals.has(m.commands[0]) && !S.publishing) {
        extra += '<label class="fld cn-fx"><span>' + esc(F.load) + '</span><input type="file" accept=".json,application/json" data-fixture-list="' +
          esc(m.id) + '"><small>' + esc(F.loadAbout) + '</small></label>';
      }
      for (const id of m.commands) {
        const owner = C.commandConsumer ? D.consumers[C.commandConsumer] : C;
        const target = makeOf(owner, id);
        // A direct provider route has an active declaration but no template
        // for calling a capability. An older catalogue cannot author it.
        if (!target && !S.E.commands.some((/** @type {any} */ x) => x.id === id && live(x))) {
          acts.push('<span class="ed-note">' + esc(id + ' · ' + W.status.unread.word) + '</span>');
          continue;
        }
        const status = statusOf(S, D, target ?? { id, kind: 'command' });
        const go = S.E.commands.some((/** @type {any} */ x) => x.id === id && live(x)) ? { open: id }
          : owner !== C ? { consumer: owner.id, sel: 'need:' + target.meets[0] }
            : status === 'open' ? { make: id } : { sel: 'need:' + target.meets[0] };
        acts.push(btn('declare:' + id, go, '<span>' + esc(id + ' · ' + W.status[status].word) + '</span>', 'act'));
      }
    }
    else if (all.length > 1) {
      // Several capabilities meet it: each where it stands, opened where the catalogue has it and made where it doesn't.
      for (const x of all) { const sx = statusOf(S, D, x); acts.push(btn(`declare:${x.id}`, sx === 'open' || sx === 'unread' ? { make: x.id } : { open: x.id }, `<span>${esc(`${x.id} · ${W.status[sx].word}`)}</span>`, `act${x === m && st === 'open' ? ' primary' : ''}`)); }
    }
    else if (m.kind === 'declared' && (st === 'open' || st === 'unread')) acts.push(act(D, 'ready', { ready: 'view' }, { primary: true }));
    else if (st === 'open' && m.kind === 'authored') acts.push(act(D, 'author', { make: m.id }, { primary: true, off: !m.after.every((/** @type {string} */ id) => statusOf(S, D, makeOf(C, id)) === 'served') }));
    else if (st === 'open') acts.push(act(D, 'make', { make: m.id }, { primary: true }));
    else if (catalogued(m)) acts.push(act(D, 'open', { open: m.id }));
    else if (m.kind === 'foundation' && st !== 'staged') { const g = [...S.gens].reverse().find((/** @type {any} */ x) => (x.foundations ?? []).includes(m.id)); if (g) acts.push(act(D, 'gen', { show: `gen:${g.id}` })); }
    else if (m.kind === 'foundation') acts.push(act(D, 'open', { panel: 'changes' }));
    else if (m.kind === 'sql') acts.push(act(D, 'open', { sql: m.db }));
    if (dec) {
      if (!D.liveCatalogue) acts.push(act(D, 'run', { run: dec.id }, { primary: declStatus(S, dec.id) === 'served' }));
      const next = declNext(S, D, m.id);
      if (next) acts.push(act(D, 'declare', { declare: next.id }, { primary: !!S.ran }));
    }
    if (n.seen.length || used.length) acts.push(visit(D, C));
  } else {
    const F = consumerFacts(S, D, C), active = activeOf(S) ?? null;
    head = headOf({ glyph: C.glyph, title: C.word, sub: fill(W.overview.sub, F), tone: F.ready === F.cases ? 'green' : 'blue' });
    tiles.push(tile('cn-cases', { ...T.cases, value: fill(T.cases.value, { ready: F.ready, n: F.cases }), sub: T.cases.sub, tone: F.ready === F.cases ? 'ok' : 'warn', pop: C.cases.map((/** @type {any} */ x) => `${caseFacts(S, D, C, x.id).ready ? W.ready.word : fill(W.waiting.word, { n: caseFacts(S, D, C, x.id).open })} · ${x.title}`).join('\n') }));
    for (const l of C.lanes) {
      const list = C.needs.filter((/** @type {any} */ x) => makeFor(C, x.id)?.kind === l.id);
      const by = (/** @type {string} */ s) => list.filter((/** @type {any} */ x) => needStatus(S, D, C, x.id) === s).length, served = list.filter((/** @type {any} */ x) => met(needStatus(S, D, C, x.id))).length;
      const first = list.find((/** @type {any} */ x) => needStatus(S, D, C, x.id) === 'open');
      tiles.push(tile(`cn-lane-${l.id}`, { word: l.word, glyph: l.glyph, value: fill(T.lane.value, { served, n: list.length }), sub: fill(T.lane.sub, { staged: by('staged') + by('published'), open: by('open') }), tone: served === list.length ? 'ok' : 'plain', pop: l.about, go: first ? { sel: `need:${first.id}` } : undefined }));
    }
    // Repair across the estate, over the capabilities its needs are made of.
    tiles.push(tile('cn-repairs', { word: D.engine.surface.agent.repair.estate, glyph: 'sparkle', value: D.surface.consumer.repairs, go: { repair: { estate: true } } }));
    tiles.push(tile('cn-design', { ...T.design, value: fill(T.design.value, { address: placeOf(C) ?? C.place }), sub: T.design.sub, pop: C.about }));
    const U = W.status.unread;
    tiles.push(tile('cn-active', active ? { ...T.active, value: active.id, sub: active.digest, go: { show: `gen:${active.id}` } } : { ...T.active, value: U.word, sub: fill(U.about, { read: W.reads.active }) }));
    tiles.push(rowTile('cn-row', { word: W.cases.word, glyph: W.cases.glyph, items: C.cases.map((/** @type {any} */ x) => { const f = caseFacts(S, D, C, x.id); return { id: x.id, pic: icon(f.ready ? W.ready.glyph : W.waiting.glyph, f.ready ? 'tone-ok' : 'tone-warn'), word: x.title, pop: fill(W.met, f), tone: f.ready ? 'ok' : 'warn', go: { sel: `case:${x.id}` } }; }), sub: C.every.about }));
  }
  const ed = S.editor ? consumerEditorOf(S, D, C) : '';
  return `<section class="lens" aria-label="${esc(D.surface.lens.aria)}">${head}<div class="tiles">${tiles.join('')}</div>${extra ? `<div class="cn-extra">${extra}</div>` : ''}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${ed}</section>`;
}

/** The editor's foot. @param {any} D @param {string} word @param {boolean} off */
const foot = (D, word, off) => `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editors.cancel)}</span>`, 'act ghost')}${btn('ok', { commit: true }, `${icon('check')}<span>${esc(word)}</span>`, 'act primary', off)}</div>`;

/** The editor open on a consumer's need: the New command editor filled from its make, with its fixtures; a foundation; or an authoring. @param {any} S @param {any} D @param {any} C */
function consumerEditorOf(S, D, C) {
  if (S.editor.declare) return declareEditorOf(S, D);
  const W = D.surface.consumer.editor, m = makeOf(C, S.editor.make);
  if (!m) return editorOf(S, D);
  if (m.kind === 'command') return editorOf(S, D, { html: `${fixturesOf(D, C, m, S)}<p class="ed-note">${icon('info')}${esc(fill(W.made, { n: m.fixtures.length }))}</p>`, off: !madeFixtures(D, m, S.form ?? {}) });
  if (m.kind === 'foundation') {
    if (D.liveCatalogue) return '';
    const F = W.foundation, K = C.contracts[m.contract], n = S.E.commands.filter(live).length;
    const kernels = K.kernels ? D.catalogue.host.kernels.map((/** @type {string} */ k) => { const Lg = D.scale.languages[k] ?? { word: k }; return `<span class="cn-k" title="${esc(Lg.word)}">${picHtml(D, Lg.art, 'braces')}</span>`; }).join('') : '';
    return `<div class="editor" data-editor="foundation"><h3>${icon(K.glyph)}${esc(fill(F.title, { word: m.word, contract: K.word }))}</h3><p class="ed-note">${esc(m.about)}</p><p class="ed-note">${esc(F.note)}</p><div class="fld"><span>${esc(F.addition)}</span>${codeOf(D.languages, m.addition)}</div>`
      + `<div class="fld"><span>${esc(F.proves)}</span><ul class="cn-proves"><li>${icon('check-circle', 'tone-ok')}<span>${esc(fill(F.compiles, { n }))}</span></li><li>${icon(K.kernels ? 'check-circle' : 'loop', 'tone-ok')}<span>${esc(K.kernels ? F.kernels : F.turn)}</span>${kernels}</li></ul></div>`
      + `${fixturesOf(D, C, m)}<p class="ed-note">${icon('info')}${esc(F.simulated)}</p>${foot(D, F.ok, false)}</div>`;
  }
  const A = W.author;
  return `<div class="editor" data-editor="author"><h3>${icon('compose')}${esc(fill(A.title, m))}</h3><p class="ed-note">${esc(m.about)}</p><p class="ed-note">${esc(A.note)}</p>${specHtmlOf(D, m.source?.feature)}<div class="fld"><span>${esc(A.declaration)}</span>${codeOf(D.languages, wholeOf(m))}</div>${declarationSejOf(D, m)}${foot(D, A.ok, false)}</div>`;
}

/** The declaration an authored make is, whole: its SEJ read from its source (data/sej), where it is kept once. @param {any} m */
const wholeOf = (m) => ({ ...m.declaration, sej: m.source });
/** What authoring it whole writes, by the one SEJ engine's strip: every expression, what it puts on the circuit, worked out on its example. @param {any} D @param {any} m */
const declarationSejOf = (D, m) => `<div class="fld sej" data-sej>${stripsOf(D, {}, { [m.id]: m.source })}</div>`;

// ------------------------------------------------------------------ popups

/** The popup a use case or a need opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function consumerPopupOf(S, D, t) {
  const C = consumerOf(S, D), W = D.surface.consumer, P = W.popup;
  const { kind, key } = partOf(t);
  /** @type {[string, string][]} */
  let rows = [];
  let title = key ?? '', g = C.glyph;
  const x = kind === 'case' ? caseOf(C, key) : null, n = kind === 'need' ? needOf(C, key) : null;
  if (x) { const f = caseFacts(S, D, C, x.id); title = x.title; g = f.ready ? W.ready.glyph : W.waiting.glyph; rows = [[P.case, `${fill(W.steps, { n: x.beats.length })} · ${x.chapters.join(', ')}`], [P.needs, fill(W.met, f)], [P.ready, f.ready ? W.tiles.readiness.yes : fill(W.tiles.readiness.noSub, { n: f.open })]]; }
  else if (n) { const m = makeFor(C, n.id), st = needStatus(S, D, C, n.id); title = n.word; g = W.status[st].glyph; rows = [[P.status, W.status[st].word], [P.how, howOf(D, C, m)], [P.used, usedBy(C, n.id).map((u) => u.short).join(', ') || '—']]; }
  return `<b>${icon(g)}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(cut(b, 600, 10))}</dd>`).join('')}</dl><em>${esc(P.open)}</em>`;
}

// ------------------------------------------------------------------ the authoring run

/**
 * What the page admits when Author it is pressed: the make's authoring command, with the declaration whole at the input's root and no expected
 * digest, as its template's request takes it: the live command's own form, without the reference to where its SEJ is kept here (the source
 * is drawn beside it, never sent). @param {any} m
 */
export const authorRequestOf = (m) => { const { sej: _kept, ...declaration } = m.declaration; return { command: m.by, request: { declaration, expectedDigest: null } }; };

/**
 * What an authoring run answered, by the template its command was made from: ok on a success variant, with the digest the estate stored; else
 * the variant or the code, and why (the command's why where it is not published).
 * @param {any} D @param {any} C @param {any} m @param {{ ok?: boolean, run?: string | null, answer?: any, code?: string | null, absent?: boolean }} ran
 */
export function authoredOf(D, C, m, ran) {
  const tpl = D.kinds.templates.find((/** @type {any} */ t) => t.id === makeOf(C, m.by)?.template);
  const success = (tpl?.circuit.then.variants ?? []).filter((/** @type {any} */ v) => v.classification === 'success').map((/** @type {any} */ v) => v.id);
  const outcome = ran.answer?.status ?? null;
  if (outcome && success.includes(outcome)) return { ok: true, outcome, digest: ran.answer.digest ?? null, by: m.by, run: ran.run ?? null };
  const why = ran.absent ? D.commands.commands.find((/** @type {any} */ c) => c.id === m.by)?.why ?? '' : '';
  return { ok: false, outcome, code: ran.code ?? null, by: m.by, run: ran.run ?? null, why };
}

/** The lookup cannot supply its own control. Compare with an independently
 * paged selection and receipt from the same scope, or leave it unverified.
 * @param {any} key @param {any} body @param {any} independent @param {number} generation
 */
export function providerDecision(key, body, independent, generation) {
  const pending = 'verdict';
  if (body?.status !== 'READ' || !independent || !['DECLARED','ABSENT'].includes(body.reported)) return pending;
  const { scope, pages, receipt, known, references } = independent;
  const identity = (/** @type {any} */ item) => [item?.kind,item?.namespace,item?.id].join('\0');
  const requested = {kind:'PROVIDER', namespace:key.namespace, id:key.id};
  const digest = (/** @type {any} */ value) => typeof value === 'string' && /^sha256:[a-f0-9]{64}$/.test(value);
  if (body.providerId !== key.id || identity(body.returned) !== identity(requested) ||
      identity(body.requested) !== identity(requested) || !generation || scope?.generation !== generation ||
      ![body.scope,receipt?.scope,known?.scope].every(s => s && ['generation','environment','access','snapshot'].every(k=>scope[k] && scope[k] === s[k])) ||
      ![body.scope.readAt,scope.readAt,known.scope.readAt].every(t=>Date.parse(t) >= Date.parse(receipt.recorded)) ||
      !Array.isArray(pages) || !pages.length || !Array.isArray(references)) return pending;
  const entries = [];
  for (const [i,page] of pages.entries()) {
    if (page?.n !== i+1 || page.more !== (i+1 < pages.length) || !Array.isArray(page.entries)) return pending;
    for (const e of page.entries) {
      if (![e?.kind,e?.namespace,e?.id].every(x=>typeof x==='string' && x && !x.includes('\0')) || !digest(e.digest)) return pending;
      entries.push({kind:e.kind,namespace:e.namespace,id:e.id,digest:e.digest});
    }
  }
  const selected = new Map(entries.map(e=>[identity(e),e.digest]));
  if (selected.size !== entries.length || entries.length !== receipt.count ||
      wireDigest(entries.sort((a,b)=>identity(a) < identity(b) ? -1 : 1)) !== receipt.digest) return pending;
  if (known.status !== 'READ' || known.reported !== 'DECLARED' || known.key?.kind !== 'PROVIDER' ||
      known.key.namespace !== key.namespace || known.key.id === key.id || !digest(known.digest) ||
      selected.get(identity(known.key)) !== known.digest) return pending;
  const actual = selected.get(identity(requested));
  if (body.reported === 'ABSENT' ? !!actual : !actual || actual !== body.definitionDigest) return 'conflict';
  if (!['PORT','BINDING','PROFILE','DEPENDENCY','ARTIFACT'].every(kind => references.some(r=>r?.kind===kind && r.checked===true))) return pending;
  if (references.some(r=>r?.missing === true)) return 'conflict';
  return actual ? 'declared' : 'absent';
}
