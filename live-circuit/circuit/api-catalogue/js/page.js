// @ts-check
/**
 * The API catalogue (/circuit/api-catalogue), the same in the browser and the desktop app, inside the one shell (shell.js). It is the API
 * catalogue maintenance design's page controller (prototype.js) adopted as the platform's own: it draws each state with js/app.js and sends
 * every click, keystroke and key to the one step, adding the camera over the drawing (workbench/js/camera.js), the popup a part opens on
 * hover or focus, and morph (workbench/js/morph.js). It stands framed: the shell draws the brand, the theme and the trail; the catalogue
 * keeps its toolbar.
 *
 * It mounts the shell, then reads through the published reads alone: publish-host-capabilities' retained runs and each run's output, the
 * receipts the catalogue's generations and pointer are read from (js/catalogue-of.js), newest first, older ones on demand; and the
 * estate's catalogue, for the capabilities a new command may call. Behind the page, two at a time and drawn as each arrives: the host
 * (js/host-of.js), from the hosted-execution profile it publishes, the newest completed publisher run's events and the newest completed
 * verify-capability-evolution run's receipt and run; and the catalogue's own circuits, from the estate where it lists them, else from the
 * events of the newest completed run that carries each (js/run-circuit-of.js). The active read supplies every document and route.
 * Opening and Read again list by index. Only Publish, Activate and Roll back admit publish-host-capabilities.
 * The open command and the part are in the address (open, sel); the change set is kept in
 * the tab's session storage (sfx.api-catalogue.changes).
 *
 * The Lifecycle (view=lifecycle, js/lifecycle.js drawn by js/lifecycle-draw.js) is a tab of its own: the part open is in the address (sel),
 * and a run it names (run) is read through the run output read, held to the lifecycle run contract and opened at its end. Standings are
 * read from the estate's catalogue and the active generation the page already reads. Run it admits capability-lifecycle on the person's
 * word, only where a published read serves it; otherwise it says it is not available yet, with what it calls for. The dock on it is the
 * shell's, reading the Lifecycle's world (js/dock.js).
 *
 * Below the catalogue, the engineering it runs on (js/areas.js), each area drawn from the reads data/commands.json names, read behind the
 * page one at a time after the host and the circuits (js/engineering-of.js): what a read does not answer is drawn as its absence, its
 * command and why. Opening an object reads it whole. Only the person's word admits a run (js/engineering-runs.js): Preflight or Plan, Apply
 * and Store admit the command each step names, followed to its answer, which the step folds in; a command not published says so and the
 * change stays staged. A credential's value is sent only to a command a published read names as served, and is kept nowhere. The area open
 * is in the address (area); the staged engineering changes are kept in the tab's session storage (sfx.api-catalogue.engineering).
 *
 * Google Cloud (js/gcp.js, drawn by js/gcp-draw.js) is a tab of its own (area=gcp), drawn from read-gcp-platform's answer and drawn as its
 * absence until it answers. A tier's Plan admits the command its steps name (plan-gke-workload, or plan-infrastructure-change for a
 * provisioning tier) with each setting that changes; Apply admits its apply by the plan's SHA-256, and the platform is read again after it;
 * Run the load test admits run-declared-load-test. Each answer is folded in as the command says it; the design's simulation is never run here.
 * Its estimate (area=estimate, js/bill.js drawn by js/estimate-draw.js) is computed in the page from scale.json's bill: choosing admits
 * nothing. Once the active catalogue serves scale.json bill.reads.capability, opening it reads read-gcp-sku-prices once, behind the page
 * (js/engineering-of.js pricesOf), and every price with a SKU is the Cloud Billing Catalog's; a read that answers no 200 is said, and every
 * price stays as the bill declares it.
 *
 * The consumers (consumer=<id>, js/consumer.js, data/consumers) are drawn from what is read already: the active catalogue, the databases'
 * inventories and the estate's catalogue; a need whose read has not answered is not read yet. Making a need is the page's own way: New
 * command, the declarations that provide a foundation, a store opened in SQL and
 * run with F5, and Author it, which admits the authoring command its make names on the person's word, folds its answer in and reads the
 * estate's catalogue again.
 *
 * SQL (js/sql.js, drawn by js/sql-draw.js) is one click from anywhere, laid out as SSMS is, and stands in the address (view=sql, db for the
 * identity database). Its Object Explorer draws each database's inventory read; clicking an object reads it whole (read-estate-sql-object)
 * into its tab, and Refresh reads the inventories again. F5, Ctrl+E, Alt+X or Execute admits execute-estate-sql on the person's word with what
 * the tab holds, or what is selected in it, in its batches: Execute becomes the red square, the tab spins and the status bar's clock runs on
 * the page's clock (look.json `sql.tickMs`) until the answer is drawn under the editor. The square, Alt+Break or closing the running tab
 * admits cancel-estate-sql with the run's ID; Parse sends nothing, as execute-estate-sql does not compile without running yet; Record
 * what's installed admits record-estate-sql-object. A command not published says so on its message, and nothing changes. Its keys are
 * kinds.json `sql.commands`, chords too (a chord begins only with the focus in SQL, so Ctrl+K stays the shell's palette elsewhere); its
 * splitters and a grid's column edges are dragged; a grid's cells are selected by click, drag, Shift, Ctrl and the keys; a right-click
 * opens the menu a part names; tabs are dragged to reorder and closed by a middle click; an object is dragged into the editor as its name;
 * Ctrl+wheel zooms. What a command asks of the page (`fx`: the clipboard, a download, a file to open, an edit through the text box's own
 * undo, a selection, a focus) is done here, and the layout a person leaves is kept in the browser (sfx.api-catalogue.sql-ui).
 */
import { mountShell, theme } from '../../shell.js';
import { bindAttempts } from '../../verification/js/attempts.js';
import { readEventStream } from '../../observe-panel.js';
import { commandEngine, commandObserver, linkCommands } from '../../workbench/js/live-command.js';
import { retainedRows } from '../../estate-runs.mjs';
import { W } from '../../workbench/js/data.js';
import { fill } from '../../sej/js/model.js';
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from '../../workbench/js/camera.js';
import { morph } from '../../workbench/js/morph.js';
import { paced, catalogueRead, circuitRead, eventsRead as everyEvent } from '../../workbench/js/reads.js';
import { circuitOf } from '../../workbench/js/circuit-of.js';
import { started } from '../../workbench/js/runs.js';
import { A, SEJ, contracts, registry } from './data.js';
import { retainedReview, readerData, readerView, readerStart, readerStep } from './reader-review.js';
import { W as readerWords } from '../../agent/js/data.js';
import { catalogueOf, PUBLISHER, publisherAdmission, publisherHistory } from './catalogue-of.js';
import { ACTIVE, INDEX, catalogueIndex, verifiedActiveRead, confirmedMove, withActive, publicationOf, publicationBasis, publicationRequest, published, savedChanges, restoreChanges, changedBy, isWhole, stateOfPicks, takesSets } from './publication.js';
import { hostOf } from './host-of.js';
import { runCircuitOf } from './run-circuit-of.js';
import { initial, step, view, popupOf, publishingD, readyD } from './app.js';
import { draftsOfChanges, liveCommandOf, livePublishing, measuredRunsOf, readsMoreHistory, storeOf } from './publishing-of.js';
import { activationUnread, liveReadiness, liveReadinessState, readinessData } from './readiness-of.js';
import { publishesHere, runRequestOf, runsHere, strayOf, takenOf } from './readiness.js';
import { pickedOf } from './publishing.js';
import { activeOf, commandOf as capabilityOf, catalogueOf as catalogueState, generationsOf, genId, genOf, moveBlock, neededOf } from './model.js';
import { authoredOf, authorRequestOf, consumerOf, makeFor, makeOf } from './consumer.js';
import { priceReadOf } from './bill.js';
import { partOf } from './lens.js';
import { areaOf, draftOfEditor } from './areas.js';
import { changeOf } from './engineering.js';
import { cancelRequestOf, cmdOf, enabledOf, execRequestOf, runningOf, tabOf, uiOf } from '../../sql/sql.js';
import { widthsOf } from '../../sql/sql-grid.js';
import { posOf } from '../../sql/sql-text.js';
import { areaIdsOf, engineeringParts, commandOf, objectLoaded, pricesOf, pricesPathOf, readsOf, routeOf, runByOf } from './engineering-of.js';
import { admissionOf as engAdmissionOf, loadRequestOf, publishedOf, ranOf, requestOf } from './engineering-runs.js';
import { scaleChange } from './gcp.js';
import { resizable } from '../../sej/js/splitter.js';
import { isVault, keptEditsOf, requestOf as vaultRequestOf, usesReadOf } from './vault.js';
import { dockHtmlOf } from './dock.js';
import { declOf } from './declare.js';
import { admissionOf as capAdmissionOf } from '../../workbench/js/runs.js';
import { problems } from '../../contract-check.js';
import { evidenceOf, main as lcMain, useOf as lcUseOf } from './lifecycle.js';
import { connect as lcConnect } from './lifecycle-fold.js';

const KEPT = 'sfx.api-catalogue.changes';
const KEPT_ENG = 'sfx.api-catalogue.engineering';
const KEPT_DOCK = 'sfx.api-catalogue.repairs';
/** SQL's layout as the person left it, on this device: its windows, their sizes, its zooms, how results show (never full screen). */
const KEPT_UI = 'sfx.api-catalogue.sql-ui';
const keptUi = (() => { try { return JSON.parse(localStorage.getItem(KEPT_UI) ?? 'null') ?? undefined; } catch { return undefined; } })();
const P = A.surface.catalogue.page;
const R = A.surface.engineering.runs;
const ADDRESS = '/circuit/api-catalogue';

// ------------------------------------------------------------------ the shell, then the page's frame, before any read

// The repair agent's dock is the shell's panel `agent`: the body it hands the page as it opens is drawn once the page stands (js/dock.js).
let dockBody = /** @type {HTMLElement | null} */ (null);
let docked = () => {};
const shell = mountShell({ place: 'api-catalogue', subject: null, reload: () => location.reload(), dock: (/** @type {HTMLElement | null} */ body) => { dockBody = body; docked(); } });
const surface = document.createElement('div');
surface.className = 'wb-surface';
surface.innerHTML = '<div class="app" aria-busy="true"></div><div class="pop-float" role="tooltip" hidden></div>';
shell.page.append(surface);
bindAttempts(shell);
document.getElementById('catalogue-start')?.remove();
const dockSurface = document.createElement('div');
dockSurface.className = 'wb-surface wb-dock';
theme.follow((/** @type {string} */ t) => { surface.dataset.theme = t; dockSurface.dataset.theme = t; });
const app = /** @type {HTMLElement} */ (surface.querySelector('.app'));
const popEl = /** @type {HTMLElement} */ (surface.querySelector('.pop-float'));
const said = (/** @type {string} */ words) => { app.innerHTML = `<p class="wb-said" role="status">${words.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}</p>`; };
// The emblems a circuit draws, as Maintenance draws them (the console's registry).
const emblems = {};
const consoleRegistry = fetch('/circuit/console/registry.json').then((r) => r.json()).then(registry => {
  Object.assign(emblems, registry.emblems);
  return registry;
}).catch(() => null);
/** The console's platforms (its words' platforms, each with the platform IDs it binds): the kind of port a step of a circuit drawn from a run is. */
let platformsRead = /** @type {Promise<Record<string, any>> | null} */ (null);
const platforms = () => (platformsRead ??= (async () => {
  const file = (await consoleRegistry)?.documents?.find((/** @type {any} */ d) => d.as === 'words')?.file;
  return file ? fetch(`/circuit/console/${file}`).then((r) => r.json()).then((w) => w.platforms ?? {}, () => ({})) : {};
})());

// ------------------------------------------------------------------ reads

/** @param {string} path @param {any} [init] */
async function call(path, init = {}) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', ...init, headers: { accept: 'application/json', ...init.headers } });
  let body = null;
  try { body = await r.json(); } catch { /* a body that is no JSON says nothing more than its status */ }
  return { status: r.status, body, code: body?.code ?? body?.error?.code ?? (typeof body?.error === 'string' ? body.error : null) };
}
/** @param {string} path */
const fetched = async (path) => { const r = await call(path); if (r.status !== 200) throw Object.assign(new Error(`${path} answered ${r.status}${r.code ? ` ${r.code}` : ''}`), { status: r.status, body: r.body }); return r.body; };
const read = paced(fetched, 2);
/** @param {string} path @param {(kind: string, event: any) => void} on @param {AbortSignal} signal */
const stream = async (path, on, signal) => readEventStream(await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal }), on);
/** Share the history and measurement queries within one refresh. @type {Map<string, Promise<any>>} */
const outputs = new Map();
/** @param {string} runId */
function receiptRead(runId) {
  if (!outputs.has(runId)) outputs.set(runId, read(`/workspace/runs/${encodeURIComponent(runId)}/output`)
    .then((b) => ({ runId, output: b?.output ?? b }), () => ({ runId, output: null })));
  return /** @type {Promise<any>} */ (outputs.get(runId));
}

/** The newest completed run of a capability, as its retained runs list it, read once; null where none is. @type {Map<string, Promise<any>>} */
const newest = new Map();
const newestRun = (/** @type {string} */ cap) => {
  if (!newest.has(cap)) newest.set(cap, read(`/workspace/retained-runs?${new URLSearchParams({ limit: '200', capabilityId: cap })}`)
    .then((b) => (retainedRows(b) ?? []).sort((x, y) => String(y.startedAt ?? '').localeCompare(String(x.startedAt ?? ''))).find((r) => r.state === 'completed') ?? null, () => null));
  return /** @type {Promise<any>} */ (newest.get(cap));
};
/** A run's events, every page in cursor order, read once; null where they cannot be read. @type {Map<string, Promise<any[] | null>>} */
const events = new Map();
const eventsRead = (/** @type {string} */ runId) => {
  if (!events.has(runId)) events.set(runId, everyEvent(read, runId).catch(() => null));
  return /** @type {Promise<any[] | null>} */ (events.get(runId));
};

