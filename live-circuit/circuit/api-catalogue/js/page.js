// @ts-check
/**
 * The API catalogue (/circuit/api-catalogue), the same in the browser and the desktop app, inside the one shell (shell.js). It is the API
 * catalogue maintenance design's page controller (prototype.js) adopted as the platform's own: it draws each state with js/app.js and sends
 * every click, keystroke and key to the one step, adding the camera over the drawing (workbench/js/camera.js), the popup a part opens on
 * hover or focus, and morph (workbench/js/morph.js). It stands framed: the shell draws the brand, the theme and the trail; the catalogue
 * keeps its toolbar.
 *
 * It mounts the shell, then reads through the published reads alone: publish-host-capabilities' retained runs and each run's output, the
 * receipts the catalogue's generations and pointer are read from (js/catalogue-of.js), newest first, drawing as they arrive; and the
 * estate's catalogue, for the capabilities a new command may call. Behind the page, two at a time and drawn as each arrives: the host
 * (js/host-of.js), from the hosted-execution profile it publishes, the newest completed publisher run's events and the newest completed
 * verify-capability-evolution run's receipt and run; and the catalogue's own circuits, from the estate where it lists them, else from the
 * events of the newest completed run that carries each (js/run-circuit-of.js). The active read supplies every document and route.
 * Opening admits nothing. Only Publish, Activate, Roll back and Read again admit publish-host-capabilities (POST /workspace/runs).
 * The open command and the part are in the address (open, sel); the change set is kept in
 * the tab's session storage (sfx.api-catalogue.changes).
 *
 * Below the catalogue, the engineering it runs on (js/areas.js), each area drawn from the reads data/commands.json names, read behind the
 * page one at a time after the host and the circuits (js/engineering-of.js): what a read does not answer is drawn as its absence, its
 * command and why. Opening an object reads it whole. Only the person's word admits a run (js/engineering-runs.js): Preflight or Plan, Apply
 * and Store admit the command each step names, followed to its answer, which the step folds in; a command not published says so and the
 * change stays staged. A credential's value is sent only to a command a published read names as served, and is kept nowhere. The area open
 * is in the address (area); the staged engineering changes are kept in the tab's session storage (sfx.api-catalogue.engineering).
 *
 * SQL (js/sql.js) is one click from anywhere, laid out as SSMS is, and stands in the address (view=sql, db for the identity database). Its
 * Object Explorer draws each database's inventory read; clicking an object reads it whole (read-estate-sql-object) into its tab. F5, Ctrl+E,
 * Alt+X or Execute admits execute-estate-sql on the person's word with what the tab holds, or what is selected in it, in its batches, and the
 * answer is drawn under the editor; Record what's installed admits record-estate-sql-object. A command not published says so on its message,
 * and nothing changes. Alt+N opens a new query, Tab indents, and Enter in the filter opens the first match.
 */
import { mountShell, theme } from '../../shell.js';
import { readEventStream } from '../../observe-panel.js';
import { retainedRows } from '../../estate-runs.mjs';
import { W } from '../../workbench/js/data.js';
import { fill } from '../../workbench/js/model.js';
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from '../../workbench/js/camera.js';
import { morph } from '../../workbench/js/morph.js';
import { paced, catalogueRead, circuitRead, eventsRead as everyEvent } from '../../workbench/js/reads.js';
import { circuitOf } from '../../workbench/js/circuit-of.js';
import { started } from '../../workbench/js/runs.js';
import { A } from './data.js';
import { catalogueOf, PUBLISHER, publisherAdmission } from './catalogue-of.js';
import { ACTIVE, activeRead, withActive, publicationOf, published, savedChanges, restoreChanges } from './publication.js';
import { hostOf } from './host-of.js';
import { runCircuitOf } from './run-circuit-of.js';
import { initial, step, view, popupOf } from './app.js';
import { activeOf, genId, genOf, moveBlock, neededOf } from './model.js';
import { partOf } from './lens.js';
import { draftOfEditor } from './areas.js';
import { changeOf } from './engineering.js';
import { execRequestOf, tabOf } from './sql.js';
import { engineeringParts, commandOf, objectLoaded, readsOf, routeOf, runByOf } from './engineering-of.js';
import { admissionOf as engAdmissionOf, publishedOf, ranOf, requestOf, storeRequestOf } from './engineering-runs.js';

