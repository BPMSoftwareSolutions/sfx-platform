// @ts-check
/**
 * SQL Studio's agent harness, shared by both places SQL opens. Each round is an ask-model run: the model is given the person's words (or the
 * statement the database refused, with the server's message) and what the harness found in the round before, and answers its turn: what it
 * thought, the tools it asks the harness for, and its reply, held to contracts/sql-draft.schema.json. The harness answers each tool (a
 * table's columns and keys from Object Explorer's reads; a probe that changes nothing, run on a session of the harness's own through
 * execute-estate-sql), describes each statement on the database without running it (describe-sql-statement, N-12), and checks the reply in
 * order: it holds its contract; it changes nothing; it binds on the database; it joins on declared keys; it reaches each column as declared;
 * it returns what it declares; and a repair changes only what the server named. What fails goes back into the same conversation as the
 * next round's given. The loop stops when a reply holds every check, or when a reply changes nothing. There is no cap on rounds. The
 * person does one thing at the end: use the statements that held, or apply the repair.
 *
 *   askOf(G, rounds)                     the ask-model request for the next round: the request, the given and every round before it
 *   turnOf(output)                       a round's turn from what its run answered: { thought, tools, reply, model, provider, seconds, tokens }
 *   checksOf(o)                          one reply's checks: [{ id, state: held | failed | skipped, found: [{ key, values }] }]
 *   namedIn(m)                           the names a server's 207 or 209 names
 *   diffOf(a, b)                         lines of b against a, each same, add or del
 *
 * Pure: the page (or a scene's replay) admits each run the harness names and folds its answer back in. The model's side is the model's;
 * nothing here is a recording, and nothing here runs SQL.
 *
 * Adopted from the run analysis design's js/sqlagent.js as the platform's own. Its departures: the design's model is a recording and its
 * checks run the statements on its own engine; here each round is a real ask-model run, binds, shape and lineage are what
 * describe-sql-statement answers, keys are the catalog's as Object Explorer reads them, and probes run through execute-estate-sql.
 */
import draft from './contracts/sql-draft.schema.json' with { type: 'json' };
import { joinsOf, pairsOf, resolveOf } from './sql-studio.js';

/** The reply's contract. */
export const DRAFT = draft;
/** The checks, in order; minimal only for a repair. */
export const CHECKS = /** @type {const} */ (['contract', 'readonly', 'binds', 'keys', 'lineage', 'shape', 'minimal']);

/** @param {string} s */
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
/** @param {string} s */
const lc = (s) => String(s ?? '').replace(/[[\]]/g, '').toLowerCase();

/** Where a value fails its schema: each a finding { key, values }. The subset contracts/sql-draft.schema.json keeps to. @param {any} s @param {any} v @param {string} [at] @returns {any[]} */
export function holdsTo(s, v, at = '') {
  /** @type {any[]} */
  const out = [];
  const where = at || '/';
  const kind = Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v;
  if (s.type && !(s.type === kind || (s.type === 'number' && kind === 'integer'))) return [{ key: 'type', values: { at: where, is: kind, want: s.type } }];
  if (s.const !== undefined && v !== s.const) out.push({ key: 'const', values: { at: where, want: String(s.const) } });
  if (s.enum && !s.enum.includes(v)) out.push({ key: 'enum', values: { at: where, want: s.enum.join(', ') } });
  if (typeof v === 'string') {
    if (s.minLength != null && v.length < s.minLength) out.push({ key: 'short', values: { at: where, n: s.minLength } });
    if (s.maxLength != null && v.length > s.maxLength) out.push({ key: 'long', values: { at: where, n: s.maxLength } });
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) out.push({ key: 'pattern', values: { at: where, want: s.pattern } });
  }
  if (Array.isArray(v)) {
    if (s.minItems != null && v.length < s.minItems) out.push({ key: 'few', values: { at: where, n: s.minItems } });
    if (s.items) v.forEach((x, i) => out.push(...holdsTo(s.items, x, `${at}/${i}`)));
  }
  if (kind === 'object') {
    for (const k of s.required ?? []) if (!(k in v)) out.push({ key: 'required', values: { at: where, name: k } });
    for (const [k, x] of Object.entries(v)) {
      if (s.properties?.[k]) out.push(...holdsTo(s.properties[k], x, `${at}/${k}`));
      else if (s.additionalProperties === false) out.push({ key: 'extra', values: { at: where, name: k } });
    }
  }
  return out;
}