/** The receipts read so far, newest first. @type {{ runId: string, output: any }[]} */
let receipts = [];
/** The receipts of the runs publishing.json `measured` names, read by their IDs. @type {{ runId: string, output: any }[]} */
let measured = [];
/** What the page measured of its own reads of the active catalogue, and of its opening (CAT-PAGES, CAT-SLO-PAGE): never the design's. */
const seen = { reads: /** @type {{ ms: number, what: string, key: number, bytes: number, n?: number }[]} */ ([]), pages: /** @type {{ ms: number }[]} */ ([]) };
/** What is read of the host behind the catalogue (js/host-of.js): the profile, the newest completed publisher run's events, the evolution proof. */
let hostRead = /** @type {{ profile: any, events: any[] | null, proof: { output: any, run: any } | null }} */ ({ profile: null, events: null, proof: null });
/** The capabilities the estate lists, or null where its catalogue could not be read. @type {string[] | null} */
let listed = null;
/** The catalogue from every receipt read, with the host read behind it. */
const catalogueNow = () => withActive(hostOf(catalogueOf(A.catalogue, receipts), hostRead), D?.active ?? D?.index, receipts);
async function readActive() {
  try {
    const body = await read.first(ACTIVE);
    if (body?.code && !body.manifest) return { active: null, readFailure: body.code };
    return { active: await verifiedActiveRead(body, new Date().toISOString()), readFailure: null };
  } catch (error) {
    const e = /** @type {any} */ (error);
    return { active: null, readFailure: e.body?.error?.code ?? e.body?.code ?? (e.status ? `HTTP_${e.status}` : e.message === 'HOST_CATALOG_INCOMPLETE' ? e.message : 'HOST_CATALOG_UNAVAILABLE') };
  }
}
/** @type {any} */
let D;
/** @type {any} */
let S;
/** What the engineering reads answered, by path, and the objects opened (each read whole). @type {Record<string, any>} */
const answers = {};
const opened = { sources: /** @type {Record<string, any>} */ ({}), runBy: /** @type {Record<string, [string, string][]>} */ ({}) };
/** The engineering again from every answer read, keeping where the person stands and what they staged. */
function restateEngineering() {
  Object.assign(D, engineeringParts(A, answers, opened));
  if (S && S.X.active == null && D.engineering.releases.serving != null) S = { ...S, X: { ...S.X, active: D.engineering.releases.serving } };
  if (S && S.view !== 'publish') render({ glide: false });
  void readPrices();
}

/**
 * Google's prices, read once, behind the page, when the estimate is open and the active catalogue serves the command that prices with them:
 * read-gcp-sku-prices for the platform's region, the bill's currency and each service its prices name. Its answer, or its absence, is D.prices.
 */
let pricing = false;
async function readPrices() {
  if (pricing || D.prices !== undefined || !D.platform || !S || S.view !== 'area' || areaOf(D, S.area)?.kind !== 'estimate' || !priceReadOf(S, D).served) return;
  pricing = true;
  render({ glide: false });
  const r = await call(pricesPathOf(A, D.platform)).catch(() => ({ status: 0, body: null, code: 'NETWORK' }));
  D.prices = pricesOf(A, r);
  pricing = false;
  render({ glide: false });
}
/** One engineering read: the estate's record every page of it, by its cursor. @param {string} path */
async function readWhole(path) {
  let a = await call(path).catch(() => ({ status: 0, body: null, code: 'NETWORK' }));
  for (let page = 0; a.status === 200 && a.body?.next && page < 200; page += 1) {
    const more = await call(`${path}?${new URLSearchParams({ after: a.body.next })}`).catch(() => null);
    if (more?.status !== 200) break;
    a = { ...a, body: { ...a.body, changes: [...a.body.changes, ...more.body.changes], next: more.body.next } };
  }
  return a;
}
/** Each engineering read, one at a time. @param {(r: { id: string }) => boolean} [which] */
async function readEngineering(which = () => true) {
  for (const r of readsOf(A).filter(which)) {
    answers[r.path] = await readWhole(r.path);
    restateEngineering();
  }
}
/** The reads SQL's Object Explorer and History are drawn from (the inventories and the record), read again: Refresh. */
const sqlReads = (/** @type {{ id: string }} */ r) => A.kinds.areas.order.some((/** @type {string} */ a) => A.kinds.areas[a].kind === 'sql' && (A.kinds.areas[a].reads ?? []).includes(r.id));
/** An object opened, read whole once: its source, what it uses and is used by, and the steps that run it. @param {string} key db:schema.name */
const reading = new Set();
async function openObject(key) {
  if (S.X.src[key] || D.sources[key] || reading.has(key)) return;
  reading.add(key);
  const db = key.slice(0, key.indexOf(':')), full = key.slice(key.indexOf(':') + 1), id = 'read-estate-sql-object';
  const r = await call(routeOf(A, id, { database: db, object: full })).catch(() => ({ status: 0, body: null, code: 'NETWORK' }));
  const loaded = r.status === 200 ? objectLoaded(key, r.body) : null;
  if (loaded) { opened.sources[key] = loaded; opened.runBy[full] = runByOf(r.body); Object.assign(D, engineeringParts(A, answers, opened)); }
  reading.delete(key);
  S = step(S, { loaded: loaded ?? { key, error: fill(R.unreadSource, { command: id, code: r.code ?? `HTTP_${r.status}`, why: commandOf(A, id)?.why ?? '' }) } }, D);
  render({ glide: false });
}

/** The publisher's retained runs, as the history read listed them. @type {any[]} */
let historyRows = [];
/** When the active catalogue was read. */
let activeAt = new Date().toISOString();
/**
 * The catalogue's store as the Publishing view reads it (js/publishing-of.js): the active read, the publisher's receipts read so far and the
 * person's change set, or what is not read yet; the view's state kept over it. The Readiness view stands on the same store, with what it
 * verifies projected onto it (js/readiness-of.js).
 */
function storeNow() {
  D.ready = null;
  if (!['publish', 'ready'].includes(S?.view)) { D.store = null; return; }
  let staged = { drafts: /** @type {any[]} */ ([]), carried: /** @type {any[]} */ ([]) };
  if (D.active && S?.changes.length) try { staged = draftsOfChanges(publicationOf(S, D), D.active, S.E.circuits); } catch { /* a change set the catalogue refuses has no draft: the Catalogue view says why */ }
  if (D.active && setsTaken()) staged = { ...staged, sending: sendingOf() };
  const source = D.active ?? D.index;
  const r = source ? storeOf(source, historyRows, receipts, staged, activeAt, { ids: measuredRunsOf(D.publishing), receipts: measured }) : { need: D.readFailure ?? null };
  D.store = r.store ?? null;
  D.storeFailure = r.need ?? null;
  if (S.view === 'ready') {
    if (D.store && readyDocs) D.ready = liveReadiness(publishingD(D), readyDocs, receipts);
    S = { ...S, Y: D.ready ? liveReadinessState(readyD(D), S.Y) : null };
    return;
  }
  S = { ...S, P: D.store ? livePublishing(publishingD(D), S.P ?? undefined, seen) : null };
}

/** Whether the publisher takes any number of changes at once, by the newest receipt read for the active catalogue. */
const setsTaken = () => !!D.active && takesSets(publicationBasis(receipts), { catalogDigest: D.active.catalogDigest, previousCatalogDigest: D.active.manifest.previousCatalogDigest });

/** What Publish sends for a change set, or for what is picked of it in Publishing: the candidate whole, kept here to check the receipt
 *  against, and the request. Throws what the catalogue refuses it for. @param {any[]} [picked] */
function publicationFor(picked) {
  const T = picked ? stateOfPicks(S, D, picked) : S, full = publicationOf(T, D);
  return { full, wire: publicationRequest(full, D.active, T.changes, publicationBasis(receipts)) };
}

/** The request drawn in Publishing is the one that would be sent, worked out once for what is picked. */
function sendingOf() {
  let of = '', /** @type {any} */ request = null;
  return (/** @type {any[]} */ picked) => {
    const key = JSON.stringify(picked.map((x) => [x.key, x.document?.digest, x.route]));
    if (key !== of) { of = key; try { const { wire } = publicationFor(picked); request = wire.contract ? wire : null; } catch { request = null; } }
    return request;
  };
}

/** What the Readiness view verifies, read when it is first opened and kept; a failure is said, and Read again reads it again. @type {any} */
let readyDocs = null;
let readingReady = false;
async function readReady() {
  if (readyDocs || readingReady) return;
  readingReady = true;
  D.readyFailure = null;
  try { readyDocs = await readinessData(registry, contracts); } catch (e) { D.readyFailure = /** @type {Error} */ (e).message.split('\n')[0]; console.error(e); }
  readingReady = false;
  if (S?.view !== 'ready') return;
  storeNow();
  render({ glide: false });
  if (needsHistory()) void loadHistory();
}

/** Build the Publishing or Readiness projection on entry, including any edits made since leaving it. */
function enterView() {
  storeNow();
  if (S.view === 'publish') void readMeasured(historyRows);
  if (S.view === 'ready') void readReady();
}

/** Replace the command projection only when its source or the host changes. A null draft explicitly discards it.
 * @param {any} [staged] */
function restate(staged = savedChanges(S)) {
  D.catalogue = catalogueNow();
  const fresh = catalogueState({ ...D, circuits: { ...D.circuits, ...D.active?.circuits } });
  const base = { ...S, gens: fresh.gens, pointer: fresh.pointer, E: fresh.E, changes: [], basis: null };
  S = restoreChanges(base, staged);
  if (S.view === 'circuit' && !S.E.circuits[S.cap]) S = { ...S, view: 'catalogue', cap: null, sel: null };
  storeNow();
  render({ glide: false });
}

/** The capabilities whose runs carry each of the catalogue's own circuits, in the order they are read for it. */
const OWN = Object.freeze({
  [A.catalogue.circuits.publish]: [A.catalogue.circuits.publish],
  [A.catalogue.circuits.verify]: [A.catalogue.circuits.verify],
  // run-host-catalog-fixture runs contained, in the runs that cross into it: the publisher's, else the evolution proof's.
  [A.catalogue.circuits.fixture]: [A.catalogue.circuits.publish, A.catalogue.circuits.verify],
});
/** One of the catalogue's own circuits from the newest completed run whose events carry it; null where none does. @param {string} id */
async function runCircuitFor(id) {
  for (const cap of /** @type {Record<string, string[]>} */ (OWN)[id] ?? []) {
    const run = await newestRun(cap);
    const ev = run ? await eventsRead(run.runId) : null;
    const c = ev && runCircuitOf(id, ev, { runId: run.runId, at: new Date().toISOString(), catalogue: listed, emblems, checks: W['review-checks'], platforms: await platforms() });
    if (c) return c;
  }
  return null;
}
/** A circuit read through the published reads, drawn by the workbench's engine: from the estate where it lists it, else, for the catalogue's
 *  own, from its runs; false where it cannot be read. @param {string} id */
async function circuitFor(id) {
  if (S?.E.circuits[id] ?? D.circuits[id]) return true;
  await consoleRegistry;
  const own = Object.hasOwn(OWN, id) && !D.estate.includes(id);
  const doc = own ? null : await circuitRead(read, { capability: id }).catch(() => null);
  const c = doc ? circuitOf(doc, { catalogue: D.estate, emblems, checks: W['review-checks'] }) : own ? await runCircuitFor(id) : null;
  if (!c) return false;
  D.circuits[id] = c;
  if (S) S = { ...S, E: { ...S.E, circuits: { ...S.E.circuits, [id]: c } } };
  return true;
}

// ------------------------------------------------------------------ the address and the change set

/** The state at the address: the command or circuit open, and the part. @param {any} S0 */
function at(S0) {
  const q = new URLSearchParams(location.search);
  let T = step(S0, { go: 'catalogue' }, D);
  const open = q.get('open'), sel = q.get('sel'), area = q.get('area');
  if (q.get('view') === 'sql') return step(T, { sql: D.engineering.databases.some((/** @type {any} */ d) => d.id === q.get('db')) ? q.get('db') : true }, D);
  if (q.get('view') === 'publish') return step(T, { pub: 'view' }, D);
  if (q.get('view') === 'ready') return step(T, { ready: 'view' }, D);
  const consumer = q.get('consumer');
  if (consumer && Object.hasOwn(D.consumers, consumer)) return step(T, { consumer, sel }, D);
  // The Lifecycle: the part open (sel), its run read once the page stands (run: js/lifecycle.js, lcReadRun).
  if (q.get('view') === 'lifecycle' && T.L) return step(step(T, { go: 'lifecycle' }, D), sel ? { lc: sel } : {}, D);
  if (open && T.E.circuits[open]) T = step(T, { open }, D);
  else if (area && Object.hasOwn(D.kinds.areas, area) && areaIdsOf(D).includes(area)) T = step(T, { area }, D);
  if (sel && (!open || T.view === 'circuit')) T = step(T, { sel }, D);
  return T;
}
/** @param {any} S */
function addressOf(S) {
  const q = new URLSearchParams();
  if (S.view === 'sql') {
    q.set('view', 'sql');
    const db = tabOf(S)?.db;
    if (db && db !== D.engineering.databases[0]?.id) q.set('db', db);
    return `${ADDRESS}?${q}`;
  }
  if (S.view === 'publish') return `${ADDRESS}?view=publish`;
  if (S.view === 'ready') return `${ADDRESS}?view=ready`;
  if (S.view === 'circuit' && S.cap) q.set('open', S.cap);
  if (S.view === 'area' && S.area) q.set('area', S.area);
  if (S.view === 'consumer' && S.consumer) q.set('consumer', S.consumer);
  if (S.view === 'lifecycle') {
    q.set('view', 'lifecycle');
    if (S.L.open !== `use:${D.lifecycle.uses.uses[0].id}`) q.set('sel', S.L.open);
    if (S.L.runId) q.set('run', S.L.runId);
    return `${ADDRESS}?${q}`;
  }
  if (S.sel) q.set('sel', S.sel);
  const s = q.toString();
  return ADDRESS + (s ? `?${s}` : '');
}
/** Stand where the state is: the shell's subject, the address (pushed for a new level, else replaced), the change set kept. @param {boolean} push */
function stand(push) {
  shell.update({ subject: S.view === 'circuit' ? S.cap : null });
  const to = addressOf(S);
  if (to !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', to);
  keep(S);
}
/** @param {any} S */
function keep(S) {
  try {
    if (S.X.staged.length) sessionStorage.setItem(KEPT_ENG, JSON.stringify({ staged: S.X.staged, n: S.X.n }));
    else sessionStorage.removeItem(KEPT_ENG);
  } catch { /* a session that keeps nothing loses the staged changes at a reload, never sooner */ }
  try {
    // What the dock and the vault changed, kept until it is authored: SEJ edits, the commands' sources and what the agent learned, never a
    // secret's value (the form, where a value is typed, is never kept).
    const k = keptEditsOf(S);
    if (k) sessionStorage.setItem(KEPT_DOCK, JSON.stringify(k));
    else sessionStorage.removeItem(KEPT_DOCK);
  } catch { /* a session that keeps nothing loses the repairs at a reload, never sooner */ }
  // Navigating before the active read finishes must not erase the draft awaiting its basis.
  if (D.readingActive || (!D.active && keptDraft())) return;
  try {
    if (!S.changes.length) { sessionStorage.removeItem(KEPT); return; }
    sessionStorage.setItem(KEPT, JSON.stringify(savedChanges(S)));
  } catch { /* a session that keeps nothing loses the change set at a reload, never sooner */ }
}
/** @param {any} S */
function kept(S) {
  try {
    const e = JSON.parse(sessionStorage.getItem(KEPT_ENG) ?? 'null');
    if (e?.staged?.length) S = { ...S, X: { ...S.X, staged: e.staged, n: Math.max(S.X.n, e.n ?? 0) } };
  } catch { /* nothing kept */ }
  try {
    const k = JSON.parse(sessionStorage.getItem(KEPT_DOCK) ?? 'null');
    if (k) S = { ...S, V: { ...S.V, edits: k.edits ?? [] }, sources: { ...S.sources, ...k.sources }, R: { ...S.R, learned: k.learned ?? [], items: k.items ?? {} }, ...(S.L ? { L: { ...S.L, applied: k.applied ?? [] } } : {}) };
  } catch { /* nothing kept */ }
  return S;
}
function keptDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null');
    return Array.isArray(draft?.changes) && Array.isArray(draft?.commands) ? draft : null;
  } catch { return null; }
}

