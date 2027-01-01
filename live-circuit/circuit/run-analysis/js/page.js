// @ts-check
/**
 * Run analysis's page (/circuit/run-analysis), the same in the browser and the desktop app, inside the one shell (shell.js). It is the run
 * analysis design's page controller (prototype.js), the platform's own: it draws each state with js/app.js, sends every click, keystroke
 * and key to the one step, and makes the reads the state names.
 *
 * It mounts the shell and the workspace's frame before any read. Then it reads, through the workspace adapter, what the API capability
 * catalogue's commands answer by their routes (data/commands.json `catalogue`): every read `readsOf` names and the state has not answered,
 * two in flight, each answer held to its contract, a code the catalogue gives for a command it does not publish kept as not available yet,
 * any other refusal kept with its code and a way to read it again. A read the person's typing names (the search box's suggestions) waits
 * for their pause, its `wait`, and the one before it is abandoned when the next goes. Opening, refreshing or selecting admits nothing.
 *
 * Its address is the active document (the place alone, ?run=, ?run=&claim=, ?claim=, ?investigation=&version=, ?package= or ?doc=), so a
 * link or a reload reopens it; `back` is kept as the shell draws it. While the page is open its commands' keys (data/commands.json) are read
 * before the shell's; Ctrl+K stays the shell's palette.
 */
import { mountShell, theme } from '../../shell.js';
import { bindAttempts } from '../../verification/js/attempts.js';
import { navigation } from '../../shell-data.js';
import { conversationSteps } from '../../agent/js/links.js';
import { morph } from '../../workbench/js/morph.js';
import { paced, eventsRead, circuitRead, unlistedRead } from '../../workbench/js/reads.js';
import { circuitOf } from '../../workbench/js/circuit-of.js';
import { inlineGraph, graphsRead, readEventStream } from '../../observe-panel.js';
import { started, hostAdmissionOf } from '../../workbench/js/runs.js';
import { framing, setBox, wholeOf } from '../../workbench/js/camera.js';
import { problems } from '../../contract-check.js';
import { R as D, answers as answerContracts } from './data.js';
import { initial, step, view, readsOf, activeOf, titleOf, selectCmd } from './app.js';
import { EPOCH_MS, PER_MS } from './time.js';
import { dockHtmlOf } from './dock.js';
import { resizable } from '../../sej/js/splitter.js';

const C = D.commands;
const PLACE = 'run-analysis';
/** Now, as the state counts time: 100 ns ticks since the epoch time.js names. */
const nowTicks = () => (Date.now() - EPOCH_MS) * PER_MS;

// ------------------------------------------------------------------ the address

/** What an address opens. @param {URLSearchParams} q */
function startOf(q) {
  const doc = q.get('doc');
  if (doc) { try { const t = JSON.parse(doc); if (t && typeof t.kind === 'string') return { tabs: [t] }; } catch { /* an unreadable document opens all history */ } }
  const run = q.get('run'), claim = q.get('claim');
  if (run && claim) return { tabs: [{ kind: 'run', run }, { kind: 'claim', claim, run }], active: conversationSteps(q.get('back'), navigation).length ? 1 : 0 };
  if (run) return { tabs: [{ kind: 'run', run }] };
  if (claim) return { tabs: [{ kind: 'claim', claim }] };
  const pkg = q.get('package');
  if (pkg) return { tabs: [{ kind: 'package', package: pkg }] };
  const inv = q.get('investigation');
  if (inv) return { tabs: [{ kind: 'explorer', scope: 'all' }], investigation: { id: inv, version: q.get('version') } };
  return {};
}
/** A tab as its address names it: what reopens it, in this window or another. @param {any} x */
function addressOf(x) {
  const q = new URLSearchParams();
  if (!x) return q;
  if (x.kind === 'run') q.set('run', x.run);
  else if (x.kind === 'claim' && x.claim) { if (x.run) q.set('run', x.run); q.set('claim', x.claim); }
  else if (x.kind === 'package') q.set('package', String(x.package));
  else if (x.kind === 'explorer' && x.q.grain === 'runs' && x.q.scope === 'all' && !x.q.search && !x.q.time && !x.q.where.length && !x.q.sort.length && !x.q.group && x.q.membership === 'live' && !x.q.page.after) { /* all history: the place alone */ }
  else q.set('doc', JSON.stringify(docOf(x)));
  return q;
}
/** What opens a document again. @param {any} x */
const docOf = (x) => (x.kind === 'run' ? { kind: 'run', run: x.run, view: x.view, cursor: x.cursor } : x.kind === 'sql' ? { kind: 'sql', text: S.form[`sql:${x.id}`] ?? x.text ?? '' } : x.kind === 'explorer' ? { kind: 'explorer', scope: x.q.scope, q: x.q } : x.kind === 'object' ? { kind: 'object', object: x.object } : x.kind === 'session' ? { kind: 'session', session: x.session } : x.kind === 'compare' ? { kind: 'compare', runs: x.runs } : x.kind === 'analyze' ? { kind: 'analyze', q: x.q } : x.kind === 'newrun' ? { kind: 'newrun', source: x.source } : { kind: x.kind });

