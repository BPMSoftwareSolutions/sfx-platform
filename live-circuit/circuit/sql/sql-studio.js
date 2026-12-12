// @ts-check
/**
 * SQL Studio's query, pure: what F5 sends on a named session of the database (execute-estate-sql as N-08 revises it), what an execution
 * answered as the studio draws it, the batches between GO lines, and the visual join editor's reading of a statement (its FROM and JOINs,
 * what it keeps verbatim, the joins the catalog's keys suggest, and the words a change to a join rewrites). Shared by both places SQL opens.
 *
 *   batchesOf(text)                          the batches between GO lines, each with the line it starts on and how often it runs
 *   execRequestOf(o)                         what F5 sends: { run, offset, request: { database, session, batches, plan } }, or null
 *   outcomeOf(ran)                           an execution's answer as the studio draws it: running, refused, or done with its sets,
 *                                            messages, plans and the session as the database answered it
 *   joinsOf(text), verbatimOf(text)          the statement's FROM and JOINs, and the parts the diagram keeps as written
 *   pairsOf(on), resolveOf(J, parts, objOf)  the column pairs an ON says, and a column's schema.table.column through the statement's tables
 *   suggestOf(J, objOf, list, on)            the joins the catalog suggests from what is drawn
 *   cardinalityOf(J, j, objOf)               whether a join reaches one row or many, from the joined table's primary key
 *   joinKindText(text, i, kind), addJoinText(text, s)   the statement after a join's kind changes, or a join is added
 *
 * The catalog is the database's own, as Object Explorer reads it (read-estate-sql-object): objOf(name) answers a table's columns, its
 * foreign keys and its indexes where the read has answered them, and null where it has not. Nothing here runs SQL or holds a database.
 *
 * Adopted from the run analysis design's js/views/sql.js (joinsOf, the diagram) and js/app.js (batchesOf, the join edits) as the platform's
 * own. Its departure: the design's catalog is a file it carries and its engine answers in the page; here the catalog is the object read's
 * answer, and every execution is execute-estate-sql's answer, on the person's word.
 */

/**
 * The batches a text holds, split at GO lines the way a client splits them, each with the line it starts on and the times GO n repeats it.
 * @param {string} text
 */
export function batchesOf(text) {
  /** @type {{ sql: string, line: number, repeat: number }[]} */
  const out = [];
  /** @type {string[]} */
  let cur = [];
  let start = 1;
  String(text).split('\n').forEach((l, i) => {
    const m = /^\s*GO(?:\s+(\d+))?\s*(--.*)?$/i.exec(l);
    if (m) { if (cur.join('').trim()) out.push({ sql: cur.join('\n'), line: start, repeat: Number(m[1] ?? 1) }); cur = []; start = i + 2; } else cur.push(l);
  });
  if (cur.join('').trim()) out.push({ sql: cur.join('\n'), line: start, repeat: 1 });
  return out;
}

/**
 * What F5 sends for a query: the text, or what is selected in it, in its batches (each as often as GO n says), on the session the tab is
 * named for, with the plan asked for. Null where there is nothing to run.
 * @param {{ database: string, session: string | null, text: string, sel?: number[] | null, plan: string }} o
 */
export function execRequestOf(o) {
  const text = String(o.text ?? '');
  const sel = o.sel && o.sel[1] > o.sel[0] ? o.sel : null;
  const run = sel ? text.slice(sel[0], sel[1]) : text;
  const offset = sel ? text.slice(0, sel[0]).split('\n').length - 1 : 0;
  const batches = batchesOf(run).flatMap((b) => Array.from({ length: b.repeat }, () => ({ text: b.sql, line: b.line + offset })));
  if (!batches.length) return null;
  return { run, offset, whole: !sel, request: { database: o.database, session: o.session, batches, plan: o.plan } };
}

/** A column as a result set names it: the published answer names it, N-08's names its type too. @param {any} c */
const columnOf = (c) => (typeof c === 'string' ? { name: c, type: null } : { name: String(c?.name ?? ''), type: c?.type ?? null });

/**
 * An execution as the studio draws it, from what its run answered (the page's ranStep): still running, refused before anything ran (its
 * code), or done: every result set and message in order (each message with the line it points at), every plan, and the session as the
 * database answered it (its process, login, transaction depth and isolation).
 * @param {any} ran
 */