const KEPT = 'sfx.api-catalogue.changes';
const KEPT_ENG = 'sfx.api-catalogue.engineering';
const P = A.surface.catalogue.page;
const R = A.surface.engineering.runs;
const ADDRESS = '/circuit/api-catalogue';

// ------------------------------------------------------------------ the shell, then the page's frame, before any read

const shell = mountShell({ place: 'api-catalogue', subject: null, reload: () => location.reload() });
const surface = document.createElement('div');
surface.className = 'wb-surface';
surface.innerHTML = '<div class="app" aria-busy="true"></div><div class="pop-float" role="tooltip" hidden></div>';
shell.page.append(surface);
theme.follow((/** @type {string} */ t) => { surface.dataset.theme = t; });
const app = /** @type {HTMLElement} */ (surface.querySelector('.app'));
const popEl = /** @type {HTMLElement} */ (surface.querySelector('.pop-float'));
const said = (/** @type {string} */ words) => { app.innerHTML = `<p class="wb-said" role="status">${words.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}</p>`; };
said(P.reading);
// The emblems a circuit draws, as Maintenance draws them (the console's registry).
const consoleRegistry = await fetch('/circuit/console/registry.json').then((r) => r.json()).catch(() => null);
const emblems = consoleRegistry?.emblems ?? {};
/** The console's platforms (its words' platforms, each with the platform IDs it binds): the kind of port a step of a circuit drawn from a run is. */
let platformsRead = /** @type {Promise<Record<string, any>> | null} */ (null);
const platforms = () => (platformsRead ??= (async () => {
  const file = consoleRegistry?.documents?.find((/** @type {any} */ d) => d.as === 'words')?.file;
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
/** A publisher run's receipt, or null where its output is not one. @param {string} runId */
const receiptRead = async (runId) => ({ runId, output: await read(`/workspace/runs/${encodeURIComponent(runId)}/output`).then((b) => b?.output ?? b, () => null) });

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
/** What is read of the host behind the catalogue (js/host-of.js): the profile, the newest completed publisher run's events, the evolution proof. */
let hostRead = /** @type {{ profile: any, events: any[] | null, proof: { output: any, run: any } | null }} */ ({ profile: null, events: null, proof: null });
/** The capabilities the estate lists, or null where its catalogue could not be read. @type {string[] | null} */
let listed = null;
/** The catalogue from every receipt read, with the host read behind it. */
const catalogueNow = () => withActive(hostOf(catalogueOf(A.catalogue, receipts), hostRead), D?.active);
async function readActive() {
  try {
    const body = await read.first(ACTIVE);
    if (body?.code && !body.manifest) return { active: null, readFailure: body.code };
    return { active: activeRead(body, new Date().toISOString()), readFailure: null };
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
  if (S) render({ glide: false });
}
/** Each engineering read, one at a time: the estate's record every page of it, by its cursor. */
async function readEngineering() {
  for (const r of readsOf(A)) {
    let a = await call(r.path).catch(() => ({ status: 0, body: null, code: 'NETWORK' }));
    for (let page = 0; a.status === 200 && a.body?.next && page < 200; page += 1) {
      const more = await call(`${r.path}?${new URLSearchParams({ after: a.body.next })}`).catch(() => null);
      if (more?.status !== 200) break;
      a = { ...a, body: { ...a.body, changes: [...a.body.changes, ...more.body.changes], next: more.body.next } };
    }
    answers[r.path] = a;
    restateEngineering();
  }
}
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

/** The catalogue again from every receipt read and the host read, keeping where the person stands and what they staged. */
function restate(reset = false) {
  D.catalogue = catalogueNow();
  const fresh = initial({ ...D, circuits: { ...D.circuits, ...D.active?.circuits } }, { framed: true });
  const staged = reset ? null : savedChanges(S);
  S = restoreChanges({ ...S, gens: fresh.gens, pointer: fresh.pointer, E: fresh.E, changes: [], basis: null }, staged);
  if (S.view === 'circuit' && !S.E.circuits[S.cap]) S = { ...S, view: 'catalogue', cap: null, sel: null };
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
  if (open && T.E.circuits[open]) T = step(T, { open }, D);
  else if (area && Object.hasOwn(D.kinds.areas, area) && D.kinds.areas.order.includes(area)) T = step(T, { area }, D);
  if (sel) T = step(T, { sel }, D);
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
  if (S.view === 'circuit' && S.cap) q.set('open', S.cap);
  if (S.view === 'area' && S.area) q.set('area', S.area);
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
    const k = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null');
    if (!k?.changes?.length) return S;
    return restoreChanges(S, k);
  } catch { return S; }
}

// ------------------------------------------------------------------ drawing

const CAM = A.look.camera;
const cam = { drawing: '', key: '', /** @type {any} */ box: null, follow: true, glide: 0 };
const svgOf = () => /** @type {SVGSVGElement | null} */ (app.querySelector('.canvas > svg'));
const canvasOf = () => /** @type {HTMLElement | null} */ (app.querySelector('.canvas'));

/** Draw the state in place: only what differs changes; keep the field typed into and the lens's scroll. @param {{ glide?: boolean }} [o] */
function render(o = {}) {
  const a = /** @type {any} */ (document.activeElement);
  const focus = a?.dataset?.form ? { name: a.dataset.form, s: a.selectionStart, e: a.selectionEnd } : null;
  const belowWas = app.querySelector('.below');
  const scrollKey = `${S.view}|${S.cap}|${S.area}|${S.sel}|${S.panel}|${S.editor?.id ?? ''}`;
  const scroll = belowWas && belowWas.getAttribute('data-key') === scrollKey ? belowWas.scrollTop : null;
  const editorWas = !!app.querySelector('.editor');
  morph(app, view(S, D));
  const below = app.querySelector('.below');
  if (below) { below.setAttribute('data-key', scrollKey); below.scrollTop = scroll ?? 0; }
  if (focus) {
    const el = /** @type {HTMLInputElement | null} */ (app.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* a field without a caret */ } }
  }
  const ed = app.querySelector('.editor');
  if (ed && !editorWas) ed.scrollIntoView({ block: 'nearest' });
  camera(o.glide !== false);
  for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.toggle('on', cam.follow);
  for (const b of app.querySelectorAll('[data-t="cam:expand"]')) b.classList.toggle('on', surface.classList.contains('is-expanded'));
  syncCode();
}

/** The highlighted source under SQL's editor follows the editor's scroll. */
function syncCode() {
  const ta = /** @type {HTMLTextAreaElement | null} */ (app.querySelector('.sx-ta')), hl = /** @type {HTMLElement | null} */ (app.querySelector('.sx-hl'));
  if (ta && hl) { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; }
}
app.addEventListener('scroll', (ev) => { if (/** @type {HTMLElement} */ (ev.target).matches?.('.sx-ta')) syncCode(); }, true);

/** Frame the drawing: what is open while following (gliding when it changes), otherwise where the person left it. @param {boolean} glide */
function camera(glide) {
  const svg = svgOf(), cv = canvasOf();
  if (!svg || !cv) return;
  const drawing = S.view === 'circuit' ? `circuit:${S.cap}` : S.view === 'area' ? `area:${S.area}` : 'catalogue';
  const key = `${drawing}|${S.sel ?? ''}`;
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

/** Show a part's popup beside it. @param {string} t */
function pop(t) {
  const el = app.querySelector(`.canvas [data-t="${CSS.escape(t)}"]`);
  if (!el) return;
  const html = popupOf(S, D, t);
  if (!html) { unpop(); return; }
  popEl.innerHTML = html;
  popEl.hidden = false;
  const r = el.getBoundingClientRect(), p = popEl.getBoundingClientRect();
  let x = r.right + 12, y = r.top;
  if (x + p.width > innerWidth - 8) x = Math.max(8, r.left - p.width - 12);
  if (y + p.height > innerHeight - 8) y = Math.max(8, innerHeight - p.height - 8);
  popEl.style.left = `${x}px`;
  popEl.style.top = `${Math.max(8, y)}px`;
}
const unpop = () => { popEl.hidden = true; };
/** @param {string} words */
const toast = (words) => { S = { ...S, toast: words }; render({ glide: false }); };
function intro() { surface.classList.add('estate-intro'); setTimeout(() => surface.classList.remove('estate-intro'), 2600); }

// ------------------------------------------------------------------ commands

/** One command, as a click sends it. @param {any} c */
async function dispatch(c) {
  if (c.theme) return theme.set(theme.now() === 'dark' ? 'light' : 'dark');
  if (c.cam) return camCommand(c.cam);
  if (c.open && !S.E.circuits[c.open] && !(await circuitFor(c.open))) return toast(fill(P.circuitUnread, { id: c.open }));
  if (S.publishing && (c.edit || c.commit || c.discard || ['publish', 'read', 'activate', 'rollback', 'forward'].includes(c.act))) return;
  if (c.discard) {
    if (S.changes.length && window.confirm(P.confirmDiscard)) {
      S = { ...S, sel: null, editor: null, toast: null };
      restate(true);
      stand(false);
    }
    return;
  }
  if (c.act === 'publish') {
    if (S.editor) return;
    if (!D.active) return toast(fill(P.publishUnavailable, { code: D.readFailure }));
    try { return publisher(publicationOf(S, D)); }
    catch (e) { return toast(fill(P.publishFailed, { code: /** @type {Error} */ (e).message })); }
  }
  if (c.act === 'try') return toast(P.tryUnavailable);
  if (c.act === 'read') return publisher({ operation: 'read' });
  if (c.act === 'activate' || c.act === 'rollback' || c.act === 'forward') {
    const g = genOf(S, partOf(S.sel).key);
    const reason = moveBlock(S, D, g, c.act);
    if (reason) return toast(reason);
    return publisher({ operation: c.act === 'rollback' ? 'rollback' : 'activate', candidateDigest: g.digest });
  }
  if (c.exec && S.view === 'sql') return sqlExec();
  if (c.recordNow && S.view === 'sql') return sqlRecord(c.recordNow);
  if (c.preflight) return engPreflight();
  if (c.apply) return engApply(c.apply);
  if (c.store) return engStore();
  const was = S;
  S = step(S, c, D);
  unpop();
  render();
  if (was.view !== S.view) intro();
  stand(was.view !== S.view || was.cap !== S.cap || was.area !== S.area || was.sel !== S.sel);
  const { kind, key } = partOf(S.sel);
  if (S.view === 'area' && kind === 'obj' && key && S.sel !== was.sel) void openObject(key);
  readOpenTab();
}

/** The object SQL's open tab shows, read whole where its source is not read yet. */
function readOpenTab() {
  const t = S.view === 'sql' ? tabOf(S) : null;
  if (t?.key && t.text == null && !S.X.src[t.key]) void openObject(t.key);
}

/** F5: what the open tab holds, or what is selected in it, executed by execute-estate-sql on the person's word; its answer drawn under the editor. */
async function sqlExec() {
  const ta = /** @type {HTMLTextAreaElement | null} */ (app.querySelector('.sx-ta'));
  const sel = ta && ta.selectionEnd > ta.selectionStart ? { from: ta.selectionStart, to: ta.selectionEnd } : {};
  const tab = tabOf(S), q = execRequestOf(S, D, sel);
  if (!tab || !q) return;
  const ran = await engRun(q);
  S = step(S, { exec: true, ...sel, tabId: tab.id, whole: String(tab.text), batches: q.request.batches, ran }, D);
  render({ glide: false });
}

/** Record what's installed of an object changed outside the record: record-estate-sql-object admitted on the person's word. @param {string} key */
async function sqlRecord(key) {
  const q = requestOf(S, D, changeOf(S, D, { area: 'sql', verb: 'record', key }), 'commit');
  const ran = await engRun(q);
  S = step(S, { recordNow: key, ran }, D);
  render({ glide: false });
}

/** A command admitted on the person's word, followed to its answer: what it said (js/engineering-runs.js ranOf). @param {{ command: string, request: any }} q */
async function engRun(q) {
  toast(fill(R.admitting, q));
  const t0 = performance.now();
  const r = await started(call, stream, engAdmissionOf(D, q), (/** @type {string} */ runId) => toast(fill(R.following, { command: q.command, run: runId.slice(0, 8) })));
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
}
/** Store the value typed: sent once, only to a command a published read names as served; kept nowhere, whatever it answers. */
async function engStore() {
  const ref = S.editor?.key, value = String(S.form.secret ?? '');
  if (!ref || !value) return;
  S = { ...S, form: { ...S.form, secret: '' } };
  const q = storeRequestOf(ref, value);
  if (!publishedOf(S, D, q.command)) return toast(fill(R.unsent, { command: q.command, why: commandOf(A, q.command)?.why ?? '' }));
  const ran = await engRun(q);
  if (!ran.ok) return toast(ran.answer ? fill(A.surface.engineering.toasts.refused, { full: ref, code: ran.code }) : unrun({ command: q.command }, ran));
  S = step(S, { store: true, ran }, D);
  render({ glide: false });
}

/** publish-host-capabilities admitted on the person's word: it is followed to its end, and its receipt read into the lineage. @param {any} payload */
async function publisher(payload) {
  if (S.publishing) return;
  S = { ...S, publishing: true };
  try {
    if (payload.candidateDigest) {
      // A different tab may have started or finished a move since this page opened.
      const basis = activeOf(S)?.digest;
      toast(P.busy);
      const [history, source] = await Promise.all([read.first(historyPath), readActive()]);
      const rows = retainedRows(history);
      if (!rows || !basis) return toast(P.refreshMove);
      D.pendingRun = pendingOf(rows);
      if (D.pendingRun) return toast(fill(P.pending, { run: D.pendingRun }));
      if (source.active) {
        if (source.active.catalogDigest !== basis) return toast(P.refreshMove);
      } else {
        // Bootstrap can only use receipts until the active read is installed.
        const missing = ['OPERATION_NOT_DECLARED', 'HTTP_404'].includes(source.readFailure);
        if (D.active || !missing || rows[0]?.runId !== receipts[0]?.runId) return toast(P.refreshMove);
      }
    }
    await followPublisher(payload);
  } catch {
    toast(fill(P.refused, { operation: payload.operation, code: 'NETWORK' }));
  } finally {
    S = { ...S, publishing: false };
    render({ glide: false });
  }
}

/** @param {any} payload */
async function followPublisher(payload) {
  toast(fill(P.admitting, { operation: payload.operation }));
  const r = await started(call, stream, publisherAdmission(payload), (/** @type {string} */ runId) => toast(fill(P.following, { run: runId.slice(0, 8) })));
  if (!r.output) return toast(fill(P.refused, { operation: payload.operation, code: r.code ?? 'RUN_UNFINISHED' }));
  const receipt = { runId: /** @type {string} */ (r.runId), output: r.output?.output ?? r.output };
  const code = receipt.output?.failures?.[0]?.code;
  const isPublish = payload.operation === 'publish';
  if (isPublish && !published(receipt.output, payload, receipt.runId)) return toast(fill(P.publishFailed, { code: (code ?? 'HOST_CATALOG_RECEIPT_INVALID') + ' · ' + receipt.runId }));
  receipts = [receipt, ...receipts.filter((x) => x.runId !== receipt.runId)];
  if (isPublish) {
    const id = genId(receipt.output.generation, receipt.output.candidateDigest);
    S = { ...S, view: 'catalogue', cap: null, sel: 'gen:' + id, panel: null, editor: null, form: {}, toast: fill(P.published, { id }) };
    restate(true);
    stand(true);
    return;
  }
  if (!code && ['ACTIVATED', 'READ'].includes(receipt.output?.status)) {
    // A pointer change invalidates the previous read immediately, including the list of served commands.
    Object.assign(D, { active: null, readFailure: 'HOST_CATALOG_REFRESHING' });
    restate();
    Object.assign(D, await readActive());
    const digest = receipt.output.status === 'READ' ? receipt.output.previousCatalogDigest : receipt.output.candidateDigest;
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
  if (!cv || ev.button !== 0) return;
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
app.addEventListener('click', (ev) => {
  if (swallowClick) { ev.preventDefault(); return; }
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-cmd]'));
  if (!el || /** @type {any} */ (el).disabled) return;
  void dispatch(JSON.parse(el.dataset.cmd ?? '{}'));
}, true);
app.addEventListener('keydown', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target);
  if ((ev.key === 'Enter' || ev.key === ' ') && el.matches?.('[role="button"][data-cmd]:not(button)')) { ev.preventDefault(); void dispatch(JSON.parse(el.dataset.cmd ?? '{}')); }
});
addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !document.querySelector('[data-pp-overlay]:not([hidden]), dialog[open]')) void dispatch({ up: true }); });
// SQL's keys, as SSMS has them: F5, Ctrl+E or Alt+X executes; Alt+N a new query (a browser keeps Ctrl+N); Tab indents; Enter in the filter opens the first match.
addEventListener('keydown', (ev) => {
  if (S?.view !== 'sql' || document.querySelector('[data-pp-overlay]:not([hidden]), dialog[open]')) return;
  const el = /** @type {HTMLElement} */ (ev.target), k = ev.key.toLowerCase();
  if (ev.key === 'F5' || (ev.ctrlKey && k === 'e') || (ev.altKey && k === 'x')) { ev.preventDefault(); if (!app.querySelector('[data-t="sql:exec"]:disabled')) void dispatch({ exec: true }); return; }
  if (ev.altKey && k === 'n') { ev.preventDefault(); /** @type {HTMLElement | null} */ (app.querySelector('[data-t="sql:new"]'))?.click(); return; }
  if (ev.key === 'Enter' && el.matches?.('[data-form="filter"]')) { ev.preventDefault(); /** @type {HTMLElement | null} */ (app.querySelector('.sx-tree [data-first]'))?.click(); return; }
  if (ev.key === 'Tab' && !ev.shiftKey && el.matches?.('.sx-ta')) {
    ev.preventDefault();
    const ta = /** @type {HTMLTextAreaElement} */ (el);
    ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end');
    S = step(S, { form: { sql: ta.value } }, D);
    render({ glide: false });
  }
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (!el.dataset.form) return;
  S = step(S, { form: { [el.dataset.form]: el.value } }, D);
  render({ glide: false });
});
app.addEventListener('pointerover', (ev) => { if (drag?.moved) return; const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]'); if (el) pop(/** @type {string} */ (/** @type {HTMLElement} */ (el).dataset.t)); });
app.addEventListener('pointerout', (ev) => { const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]'); if (el && !el.contains(/** @type {Node | null} */ (ev.relatedTarget))) unpop(); });
app.addEventListener('focusin', (ev) => { const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]'); if (el) pop(/** @type {string} */ (/** @type {HTMLElement} */ (el).dataset.t)); });
app.addEventListener('focusout', () => unpop());
addEventListener('resize', () => { cam.key = ''; render({ glide: false }); });
addEventListener('popstate', () => { S = at({ ...S, toast: null }); unpop(); render(); });

// ------------------------------------------------------------------ start: the reads, once everything above stands

const historyPath = `/workspace/retained-runs?${new URLSearchParams({ limit: '200', capabilityId: PUBLISHER.capability })}`;
/** @param {any[]} rows */
const pendingOf = rows => rows.find(r => !r.endedAt && r.captureStatus === 'capturing')?.runId ?? null;
try {
  const [historyRead, source, estate] = await Promise.all([
    read(historyPath).catch(() => null),
    readActive(), catalogueRead(read).catch(() => null),
  ]);
  const rows = (retainedRows(historyRead) ?? [])
    .sort((/** @type {any} */ a, /** @type {any} */ b) => String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? '')));
  said(fill(P.receipts, { n: Math.min(4, rows.length), of: rows.length }));
  // The newest receipts first, so the pointer stands before the lineage behind it is read.
  receipts = await Promise.all(rows.slice(0, 4).map((/** @type {any} */ r) => receiptRead(r.runId)));
  const models = { $schema: 'contracts/models.schema.json', about: W.surface.page.modelsUnread, providers: [], roles: [], unread: { '/providers': 'not-read-yet', '/roles': 'not-read-yet' } };
  D = { ...A, ...source, pendingRun: pendingOf(rows), liveCatalogue: true, circuits: {}, estate: (estate ?? []).map((/** @type {any} */ c) => c.capabilityId ?? c.id), engine: { ...W, models }, needed: neededOf(A), declarations: estate ? estate.length : null, ...engineeringParts(A, answers, opened) };
  D.catalogue = catalogueNow();
  listed = estate ? D.estate : null;
  // The publisher's newest completed run, from the rows already read.
  newest.set(PUBLISHER.capability, Promise.resolve(rows.find((/** @type {any} */ r) => r.state === 'completed') ?? null));
  // A circuit the address opens is read before the page stands on it.
  const open = new URLSearchParams(location.search).get('open');
  if (open && !D.active?.circuits[open] && (D.estate.includes(open) || Object.hasOwn(OWN, open))) { said(fill(W.surface.page.readingCircuit, { id: open })); await circuitFor(open); }
  S = at(kept(initial({ ...D, circuits: { ...D.circuits, ...D.active?.circuits } }, { framed: true })));
  render({ glide: false });
  app.removeAttribute('aria-busy');
  stand(false);
  // The rest of the lineage, read in the background and drawn as it arrives.
  void (async () => {
    for (let i = 4; i < rows.length; i += 8) {
      const older = await Promise.all(rows.slice(i, i + 8).map((/** @type {any} */ r) => receiptRead(r.runId)));
      receipts = [...receipts, ...older];
      restate();
    }
  })();
  // The host behind the catalogue, then the catalogue's own circuits, read behind the page and drawn as each arrives.
  void (async () => {
    // The profile the host publishes and the newest completed publisher run's events: where it serves, the image, the pin, the store, the
    // governed lane and the bootstrap.
    const run = await newestRun(PUBLISHER.capability);
    const [profile, ev] = await Promise.all([read('/workspace/hosted-execution/profile').catch(() => null), run ? eventsRead(run.runId) : null]);
    hostRead = { ...hostRead, profile, events: ev };
    restate();
    // The newest completed evolution proof: its receipt and its run.
    const proved = await newestRun(A.catalogue.circuits.verify);
    if (proved) {
      const runAt = `/workspace/runs/${encodeURIComponent(proved.runId)}`;
      const [output, ran] = await Promise.all([read(`${runAt}/output`).catch(() => null), read(runAt).catch(() => null)]);
      hostRead = { ...hostRead, proof: { output, run: ran } };
      restate();
    }
    // The catalogue's own circuits: from the estate where it lists them, else from their runs.
    for (const id of Object.values(A.catalogue.circuits)) { await circuitFor(/** @type {string} */ (id)); render({ glide: false }); }
    // The engineering the catalogue runs on, each read one at a time and drawn as it answers.
    await readEngineering();
    // An object the address opens, read whole.
    const { kind, key } = partOf(S.sel);
    if (S.view === 'area' && kind === 'obj' && key) await openObject(key);
    readOpenTab();
  })();
} catch (e) {
  said(fill(P.unavailable, { why: /** @type {Error} */ (e).message }));
  app.removeAttribute('aria-busy');
  console.error(e);
}
intro();