const here = new URL(location.href);
const back = here.searchParams.get('back');

// ------------------------------------------------------------------ the shell, then the page's frame, before any read

/** The dock's body while the shell's dock is open (its panel `agent`): the page draws the repair agent's dock there (js/dock.js). */
let dockBody = /** @type {HTMLElement | null} */ (null);
let ready = false;
const shell = mountShell({ place: PLACE, steps: conversationSteps(back, navigation), subject: null, reload: () => location.reload(),
  dock: (/** @type {HTMLElement | null} */ body) => { dockBody = body; if (ready) { followDock(); draw(); } } });
const surface = document.createElement('div');
surface.className = 'wb-surface ra-surface';
surface.innerHTML = '<div class="ra-root" aria-busy="true"></div>';
shell.page.append(surface);
bindAttempts(shell);
theme.follow((/** @type {string} */ t) => { surface.dataset.theme = t; });
const root = /** @type {HTMLElement} */ (surface.querySelector('.ra-root'));

/** @type {any} */
let S = initial(D, startOf(here.searchParams), nowTicks());
if (surface.clientWidth && surface.clientWidth < D.look.layout.narrowBelow) S = step(S, { narrow: true }, D);
ready = true;
followDock();

/** Whether the dock is open is the shell's: the state follows it. */
function followDock() { const open = !!dockBody; if (!!S.repair?.open !== open) S = step(S, { repair: { open } }, D); }
/** The dock, drawn into the body the shell handed the page while it is open. */
function drawDock() { if (dockBody) morph(dockBody, dockHtmlOf(S, D)); }

// ------------------------------------------------------------------ reads

/** @param {string} path @param {AbortSignal} [signal] */
async function call(path, signal) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', headers: { accept: 'application/json' }, signal });
  let body = null;
  try { body = await r.json(); } catch { /* a body that is no JSON says nothing more than its status */ }
  return { status: r.status, body, code: body?.code ?? body?.error?.code ?? (typeof body?.error === 'string' ? body.error : null) };
}
const read = paced(call, 2);
/** A call that admits: POST /runs, then the run followed as Maintenance follows one (workbench/js/runs.js started). @param {string} path @param {any} [init] */
async function hostCall(path, init = {}) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', ...init, headers: { accept: 'application/json', ...init.headers } });
  let body = null;
  try { body = await r.json(); } catch { /* a body that is no JSON says nothing more than its status */ }
  return { status: r.status, body, code: body?.code ?? body?.error?.code ?? (typeof body?.error === 'string' ? body.error : null) };
}
/** @param {string} path @param {(kind: string, event: any) => void} on @param {AbortSignal} signal */
const stream = async (path, on, signal) => readEventStream(await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal }), on);
/**
 * A run the person's word named (S.send), and its answer folded back in. A New run submission is the request exactly as the form shows it,
 * answered by admission: admitted with its run, refused with its code, or no response (a call that never answered, or one the person asked
 * to lose, whose answer the page drops). Any other is a run of the page's commands, admitted and followed to its end as Maintenance follows
 * one. @param {any} s
 */
