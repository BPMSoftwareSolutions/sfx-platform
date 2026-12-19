// @ts-check
// Drawings are strings. Bind their controls to the actual mounted nodes, never to a
// global "current" scenario. Multiple revisions can be visible at the same time.
import { esc } from './draw.js';
import words from '../data/inspect.json' with { type: 'json' };
import verify from '../data/verify.json' with { type: 'json' };

/** @typedef {{ id:string, name?:string, resolve:()=>any, board?: (control:Element)=>Element|null }} Target */
// A declaration can be drawn by several pages. Only a published, owned
// scenario pins its fixture reads. Never key a revision by its display name.
/** @type {WeakMap<object, any>} */
export const scenarioReads = new WeakMap();
/** @type {Map<string, Target>} */
const pending = new Map();
/** @type {WeakMap<Element, Target>} */
const mounted = new WeakMap();
let serial = 0;
const selector = '[data-sej-fixtures]';
function bind() {
  for (const el of document.querySelectorAll(selector)) {
    const target = pending.get(el.getAttribute('data-sej-fixtures') ?? '');
    if (target) mounted.set(el, target);
  }
  pending.clear();
}
/** @param {Target} target @param {'verify'} [mode] Verify, beside the circuit's Fixtures */
function attrs(target, mode) {
  let key = '';
  if (typeof document !== 'undefined') {
    if (!pending.size) requestAnimationFrame(bind);
    key = String(++serial);
    pending.set(key, target);
  }
  const word = mode ? verify.words.control : words.picker;
  return `data-sej-fixtures="${key}" data-sej-target="${esc(target.id)}"${mode ? ` data-sej-mode="${mode}"` : ''} aria-label="${esc(word + ' ' + (target.name ?? target.id))}"`;
}
// Every circuit a person can inspect carries Verify beside its Fixtures, opened in the same place (verify-circuit.js).
/** @param {Target} target */
export const fixtureButton = target => `<button type="button" class="sej-fixtures" ${attrs(target)}>${esc(words.picker)}</button>` + verifyButton(target);
/** @param {Target} target */
export const verifyButton = target => `<button type="button" class="sej-verify" ${attrs(target, 'verify')}>${esc(verify.words.control)}</button>`;
/** The width Fixtures and Verify take on a drawing, side by side. */
export const controlsWidth = 214;
/** @param {Target} target @param {number} x @param {number} y */
export function fixtureSvg(target, x, y) {
  return `<g class="sej-fixtures" ${attrs(target)} tabindex="0" role="button" transform="translate(${x} ${y})"><rect width="106" height="34" rx="8"/><path d="M13 10L24 17L13 24Z"/><text x="34" y="22">${esc(words.picker)}</text></g>`
    + `<g class="sej-verify" ${attrs(target, 'verify')} tabindex="0" role="button" transform="translate(${x + 114} ${y})"><rect width="100" height="34" rx="8"/><path d="M12 17.5L17 22.5L26 11.5"/><text x="34" y="22">${esc(verify.words.control)}</text></g>`;
}

/** The one control of its kind now drawn for a circuit whose page drew its board again. @param {string} id @param {Element} was */
function redrawn(id, was) {
  const mode = was.getAttribute('data-sej-mode');
  const now = [...document.querySelectorAll(selector)].filter(x => x !== was && x.getAttribute('data-sej-target') === id && x.getAttribute('data-sej-mode') === mode);
  return now.length === 1 ? now[0] : null;
}

/** @param {Event} event */
function activate(event) {
  const el = event.target instanceof Element && event.target.closest(selector);
  if (!el) return;
  if (event instanceof KeyboardEvent && !['Enter', ' '].includes(event.key)) return;
  event.stopPropagation();
  if (event.type === 'pointerdown' || event.type === 'mousedown') return;
  event.preventDefault();
  if (event instanceof KeyboardEvent && event.repeat) return;
  show(el);
}

/** The toolbar of one circuit, on the pane it is drawn in. @param {Element} el its control */
function show(el) {
  const target = pending.get(el.getAttribute('data-sej-fixtures') ?? '') ?? mounted.get(el);
  const board = target?.board?.(el) ?? el.closest('svg');
  if (!target || !board) return;
  const previous = selected;
  previous?.close();
  if (previous?.control === el) return;
  // A miniature shares the board's fixture toolbar. Keep it inside the
  // drawing's own pane, clear of the page's links and keyboard shortcuts.
  const pane = board.closest('.fk-cpane,.fk-circuitrow,.canvas,.lc-drawing,.sg-chip') ?? board.parentElement;
  const host = pane?.closest('button')?.parentElement ?? pane;
  if (!(host instanceof HTMLElement)) return;
  const strip = document.createElement('div');
  const verifying = el.getAttribute('data-sej-mode') === 'verify';
  strip.className = verifying ? 'si-compact sv-compact' : 'si-compact';
  const controls = document.createElement('div');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = verifying ? verify.words.close : words.close;
  const dismiss = () => {
    if (selected?.control !== el) return;
    selected = null;
    controller.abort();
    observer.disconnect();
    strip.remove();
    el.removeAttribute('aria-expanded');
    if (el instanceof HTMLElement || el instanceof SVGElement) el.focus({ preventScroll: true });
  };
  const observer = new MutationObserver(() => {
    const stands = board.isConnected && el.isConnected && host.isConnected && el.getAttribute('data-sej-target') === target.id;
    if (stands && strip.isConnected) return;
    // Drawing the page again takes out what the drawing didn't put there. The person closed nothing.
    if (stands) { host.prepend(strip); return; }
    const again = redrawn(target.id, el);
    dismiss();
    if (again) requestAnimationFrame(() => { if (again.isConnected && !selected) show(again); });
  });
  const controller = new AbortController();
  selected = { control: el, close: dismiss };
  close.onclick = dismiss;
  strip.onkeydown = e => { if (e.key === 'Escape') dismiss(); };
  for (const type of ['click', 'keydown', 'pointerdown', 'mousedown']) strip.addEventListener(type, e => e.stopPropagation());
  el.setAttribute('aria-expanded', 'true');
  strip.append(controls, close);
  host.prepend(strip);
  observer.observe(el, { attributeFilter: ['data-sej-target'] });
  observer.observe(document.body, { childList: true, subtree: true });
  close.focus({ preventScroll: true });
  if (verifying) void import('./verify-circuit.js').then(({ mountVerify }) => mountVerify(controls, target, board, controller.signal));
  else void mountFixtures(controls, target, board, controller.signal, dismiss);
}