export function outcomeOf(ran) {
  if (!ran) return { state: 'running', sets: [], msgs: [], plans: [], session: null, run: null, at: null };
  if (ran.code) return { state: 'refused', code: ran.code, sets: [], msgs: [], plans: [], session: null, run: ran.runId ?? null, at: ran.at ?? null };
  const o = ran.output ?? {};
  if (o.status === 'REFUSED') return { state: 'refused', code: o.code ?? null, sets: [], msgs: [], plans: [], session: o.session ?? null, run: ran.runId ?? null, at: ran.at ?? null };
  /** @type {any[]} */
  const sets = [], msgs = [], plans = [];
  for (const b of o.batches ?? []) {
    for (const m of b.messages ?? []) msgs.push({ ...m, error: m.severity === 'error', at: b.line ?? 1 });
    for (const r of b.results ?? []) sets.push({ columns: (r.columns ?? []).map(columnOf), rows: r.rows ?? [], truncated: !!r.truncated, line: b.line ?? 1 });
    for (const p of b.plans ?? []) plans.push(p);
  }
  return { state: msgs.some((m) => m.error) ? 'failed' : 'done', sets, msgs, plans, session: o.session ?? null, run: ran.runId ?? null, at: o.completedAt ?? ran.at ?? null, plan: o.plan ?? null };
}

/* ------------------------------------------------------------------ the join editor */

const KINDS = /** @type {Record<string, string>} */ ({ inner: 'INNER JOIN', left: 'LEFT JOIN', right: 'RIGHT JOIN', full: 'FULL JOIN', cross: 'CROSS JOIN' });
const ADDS = /** @type {Record<string, string>} */ ({ inner: 'JOIN', left: 'LEFT JOIN', right: 'RIGHT JOIN', full: 'FULL JOIN' });

/**
 * The FROM and JOINs of a statement, as the diagram draws them: each table or apply with its alias, each join with its kind and predicate,
 * and where in the text its kind is written, so the diagram changes only those words. @param {string} text
 */