async function admit(s) {
  if (s.as === 'run') {
    const a = await hostCall(s.request.path, { method: s.request.method, headers: { 'content-type': 'application/json', ...s.request.headers }, body: JSON.stringify(s.request.body) }).catch(() => null);
    const run = typeof a?.body?.runId === 'string' ? a.body.runId : null;
    act({ admitted: { key: s.key, lost: s.lose || !a, run, request: a?.body?.requestId ?? null, deduplicated: !!a?.body?.deduplicated,
      ...(run || !a ? {} : { code: a.code ?? `HTTP_${a.status}`, fields: Array.isArray(a.body?.fields) ? a.body.fields : [] }) } });
    return;
  }
  const ran = await started(hostCall, stream, hostAdmissionOf(s.id, C.catalogue.namespace, s.request)).catch((x) => ({ code: String(x?.code ?? x?.message ?? 'RUN_UNFINISHED') }));
  if (s.as === 'author') act({ authored: { cap: s.cap, ran } });
  else act({ ran: { key: s.key, ran } });
}
/** The reads asked and not yet answered, by key. */
const flying = new Set();
/**
 * A read's answer as the state keeps it: held to its contract, or the first departure said; a command the catalogue does not publish as
 * absent; anything else refused with its code. @param {any} r the read @param {{ status: number, body: any, code: string | null }} a
 */
function answerFrom(r, a) {
  if (a.status === 200) {
    const contract = answerContracts.get(r.id);
    const departures = contract ? problems(contract, a.body) : [];
    return departures.length ? { key: r.key, state: 'departs', first: departures[0], code: 'ANSWER_DEPARTS_FROM_CONTRACT' } : { key: r.key, state: 'ok', value: a.body };
  }
  const code = a.code ?? `HTTP_${a.status}`;
  // What the identity database does not keep yet is not available yet, with the need that makes it.
  const need = C.catalogue.unheld.includes(code) && typeof a.body?.error?.need === 'string' ? a.body.error.need : null;
  if (need) return { key: r.key, state: 'absent', code, need };
  return { key: r.key, state: C.catalogue.absent.includes(code) ? 'absent' : 'refused', code };
}
/** A read's body, or a throw that carries its status and code, as Maintenance's reads take it. @param {string} path */
async function bodyRead(path) {
  const a = await read(path);
  if (a.status !== 200) throw Object.assign(new Error(a.code ?? `HTTP_${a.status}`), { status: a.status, code: a.code ?? `HTTP_${a.status}` });
  return a.body;
}
/**
 * A Run document's run read, as the console reads a run: the run, every page of its events in cursor order, and each graph a marker names
 * that its event did not carry, read once (a graph the host refuses, 409, is drawn without). @param {string} id
 */
async function runLoad(id) {
  const at = `/workspace/runs/${encodeURIComponent(id)}`;
  const run = await bodyRead(at);
  const events = await eventsRead(bodyRead, id);
  /** @type {[string, any][]} */
  const graphs = [];
  const asked = new Set();
  for (const e of events) {
    const marker = e?.kind === 'graph.captured' && !inlineGraph(e) ? e.payload?.rootExecutionId : null;
    if (!marker || asked.has(marker)) continue;
    asked.add(marker);
    try { graphs.push(...graphsRead(await bodyRead(`${at}/graph?rootExecutionId=${encodeURIComponent(marker)}`))); }
    catch (x) { if (/** @type {any} */ (x).status !== 409) throw x; }
  }
  return { run, events, graphs };
}
/** The console's emblem art by subject ID (console/registry.json emblems), read once for every circuit the page draws, as Maintenance's. @type {Promise<Record<string, string>> | null} */
let emblemArt = null;
const emblemsRead = () => (emblemArt ??= fetch('/circuit/console/registry.json').then((x) => x.json()).then((x) => x.emblems ?? {}, () => ({})));
/**
 * A capability's circuit, as Maintenance reads and holds it (workbench/js/reads.js circuitRead, workbench/js/circuit-of.js), its emblems the
 * console's. Where the estate confirms it does not list the capability (reads.js unlistedRead), the refusal is the details read's: 404
 * CAPABILITY_NOT_FOUND, absent, which the run view draws from the run that carries it. @param {any} r
 */