/**
 * Verify in a Fixtures strip a page keeps mounted (the console's, a deck's): the strip's last action, kept there as the strip draws its
 * actions again, so it takes no row of its own. A toggle: it opens the circuit's verification under the strip's row, and closes it.
 * @param {HTMLElement} strip @param {Target} target @param {Element} board @param {AbortSignal} signal the strip's own
 */
function keepVerify(strip, target, board, signal) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sej-verify';
  button.textContent = verify.words.control;
  button.setAttribute('aria-expanded', 'false');
  const panel = document.createElement('div');
  panel.className = 'sv-panel';
  /** @type {AbortController | null} */ let open = null;
  const shut = () => { open?.abort(); open = null; panel.remove(); button.setAttribute('aria-expanded', 'false'); };
  button.onclick = () => {
    if (open) return shut();
    open = new AbortController();
    button.setAttribute('aria-expanded', 'true');
    (strip.parentElement ?? strip).after(panel);
    void import('./verify-circuit.js').then(({ mountVerify }) => open && mountVerify(panel, target, board, /** @type {AbortController} */ (open).signal));
  };
  const place = () => {
    const actions = strip.querySelector(':scope > .si-actions') ?? strip;
    if (button.parentElement !== actions) actions.append(button);
  };
  const redrawn = new MutationObserver(place);
  redrawn.observe(strip, { childList: true });
  place();
  signal.addEventListener('abort', () => { redrawn.disconnect(); shut(); button.remove(); });
}

/** @type {{control: Element, close:()=>void} | null} */
let selected = null;

/**
 * A circuit's context as Fixtures and Verify read it: the page's, its scenario's reads made where they are pinned, or, for a published
 * estate circuit without them, its declaration's lookup attached, made only when it is needed. Stops where current() no longer holds.
 * @param {Target} target @param {AbortSignal} signal @param {() => boolean} [current]
 */
export async function contextFor(target, signal, current = () => !signal.aborted) {
  const { readExamples } = await import('./inspection.js');
  if (!current()) return null;
  let context = await target.resolve();
  if (!current()) return context;
  const pin = scenarioReads.get(context.doc?.source);
  const { prepareDrawing } = await import('./fixture-controls.js');
  if (pin && context.pin) await prepareDrawing(context);
  if (!current()) return context;
  if (pin && !context.source && !context.examples && !context.cases && !context.doc?.fixtures?.examples?.length)
    context = await readExamples(context, pin, signal);
  // A published estate circuit without its scenario's reads: its declaration is looked up when a fixture is asked for.
  const doc = context.doc;
  if (!pin && !context.source && !context.declare && !context.wire && doc?.id && String(doc.source?.file ?? '').startsWith('GET /sfx/v1/circuits/') && doc._state !== 'added') {
    const { declarationOf } = await import('./declared.js');
    const at = { capabilityId: doc.id, namespaceId: doc.namespace ?? null };
    context = { ...context, declare: (/** @type {any} */ read, /** @type {AbortSignal} */ s, /** @type {any} */ note) => declarationOf(read, s, doc, at, note) };
  }
  return context;
}

/** One set of actions for an open circuit or a selected miniature. The
 * declaration and its board stay paired across asynchronous reads.
 * @param {HTMLElement} host @param {Target} target @param {Element} board
 * @param {AbortSignal} signal @param {()=>void} [dismiss] */
export async function mountFixtures(host, target, board, signal, dismiss) {
  host.className = 'si-toolbar';
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', words.picker + ' · ' + (target.name ?? target.id));
  host.textContent = words.reading;
  // A strip the page keeps carries Verify among its actions; one opened from a drawing's Fixtures has Verify beside it already.
  if (!dismiss) keepVerify(host, target, board, signal);
  const current = () => !signal.aborted && host.isConnected && board.isConnected;
  try {
    const { showFixtures } = await import('./inspection.js');
    const context = await contextFor(target, signal, current);
    const { restoreFixtures } = await import('./fixture-controls.js');
    if (!current()) return;
    if (current()) await restoreFixtures(context, signal);
    if (current()) showFixtures(host, context, board, signal, dismiss);
  } catch {
    if (current()) host.textContent = words.unavailable;
  }
}

if (typeof window !== 'undefined') {
  for (const type of ['click', 'keydown', 'pointerdown', 'mousedown']) window.addEventListener(type, activate, true);
}
