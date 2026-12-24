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

/**
 * The step as its scenario ran, written as Gherkin: the scenario's title, then each clause of the caption as its step, the providers named
 * in it marked where they act, and under each clause, as a data table, what the screen shows for it once the action lands (its label and
 * value, a list's rows under its columns, a meter's count, a schematic's observed effect). The same marks as visualHtml: data-visual for
 * each clause, data-fact for each value read, data-effect for each provider, in the caption's order.
 * @param {any} b @param {any} data @param {(v: any) => string} esc
 * @param {{ title: string, ln: (text: string) => string }} o the scenario's title line, and one line of Gherkin in colour (the editor's)
 */
export function visualGherkin(b, data, esc, o) {
  const read = (/** @type {string} */ phase, /** @type {string} */ path) => {
    const value = fact(data, path);
    if (value == null || value === '') throw new Error(`${b.id} ${phase}: no evidence for ${path}`);
    return value;
  };
  // A cell is its markup and the width it takes in characters, so a table's pipes line up as Gherkin's do.
  const cell = (/** @type {string} */ html, /** @type {number} */ n) => ({ html, n });
  const textCell = (/** @type {string} */ phase, /** @type {string} */ template) => {
    let n = 0;
    const html = template.split(/(\{[\w.-]+\})/).map((piece) => {
      const m = piece.match(/^\{([\w.-]+)\}$/);
      if (!m) { n += piece.length; return esc(piece); }
      const value = read(phase, m[1]);
      if (typeof value === 'object') throw new Error(`${b.id}: expected a visible value for ${m[1]}`);
      n += String(value).length;
      return `<span data-fact="${esc(m[1])}">${esc(value)}</span>`;
    }).join('');
    return cell(html, n);
  };
  const bar = o.ln('|');
  const table = (/** @type {{ html: string, n: number }[][]} */ rows, /** @type {string} */ attrs = '') => {
    const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i]?.n ?? 0)));
    return `<div class="gk-table"${attrs}>${rows.map((r) => `<div class="gk-row">    ${bar}${r.map((c, i) => ` ${c.html}${' '.repeat(widths[i] - c.n)} ${bar}`).join('')}</div>`).join('')}</div>`;
  };
  const cutWhen = b.caption.indexOf('\nWhen '), cutThen = b.caption.indexOf('\nThen ');
  const phaseAt = (/** @type {number} */ i) => (i <= cutWhen ? 'given' : i <= cutThen ? 'when' : 'then');
  // Each line of the caption, the providers in it marked in place.
  let at = 0;
  const lines = b.caption.split('\n').map((line) => {
    const from = at; at += line.length + 1;
    const ps = b.providers.filter((/** @type {any} */ p) => p.from >= from && p.to <= from + line.length).sort((/** @type {any} */ p, /** @type {any} */ q) => p.from - q.from);
    const word = line.split(' ')[0];
    let html = '', k = word.length;
    for (const p of ps) { html += esc(line.slice(k, p.from - from)) + `<strong class="gk-provider" data-effect="${esc(p.id)}">${esc(line.slice(p.from - from, p.to - from))}</strong>`; k = p.to - from; }
    return { phase: phaseAt(from), html: `<div class="gk-line">  ${o.ln(word)}${html}${esc(line.slice(k))}</div>` };
  });
  const parts = ['given', 'when', 'then'].map((phase) => {
    const item = b.shows[phase], rows = [[cell(esc(item.label), item.label.length), textCell(phase, item.value)]];
    if (item.meter) { const [n, total] = item.meter.map((/** @type {string} */ f) => read(phase, f)); rows[0].push(cell(`<span data-fact="${esc(item.meter[0])}">${esc(n)}</span> / <span data-fact="${esc(item.meter[1])}">${esc(total)}</span>`, `${n} / ${total}`.length)); }
    if (item.diagram) { const d = item.diagram; if (read(phase, d.field) !== d.effect) throw new Error(`${b.id}: diagram disagrees with ${d.field}`); rows[0].push(cell(`<span data-fact="${esc(d.field)}">${esc(d.effect)}</span>`, String(d.effect).length)); }
    let list = '';
    if (item.list) {
      const xs = read(phase, item.list);
      if (!Array.isArray(xs) || !xs.length) throw new Error(`${b.id}: empty ${item.list}`);
      const columns = item.columns;
      if (columns && xs.some((row) => row.length !== columns.length)) throw new Error(`${b.id}: incomplete columns in ${item.list}`);
      const body = xs.map((row) => (Array.isArray(row) ? row : [row]).map((v) => { if (v == null || v === '') throw new Error(`${b.id}: empty cell in ${item.list}`); return cell(esc(v), String(v).length); }));
      list = table(columns ? [columns.map((/** @type {string} */ c) => cell(`<b>${esc(c)}</b>`, c.length)), ...body] : body, ` data-fact="${esc(item.list)}"`);
    }
    // A width the list sets is no width the clause's own row must keep.
    return `<div class="gk-phase" data-visual="${phase}">${lines.filter((l) => l.phase === phase).map((l) => l.html).join('')}${table(rows.map((r) => r.length < rows[0].length ? [...r, cell('', 0)] : r))}${list}</div>`;
  });
  return `<section class="step-show" data-scenario="${esc(b.id)}"><div class="gk-line">${o.ln(o.title)}</div>${parts.join('')}</section>`;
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
