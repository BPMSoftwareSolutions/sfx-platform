// @ts-check
/**
 * What a view tree is as a page a person presses, pure: the IDE's preview (agent/js/ide.js) and its frame (kernel/preview.html, js/preview.js)
 * draw it with this one module, so both draw the same elements, name the same presses and refuse the same things.
 *
 * A view tree is data a run drew (embody's request): nothing in it runs. It is drawn as elements and words only. No script, style, link,
 * iframe, object, embed, meta, base, form or template element is drawn, and no on…, style, id, src, srcdoc or action attribute; a link goes
 * nowhere. Every element that hears a press is named by its words, and a press is the event its element names, at the port it names, with the
 * data the view gave it and the properties it asks to read.
 *
 *   spokenOf(node) → words                       a node's words, its children's after its own
 *   uiOf(tree, open) → Map<name, press>          each element that hears a click, and each disclosure's summary (its toggle), by name
 *   isOpen(node, open) → boolean                 whether a disclosure is open: told by the toggles heard, since the browser keeps it
 *   drawnAnew(a, b) → { added, changed }         what one drawing has that the one before it didn't, by place
 *   uiHtml(nodes, names, open, fresh) → html     the tree as elements: each press named (data-t="ui:<name>"), what was drawn anew marked
 *   EXCLUDED · REFUSED                           the elements and the attributes never drawn
 */
import { canonical } from '../../sej/js/declaration.js';

/** The elements never drawn: each would load, run or send something of its own. */
export const EXCLUDED = /^(script|style|link|iframe|object|embed|meta|base|form|template)$/;
/** The attributes never drawn: each would run, style, name, load or send something of its own. */
export const REFUSED = /^(on|style$|data-t$|id$|src$|srcdoc$|action$)/;

/** @param {any} v */
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A node's words, its children's after its own. @param {any} n @returns {string} */
export const spokenOf = (n) => (typeof n === 'string' ? n : n.text != null ? String(n.text) : (n.children ?? []).map(spokenOf).join(' ')).trim();
/** @param {string} s */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 5).join('-') || 'part';
/** What names an instance's element across redraws: the port its listener raises and what it raises it with. @param {any} b */
const bound = (b) => canonical({ port: b.port, with: b.with ?? null });

/**
 * The parts of a drawn tree a person can press, by name: each element that hears a click, and each disclosure's summary, whose press is the
 * toggle its disclosure hears. A name is the part's own words. @param {any[]} tree @param {Set<string>} open the disclosures open now
 * @returns {Map<string, { node: any, word: string, event: string, port: string, data: any, key: string }>}
 */
export function uiOf(tree, open) {
  /** @type {Map<string, any>} */
  const out = new Map();
  const add = (/** @type {any} */ node, /** @type {string} */ event, /** @type {any} */ b, /** @type {Record<string, any>} */ props) => {
    const word = spokenOf(node) || node.attrs?.['aria-label'] || node.tag, base = slug(word);
    let name = base;
    for (let i = 2; out.has(name); i++) name = `${base}-${i}`;
    out.set(name, { node, word, event, port: b.port, data: { ...(b.with ?? {}), ...Object.fromEntries((b.read ?? []).map((/** @type {string} */ p) => [p, props[p] ?? null])) }, key: bound(b) });
  };
  const walk = (/** @type {any[]} */ nodes) => { for (const n of nodes) {
    if (typeof n === 'string') continue;
    if (n.on?.click) add(n, 'click', n.on.click, {});
    if (n.tag === 'details' && n.on?.toggle) { const s = (n.children ?? []).find((/** @type {any} */ c) => c.tag === 'summary'); if (s) add(s, 'toggle', n.on.toggle, { open: !open.has(bound(n.on.toggle)) }); }
    walk(n.children ?? []);
  } };
  walk(tree);
  return out;
}
/** Whether a disclosure is open: the browser keeps it, so it's told by the toggles heard. @param {any} n @param {Set<string>} open */
export const isOpen = (n, open) => !!(n.on?.toggle && open.has(bound(n.on.toggle)));

/** What one drawing has that the one before it didn't, by place: the members added (each once, at its top) and the words changed. @param {any[]} a @param {any[]} b */
export function drawnAnew(a, b) {
  /** @type {{ added: any[], changed: { was: string, now: string, node: any }[] }} */
  const out = { added: [], changed: [] };
  const walk = (/** @type {any[]} */ x, /** @type {any[]} */ y) => y.forEach((n, i) => {
    const o = x[i];
    if (o === undefined || typeof o !== typeof n || (typeof n === 'object' && o.tag !== n.tag)) { if (typeof n === 'object') out.added.push(n); return; }
    if (typeof n === 'string') return;
    const kids = (n.children ?? []).filter((/** @type {any} */ c) => typeof c === 'object'), was = spokenOf(o), now = spokenOf(n);
    if (!kids.length) { if (was !== now) out.changed.push({ was, now, node: n }); return; }
    walk(o.children ?? [], n.children ?? []);
  });
  walk(a, b);
  return out;
}

/**
 * The UI a run drew, as elements: every part that hears a press by its name, the disclosures open that were opened, what the last act drew
 * anew marked. A project's text is data: nothing it names runs here. @param {any[]} nodes @param {Map<any, string>} names
 * @param {Set<string>} open @param {Set<any>} fresh @returns {string}
 */
export const uiHtml = (nodes, names, open, fresh) => nodes.map((n) => {
  if (typeof n === 'string') return esc(n);
  if (EXCLUDED.test(n.tag) || !/^[a-z][a-z0-9]*$/.test(n.tag)) return '';
  const { class: cls, ...attrs } = n.attrs ?? {}, t = names.get(n), seen = [cls, fresh.has(n) ? 'is-fresh' : ''].filter(Boolean).join(' ');
  const at = Object.entries(attrs).filter(([k]) => /^[a-z][a-z0-9-]*$/.test(k) && !REFUSED.test(k)).map(([k, v]) => ` ${k}="${esc(k === 'href' ? '#' : v)}"`).join('');
  return `<${n.tag}${seen ? ` class="${esc(seen)}"` : ''}${at}${isOpen(n, open) ? ' open' : ''}${t ? ` data-t="ui:${esc(t)}"` : ''}>${n.text != null ? esc(n.text) : uiHtml(n.children ?? [], names, open, fresh)}</${n.tag}>`;
}).join('');

/**
 * A press heard in a drawing: on an element named for a press, the browser's own default (a disclosure toggling itself, a link followed) is
 * prevented, so what changes is only what the run draws, and its target (ui:<name>) is handed on; a link no press names goes nowhere.
 * @param {{ target: any, preventDefault: () => void }} ev @param {(t: string) => void} hand @returns {string | null}
 */
export function heard(ev, hand) {
  const el = ev.target?.closest?.('[data-t^="ui:"]') ?? null;
  if (!el) { if (ev.target?.closest?.('a, summary')) ev.preventDefault(); return null; }
  ev.preventDefault();
  const t = el.getAttribute('data-t');
  hand(t);
  return t;
}