async function circuitLoad(r) {
  const selection = { capability: r.cap, namespace: r.namespace ?? null };
  const [read, emblems] = await Promise.all([circuitRead(bodyRead, selection).then((doc) => ({ doc, refused: null }), async (x) => ({ doc: null,
    refused: (await unlistedRead(bodyRead, selection, x).catch(() => false)) ? Object.assign(new Error('CAPABILITY_NOT_FOUND'), { status: 404, code: 'CAPABILITY_NOT_FOUND' }) : x })), emblemsRead()]);
  if (read.refused) throw read.refused;
  return circuitOf(read.doc, { catalogue: null, emblems, checks: D.cm['review-checks'] ?? null });
}
/** A loaded read's refusal, kept as the state keeps any. @param {any} r @param {any} x */
const refusalOf = (r, x) => { const code = String(x?.code ?? (x?.status ? `HTTP_${x.status}` : 'API_UNREACHABLE')); return { key: r.key, state: C.catalogue.absent.includes(code) ? 'absent' : 'refused', code }; };

/**
 * The read the person's typing names, waiting for their pause or asked: one at a time. The next abandons it, and so does the typing moving
 * on with none named, its answer dropped. @type {{ key: string, timer: any, abort: AbortController | null } | null}
 */
let typing = null;
/** @param {any} r a read with its wait */
function afterPause(r) {
  if (typing?.key === r.key) return;
  abandon();
  const mine = { key: r.key, timer: /** @type {any} */ (0), abort: /** @type {AbortController | null} */ (null) };
  typing = mine;
  mine.timer = setTimeout(() => {
    if (typing !== mine) return;
    const abort = new AbortController();
    mine.abort = abort;
    flying.add(r.key);
    void call(r.path, abort.signal)
      .then((a) => answerFrom(r, a), () => (abort.signal.aborted ? null : { key: r.key, state: 'refused', code: 'API_UNREACHABLE' }))
      .then((answered) => { flying.delete(r.key); if (typing === mine) typing = null; if (answered && !abort.signal.aborted) act({ answered }); });
  }, r.wait);
}
function abandon() {
  if (!typing) return;
  clearTimeout(typing.timer);
  typing.abort?.abort();
  flying.delete(typing.key);
  typing = null;
}
/** The run streams followed, by their read's key, each with what lets it go. */
const following = new Map();
/**
 * What a run's event stream sends after a cursor: read until records arrive and the stream has stayed quiet a moment (look.json follow.quiet),
 * or until the run's end; a stream that closes with nothing new while the run goes on is read again after a while (follow.again). Then the
 * run read once more, for the state it stands in. A stream that cannot be read throws, and the connection is lost.
 * @param {any} r @param {AbortSignal} signal
 */
