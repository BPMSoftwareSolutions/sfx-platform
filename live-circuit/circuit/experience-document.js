// @ts-check
/**
 * A document a capability's output carries (markdown), read by its structure and set as blocks (experience/contracts/live.schema.json document):
 * its sections by heading, each section's paragraphs, list items and tables, and every line as runs of words with how the document marks them
 * (bold, italic, code). A UI/UX contract's selection (experience/contracts/experience.schema.json selection) picks sections by heading or level,
 * and within them a part, a table's rows by a column's value and its columns; never anything by its words. Nothing is written: experience-values.js calls
 * it on the output it reads, held in memory.
 *
 *   import { whole, select } from './experience-document.js';
 *   whole(markdown)               // { blocks: [...] }: the document as it is written
 *   select(markdown, selection)   // { blocks: [...] } | null: the part the selection picks
 *   select(markdown, { ...selection, cell: 'Market cap' })   // the words of that cell in the first row kept, or null
 */

/** @typedef {{ t: string, m?: 'b' | 'i' | 'c' | 'bi' }} Run */
/** @typedef {{ h: Run[], level: number } | { p: Run[] } | { li: Run[] } | { table: { head: { runs: Run[] }[], rows: { cells: { runs: Run[] }[] }[] } }} Block */

/** A line's runs: bold, italic and code as the markdown toggles them; a backslash keeps the next character as it is. @param {string} line @returns {Run[]} */
export function runs(line) {
  /** @type {Run[]} */
  const out = [];
  let b = false, i = false, c = false, t = '';
  const flush = () => { if (t) out.push({ t, ...(c ? { m: 'c' } : b && i ? { m: 'bi' } : b ? { m: 'b' } : i ? { m: 'i' } : {}) }); t = ''; };
  for (let k = 0; k < line.length; k++) {
    const ch = line[k];
    if (ch === '\\' && k + 1 < line.length) { t += line[++k]; continue; }
    if (ch === '`') { flush(); c = !c; continue; }
    if (c) { t += ch; continue; }
    if (ch === '*' || ch === '_') {
      let n = 1;
      while (line[k + n] === ch) n++;
      const before = line[k - 1] ?? ' ', after = line[k + n] ?? ' ';
      // A marker touches words on at least one side; a lone star between spaces (a times sign) or an underscore inside a word is written as it is.
      if ((/\s/.test(before) && /\s/.test(after)) || (ch === '_' && /\w/.test(before) && /\w/.test(after))) { t += ch.repeat(n); k += n - 1; continue; }
      flush();
      if (n >= 3) { b = !b; i = !i; } else if (n === 2) b = !b; else i = !i;
      k += n - 1;
      continue;
    }
    t += ch;
  }
  flush();
  return out;
}

/** The plain words of runs. @param {Run[]} r */
const plain = (r) => r.map((x) => x.t).join('').trim();

/** A table row's cells, split at the pipes the row does not escape. @param {string} line */
const cells = (line) => {
  const parts = [];
  let cur = '';
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (let k = 0; k < s.length; k++) {
    if (s[k] === '\\' && s[k + 1] === '|') { cur += '\\|'; k++; continue; }
    if (s[k] === '|') { parts.push(cur); cur = ''; continue; }
    cur += s[k];
  }
  parts.push(cur);
  return parts.map((p) => ({ runs: runs(p.trim()) }));
};

/** Lines set as blocks: headings, paragraphs (consecutive lines joined), list items and tables (the first row their head). @param {string[]} lines @returns {Block[]} */
function blocks(lines) {
  /** @type {Block[]} */
  const out = [];
  /** @type {string[]} */
  let para = [];
  /** @type {any} */
  let table = null;
  const end = () => { if (para.length) out.push({ p: runs(para.join(' ')) }); para = []; table = null; };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) { end(); out.push({ h: runs(h[2]), level: h[1].length }); continue; }
    if (/^\s*\|/.test(line)) {
      if (para.length) { out.push({ p: runs(para.join(' ')) }); para = []; }
      if (/^\s*\|[\s:|-]+\|?\s*$/.test(line)) continue;
      if (!table) { table = { head: cells(line), rows: [] }; out.push({ table }); } else table.rows.push({ cells: cells(line) });
      continue;
    }
    table = null;
    const li = /^\s*(?:[-*+]|[0-9]+[.)])\s+(.*)$/.exec(line);
    if (li) { if (para.length) { out.push({ p: runs(para.join(' ')) }); para = []; } out.push({ li: runs(li[1]) }); continue; }
    if (!line.trim()) { end(); continue; }
    para.push(line.trim());
  }
  end();
  return out;
}

