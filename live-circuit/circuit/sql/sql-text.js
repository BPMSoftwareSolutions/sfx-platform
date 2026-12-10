// @ts-check
/**
 * SQL's text, pure: where an offset falls (its line and column), the batches between GO lines with the line each starts on, how long a batch
 * runs in the simulation (a WAITFOR's delay), the syntax error a batch meets when it is parsed, the editor's own edits (comment out,
 * uncomment, indent, outdent, upper and lower case) with the selection each leaves, the matches a find makes, and the name under the caret.
 * Every pattern is kinds.json `sql`, every size look.json `sql`. The page applies an edit through the text box's own undo, the scene replays
 * through the one step.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/sql-text.js, at the revision the
 * adoption commit names) as the platform's own, unchanged. The page sends batchesOf's batches to execute-estate-sql; msOf and parseOf serve
 * the design's simulation, which only the scene replays use.
 */
import { statementsOf } from '../api-catalogue/js/engineering.js';

/** The 1-based line an offset falls on. @param {string} text @param {number} i */
export const lineAt = (text, i) => String(text).slice(0, Math.max(0, i)).split('\n').length;

/** An offset's line and column, both 1-based. @param {string} text @param {number} i */
export function posOf(text, i) {
  const s = String(text).slice(0, Math.max(0, i));
  const nl = s.lastIndexOf('\n');
  return { ln: s.split('\n').length, col: s.length - nl };
}

/** Where a line starts, 1-based, clamped to the text. @param {string} text @param {number} ln */
export function lineStart(text, ln) {
  let at = 0;
  for (let k = 1; k < ln; k += 1) { const nl = String(text).indexOf('\n', at); if (nl < 0) return at; at = nl + 1; }
  return at;
}

/** The text with its comments left out (its string literals kept, a WAITFOR's delay is one). @param {string} s */
const uncommented = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');

/**
 * The batches between GO lines, as SSMS sends them: each its text and the editor line its first statement is on (base is the line the
 * text executed starts on). A batch of nothing but comments and blank lines is not sent.
 * @param {any} D @param {string} text @param {number} [base]
 * @returns {{ text: string, line: number }[]}
 */
export function batchesOf(D, text, base = 1) {
  const go = new RegExp(D.kinds.sql.statements.go, 'i');
  /** @type {{ text: string, line: number }[]} */
  const out = [];
  let cur = /** @type {string[]} */ ([]), start = 0;
  const push = () => {
    const t = cur.join('\n');
    if (statementsOf(t).trim()) { const lead = cur.findIndex((l) => l.trim()); out.push({ text: t.replace(/^\n+/, ''), line: base + start + Math.max(0, lead) }); }
  };
  String(text).split('\n').forEach((l, k) => { if (go.test(l)) { push(); cur = []; start = k + 1; } else cur.push(l); });
  push();
  return out;
}

