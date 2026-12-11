// @ts-check
/**
 * The pieces every view draws with: escaping, a glyph from the app's sprite, a button that carries its command (data-t names it for a scene,
 * data-cmd says what a click does, the same for a person's click and a scene's), fields a scene can type into, an instant shown in the zone
 * chosen with UTC beside it on demand, an id shown short and copyable whole, and a word read from the page's words (data/surface.json).
 */
import { iso7, span, wall } from './time.js';
import { editOf, paintOf, valuesOf } from '../../agent/js/syntax.js';

/** @param {any} s */
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} v */
export const cmd = (v) => esc(JSON.stringify(v));
/** A glyph. @param {string} name @param {string} [cls] */
export const icon = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
/**
 * A button. @param {string} t its name for scenes @param {any} c its command @param {string} inner @param {string} [cls]
 * @param {{ off?: boolean, title?: string, key?: string, pressed?: boolean, role?: string }} [o]
 */
export const btn = (t, c, inner, cls = '', o = {}) => `<button type="button" class="${cls}" data-t="${esc(t)}" data-cmd="${cmd(c)}"${o.off ? ' disabled aria-disabled="true"' : ''}${o.title ? ` title="${esc(o.title)}${o.key ? ` (${esc(o.key)})` : ''}"` : ''}${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ''}${o.role ? ` role="${o.role}"` : ''}>${inner}${o.key ? `<kbd>${esc(o.key)}</kbd>` : ''}</button>`;
/**
 * A text field a scene can type into. A field whose value is drawn from another (a part of the date picker's time) gives it as value; attrs
 * are attributes already escaped (its role, its popup, its label). A field that takes code (o.lang: JSON, as a rule, drawn in the profiles
 * o.L, look.json languages) shows it in colour as it's typed, as the coding agent's one editor renderer draws it (agent/js/syntax.js
 * editOf), o.area lines (1 when not an area).
 * @param {any} S @param {string} name @param {{ hint?: string, mono?: boolean, area?: number, label?: string, cls?: string, id?: string, attrs?: string, value?: string, lang?: string, L?: any }} [o]
 */
export const field = (S, name, o = {}) => {
  const v = esc(o.value ?? S.form[name] ?? '');
  const more = `${o.id ? ` id="${esc(o.id)}"` : ''}${o.attrs ? ` ${o.attrs}` : ''}`;
  const el = o.lang ? editOf(o.L, o.lang, o.value ?? S.form[name] ?? '', `data-t="input:${esc(name)}" data-form="${esc(name)}" rows="${o.area ?? 1}" placeholder="${esc(o.hint ?? '')}"${more}`) : o.area ? `<textarea data-t="input:${esc(name)}" data-form="${esc(name)}" rows="${o.area}" class="${o.mono ? 'mono' : ''} ${o.cls ?? ''}" placeholder="${esc(o.hint ?? '')}" spellcheck="false"${more}>${v}</textarea>` : `<input data-t="input:${esc(name)}" data-form="${esc(name)}" value="${v}" class="${o.mono ? 'mono' : ''} ${o.cls ?? ''}" placeholder="${esc(o.hint ?? '')}" autocomplete="off" spellcheck="false"${more}>`;
  return o.label ? `<label class="fld"><span>${esc(o.label)}</span>${el}</label>` : el;
};
/** A word from the design's words, filled. @param {any} D @param {string} path @param {Record<string, any>} [v] */
export function word(D, path, v = {}) {
  const s = path.split('.').reduce((/** @type {any} */ a, k) => (a == null ? a : a[k]), D.surface);
  if (typeof s !== 'string') return `‹${path}›`;
  return s.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_, k) => String(v[k] ?? ''));
}
/** An instant as the zone chosen shows it, to the tick, with its offset; UTC beside it when asked. @param {any} D @param {any} S @param {number | null} t @param {{ utc?: boolean, short?: boolean }} [o] */
export function when(D, S, t, o = {}) {
  if (t == null) return `<span class="muted">${esc(word(D, 'common.none'))}</span>`;
  const z = D.look.zones[S.zone];
  const w = wall(t, z);
  const local = `<time datetime="${iso7(t)}" class="ts" title="${esc(iso7(t))}"><span class="d">${w.date}</span> <span class="t">${o.short ? w.time.slice(0, 12) : w.time}</span> <span class="o">${S.zone === 'utc' ? 'Z' : w.text}</span></time>`;
  return S.utc && S.zone !== 'utc' && !o.short ? `${local}<span class="ts-utc">${iso7(t).replace('T', ' ')}</span>` : local;
}
/** A span of ticks in words. @param {number | null} t */
export const dur = (t) => (t == null ? '' : span(t));
/** An id shown short, whole in its title, copyable. @param {any} D @param {string | null} id @param {{ n?: number, open?: any, t?: string }} [o] */
export function idOf(D, id, o = {}) {
  if (!id) return `<span class="muted">${esc(word(D, 'common.none'))}</span>`;
  const short = id.length > (o.n ?? 8) ? id.slice(0, o.n ?? 8) : id;
  const inner = `<code class="id" title="${esc(id)}">${esc(short)}</code>`;
  return o.open ? btn(o.t ?? `open:${id}`, o.open, inner, 'link') : inner;
}
/** A tone class for a state, outcome or finding word. @param {string | null} v */
export function toneOf(v) {
  if (v == null) return 'plain';
  if (/^(completed|ok|whole|verified|supported|ADMITTED|success|RETURNED|READ|ANSWERED|EXCHANGED|VALIDATED|FETCHED|SCORED|CONTINUE|STOP|GENERATED)$/.test(v)) return 'green';
  if (/^(failed|refused|REFUSED|mismatch|undecodable|contradicted|missing|fail|failure|LEASE_HELD)$/.test(v)) return 'red';
  if (/^(active|running|arriving|current)$/.test(v)) return 'blue';
  if (/^(incomplete|never|gaps|unknown|unresolved|unmatched|partial|PARTIAL|conflicting|unreviewed)$/.test(v)) return 'amber';
  if (/^(archived|skipped|pending)$/.test(v)) return 'plain';
  return 'plain';
}
/** A small labelled tone pill. @param {string} text @param {string} [tone] @param {string} [title] */
export const pill = (text, tone = 'plain', title = '') => `<span class="pill tone-${tone}"${title ? ` title="${esc(title)}"` : ''}><i></i>${esc(text)}</span>`;
/** A removable filter chip. @param {string} t @param {string} text @param {any} remove the command that removes it @param {string} [glyph] */
export const chip = (t, text, remove, glyph = 'funnel') => `<span class="fchip">${icon(glyph)}<span>${esc(text)}</span>${btn(t, remove, icon('x'), 'fchip-x', { title: 'Remove' })}</span>`;
/**
 * JSON in a frame the document draws (its <pre>), in colour, as the coding agent's module draws it (agent/js/syntax.js paintOf) in the JSON
 * profile of L (look.json languages): a value laid out two spaces deep, a text as it was written. @param {any} L @param {any} v
 */
export const jsonHtml = (L, v) => paintOf(L, valuesOf(L), typeof v === 'string' ? v : JSON.stringify(v, null, 2));