// ------------------------------------------------------------------ drawing

const CAM = A.look.camera;
const cam = { drawing: '', key: '', /** @type {any} */ box: null, follow: true, glide: 0 };
/** What the lens last lit on a circuit an expression resolved into, so a part that comes into view does so once. */
let litWas = '';
const svgOf = () => /** @type {SVGSVGElement | null} */ (app.querySelector('.canvas > svg'));
const canvasOf = () => /** @type {HTMLElement | null} */ (app.querySelector('.canvas'));

// One published identity read for the open need. Changing need or catalogue
// discards an in-flight answer. The receipt cannot establish provider selection.
/** @type {any} */
let reader = null;
function readInspection() {
  const C = S.view === 'consumer' && S.sel?.startsWith('need:') && consumerOf(S, D);
  const request = C && makeFor(C, S.sel.slice(5))?.inspection;
  if (!request) { D.inspection = null; D.readerReview = reader = null; return; }
  const basis = D.active?.catalogDigest;
  if (D.inspection?.request === request && D.inspection.basis === basis) return;
  D.readerReview = reader = null;
  const pending = { request, basis, reading: true };
  D.inspection = pending;
  void read('/workspace/providers/' + encodeURIComponent(request.id) + '/inspection').catch(() => null).then(body => {
    if (D.inspection !== pending) return;
    D.inspection = { request, basis, body, received: new Date().toISOString() };
    // The published lookup by ID alone never establishes the selection or
    // supplies a writing. Only open a retained review of this active revision.
    const record = retainedReview(body, request, D.active, S.consumer, S.sel.slice(5));
    if (record) {
      D.readerReview = readerData(record, { D:D.engine, x:{ D:SEJ, words:W.surface.panels } }, readerWords);
    }
    render({ glide: false });
  });
}

/** Draw the state in place: only what differs changes; keep the field typed into and the lens's scroll. @param {{ glide?: boolean }} [o] */
function render(o = {}) {
  // A resize or dock callback can precede the first mount.
  if (!S) return;
  readInspection();
  const a = /** @type {any} */ (document.activeElement);
  const focus = a?.dataset?.form ? { name: a.dataset.form, s: a.selectionStart, e: a.selectionEnd } : null;
  const belowWas = app.querySelector('.below');
  const scrollKey = `${S.view}|${S.cap}|${S.area}|${S.sel}|${S.panel}|${S.editor?.id ?? ''}`;
  const scroll = belowWas && belowWas.getAttribute('data-key') === scrollKey ? belowWas.scrollTop : null;
  // An editor opened scrolls into view; one that is always part of its lens (data-inline: the estimate's choices and settings) does not.
  const editorWas = !!app.querySelector('.editor:not([data-inline])');
  if (reader && D.readerReview) {
    morph(app,readerView(D.readerReview,reader,D.surface.consumer.editor.foundation.review));
    app.removeAttribute('aria-busy');
    return;
  }
  morph(app, view(S, D));
  const picker = /** @type {HTMLInputElement | null} */ (app.querySelector('[data-command-list]'));
  if (picker?.value) filterCommands(picker);
  // Measure the first actual list, never an empty frame or a receipt. Only the board
  // needs another draw to include that observation when Publishing is opened directly.
  if ((D.index || D.active) && !seen.pages.length && app.querySelector('[data-t^="command:"], [data-t^="pc:"]')) {
    const ms = Math.ceil(performance.now());
    seen.pages.push({ ms });
    if (S.view === 'publish' && S.P) {
      S = { ...S, P: { ...S.P, pages: [{ ms, whole: ms, reads: 1 }] } };
      morph(app, view(S, D));
    }
  }
  // The Lifecycle folds its circuit to the width it is drawn at, and links each invocation to the one that called it once they are measured.
  if (S.view === 'lifecycle') {
    const w = app.querySelector('.stage.v-lifecycle .lc-drawing')?.clientWidth;
    if (w && Math.abs(w - (S.L.width ?? 0)) > 8) { S = { ...S, L: { ...S.L, width: w } }; morph(app, view(S, D)); }
    const tree = /** @type {HTMLElement | null} */ (app.querySelector('.stage.v-lifecycle .lc-tree'));
    if (tree) lcConnect(tree);
  }
  // Every panel is the person's to size, hide and bring back (data/look.json panels, the splitter the designs share); SQL keeps its own.
  resizable(app, D.look.panels, { key: 'ac-panels', words: D.surface.panels });
  drawDock();
  const below = app.querySelector('.below');
  if (below) { below.setAttribute('data-key', scrollKey); below.scrollTop = scroll ?? 0; }
  if (focus) {
    const el = /** @type {HTMLInputElement | null} */ (app.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* a field without a caret */ } }
  }
  const ed = app.querySelector('.editor:not([data-inline])');
  if (ed && !editorWas) ed.scrollIntoView({ block: 'nearest' });
  // What an expression just created is lit on the circuit it resolves into: when that changes, the part comes into view, so the person sees
  // the circuit the expression made, not the emptied field it was pasted into.
  const lit = [...app.querySelectorAll(`.below .${A.flow.lit}`)], litNow = lit.map((e) => e.getAttribute('data-t')).join(' ');
  if (lit.length && litNow !== litWas) lit[0].scrollIntoView({ block: 'center' });
  litWas = litNow;
  camera(o.glide !== false);
  for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.toggle('on', cam.follow);
  for (const b of app.querySelectorAll('[data-t="cam:expand"]')) b.classList.toggle('on', surface.classList.contains('is-expanded'));
  if (S.view === 'sql') afterSql();
}

/** Frame the drawing: what is open while following (gliding when it changes), otherwise where the person left it. @param {boolean} glide */
function camera(glide) {
  const svg = svgOf(), cv = canvasOf();
  if (!svg || !cv) return;
  const drawing = S.view === 'circuit' ? `circuit:${S.cap}` : S.view === 'area' ? `area:${S.area}` : S.view === 'consumer' ? `consumer:${S.consumer}` : S.view === 'ready' ? 'ready' : 'catalogue';
  const key = `${drawing}|${S.view === 'ready' ? S.Y?.open ?? '' : S.sel ?? ''}`;
  const cw = cv.clientWidth, ch = cv.clientHeight;
  const same = drawing === cam.drawing && !!cam.box;
  cam.drawing = drawing;
  if (!cam.follow) {
    if (!same) cam.box = frameOf(wholeOf(svg), wholeOf(svg), cw, ch, 99);
    const s = Math.min(cw / cam.box.w, ch / cam.box.h);
    cam.box = { x: cam.box.x + cam.box.w / 2 - cw / s / 2, y: cam.box.y + cam.box.h / 2 - ch / s / 2, w: cw / s, h: ch / s };
    setBox(svg, cam.box);
    return;
  }
  const want = framing(svg, cw, ch, CAM);
  const changed = key !== cam.key;
  cam.key = key;
  if (same && changed && glide) { setBox(svg, cam.box); glideTo(want); return; }
  if (same && cam.glide) { setBox(svg, cam.box); return; }
  cam.glide = 0;
  cam.box = want;
  setBox(svg, want);
}
/** Glide the camera to a box. @param {any} to @param {number} [ms] */
function glideTo(to, ms = CAM.glide) {
  const from = cam.box ?? to, id = ++cam.glide, t0 = performance.now();
  return new Promise((done) => {
    const tick = (/** @type {number} */ now) => {
      if (id !== cam.glide) return done(undefined);
      const k = Math.min(1, (now - t0) / Math.max(1, ms));
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      cam.box = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e };
      const svg = svgOf();
      if (svg) setBox(svg, cam.box);
      if (k < 1) requestAnimationFrame(tick); else { cam.glide = 0; done(undefined); }
    };
    requestAnimationFrame(tick);
  });
}
function takeOver() { cam.follow = false; cam.glide = 0; for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.remove('on'); }
/** @param {string} k */
function camCommand(k) {
  const svg = svgOf();
  if (!svg) return;
  if (k === 'fit') { cam.follow = true; cam.key = ''; render(); return; }
  if (k === 'expand') { surface.classList.toggle('is-expanded'); cam.key = ''; render({ glide: false }); return; }
  const f = k === 'zoom-in' ? 0.78 : 1.28, b = cam.box ?? wholeOf(svg);
  takeOver();
  glideTo({ x: b.x + (b.w * (1 - f)) / 2, y: b.y + (b.h * (1 - f)) / 2, w: b.w * f, h: b.h * f }, 220);
}

/** Show a part's popup beside it, kept inside the window: a canvas part's from its data, an icon's of a lens row from its own markup. @param {string} t */
function pop(t) {
  const el = app.querySelector(`.canvas [data-t="${CSS.escape(t)}"], .gp-ico[data-t="${CSS.escape(t)}"]`);
  if (!el) return;
  const ico = el.classList.contains('gp-ico');
  const html = ico ? el.querySelector('.pop')?.innerHTML ?? '' : popupOf(S, D, t);
  if (!html) { unpop(); return; }
  popEl.innerHTML = html;
  popEl.hidden = false;
  const r = el.getBoundingClientRect(), p = popEl.getBoundingClientRect();
  let x = r.right + 12, y = r.top;
  if (ico) {
    // An icon of a row: above it (below when there is no room), so it never covers the icons beside it.
    x = Math.min(Math.max(8, r.left), innerWidth - p.width - 8);
    y = r.top - p.height - 10;
    if (y < 8) y = r.bottom + 10;
  } else {
    if (x + p.width > innerWidth - 8) x = Math.max(8, r.left - p.width - 12);
    if (y + p.height > innerHeight - 8) y = Math.max(8, innerHeight - p.height - 8);
  }
  popEl.style.left = `${x}px`;
  popEl.style.top = `${Math.max(8, y)}px`;
}
const unpop = () => { popEl.hidden = true; };
/** @param {string} words */
const toast = (words) => { S = { ...S, toast: words }; render({ glide: false }); };

/** The dock, drawn in place into the body the shell handed the page, with the workbench's look. */
function drawDock() {
  if (!dockBody || !D) return;
  if (dockSurface.parentNode !== dockBody) dockBody.replaceChildren(dockSurface);
  morph(dockSurface, dockHtmlOf(S, D));
}
// The dock opened or closed in the shell (its Agent, Ctrl J, its close): the state follows it, and the toolbar's Agent with it.
docked = () => { if (!S) return; const open = !!dockBody; if (!!S.R?.open !== open) S = { ...S, R: { ...S.R, open } }; render({ glide: false }); };
/** The shell's dock kept in step with the state's: the toolbar's Agent, a repair visited or inspected, the estate's repairs opened. */
const redock = () => { if (S && !!S.R?.open !== shell.docked()) shell.command('agent'); };
function intro() { surface.classList.add('estate-intro'); setTimeout(() => surface.classList.remove('estate-intro'), 2600); }

// ------------------------------------------------------------------ commands

/** One command, as a click or a key sends it. @param {any} c */
async function dispatch(c) {
  if (c.theme) return theme.set(theme.now() === 'dark' ? 'light' : 'dark');
  if (!S) return;
  if (S.view === 'sql') {
    if (c.exec) return sqlExec();
    if (c.cancel) return sqlCancel(typeof c.cancel === 'string' ? c.cancel : S.Q.at);
    if (c.recordNow) return sqlRecord(c.recordNow);
    if (c.refresh) return sqlRefresh();
    // Parse sends nothing: execute-estate-sql does not compile without running yet.
    if (c.parse) c = { ...c, live: true };
    // Closing a running tab stops its run: cancel-estate-sql admitted for it, the tab closed at once.
    const closing = c.close && c.force ? S.Q.tabs.find((/** @type {any} */ t) => t.id === c.close && t.run?.live) : null;
    if (closing) void sqlCancel(closing.id, closing.title);
  }
  if (c.cam) return camCommand(c.cam);
  if (c.moreHistory) return loadHistory();
  if (c.checkPointer && D.moving && !D.checkingPointer) {
    // The publisher may still be retaining its receipt after the pointer moved.
    // Show the observed selection without confirming a run or admitting another.
    const moving = D.moving;
    D.checkingPointer = true;
    toast(P.reading);
    const index = await readIndex().catch(() => null);
    D.checkingPointer = false;
    if (D.moving !== moving) return;
    const active = index ? genId(index.manifest.generation, index.catalogDigest) : D.surface.catalogue.unread;
    return toast(fill(P.selection, { active, run: moving.slice(0, 8) }));
  }
  // Selection shows route metadata immediately. A circuit, its edits and repairs
  // require the verified declaration. Never replay an action against a moved pointer.
  const makingCommand = c.make && S.view === 'consumer' && makeOf(consumerOf(S, D), c.make)?.kind === 'command';
  if (!D.active && (c.declarations || c.doc || c.edit === 'new' || makingCommand || c.act === 'steps' || c.repair?.estate || (c.open && capabilityOf(S.E, c.open)))) {
    if (D.readingActive) return toast(P.reading);
    const was = S.view, selected = S.sel;
    if (!await readDeclarations()) return;
    if (c.declarations || was !== S.view || selected !== S.sel) return;
  }
  if (S.view === 'publish') {
    const held = publishingHeld(c);
    if (held === false) return;
    if (held) c = held;
  }
  if (D.readingActive && c.act === 'read') return toast(P.reading);
  if ((D.readingActive || D.readingLatest) && ['publish', 'activate', 'rollback', 'forward'].includes(c.act)) return toast(P.reading);
  if (D.readingActive && c.commit && S.editor?.id === 'new') return toast(P.commands);
  if (c.open && !S.E.circuits[c.open] && !(await circuitFor(c.open))) return toast(fill(P.circuitUnread, { id: c.open }));
  if (S.publishing && (c.edit || c.commit || c.discard || ['publish', 'read', 'activate', 'rollback', 'forward'].includes(c.act))) return;
  if (c.discard) {
    if (S.changes.length && window.confirm(P.confirmDiscard)) {
      S = { ...S, sel: null, editor: null, toast: null, found: [] };
      restate(null);
      stand(false);
    }
    return;
  }
  if (c.act === 'publish') {
    if (S.editor) return;
    if (!D.active) return toast(fill(P.publishUnavailable, { code: D.readFailure }));
    try {
      const { full, wire } = publicationFor(c.picked);
      return publisher(full, wire);
    }
    catch (e) { return toast(fill(P.publishFailed, { code: /** @type {Error} */ (e).message })); }
  }
  if (c.act === 'try') return toast(P.tryUnavailable);
  // Read again reads: the active catalogue and the publisher's receipts again, as queries. It admits no run (decision 19).
  if (c.act === 'read') return readAgain();
  if (c.act === 'activate' || c.act === 'rollback' || c.act === 'forward') {
    const g = genOf(S, partOf(S.sel).key);
    const reason = moveBlock(S, D, g, c.act);
    if (reason) return toast(reason);
    return publisher({ operation: c.act === 'rollback' ? 'rollback' : 'activate', candidateDigest: g.digest });
  }
  if (c.commit && S.view === 'consumer' && S.editor?.make && makeOf(consumerOf(S, D), S.editor.make)?.kind === 'authored') return authorIt(S.editor.make);
  if (c.preflight) return engPreflight();
  // Google Cloud's Plan and load test admit their commands; nothing is simulated here.
  if (c.gplan) return gcpPlan();
  if (c.gload) return gcpLoad();
  if (c.apply) return engApply(c.apply);
  // The vault's writes and the agent's read of a value admit their commands on the person's word; Run admits the capability.
  if (c.vaultRun) return vaultRunIt(c.vaultRun);
  // The Lifecycle's Run it admits capability-lifecycle on the person's word; Save evidence keeps the run read, as far as it has gone.
  if (c.lcRun) return lcRunIt(c.lcRun);
  if (c.lc === 'save') return lcSave();
  if (vaultRequestOf(S, D, c)) return vaultAdmit(c);
  // Run the scenes admits run-objective-scenarios on the person's word, where the catalogue serves it; unserved, the step says so.
  if (c.ready === 'run' && S.view === 'ready' && S.Y && runsHere(readyD(D))) return readyRunIt();
  // Publish the change set whose scenes passed: the page's own publication of everything the person staged, as one generation.
  if (c.ready === 'publish' && S.view === 'ready' && S.Y && publishesHere(readyD(D), S.Y)) return dispatch({ act: 'publish' });
  advance(c);
}

