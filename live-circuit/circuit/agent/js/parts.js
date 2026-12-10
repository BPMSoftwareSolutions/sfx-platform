// @ts-check
/**
 * What the drawings of a line's object share, so js/repo.js, js/group.js and js/reuse.js draw a relation, a list, a table of words and a
 * guide the same way js/program.js does. Pure.
 *
 *   esc(s)                         text made safe for markup
 *   icon(glyph, cls)               a glyph of the app's sprite
 *   fill(s, values)                {name} filled from values (a dotted name reaches inside; a list is its items joined with commas)
 *   rel(id, word, node)            a relation: what opens one level more, under its words
 *   p(s, cls) / kv(rows) / ul(items, cls)   a paragraph, words beside their values, a list
 *   guide(glyph, title, says, inner, cls)   an icon that says what it stands for in a popup on hover and keyboard focus
 *   said(cls, s)                   what a part says while what it names is read, or why it could not be
 */

/** @param {any} s */
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A glyph of the app's sprite. @param {string} n @param {string} [cls] */
export const icon = (n, cls = 'wb-i-xs') => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${esc(n)}"/></svg>`;
/** A value at a dotted path. @param {any} v @param {string} k */
const get = (v, k) => k.split('.').reduce((/** @type {any} */ o, x) => o?.[x], v);
/** Fill {name} from values: a list is its items joined with commas, an object its JSON; a slot without a value stays. @param {string} s @param {any} v */
export const fill = (s, v) => String(s ?? '').replace(/\{([\w.]+)\}/g, (m, k) => { const x = get(v, k); return x == null ? m : Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : String(x); });
/** @param {string} id @param {string} word @param {() => any} node */
export const rel = (id, word, node) => ({ id, word, node });
export const p = (/** @type {string} */ s, cls = '') => `<p class="ca-p${cls ? ` ${cls}` : ''}">${esc(s)}</p>`;
/** Words as they are; a value drawn in colour comes as its markup ({ html }). @param {[string, string | { html: string }][]} rows */
export const kv = (rows) => `<dl class="ca-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${typeof v === 'string' ? esc(v) : v.html}</dd>`).join('')}</dl>`;
/** @param {string[]} items */
export const ul = (items, cls = '') => `<ul class="ca-ul${cls ? ` ${cls}` : ''}">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/**
 * A guide: an icon, and the popup that says what it stands for, on hover or keyboard focus.
 * @param {string} glyph @param {string} title @param {string} says @param {string} [inner] drawn beside the icon @param {string} [cls]
 */
export const guide = (glyph, title, says, inner = '', cls = '') => `<span class="ca-guide${inner ? ' ca-guide-wide' : ''}${cls ? ` ${cls}` : ''}" tabindex="0">${icon(glyph, 'wb-i-sm')}${inner}<span class="ca-guide-pop" role="tooltip"><b>${esc(title)}</b>${esc(says)}</span></span>`;
/** What a part says while what it names is read, or why it could not be: a status, never a failure drawn as a value. @param {string} s */
export const said = (s) => `<p class="ca-p ca-quiet" role="status">${esc(s)}</p>`;
/** A node that says only that what it names is being read, or could not be. @param {string} s */
export const waiting = (s) => ({ body: said(s), more: [] });
