// @ts-check
// Drawings are strings. Bind their controls to the actual mounted nodes, never to a
// global "current" scenario. Multiple revisions can be visible at the same time.
import { esc } from './draw.js';
import words from '../data/inspect.json' with { type: 'json' };

/** @typedef {{ id:string, name?:string, resolve:()=>any, board?: (control:Element)=>Element|null }} Target */
/** @type {WeakMap<Element, Element>} */
const origins = new WeakMap();
/** @type {Map<string, Target>} */
const pending = new Map();
/** @type {WeakMap<Element, Target>} */
const mounted = new WeakMap();
let serial = 0;
const selector = '[data-sej-inspect]';
function bind() {
  for (const el of document.querySelectorAll(selector)) {
    const target = pending.get(el.getAttribute('data-sej-inspect') ?? '');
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
  return `data-sej-inspect="${key}" data-sej-target="${esc(target.id)}" aria-label="${esc(words.inspect + ' ' + (target.name ?? target.id))}"`;
}
/** @param {Target} target */
export const inspectButton = target => `<button type="button" class="sej-inspect" ${attrs(target)}>${esc(words.inspect)}</button>`;
/** @param {Target} target @param {number} x @param {number} y */
export function inspectSvg(target, x, y) {
  return `<g class="sej-inspect" ${attrs(target)} tabindex="0" role="button" transform="translate(${x} ${y})"><rect width="106" height="34" rx="8"/><circle cx="18" cy="15" r="6"/><path d="M22 20l5 5"/><text x="34" y="22">${esc(words.inspect)}</text></g>`;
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
  const target = pending.get(el.getAttribute('data-sej-inspect') ?? '') ?? mounted.get(el);
  const dialog = document.createElement('dialog');
  const parent = el.closest('dialog.sej-inspector');
  const board = parent ? origins.get(parent) : target?.board?.(el) ?? el.closest('svg');
  if (board) origins.set(dialog, board);
  dialog.className = 'sej-inspector';
  dialog.dataset.theme = el.closest('[data-theme]')?.getAttribute('data-theme') ?? document.documentElement.dataset.theme ?? 'dark';
  dialog.setAttribute('aria-label', words.title);
  dialog.innerHTML = `<header><div><small>${esc(words.title)}</small><strong>${esc(target?.name ?? target?.id)}</strong></div><button type="button" autofocus>${esc(words.close)}</button></header><div class="si-body" aria-live="polite"></div>`;
  const body = /** @type {HTMLElement} */ (dialog.querySelector('.si-body'));
  dialog.querySelector('button')?.addEventListener('click', () => dialog.close());
  for (const type of ['click', 'keydown', 'pointerdown']) dialog.addEventListener(type, e => e.stopPropagation());
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (el instanceof HTMLElement || el instanceof SVGElement) el.focus({ preventScroll: true });
  });
  document.body.append(dialog);
  dialog.showModal();
  import('./inspection.js').then(async ({ showInspection }) => {
    if (!target) throw new Error(words.unavailable);
    const context = await target.resolve();
    if (dialog.open) showInspection(body, context, board, () => {
      dialog.close();
      if (parent instanceof HTMLDialogElement) parent.close();
    });
  }).catch(() => { body.textContent = words.unavailable; });
}

if (typeof window !== 'undefined') {
  for (const type of ['click', 'keydown', 'pointerdown', 'mousedown']) window.addEventListener(type, activate, true);
}