/** Whether what is picked would be sent as the whole catalogue: the newest receipt does not advertise a form that carries only changes.
 *  A change set the catalogue refuses is not: Publish says why, and sends nothing. @param {any[] | undefined} picked */
function wholeForm(picked) {
  try { return isWhole(publicationFor(picked).wire); } catch { return false; }
}

/** A Publishing command that admits the publisher (js/publishing-of.js liveCommandOf): the command to take instead, false when the step it
 *  waits on is said, or null when it is not one of these. @param {any} c */
function publishingHeld(c) {
  const sets = setsTaken(), publishing = c.pub === 'publish';
  const r = liveCommandOf(c, S.P, S.changes, { sets, whole: publishing && wholeForm(sets && S.P ? pickedOf(S.P) : undefined) });
  if (!r) return null;
  if ('act' in r) return r;
  toast(fill(D.surface.publishing.live.held, { need: D.publishing.exception.find((/** @type {any} */ x) => x.id === r.need)?.need ?? r.need }));
  return false;
}

/** A step taken and drawn, the page stood where it lands, and what that place reads read. @param {any} c */
function advance(c) {
  const was = S;
  S = step(S, c, D);
  if (was.view !== S.view) enterView();
  sqlFx('before');
  unpop();
  render();
  sqlFx('after');
  redock();
  if (was.view !== S.view) intro();
  stand(was.view !== S.view || was.cap !== S.cap || was.area !== S.area || was.sel !== S.sel || was.L?.open !== S.L?.open);
  const { kind, key } = partOf(S.sel);
  if (S.view === 'area' && kind === 'obj' && key && S.sel !== was.sel) void openObject(key);
  if (needsHistory()) void loadHistory();
  readOpenTab();
  void readUses();
  void readPrices();
}

/**
 * A vault command admitted on the person's word (js/vault.js requestOf): sent only to a command a published read names as served, its
 * answer folded in. The value typed is emptied from the form as its request is made, and kept nowhere, whatever it answers; nothing is
 * simulated here: a command not published yet is said so, and nothing changes. @param {any} c
 */
async function vaultAdmit(c) {
  // The value is read from the masked field as it is sent, and the field is emptied at once: nothing else ever held it (vault.js masked).
  const field = /** @type {HTMLInputElement | null} */ (document.querySelector('[data-typed-only]'));
  const q = /** @type {{ command: string, request: any }} */ (vaultRequestOf(S, D, c, field?.value ?? ''));
  if ('value' in q.request) { if (field) field.value = ''; S = { ...S, form: { ...S.form, secretTyped: false } }; render({ glide: false }); }
  if (!q.command || !publishedOf(S, D, q.command)) return toast(fill('value' in q.request ? R.unsent : R.notYet, { command: q.command ?? '', why: commandOf(A, q.command)?.why ?? '' }));
  const ran = await engRun(q);
  if (!ran.ok) return toast(ran.answer ? fill(A.surface.engineering.toasts.refused, { full: q.request.reference, code: ran.code }) : unrun(q, ran));
  advance({ ...c, ran });
  if (q.request.reference) void readUses(q.request.reference);
}

/**
 * Run: the capability a secret is put in place for, admitted on the person's word with the input its declaration runs on, followed to its
 * answer, and the secret's uses read again. A capability no published read lists is not run. @param {string} cap
 */
async function vaultRunIt(cap) {
  const dec = declOf(D, cap);
  if (!publishedOf(S, D, cap) || !dec?.run?.input) return toast(fill(R.unlisted, { command: cap }));
  toast(fill(R.admitting, { command: cap }));
  const t0 = performance.now();
  const r = await started(call, stream, capAdmissionOf(cap, D.commands.namespace, null, dec.run.input), (/** @type {string} */ runId) => toast(fill(R.following, { command: cap, run: runId.slice(0, 8) })));
  if (!r.runId || !r.output) return toast(fill(R.failed, { command: cap, code: r.code ?? 'RUN_UNFINISHED' }));
  advance({ vaultRun: cap, ran: { ok: true, run: r.runId, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), ms: Math.round(performance.now() - t0), answer: r.output, code: null } });
  for (const ref of Object.keys(S.V?.uses ?? {})) void readUses(ref);
}

/** The uses of the secret selected in the vault, read once (a read: it admits nothing); `ref` reads one again. @type {Set<string>} */
const usesReading = new Set();
/** @param {string} [again] */
async function readUses(again) {
  const sel = String(S.sel ?? ''), ref = again ?? (S.view === 'area' && isVault(D, S.area) && sel.startsWith('cred:') ? sel.slice(5) : null);
  if (!ref || (!again && S.V?.uses?.[ref]) || usesReading.has(ref)) return;
  const u = usesReadOf(D, ref);
  if (!u.command) return;
  usesReading.add(ref);
  const r = await call(routeOf(A, u.command, u.params)).catch(() => ({ status: 0, body: null, code: 'NETWORK' }));
  usesReading.delete(ref);
  S = step(S, { vaultUses: ref, read: r.status === 200 ? r.body : { code: r.code ?? `HTTP_${r.status}` } }, D);
  render({ glide: false });
}

/**
 * Author it: the authoring command a consumer's make names, admitted on the person's word with the declaration whole and no expected digest,
 * followed to its answer, which the consumer's step folds in; then the estate's catalogue is read again, and the need is served once it lists
 * the declaration. @param {string} id the make
 */
async function authorIt(id) {
  const C = consumerOf(S, D), m = makeOf(C, id), Wt = A.surface.consumer.toasts;
  if (!m || S.authoring) return;
  S = { ...S, authoring: true };
  try {
    const ran = await engRun(authorRequestOf(m));
    S = step(S, { authored: { make: m.id, ran } }, D);
    render({ glide: false });
    stand(false);
    if (!authoredOf(D, C, m, ran).ok) return;
    const estate = await catalogueRead(read).catch(() => null);
    if (estate) {
      D.estate = estate.map((/** @type {any} */ c) => c.capabilityId ?? c.id);
      D.declarations = estate.length;
      listed = D.estate;
    }
    toast(fill(Wt[D.estate.includes(m.declaration.id) ? 'authorListed' : 'authorUnlisted'], { id: m.declaration.id }));
  } finally {
    S = { ...S, authoring: false };
  }
}

/**
 * Run the scenes: the capability that runs them admitted on the person's word with the composition as it stands, followed to its answer, which
 * is held to its contract and to what was asked, then folded in. Nothing is published, staged or written by it. An answer to a composition the
 * person has since changed is said so, and changes nothing.
 */
async function readyRunIt() {
  if (S.Y.running) return;
  const R0 = readyD(D), Wl = A.surface.readiness.live, command = R0.readiness.waits.run, request = runRequestOf(R0, S.Y);
  advance({ ready: { running: true } });
  toast(fill(R.admitting, { command }));
  const t0 = performance.now();
  const r = await started(call, stream, engAdmissionOf(D, { command, request }), (/** @type {string} */ runId) => toast(fill(R.following, { command, run: runId.slice(0, 8) })));
  const ms = Math.round(performance.now() - t0), run = r.runId ?? '', off = r.output ? problems(contracts.get('contracts/objective-scenarios.schema.json'), r.output) : [];
  const why = !r.runId || !r.output ? fill(R.failed, { command, code: r.code ?? 'RUN_UNFINISHED' }) : off.length ? fill(Wl.stray, { run: run.slice(0, 8), why: off[0] })
    : strayOf(request, r.output) ? fill(Wl.stray, { run: run.slice(0, 8), why: /** @type {string} */ (strayOf(request, r.output)) }) : null;
  // The person may have gone elsewhere while it ran: the view's state is kept, and the answer waits in it.
  if (S.view !== 'ready' || !S.Y) { if (S.Y) S = { ...S, Y: { ...S.Y, running: false, ...(why ? {} : takenOf(S.Y, { run, ms, output: r.output })) } }; return why ? toast(why) : undefined; }
  if (why) { advance({ ready: { running: false } }); return toast(why); }
  if (runRequestOf(readyD(D), S.Y).composition !== request.composition) { advance({ ready: { running: false } }); return toast(Wl.moved); }
  advance({ ready: { ran: { run, ms, output: r.output } } });
}

// ------------------------------------------------------------------ the Lifecycle: its runs read, and Run it

const LCW = A.surface.lifecycle;
/** What capability-lifecycle is given: each field of its circuit's given, from the use case's request, else the use case's own. @param {any} u */
const lcGivenOf = (u) => Object.fromEntries(D.lifecycle.circuits[lcMain(D)].given.fields.map((/** @type {any} */ f) => [f.name, u.request[f.name] ?? u[f.name] ?? null]));
/**
 * A capability-lifecycle run's output taken in: held to the run contract (contracts/lifecycle-run.schema.json) and opened at its last
 * invocation; an output that is not a lifecycle run is said so, and nothing changes. @param {string} runId @param {any} output
 */
function lcTake(runId, output) {
  const off = output && typeof output === 'object' ? problems(D.lifecycle.contracts.run, output) : [String(output)];
  if (off.length) return toast(fill(LCW.runUnread, { run: runId.slice(0, 8), why: off.slice(0, 3).join(' · ') }));
  D.lifecycle.runs[output.id] = output;
  advance({ lcThrough: { run: output.id, execution: output.executions.at(-1).key, runId } });
}
/** The run an address names (run=), read through the run output read: a read, it admits nothing. @param {string} runId */
async function lcReadRun(runId) {
  toast(fill(LCW.reading, { run: runId.slice(0, 8) }));
  const out = await read(`/workspace/runs/${encodeURIComponent(runId)}/output`).then((b) => b?.output ?? b, (e) => ({ unread: /** @type {Error} */ (e).message }));
  if (!out || out.unread) return toast(fill(LCW.runUnread, { run: runId.slice(0, 8), why: out?.unread ?? '—' }));
  lcTake(runId, out);
}
/**
 * Run it: capability-lifecycle admitted on the person's word with the use case's request and subject, only where a published read serves it,
 * followed to its answer and opened; otherwise said not available yet, with what it calls for. @param {string} use
 */
async function lcRunIt(use) {
  const root = lcMain(D), u = D.lifecycle.uses.uses.find((/** @type {any} */ x) => x.id === use) ?? lcUseOf(D, S.L), fields = D.lifecycle.circuits[root].given.fields.map((/** @type {any} */ f) => f.name).join(', ');
  if (!publishedOf(S, D, root)) return toast(fill(LCW.notServed, { command: root, fields }));
  if (S.lcRunning) return;
  S = { ...S, lcRunning: true };
  try {
    toast(fill(LCW.admitting, { command: root }));
    const r = await started(call, stream, capAdmissionOf(root, D.commands.namespace, null, lcGivenOf(u)), (/** @type {string} */ runId) => toast(fill(LCW.following, { command: root, run: runId.slice(0, 8) })));
    if (!r.runId || !r.output) return toast(fill(LCW.failed, { command: root, code: r.code ?? 'RUN_UNFINISHED' }));
    lcTake(r.runId, r.output);
  } finally {
    S = { ...S, lcRunning: false };
  }
}
/** Save evidence: the run read, as far as it has gone, downloaded. */
function lcSave() {
  const out = evidenceOf(D, S);
  if (out) download({ name: `${out.run}.json`, type: 'application/json', text: JSON.stringify(out, null, 2) });
}

/** The object SQL's open tab shows, read whole where its source is not read yet. */
function readOpenTab() {
  const t = S.view === 'sql' ? tabOf(S) : null;
  if (t?.key && t.text == null && !S.X.src[t.key]) void openObject(t.key);
}

/** A step and its drawing, with what it asks of the page done around it. @param {any} c */
function sqlApply(c) {
  S = step(S, c, D);
  sqlFx('before');
  render({ glide: false });
  sqlFx('after');
  clockRun();
}

/** Each live run's ID, by its tab, once its admission answers (null where it never ran): what the square cancels. @type {Map<string, Promise<string | null>>} */
const runIds = new Map();

/**
 * F5: what the open tab holds, or what is selected in it, executed by execute-estate-sql on the person's word. The run starts at once (the
 * square, the spinning tab, the clock); its ID is kept once admitted; its answer is folded in and drawn under the editor. An answer for a tab
 * closed while it ran is not drawn: the inventories are read again, so what it changed is drawn where it stands.
 */
async function sqlExec() {
  syncCaret();
  const tab = tabOf(S), q = execRequestOf(S, D);
  if (!tab || !q || tab.run) return;
  sqlApply({ exec: true, live: true });
  /** @type {(id: string | null) => void} */
  let said = () => {};
  runIds.set(tab.id, new Promise((r) => { said = r; }));
  const ran = await engRun(q, (runId) => { said(runId); S = step(S, { running: { tab: tab.id, runId } }, D); });
  said(null);
  runIds.delete(tab.id);
  const open = S.Q.tabs.some((/** @type {any} */ t) => t.id === tab.id);
  sqlApply({ executed: tab.id, ran });
  if (!open && ran.ok) void readEngineering(sqlReads);
}

/**
 * Cancel a tab's run, as Cancel Executing Query does: cancel-estate-sql admitted with the run's ID, once its admission has answered. Not
 * published, the query runs on to its end and its message says so; sent, the execute run's own answer says what completed. A tab closed
 * while it ran is gone already: a toast says what became of its query.
 * @param {string} id @param {string} [closed] the title of a tab closed as it ran
 */
async function sqlCancel(id, closed) {
  const runId = await runIds.get(id);
  if (!runId) return;
  const q = cancelRequestOf(S, id) ?? { command: 'cancel-estate-sql', request: { runId } };
  const ran = await engRun(q);
  if (closed) { if (!ran.ok) toast(ran.absent ? fill(A.surface.sql.toasts.closedRunning, { title: closed }) : unrun(q, ran)); return; }
  sqlApply({ cancel: id, ran });
}

/** Refresh: Object Explorer's inventories and the record read again, then drawn. */
async function sqlRefresh() {
  toast(fill(R.reading, { command: A.kinds.areas.sql.reads[0] }));
  await readEngineering(sqlReads);
  sqlApply({ refresh: true });
}

