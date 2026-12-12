// @ts-check
/**
 * A component made for a capability's experience (contracts/component.draft.schema.json), drawn from its recipe: one renderer for every
 * component, so a component the agent makes from a person's words is data, never code. Each part reads the run's result by its pointer: a
 * badge coloured by its word, a scale cut into bands with a marker where the figure falls, a line of words. Before a run reaches it, each part
 * draws its form with nothing read. Pure: returns markup.
 *
 *   import { componentOf } from './components.js';
 *   componentOf(D, recipe, result, read)   // result: the run's own result, or null
 */
import { esc } from '../../sej/js/draw.js';
import { icon } from './lens.js';
/** The value at a JSON pointer of the result. @param {any} doc @param {string} p */
const at = (doc, p) => String(p ?? '').split('/').slice(1).reduce((/** @type {any} */ o, k) => (o == null ? undefined : o[k]), doc);

/** A component, drawn. @param {any} D @param {any} recipe @param {any} result @param {boolean} read */
export function componentOf(D, recipe, result, read) {
  const W = D.surface.xp.component;
  if (!recipe) return '';
  const got = (/** @type {string} */ p) => (read && result ? at(result, p) : undefined);
  const parts = recipe.parts.map((/** @type {any} */ p) => {
    if (p.kind === 'badge') { const v = got(p.value); return `<div class="xc-badge"><span>${esc(p.label)}</span><b class="xc-tone-${esc(v != null ? p.tones[v] ?? 'plain' : 'plain')}">${esc(v ?? W.unread)}</b></div>`; }
    if (p.kind === 'note') { const v = got(p.value); return `<p class="xc-note">${p.label ? `<span>${esc(p.label)}</span>` : ''}${esc(v ?? W.unread)}</p>`; }
    const span = p.to - p.from, pos = (/** @type {number} */ x) => Math.max(0, Math.min(100, ((x - p.from) / span) * 100));
    let edge = p.from;
    const bands = p.bands.map((/** @type {any} */ b) => { const w = pos(b.to) - pos(edge); edge = b.to; return `<span class="xc-band xc-tone-${esc(b.tone)}" style="width:${w.toFixed(2)}%"></span>`; }).join('');
    const ticks = p.bands.map((/** @type {any} */ b) => `<span class="xc-tick" style="left:${pos(b.to).toFixed(2)}%">${esc(b.word)}</span>`).join('');
    const v = got(p.value), shown = got(p.show);
    const marker = typeof v === 'number' ? `<span class="xc-marker" style="left:${pos(v).toFixed(2)}%"><b>${esc(shown ?? String(v))}</b></span>` : '';
    return `<div class="xc-scale"><span class="xc-l">${esc(p.label)}</span><div class="xc-bar">${bands}${marker}</div><div class="xc-ticks">${ticks}</div></div>`;
  }).join('');
  return `<div class="cx-val xp-comp"><div class="cx-val-label">${icon(recipe.glyph)}<span>${esc(recipe.title)}</span><span class="xc-made">${icon('sparkle')}${esc(W.made[recipe.made])}</span></div>${parts}</div>`;
}
