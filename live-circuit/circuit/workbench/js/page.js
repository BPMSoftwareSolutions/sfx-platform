// @ts-check
/**
 * The Maintenance page (/circuit/maintenance, /circuit/ontology, /circuit/mcp): one page answering the three ways in, the same in the browser
 * and the desktop app, inside the one shell (shell.js). It is the circuit maintenance design's page controller (prototype.js) adopted as the
 * platform's own: it draws each state with js/app.js and sends every click, keystroke and key to the one step, as the design's scenes do, adding
 * the camera over the drawing (js/camera.js), the popup a part opens on hover or focus, and the run's dot travelling the route along the
 * drawing's own wires (js/lights.js routeOf). It stands framed: the shell draws the brand, the theme and the switch between the three ways in;
 * the workbench keeps its toolbar (its crumbs and actions) and a circuit's own views with the camera.
 *
 * It mounts the shell, then reads through the published reads alone (js/reads.js): the run In the estate stands on (run=<id>, else the newest
 * retained run of a capability the estate lists), the catalogue, the reviews kept for the person, the MCP catalogue and the provider registry (read-mcp-catalog's and
 * read-provider-registry's newest outputs), the model roles (js/models-of.js) and the kept run the experience is previewed with
 * (js/evidence-of.js). It stands once the
 * run is read, with the circuit the address opens read first; every other circuit the run reached is read behind it, two at a time in the
 * run's order, and drawn as it arrives. Opening, switching or reloading admits nothing. Only the person's word admits a run (js/runs.js): Run it,
 * Run checks, and Submit (the estate's governed change, submit-ontology-change-set: js/submission.js). A trial with staged changes has no
 * published operation yet, and says so. Every level the crumbs show is in the address (open, sel, check, view), so Back, Forward, Copy link
 * and a reload land on it; the one change set, with the repairs approved in the dock, is kept in the tab's session storage
 * (sfx.maintenance.changes) until the estate commits it.
 */
import { mountShell, theme } from '../../shell.js';
import { bindAttempts } from '../../verification/js/attempts.js';
import { navigation } from '../../shell-data.js';
import { conversationSteps } from '../../agent/js/links.js';
import { readEventStream } from '../../observe-panel.js';
import { capabilitiesOf } from '../../experience-timeline.js';
import { W } from './data.js';
import { initial, step, view, popupOf } from './app.js';
import { fixturePanel, directCircuit } from './fixtures.js';
import { capabilityDocument } from '../../console-documents.js';
import { registry as consoleRegistry } from '../../console-data.js';
import { savedFixtures } from '../../sej/js/fixture-store.js';
import { drawEstate } from './estate.js';
import { routeOf } from './lights.js';
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from './camera.js';
import { morph } from './morph.js';
import { loadEngine } from './panels.js';
import { findingsOf, toAuthorOf } from './model.js';
import { clearedOf } from './ontology.js';
import { changeSetOf, answerOf, settled, submitAdmission } from './submission.js';
import { paced, newestRun, newestEstateRun, runsOf, runRead, circuitRead, unlistedRead, catalogueRead, reviewsRead, outputRead, eventsRead } from './reads.js';
import { graphOfReads, scenariosOf } from './graph-of.js';
import { sweepOf } from './sweep-of.js';
import { evidenceOf } from './evidence-of.js';
import { circuitOf } from './circuit-of.js';
import { carriedCircuitOf } from '../../api-catalogue/js/run-circuit-of.js';
import { runOf, resultOf } from './run-of.js';
import { mcpOf, REGISTRY_CAPABILITY } from './mcp-of.js';
import { modelsOf, MODELS_CAPABILITY } from './models-of.js';
import { reviewOf } from './review-of.js';
import { RUNS, admissionOf, declaredInputOf, hostAdmissionOf, inputAdmissionOf, declarationsAdmission, reviewAdmission, sampleOf, pagesOf, landedOf, keptOf, laidOf, started } from './runs.js';
import { authorRequestOf, authoredAnswerOf, dockHtmlOf, keptRepairOf } from './repairs.js';
import { agentDockOf } from './agentview.js';
import { fill } from '../../sej/js/model.js';
import { resizable } from '../../sej/js/splitter.js';

const VIEWS = /** @type {Record<string, string>} */ ({ '/circuit/maintenance': 'estate', '/circuit/ontology': 'review', '/circuit/mcp': 'mcp' });
const ADDRESS = /** @type {Record<string, string>} */ (Object.fromEntries(Object.entries(VIEWS).map(([a, v]) => [v, a])));
const OF_CAP = ['circuit', 'around', 'versions'];
const KEPT = 'sfx.maintenance.changes';
const P = W.surface.page;

// ------------------------------------------------------------------ the shell, then the page's frame, before any read

const returnSteps = conversationSteps(new URLSearchParams(location.search).get('back'), navigation);
// The repair agent's dock is the shell's panel `agent`: the body it hands the page as it opens is drawn once the page stands (js/repairs.js).
let dockBody = /** @type {HTMLElement | null} */ (null);
// Keep the shell's panel informative while the opening reads are pending or unavailable.
let openingStatus = P.reading;
let docked = () => {
  if (!dockBody) return;
  const status = document.createElement('p');
  status.className = 'wb-said';
  status.setAttribute('role', 'status');
  status.textContent = openingStatus;
  dockBody.replaceChildren(status);
};
const shell = mountShell({ place: 'maintenance', steps: returnSteps, view: VIEWS[location.pathname] ?? 'estate', subject: null, reload: () => location.reload(), dock: (/** @type {HTMLElement | null} */ body) => { dockBody = body; docked(); } });
const surface = document.createElement('div');
surface.className = 'wb-surface';
surface.innerHTML = '<div class="app" aria-busy="true"></div><div class="pop-float" role="tooltip" hidden></div>';
shell.page.append(surface);
bindAttempts(shell);
const dockSurface = document.createElement('div');
dockSurface.className = 'wb-surface wb-dock';
theme.follow((/** @type {string} */ t) => { surface.dataset.theme = t; dockSurface.dataset.theme = t; });
const app = /** @type {HTMLElement} */ (surface.querySelector('.app'));
const popEl = /** @type {HTMLElement} */ (surface.querySelector('.pop-float'));
const said = (/** @type {string} */ words) => { app.innerHTML = `<p class="wb-said" role="status">${words.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}</p>`; };
const q0 = new URLSearchParams(location.search);
const direct = directCircuit(location.pathname, q0);
openingStatus = direct ? fill(P.readingCircuit, { id: direct.capability }) : P.reading;
said(openingStatus);
docked();
const opening = direct?.scenario && q0.get('view') === 'fixtures'
  ? Promise.all([import('../../sej/js/fixture-controls.js'), savedFixtures.load()])
    .then(([{ fixtureDeck }]) => fixtureDeck(direct, q0.get('fixture'))).catch(() => null)
  : null;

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
const emblems = consoleRegistry.emblems ?? {};