/** Record what's installed of an object changed outside the record: record-estate-sql-object admitted on the person's word. @param {string} key */
async function sqlRecord(key) {
  const q = requestOf(S, D, changeOf(S, D, { area: 'sql', verb: 'record', key }), 'commit');
  const ran = await engRun(q);
  sqlApply({ recordNow: key, ran });
}

/**
 * A command admitted on the person's word, followed to its answer: what it said (js/engineering-runs.js ranOf).
 * @param {{ command: string, request: any }} q @param {(runId: string) => void} [onRunId]
 */
async function engRun(q, onRunId) {
  toast(fill(R.admitting, q));
  const t0 = performance.now();
  const r = await started(call, stream, engAdmissionOf(D, q), (/** @type {string} */ runId) => { onRunId?.(runId); toast(fill(R.following, { command: q.command, run: runId.slice(0, 8) })); });
  return ranOf(D, q, r, new Date().toISOString().replace(/\.\d+Z$/, 'Z'), Math.round(performance.now() - t0));
}
/** What a run that did not answer says: not published yet, or it did not run, and nothing changed. @param {any} q @param {any} ran */
const unrun = (q, ran) => (ran.absent ? fill(R.notYet, { command: q.command, why: commandOf(A, q.command)?.why ?? '' }) : fill(R.failed, { command: q.command, code: ran.code }));

/** Preflight (or Plan) the change the editor holds: its command admitted in preflight mode, its answer drawn under the editor. */
async function engPreflight() {
  const ch = draftOfEditor(S, D);
  if (!ch) return;
  const q = requestOf(S, D, ch, ch.area === 'infrastructure' ? 'plan' : 'preflight');
  const ran = await engRun(q);
  if (!ran.ok) return toast(ran.answer ? fill(A.surface.engineering.toasts.refused, { full: ch.full, code: ran.code }) : unrun(q, ran));
  S = step(S, { preflight: true, ran }, D);
  render({ glide: false });
}
/** Apply a staged change: its command admitted, its answer folded in; a change no command took stays staged. @param {string} id */
async function engApply(id) {
  const ch = S.X.staged.find((/** @type {any} */ x) => x.id === id);
  if (!ch) return;
  const q = requestOf(S, D, ch, ch.area === 'infrastructure' ? 'apply' : 'commit');
  const ran = await engRun(q);
  if (!ran.ok && !ran.answer) return toast(unrun(q, ran));
  const was = S;
  S = step(S, { apply: id, ran }, D);
  render();
  stand(was.area !== S.area || was.sel !== S.sel);
  // What Google Cloud runs after a change applied, read again.
  if (ran.ok && ch.area === 'gcp') void readEngineering((r) => A.kinds.areas.gcp.reads.includes(r.id));
}
/** Plan the tier's change the editor holds: the command its steps name admitted with each setting that changes, its answer drawn under the editor. */
async function gcpPlan() {
  if (S.editor?.id !== 'gcp-scale') return;
  const ch = scaleChange(S, D, S.editor.key, S.form);
  const q = requestOf(S, D, ch, 'plan');
  if (!q.request.changes.length) return toast(fill(A.surface.gcp.toasts.unchanged, { full: ch.full }));
  const ran = await engRun(q);
  if (!ran.ok) return toast(ran.answer ? fill(A.surface.gcp.toasts.refused, { full: ch.full, code: ran.code }) : unrun(q, ran));
  S = step(S, { gplan: true, ran }, D);
  render({ glide: false });
}
/** Run the declared load test at the cost of a request chosen: run-declared-load-test admitted, each load as it measured drawn. */
async function gcpLoad() {
  const q = loadRequestOf(S, D);
  const ran = await engRun(q);
  if (!ran.ok) return toast(ran.answer ? fill(A.surface.gcp.toasts.loadRefused, { code: ran.code }) : unrun(q, ran));
  S = step(S, { gload: true, ran }, D);
  render();
}
/** The person admits the wire request. Keep the reviewed projection for the receipt.
 * @param {any} payload @param {any} [wire] */
async function publisher(payload, wire = payload) {
  if (S.publishing) return;
  const watch = payload.operation === 'activate' ? activationWatch(payload.candidateDigest) : null;
  S = { ...S, publishing: true };
  try {
    if (payload.candidateDigest) {
      // A different tab may have started or finished a move since this page opened.
      const basis = activeOf(S)?.digest;
      // The pointer is read again; run history is not consulted. A run with no receipt withholds nothing (CAT-STATE), and the
      // publisher's conditional pointer write refuses a move whose basis moved since.
      toast(P.busy);
      if (!basis) return toast(P.refreshMove);
      // Only the selected digest is required here. Verify all declarations after the move.
      const current = await readIndex().catch(() => null);
      if (current?.catalogDigest !== basis) return toast(P.refreshMove);
    }
    await followPublisher(payload, wire, watch);
  } catch {
    toast(fill(P.refused, { operation: payload.operation, code: 'NETWORK' }));
  } finally {
    watch?.end();
    D.moving = null;
    S = { ...S, publishing: false };
    render({ glide: false });
  }
}

// Keep the observer outside the catalogue redraw. A minimized circuit keeps
// following its own admission and never changes selection or receipt checks.
/** @param {string} digest */
function activationWatch(digest) {
  surface.querySelector('.ac-activation')?.remove();
  const words = P.activationWatch, ready = commandEngine(call);
  const host = document.createElement('details');
  host.className = 'ac-activation';
  host.open = true;
  const title = document.createElement('summary'), phase = document.createElement('p');
  const links = document.createElement('div'), drawing = document.createElement('div');
  title.textContent = words.title + ' · ' + digest.slice(7, 15);
  phase.setAttribute('role', 'status');
  phase.textContent = words.preflight;
  host.append(title, phase, links, drawing);
  surface.append(host);
  linkCommands(drawing);
  let observer, confirmed = false, checking = false, ended = false;
  return {
    admit(/** @type {string} */ id) {
      title.textContent += ' · ' + id.slice(0, 8);
      phase.textContent = words.waiting;
      for (const [label, page] of [[words.explorer, 'explorer'], [words.analysis, 'run-analysis']]) {
        const a = document.createElement('a');
        a.textContent = label;
        a.href = '/circuit/' + page + '?run=' + encodeURIComponent(id) +
          (page === 'explorer' ? '&capability=' + PUBLISHER.capability + '&namespace=' + encodeURIComponent(PUBLISHER.namespace) : '');
        a.target = '_blank'; a.rel = 'noopener'; links.append(a);
      }
      observer = commandObserver(id, PUBLISHER.capability, ready, () => host.isConnected, change => {
        if (change.cursor && !checking && !ended) phase.textContent = [fill(words.event, change), change.operation].filter(Boolean).join(' · ');
        if (change.svg) morph(drawing, change.svg);
        else if (change.unread && !drawing.querySelector('svg')) drawing.textContent = words.unavailable;
      });
    },
    receive(/** @type {string} */ kind, /** @type {any} */ event) { observer?.receive(kind, event); },
    confirming() { checking = true; phase.textContent = words.confirming; },
    verified() { confirmed = true; },
    end() {
      ended = true;
      observer?.finish(checking);
      phase.textContent = confirmed ? words.finished : words.unconfirmed;
      const close = document.createElement('button');
      close.textContent = words.close; close.onclick = () => host.remove(); links.append(close);
    }
  };
}

/** @param {any} payload @param {any} wire @param {ReturnType<typeof activationWatch> | null} watch */
async function followPublisher(payload, wire, watch) {
  toast(fill(P.admitting, { operation: payload.operation }));
  const moving = payload.operation === 'activate' || payload.operation === 'rollback';
  // Both the receipt and the active catalogue can contain the entire fixture
  // suite. Finish reading the receipt before asking for the active catalogue.
  let exited = false;
  const r = await started(call, (path, on, signal) => stream(path, (kind, event) => {
    watch?.receive(kind, event);
    on(kind, event);
  }, signal), publisherAdmission(wire),
    runId => {
      watch?.admit(runId);
      if (moving) D.moving = runId;
      toast(fill(P.following, { run: runId.slice(0, 8) }));
    }, undefined, runId => {
      if (!moving) return;
      D.moving = null;
      exited = true;
      watch?.confirming();
      toast(fill(P.confirming, { run: runId.slice(0, 8) }));
    });
  // A completed move may have changed the pointer even if the output is unavailable.
  if (exited && !r.output) {
    Object.assign(D, { active: null, index: null, readFailure: r.code ?? 'HOST_CATALOG_RECEIPT_INVALID' });
    restate();
    return toast(fill(P.unconfirmed, { run: r.runId, code: D.readFailure }));
  }
  // A run whose end the page could not read has not been refused: it is named, to be read again once it finishes.
  if (!r.output && r.runId && r.code === 'RUN_UNFINISHED') return toast(fill(P.pending, { run: r.runId.slice(0, 8) }));
  if (!r.output) return toast(fill(P.refused, { operation: payload.operation, code: r.code ?? 'RUN_UNFINISHED' }));
  const receipt = { runId: /** @type {string} */ (r.runId), output: r.output?.output ?? r.output };
  const code = receipt.output?.failures?.[0]?.code;
  const isPublish = payload.operation === 'publish';
  if (isPublish && (receipt.output?.generation !== D.active?.manifest.generation + 1 ||
      !published(receipt.output, payload, receipt.runId, wire)))
    return toast(fill(P.publishFailed, { code: (code ?? 'HOST_CATALOG_RECEIPT_INVALID') + ' · ' + receipt.runId }));
  if (moving && !code) {
    // The old commands can no longer be trusted while the active read finishes.
    Object.assign(D, { active: null, index: null, readFailure: 'HOST_CATALOG_REFRESHING' });
    restate();
    const source = await readActive();
    if (!confirmedMove(payload, receipt.runId, receipt.output, source?.active)) {
      D.readFailure = source?.readFailure ?? (source?.active?.catalogDigest !== payload.candidateDigest
        ? 'HOST_CATALOG_CHANGED' : 'HOST_CATALOG_RECEIPT_INVALID');
      restate();
      return toast(fill(P.unconfirmed, { run: receipt.runId, code: D.readFailure }));
    }
    Object.assign(D, source);
    watch?.verified();
  }
  receipts = [receipt, ...receipts.filter((x) => x.runId !== receipt.runId)];
  if (isPublish) {
    const id = genId(receipt.output.generation, receipt.output.candidateDigest);
    S = { ...S, view: 'catalogue', cap: null, sel: 'gen:' + id, panel: null, editor: null, form: {}, found: [], toast: fill(P.published, { id }) };
    // What was sent leaves the change set. What the person did not pick stays in it, against the same basis: publishing moves no pointer.
    const gone = isWhole(wire) ? null : new Set(changedBy(wire)), rest = gone ? S.changes.filter((/** @type {any} */ ch) => !gone.has(ch.cap)) : [];
    if (S.P) S = { ...S, P: { ...S.P, staged: S.P.staged.filter((/** @type {any} */ x) => gone && !gone.has(x.capability)) } };
    restate(rest.length ? savedChanges({ ...S, changes: rest }) : null);
    stand(true);
    return;
  }
  if (!moving && !code && receipt.output?.status === 'READ') {
    Object.assign(D, { active: null, readFailure: 'HOST_CATALOG_REFRESHING' });
    restate();
    Object.assign(D, await readActive());
    const digest = receipt.output.previousCatalogDigest;
    if (D.active && D.active.catalogDigest !== digest) Object.assign(D, { active: null, readFailure: 'HOST_CATALOG_CHANGED' });
  }
  restate();
  stand(false);
  toast(code ? fill(P.refused, { operation: payload.operation, code }) : fill(P.answered, { status: receipt.output?.status ?? '—', operation: payload.operation, run: receipt.runId.slice(0, 8) }));
}

// ------------------------------------------------------------------ the person's hands

let drag = /** @type {{ x: number, y: number, box: any, moved: boolean } | null} */ (null);
let swallowClick = false;
app.addEventListener('pointerdown', (ev) => {
  const cv = /** @type {HTMLElement} */ (ev.target).closest('.canvas');
  if (!cv || ev.button !== 0 || S?.view === 'sql') return;
  const svg = svgOf();
  drag = { x: ev.clientX, y: ev.clientY, box: cam.box ?? (svg ? wholeOf(svg) : null), moved: false };
});
addEventListener('pointermove', (ev) => {
  if (!drag || !drag.box) return;
  const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < CAM.drag) return;
  if (!drag.moved) { drag.moved = true; takeOver(); canvasOf()?.classList.add('is-dragging'); unpop(); }
  const cv = canvasOf(), svg = svgOf();
  if (!cv || !svg) return;
  const k = drag.box.w / cv.clientWidth;
  cam.box = { ...drag.box, x: drag.box.x - dx * k, y: drag.box.y - dy * k };
  setBox(svg, cam.box);
});
addEventListener('pointerup', () => { if (drag?.moved) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 0); } drag = null; canvasOf()?.classList.remove('is-dragging'); });
app.addEventListener('wheel', (ev) => {
  const cv = /** @type {HTMLElement} */ (ev.target).closest('.canvas'), svg = svgOf();
  if (!cv || !svg) return;
  ev.preventDefault();
  takeOver();
  const b = cam.box ?? wholeOf(svg), r = cv.getBoundingClientRect();
  const f = Math.exp(ev.deltaY * CAM.wheel);
  const px = b.x + ((ev.clientX - r.left) / r.width) * b.w, py = b.y + ((ev.clientY - r.top) / r.height) * b.h;
  cam.box = { x: px - (px - b.x) * f, y: py - (py - b.y) * f, w: b.w * f, h: b.h * f };
  setBox(svg, cam.box);
}, { passive: false });
// Prepare a revision from the exact selection displayed in the signed-in
// editor. No draft, authentication data or executable client script is exported.
async function exportBasis() {
  const editor = S.editor, active = D.active;
  if (editor?.id !== 'steps' || !active) return;
  const command = editor.key, entry = active.originals.get(command);
  const providers = [];
  try {
    const { stepsOf } = await import('./declaration.js');
    for (const step of stepsOf(entry.document) ?? []) {
      const { dependency, providerId } = step.configuration ?? {};
      if (!providerId || dependency?.objectKind !== 'DEPENDENCY') continue;
      const inspection = await read('/workspace/providers/' + encodeURIComponent(providerId) + '/inspection');
      const row = inspection.resultSets?.find((/** @type {any} */ x) => x.name === inspection.identityResultSet)?.rows?.[0];
      const digest = inspection.definitionDigest ?? (row?.definition_digest && 'sha256:' + row.definition_digest.replace(/^sha256:/, '').toLowerCase());
      if (inspection.status !== 'READ' || inspection.providerId !== providerId || !/^sha256:[a-f0-9]{64}$/.test(digest)) throw Error();
      const provider = await read('/workspace/declarations/' + digest);
      const semantics = provider.declaration?.semantics, ref = (semantics?.catalog ?? semantics)?.dependency?.definitionDigest;
      if (!provider.current || provider.id !== providerId || provider.digest !== digest || !/^sha256:[a-f0-9]{64}$/.test(ref)) throw Error();
      const selected = await read('/workspace/declarations/' + ref);
      if (!selected.current || selected.digest !== ref || selected.id !== dependency.id) throw Error();
      providers.push({ provider, selected });
    }
    if (editor !== S.editor || active !== D.active) return;
    const generation = active.manifest.generation;
    download({ name: command + '-' + generation + '.json', type: 'application/json',
      text: JSON.stringify({ command, generation, catalogDigest: active.catalogDigest, entry, providers }) });
  } catch { toast(D.surface.editors.steps.exportFailed); }
}
app.addEventListener('click', (ev) => {
  if (/** @type {HTMLElement} */ (ev.target).closest('[data-export-basis]')) return void exportBasis();
  if (swallowClick) { ev.preventDefault(); return; }
  const target = /** @type {HTMLElement} */ (ev.target);
  if (target.closest('[data-open-reader]') && D.readerReview) {
    const initial = readerStep(D.readerReview,readerStart(),'consumer:' + S.consumer);
    reader = readerStep(D.readerReview,initial,'review:' + S.sel.slice(5));
    render();
    return;
  }
  if (reader) {
    if (target.closest('[data-close-reader]')) { reader = null; render(); return; }
    const part = /** @type {HTMLElement | null} */ (target.closest('button[data-t], [role="button"][data-t]'));
    if (!part?.dataset.t || part.hasAttribute('disabled')) return;
    const t = part.dataset.t;
    reader = readerStep(D.readerReview,reader,t);
    render();
    if (t.startsWith('q:')) app.querySelector('.fk-catpage .fk-board')?.scrollIntoView({block:'start'});
    return;
  }
  if (!S) return;
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-cmd]'));
  if (!el || /** @type {any} */ (el).disabled) return;
  // A grid's headers and corner are pressed on pointerdown (with Shift, Ctrl and a drag); their click is the keyboard's.
  if (S.view === 'sql' && ev.detail > 0 && el.closest('.sx-grid')) return;
  let c = JSON.parse(el.dataset.cmd ?? '{}');
  if (c.pick && (ev.shiftKey || ev.ctrlKey || ev.metaKey)) c = { ...c, pick: { ...c.pick, shift: ev.shiftKey, ctrl: ev.ctrlKey || ev.metaKey } };
  if (S.view === 'sql') syncCaret();
  void dispatch(c);
}, true);
app.addEventListener('keydown', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target);
  if ((ev.key === 'Enter' || ev.key === ' ') && el.matches?.('[role="button"][data-cmd]:not(button)')) { ev.preventDefault(); void dispatch(JSON.parse(el.dataset.cmd ?? '{}')); }
});
// The dock is the shell's, beside the page: its presses and the words typed into it go to the one step, as Maintenance's do.
dockSurface.addEventListener('click', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-cmd]'));
  if (!el || /** @type {any} */ (el).disabled) return;
  void dispatch(JSON.parse(el.dataset.cmd ?? '{}'));
});
/**
 * What a field steps into the form: its value, or, for a field only the typing holds (a secret's masked field, vault.js), whether something
 * is typed in it, never what. @param {HTMLInputElement} el
 */
