// @ts-check
/**
 * A result's grid, pure, as SSMS's grid works it: what is selected (a cell; a range dragged or Shift-clicked; rows or columns by their
 * headers; more ranges with Ctrl; everything from the corner or Ctrl+A; moved and grown with the arrow keys), what a copy puts on the
 * clipboard (the cells, with their headers, as CSV or as JSON), what a saved result holds (CSV, tab-delimited text or JSON, every row), each
 * column's width, and a result as Results to Text draws it. Sizes are look.json `sql`, formats kinds.json `sql.formats`.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/sql-grid.js, at the revision the
 * adoption commit names) as the platform's own, unchanged. The rows are execute-estate-sql's, a NULL kept as null.
 */

/** @typedef {{ cols: string[], rows: (string | null)[][] }} Grid */
/** @typedef {{ g: number, mode: 'cell' | 'row' | 'col', rs: [number, number, number, number][], at: [number, number], anchor: [number, number] }} Pick */

/** @param {number} v @param {number} n */
const clamp = (v, n) => Math.max(0, Math.min(n - 1, v));

/** The rectangle from an anchor to a cell, whole rows or whole columns in their mode. @param {[number, number]} a @param {[number, number]} b @param {string} mode @param {number} R @param {number} C @returns {[number, number, number, number]} */
function rectOf(a, b, mode, R, C) {
  if (mode === 'row') return [Math.min(a[0], b[0]), 0, Math.max(a[0], b[0]), C - 1];
  if (mode === 'col') return [0, Math.min(a[1], b[1]), R - 1, Math.max(a[1], b[1])];
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}

/**
 * The selection after a pick: a cell, a row header or a column header clicked (Shift extends from the anchor, Ctrl adds a range, a drag
 * extends the last range), the corner (all), or a move of the active cell by the keys (Shift grows the range).
 * @param {Grid} grid @param {Pick | null} cur
 * @param {{ g: number, r?: number, c?: number, row?: boolean, col?: boolean, all?: boolean, move?: [number, number], shift?: boolean, ctrl?: boolean, drag?: boolean }} p
 * @returns {Pick | null}
 */
export function pickOf(grid, cur, p) {
  const R = grid.rows.length, C = grid.cols.length;
  if (!R || !C) return null;
  if (p.all) return { g: p.g, mode: 'cell', rs: [[0, 0, R - 1, C - 1]], at: [0, 0], anchor: [0, 0] };
  const same = cur && cur.g === p.g ? cur : null;
  /** @type {[number, number]} */
  const target = p.move ? (same ? [clamp(same.at[0] + p.move[0], R), clamp(same.at[1] + p.move[1], C)] : [0, 0]) : [clamp(p.r ?? 0, R), clamp(p.c ?? 0, C)];
  const extend = !!same && !!(p.shift || p.drag);
  const mode = extend ? same.mode : p.row ? 'row' : p.col ? 'col' : 'cell';
  const anchor = extend ? same.anchor : target;
  const rect = rectOf(anchor, target, mode, R, C);
  const rs = extend ? [...same.rs.slice(0, -1), rect] : p.ctrl && same ? [...same.rs, rect] : [rect];
  return { g: p.g, mode, rs, at: target, anchor };
}

/** Whether a cell is selected. @param {Pick | null | undefined} pick @param {number} r @param {number} c */
export const isOn = (pick, r, c) => !!pick && pick.rs.some(([r0, c0, r1, c1]) => r >= r0 && r <= r1 && c >= c0 && c <= c1);

/** The rows and columns a selection touches, in order, and how many cells it holds. @param {Pick} pick */
export function spanOf(pick) {
  const rows = new Set(), cols = new Set();
  for (const [r0, c0, r1, c1] of pick.rs) { for (let r = r0; r <= r1; r += 1) rows.add(r); for (let c = c0; c <= c1; c += 1) cols.add(c); }
  const rs = /** @type {number[]} */ ([...rows]).sort((a, b) => a - b), cs = /** @type {number[]} */ ([...cols]).sort((a, b) => a - b);
  let n = 0;
  for (const r of rs) for (const c of cs) if (isOn(pick, r, c)) n += 1;
  return { rows: rs, cols: cs, n };
}

/** A value as the grid shows it. @param {any} D @param {string | null} v */
const shown = (D, v) => (v == null ? D.surface.sql.grid.null : String(v));
/** A CSV field. @param {string} v */
const csvField = (v) => (/[",\r\n]|^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * What a copy of a selection puts on the clipboard, as SSMS copies it: the cells, tab-separated, a line a row (a cell left out of the
 * selection empty); with headers, the column names first; as CSV with its headers; or as JSON, an object a row.
 * @param {any} D @param {Grid} grid @param {Pick} pick @param {'cells' | 'headers' | 'csv' | 'json'} how
 */
export function copyOf(D, grid, pick, how) {
  const { rows, cols } = spanOf(pick);
  if (how === 'json') return { n: rows.length, text: JSON.stringify(rows.map((r) => Object.fromEntries(cols.filter((c) => isOn(pick, r, c)).map((c) => [grid.cols[c], grid.rows[r][c]]))), null, 2) };
  const sep = how === 'csv' ? ',' : '\t', q = how === 'csv' ? csvField : (/** @type {string} */ v) => v;
  const lines = rows.map((r) => cols.map((c) => (isOn(pick, r, c) ? q(shown(D, grid.rows[r][c])) : '')).join(sep));
  if (how !== 'cells') lines.unshift(cols.map((c) => q(grid.cols[c])).join(sep));
  return { n: rows.length, text: lines.join('\r\n') };
}

/** A whole result saved as a file, every row: CSV, tab-delimited text or JSON (kinds.json `sql.formats`). @param {any} D @param {Grid} grid @param {'csv' | 'txt' | 'json'} fmt */
export function saveOf(D, grid, fmt) {
  const F = D.kinds.sql.formats[fmt];
  if (fmt === 'json') return JSON.stringify(grid.rows.map((r) => Object.fromEntries(grid.cols.map((c, i) => [c, r[i]]))), null, 2);
  const q = F.quote ? csvField : (/** @type {string} */ v) => v;
  return [grid.cols.map(q).join(F.sep), ...grid.rows.map((r) => r.map((v) => q(shown(D, v))).join(F.sep))].join('\r\n');
}

/** Each column's width, from the longest of its name and its values (look.json `sql` colChar, colPad, colMin, colMax). @param {any} D @param {Grid} grid */
export function widthsOf(D, grid) {
  const L = D.look.sql;
  return grid.cols.map((name, c) => {
    let most = name.length;
    for (const r of grid.rows) most = Math.max(most, shown(D, r[c]).length);
    return Math.round(Math.max(L.colMin, Math.min(L.colMax, most * L.colChar + L.colPad)));
  });
}

/** Results as Results to Text draws them: each column as wide as its longest, a rule of dashes under the names, a row a line, then how many. @param {any} D @param {Grid[]} grids @param {(n: number) => string} affected */
export function textOf(D, grids, affected) {
  return grids.map((g) => {
    const w = g.cols.map((name, c) => Math.max(name.length, ...g.rows.map((r) => shown(D, r[c]).length)));
    const line = (/** @type {string[]} */ v) => v.map((x, c) => x.padEnd(w[c])).join(' ').trimEnd();
    return [line(g.cols), w.map((n) => '-'.repeat(n)).join(' '), ...g.rows.map((r) => line(r.map((v) => shown(D, v)))), '', affected(g.rows.length)].join('\n');
  }).join('\n\n');
}
