// @ts-check
// Drawings are strings. Bind their controls to the actual mounted nodes, never to a
// global "current" scenario. Multiple revisions can be visible at the same time.
import { esc } from './draw.js';
import words from '../data/inspect.json' with { type: 'json' };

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
/** @param {Target} target */
function attrs(target) {
  let key = '';
  if (typeof document !== 'undefined') {
    if (!pending.size) requestAnimationFrame(bind);
    key = String(++serial);
    pending.set(key, target);
  }
  return `data-sej-fixtures="${key}" data-sej-target="${esc(target.id)}" aria-label="${esc(words.picker + ' ' + (target.name ?? target.id))}"`;
}
/** @param {Target} target */
export const fixtureButton = target => `<button type="button" class="sej-fixtures" ${attrs(target)}>${esc(words.picker)}</button>`;
/** @param {Target} target @param {number} x @param {number} y */
export function fixtureSvg(target, x, y) {
  return `<g class="sej-fixtures" ${attrs(target)} tabindex="0" role="button" transform="translate(${x} ${y})"><rect width="106" height="34" rx="8"/><path d="M13 10L24 17L13 24Z"/><text x="34" y="22">${esc(words.picker)}</text></g>`;
}

/** The one control now drawn for a circuit whose page drew its board again. @param {string} id @param {Element} was */
function redrawn(id, was) {
  const now = [...document.querySelectorAll(selector)].filter(x => x !== was && x.getAttribute('data-sej-target') === id);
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
  strip.className = 'si-compact';
  const controls = document.createElement('div');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = words.close;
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
  void mountFixtures(controls, target, board, controller.signal, dismiss);
}

/** @type {{control: Element, close:()=>void} | null} */
let selected = null;

/** One set of actions for an open circuit or a selected miniature. The
 * declaration and its board stay paired across asynchronous reads.
 * @param {HTMLElement} host @param {Target} target @param {Element} board
 * @param {AbortSignal} signal @param {()=>void} [dismiss] */
export async function mountFixtures(host, target, board, signal, dismiss) {
  host.className = 'si-toolbar';
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', words.picker + ' · ' + (target.name ?? target.id));
  host.textContent = words.reading;
  const current = () => !signal.aborted && host.isConnected && board.isConnected;
  try {
    const { readExamples, showFixtures } = await import('./inspection.js');
    if (!current()) return;
    let context = await target.resolve();
    if (!current()) return;
    const pin = scenarioReads.get(context.doc?.source);
    const { prepareDrawing, restoreFixtures } = await import('./fixture-controls.js');
    if (pin && context.pin) await prepareDrawing(context);
    if (!current()) return;
    if (pin && !context.source && !context.examples && !context.cases && !context.doc?.fixtures?.examples?.length)
      context = await readExamples(context, pin, signal);
    // A published estate circuit without its scenario's reads: its declaration is looked up when a fixture is asked for.
    const doc = context.doc;
    if (!pin && !context.source && !context.declare && !context.wire && doc?.id && String(doc.source?.file ?? '').startsWith('GET /sfx/v1/circuits/') && doc._state !== 'added') {
      const { declarationOf } = await import('./declared.js');
      const at = { capabilityId: doc.id, namespaceId: doc.namespace ?? null };
      context = { ...context, declare: (/** @type {any} */ read, /** @type {AbortSignal} */ s, /** @type {any} */ note) => declarationOf(read, s, doc, at, note) };
    }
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