async function followLoad(r, signal) {
  const at = `/workspace/runs/${encodeURIComponent(r.run)}`;
  /** @type {any[]} */
  const got = [];
  let ended = false;
  while (!got.length && !ended && !signal.aborted) {
    const stop = new AbortController(), quit = () => stop.abort();
    signal.addEventListener('abort', quit);
    let quiet = /** @type {any} */ (0);
    try {
      await stream(`${at}/events/stream?after=${r.after}`, (/** @type {string} */ kind, /** @type {any} */ event) => {
        const k = event?.kind ?? kind;
        if (Number.isSafeInteger(event?.cursor) && event.cursor > r.after && !got.some((x) => x.cursor === event.cursor)) got.push(event);
        if (k === 'run.exited' || k === 'end') { ended = true; quit(); return; }
        if (got.length) { clearTimeout(quiet); quiet = setTimeout(quit, D.look.follow.quiet); }
      }, stop.signal);
    } catch (x) { if (!stop.signal.aborted) throw x; }
    finally { clearTimeout(quiet); signal.removeEventListener('abort', quit); }
    if (!got.length && !ended && !signal.aborted) {
      const now = await bodyRead(at);
      if (['completed', 'failed', 'canceled', 'stopped'].includes(now?.state)) ended = true;
      else await new Promise((done) => setTimeout(done, D.look.follow.again));
    }
  }
  if (signal.aborted) throw Object.assign(new Error('ABANDONED'), { code: 'ABANDONED' });
  return { run: await bodyRead(at), events: got.sort((x, y) => x.cursor - y.cursor), graphs: [] };
}
/** Make every read the state names and has not answered. */
function readAll() {
  const named = readsOf(S, D);
  if (typing && !named.some((r) => r.key === typing?.key)) abandon();
  // A stream the state no longer follows (the connection dropped, the document closed) is let go.
  for (const [key, abort] of following) if (!named.some((r) => r.key === key)) { abort.abort(); following.delete(key); flying.delete(key); }
  for (const r of named) {
    if (S.answers[r.key] || flying.has(r.key)) continue;
    if (r.wait != null) { afterPause(r); continue; }
    flying.add(r.key);
    // A run and a circuit are read as the console and Maintenance read them, several reads each, answered as one.
    if (r.via === 'follow') {
      const abort = new AbortController();
      following.set(r.key, abort);
      void followLoad(r, abort.signal)
        .then((value) => ({ key: r.key, state: 'ok', value }), (x) => (abort.signal.aborted ? null : refusalOf(r, x)))
        .then((answered) => { if (following.get(r.key) === abort) { following.delete(r.key); flying.delete(r.key); } if (answered) act({ answered }); });
      continue;
    }
    if (r.via) {
      void (r.via === 'run' ? runLoad(r.run) : circuitLoad(r))
        .then((value) => ({ key: r.key, state: 'ok', value }), (x) => refusalOf(r, x))
        .then((answered) => { flying.delete(r.key); act({ answered }); });
      continue;
    }
    void read(r.path)
      .then((a) => answerFrom(r, a), () => ({ key: r.key, state: 'refused', code: 'API_UNREACHABLE' }))
      .then((answered) => { flying.delete(r.key); act({ answered }); });
  }
}

// ------------------------------------------------------------------ drawing

let shownSubject = /** @type {string | null} */ (null);
/** Whether the arrow keys just moved the calendar's day, so the drawing gives that day the focus. */
let dayKeys = false;
let shownAddress = '';
function draw() {
  const a = /** @type {any} */ (document.activeElement);
  const focus = a?.dataset?.form && root.contains(a) ? { name: a.dataset.form, s: a.selectionStart, e: a.selectionEnd } : null;
  morph(root, view(S, D));
  // Every panel inside a document is the person's to size, hide and bring back (look.json panels, the splitter the designs share), each
  // named in the surface's words; the repair agent's dock is the shell's, which sizes it.
  const P = D.surface.shell.panel;
  for (const p of D.look.panels) resizable(root, [p], { key: 'ra-panels', words: { handle: P.handle.replace('{panel}', P.names[p.id] ?? p.id), collapsed: P.collapsed } });
  drawDock();
  root.removeAttribute('aria-busy');
  if (focus) {
    const el = /** @type {HTMLInputElement | null} */ (root.querySelector(`[data-form="${CSS.escape(focus.name)}"]`));
    if (el && document.activeElement !== el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(focus.s, focus.e); } catch { /* no caret */ } }
  }
  // The calendar's day under the keyboard keeps the focus as the arrow keys move it.
  if (dayKeys) { dayKeys = false; /** @type {HTMLElement | null} */ (root.querySelector('.dtp-d.focus'))?.focus({ preventScroll: true }); }
  const t = activeOf(S);
  const subject = t ? titleOf(D, t) : null;
  if (subject !== shownSubject) { shownSubject = subject; shell.update({ subject }); }
  // The address is the active document, so a link or a reload reopens it.
  const q = addressOf(t);
  if (back) q.set('back', back);
  const address = `${location.pathname}${q.size ? `?${q}` : ''}`;
  if (address !== shownAddress) { shownAddress = address; if (address !== `${location.pathname}${location.search}`) history.replaceState(null, '', address); }
  camera();
}