/** The circuit a capability document makes, or an unread one where its reads were refused (drawn empty, every check held back). @param {string} id @param {any} doc */
function circuitFrom(id, doc) {
  if (doc) return circuitOf(doc, { catalogue: held.catalogueIds, emblems, checks: W['review-checks'] });
  return { $schema: 'contracts/circuit.schema.json', id, name: id, namespace: RUNS.namespace, source: { file: `GET /sfx/v1/circuits/${id}/details`, read: new Date().toISOString(), model: null, definition: null, authority: { id: null, version: null, digest: null } },
    emblem: null, words: { actor: null, intent: null, outcome: null, promise: null, columns: 'definition-only' }, label: null,
    identity: { family: id, siblings: null, callers: null, product: true, domain: null, proposed: null, disposition: null }, experience: null,
    given: { contract: null, fields: [] }, event: { id: null, state: null }, providers: [], slots: [], operations: [], then: { contract: null, variants: [], named: [] }, unread: { '/': 'details-unavailable' } };
}

/** What the page holds of its reads. */
const held = /** @type {any} */ ({ catalogue: null, catalogueIds: null, reviews: null, mcp: null, failures: new Map(), reads: new Map(), operations: new Map() });

/** @type {any} */
let D;
/** The run the estate stands on, as built from its records (its timeline is T), and the capabilities it reached, each once, in the run's order. */
let built = /** @type {any} */ (null), T = /** @type {any} */ (null), reached = /** @type {any[]} */ ([]);
try {
  // The estate home needs a retained run. A directly addressed circuit does not.
  const catalogueP = catalogueRead(read).catch(() => null);
  const runId = direct ? null : q0.get('run') ?? await newestEstateRun(read, catalogueP.then((c) => (c ? c.map((/** @type {any} */ x) => x.capabilityId ?? x.id) : null)));
  if (!direct && !runId) throw new Error(P.noRun);
  const [r, catalogue] = await Promise.all([runId ? runRead(read, runId) : null, catalogueP]);
  built = r?.built;
  if (runId && (!built || built.refused)) throw new Error(fill(P.runUnread, { run: runId.slice(0, 8) }));
  held.catalogue = catalogue;
  held.digests = Object.fromEntries((catalogue ?? []).map((/** @type {any} */ c) => [c.capabilityId ?? c.id, c.definitionDigest ?? null]).filter(([, d]) => d));
  held.catalogueIds = catalogue ? catalogue.map((/** @type {any} */ c) => c.capabilityId ?? c.id).filter(Boolean) : null;
  held.run = runId;
  held.events = r?.events ?? [];
  T = built?.timeline;
  const seen = new Set();
  if (built) reached = capabilitiesOf(built).filter((/** @type {any} */ c) => !seen.has(c.capability) && seen.add(c.capability));
  // The circuits are read once the page stands (the one open first), and fill in as each is read: none is waited on here.
  D = {
    ...W, scenes: {}, mcp: W.mcp, review: null,
    models: { $schema: 'contracts/models.schema.json', about: P.modelsUnread, providers: [], roles: [], unread: { '/providers': 'not-read-yet', '/roles': 'not-read-yet' } },
    run: r ? runOf(T, { file: `GET /sfx/v1/runs/${runId}/events`, through: 'live-circuit/circuit/experience-timeline.js', state: String(r.run?.state ?? 'completed') }) : null,
    circuits: {},
    // Each capability's scenarios, from the reads of its circuit (js/graph-of.js), as the engine's scenarioOf reads them: kept for the page only.
    graphs: {}, 'capability-scenarios': { capabilities: {} },
    catalogue: { entries: catalogue ? catalogue.length : null, digests: held.digests },
    vocab: await fetch(`/circuit/${W.experience.vocabulary}`).then((x) => x.json()),
    reuse: await Promise.all((W.experience.preview?.reuse ?? []).map(async (/** @type {any} */ x) => ({ at: x.at, experience: await fetch(`/circuit/${x.experience}`).then((y) => y.json()) }))),
    evidence: { read: null, because: fill(W.surface.xp.evidence, { label: W.experience.preview?.label ?? '' }), values: {}, calls: [], kept: [] },
  };
  if (T) D.result = resultOf(T, {});
} catch (e) {
  openingStatus = fill(P.unavailable, { why: /** @type {Error} */ (e).message });
  said(openingStatus);
  docked();
  app.removeAttribute('aria-busy');
  D = null;
}
// A refused opening read leaves the mounted shell, its return link and the reason usable.
if (D) {
await loadEngine(D);

// ------------------------------------------------------------------ the state, the address and the change set

/** Where the address stands: the way in, and every level the crumbs show. */
function addressed() {
  const q = new URLSearchParams(location.search);
  return { way: VIEWS[location.pathname] ?? 'estate', open: q.get('open'), sel: q.get('sel'), check: q.get('check'), view: q.get('view'), fixture: q.get('fixture'), look: q.get('look') };
}

/** The state at an address, reached by the same commands a person sends, so the change set and the estate stay as they are. @param {any} S0 @param {ReturnType<typeof addressed>} at */
function at(S0, at) {
  let S = S0;
  if (at.open && S.E.circuits[at.open]) {
    S = step(S, { open: at.open, from: at.way, sel: at.sel ?? null, panel: at.view === 'fixtures' ? 'fixtures' : null }, D);
    S.fixtureId = at.view === 'fixtures' ? at.fixture : null;
    S.fixtureEstate = at.view === 'fixtures' && at.look === 'estate';
    if (at.view === 'around' || at.view === 'versions') S = step(S, { go: at.view }, D);
    return S;
  }
  if (at.way === 'review') return step(S, { go: 'review', check: at.check ?? null }, D);
  if (at.way === 'mcp') return step(S, { mcp: at.sel ?? null }, D);
  return step(S, { go: 'estate' }, D);
}

/** The address a state stands at. @param {any} S */
function addressOf(S) {
  const ofCap = OF_CAP.includes(S.view) && S.cap;
  const way = ofCap ? (S.from === 'review' || S.from === 'mcp' ? S.from : 'estate') : S.view;
  const q = new URLSearchParams();
  if (q0.get('run')) q.set('run', /** @type {string} */ (q0.get('run')));
  if (returnSteps.length) q.set('back', returnSteps[0].href);
  if (ofCap) q.set('open', S.cap);
  if (ofCap && direct && S.cap === direct.capability) {
    if (direct.namespace) q.set('namespace', direct.namespace);
    if (direct.scenario) q.set('scenario', direct.scenario);
  }
  if (ofCap && S.panel === 'fixtures') {
    q.set('view', 'fixtures');
    if (S.fixtureId) q.set('fixture', S.fixtureId);
    if (S.fixtureEstate) q.set('look', 'estate');
  }
  if (S.sel && (ofCap || S.view === 'mcp')) q.set('sel', S.sel);
  if (S.view === 'review' && S.check) q.set('check', S.check);
  if (ofCap && S.view !== 'circuit') q.set('view', S.view);
  const s = q.toString();
  return `${ADDRESS[way] ?? ADDRESS.estate}${s ? `?${s}` : ''}`;
}

/**
 * The change set and the edits under it, kept in the tab's session: the circuits they touched, the estate's own collections, and the repairs the
 * person approved in the dock (js/repairs.js keptRepairOf). @param {any} S
 */
function keep(S) {
  try {
    const repair = keptRepairOf(S.repair);
    if (!S.changes.length && !repair) { sessionStorage.removeItem(KEPT); return; }
    const caps = [...new Set(S.changes.map((/** @type {any} */ c) => c.cap).filter((/** @type {any} */ c) => c && S.E.circuits[c]))];
    sessionStorage.setItem(KEPT, JSON.stringify({ run: D.run?.id ?? null, changes: S.changes, circuits: Object.fromEntries(caps.map((c) => [c, S.E.circuits[c]])), roles: S.E.roles, mcp: S.E.mcp, ...(repair ? { repair } : {}) }));
  } catch { /* a session that keeps nothing loses the change set at a reload, never sooner */ }
}
/** What the tab kept, restored: the change set and its circuits, and the repairs approved in the dock. @param {any} S */
function kept(S) {
  try {
    const k = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null');
    let T = S;
    if (k?.changes?.length) {
      for (const [id, c] of Object.entries(k.circuits ?? {})) if (!D.circuits[id]) D.circuits[id] = c;
      T = { ...S, changes: k.changes, E: { ...S.E, circuits: { ...S.E.circuits, ...k.circuits }, ...(k.roles ? { roles: k.roles } : {}), ...(k.mcp ? { mcp: k.mcp } : {}) } };
    }
    const repair = keptRepairOf(k?.repair);
    return repair ? { ...T, repair } : T;
  } catch { return S; }
}

/** @type {any} */
let S = at(kept(initial(D, { framed: true })), addressed());
if (dockBody) S = { ...S, repair: { ...S.repair, open: true } };
/** @type {{ E: any, v: any }} */
let est = { E: null, v: null };
const CAM = D.look.camera, RUN = D.look.run;
const LIGHTS = Object.keys(D.surface.lights);
/** The camera: which drawing and framing it holds, its box, whether it follows what is open. */
const cam = { drawing: '', key: '', /** @type {any} */ box: null, follow: true, glide: 0 };
let runTok = 0;
/** @type {Promise<void>} */
let running = Promise.resolve();

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const svgOf = () => /** @type {SVGSVGElement | null} */ (app.querySelector('.canvas > svg:not([hidden])'));
const canvasOf = () => /** @type {HTMLElement | null} */ (app.querySelector('.canvas'));
const fixtures = fixturePanel(app, D, (/** @type {boolean} */ reset) => {
  if (reset) cam.drawing = '';
  camera(false);
}, (/** @type {string | null} */ id) => {
  if (S.fixtureId !== id) { S = { ...S, fixtureId: id }; stand(false); }
});

/** Tell the shell where the page stands (the view of the trail's switch, the title's subject), and keep the address. @param {boolean} push */
function stand(push) {
  const ofCap = OF_CAP.includes(S.view) && S.cap;
  const way = ofCap ? (S.from === 'review' || S.from === 'mcp' ? S.from : 'estate') : S.view;
  const subject = ofCap ? S.cap : null;
  shell.update({ view: way, subject });
  const to = addressOf(S);
  if (to !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', to);
  keep(S);
}

// ------------------------------------------------------------------ drawing

/** Draw the state in place (js/morph.js): only what differs changes; keep what the person was typing into and where the lens was scrolled. @param {{ glide?: boolean }} [o] */
function render(o = {}) {
  sweepFor();
  if (S.panel !== 'fixtures') operationsFor(S.cap);
  const a = /** @type {any} */ (document.activeElement);
  const focus = a?.dataset?.form ? { name: a.dataset.form, s: a.selectionStart, e: a.selectionEnd } : null;
  const belowWas = app.querySelector('.below');
  const scrollKey = `${S.cap}|${S.sel}|${S.panel}|${S.editor?.id ?? ''}`;
  const scroll = belowWas && belowWas.getAttribute('data-key') === scrollKey ? belowWas.scrollTop : null;
  const editorWas = !!app.querySelector('.editor');
  if (S.view === 'estate' && est.E !== S.E) est = { E: S.E, v: drawEstate(S, D) };
  morph(app, view(S, D, { estate: S.view === 'estate' ? est.v : undefined }));
  fixtures(held.reads.get(S.cap)?.deck, S.fixtureId, direct?.capability === S.cap ? direct : null, !!S.fixtureEstate);
  // Every panel is the person's to size, hide and bring back (data/look.json panels, the splitter the designs share), after every redraw.
  resizable(app, W.look.panels, { key: 'cm-panels', words: W.surface.split });
  const below = app.querySelector('.below');
  if (below) { below.setAttribute('data-key', scrollKey); if (scroll != null) below.scrollTop = scroll; }
  if (focus) {
    const el = /** @type {HTMLInputElement | null} */ (app.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* a field without a caret */ } }
  }
  const ed = app.querySelector('.editor');
  if (ed && !editorWas) ed.scrollIntoView({ block: 'nearest' });
  if (S.panel && !ed && below && scroll == null) below.scrollTop = 0;
  drawDock();
  camera(o.glide !== false);
  for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.toggle('on', cam.follow);
  for (const b of app.querySelectorAll('[data-t="cam:expand"]')) b.classList.toggle('on', surface.classList.contains('is-expanded'));
}

/** The dock, drawn in place into the body the shell handed the page, with the workbench's look: the authoring agent's while it builds, else the repair agent's. */
function drawDock() {
  if (!dockBody) return;
  if (dockSurface.parentNode !== dockBody) dockBody.replaceChildren(dockSurface);
  morph(dockSurface, agentDockOf(S, D) || dockHtmlOf(S, D));
}
// The dock opened or closed in the shell (its Agent, Ctrl J, its close): the state follows it, and the toolbar's Agent with it.
docked = () => { const open = !!dockBody; if (!!S.repair?.open !== open) S = { ...S, repair: { ...S.repair, open } }; render({ glide: false }); };

// ------------------------------------------------------------------ camera

/** Frame the drawing: what is open while following (gliding when what is open changes), otherwise the box the person left it at. @param {boolean} glide */
function camera(glide) {
  const svg = svgOf(), cv = canvasOf();
  if (!svg || !cv) return;
  const drawing = S.view === 'estate' || S.view === 'review' || S.view === 'mcp' ? S.view : `${S.view}:${S.cap}`;
  const key = `${drawing}|${S.sel ?? ''}|${S.check ?? ''}`;
  const cw = cv.clientWidth, ch = cv.clientHeight;
  const same = drawing === cam.drawing && !!cam.box;
  cam.drawing = drawing;
  if (!cam.follow) {
    if (!same) cam.box = frameOf(wholeOf(svg), wholeOf(svg), cw, ch, 99);
    cam.box = fitAspect(cam.box, cw, ch);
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

/** Keep a box's centre and scale, at the canvas's shape. @param {any} b @param {number} cw @param {number} ch */
function fitAspect(b, cw, ch) {
  const s = Math.min(cw / b.w, ch / b.h);
  const w = cw / s, h = ch / s;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
}

/** Glide the camera to a box. @param {any} to @param {number} [ms] */
function glideTo(to, ms = CAM.glide) {
  const from = cam.box ?? to;
  const id = ++cam.glide;
  const t0 = performance.now();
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

/** The person takes the camera. */
function takeOver() { cam.follow = false; cam.glide = 0; for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.remove('on'); }

/** A camera control: Expand lays the canvas over the page's view, under the shell's bar and beside its rail. @param {string} k */
function camCommand(k) {
  const svg = svgOf(), cv = canvasOf();
  if (!svg || !cv) return;
  if (k === 'fit') { cam.follow = true; cam.key = ''; render(); return; }
  if (k === 'expand') { surface.classList.toggle('is-expanded'); cam.key = ''; render({ glide: false }); return; }
  const f = k === 'zoom-in' ? 0.78 : 1.28;
  const b = cam.box ?? wholeOf(svg);
  takeOver();
  glideTo({ x: b.x + (b.w * (1 - f)) / 2, y: b.y + (b.h * (1 - f)) / 2, w: b.w * f, h: b.h * f }, 220);
}

// ------------------------------------------------------------------ popups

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

// ------------------------------------------------------------------ commands

/** The state after a step, drawn, and stood at its address. @param {any} next @param {boolean} [push] */
function become(next, push = true) {
  if (!D.run && next.view === 'estate') return location.assign(ADDRESS.estate);
  const was = S;
  S = next;
  unpop();
  runTok += 1;
  render();
  if (!!S.repair?.open !== shell.docked()) shell.command('agent');
  if ((S.view === 'estate' || S.view === 'review' || S.view === 'mcp' || S.view === 'versions' || S.view === 'around') && was.view !== S.view) intro();
  stand(push && addressOf(was) !== addressOf(S));
}

/** Each circuit asked for, read once: whether it can be drawn (a read only: it admits nothing). @type {Map<string, Promise<boolean>>} */
const circuitReads = new Map();
/** The circuits read so far, by ID, as each read answered. */
const asRead = new Set();
/** What each capability last showed of the run as read: a run the person made here differs from it, and is kept. */
let lastRead = /** @type {Record<string, any>} */ (S.last);

/**
 * A circuit, read through the published reads: one the run reached as the run selected it, another only where the catalogue lists it. Once
 * read it enters the estate (a circuit the person's change set holds stays as they left it), and the run is lit again by every circuit read.
 * One the person opens is read before every read still queued.
 * @param {string} id @param {boolean} [opened]
 */
function circuitFor(id, opened = false) {
  if (!circuitReads.has(id)) circuitReads.set(id, (async () => {
    const own = reached.find((c) => c.capability === id);
    const selection = direct?.capability === id ? direct : null;
    if (!own && !selection && held.catalogueIds && !held.catalogueIds.includes(id)) return S.E.circuits[id] ? true : false;
    const deck = selection && await opening;
    if (deck) {
      // Fixture controls need the scenario and its pinned operations. The
      // wider editing graph can arrive independently without resetting a trace.
      const doc = capabilityDocument([deck]).document;
      D.circuits[id] = circuitFrom(id, doc);
      const scenarios = [{ body: deck }];
      scenariosInto(id, { scenarios }, []);
      asRead.add(id);
      absorb();
      const first = S.E.circuits[id];
      const query = new URLSearchParams({ namespaceId: deck.namespaceId });
      void read('/workspace/circuits/' + encodeURIComponent(id) + '/details?' + query).then(details => {
        if (S.E.circuits[id] !== first || String(details.estateModelPk) !== deck.identity.estateModelId ||
            String(details.capabilityVersionPk) !== deck.identity.capabilityVersionPk) return;
        const complete = circuitFrom(id, capabilityDocument([deck], details).document);
        D.circuits[id] = complete;
        scenariosInto(id, { scenarios, details: { body: details } }, []);
        S = { ...S, E: { ...S.E, circuits: { ...S.E.circuits, [id]: complete } } };
        if (S.panel !== 'fixtures') render({ glide: false });
      }).catch(error => held.failures.set(id, error.message));
      return true;
    }
    /** @type {any} */ let reads = null, refusal = null;
    const doc = await circuitRead(opened ? read.first : read, own ?? selection ?? { capability: id }, own ? built.run : null, null, (/** @type {any} */ r) => { reads = r; }).catch((/** @type {any} */ e) => { refusal = e; held.failures.set(id, e.message); return null; });
    // A capability the estate confirms it does not list (one of the API catalogue's) is drawn from the run that carries it; any other
    // refusal is said.
    const carried = !doc && own && await unlistedRead(read, own, refusal).catch(() => false) ? carriedCircuitOf(id, held.events, own.roots,
      { runId: held.run, emblems, catalogue: held.catalogueIds, checks: W['review-checks'] }) : null;
    if (carried) held.failures.delete(id);
    D.circuits[id] = carried ?? circuitFrom(id, doc);
    if (doc && reads) scenariosInto(id, reads, own ? reads.scenarios.slice(1).map((/** @type {any} */ s) => s.body?.scenarioId) : []);
    asRead.add(id);
    absorb();
    return true;
  })());
  return /** @type {Promise<boolean>} */ (circuitReads.get(id));
}

/**
 * A capability's scenarios, from the reads of its circuit: every scenario its scenario read lists, the one its circuit draws (by its event), the
 * ones the kept run passed through, and its graph from the details read (none where the details read did not answer).
 * @param {string} id @param {any} reads readCircuit's: the scenario reads and the details @param {string[]} passed
 */
function scenariosInto(id, reads, passed) {
  const deck = reads.scenarios[0]?.body, details = reads.details?.body ?? null;
  held.reads.set(id, { deck, details });
  const operations = held.operations.get(id);
  const graph = graphOfReads({ deck, details, catalogue: held.catalogue, operations: operations?.contractId ? operations : null });
  if (graph) D.graphs[id] = graph;
  D['capability-scenarios'].capabilities[id] = scenariosOf({ deck, details, event: D.circuits[id]?.event?.id ?? null, passed });
}

/**
 * The operations of the circuit the person stands on, read whole once (GET /workspace/circuits/{id}/operations, the API catalogue's
 * read-capability-operations): each scenario's operations as its execution authority declares them, so the graph draws a for-each's collection,
 * body and bound and the scenario each call runs. Only the circuit the person opens is read this way, so reading behind the page costs no more.
 * A read only: it admits nothing. Where it does not answer, the graph keeps what the details read gave, and its absence is drawn.
 * @param {string | null | undefined} id
 */
function operationsFor(id) {
  if (!id || !D || held.operations.has(id) || !held.reads.has(id)) return;
  held.operations.set(id, 'reading');
  read(`/workspace/circuits/${encodeURIComponent(id)}/operations`).then((/** @type {any} */ o) => {
    held.operations.set(id, o);
    const { deck, details } = held.reads.get(id);
    const graph = graphOfReads({ deck, details, catalogue: held.catalogue, operations: o?.contractId ? o : null });
    if (graph) D.graphs[id] = graph;
    if (D.sweep) D.sweep = sweepNow();
    render({ glide: false });
  }, (/** @type {any} */ e) => { held.operations.set(id, { failed: e?.message ?? String(e) }); });
}

/** The sweep across both designations from what the page holds now (js/sweep-of.js): the catalogue of circuits, the active catalogue, each circuit read. */
const sweepNow = () => {
  const active = held.active instanceof Promise ? null : held.active ?? null;
  const sweep = sweepOf({ circuits: held.catalogue, active, graphs: D.graphs, at: new Date().toISOString(), words: D.surface.agent.sweep });
  // sweepOf's converted program still names the older read in its provenance.
  if (!sweep || !active) return sweep;
  const from = sweep.read.from.map((/** @type {string} */ path) => path.startsWith('/workspace/host-catalog/') ? indexPath : path);
  return { ...sweep, read: { ...sweep.read, from } };
};

/**
 * The sweep, where "Repair across the estate" shows (the review's panel, or the dock with no circuit open): the active catalogue is read once, then
 * the sweep is made from what the page holds, and again as each circuit is read. A read only: it admits nothing.
 */
const indexPath = '/workspace/host-catalog/index';
function sweepFor() {
  if (!D || !(S.panel === 'repairs' || (!S.cap && S.repair?.open)) || held.active !== undefined) return;
  held.active = Promise.all([read(indexPath), import('../../api-catalogue/js/publication.js')])
    .then(([body, { catalogueIndex }]) => catalogueIndex(body)).catch(() => null).then(active => {
    held.active = active;
    D.sweep = sweepNow();
    render({ glide: false });
  });
}

/** The estate again from every circuit read: what was read enters it, and the run is lit again; the person's edits and runs stay. */
function absorb() {
  if (D.sweep) D.sweep = sweepNow();
  if (T) D.result = resultOf(T, Object.fromEntries([...asRead].map((id) => [id, D.circuits[id]]).filter(([, c]) => !c.unread?.['/'])));
  const fresh = initial(D, { framed: true });
  const last = { ...fresh.last };
  for (const [cap, r] of Object.entries(S.last)) if (r !== lastRead[cap]) last[cap] = r;
  lastRead = fresh.last;
  S = { ...S, E: { ...S.E, circuits: { ...fresh.E.circuits, ...S.E.circuits } }, history: { ...S.history, estate: fresh.history.estate }, last };
}

/** The run's circuits not read yet, read behind the page in the run's order, two at a time (the API host answers on two kernels), each drawn as it arrives. */
async function readBehind() {
  const left = reached.map((c) => c.capability).filter((id) => !circuitReads.has(id));
  const one = async () => { for (let id = left.shift(); id; id = left.shift()) { await circuitFor(id); render({ glide: false }); } };
  await Promise.all([one(), one()]);
  if (held.failures.size) toast(fill(P.circuitsUnread, { n: held.failures.size }));
}

/** One command, as a click sends it. @param {any} c */
async function dispatch(c) {
  if (c.theme) return theme.set(theme.now() === 'dark' ? 'light' : 'dark');
  if (c.cam) return camCommand(c.cam);
  if (S.panel === 'fixtures' && typeof c.fixtureEstate === 'boolean') {
    S = { ...S, fixtureEstate: c.fixtureEstate };
    stand(false);
    return render({ glide: false });
  }
  if (c.panel === 'fixtures' && c.open) {
    const deck = held.reads.get(c.open)?.deck;
    if (!direct || c.open !== direct.capability) {
      const q = new URLSearchParams({ open: c.open, view: 'fixtures' });
      if (deck?.namespaceId) q.set('namespace', deck.namespaceId);
      if (deck?.scenarioId) q.set('scenario', deck.scenarioId);
      return location.assign(ADDRESS.estate + '?' + q);
    }
  }
  // A circuit opened from a part, a chip or a finding is read first where the page has not read it.
  const opens = c.open ?? (c.act === 'open-circuit' ? String(S.sel ?? '').split(':').slice(1).join(':') : null);
  if (opens && !S.E.circuits[opens]) {
    toast(fill(P.readingCircuit, { id: opens }));
    if (!(await circuitFor(opens, true))) return toast(fill(P.noCircuit, { id: opens }));
  }
  if (c.run) return runIt();
  if (c.submit) return submitIt();
  if (c.repair?.author) return authorIt();
  if (c.checks === 'run') return runChecks();
  become(step(S, c, D));
  if (S.view === 'mcp') mcpCircuits();
}

/** Type into a field, as a person's keystroke does. @param {string} name @param {string} value */
function type(name, value) { S = step(S, { form: { [name]: value } }, D); render({ glide: false }); }

/** Say something in the workbench's own toast. @param {string} words */
function toast(words) { S = { ...S, toast: words }; render({ glide: false }); }

function intro() { surface.classList.add('estate-intro'); setTimeout(() => surface.classList.remove('estate-intro'), 2600); }

// ------------------------------------------------------------------ runs, on the person's word

/** The input the person gave the run panel: each field's text, as JSON where it reads as JSON. */
function payloadOf() {
  /** @type {Record<string, any>} */
  const out = {};
  for (const f of S.E.circuits[S.cap]?.given?.fields ?? []) {
    const v = String(S.form[`in-${f.name}`] ?? '').trim();
    if (!v) continue;
    try { out[f.name] = JSON.parse(v); } catch { out[f.name] = v; }
  }
  return out;
}

/** Run it: the open capability, admitted with the input the person gave it; a trial with staged changes has no published operation yet. */
async function runIt() {
  const cap = S.cap, c = S.E.circuits[cap];
  if (!cap || !c) return;
  if (S.changes.some((/** @type {any} */ ch) => ch.cap === cap)) return toast(P.trialUnavailable);
  S = { ...S, panel: 'run', toast: null };
  render({ glide: false });
  toast(fill(P.admitting, { cap }));
  // Its declared input says whether the request goes in an envelope. A contract that can't be read keeps the envelope it always had.
  const contract = c.given?.contract ?? null, given = payloadOf();
  const declared = declaredInputOf(await fetched('/workspace/circuits/' + encodeURIComponent(cap) + '/operations').catch(() => null), contract);
  const r = await started(call, stream, declared ? inputAdmissionOf(cap, c.namespace, declared, given) : admissionOf(cap, c.namespace, contract, given), (id) => toast(fill(P.following, { cap, run: id.slice(0, 8) })));
  if (!r.runId) return toast(fill(P.refused, { cap, code: r.code ?? '' }));
  const ran = await runRead(fetched, r.runId).catch(() => null);
  if (!ran?.built || ran.built.refused) return toast(fill(P.runUnread, { run: r.runId.slice(0, 8) }));
  const result = resultOf(ran.built.timeline, S.E.circuits);
  S = { ...S, panel: 'run', run: { cap, result, n: (S.run?.n ?? 0) + 1, id: r.runId }, last: { ...S.last, [cap]: result }, toast: fill(P.ran, { cap, run: r.runId.slice(0, 8), end: result.outcome.id }) };
  runTok += 1;
  render();
  running = playRun(runTok);
}

/**
 * Submit: the change set the staged changes make (js/submission.js), admitted on the person's word as the estate's governed change
 * (submit-ontology-change-set), followed to its end and its answer drawn in the change set. Only what the estate committed leaves the change
 * set, its parts settled; what it held, and what its change set has no field for, stays kept in the tab as it was. The approved repairs go with it:
 * once the change set is answered, each capability's is authored as Author them authors it.
 */
async function submitIt() {
  const approved = toAuthorOf(S).length > 0;
  const caps = [...new Set(S.changes.map((/** @type {any} */ ch) => ch.cap))];
  const blocking = caps.flatMap((cap) => findingsOf(S.E, cap, D).filter((/** @type {any} */ f) => f.rule.severity === 'danger')).length;
  const Wc = W.surface.panels.changes;
  const { changeSet, sent, kept: left } = changeSetOf(S.changes, { serial: S.serial, day: new Date(), cleared: clearedOf(S, D), keep: S.keep, blocking, run: D.run?.id ?? null, words: Wc, by: 'sfx-platform Maintenance' });
  if (!changeSet) return approved ? authorIt() : toast(fill(P.submitNone, { n: left.length }));
  const n = sent.length;
  S = { ...S, panel: 'changes', editor: null, submitted: null };
  toast(fill(P.submitting, { id: changeSet.id, n }));
  const r = await started(call, stream, submitAdmission(changeSet), (id) => toast(fill(P.submitFollowing, { id: changeSet.id, run: id.slice(0, 8) })));
  const a = answerOf(r.output ?? null, sent, r.code ?? null);
  const word = a.status ? fill(Wc.answer[a.status], { id: changeSet.id, c: a.committed.length, n, run: (r.runId ?? '').slice(0, 8), code: a.code ?? '' }) : fill(Wc.answer.none, { code: a.code ?? '' });
  const done = S.changes.filter((/** @type {any} */ ch) => a.committed.includes(ch.id)), rest = S.changes.filter((/** @type {any} */ ch) => !a.committed.includes(ch.id));
  const settledNow = done.length ? { E: settled(S.E, done, D), changes: rest, serial: S.serial + 1, keep: rest.length ? S.keep : {} } : {};
  S = { ...S, ...settledNow, panel: 'changes', submitted: { ...a, id: changeSet.id, run: r.runId ?? null, sent, kept: left, n }, toast: word };
  keep(S);
  render({ glide: false });
  if (approved) await authorIt();
}

/**
 * Author them: each capability's approved repairs, one author-capability admission per capability on the person's word, with the definition digest
 * the catalogue read as its expected digest, followed to its end and its answer drawn under its declaration. One the page did not read whole is
 * never sent.
 */
async function authorIt() {
  const R = W.surface.agent.repair, caps = toAuthorOf(S);
  S = { ...S, panel: 'changes', editor: null, repair: { ...S.repair, authoring: true } };
  for (const cap of caps) {
    const q = authorRequestOf(S, D, cap);
    if ('why' in q) continue;
    toast(fill(R.authoring, { cap }));
    const r = await started(call, stream, hostAdmissionOf(q.command, RUNS.namespace, q.request), (id) => toast(fill(R.authoringRun, { cap, run: id.slice(0, 8) })));
    const a = authoredAnswerOf(r);
    // Authored, the estate holds the definition it answered: a repair approved on it later is checked against that one.
    S = { ...S, repair: { ...S.repair, answers: { ...S.repair.answers, [cap]: a }, ...(a.ok && a.digest ? { digests: { ...S.repair.digests, [cap]: a.digest } } : {}) } };
    toast(fill(R.answers[a.ok ? /** @type {string} */ (a.status) : 'other'] ?? R.answers.other, { cap, digest: a.digest ?? '', code: a.code ?? '' }));
  }
  S = { ...S, repair: { ...S.repair, authoring: false } };
  render({ glide: false });
}

/** Run checks: the declarations the checks sample, a page a run, two at a time; the review laid out by the design's checks; then kept. */
async function runChecks() {
  if (S.checking) return;
  const C = W['review-checks'], Wc = W.surface.review.checks;
  const progress = (/** @type {string} */ s) => { S = { ...S, checking: { said: s } }; render({ glide: false }); };
  const stop = (/** @type {string} */ why) => { S = { ...S, checking: null, checked: fill(Wc.refused, { why }) }; render({ glide: false }); };
  try {
    const catalogue = held.catalogue ?? await catalogueRead(read);
    const sample = sampleOf(catalogue, C), pages = pagesOf(sample);
    /** @type {Record<string, any>} */
    const details = {};
    /** @type {any[]} */
    const log = [];
    let done = 0;
    progress(fill(Wc.reading, { n: 0, of: pages.length }));
    const queue = [...pages];
    const worker = async () => {
      for (let page = queue.shift(); page; page = queue.shift()) {
        const pageIds = page;
        const r = await started(call, stream, declarationsAdmission(pageIds)).catch(() => ({ code: 'RUN_UNFINISHED' }));
        const landed = landedOf(pageIds, /** @type {any} */ (r).output ?? null, /** @type {any} */ (r).code ?? null);
        Object.assign(details, landed.details);
        log.push(...landed.log);
        done += 1;
        progress(fill(Wc.reading, { n: done, of: pages.length }));
      }
    };
    await Promise.all([worker(), worker()]);
    progress(Wc.laying);
    const topology = await read('/workspace/ontology/topology').catch(() => null);
    const order = new Map(sample.map((id, i) => [id, i]));
    log.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    const readAt = Object.values(details).map((d) => d.readAt).filter(Boolean).sort()[0] ?? new Date().toISOString();
    const L = reviewOf({ catalogue, details, log, topology, readAt, host: location.host }, C, { environment: P.environment, held: Object.keys(S.E.circuits) });
    progress(Wc.keeping);
    const k = await started(call, stream, reviewAdmission(keptOf(L))).catch(() => ({ code: 'RUN_UNFINISHED' }));
    if (!(/** @type {any} */ (k).output?.status === 'KEPT')) return stop(/** @type {any} */ (k).code ?? /** @type {any} */ (k).output?.code ?? 'RUN_UNFINISHED');
    held.reviews = null;
    await reviewRead();
    S = { ...S, checking: null, checked: fill(Wc.kept, { n: L.review.findings.length, sampled: L.review.figures?.sampled ?? Object.keys(details).length }) };
    est = { E: null, v: null };
    render();
  } catch (e) { stop(/** @type {Error} */ (e).message); }
}

// ------------------------------------------------------------------ what the other ways in read, in the background

/** The reviews kept for the person: the newest laid out by these checks is the review, every kept one its history. */
async function reviewRead() {
  if (held.reviews) return;
  const reviews = await reviewsRead(read).catch(() => []);
  held.reviews = reviews;
  const laid = reviews.map((/** @type {any} */ r) => ({ r, L: laidOf(r.review) })).filter((/** @type {any} */ x) => x.L);
  // The reviews kept that these checks cannot lay out are said, not drawn.
  D.reviewsKept = reviews.length;
  if (!laid.length) { D.review = null; return; }
  const [now] = laid;
  const measures = Object.entries(W.surface.review.trend.measures).map(([id, label]) => ({ id, label }));
  D.review = {
    review: now.L.review, checks: W['review-checks'], vocabulary: now.L.vocabulary, classification: now.L.classification, families: now.L.families, providers: now.L.providers,
    history: { measures, spans: [], reviews: laid.slice(1).reverse().map((/** @type {any} */ x) => ({ at: String(x.r.keptAt ?? x.L.review.read.at).slice(0, 10), label: x.L.review.read.day ?? String(x.r.keptAt).slice(0, 10), basis: 'measured',
      values: Object.fromEntries(measures.map((/** @type {any} */ m) => [m.id, x.L.review.findings.find((/** @type {any} */ f) => f.id === m.id)?.n ?? null])) })) },
  };
}

/** The MCP catalogue: read-mcp-catalog's newest output and read-provider-registry's (the registry), and the catalogue's own circuits. */
async function mcpRead() {
  if (held.mcp) return;
  held.mcp = 'reading';
  const newest = async (/** @type {string} */ cap) => { const run = await newestRun(read, cap).catch(() => null); return { run, output: run ? await outputRead(read, run).catch(() => null) : null }; };
  const [tooling, registry] = await Promise.all([newest(D.mcp.circuits.catalogue), newest(REGISTRY_CAPABILITY)]);
  const mcp = mcpOf(W.mcp, { ...tooling, registry });
  D.mcp = mcp;
  held.mcp = mcp;
  S = { ...S, E: { ...S.E, mcp: { ...S.E.mcp, tooling: S.E.mcp?.tooling?.length ? S.E.mcp.tooling : structuredClone(mcp.tooling) } } };
}
/**
 * The model roles and their providers: the newest read of each capability's model invocations that analysis-read-capability-model-invocation-
 * declaration kept (js/models-of.js). Once read they are the estate's roles, unless the person's change set holds a role it changed.
 */
async function modelsRead() {
  if (held.models) return;
  held.models = true;
  const rows = (await runsOf(read, MODELS_CAPABILITY, 20).catch(() => [])).filter((/** @type {any} */ r) => r.state === 'completed' || r.endedAt);
  const reads = (await Promise.all(rows.map(async (/** @type {any} */ r) => ({ run: r.runId, at: r.endedAt ?? r.completedAt ?? null, output: await outputRead(read, r.runId).catch(() => null) })))).filter((x) => x.output);
  if (!reads.length) return;
  const models = modelsOf(reads, P.modelsRead);
  if (!models.roles.length) return;
  D.models = models;
  if (!S.changes.some((/** @type {any} */ ch) => ch.kind === 'model')) S = { ...S, E: { ...S.E, roles: structuredClone(models.roles) } };
}
/**
 * The figures a UI/UX contract is previewed with: the kept run data/experience.json preview names, its output and every page of its events
 * (js/evidence-of.js), read once behind the page and held in memory. Reading it admits nothing.
 */
async function evidenceRead() {
  const preview = W.experience.preview, X = W.surface.xp;
  if (!preview?.run || D.evidence.read) return;
  try {
    const [output, events] = [await outputRead(read, preview.run), await eventsRead(read, preview.run)];
    D.evidence = evidenceOf(preview, { output, events, at: new Date().toISOString(), through: fill(X.evidenceThrough, { run: preview.run.slice(0, 8) }) });
  } catch (e) {
    D.evidence = { ...D.evidence, because: fill(X.evidenceUnread, { label: preview.label, why: /** @type {Error} */ (e).message }) };
  }
}
async function mcpCircuits() { for (const id of Object.values(D.mcp.circuits)) await circuitFor(/** @type {string} */ (id)); render({ glide: false }); }

// ------------------------------------------------------------------ the run's dot along its route

/** The run's dot along its route, lighting each part as it passes, the camera following while it may. @param {number} tok */
async function playRun(tok) {
  const svg = svgOf();
  if (!svg || !S.run) return;
  const r = S.run.result, cap = S.run.cap;
  const route = routeOf(S.E, D, cap, r);
  const parts = new Map([...svg.querySelectorAll('.part[data-t]')].map((e) => [/** @type {any} */ (e).dataset.t, e]));
  for (const p of parts.values()) p.classList.remove(...LIGHTS);
  for (const w of svg.querySelectorAll('.w-lit')) w.classList.remove('w-lit');
  const strip = app.querySelector('.strip');
  strip?.classList.add('is-playing');
  const stripItems = strip ? [...strip.querySelectorAll('li')] : [];
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('r', '6'); dot.setAttribute('class', 'dot');
  svg.appendChild(dot);
  const centre = (/** @type {string} */ t) => { const b = boxesOf(svg, [t])[0]; return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null; };
  /** @param {string} a @param {string} b */
  const wireOf = (a, b) => {
    for (const w of svg.querySelectorAll('path.w')) {
      const f = w.getAttribute('data-from'), to = w.getAttribute('data-to');
      if (f === a && to === b) return { w: /** @type {SVGPathElement} */ (w), back: false };
      if (f === b && to === a) return { w: /** @type {SVGPathElement} */ (w), back: true };
    }
    return null;
  };
  let prev = /** @type {string | null} */ (null), stepN = 0;
  const live = () => tok === runTok && svg.isConnected;
  try {
    for (let i = 0; i < route.length; i += 1) {
      const s = route[i];
      if (!live()) return;
      const el = parts.get(s.t);
      if (!el) continue;
      const to = centre(s.t);
      if (!to) continue;
      const ms = RUN.hop;
      const wire = prev ? wireOf(prev, s.t) : null;
      if (wire) {
        const L = wire.w.getTotalLength(), t0 = performance.now();
        await new Promise((done) => {
          const tick = (/** @type {number} */ now) => {
            if (!live()) return done(undefined);
            const k = Math.min(1, (now - t0) / ms);
            const pt = wire.w.getPointAtLength((wire.back ? 1 - k : k) * L);
            dot.setAttribute('cx', String(pt.x)); dot.setAttribute('cy', String(pt.y));
            if (k < 1) requestAnimationFrame(tick); else done(undefined);
          };
          requestAnimationFrame(tick);
        });
        wire.w.classList.add('w-lit');
      } else {
        dot.setAttribute('cx', String(to.x)); dot.setAttribute('cy', String(to.y));
        if (prev) await sleep(ms / 2);
      }
      if (!live()) return;
      if (s.cls) { el.classList.remove(...LIGHTS); el.classList.add(s.cls); }
      if (s.t.startsWith('operation:') && s.cls === 'lt-current') {
        if (cam.follow) {
          const group = [s.t];
          for (let j = i + 1; j < route.length && !route[j].t.startsWith('operation:'); j += 1) group.push(route[j].t);
          const want = unionOf(boxesOf(svg, group), CAM.margin * 2);
          const cv = canvasOf();
          if (want && cv) glideTo(frameOf(want, wholeOf(svg), cv.clientWidth, cv.clientHeight, CAM.most * 0.8), RUN.hop * 2);
        }
        await sleep(RUN.step);
      }
      if (s.t.startsWith('operation:') && (s.cls === 'lt-ok' || s.cls === 'lt-fail')) { stripItems[stepN]?.classList.add('is-shown'); stepN += 1; }
      if (s.t === 'then' || s.t.startsWith('variant:') || s.t === 'unmatched') stripItems[stripItems.length - 1]?.classList.add('is-shown');
      prev = s.t;
    }
    await sleep(RUN.end);
  } finally {
    dot.remove();
    if (tok === runTok) {
      strip?.classList.remove('is-playing');
      for (const li of stripItems) li.classList.add('is-shown');
      if (cam.follow) { const svg2 = svgOf(), cv = canvasOf(); if (svg2 && cv) glideTo(framing(svg2, cv.clientWidth, cv.clientHeight, CAM)); }
    }
  }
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
  dispatch(JSON.parse(el.dataset.cmd ?? '{}'));
});
dockSurface.addEventListener('click', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-cmd]'));
  if (!el || /** @type {any} */ (el).disabled) return;
  dispatch(JSON.parse(el.dataset.cmd ?? '{}'));
});
dockSurface.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.dataset.form) type(el.dataset.form, el.value);
});
app.addEventListener('keydown', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target);
  if ((ev.key === 'Enter' || ev.key === ' ') && el.matches?.('[role="button"][data-cmd]:not(button)')) { ev.preventDefault(); dispatch(JSON.parse(el.dataset.cmd ?? '{}')); }
});
document.addEventListener('keydown', (ev) => {
  // Escape climbs one level, unless the shell has something open over the page (its palette, keys or sign-in sheet).
  if (ev.key !== 'Escape' || shell.root.querySelector('.pp-shell-overlay > *') || ev.defaultPrevented) return;
  dispatch({ up: true });
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.dataset.form) type(el.dataset.form, el.value);
});
app.addEventListener('pointerover', (ev) => {
  if (drag?.moved) return;
  const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]');
  if (el) pop(/** @type {string} */ (/** @type {HTMLElement} */ (el).dataset.t));
});
app.addEventListener('pointerout', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]');
  if (el && !el.contains(/** @type {Node | null} */ (ev.relatedTarget))) unpop();
});
app.addEventListener('focusin', (ev) => { const el = /** @type {HTMLElement} */ (ev.target).closest('.canvas [data-t]'); if (el) pop(/** @type {string} */ (/** @type {HTMLElement} */ (el).dataset.t)); });
app.addEventListener('focusout', () => unpop());
addEventListener('resize', () => { cam.key = ''; render({ glide: false }); });

