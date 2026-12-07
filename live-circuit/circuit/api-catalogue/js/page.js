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
 * estate's catalogue, for the capabilities a new command may call. What no published read carries (the commands, their circuits, the host)
 * is drawn as not read yet. Opening admits nothing. Only the person's word admits publish-host-capabilities (POST /workspace/runs): Activate,
 * Roll back and Read again. Publish needs every document of the catalogue, which no published read carries, and says so. The open command
 * and the part are in the address (open, sel); the change set is kept in the tab's session storage (sfx.api-catalogue.changes).
 */
import { mountShell, theme } from '../../shell.js';
import { readEventStream } from '../../observe-panel.js';
import { retainedRows } from '../../estate-runs.mjs';
import { W } from '../../workbench/js/data.js';
import { fill } from '../../workbench/js/model.js';
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from '../../workbench/js/camera.js';
import { morph } from '../../workbench/js/morph.js';
import { paced, catalogueRead, circuitRead } from '../../workbench/js/reads.js';
import { circuitOf } from '../../workbench/js/circuit-of.js';
import { admissionOf, started } from '../../workbench/js/runs.js';
import { A } from './data.js';
import { catalogueOf } from './catalogue-of.js';
import { initial, step, view, popupOf } from './app.js';
import { genOf } from './model.js';
import { partOf } from './lens.js';

const PUBLISHER = Object.freeze({ capability: A.catalogue.circuits.publish, namespace: 'sidefx:capabilities', contract: 'publish-host-capabilities-request.v1' });
const KEPT = 'sfx.api-catalogue.changes';
const P = A.surface.catalogue.page;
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
const emblems = await fetch('/circuit/console/registry.json').then((r) => r.json()).then((r) => r.emblems ?? {}, () => ({}));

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

/** The receipts read so far, newest first. @type {{ runId: string, output: any }[]} */
let receipts = [];
/** @type {any} */
let D;
/** @type {any} */
let S;
/** The catalogue again from every receipt read, keeping where the person stands and what they staged. */
function restate() {
  D.catalogue = catalogueOf(A.catalogue, receipts);
  const fresh = initial(D, { framed: true });
  S = { ...S, gens: fresh.gens, pointer: fresh.pointer };
  render({ glide: false });
}

/** A circuit read through the published reads, drawn by the workbench's engine; false where it cannot be read. @param {string} id */
async function circuitFor(id) {
  if (S?.E.circuits[id] ?? D.circuits[id]) return true;
  const doc = await circuitRead(read, { capability: id }).catch(() => null);
  if (!doc) return false;
  const c = circuitOf(doc, { catalogue: D.estate, emblems, checks: W['review-checks'] });
  D.circuits[id] = c;
  if (S) S = { ...S, E: { ...S.E, circuits: { ...S.E.circuits, [id]: c } } };
  return true;
}

// ------------------------------------------------------------------ the address and the change set

