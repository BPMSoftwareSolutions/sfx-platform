// @ts-check
/**
 * Drawing a state in place: the page's elements are kept where the new drawing has them, and only what differs is changed (an attribute, a
 * text, a value), so nothing that stays is drawn again. A keystroke changes the field and what reads it, never the whole workbench: the
 * badges keep their beat, a busy step its pulse, an emblem its picture, the field its caret. Elements are matched by their part (data-t) where
 * it names one element among its siblings, otherwise by place and kind.
 */

/** @param {Node} n */
const keyOf = (n) => (n.nodeType === 1 ? /** @type {Element} */ (n).getAttribute('data-t') ?? '' : '');

/** The keys that name exactly one element among these siblings. @param {Node} parent */
function uniqueKeys(parent) {
  /** @type {Map<string, number>} */
  const count = new Map();
  for (const c of parent.childNodes) { const k = keyOf(c); if (k) count.set(k, (count.get(k) ?? 0) + 1); }
  return new Set([...count].filter(([, n]) => n === 1).map(([k]) => k));
}

/** Make an element's attributes and value those of another. @param {Element} a @param {Element} b */
function patchAttrs(a, b) {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
}

/** Make one node the other, keeping it. @param {Node} a @param {Node} b */
function patch(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  const ea = /** @type {HTMLElement} */ (a), eb = /** @type {HTMLElement} */ (b);
  // The value the new drawing gives a field, read before its children move: a text or an option the old field lacks is moved out of the
  // new one, which then holds nothing, and its value with it.
  const field = (ea instanceof HTMLInputElement || ea instanceof HTMLTextAreaElement || ea instanceof HTMLSelectElement) && eb.constructor === ea.constructor;
  const value = field ? /** @type {HTMLInputElement} */ (eb).value : null;
  patchAttrs(ea, eb);
  if (!eb.hasAttribute('data-preserve-children')) patchChildren(ea, eb);
  // A field only the typing holds (data-typed-only, a secret's masked field) keeps what was typed: its drawing never carries it.
  if (!field || eb.hasAttribute('data-typed-only')) return;
  if (/** @type {HTMLInputElement} */ (ea).value !== value) /** @type {HTMLInputElement} */ (ea).value = /** @type {string} */ (value);
  if (ea instanceof HTMLInputElement && ea.checked !== /** @type {HTMLInputElement} */ (eb).checked) ea.checked = /** @type {HTMLInputElement} */ (eb).checked;
}

/** A splitter's handle (sej/js/splitter.js) is the page's, not the drawing's: a redraw never removes, reuses or moves it. @param {Node | null} c */
const isHandle = (c) => c?.nodeType === 1 && /** @type {Element} */ (c).classList.contains('split-handle');

/** Make a node's children another's, keeping every child that stays. @param {Node} from @param {Node} to */
function patchChildren(from, to) {
  const oldKeys = uniqueKeys(from), newKeys = uniqueKeys(to);
  /** @type {Map<string, Node>} */
  const keyed = new Map();
  for (const c of from.childNodes) { const k = keyOf(c); if (k && oldKeys.has(k) && newKeys.has(k)) keyed.set(k, c); }
  let cur = from.firstChild;
  const past = () => { while (isHandle(cur)) cur = /** @type {Node} */ (cur).nextSibling; };
  for (const n of [...to.childNodes]) {
    past();
    // An old child the new drawing names nowhere goes at once, so the next can be matched in its place.
    while (cur && keyOf(cur) && oldKeys.has(keyOf(cur)) && !newKeys.has(keyOf(cur))) { const gone = cur; cur = cur.nextSibling; from.removeChild(gone); past(); }
    const k = keyOf(n);
    let match = /** @type {Node | null} */ (null);
    if (k && keyed.has(k)) { const m = /** @type {Node} */ (keyed.get(k)); if (m.nodeName === n.nodeName) match = m; keyed.delete(k); }
    else if (cur && !keyed.has(keyOf(cur)) && cur.nodeType === n.nodeType && cur.nodeName === n.nodeName && !(k && newKeys.has(k)) && !(keyOf(cur) && newKeys.has(keyOf(cur)))) match = cur;
    if (match) {
      if (match === cur) cur = cur.nextSibling; else from.insertBefore(match, cur);
      patch(match, n);
    } else {
      from.insertBefore(n, cur);
    }
  }
  while (cur) { const gone = cur; cur = cur.nextSibling; if (!isHandle(gone)) from.removeChild(gone); }
}

/** Draw markup into an element in place. @param {HTMLElement} target @param {string} html */
export function morph(target, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  patchChildren(target, t.content);
}

// A preserved subtree is owned by its caller. Remember the source on the actual element so
// replacing a parent or reopening a closed drawing always paints the new element.
const painted = new WeakMap();
/** @param {Element} box @param {string} source @param {(s:string)=>string} format */
export function paintOnce(box, source, format) {
  if (painted.get(box) === source) return;
  box.innerHTML = format(source);
  painted.set(box, source);
}