const typedFormOf = (el) => (el.hasAttribute('data-typed-only') ? { secretTyped: el.value.length > 0 } : { [/** @type {string} */ (el.dataset.form)]: el.value });
dockSurface.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (!el.dataset.form) return;
  S = step(S, { form: typedFormOf(el) }, D);
  render({ glide: false });
});
/** The shell's sheet, palette or a dialog over the page: its keys are its own. */
const overlaid = () => !!document.querySelector('[data-pp-overlay]:not([hidden]), dialog[open]');
// SQL's keys first, before the shell's (a capture on the window): only for a key pressed in the page, or with nothing focused.
addEventListener('keydown', (ev) => {
  if (S?.view !== 'sql' || overlaid()) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  if (el !== document.body && !app.contains(el)) return;
  if (sqlKey(ev)) ev.stopPropagation();
}, true);
addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !ev.defaultPrevented && !overlaid()) void dispatch({ up: true }); });
// Read only the file the person selected for the need still open.
app.addEventListener('change', async ev => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.hasAttribute('data-comparison')) { advance({ compare: Number(el.value) }); return; }
  const fixtureList = el.dataset.fixtureList, file = el.files?.[0];
  if (!file || !S || S.publishing) return;
  if (el.hasAttribute('data-steps-file')) {
    const { editor, form } = S;
    el.value = '';
    let revisionFile = null;
    try { revisionFile = JSON.parse(await file.text()); } catch { /* Report invalid JSON in the editor. */ }
    if (S?.editor === editor && S?.form === form && !S.publishing) advance({ revisionFile });
    return;
  }
  if (!fixtureList) return;
  const { consumer, sel } = S;
  el.value = '';
  let rows = null;
  try { rows = JSON.parse(await file.text()); } catch { /* The step reports the invalid list. */ }
  if (S?.consumer === consumer && S.sel === sel && !S.publishing) advance({ fixtureList, rows });
});
// Keep the same filter when background receipt reads redraw the lens. Filtering
// never fetches a document, admits a run or changes the selected capability.
/** @param {HTMLInputElement} picker */
function filterCommands(picker) {
  const list = app.querySelector('#catalogue-options');
  const query = picker.value.trim().toLowerCase();
  let count = 0;
  for (const item of list?.querySelectorAll('button') ?? []) {
    const name = item.querySelector('b')?.textContent ?? '';
    const route = item.querySelector('small')?.textContent ?? '';
    item.hidden = !name.toLowerCase().includes(query) && !route.toLowerCase().includes(query);
    if (!item.hidden) count++;
  }
  const empty = list?.querySelector('p');
  if (empty) empty.hidden = count > 0;
}
app.addEventListener('keydown', (ev) => {
  const picker = /** @type {HTMLInputElement} */ (ev.target);
  if (ev.isComposing || ev.key !== 'Enter' || !picker.hasAttribute('data-command-list')) return;
  const id = picker.value.trim().toLowerCase();
  const matches = [...app.querySelectorAll('#catalogue-options button:not([hidden])')];
  const chosen = matches.find(b => b.getAttribute('data-t') === 'browse:' + id) ?? matches[0];
  if (chosen instanceof HTMLButtonElement) {
    ev.preventDefault();
    chosen.click();
  }
});
app.addEventListener('input', (ev) => {
  const picker = /** @type {HTMLInputElement} */ (ev.target);
  if (picker.hasAttribute('data-command-list')) {
    filterCommands(picker);
    return;
  }
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (muted) return;
  if (el.dataset.ui) { void dispatch({ ui: { [el.dataset.ui]: Number(el.value) } }); return; }
  if (!el.dataset.form) return;
  if (el.matches('.sx-ta')) { typeSql(/** @type {any} */ (el), /** @type {InputEvent} */ (ev)); return; }
  S = step(S, { form: typedFormOf(el) }, D);
  render({ glide: false });
});
/** A part's popup: in SQL only an object's, in Object Explorer. @param {Element | null} el */
const popFor = (el) => { const t = /** @type {HTMLElement | null} */ (el)?.dataset.t; if (S && t && (S.view !== 'sql' || t.startsWith('obj:'))) pop(t); };
app.addEventListener('pointerover', (ev) => { if (drag?.moved) return; popFor(/** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t], .gp-ico[data-t]')); });
app.addEventListener('pointerout', (ev) => { const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t], .gp-ico[data-t]'); if (el && !el.contains(/** @type {Node | null} */ (ev.relatedTarget))) unpop(); });
app.addEventListener('focusin', (ev) => popFor(/** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t], .gp-ico[data-t]')));
app.addEventListener('focusout', () => unpop());
addEventListener('resize', () => { cam.key = ''; render({ glide: false }); });
addEventListener('popstate', () => {
  if (!S) return;
  const was = S.view;
  S = at({ ...S, toast: null });
  if (was !== S.view) enterView();
  unpop();
  render();
  if (needsHistory()) void loadHistory();
  if (!D.readingActive) void openAddress();
});

// ------------------------------------------------------------------ SQL: the clock, what a command asks of the page, and the person's hands

const L = A.look.sql, KS = A.kinds.sql;
const taOf = () => /** @type {HTMLTextAreaElement | null} */ (app.querySelector('.sx-ta'));
/** A point in the page, where it is in SQL's workspace (a right-click menu stands there). @param {number} x @param {number} y @returns {[number, number]} */
const atOf = (x, y) => { const r = app.querySelector('.sx')?.getBoundingClientRect(); return r ? [x - r.left, y - r.top] : [x, y]; };
const clampTo = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.round(Math.max(lo, Math.min(hi, v)));

// The clock: a running query's elapsed time moves on in real time; its answer ends it.
let clockId = 0, clockAt = 0;
function clockRun() {
  if (clockId || !S || !runningOf(S)) return;
  clockAt = performance.now();
  clockId = window.setTimeout(clockTick, L.tickMs);
}
function clockTick() {
  clockId = 0;
  if (!runningOf(S)) return;
  const now = performance.now(), ms = now - clockAt;
  clockAt = now;
  S = step(S, { tick: ms }, D);
  if (S.view === 'sql') render({ glide: false });
  clockRun();
}

// What a command asks of the page.
let muted = false;
/** An edit made through the text box's own undo: only the part that differs is replaced, so Ctrl+Z takes it back. @param {HTMLTextAreaElement} ta @param {string} b */
function editThrough(ta, b) {
  const a = ta.value;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j += 1;
  const top = ta.scrollTop, left = ta.scrollLeft, put = b.slice(i, b.length - j);
  muted = true;
  try {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(i, a.length - j);
    if (!document.execCommand(put ? 'insertText' : 'delete', false, put) || ta.value !== b) ta.value = b;
  } finally { muted = false; }
  ta.scrollTop = top; ta.scrollLeft = left;
}
/** Scroll the editor so a place in it shows. @param {HTMLTextAreaElement} ta @param {number} at */
function revealCaret(ta, at) {
  const cs = getComputedStyle(ta), lh = parseFloat(cs.lineHeight) || L.line, pad = parseFloat(cs.paddingTop) || 0;
  const y = pad + (posOf(ta.value, at).ln - 1) * lh;
  if (y < ta.scrollTop || y + lh > ta.scrollTop + ta.clientHeight) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
  syncCode();
}
const FOCUS = /** @type {Record<string, string>} */ ({ find: '[data-t="input:find"]', goto: '[data-t="input:line"]', editor: '.sx-ta', db: '.sx-db-b.on' });
/** @param {string} text */
function copyText(text) {
  const by = () => { const was = /** @type {HTMLElement | null} */ (document.activeElement); const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-9999px;opacity:0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); was?.focus?.({ preventScroll: true }); };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(by); else by();
}
/** @param {{ name: string, type: string, text: string }} f */
function download(f) {
  const u = URL.createObjectURL(new Blob([f.text], { type: f.type }));
  const a = Object.assign(document.createElement('a'), { href: u, download: f.name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
/** The text box's own command: undo, redo, cut, copy, paste, select all. @param {HTMLTextAreaElement} ta @param {string} op */
function nativeOp(ta, op) {
  ta.focus({ preventScroll: true });
  if (op === 'selectAll') { ta.select(); return; }
  if (op === 'paste') { navigator.clipboard?.readText?.().then((t) => { ta.focus({ preventScroll: true }); document.execCommand('insertText', false, t); }, () => {}); return; }
  document.execCommand(op);
}
const fileIn = Object.assign(document.createElement('input'), { type: 'file', accept: '.sql,.txt,text/plain', hidden: true });
surface.appendChild(fileIn);
fileIn.addEventListener('change', async () => { const f = fileIn.files?.[0]; fileIn.value = ''; if (f) void dispatch({ opened: { name: f.name, text: await f.text() } }); });

/** Before drawing, an edit through the text box's undo; after, the selection, the focus, the clipboard, a download, a file to open, the text box's own command. @param {'before' | 'after'} phase */
function sqlFx(phase) {
  const fx = S.fx;
  if (!fx) return;
  const ta = taOf();
  if (phase === 'before') { if (fx.text != null && ta && ta.value !== fx.text) editThrough(ta, fx.text); return; }
  S = { ...S, fx: null };
  const sel = fx.sel ?? fx.select;
  if (sel && ta) { try { ta.setSelectionRange(sel[0], sel[1]); } catch { /* not a text box now */ } if (!fx.keep) ta.focus({ preventScroll: true }); revealCaret(ta, sel[0]); }
  if (fx.focus) { const el = /** @type {HTMLElement | null} */ (app.querySelector(FOCUS[fx.focus] ?? '')); el?.focus({ preventScroll: true }); if (el instanceof HTMLInputElement) el.select(); }
  if (fx.copy != null) copyText(fx.copy);
  if (fx.download) download(fx.download);
  if (fx.open) fileIn.click();
  if (fx.native && ta) nativeOp(ta, fx.native);
}

// The editor: the source under it follows its scroll (and IntelliSense's list with it); the caret is kept in the state; each tab keeps its place.
/** Each tab's scroll, for the page's life. @type {Map<string, [number, number]>} */
const scrolls = new Map();
let lastTab = /** @type {string | null} */ (null);
function syncCode() {
  const ta = taOf(), hl = /** @type {HTMLElement | null} */ (app.querySelector('.sx-hl'));
  if (!ta || !hl) return;
  hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft;
  const code = /** @type {HTMLElement} */ (ta.parentElement);
  code.style.setProperty('--st', `${ta.scrollTop}px`); code.style.setProperty('--sl', `${ta.scrollLeft}px`);
  if (S.Q.at && lastTab === S.Q.at) scrolls.set(S.Q.at, [ta.scrollTop, ta.scrollLeft]);
}
app.addEventListener('scroll', (ev) => { if (/** @type {HTMLElement} */ (ev.target).matches?.('.sx-ta')) syncCode(); }, true);
/** The caret and selection the person left, into the state. Returns whether they moved. */
function syncCaret() {
  const ta = taOf(), tab = S?.view === 'sql' ? tabOf(S) : null;
  if (!ta || !tab || tab.text == null || ta.value !== tab.text) return false;
  const c = [ta.selectionStart, ta.selectionEnd];
  if (tab.sel?.[0] === c[0] && tab.sel?.[1] === c[1]) return false;
  S = step(S, { caret: c }, D);
  return true;
}
let caretFrame = 0;
document.addEventListener('selectionchange', () => {
  if (muted || caretFrame || document.activeElement !== taOf()) return;
  caretFrame = requestAnimationFrame(() => { caretFrame = 0; if (syncCaret()) render({ glide: false }); });
});
/** A keystroke in the editor: the text and the caret, and IntelliSense's list as a word is typed. @param {HTMLTextAreaElement} ta @param {InputEvent} ev */
function typeSql(ta, ev) {
  S = step(S, { form: { sql: ta.value } }, D);
  S = step(S, { caret: [ta.selectionStart, ta.selectionEnd] }, D);
  const how = ev.inputType ?? '';
  if ((how === 'insertText' && /[\w.[]$/.test(ev.data ?? '')) || (S.Q.suggest && how.startsWith('delete'))) S = step(S, { suggest: 'auto' }, D);
  render({ glide: false });
}

let revealAt = false;
let keptJson = JSON.stringify(keptUi ?? null);
/** After SQL is drawn: a tab switched to gets back its caret and scroll, the grid's active cell shows, a right-click menu stays on the screen, and the layout is kept. */
function afterSql() {
  const ta = taOf(), tab = tabOf(S);
  if (ta && tab && tab.id !== lastTab) {
    const sel = tab.sel ?? [0, 0];
    try { ta.setSelectionRange(sel[0], sel[1]); } catch { /* not a text box now */ }
    const sc = scrolls.get(tab.id) ?? [0, 0];
    ta.scrollTop = sc[0]; ta.scrollLeft = sc[1];
  }
  lastTab = tab?.id ?? null;
  syncCode();
  if (revealAt) { revealAt = false; app.querySelector('.sx-gw:focus-within td.at, .sx-gw:focus td.at')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  const ctx = /** @type {HTMLElement | null} */ (app.querySelector('.sx-ctx:not(.at-default)')), box = app.querySelector('.sx')?.getBoundingClientRect();
  if (ctx && box) {
    const r = ctx.getBoundingClientRect();
    if (r.right > box.right - 4) ctx.style.left = `${Math.max(4, box.width - r.width - 4)}px`;
    if (r.bottom > box.bottom - 4) ctx.style.top = `${Math.max(4, box.height - r.height - 4)}px`;
  }
  const { full, ...keep } = S.Q.ui;
  const j = JSON.stringify(keep);
  if (j !== keptJson) { keptJson = j; try { localStorage.setItem(KEPT_UI, j); } catch { /* the browser keeps nothing */ } }
}

// The keys: kinds.json `sql.commands`, as SSMS has them, chords too; a key the text box owns (native) is left to it.
/** A key as the commands name it: Ctrl, Shift, Alt, then the key. @param {string} spec */
const normKey = (spec) => { const p = spec.split('+'); const k = /** @type {string} */ (p.pop()); return `${p.includes('Ctrl') ? 'Ctrl+' : ''}${p.includes('Shift') ? 'Shift+' : ''}${p.includes('Alt') ? 'Alt+' : ''}${k}`; };
/** @param {KeyboardEvent} ev */
const strokeOf = (ev) => {
  const c = ev.code;
  const k = /^Key[A-Z]$/.test(c) ? c.slice(3) : /^Digit\d$/.test(c) ? c.slice(5) : c === 'Period' ? '.' : c === 'Comma' ? ',' : c === 'Space' ? 'Space' : c === 'Pause' ? 'Pause' : ev.key;
  return `${ev.ctrlKey || ev.metaKey ? 'Ctrl+' : ''}${ev.shiftKey ? 'Shift+' : ''}${ev.altKey ? 'Alt+' : ''}${k}`;
};
const KEYMAP = Object.entries(KS.commands).flatMap(([id, c]) => (/** @type {any} */ (c).keys ?? []).map((/** @type {string} */ k) => ({ id, strokes: k.split(' ').map(normKey), native: !!(/** @type {any} */ (c).native), in: /** @type {any} */ (c).in ?? null })));
let chord = /** @type {string | null} */ (null);

/** One of SQL's keys, as SSMS answers it. Returns whether it was SQL's. @param {KeyboardEvent} ev */
function sqlKey(ev) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(ev.key)) return false;
  const el = /** @type {HTMLElement} */ (ev.target);
  const gw = /** @type {HTMLElement | null} */ (el.closest?.('.sx-gw'));
  const where = el.matches?.('.sx-ta') ? 'editor' : gw ? 'grid' : null;
  const g = gw ? Number(gw.dataset.g) : undefined;
  const run = (/** @type {string} */ id) => { ev.preventDefault(); syncCaret(); if (enabledOf(S, D, id, { g })) void dispatch(cmdOf(S, D, id, { g })); return true; };
  // A dialog takes its own keys.
  if (S.Q.dialog) {
    if (ev.key === 'Enter' && el.matches?.('[data-form="line"]')) { ev.preventDefault(); void dispatch({ gotoLine: true }); return true; }
    return false;
  }
  // A menu open: up and down through its items, left and right through the menu bar.
  if (S.Q.menu && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
    ev.preventDefault();
    const items = /** @type {HTMLElement[]} */ ([...app.querySelectorAll('.sx-menu .sx-mi:not(:disabled)')]);
    const i = items.indexOf(/** @type {HTMLElement} */ (document.activeElement)), d = ev.key === 'ArrowDown' ? 1 : -1;
    items[i < 0 ? (d > 0 ? 0 : items.length - 1) : (i + d + items.length) % items.length]?.focus();
    return true;
  }
  if (S.Q.menu?.bar && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
    ev.preventDefault();
    const bars = KS.menus.map((/** @type {any} */ m) => m.id), i = bars.indexOf(S.Q.menu.bar);
    const next = bars[(i + (ev.key === 'ArrowRight' ? 1 : -1) + bars.length) % bars.length];
    void dispatch({ menu: { bar: next, hover: true } });
    /** @type {HTMLElement | null} */ (app.querySelector(`.sx-mbb[data-bar="${CSS.escape(next)}"]`))?.focus();
    return true;
  }
  // IntelliSense's list, while it is open.
  const sg = S.Q.suggest;
  if (sg && where === 'editor') {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); void dispatch({ suggestMove: ev.key === 'ArrowDown' ? 1 : -1 }); return true; }
    if (ev.key === 'PageDown' || ev.key === 'PageUp') { ev.preventDefault(); void dispatch({ suggestMove: (ev.key === 'PageDown' ? 1 : -1) * L.suggestRows }); return true; }
    if ((ev.key === 'Enter' || ev.key === 'Tab') && !ev.shiftKey && !ev.ctrlKey) { ev.preventDefault(); void dispatch({ suggestPick: sg.i }); return true; }
  }
  // A splitter, moved by the arrow keys.
  const split = /** @type {HTMLElement | null} */ (el.closest?.('[data-split]'));
  if (split && /^Arrow/.test(ev.key)) {
    const id = /** @type {string} */ (split.dataset.split), u = S.Q.ui;
    const d = id === 'pane' ? (ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowDown' ? -1 : 0) : (ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0) * (id === 'props' ? -1 : 1);
    if (!d) return false;
    ev.preventDefault();
    const key = id === 'explorer' ? 'explorerW' : id === 'props' ? 'propsW' : 'paneH';
    void dispatch({ ui: { [key]: u[key] + d * L.splitStep } }).then(() => /** @type {HTMLElement | null} */ (app.querySelector(`[data-split="${id}"]`))?.focus());
    return true;
  }
  // A grid's active cell, moved by the keys (Shift grows the selection).
  if (where === 'grid' && el === gw && !ev.altKey) {
    const big = 1e6, pg = L.page;
    const mv = /** @type {Record<string, [number, number]>} */ ({ ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1], PageDown: [pg, 0], PageUp: [-pg, 0], Home: ev.ctrlKey ? [-big, -big] : [0, -big], End: ev.ctrlKey ? [big, big] : [0, big] })[ev.key];
    if (mv) { ev.preventDefault(); revealAt = true; void dispatch({ pick: { g, move: mv, shift: ev.shiftKey } }); return true; }
  }
  // The fields' Enter: the filter opens its first match, Find finds the next (Shift the one before), Replace replaces.
  if (ev.key === 'Enter') {
    if (el.matches?.('[data-form="filter"]')) { ev.preventDefault(); /** @type {HTMLElement | null} */ (app.querySelector('.sx-tree [data-first]'))?.click(); return true; }
    if (el.matches?.('[data-form="find"]')) { ev.preventDefault(); void dispatch({ findNext: ev.shiftKey ? -1 : 1 }).then(() => /** @type {HTMLElement | null} */ (app.querySelector('[data-t="input:find"]'))?.focus()); return true; }
    if (el.matches?.('[data-form="with"]')) { ev.preventDefault(); void dispatch({ replaceOne: true }).then(() => /** @type {HTMLElement | null} */ (app.querySelector('[data-t="input:with"]'))?.focus()); return true; }
  }
  // The commands' keys: a chord's second key, a chord begun (only with the focus in SQL: elsewhere Ctrl+K is the shell's palette), or a key
  // of its own (the one for where the focus is, first).
  const s = strokeOf(ev);
  const fits = (/** @type {any} */ b) => !b.in || b.in === where;
  if (chord) {
    const first = chord;
    chord = null;
    const b = KEYMAP.find((x) => x.strokes.length === 2 && x.strokes[0] === first && x.strokes[1] === s && fits(x));
    if (b) return run(b.id);
  }
  if (app.querySelector('.sx')?.contains(el) && KEYMAP.some((x) => x.strokes.length === 2 && x.strokes[0] === s && fits(x))) { ev.preventDefault(); chord = s; return true; }
  const hits = KEYMAP.filter((x) => x.strokes.length === 1 && x.strokes[0] === s && fits(x));
  const b = hits.find((x) => x.in) ?? hits[0];
  if (!b || b.native) return false;
  return run(b.id);
}

// The pointer: splitters and a grid's column edges dragged, a grid's cells selected by press and drag, a menu closed by a press outside it.
/** @type {any} */
let sx = null;
const VAR = /** @type {Record<string, string>} */ ({ explorer: '--sx-ew', props: '--sx-pw', pane: '--sx-ph' });
const UIKEY = /** @type {Record<string, string>} */ ({ explorer: 'explorerW', props: 'propsW', pane: 'paneH' });
/** What a press in a grid picks: a cell, a row's number, a column's header, or the corner. @param {Element} el */
function gridPart(el) {
  const p = /** @type {HTMLElement | null} */ (el.closest('.sx-grid td[data-cell], .sx-grid th[data-rowh], .sx-grid th[data-colh], .sx-grid th.sx-corner'));
  if (!p) return null;
  const gw = /** @type {HTMLElement} */ (p.closest('.sx-gw')), g = Number(gw.dataset.g);
  if (p.dataset.cell) { const [, r, c] = p.dataset.cell.split(':').map(Number); return { gw, g, kind: 'cell', r, c }; }
  if (p.dataset.rowh) return { gw, g, kind: 'row', r: Number(p.dataset.rowh.split(':')[1]), c: 0 };
  if (p.dataset.colh) return { gw, g, kind: 'col', r: 0, c: Number(p.dataset.colh.split(':')[1]) };
  return { gw, g, kind: 'all', r: 0, c: 0 };
}
app.addEventListener('pointerdown', (ev) => {
  if (S?.view !== 'sql') return;
  const el = /** @type {HTMLElement} */ (ev.target);
  if (ev.button === 1 && el.closest('.sx-tab')) { ev.preventDefault(); return; }
  if (S.Q.menu && !el.closest('.sx-menu, .sx-mbb, [data-cmd]')) void dispatch({ menu: null });
  if (ev.button !== 0) return;
  const split = /** @type {HTMLElement | null} */ (el.closest('[data-split]'));
  if (split) {
    const id = /** @type {string} */ (split.dataset.split), u = S.Q.ui;
    const main = app.querySelector('.sx-main');
    const hiPane = main ? main.clientHeight - L.editorMin - [...main.querySelectorAll(':scope > .sx-tabs, :scope > .sx-info')].reduce((a, x) => a + /** @type {HTMLElement} */ (x).offsetHeight, 0) - L.split : u.paneH;
    sx = { kind: 'split', id, x: ev.clientX, y: ev.clientY, from: u[UIKEY[id]], v: null, lo: id === 'explorer' ? L.explorerMin : id === 'props' ? L.propsMin : L.paneMin, hi: id === 'explorer' ? L.explorerMax : id === 'props' ? L.propsMax : Math.max(L.paneMin, hiPane) };
    split.classList.add('is-dragging');
    // The design marks its document while a splitter or a column is dragged; the page's document is the shell's, so the page marks its surface.
    surface.classList.add('sx-dragging', id === 'pane' ? 'sx-row' : 'sx-col');
    ev.preventDefault();
    return;
  }
  const cr = /** @type {HTMLElement | null} */ (el.closest('[data-colw]'));
  if (cr) {
    const [g, c] = /** @type {string} */ (cr.dataset.colw).split(':').map(Number);
    const tab = tabOf(S), grid = tab?.out?.grids?.[g];
    if (!grid) return;
    const w = tab.colw?.[g] ?? widthsOf(D, grid);
    sx = { kind: 'col', g, c, x: ev.clientX, from: w[c], sum: L.rowHead + w.reduce((/** @type {number} */ a, /** @type {number} */ x) => a + x, 0), table: cr.closest('table'), v: null };
    surface.classList.add('sx-dragging', 'sx-col');
    ev.preventDefault(); ev.stopPropagation();
    return;
  }
  const p = gridPart(el);
  if (p) {
    const mods = { shift: ev.shiftKey, ctrl: ev.ctrlKey || ev.metaKey };
    const pick = p.kind === 'all' ? { g: p.g, all: true } : p.kind === 'row' ? { g: p.g, r: p.r, row: true, ...mods } : p.kind === 'col' ? { g: p.g, c: p.c, col: true, ...mods } : { g: p.g, r: p.r, c: p.c, ...mods };
    ev.preventDefault();
    p.gw.focus({ preventScroll: true });
    void dispatch({ pick });
    sx = p.kind === 'all' ? null : { kind: 'pick', g: p.g, what: p.kind, last: `${p.r}:${p.c}`, next: null, frame: 0 };
  }
}, true);
addEventListener('pointermove', (ev) => {
  if (!sx) return;
  if (sx.kind === 'split') {
    const d = sx.id === 'explorer' ? ev.clientX - sx.x : sx.id === 'props' ? sx.x - ev.clientX : sx.y - ev.clientY;
    sx.v = clampTo(sx.from + d, sx.lo, sx.hi);
    /** @type {HTMLElement | null} */ (app.querySelector('.sx'))?.style.setProperty(VAR[sx.id], `${sx.v}px`);
  } else if (sx.kind === 'col') {
    const gz = S.Q.ui.gridZoom / 100;
    sx.v = clampTo(sx.from + (ev.clientX - sx.x) / gz, L.colMin, L.colMax);
    const col = /** @type {HTMLElement | undefined} */ (sx.table?.querySelectorAll('col')[sx.c + 1]);
    if (col) col.style.width = `calc(${sx.v}px * var(--sx-gz))`;
    if (sx.table) sx.table.style.width = `calc(${sx.sum - sx.from + sx.v}px * var(--sx-gz))`;
  } else if (sx.kind === 'pick' && ev.buttons & 1) {
    const under = document.elementFromPoint(ev.clientX, ev.clientY);
    const p = under ? gridPart(under) : null;
    if (!p || p.g !== sx.g || p.kind === 'all') return;
    const k = sx.what === 'row' ? `${p.r}:0` : sx.what === 'col' ? `0:${p.c}` : `${p.r}:${p.c}`;
    if (k === sx.last) return;
    sx.last = k;
    sx.next = { g: sx.g, r: p.r, c: p.c, drag: true, ...(sx.what === 'row' ? { row: true } : sx.what === 'col' ? { col: true } : {}) };
    if (!sx.frame) sx.frame = requestAnimationFrame(() => { if (!sx || sx.kind !== 'pick') return; sx.frame = 0; if (sx.next) void dispatch({ pick: sx.next }); sx.next = null; });
  }
});
addEventListener('pointerup', () => {
  if (!sx) return;
  const was = sx;
  sx = null;
  surface.classList.remove('sx-dragging', 'sx-row', 'sx-col');
  for (const x of app.querySelectorAll('.sx-split.is-dragging')) x.classList.remove('is-dragging');
  if (was.kind === 'split' && was.v != null) void dispatch({ ui: { [UIKEY[was.id]]: was.v } });
  if (was.kind === 'col' && was.v != null) void dispatch({ colw: { g: was.g, c: was.c, w: was.v } });
  if (was.kind === 'pick' && was.next) { cancelAnimationFrame(was.frame); void dispatch({ pick: was.next }); }
});
app.addEventListener('dblclick', (ev) => {
  if (S?.view !== 'sql') return;
  const el = /** @type {HTMLElement} */ (ev.target);
  const split = /** @type {HTMLElement | null} */ (el.closest('[data-split]'));
  if (split) { const k = UIKEY[/** @type {string} */ (split.dataset.split)]; void dispatch({ ui: { [k]: uiOf(D)[k] } }); return; }
  const cr = /** @type {HTMLElement | null} */ (el.closest('[data-colw]'));
  if (cr) { const [g, c] = /** @type {string} */ (cr.dataset.colw).split(':').map(Number); void dispatch({ colw: { g, c, fit: true } }); }
});

// A right-click opens the menu the part names, where it was pressed; the menu bar's menus follow the pointer once one is open.
app.addEventListener('contextmenu', (ev) => {
  if (S?.view !== 'sql') return;
  const t = /** @type {HTMLElement} */ (ev.target), el = /** @type {HTMLElement | null} */ (t.closest('[data-menu]'));
  if (!el) return;
  ev.preventDefault();
  const m = { ...JSON.parse(el.dataset.menu ?? '{}').menu, at: atOf(ev.clientX, ev.clientY) };
  const td = /** @type {HTMLElement | null} */ (t.closest('td[data-cell]'));
  if (td) { const [, r, c] = /** @type {string} */ (td.dataset.cell).split(':').map(Number); m.r = r; m.c = c; }
  syncCaret();
  void dispatch({ menu: m });
});
app.addEventListener('pointerover', (ev) => {
  if (S?.view !== 'sql' || !S.Q.menu?.bar) return;
  const b = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.sx-mbb'));
  if (b && b.dataset.bar !== S.Q.menu.bar) void dispatch({ menu: { bar: b.dataset.bar, hover: true } });
});

// Tabs: a middle click closes one; a tab dragged along the strip moves. An object dragged from Object Explorer drops its name into the editor.
app.addEventListener('auxclick', (ev) => {
  if (ev.button !== 1 || S?.view !== 'sql') return;
  const t = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.sx-tab[data-tab]'));
  if (t) { ev.preventDefault(); void dispatch({ close: t.dataset.tab }); }
});
const TABMIME = 'application/x-sql-tab';
app.addEventListener('dragstart', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target);
  const t = /** @type {HTMLElement | null} */ (el.closest?.('.sx-tab[data-tab]'));
  if (t && ev.dataTransfer) { ev.dataTransfer.setData(TABMIME, /** @type {string} */ (t.dataset.tab)); ev.dataTransfer.effectAllowed = 'move'; t.classList.add('is-dragged'); return; }
  const o = /** @type {HTMLElement | null} */ (el.closest?.('.sx-obj[data-drag]'));
  if (o && ev.dataTransfer) { ev.dataTransfer.setData('text/plain', /** @type {string} */ (o.dataset.drag)); ev.dataTransfer.effectAllowed = 'copy'; unpop(); }
});
app.addEventListener('dragover', (ev) => {
  if (!ev.dataTransfer?.types.includes(TABMIME)) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  if (!el.closest('.sx-tabs')) return;
  ev.preventDefault();
  const t = el.closest('.sx-tab[data-tab]');
  for (const x of app.querySelectorAll('.sx-tab.drop-before')) if (x !== t) x.classList.remove('drop-before');
  t?.classList.add('drop-before');
});
app.addEventListener('drop', (ev) => {
  const id = ev.dataTransfer?.getData(TABMIME);
  if (!id) return;
  ev.preventDefault();
  const t = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.sx-tab[data-tab]'));
  void dispatch({ moveTab: { id, before: t?.dataset.tab ?? null } });
});
app.addEventListener('dragend', () => { for (const x of app.querySelectorAll('.is-dragged, .drop-before')) x.classList.remove('is-dragged', 'drop-before'); });