// ------------------------------------------------------------------ the camera over a circuit

/** The camera over the Run document's circuit, as Maintenance's (workbench/js/camera.js): it frames what is open and follows it, until the
 * person zooms; Fit gives the following back. */
const cam = { follow: true, key: '', box: /** @type {any} */ (null) };
function camera() {
  const svg = /** @type {SVGSVGElement | null} */ (root.querySelector('.cx-canvas > svg'));
  const cv = svg?.parentElement;
  if (!svg || !cv || !cv.clientWidth) return;
  const t = activeOf(S);
  const key = `${t?.id}|${t?.exec}|${t?.part ?? ''}`;
  if (key !== cam.key) cam.follow = true;
  cam.key = key;
  if (cam.follow || !cam.box) cam.box = framing(svg, cv.clientWidth, cv.clientHeight, D.cm.look.camera);
  setBox(svg, cam.box);
}
/** A camera control: fit follows again; zoom moves the box about its centre and leaves it the person's. @param {string} k */
function camCommand(k) {
  const svg = /** @type {SVGSVGElement | null} */ (root.querySelector('.cx-canvas > svg'));
  if (!svg) return;
  if (k === 'fit') { cam.follow = true; camera(); return; }
  const f = k === 'zoom-in' ? 0.78 : 1.28, b = cam.box ?? wholeOf(svg);
  cam.follow = false;
  cam.box = { x: b.x + (b.w * (1 - f)) / 2, y: b.y + (b.h * (1 - f)) / 2, w: b.w * f, h: b.h * f };
  setBox(svg, cam.box);
}

/** One command, as a click, a key or an answer sends it; then what the page carries out, and the reads the new state names. @param {any} c */
function act(c) {
  if (!c) return;
  if (c.cam) { camCommand(c.cam); return; }
  // The dock opens and closes as the shell's panel: the shell tells the page, and the state follows (followDock).
  if (c.repair?.open !== undefined && Object.keys(c.repair).length === 1) { const want = c.repair.open === 'toggle' ? !shell.docked() : !!c.repair.open; if (want !== shell.docked()) shell.command('agent'); return; }
  const was = S;
  S = step(S, c, D);
  for (const fx of S.fx) carry(fx);
  for (const s of S.send) void admit(s);
  if (c.detach) {
    const x = S.tabs.find((/** @type {any} */ y) => y.id === c.detach);
    if (x?.detached) { const q = addressOf(x); if (back) q.set('back', back); window.open(`${location.pathname}${q.size ? `?${q}` : ''}`, `ra-${x.id}`); }
  }
  draw();
  if (was.active !== S.active) root.querySelector('.main')?.scrollTo({ top: 0 });
  readAll();
}
/** What a step asks the page to carry out: a value copied whole, a file written. @param {any} fx */
function carry(fx) {
  if (fx.copy != null) void navigator.clipboard?.writeText(String(fx.copy)).catch(() => {});
  if (fx.download) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([fx.download.text], { type: fx.download.type })), download: fx.download.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}

// ------------------------------------------------------------------ the splitters

let split = /** @type {{ side: string, x: number, y: number, at: number, el: HTMLElement } | null} */ (null);
root.addEventListener('pointerdown', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-split]'));
  if (!el) return;
  ev.preventDefault();
  const side = /** @type {string} */ (el.dataset.split);
  split = { side, x: ev.clientX, y: ev.clientY, at: side === 'left' ? S.layout.left : side === 'right' ? S.layout.right : S.layout.results, el };
  document.body.classList.add('is-splitting');
});
addEventListener('pointermove', (ev) => {
  if (!split) return;
  if (split.side === 'results') {
    const host = split.el.parentElement;
    if (!host) return;
    const r = host.getBoundingClientRect();
    host.style.setProperty('--res', String(Math.max(0.15, Math.min(0.85, 1 - (ev.clientY - r.top) / r.height))));
    return;
  }
  const body = /** @type {HTMLElement | null} */ (root.querySelector('.ra-body'));
  const w = split.side === 'left' ? split.at + (ev.clientX - split.x) : split.at - (ev.clientX - split.x);
  const min = split.side === 'left' ? D.look.layout.min.left : D.look.layout.min.right;
  body?.style.setProperty(`--${split.side}`, `${Math.max(min, w)}px`);
});
addEventListener('pointerup', (ev) => {
  if (!split) return;
  const s = split;
  split = null;
  document.body.classList.remove('is-splitting');
  if (s.side === 'results') { const r = s.el.parentElement?.getBoundingClientRect(); if (r) act({ layout: { results: 1 - (ev.clientY - r.top) / r.height } }); return; }
  act({ layout: { [s.side]: Math.round(s.side === 'left' ? s.at + (ev.clientX - s.x) : s.at - (ev.clientX - s.x)) } });
});