/** The document's sections: each heading, its level, and every line under it up to the next heading of its level or above. @param {string} md */
function sections(md) {
  const lines = String(md).split(/\r?\n/);
  /** @type {{ heading: string, level: number, at: number }[]} */
  const heads = [];
  lines.forEach((l, k) => { const h = /^(#{1,6})\s+(.*)$/.exec(l.trimEnd()); if (h) heads.push({ heading: plain(runs(h[2])), level: h[1].length, at: k }); });
  return heads.map((h, j) => {
    const next = heads.slice(j + 1).find((n) => n.level <= h.level);
    return { ...h, lines: lines.slice(h.at + 1, next ? next.at : lines.length) };
  });
}

/** The document as it is written. @param {string} md */
export const whole = (md) => ({ blocks: blocks(String(md).split(/\r?\n/)) });

/**
 * The part a selection picks, set as blocks; with a cell, the words of that cell. Null when the document has nothing there.
 * @param {string} md @param {any} sel
 */
export function select(md, sel) {
  const all = sections(md);
  /** @type {Block[]} */
  const out = [];
  let found = 0;
  for (const want of sel.sections ?? []) {
    const s = all.find((x) => (want.heading == null || x.heading === want.heading) && (want.level == null || x.level === want.level));
    if (!s) continue;
    found++;
    const part = want.part ?? sel.part ?? 'all';
    // All of a section holds the sections under it; a part of it is of its own lines, before the first heading under it.
    const own = s.lines.findIndex((l) => /^#{1,6}\s/.test(l));
    let bs = blocks(part === 'all' || own < 0 ? s.lines : s.lines.slice(0, own));
    if (part === 'text') bs = bs.filter((b) => 'p' in b);
    else if (part === 'bullets') bs = bs.filter((b) => 'li' in b);
    else if (part === 'table') bs = bs.filter((b) => 'table' in b).slice(0, 1);
    if (sel.rows || sel.columns) bs = bs.map((b) => ('table' in b ? { table: shape(b.table, sel) } : b));
    if ((sel.sections ?? []).length > 1) out.push({ h: runs(s.heading), level: s.level });
    out.push(...bs);
  }
  if (!found) return null;
  if (sel.cell) {
    for (const b of out) if ('table' in b) {
      const k = b.table.head.findIndex((h) => plain(h.runs) === sel.cell);
      const row = b.table.rows[0];
      if (k >= 0 && row?.cells[k]) return plain(row.cells[k].runs) || null;
    }
    return null;
  }
  return out.length ? { blocks: out } : null;
}

/** A table with only the rows whose column is or starts with the words given (and is none of those it names not), and only the columns named, in their order. @param {any} t @param {any} sel */
function shape(t, sel) {
  const col = (/** @type {string} */ name) => t.head.findIndex((/** @type {any} */ h) => plain(h.runs) === name);
  let rows = t.rows;
  if (sel.rows) {
    const k = col(sel.rows.column);
    rows = k < 0 ? [] : rows.filter((/** @type {any} */ r) => { const v = plain(r.cells[k]?.runs ?? []); return (sel.rows.is == null || v === sel.rows.is) && (sel.rows.starts == null || v.startsWith(sel.rows.starts)) && !(sel.rows.not ?? []).includes(v); });
  }
  if (!sel.columns) return { head: t.head, rows };
  const ks = sel.columns.map(col).filter((/** @type {number} */ k) => k >= 0);
  return { head: ks.map((/** @type {number} */ k) => t.head[k]), rows: rows.map((/** @type {any} */ r) => ({ cells: ks.map((/** @type {number} */ k) => r.cells[k] ?? { runs: [] }) })) };
}