// Ctrl+wheel zooms the editor, or the results under the pointer.
let wheelSum = 0;
app.addEventListener('wheel', (ev) => {
  if (S?.view !== 'sql' || !(ev.ctrlKey || ev.metaKey)) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  const k = el.closest('.sx-code') ? 'zoom' : el.closest('.sx-gw, .sx-text') ? 'gridZoom' : null;
  if (!k) return;
  ev.preventDefault();
  wheelSum += ev.deltaY;
  if (Math.abs(wheelSum) < 50) return;
  void dispatch({ ui: { [k]: wheelSum < 0 ? '+' : '-' } });
  wheelSum = 0;
}, { passive: false });

// ------------------------------------------------------------------ start: the reads, once everything above stands

const historyPath = `/workspace/retained-runs?${new URLSearchParams({ limit: '200', capabilityId: PUBLISHER.capability })}`;

/** @type {ReturnType<typeof publisherHistory> | null} */
let lineage = null;

// A generation link, a consumer's activation evidence and the receipts Publishing's store
// stands on may be older than the opening receipts. Stop looking as soon as the person
// moves away or we find it.
function needsHistory() {
  const { kind, key } = partOf(S.sel);
  return (S.view === 'catalogue' && kind === 'gen' && !genOf(S, key))
    || (S.view === 'consumer' && D.active && !D.catalogue.activation)
    || (S.view === 'publish' && !!(D.index || D.active) && readsMoreHistory(D.storeFailure, D.history))
    || (S.view === 'ready' && !!D.ready && activationUnread(receipts, D.ready.readyStore.pointer.digest) && !!D.history && D.history.read < D.history.total);
}
async function loadHistory() {
  if (!lineage || lineage.state.busy) return;
  const { state, more } = lineage;
  do {
    if (state.read >= state.total) return;
    const batch = more();
    if (state.read && S.view === 'catalogue') render({ glide: false });
    await batch;
    if (lineage?.state !== state) return;
    updateHistory();
    render({ glide: false });
  } while (needsHistory());
}
function updateHistory() {
  D.catalogue = catalogueNow();
  S = { ...S, ...generationsOf(D) };
  storeNow();
}
async function readHistory() {
  lineage = null;
  outputs.clear();
  const rows = retainedRows(await read(historyPath).catch(() => null))
    ?.sort((a, b) => String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? ''))) ?? null;
  // A run with no receipt stays among the store's runs, drawn from its admission, writing or settled: it withholds nothing (CAT-STATE).
  historyRows = rows ?? [];
  newest.set(PUBLISHER.capability, Promise.resolve(rows?.find(r => r.state === 'completed') ?? null));
  // A receipt read again replaces the one held; the receipts stay newest first, in the history's order (a run this page admitted
  // since is newer than every row).
  const order = new Map((rows ?? []).map((r, i) => [r.runId, i]));
  /** @type {ReturnType<typeof publisherHistory>} */
  let current;
  current = publisherHistory(rows, receiptRead, batch => {
    if (lineage !== current) return;
    const byId = new Map(receipts.map((r) => [r.runId, r]));
    for (const b of batch) byId.set(b.runId, b);
    receipts = [...byId.values()].sort((a, b) => (order.get(a.runId) ?? -1) - (order.get(b.runId) ?? -1));
    // Release the newest receipt immediately. Project subsequent receipts once per page.
    if (D.readingLatest) {
      D.readingLatest = false;
      updateHistory();
      render({ glide: false });
    }
  });
  lineage = current;
  D.history = current.state;
  if (!rows?.length) {
    D.readingLatest = false;
    updateHistory();
    render({ glide: false });
  } else {
    void loadHistory();
    if (S.view === 'publish') void readMeasured(historyRows);
  }
  return rows;
}