// ------------------------------------------------------------------ the person's hands

document.addEventListener('click', (ev) => {
  const at = /** @type {HTMLElement} */ (ev.target);
  const el = /** @type {HTMLElement | null} */ (at.closest?.('[data-cmd]') ?? null);
  if (activeOf(S)?.kind === 'explorer') {
    // The suggestions and the date picker close when the person clicks outside them; a click in a From or To field opens the picker there.
    if (root.querySelector('.sug') && !at.closest?.('.sug-host')) act({ sugOff: true });
    const side = root.contains(at) ? at.dataset?.form?.match(/^(from|to):/)?.[1] : null;
    if (side && activeOf(S)?.pick?.side !== side) { act({ pick: { side } }); return; }
    if (!el && activeOf(S)?.pick && !at.closest?.('.dtp, .when')) { act({ pick: null }); return; }
  }
  if (!el || /** @type {any} */ (el).disabled || !(root.contains(el) || dockBody?.contains(el))) return;
  if (el.tagName === 'SUMMARY') ev.preventDefault();
  act(JSON.parse(el.dataset.cmd ?? '{}'));
});
document.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el.dataset.form && (root.contains(el) || dockBody?.contains(el))) act({ form: { [el.dataset.form]: el.value } });
});
root.addEventListener('change', (ev) => {
  const el = /** @type {HTMLSelectElement} */ (ev.target);
  if (el.dataset.cmdSelect) act(selectCmd(el.dataset.cmdSelect, el.value));
});
root.addEventListener('submit', (ev) => {
  const f = /** @type {HTMLFormElement} */ (ev.target);
  ev.preventDefault();
  if (f.dataset.submit) act(JSON.parse(f.dataset.submit));
});