/** How long a batch runs in the simulation: the time a batch takes, and a WAITFOR DELAY's delay. @param {any} D @param {string} batch */
export function msOf(D, batch) {
  const m = new RegExp(D.kinds.sql.statements.waitfor, 'i').exec(uncommented(batch));
  const wait = m ? ((Number(m[1]) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Number((m[4] ?? '0').padEnd(3, '0')) : 0;
  return D.look.sql.batchMs + wait;
}

/** The last word of a text, for “Incorrect syntax near”. @param {string} s */
const lastWord = (s) => (/([^\s;]+)[\s;]*$/.exec(statementsOf(s))?.[1] ?? '').slice(-40);

/**
 * The syntax error a batch meets when SQL Server parses it, or null: a string or a comment left open, a parenthesis that doesn't close or
 * that closes nothing, a block opened with BEGIN and never closed with END (kinds.json `sql.parse`). Its line is within the batch, as SQL
 * Server reports it.
 * @param {any} D @param {string} batch
 * @returns {{ key: 'quote' | 'comment' | 'near' | 'end', line: number, near?: string, n?: number } | null}
 */
export function parseOf(D, batch) {
  const t = String(batch);
  let line = 1;
  /** @type {number[]} */
  const parens = [];
  for (let i = 0; i < t.length; i += 1) {
    const ch = t[i];
    if (ch === '\n') { line += 1; continue; }
    if (ch === '-' && t[i + 1] === '-') { const nl = t.indexOf('\n', i); if (nl < 0) break; i = nl - 1; continue; }
    if (ch === '/' && t[i + 1] === '*') {
      const end = t.indexOf('*/', i + 2);
      if (end < 0) return { key: 'comment', line };
      line += (t.slice(i, end).match(/\n/g) ?? []).length; i = end + 1; continue;
    }
    if (ch === "'") {
      let j = i + 1;
      for (; j < t.length; j += 1) { if (t[j] === "'") { if (t[j + 1] === "'") { j += 1; continue; } break; } }
      if (j >= t.length) return { key: 'quote', line, near: t.slice(i + 1, i + 61).split('\n')[0] };
      line += (t.slice(i, j).match(/\n/g) ?? []).length; i = j; continue;
    }
    if (ch === '[') { const end = t.indexOf(']', i + 1); if (end > 0 && !t.slice(i, end).includes('\n')) { i = end; continue; } }
    if (ch === '(') parens.push(line);
    if (ch === ')') { if (!parens.length) return { key: 'near', line, near: ')' }; parens.pop(); }
  }
  if (parens.length) return { key: 'near', line, near: lastWord(t) };
  const P = D.kinds.sql.parse, st = statementsOf(t);
  const count = (/** @type {string} */ re) => (st.match(new RegExp(re, 'gi')) ?? []).length;
  const open = count(P.open) + count(P.case) - count(P.close);
  if (open > 0) return { key: 'end', line, n: open };
  if (open < 0) return { key: 'near', line, near: 'END' };
  return null;
}

/** The lines a selection covers: the first line's start and the last line's end (a selection ending at a line's start leaves that line out). @param {string} text @param {number} a @param {number} b */
function linesOf(text, a, b) {
  const end = b > a && text[b - 1] === '\n' ? b - 1 : b;
  const from = text.lastIndexOf('\n', a - 1) + 1;
  const nl = text.indexOf('\n', end);
  return { from, to: nl < 0 ? text.length : nl };
}

/**
 * One of the editor's own edits on a selection, as SSMS makes it: comment out and uncomment each line it covers, indent and outdent them
 * (Tab with no selection across lines indents at the caret), make it upper or lower case. Returns the text and the selection it leaves.
 * @param {any} D @param {string} text @param {number} a @param {number} b @param {string} op
 * @returns {{ text: string, sel: [number, number] }}
 */
export function editOf(D, text, a, b, op) {
  const T = String(text), tab = ' '.repeat(D.look.sql.tabSize);
  if (op === 'upper' || op === 'lower') {
    if (b <= a) return { text: T, sel: [a, b] };
    const mid = op === 'upper' ? T.slice(a, b).toUpperCase() : T.slice(a, b).toLowerCase();
    return { text: T.slice(0, a) + mid + T.slice(b), sel: [a, b] };
  }
  const multi = T.slice(a, b).includes('\n');
  if (op === 'indent' && !multi) return { text: T.slice(0, a) + tab + T.slice(b), sel: [a + tab.length, a + tab.length] };
  const { from, to } = linesOf(T, a, b);
  const lines = T.slice(from, to).split('\n');
  /** @type {(l: string) => string} */
  const each = op === 'comment' ? (l) => `--${l}`
    : op === 'uncomment' ? (l) => l.replace(/^(\s*)--/, '$1')
      : op === 'indent' ? (l) => (l.trim() ? tab + l : l)
        : op === 'outdent' ? (l) => l.replace(new RegExp(`^(\\t| {1,${tab.length}})`), '')
          : (l) => l;
  const mid = lines.map(each).join('\n');
  const next = T.slice(0, from) + mid + T.slice(to);
  if (b <= a) { const shift = mid.split('\n')[0].length - lines[0].length; return { text: next, sel: [Math.max(from, a + shift), Math.max(from, a + shift)] }; }
  return { text: next, sel: [from, from + mid.length] };
}

/**
 * Every match a find makes, in order, each [from, to]: as typed, or as a regular expression; matching case or not; whole words only or not.
 * A pattern that doesn't compile matches nothing.
 * @param {string} text @param {string} find @param {{ case?: boolean, word?: boolean, regex?: boolean }} [o]
 * @returns {[number, number][]}
 */
export function matchesOf(text, find, o = {}) {
  if (!find) return [];
  let src = o.regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (o.word) src = `\\b(?:${src})\\b`;
  let re;
  try { re = new RegExp(src, `g${o.case ? '' : 'i'}`); } catch { return []; }
  /** @type {[number, number][]} */
  const out = [];
  for (const m of String(text).matchAll(re)) { if (m[0].length) out.push([/** @type {number} */ (m.index), /** @type {number} */ (m.index) + m[0].length]); }
  return out;
}

/**
 * The name under the caret, as Go To Definition reads it: a two-part name (schema.name) or one name, with or without brackets.
 * @param {any} D @param {string} text @param {number} i
 * @returns {{ from: number, to: number, sch: string | null, name: string } | null}
 */
export function identAt(D, text, i) {
  const T = String(text), part = /[\w#$@.[\]]/;
  let a = i, b = i;
  while (a > 0 && part.test(T[a - 1])) a -= 1;
  while (b < T.length && part.test(T[b])) b += 1;
  const word = T.slice(a, b).replace(/^@+\w*/, '');
  const m = new RegExp(`^${D.kinds.sql.statements.ident}$`).exec(word);
  if (!m || !word) return null;
  const bits = word.split('.').map((x) => x.replace(/^\[|\]$/g, '')).filter(Boolean);
  return bits.length >= 2 ? { from: a, to: b, sch: bits[0], name: bits[1] } : { from: a, to: b, sch: null, name: bits[0] };
}
