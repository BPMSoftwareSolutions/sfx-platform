// @ts-check
// A visual is bound to the same step as its caption. Only the scene supplies labels,
// ordered fields and comparisons. The view supplies the values after the action lands.
import { icon } from '../../workbench/js/lens.js';

/** Read a field from the current state, never evaluate scene text. @param {any} root @param {string} path */
export function fact(root, path) {
  let x = root;
  for (const part of path.split('.')) {
    if (x == null || !Object.hasOwn(x, part)) return undefined;
    x = x[part];
  }
  return x;
}

/** @param {any} beat @param {any} data */
export function visualFindings(beat, data) {
  const errors = [];
  for (const [name, expected] of Object.entries(beat.shows.require)) {
    const value = fact(data, name);
    const other = typeof expected === 'string' && expected.startsWith('@') ? fact(data, expected.slice(1)) : expected;
    if (value == null || value !== other) errors.push(`${name} is ${value}, expected ${expected}`);
  }
  return errors;
}

/** @param {any} b @param {any} data @param {(v: any) => string} esc */
export function visualHtml(b, data, esc) {
  const cut = b.caption.indexOf('\nThen ');
  const parts = ['given', 'when', 'then'].map(phase => {
    const item = b.shows[phase];
    const providers = b.providers.filter((/** @type {any} */ p) => (p.from < cut ? 'when' : 'then') === phase);
    const calls = providers.map((/** @type {any} */ p) => `<strong data-effect="${esc(p.id)}">${esc(b.caption.slice(p.from, p.to))}</strong>`).join(' · ');
    const read = (/** @type {string} */ path) => {
      const value = fact(data, path);
      if (value == null || value === '') throw new Error(`${b.id} ${phase}: no evidence for ${path}`);
      return value;
    };
    const text = (/** @type {string} */ template) => esc(template).replace(/\{([\w.-]+)\}/g, (_, field) => {
      const value = read(field);
      if (typeof value === 'object') throw new Error(`${b.id}: expected a visible value for ${field}`);
      return `<span data-fact="${field}">${esc(value)}</span>`;
    });
    let graphic = '';
    if (item.list) {
      const rows = read(item.list);
      if (!Array.isArray(rows) || !rows.length) throw new Error(`${b.id}: empty ${item.list}`);
      const columns = item.columns;
      if (columns && rows.some(row => row.length !== columns.length)) throw new Error(`${b.id}: incomplete columns in ${item.list}`);
      const header = columns ? '<div>' + columns.map((/** @type {string} */ c) => `<b>${esc(c)}</b>`).join('') + '</div>' : '';
      graphic = `<div class="step-series step-${item.style}${columns ? ' step-columns' : ''}" data-fact="${esc(item.list)}">` + header + rows.map(row =>
        '<div>' + (Array.isArray(row) ? row : [row]).map(v => { if (v == null || v === '') throw new Error(`${b.id}: empty cell in ${item.list}`); return `<span>${esc(v)}</span>`; }).join('') + '</div>').join('') + '</div>';
    }
    if (item.meter) {
      const [n, total] = item.meter.map(read);
      graphic = `<meter min="0" max="${Number(total)}" value="${Number(n)}"></meter>`;
    }
    // A schematic shows a change in relative position or containment. Coordinates
    // are diagram space. The observed effect selects the state that is drawn.
    if (item.diagram) {
      const d = item.diagram;
      if (read(d.field) !== d.effect) throw new Error(`${b.id}: diagram disagrees with ${d.field}`);
      graphic = `<svg class="step-change" viewBox="0 0 280 48" role="img" aria-label="${esc(d.effect)}" data-fact="${esc(d.field)}">` +
        `<rect x="${d.boundary}" y="3" width="${274 - d.boundary}" height="42" rx="4" fill="currentColor" fill-opacity=".09" stroke="currentColor" stroke-dasharray="4 3"/>` +
        `<rect x="${d.start}" y="14" width="20" height="20" rx="3" fill="none" stroke="currentColor"/>` +
        `<path d="M${d.start + 24} 24 H${d.end - 7} l-5 -5 m5 5 l-5 5" fill="none" stroke="currentColor" stroke-width="2"/>` +
        `<rect class="step-destination" x="${d.end}" y="14" width="20" height="20" rx="3"/></svg>`;
    }
    return `<div class="step-phase" data-visual="${phase}">${icon(item.glyph)}<div><div class="step-phase-label">${esc(item.label)}${calls ? ' · ' + calls : ''}</div><b>${text(item.value)}</b>${graphic}</div></div>`;
  });
  return `<section class="step-show" data-scenario="${esc(b.id)}">${parts.join('')}</section>`;
}