/** The shell's sheet, palette or a dialog over the page: its keys are its own. */
const overlaid = () => !!document.querySelector('[data-pp-overlay]:not([hidden]), dialog[open]');
/** A key as the commands name it: Ctrl+Shift+E, F5, Alt+Break. @param {KeyboardEvent} ev */
const keyName = (ev) => [ev.ctrlKey || ev.metaKey ? 'Ctrl' : '', ev.altKey ? 'Alt' : '', ev.shiftKey ? 'Shift' : '', ev.key === ' ' ? 'Space' : ev.key === 'Pause' || ev.key === 'Cancel' ? 'Break' : ev.key.length === 1 ? ev.key.toUpperCase() : ev.key].filter(Boolean).join('+');
/** The calendar's keys: a day, a week, a month. */
const DAY_KEYS = /** @type {Record<string, any>} */ ({ ArrowLeft: { pickFocus: -1 }, ArrowRight: { pickFocus: 1 }, ArrowUp: { pickFocus: -7 }, ArrowDown: { pickFocus: 7 }, PageUp: { pickShift: -1 }, PageDown: { pickShift: 1 } });
/** The keys of the explorer's own controls: the suggestions, the From and To fields, the time's parts and the calendar. @param {KeyboardEvent} ev @param {string} k */
function controlKey(ev, k) {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  const form = el.dataset?.form ?? '';
  const pick = activeOf(S)?.pick;
  if (k === 'Escape' && pick) { act({ pick: null }); return true; }
  if (k === 'Escape' && form.startsWith('search:') && root.querySelector('.sug')) { act({ sugOff: true }); return true; }
  if (form.startsWith('search:') && (k === 'ArrowDown' || k === 'ArrowUp')) { act({ sugMove: k === 'ArrowDown' ? 1 : -1 }); return true; }
  if (form.startsWith('search:') && k === 'Enter') { act({ searchEnter: true }); return true; }
  const side = form.match(/^(from|to)(?:-([hmsf]))?:/);
  if (side && k === 'Enter') { act({ time: { typed: true } }); return true; }
  if (side && !side[2] && (k === 'ArrowDown' || k === 'Alt+ArrowDown') && !pick) { act({ pick: { side: side[1] } }); return true; }
  if (side && side[2] && side[2] !== 'f' && (k === 'ArrowDown' || k === 'ArrowUp')) { act({ pickTime: { side: side[1], part: side[2], by: k === 'ArrowUp' ? 1 : -1 } }); return true; }
  if (pick && el.closest?.('.dtp-days') && k === 'Enter') { dayKeys = true; act({ pickDay: pick.focus }); return true; }
  if (pick && el.closest?.('.dtp-days')) {
    const dow = (new Date(`${pick.focus}T00:00:00Z`).getUTCDay() - D.look.explorer.pick.weekStart + 7) % 7;
    const d = DAY_KEYS[k] ?? (k === 'Home' ? { pickFocus: -dow } : k === 'End' ? { pickFocus: 6 - dow } : null);
    if (d) { dayKeys = true; if (d.pickFocus === 0) draw(); else act(d); return true; }
  }
  return false;
}
// The page's keys first, before the shell's (a capture on the window): only for a key pressed in the page, or with nothing focused.
addEventListener('keydown', (ev) => {
  if (overlaid() || ['Control', 'Shift', 'Alt', 'Meta'].includes(ev.key)) return;
  const el = /** @type {HTMLElement} */ (ev.target);
  if (el !== document.body && !root.contains(el)) return;
  if (activeOf(S)?.kind === 'explorer' && !ev.ctrlKey && !ev.metaKey && controlKey(ev, ev.altKey && ev.key === 'ArrowDown' ? 'Alt+ArrowDown' : ev.key)) { ev.preventDefault(); ev.stopPropagation(); return; }
  const k = keyName(ev);
  if (k === 'Escape' && S.menu) { act({ menu: null }); return; }
  const kind = activeOf(S)?.kind ?? '';
  const c = C.commands.find((/** @type {any} */ x) => [...(x.keys ?? []), ...(x.key ? [x.key] : [])].includes(k) && (x.in.includes('*') || x.in.includes(kind)));
  if (c) { ev.preventDefault(); ev.stopPropagation(); act(c.cmd); return; }
  if (el.dataset?.split && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
    ev.preventDefault();
    const side = el.dataset.split, d = (ev.key === 'ArrowRight' ? 1 : -1) * (side === 'left' ? 16 : -16);
    act({ layout: { [side]: (side === 'left' ? S.layout.left : S.layout.right) + d } });
  }
}, true);

// Narrow, one pane at a time: by the width the shell gives the page, not the window's.
new ResizeObserver(() => { const narrow = surface.clientWidth > 0 && surface.clientWidth < D.look.layout.narrowBelow; if (narrow !== S.layout.narrow) act({ narrow }); }).observe(surface);
// A sign-in reads again what was refused while signed out.
document.addEventListener('pp-signed-in', () => { S = { ...S, answers: Object.fromEntries(Object.entries(S.answers).filter(([, a]) => /** @type {any} */ (a).state === 'ok')) }; draw(); readAll(); });
// The clock: the instant the workspace shows, every second.
setInterval(() => { S = step(S, { now: nowTicks() }, D); draw(); }, 1000);
// Play recording: the evidence cursor moves on by one, at the player's pace, until the last event; it admits nothing.
setInterval(() => { const t = activeOf(S); if (t?.kind === 'run' && t.playing) act({ cursor: 'next', keepPlaying: true }); }, D.look.player.least);

// ------------------------------------------------------------------ mount, then read

draw();
readAll();
