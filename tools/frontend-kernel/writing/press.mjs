/**
 * How the checks press what a view drew, pure: each element that hears a press or an entry, by its own words, and what the press raises. A view
 * tree is data a run drew (embody's request), so a check finds its elements by rule and types no name, port or data of its own.
 *
 *   spokenOf(node) → words                a node's words, its children's after its own
 *   uiOf(tree, open) → Map<name, press>   each element that hears a click, each disclosure's summary (its toggle), and each control that hears
 *                                         what is typed or chosen (input, change), by name
 *   pressOf(target) → { name, value }     ui:<name>, or ui:<name>=<value> for a control
 *   pressData(press, value) → data        what a press raises: the view's data, and each property it reads, from the value
 */
import { canonical } from '../../../live-circuit/circuit/sej/js/declaration.js';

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
    // A control is named by its label: its own words are what it holds (a select's options), not what it is.
    const control = event === 'input' || event === 'change', word = (control ? node.attrs?.['aria-label'] || spokenOf(node) : spokenOf(node) || node.attrs?.['aria-label']) || node.tag, base = slug(word);
    let name = base;
    for (let i = 2; out.has(name); i++) name = `${base}-${i}`;
    out.set(name, { node, word, event, port: b.port, data: { ...(b.with ?? {}), ...Object.fromEntries((b.read ?? []).map((/** @type {string} */ p) => [p, props[p] ?? null])) }, read: b.read ?? [], key: bound(b) });
  };
  const walk = (/** @type {any[]} */ nodes) => { for (const n of nodes) {
    if (typeof n === 'string') continue;
    // What is disabled hears nothing, as in the browser.
    if (n.attrs?.disabled != null && n.attrs.disabled !== false) continue;
    if (n.on?.click) add(n, 'click', n.on.click, {});
    for (const e of ['input', 'change']) if (n.on?.[e]) add(n, e, n.on[e], {});
    if (n.tag === 'details' && n.on?.toggle) { const s = (n.children ?? []).find((/** @type {any} */ c) => c.tag === 'summary'); if (s) add(s, 'toggle', n.on.toggle, { open: !open.has(bound(n.on.toggle)) }); }
    walk(n.children ?? []);
  } };
  walk(tree);
  return out;
}
/** A press as the view names it: ui:<name>, or ui:<name>=<value> for what was typed or chosen in a control. @param {string} t */
export const pressOf = (t) => { const at = t.replace(/^ui:/, ''), i = at.indexOf('='); return i < 0 ? { name: at, value: null } : { name: at.slice(0, i), value: decodeURIComponent(at.slice(i + 1)) }; };
/** What a press raises: the data the view gave it, and each property it reads from the value given (a box ticked reads as true). @param {any} ui @param {string | null} value */
export const pressData = (ui, value) => (value === null ? ui.data : { ...ui.data, ...Object.fromEntries(ui.read.map((/** @type {string} */ p) => [p, p === 'checked' ? value === 'true' : value])) });