/** The state at the address: the command or circuit open, and the part. @param {any} S0 */
function at(S0) {
  const q = new URLSearchParams(location.search);
  let T = step(S0, { go: 'catalogue' }, D);
  const open = q.get('open'), sel = q.get('sel');
  if (open && T.E.circuits[open]) T = step(T, { open }, D);
  if (sel) T = step(T, { sel }, D);
  return T;
}
/** @param {any} S */
function addressOf(S) {
  const q = new URLSearchParams();
  if (S.view === 'circuit' && S.cap) q.set('open', S.cap);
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
    if (!S.changes.length) { sessionStorage.removeItem(KEPT); return; }
    sessionStorage.setItem(KEPT, JSON.stringify({ changes: S.changes, commands: S.E.commands, circuits: Object.fromEntries(S.E.commands.map((/** @type {any} */ c) => [c.id, S.E.circuits[c.id]]).filter(([, c]) => c)) }));
  } catch { /* a session that keeps nothing loses the change set at a reload, never sooner */ }
}
/** @param {any} S */
function kept(S) {
  try {
    const k = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null');
    if (!k?.changes?.length) return S;
    return { ...S, changes: k.changes, E: { ...S.E, commands: k.commands ?? S.E.commands, circuits: { ...S.E.circuits, ...k.circuits } } };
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
  const scrollKey = `${S.view}|${S.cap}|${S.sel}|${S.panel}|${S.editor?.id ?? ''}`;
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
}

/** Frame the drawing: what is open while following (gliding when it changes), otherwise where the person left it. @param {boolean} glide */
function camera(glide) {
  const svg = svgOf(), cv = canvasOf();
  if (!svg || !cv) return;
  const drawing = S.view === 'circuit' ? `circuit:${S.cap}` : 'catalogue';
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
  popEl.innerHTML = popupOf(S, D, t);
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
  if (c.act === 'publish') return toast(P.publishUnavailable);
  if (c.act === 'try') return toast(P.tryUnavailable);
  if (c.act === 'read') return publisher({ operation: 'read' });
  if (c.act === 'activate' || c.act === 'rollback' || c.act === 'forward') {
    const g = genOf(S, partOf(S.sel).key);
    if (!g) return;
    return publisher({ operation: c.act === 'rollback' ? 'rollback' : 'activate', candidateDigest: g.digest });
  }
  const was = S;
  S = step(S, c, D);
  unpop();
  render();
  if (was.view !== S.view) intro();
  stand(was.view !== S.view || was.cap !== S.cap || was.sel !== S.sel);
}

/** publish-host-capabilities admitted on the person's word: it is followed to its end, and its receipt read into the lineage. @param {any} payload */
async function publisher(payload) {
  toast(fill(P.admitting, { operation: payload.operation }));
  const r = await started(call, stream, admissionOf(PUBLISHER.capability, PUBLISHER.namespace, PUBLISHER.contract, payload), (/** @type {string} */ runId) => toast(fill(P.following, { run: runId.slice(0, 8) })));
  if (!r.output) return toast(fill(P.refused, { operation: payload.operation, code: r.code ?? 'RUN_UNFINISHED' }));
  const receipt = { runId: /** @type {string} */ (r.runId), output: r.output?.output ?? r.output };
  receipts = [receipt, ...receipts.filter((x) => x.runId !== receipt.runId)];
  restate();
  const code = receipt.output?.failures?.[0]?.code;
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

try {
  const rows = (retainedRows(await read(`/workspace/retained-runs?${new URLSearchParams({ limit: '200', capabilityId: PUBLISHER.capability })}`)) ?? [])
    .sort((/** @type {any} */ a, /** @type {any} */ b) => String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? '')));
  said(fill(P.receipts, { n: Math.min(4, rows.length), of: rows.length }));
  // The newest receipts first, so the pointer stands before the lineage behind it is read.
  receipts = await Promise.all(rows.slice(0, 4).map((/** @type {any} */ r) => receiptRead(r.runId)));
  const estate = await catalogueRead(read).catch(() => []);
  const models = { $schema: 'contracts/models.schema.json', about: W.surface.page.modelsUnread, providers: [], roles: [], unread: { '/providers': 'not-read-yet', '/roles': 'not-read-yet' } };
  D = { ...A, catalogue: catalogueOf(A.catalogue, receipts), circuits: {}, estate: estate.map((/** @type {any} */ c) => c.capabilityId ?? c.id), engine: { ...W, models } };
  // A circuit the address opens is read before the page stands on it.
  const open = new URLSearchParams(location.search).get('open');
  if (open && D.estate.includes(open)) { said(fill(W.surface.page.readingCircuit, { id: open })); await circuitFor(open); }
  S = kept(at(initial(D, { framed: true })));
  render({ glide: false });
  app.removeAttribute('aria-busy');
  stand(false);
  // The rest of the lineage, read in the background and drawn as it arrives.
  void (async () => {
    for (let i = 4; i < rows.length; i += 8) {
      receipts = [...receipts, ...(await Promise.all(rows.slice(i, i + 8).map((/** @type {any} */ r) => receiptRead(r.runId))))];
      restate();
    }
  })();
  // The catalogue's own circuits, where the estate's catalogue lists them.
  void (async () => {
    for (const id of Object.values(A.catalogue.circuits)) if (D.estate.includes(id)) await circuitFor(/** @type {string} */ (id));
    render({ glide: false });
  })();
} catch (e) {
  said(fill(P.unavailable, { why: /** @type {Error} */ (e).message }));
  app.removeAttribute('aria-busy');
  console.error(e);
}
intro();