/**
 * The runs publishing.json `measured` names, by their IDs through the published receipt read, once: the findings and the rates stand
 * on them, so the page reads them rather than any figure the design holds. Each listed in the publisher's history is read; one that is
 * not stays unread, and the store says what it waits on. @param {any[]} rows
 */
async function readMeasured(rows) {
  const want = measuredRunsOf(A.publishing).filter((id) => rows.some((r) => r.runId === id) && !measured.some((m) => m.runId === id && m.output));
  if (!want.length) return;
  const got = await Promise.all(want.map(receiptRead));
  if (historyRows !== rows) return;
  measured = [...measured.filter((m) => !want.includes(m.runId)), ...got];
  storeNow();
  if (S.view === 'publish') render({ glide: false });
}

/**
 * Read again (decision 19): the active catalogue and the publisher's receipts read again, as queries. It admits no run; a run with no
 * receipt never needed closing. What it read is drawn among the page's reads.
 */
async function readAgain() {
  if (S.publishing || D.readingActive) return;
  D.readingActive = true;
  if (!D.readingLatest) {
    D.readingLatest = true;
    void readHistory();
  }
  if (S.view === 'ready') void readReady();
  render({ glide: false });
  await readCommands();
  toast(D.index || D.active ? D.surface.publishing.live.read : fill(P.unavailable, { why: D.readFailure }));
}

async function readEstate() {
  const estate = await catalogueRead(read).catch(() => null);
  if (!estate) return;
  listed = D.estate = estate.map((/** @type {any} */ c) => c.capabilityId ?? c.id);
  D.declarations = estate.length;
  S = { ...S, ...generationsOf(D) };
  render({ glide: false });
}

/** The current publisher requires every original for edits and exposes no single-document
 * query yet. Keep that read out of listing, navigation, and receipt updates. */
async function readDeclarations() {
  if (D.active) return true;
  if (D.readingActive) return false;
  D.readingActive = true;
  toast(P.commands);
  const t0 = performance.now();
  const result = await readActive();
  D.readingActive = false;
  if (!result.active || (D.index && result.active.catalogDigest !== D.index.catalogDigest)) {
    D.readFailure = result.readFailure ?? 'HOST_CATALOG_CHANGED';
    toast(fill(P.unavailable, { why: D.readFailure }));
    return false;
  }
  const { manifest, manifestBytes, commands } = result.active;
  seen.reads.push({ what: 'active', key: manifest.generation, ms: Math.ceil(performance.now() - t0),
    bytes: manifestBytes + commands.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + c.document.bytes, 0) });
  Object.assign(D, result, { index: null });
  S = { ...S, toast: null };
  activeAt = new Date().toISOString();
  restate(keptDraft());
  if (needsHistory()) void loadHistory();
  void readPrices();
  return true;
}

async function readIndex() {
  const t0 = performance.now();
  const body = await read.first(INDEX);
  if (body?.code) throw Error(body.code);
  const index = catalogueIndex(body);
  seen.reads.push({ what: 'index', key: index.manifest.generation, ms: Math.ceil(performance.now() - t0),
    bytes: index.bytes, n: index.commands.length });
  return index;
}

async function readCommands() {
  try {
    const index = await readIndex();
    // A verified declaration set remains valid only under its exact immutable digest.
    if (D.active?.catalogDigest !== index.catalogDigest) Object.assign(D, { index, active: null });
    D.readFailure = null;
  } catch (error) {
    const e = /** @type {any} */ (error);
    Object.assign(D, { active: null, index: null, readFailure: e.body?.error?.code ?? e.body?.code ?? (e.status ? `HTTP_${e.status}` : e.message) });
  }
  D.readingActive = false;
  activeAt = new Date().toISOString();
  const draft = keptDraft();
  restate(D.active ? draft : null);
  if (D.index && draft?.changes.length) await readDeclarations();
  if (needsHistory()) void loadHistory();
  void readPrices();
}

// Only apply a delayed circuit link while the address still names it. Never
// reset a form, SQL tab or selection when an unrelated read finishes.
async function openAddress() {
  const open = new URLSearchParams(location.search).get('open');
  if (!open || S.view === 'circuit') return;
  if (!D.active && capabilityOf(S.E, open) && !await readDeclarations()) return;
  if (!S.E.circuits[open] && (D.estate.includes(open) || Object.hasOwn(OWN, open))) await circuitFor(open);
  if (new URLSearchParams(location.search).get('open') !== open) return;
  if (!S.E.circuits[open]) return toast(fill(P.circuitUnread, { id: open }));
  S = at(S);
  render({ glide: false });
  stand(false);
}

async function readHost() {
  const run = await newestRun(PUBLISHER.capability);
  const [profile, ev] = await Promise.all([read('/workspace/hosted-execution/profile').catch(() => null), run ? eventsRead(run.runId) : null]);
  hostRead = { ...hostRead, profile, events: ev };
  restate();
  const proved = await newestRun(A.catalogue.circuits.verify);
  if (proved) {
    const runAt = `/workspace/runs/${encodeURIComponent(proved.runId)}`;
    const [output, ran] = await Promise.all([read(`${runAt}/output`).catch(() => null), read(runAt).catch(() => null)]);
    hostRead = { ...hostRead, proof: { output, run: ran } };
    restate();
  }
  for (const id of Object.values(A.catalogue.circuits)) { await circuitFor(/** @type {string} */ (id)); if (S.view !== 'publish') render({ glide: false }); }
  await readEngineering();
  const { kind, key } = partOf(S.sel);
  if (S.view === 'area' && kind === 'obj' && key) await openObject(key);
  readOpenTab();
}

try {
  const models = { $schema: 'contracts/models.schema.json', about: W.surface.page.modelsUnread, providers: [], roles: [], unread: { '/providers': 'not-read-yet', '/roles': 'not-read-yet' } };
  D = { ...A, active: null, readingActive: true, readingLatest: true, liveCatalogue: true, circuits: {}, estate: [], engine: { ...W, models, ...SEJ }, needed: neededOf(A), declarations: null, ...engineeringParts(A, answers, opened) };
  D.lifecycle = { ...D.lifecycle, emblems };
  D.catalogue = catalogueNow();
  S = at(kept(initial(D, { framed: true, ui: keptUi })));
  if (dockBody) S = { ...S, R: { ...S.R, open: true } };
  render({ glide: false });
  app.removeAttribute('aria-busy');
  intro();

  // Mount before any workspace read. The active read has its own lane. History
  // and the estate fill in independently on the other, using the same two slots.
  const active = readCommands(), history = readHistory(), estate = readEstate();
  const q = new URLSearchParams(location.search), open = q.get('open'), lcRun = q.get('run');
  if (S.view === 'lifecycle' && lcRun) void lcReadRun(lcRun);
  if (S.view === 'ready') void readReady();
  if (open) {
    const ready = Object.hasOwn(OWN, open) ? Promise.all([history, estate]) : active.then(() => S.E.circuits[open] ? undefined : estate);
    void ready.then(openAddress);
  }
  void Promise.all([history, estate]).then(readHost);
  await Promise.all([active, history, estate]);
} catch (e) {
  const why = fill(P.unavailable, { why: /** @type {Error} */ (e).message });
  if (S) toast(why); else said(why);
  app.removeAttribute('aria-busy');
  console.error(e);
}