// The shell's switch between the three ways in, and its rail's Maintenance, move within this page: a plain link, without a reload.
shell.root.addEventListener('click', (ev) => {
  const a = /** @type {HTMLAnchorElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('a[href]'));
  if (!a || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || !VIEWS[url.pathname]) return;
  if (direct || url.searchParams.get('view') === 'fixtures') return;
  ev.preventDefault();
  history.pushState(null, '', url.pathname + url.search);
  arrive();
}, true);

/** The address changed under the page (Back, Forward, the switch): stand where it says, keeping the change set. */
async function arrive() {
  const where = addressed();
  if (where.open) await circuitFor(where.open, true);
  if (where.way === 'review') await reviewRead();
  if (where.way === 'mcp') await mcpRead();
  S = at({ ...S, toast: null }, where);
  unpop();
  runTok += 1;
  render();
  intro();
  stand(false);
  if (S.view === 'mcp') mcpCircuits();
}
addEventListener('popstate', () => { arrive(); });

// ------------------------------------------------------------------ start

{
  const where = addressed();
  if (where.way === 'review') { said(P.readingReviews); await reviewRead(); }
  if (where.way === 'mcp') { said(P.readingMcp); await mcpRead(); }
  if (where.open && (direct || !S.E.circuits[where.open])) { said(fill(P.readingCircuit, { id: where.open })); await circuitFor(where.open, true); }
  S = at(S, where);
  // The run's other circuits are read behind the page; where they are drawn, the page says they are filling in.
  const left = reached.filter((c) => !circuitReads.has(c.capability)).length;
  if (left && (S.view === 'estate' || S.view === 'circuit')) S = { ...S, toast: fill(P.readingCircuits, { n: left, run: held.run.slice(0, 8) }) };
}
render({ glide: false });
app.removeAttribute('aria-busy');
intro();
stand(false);
readBehind();
if (S.view === 'mcp') mcpCircuits();
// A direct circuit doesn't need the other pages' retained runs or a preview.
if (!direct) {
  reviewRead().then(() => { if (S.view === 'review' || S.view === 'circuit') render({ glide: false }); });
  mcpRead().then(() => { if (S.view === 'mcp') render({ glide: false }); });
  modelsRead().then(() => { if (S.view !== 'estate') render({ glide: false }); });
  evidenceRead().then(() => { if (S.view === 'circuit') render({ glide: false }); });
}
}