/** The names a server's 207 (invalid column) or 209 (ambiguous column) names. @param {any} m */
export const namedIn = (m) => (m && (m.number === 207 || m.number === 209) ? [...String(m.text).matchAll(/'([^']+)'/g)].map((x) => x[1]) : []);

/**
 * A round's turn, from what its ask-model run answered: the turn itself, or a model's text holding it as JSON. Null when the answer holds none.
 * @param {any} output
 */
export function turnOf(output) {
  let o = output?.turn ?? output;
  if (o && typeof o.text === 'string' && !o.reply) { try { o = { ...o, ...JSON.parse(o.text) }; } catch { return null; } }
  if (!o || typeof o !== 'object' || !('reply' in o)) return null;
  return { thought: String(o.thought ?? ''), tools: Array.isArray(o.tools) ? o.tools : [], reply: o.reply, model: o.model ?? null, provider: o.provider ?? null, seconds: o.seconds ?? null, tokens: o.tokens ?? null };
}

/**
 * The ask-model request for the next round: what is asked (a composition from the person's words, or a repair of the statement the
 * database refused, with its message), the contract the reply is held to, the tools the harness answers, and every round before it, each
 * reply with what the harness found in it. @param {{ kind: string, request: string, error: any }} G @param {{ reply: any, found: any[] }[]} rounds
 */
export function askOf(G, rounds) {
  return {
    purpose: 'sql-agent', kind: G.kind, request: G.request, error: G.error ? { number: G.error.number ?? null, line: G.error.line ?? null, text: G.error.text } : null,
    contract: DRAFT, tools: ['columns', 'probe'], round: rounds.length + 1, before: rounds.map((r) => ({ reply: r.reply, found: r.found })),
  };
}

/** The columns a statement's select list returns: each its name and, where it is a column, its parts. @param {string} sql */
export function itemsOf(sql) {
  const s = String(sql);
  const m = /\bSELECT\b\s*(?:DISTINCT\s+)?(?:TOP\s*\(\s*\d+\s*\)\s*|TOP\s+\d+\s+)?/i.exec(s);
  if (!m) return [];
  let depth = 0, i = m.index + m[0].length, cur = '';
  /** @type {string[]} */
  const parts = [];
  for (; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (depth === 0 && /^\bFROM\b/i.test(s.slice(i)) && /\s/.test(s[i - 1] ?? ' ')) break;
    if (depth === 0 && ch === ',') { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  const name = '(?:\\[[^\\]]+\\]|[A-Za-z_][\\w]*)';
  return parts.map((p) => {
    const t = p.trim();
    const as = new RegExp(`^([\\s\\S]*?)\\s+(?:AS\\s+)?(${name})$`, 'i').exec(t);
    const expr = (as && !/^\s*$/.test(as[1]) ? as[1] : t).trim();
    const col = new RegExp(`^${name}(?:\\s*\\.\\s*${name}){0,3}$`).test(expr) ? expr.split(/\s*\.\s*/).map((x) => x.replace(/[[\]]/g, '')) : null;
    const alias = as && !/^\s*$/.test(as[1]) ? as[2].replace(/[[\]]/g, '') : null;
    return { name: alias ?? (col ? col[col.length - 1] : null), parts: col };
  });
}

/**
 * One reply's checks, in order, with what each found: { id, state: held | failed | skipped, found }. `described` is what
 * describe-sql-statement answered for each statement, in order (null where it has not answered, or refused); `objOf` the catalog as Object
 * Explorer reads it; `named` the names the server has named so far.
 * @param {{ kind: string, reply: any, given: { text: string }, described: any[], objOf: (name: string) => any, named: Set<string> }} o
 */
export function checksOf(o) {
  /** @type {any[]} */
  const out = [];
  const add = (/** @type {string} */ id, /** @type {any[]} */ found, skip = false) => { out.push({ id, state: skip ? 'skipped' : found.length ? 'failed' : 'held', found: skip ? [] : found }); };
  const contract = holdsTo(DRAFT, o.reply);
  add('contract', contract);
  const repair = o.kind === 'repair';
  if (contract.length) { for (const id of CHECKS.slice(1)) if (id !== 'minimal' || repair) add(id, [], true); return out; }
  const stmts = o.reply.statements;
  const d = o.described;
  // Changes nothing: the database says of each statement whether it writes.
  /** @type {any[]} */
  const ro = [];
  stmts.forEach((/** @type {any} */ s, /** @type {number} */ i) => { if (d[i]?.writes) ro.push({ key: 'writes', values: { n: i + 1, what: typeof d[i].writes === 'string' ? d[i].writes : (/^\s*(\w+)/.exec(s.sql)?.[1] ?? '').toUpperCase() } }); });
  add('readonly', ro);
  // Binds: the server's own message where it refuses a name.
  /** @type {any[]} */
  const binds = [];
  if (!ro.length) stmts.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    const e = d[i]?.error;
    if (e) binds.push({ key: 'server', values: { n: i + 1, msg: `Msg ${e.number}, Level ${e.level ?? 16}, State ${e.state ?? 1}, Line ${e.line ?? 1}\n${e.text}` }, number: e.number, text: e.text });
  });
  add('binds', binds, !!ro.length);
  // Keys: every column = column a join is on relates two columns by a key the catalog declares, and every join has one.
  /** @type {any[]} */
  const keys = [];
  const keyed = (/** @type {string} */ a, /** @type {string} */ b) => {
    const split = (/** @type {string} */ x) => { const i = x.lastIndexOf('.'); return [x.slice(0, i), x.slice(i + 1)]; };
    const one = (/** @type {string} */ x, /** @type {string} */ y) => {
      const [ta, ca] = split(x), [tb, cb] = split(y);
      return (o.objOf(ta)?.foreignKeys ?? []).some((/** @type {any} */ f) => lc(f.references) === lc(tb) && f.columns.some((/** @type {string} */ c, /** @type {number} */ k) => lc(c) === lc(ca) && lc(f.refColumns[k]) === lc(cb)));
    };
    return one(a, b) || one(b, a);
  };
  for (const s of stmts) {
    const J = joinsOf(s.sql);
    for (const j of J.slice(1)) {
      if (j.kind.includes('apply')) continue;
      const pairs = pairsOf(j.on);
      if (!pairs.length && j.kind !== 'cross') keys.push({ key: 'nokey', values: { table: j.table } });
      for (const [l, r] of pairs) {
        const a = resolveOf(J, l, o.objOf), b = resolveOf(J, r, o.objOf);
        if (a && b && !keyed(a, b)) keys.push({ key: 'unkeyed', values: { a, b } });
      }
    }
  }
  add('keys', keys);
  // Lineage: each column the reply says is a catalog column is that column, reached through the column the reply names.
  /** @type {any[]} */
  const lineage = [];
  stmts.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    const J = joinsOf(s.sql);
    const items = itemsOf(s.sql);
    const cols = (d[i]?.results ?? []).at(-1)?.columns ?? [];
    for (const x of s.returns) {
      if (!x.is) continue;
      const item = items.find((it) => lc(it.name ?? '') === lc(x.name));
      if (!item?.parts) continue;
      const said = cols.find((/** @type {any} */ c) => lc(c.name) === lc(x.name));
      const got = said?.sourceTable && said?.sourceColumn ? `${said.sourceTable}.${said.sourceColumn}` : resolveOf(J, item.parts, o.objOf);
      if (!got) continue;
      if (lc(got) !== lc(x.is)) { lineage.push({ key: 'isnot', values: { name: x.name, is: x.is, got } }); continue; }
      if (!x.through) continue;
      const table = got.slice(0, got.lastIndexOf('.'));
      const t = J.find((y) => item.parts.length === 2 && lc(y.alias) === lc(item.parts[0]) && lc(y.table) === lc(table)) ?? J.find((y) => lc(y.table) === lc(table));
      if (!t || t.kind === 'from') continue;
      const on = pairsOf(t.on).flatMap(([l, r]) => [resolveOf(J, l, o.objOf), resolveOf(J, r, o.objOf)]).filter((c) => c && !lc(c).startsWith(`${lc(table)}.`));
      if (!on.some((c) => lc(/** @type {string} */ (c)) === lc(x.through))) lineage.push({ key: 'through', values: { name: x.name, through: x.through, table, got: on.join(', ') || '—' } });
    }
  });
  add('lineage', lineage);
  // Shape: the columns the database says each statement returns, against the columns the reply declares.
  /** @type {any[]} */
  const shape = [];
  stmts.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    if (!d[i] || d[i].error) return;
    const got = ((d[i].results ?? []).at(-1)?.columns ?? []).map((/** @type {any} */ c) => c.name ?? c);
    const want = s.returns.map((/** @type {any} */ x) => x.name);
    if (got.map(lc).join('|') !== want.map(lc).join('|')) shape.push({ key: 'shape', values: { n: i + 1, got, want } });
  });
  add('shape', shape, !shape.length && (ro.length > 0 || stmts.some((/** @type {any} */ _, /** @type {number} */ i) => !d[i] || d[i].error)));
  // Minimal: a repair qualifies the names the server named, and changes nothing else.
  if (repair) {
    const names = [...o.named];
    const strip = (/** @type {string} */ t) => norm(names.reduce((acc, n) => acc.replace(new RegExp(`(?:\\[?\\w+\\]?\\s*\\.\\s*)+(?=\\[?${n}\\]?\\b)`, 'gi'), ''), t));
    const same = strip(stmts.map((/** @type {any} */ s) => s.sql).join('\n')) === strip(o.given.text);
    add('minimal', same ? [] : [{ key: 'more', values: { names: names.join(', ') } }]);
  }
  return out;
}

/** Lines of b against a: each { text, mark: same | add | del }. A longest common run, line by line. @param {string} a @param {string} b */
export function diffOf(a, b) {
  const x = String(a ?? '').split('\n'), y = String(b ?? '').split('\n');
  const L = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i -= 1) for (let j = y.length - 1; j >= 0; j -= 1) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  /** @type {{ text: string, mark: string }[]} */
  const out = [];
  let i = 0, j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { out.push({ text: y[j], mark: 'same' }); i += 1; j += 1; }
    else if (j < y.length && (i >= x.length || L[i][j + 1] >= L[i + 1][j])) { out.push({ text: y[j], mark: 'add' }); j += 1; }
    else { out.push({ text: x[i], mark: 'del' }); i += 1; }
  }
  return out;
}