export function joinsOf(text) {
  /** @type {{ kind: string, at: number, len: number, table: string, alias: string, on: string | null }[]} */
  const items = [];
  const re = /\b(FROM|(?:(LEFT|RIGHT|FULL)(?:\s+OUTER)?|INNER|CROSS)?\s*JOIN|(CROSS|OUTER)\s+APPLY)\s+([\w.[\]#]+)(?:\s+(?:AS\s+)?(?!ON\b|WHERE\b|LEFT\b|RIGHT\b|INNER\b|FULL\b|CROSS\b|OUTER\b|JOIN\b|GROUP\b|ORDER\b)(\w+))?(?:\s+ON\s+([\s\S]*?)(?=\b(?:LEFT|RIGHT|FULL|INNER|CROSS|OUTER|JOIN|WHERE|GROUP|ORDER|UNION|OFFSET|HAVING)\b|;|$))?/gi;
  let m;
  const s = String(text);
  while ((m = re.exec(s))) {
    const w = m[1].toUpperCase().replace(/\s+/g, ' ');
    if (w === 'FROM' && /\(\s*$/.test(s.slice(0, m.index))) continue;
    const kind = w === 'FROM' ? 'from' : /APPLY/.test(w) ? w.toLowerCase().replace(' ', '-') : w.startsWith('LEFT') ? 'left' : w.startsWith('RIGHT') ? 'right' : w.startsWith('FULL') ? 'full' : w.startsWith('CROSS') ? 'cross' : 'inner';
    const table = m[4].replace(/[[\]]/g, '');
    items.push({ kind, at: m.index, len: m[1].length, table, alias: m[5] ?? /** @type {string} */ (table.split('.').pop()), on: (m[6] ?? '').trim() || null });
  }
  return items;
}

/** What the diagram can't draw and keeps verbatim. @param {string} text */
export const verbatimOf = (text) => /** @type {string[]} */ ([/\bWITH\s+\w+\s+AS\s*\(/i.test(text) ? 'cte' : null, /\(\s*SELECT\b/i.test(text) ? 'subquery' : null, /\bOVER\s*\(/i.test(text) ? 'window' : null, /\bUNION\b/i.test(text) ? 'union' : null, /\bOPENJSON\b/i.test(text) ? 'json' : null].filter(Boolean));

/** A name without its brackets, in lower case. @param {string} s */
const lc = (s) => String(s ?? '').replace(/[[\]]/g, '').toLowerCase();

/** Every column = column an ON says, each side as its parts. @param {string | null} on @returns {[string[], string[]][]} */
export function pairsOf(on) {
  const part = '(?:\\[[^\\]]+\\]|[A-Za-z_#][\\w#]*)';
  const col = `${part}(?:\\s*\\.\\s*${part}){0,3}`;
  const re = new RegExp(`(${col})\\s*=\\s*(${col})`, 'g');
  const split = (/** @type {string} */ x) => x.split(/\s*\.\s*/).map((p) => p.replace(/[[\]]/g, ''));
  return [...String(on ?? '').matchAll(re)].map((m) => /** @type {[string[], string[]]} */ ([split(m[1]), split(m[2])]));
}

/**
 * A column's parts as schema.table.column, when the statement's tables settle it: three parts or more name it; two name an alias or a
 * table; one is settled by the one table the catalog says holds it. @param {any[]} J joinsOf @param {string[]} parts @param {(name: string) => any} objOf
 */
export function resolveOf(J, parts, objOf) {
  const col = parts[parts.length - 1];
  if (parts.length >= 3) return `${parts.slice(-3, -1).join('.')}.${col}`;
  if (parts.length === 2) { const t = J.find((x) => lc(x.alias) === lc(parts[0])) ?? J.find((x) => lc(x.table.split('.').pop() ?? '') === lc(parts[0])); return t ? `${t.table}.${col}` : null; }
  const has = J.filter((x) => (objOf(x.table)?.columns ?? []).some((/** @type {any} */ c) => lc(c.name) === lc(col)));
  return has.length === 1 ? `${has[0].table}.${col}` : null;
}

/** A join's cardinality from the joined table's primary key: to one where the ON covers it, else to many. @param {any} j @param {(name: string) => any} objOf */
export function cardinalityOf(j, objOf) {
  const pk = (objOf(j.table)?.indexes ?? []).find((/** @type {any} */ i) => i.primary)?.keys ?? [];
  const onCols = [...String(j.on ?? '').matchAll(new RegExp(`\\b${j.alias}\\.(\\w+)`, 'gi'))].map((m) => m[1].toLowerCase());
  if (!pk.length) return null;
  return pk.every((/** @type {string} */ k) => onCols.includes(String(k).split(' ')[0].toLowerCase())) ? 'one' : 'many';
}

/**
 * Joins the catalog suggests from what is drawn: first the drawn tables' foreign keys, each joined on its own columns, then the tables of
 * `list` that hold the root's `on` column, joined on it. Each gets a short alias of its own. @param {any[]} J @param {(name: string) => any} objOf
 * @param {string[]} list @param {string} on
 */
export function suggestOf(J, objOf, list, on) {
  const have = new Set(J.map((j) => lc(j.table)));
  const aliases = new Set(J.map((j) => lc(j.alias)));
  const aliasOf = (/** @type {string} */ n) => { const base = (n.split('.').pop() ?? n).split('_').map((x) => x[0]).join(''); let a = base, k = 2; while (aliases.has(a)) a = `${base}${k++}`; aliases.add(a); return a; };
  /** @type {{ table: string, alias: string, kind: string, on: string }[]} */
  const out = [];
  for (const j of J) for (const fk of objOf(j.table)?.foreignKeys ?? []) {
    if (have.has(lc(fk.references))) continue;
    have.add(lc(fk.references));
    const alias = aliasOf(fk.references);
    out.push({ table: fk.references, alias, kind: 'inner', on: fk.columns.map((/** @type {string} */ c, /** @type {number} */ i) => `${alias}.${fk.refColumns[i]} = ${j.alias}.${c}`).join(' AND ') });
  }
  const root = J[0];
  const holds = (/** @type {string} */ n) => (objOf(n)?.columns ?? []).some((/** @type {any} */ c) => c.name === on);
  if (root && holds(root.table)) for (const n of list) {
    if (have.has(lc(n)) || !holds(n)) continue;
    have.add(lc(n));
    const alias = aliasOf(n);
    out.push({ table: n, alias, kind: 'left', on: `${alias}.${on} = ${root.alias}.${on}` });
  }
  return out;
}

/** The statement with one join's kind rewritten, and a cross join's ON gone with it. @param {string} text @param {number} index @param {string} kind */
export function joinKindText(text, index, kind) {
  const j = joinsOf(text)[index];
  if (!j || j.kind === 'from' || !KINDS[kind]) return text;
  let next = text.slice(0, j.at) + KINDS[kind] + text.slice(j.at + j.len);
  if (kind === 'cross' && j.on) { const i = next.indexOf(` ON ${j.on}`, j.at); if (i >= 0) next = next.slice(0, i) + next.slice(i + ` ON ${j.on}`.length); }
  return next;
}

/** The statement with a join added after its last, on a line of its own. @param {string} text @param {{ table: string, alias: string, kind?: string, on: string }} s */
export function addJoinText(text, s) {
  const J = joinsOf(text);
  const last = J[J.length - 1];
  const end = last ? text.indexOf('\n', last.at + last.len) : -1;
  const line = `\n${ADDS[s.kind ?? 'left'] ?? ADDS.left} ${s.table} AS ${s.alias} ON ${s.on}`;
  return end < 0 ? text.replace(/;?\s*$/, `${line};`) : text.slice(0, end) + line + text.slice(end);
}
