// @ts-check
/**
 * SQL, the way SSMS works it: one click from anywhere opens it; Object Explorer on the left (each database, its folders by kind, every object,
 * filtered as you type); click an object and its whole source is open in a tab, scripted to change; type; F5 executes what is open, or what
 * is selected. Any statement runs, batch by batch between GO lines, with nothing to stage and no preflight to press: each object it changes is
 * installed, read back by its digest and kept in the record, and the Messages pane says so. Results, Messages and the object's History sit
 * under the editor. Every word is surface.json `sql`, every size look.json `sql`, every pattern, folder and keyword kinds.json `sql`. Pure:
 * the page renders it, and the scene replays play every scene through it.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/sql.js, at the revision the adoption
 * commit names) as the platform's own, drawn by the workbench's engine. Its departures:
 *   - Object Explorer draws a database whose inventory read (read-estate-sql-inventory) has not answered as that absence, its command, the
 *     code it answered and why, never as empty folders; History says so where the record's read has not answered.
 *   - An object whose source read (read-estate-sql-object) did not answer keeps its tab unread, saying why, never an empty editor.
 *   - F5 is execute-estate-sql, admitted by the page on the person's word with what the tab holds split into its batches (execRequestOf), and
 *     its answer folded in through the same model (js/engineering.js applyChange): SQL Server's messages, a SELECT's rows and every object a
 *     batch changed, read back by its digest and recorded. A command not published says so on its message, with what the backend must add,
 *     and nothing changes. Record what's installed is record-estate-sql-object, the same way.
 *   - Without a run's answer, executing is the design's simulation, which only the scene replays use; the page never does.
 */
import { esc } from '../../workbench/js/draw.js';
import { fill as fillWords } from '../../workbench/js/model.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { sha256 } from './sha256.js';
import { commandOf } from './engineering-of.js';
import { applyChange, changeOf, historyOf, linksOf, objectOf, objectsOf, preflightOf, recordOf, runByOf, schemasOf, sourceOf, stageChange, statementsOf, clockOf, runIdOf } from './engineering.js';

/** The surface's words filled, a counted word in its form for the count. @param {any} s @param {any} v */
const fill = (s, v) => fillWords(String(s).replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, many) => (v?.[k] == null ? m : Number(v[k]) === 1 ? one : many)), v);
/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/** A digest's first twelve hex characters. @param {string | null | undefined} d */
const dig = (d) => (d ? String(d).replace(/^sha256:/, '').slice(0, 12) : '—');
/** @param {string | null | undefined} t */
const when = (t) => (t ? String(t).replace('T', ' ').slice(0, 16) : '—');
/** @param {number} n */
const num = (n) => Number(n ?? 0).toLocaleString('en-US');
/** A name without its brackets. @param {string} s */
const bare = (s) => String(s ?? '').replace(/^\[|\]$/g, '');

/** The command F5 admits. */
export const EXECUTE = 'execute-estate-sql';

/** Where SQL starts: nothing open, each database's node open. @param {any} D */
export const sqlOf = (D) => ({ tabs: [], at: null, open: D.engineering.databases.map((/** @type {any} */ d) => `db:${d.id}`), shut: [], pane: 'messages', n: 0, was: {} });

/** The databases, each with its area, word and glyph. @param {any} D */
const dbsOf = (D) => D.engineering.databases.map((/** @type {any} */ d) => {
  const area = D.kinds.areas.order.find((/** @type {string} */ id) => D.kinds.areas[id]?.kind === 'sql' && D.kinds.areas[id].database === d.id);
  const a = area ? D.kinds.areas[area] : null;
  return { id: d.id, name: d.name, area, word: a?.word ?? d.name, glyph: a?.glyph ?? 'database' };
});

/** The absence a database's inventory is drawn as, where its read has not answered 200; else null. @param {any} D @param {string | undefined} area */
const unreadDbOf = (D, area) => (area ? D.engineering.unread?.[area] ?? null : null);

/** The active tab, or null. @param {any} S */
export const tabOf = (S) => S.Q.tabs.find((/** @type {any} */ t) => t.id === S.Q.at) ?? null;

/** An object's source scripted to change, as SSMS's Modify scripts it: a plain CREATE becomes CREATE OR ALTER. @param {any} D @param {string} text */
export const scriptOf = (D, text) => String(text ?? '').replace(new RegExp(D.kinds.sql.statements.modify, 'i'), (m, lead, kind) => `${lead}CREATE OR ALTER ${kind}`);

/** The text a tab opens with for an object: its source scripted to change, a table's top rows, or null while it is read. @param {any} S @param {any} D @param {any} o */
function openTextOf(S, D, o) {
  if (o.type === 'U') return fill(D.kinds.sql.table, { schema: o.sch, name: o.name });
  const src = sourceOf(S, D, o.key);
  return src == null ? null : scriptOf(D, src);
}

/** A new tab, made active. @param {any} S @param {any} t */
const withTab = (S, t) => ({ ...S, view: 'sql', Q: { ...S.Q, n: S.Q.n + 1, tabs: [...S.Q.tabs, { id: `q${S.Q.n + 1}`, out: null, ...t }], at: `q${S.Q.n + 1}` } });

/** Replace a tab. @param {any} S @param {string} id @param {any} v */
const setTab = (S, id, v) => ({ ...S, Q: { ...S.Q, tabs: S.Q.tabs.map((/** @type {any} */ t) => (t.id === id ? { ...t, ...v } : t)) } });

// ------------------------------------------------------------------ executing

/** A text's batches, split at its GO lines as SSMS splits them, each with something to run. @param {any} D @param {string} text */
export const batchesOf = (D, text) => String(text).split(new RegExp(D.kinds.sql.statements.go, 'im')).map((b) => b.replace(/^\n+/, '')).filter((b) => statementsOf(b).trim());

/** What F5 runs: the tab's text, or what is selected in it. @param {any} S @param {{ from?: number, to?: number }} c */
const ranTextOf = (S, c) => { const whole = String(tabOf(S)?.text ?? ''); return c.from != null && c.to != null && c.to > c.from ? whole.slice(c.from, c.to) : whole; };

/**
 * The command F5 admits and its request: the database the tab runs on and what it runs, in its batches; null where there is nothing to run.
 * @param {any} S @param {any} D @param {{ from?: number, to?: number }} [c] @returns {{ command: string, request: { database: string, batches: string[] } } | null}
 */
export function execRequestOf(S, D, c = {}) {
  const tab = tabOf(S);
  if (!tab || tab.text == null) return null;
  const batches = batchesOf(D, ranTextOf(S, c));
  return batches.length ? { command: EXECUTE, request: { database: tab.db, batches } } : null;
}

/**
 * A batch's kind and what it names, by kinds.json `sql.statements`, with its comments and literals left out. @param {any} D @param {string} batch
 * @returns {{ kind: string, verb?: string, objKind?: string, full?: string, col?: any, view?: string | null, word: string }}
 */
export function batchOf(D, batch) {
  const P = D.kinds.sql.statements, st = statementsOf(batch);
  let m = new RegExp(P.module, 'i').exec(st);
  if (m) return { kind: 'module', verb: m[1].replace(/\s+/g, ' ').trim().toUpperCase(), objKind: m[2].toUpperCase().replace(/^PROC$/, 'PROCEDURE'), full: `${bare(m[3])}.${bare(m[4])}`, word: `${m[1].replace(/\s+/g, ' ').trim().toUpperCase()} ${m[2].toUpperCase()}` };
  m = new RegExp(P.drop, 'i').exec(st);
  if (m) return { kind: 'drop', objKind: m[1].toUpperCase().replace(/^PROC$/, 'PROCEDURE'), full: `${bare(m[3])}.${bare(m[4])}`, verb: m[2] ? 'IF EXISTS' : '', word: `DROP ${m[1].toUpperCase()}` };
  m = new RegExp(P.addColumn, 'i').exec(st);
  if (m) return { kind: 'column', full: `${bare(m[1])}.${bare(m[2])}`, col: { name: bare(m[3]), type: m[4], nullable: !/NOT\s+NULL/i.test(m[5] ?? '') }, word: 'ALTER TABLE' };
  m = new RegExp(P.createTable, 'i').exec(st);
  if (m) return { kind: 'table', full: `${bare(m[1])}.${bare(m[2])}`, word: 'CREATE TABLE' };
  m = new RegExp(P.select, 'i').exec(st);
  if (m) { const v = Object.keys(D.kinds.sql.views).find((k) => new RegExp(`\\b${k.replace('.', '\\.')}\\b`, 'i').test(st)); return { kind: 'select', view: v ?? null, word: 'SELECT' }; }
  const first = (/^\s*([A-Za-z]+(?:\s+[A-Za-z]+)?)/.exec(st)?.[1] ?? '').toUpperCase();
  return { kind: 'other', word: first || '—' };
}

/** The kind of a new module's object, from what it says it returns. @param {any} D @param {string} objKind @param {string} text */
function typeOfNew(D, objKind, text) {
  const T = D.kinds.sql.types;
  if (objKind !== 'FUNCTION') return T[objKind];
  const st = statementsOf(text);
  return new RegExp(T.returns.table, 'i').test(st) ? 'TF' : new RegExp(T.returns.inline, 'i').test(st) ? 'IF' : 'FN';
}

/** The rows a catalog view answers from what the design holds of the database: the simulation's only. @param {any} S @param {any} D @param {string} db @param {string} view @param {string} text */
function rowsOf(S, D, db, view, text) {
  const V = D.kinds.sql, st = statementsOf(text.replace(/N?'((?:[^']|'')*)'/g, (m, s) => `'${s}'`));
  const only = V.views[view];
  const like = new RegExp(V.statements.like, 'i').exec(text);
  const top = Number(new RegExp(V.statements.top, 'i').exec(st)?.[1] ?? 0);
  const re = like ? new RegExp(`^${like[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')}$`, 'i') : null;
  let rows = objectsOf(S, D, db).filter((o) => o.state !== 'retired' && (!only || o.type === only) && (!re || re.test(like?.[1].toLowerCase().includes('schema') ? o.sch : o.name)));
  rows = rows.sort((a, b) => a.full.localeCompare(b.full));
  if (top) rows = rows.slice(0, top);
  return { cols: V.columns, rows: rows.map((o) => [o.sch, o.name, o.type, D.kinds.areas.objectTypes[o.type]?.word ?? o.type, when(o.modified)]) };
}

/**
 * The design's simulation of a run, for the scene replays only: each batch run in turn, each object it changes installed, read back by its
 * digest and recorded, as SSMS would show it.
 * @param {any} S @param {any} D @param {any} tab @param {string[]} batches
 */
function simulated(S, D, tab, batches) {
  const W = D.surface.sql.msg, Nd = D.kinds.areas.needs, Q = D.checks.sql;
  /** @type {{ sev: string, text: string, need?: string }[]} */
  const msgs = [];
  /** @type {{ cols: string[], rows: string[][] }[]} */
  const grids = [];
  let X = S, wasOf = { ...S.Q.was };
  const db = tab.db;
  for (const batch of batches) {
    const b = batchOf(D, batch);
    const area = db === 'identity' ? 'identity' : 'sql';
    const key = b.full ? `${db}:${b.full}` : null;
    const o = key ? objectOf(X, D, key) : null;
    const live = o && o.state !== 'retired' ? o : null;
    const go = (/** @type {any} */ v) => {
      const ch = { ...changeOf(X, D, { area, ...v }), exec: true };
      const pre = preflightOf(X, D, ch);
      const staged = stageChange(X, { ...ch, pre });
      const before = recordOf(X, D).length;
      const r = applyChange(staged, D, ch.id);
      const added = recordOf(r.S, D).slice(before);
      for (const e of added) if (ch.was != null) wasOf = { ...wasOf, [e[0]]: { key: ch.key, source: ch.was } };
      X = r.S;
      return r.receipt;
    };
    for (const t of Q.tokens) if (new RegExp(t.pattern, 'i').test(statementsOf(batch))) msgs.push({ sev: 'need', text: fill(W.token, { what: t.word, code: Q.codes.token }), need: 'sql-any' });
    if (statementsOf(batch).split(/;\s*\S/).length > 1 && b.kind !== 'module') msgs.push({ sev: 'need', text: W.several, need: 'sql-any' });
    if (b.kind === 'module') {
      const plain = b.verb === 'CREATE', alter = b.verb === 'ALTER';
      if (plain && live) { msgs.push({ sev: 'error', text: fill(W.exists, { full: b.full }) }); continue; }
      if (alter && !live) { msgs.push({ sev: 'error', text: fill(W.missing, { full: b.full }) }); continue; }
      const r = live ? go({ verb: 'revise', key, text: batch }) : go({ verb: 'create', db, full: b.full, type: typeOfNew(D, b.objKind ?? '', batch), text: batch });
      if (!live) msgs.push({ sev: 'need', text: Nd['sql-create'].what, need: 'sql-create' });
      msgs.push({ sev: 'ok', text: fill(live ? W.revised : W.created, { verb: b.word, full: b.full, read: dig(r?.read), run: String(r?.run ?? '').slice(0, 8) }) });
    } else if (b.kind === 'drop') {
      if (!live) { msgs.push({ sev: b.verb ? 'ok' : 'error', text: b.verb ? W.done : fill(W.dropMissing, { kind: b.objKind, full: b.full }) }); continue; }
      const r = go({ verb: 'drop', key });
      msgs.push({ sev: 'need', text: Nd['sql-drop'].what, need: 'sql-drop' }, { sev: 'ok', text: fill(W.dropped, { verb: b.word, full: b.full, run: String(r?.run ?? '').slice(0, 8) }) });
    } else if (b.kind === 'column') {
      if (!live) { msgs.push({ sev: 'error', text: fill(W.missing, { full: b.full }) }); continue; }
      const r = go({ verb: 'add-column', key, column: b.col });
      msgs.push({ sev: 'need', text: Nd['sql-table'].what, need: 'sql-table' }, { sev: 'ok', text: fill(W.column, { full: b.full, col: b.col.name, run: String(r?.run ?? '').slice(0, 8) }) });
    } else if (b.kind === 'table') {
      if (live) { msgs.push({ sev: 'error', text: fill(W.exists, { full: b.full }) }); continue; }
      const r = go({ verb: 'create', db, full: b.full, type: 'U', text: batch });
      msgs.push({ sev: 'need', text: Nd['sql-create'].what, need: 'sql-create' }, { sev: 'ok', text: fill(W.created, { verb: b.word, full: b.full, read: dig(r?.read), run: String(r?.run ?? '').slice(0, 8) }) });
    } else if (b.kind === 'select' && b.view) {
      const g = rowsOf(X, D, db, b.view, batch);
      grids.push(g);
      msgs.push({ sev: 'ok', text: fill(W.rows, { n: g.rows.length }) });
    } else {
      // Any other statement runs as written and is kept in the record: what the design can't answer is the need beside it.
      const at = clockOf(D, X.X.n + 1), run = runIdOf(`batch|${db}|${sha256(batch)}|${at}`);
      if (b.kind !== 'select' && db === 'estate') X = { ...X, X: { ...X.X, n: X.X.n + 1, record: [...X.X.record, [runIdOf(`change|${db}|${sha256(batch)}|${at}`), at, 'engineering-change', 'commit', 'COMMITTED', 'run', fill(W.recordNote, { word: b.word, run }), []]] } };
      else X = { ...X, X: { ...X.X, n: X.X.n + 1 } };
      msgs.push({ sev: 'need', text: fill(b.kind === 'select' ? W.noRows : W.ran, { verb: b.word, run: run.slice(0, 8) }), need: 'sql-any' });
    }
  }
  if (!batches.length) msgs.push({ sev: 'ok', text: W.nothing });
  msgs.push({ sev: 'time', text: fill(W.time, { at: when(clockOf(D, X.X.n)) }) });
  return { S: X, msgs, grids, was: wasOf, ran: true };
}

/** The model's verb for what a batch did to an object, as execute-estate-sql answers it. */
const VERBS = Object.freeze({ created: 'create', altered: 'revise', dropped: 'drop', 'column-added': 'add-column' });

/**
 * A run of execute-estate-sql folded in: SQL Server's messages and a SELECT's rows as each batch answered them, and every object a batch changed
 * installed at the digest it was read back with and recorded, through the model's applyChange. A run that did not answer says why, and nothing
 * changes: not published yet (with what the backend must add), or not run, with its code.
 * @param {any} S @param {any} D @param {any} tab @param {string[]} batches the request's @param {{ ok: boolean, run: string | null, at: string, code?: string | null, absent?: boolean, answer?: any }} ran
 */
function answered(S, D, tab, batches, ran) {
  const W = D.surface.sql.msg;
  /** @type {{ sev: string, text: string, need?: string }[]} */
  const msgs = [];
  /** @type {{ cols: string[], rows: string[][] }[]} */
  const grids = [];
  let X = S, wasOf = { ...S.Q.was };
  const a = ran.answer;
  if (!ran.ok || !a) {
    if (ran.absent) msgs.push({ sev: 'need', text: fill(W.notYet, { command: EXECUTE, why: commandOf(D, EXECUTE)?.why ?? '' }), need: 'sql-any' });
    else if (a?.status === 'REFUSED') msgs.push({ sev: 'error', text: fill(W.refused, { full: tab.title, code: a.code ?? ran.code ?? '' }) });
    else msgs.push({ sev: 'error', text: fill(W.failed, { command: EXECUTE, code: ran.code ?? '' }) });
    msgs.push({ sev: 'time', text: fill(W.time, { at: when(ran.at) }) });
    return { S, msgs, grids, was: wasOf, ran: false };
  }
  const db = a.database ?? tab.db, area = db === 'identity' ? 'identity' : 'sql';
  const run = String(ran.run ?? '').slice(0, 8);
  for (const b of a.batches ?? []) {
    const batch = batches[b.index] ?? '', said = batchOf(D, batch);
    for (const m of b.messages ?? []) msgs.push({ sev: m.severity === 'error' ? 'error' : 'ok', text: m.text });
    for (const g of b.results ?? []) {
      grids.push({ cols: g.columns, rows: g.rows.map((/** @type {any[]} */ r) => r.map((v) => (v == null ? 'NULL' : String(v)))) });
      msgs.push({ sev: 'ok', text: fill(W.rows, { n: g.rows.length }) });
    }
    for (const c of b.changes ?? []) {
      const key = `${db}:${c.object}`, o = objectOf(X, D, key);
      const verb = /** @type {Record<string, string>} */ (VERBS)[c.verb] ?? 'revise';
      // An object the inventory does not hold yet is installed as made; a drop of one it does not hold changes nothing it draws.
      const v = verb === 'create' || (!o && verb !== 'drop') ? { verb: 'create', db, full: c.object, type: c.type, text: batch } : verb === 'drop' ? { verb, key } : verb === 'add-column' ? { verb, key, column: said.col ?? null } : { verb, key, text: batch };
      if (verb === 'drop' && !o) { msgs.push({ sev: 'ok', text: fill(W.dropped, { verb: said.word, full: c.object, run }) }); continue; }
      const ch = { ...changeOf(X, D, { area, ...v }), exec: true };
      const before = recordOf(X, D).length;
      const r = applyChange(stageChange(X, ch), D, ch.id, { ok: true, run: /** @type {string} */ (ran.run), at: ran.at, answer: { before: c.before, after: c.after, changeId: c.changeId, digest: c.after } });
      for (const e of recordOf(r.S, D).slice(before)) if (ch.was != null) wasOf = { ...wasOf, [e[0]]: { key: ch.key, source: ch.was } };
      X = r.S;
      const word = v.verb === 'create' ? W.created : v.verb === 'drop' ? W.dropped : v.verb === 'add-column' ? W.column : W.revised;
      msgs.push({ sev: 'ok', text: fill(word, { verb: said.word, full: c.object, col: said.col?.name ?? '', read: dig(c.after), run }) });
    }
  }
  if (!(a.batches ?? []).length) msgs.push({ sev: 'ok', text: W.nothing });
  msgs.push({ sev: 'time', text: fill(W.time, { at: when(a.completedAt ?? ran.at) }) });
  return { S: X, msgs, grids, was: wasOf, ran: true };
}

/**
 * Execute a tab's text, or the part of it selected. Given `ran`, the answer of the execute-estate-sql run the page admitted for it (js/
 * engineering-runs.js ranOf), folded in, with the tab it ran from, its text then and the batches it sent; else the design's simulation, for
 * the scene replays only. Returns the next state.
 * @param {any} S @param {any} D @param {{ from?: number, to?: number, ran?: any, tabId?: string, whole?: string, batches?: string[] }} c
 */
export function execute(S, D, c) {
  const tab = (c.tabId ? S.Q.tabs.find((/** @type {any} */ t) => t.id === c.tabId) : null) ?? tabOf(S);
  if (!tab || tab.text == null) return S;
  const whole = c.whole ?? String(tab.text), part = c.from != null && c.to != null && c.to > c.from;
  const batches = c.batches ?? batchesOf(D, part ? whole.slice(/** @type {number} */ (c.from), c.to) : whole);
  const r = c.ran ? answered(S, D, tab, batches, c.ran) : simulated(S, D, tab, batches);
  const mineNow = tab.key ? objectOf(r.S, D, tab.key) : null;
  const out = { msgs: r.msgs, grids: r.grids, n: (tab.out?.n ?? 0) + 1 };
  // What ran is no longer a change in the tab; what did not run still is.
  const next = setTab({ ...r.S, Q: { ...r.S.Q, was: r.was } }, tab.id, { out, was: part || !r.ran ? tab.was : whole, base: mineNow?.digest ?? tab.base });
  return { ...next, Q: { ...next.Q, pane: r.grids.length ? 'results' : 'messages' }, toast: null };
}

/**
 * Record what is installed of an object changed outside the record. Given `ran`, the answer of the record-estate-sql-object run the page
 * admitted; else the design's simulation. @param {any} S @param {any} D @param {string} key @param {any} [ran]
 */
function recordInstalled(S, D, key, ran) {
  const o = objectOf(S, D, key);
  if (!o) return S;
  const W = D.surface.sql.msg, tab = S.Q.tabs.find((/** @type {any} */ t) => t.key === key);
  const ch = changeOf(S, D, { area: o.db === 'identity' ? 'identity' : 'sql', verb: 'record', key });
  const said = (/** @type {any} */ X, /** @type {any} */ msg) => { const next = tab ? setTab(X, tab.id, { out: { msgs: [msg], grids: [], n: (tab.out?.n ?? 0) + 1 } }) : X; return { ...next, Q: { ...next.Q, pane: 'messages' } }; };
  if (ran && !ran.ok && !ran.answer) return said(S, ran.absent ? { sev: 'need', text: fill(W.notYet, { command: 'record-estate-sql-object', why: commandOf(D, 'record-estate-sql-object')?.why ?? '' }) } : { sev: 'error', text: fill(W.failed, { command: 'record-estate-sql-object', code: ran.code ?? '' }) });
  const r = applyChange(stageChange(S, ch), D, ch.id, ran ?? null);
  if (!r.receipt?.ok) return said(S, { sev: 'error', text: fill(W.refused, { full: o.full, code: r.receipt?.code ?? '' }) });
  return said(r.S, { sev: 'ok', text: fill(W.recorded, { full: o.full, read: dig(r.receipt?.read) }) });
}

// ------------------------------------------------------------------ the one step for SQL's commands

/**
 * SQL's commands: open it, open or close a node, an object or a tab, a new query, execute, a pane, the database a tab runs on, record what's
 * installed, open what an object was, and what is typed. Returns the next state, or null when the command is not one of SQL's.
 * @param {any} S the state before (toast cleared, counted) @param {any} c @param {any} D
 */
export function sqlStep(S, c, D) {
  const K = D.kinds.sql;
  if (c.area && D.kinds.areas[c.area]?.kind === 'sql') return sqlStep(S, { sql: D.kinds.areas[c.area].database }, D);
  if (c.sql) {
    const db = typeof c.sql === 'string' ? c.sql : null;
    const open = db ? [...new Set([...S.Q.open, `db:${db}`])] : S.Q.open;
    const T = { ...S, view: 'sql', sel: null, editor: null, panel: null, Q: { ...S.Q, open, shut: S.Q.shut.filter((/** @type {string} */ n) => n !== `db:${db}`) } };
    return T.Q.tabs.length ? T : withTab(T, { key: null, db: db ?? D.engineering.databases[0].id, title: fill(D.surface.sql.untitled, { n: 1 }), text: '', was: '' });
  }
  if (c.loaded) {
    const k = c.loaded.key;
    const T = { ...S, X: { ...S.X, src: { ...S.X.src, [k]: c.loaded } } };
    const o = objectOf(T, D, k);
    // A source that could not be read keeps its tab unread, saying why: never an empty editor that looks read.
    if (c.loaded.error || !o) return T;
    return { ...T, Q: { ...T.Q, tabs: T.Q.tabs.map((/** @type {any} */ t) => (t.key === k && t.text == null ? { ...t, text: openTextOf(T, D, o), was: openTextOf(T, D, o), base: o.digest } : t)) } };
  }
  if (S.view !== 'sql') return null;
  if (c.node) {
    const isOpen = nodeOpen(S, D, c.node);
    return { ...S, Q: { ...S.Q, open: isOpen ? S.Q.open.filter((/** @type {string} */ n) => n !== c.node) : [...S.Q.open, c.node], shut: isOpen ? [...S.Q.shut, c.node] : S.Q.shut.filter((/** @type {string} */ n) => n !== c.node) } };
  }
  if (c.obj) {
    const had = S.Q.tabs.find((/** @type {any} */ t) => t.key === c.obj && !t.asWas);
    if (had) return { ...S, Q: { ...S.Q, at: had.id } };
    const o = objectOf(S, D, c.obj);
    if (!o) return S;
    const text = openTextOf(S, D, o);
    return withTab(S, { key: o.key, db: o.db, title: o.full, text, was: text, base: o.digest });
  }
  if (c.newq) {
    const f = c.folder ? K.folders.find((/** @type {any} */ x) => x.id === c.folder) : null;
    const type = f?.types.find((/** @type {string} */ t) => D.kinds.areas.newSql[t]);
    const text = type ? fill(D.kinds.areas.newSql[type], { schema: schemasOf(S, D, c.newq)[0]?.sch ?? 'dbo', name: f.newName }) : '';
    return withTab(S, { key: null, db: c.newq, title: type ? fill(D.surface.sql.newTitle, { word: D.kinds.areas.objectTypes[type].word }) : fill(D.surface.sql.untitled, { n: S.Q.tabs.filter((/** @type {any} */ t) => !t.key).length + 1 }), text, was: '' });
  }
  if (c.tab) return { ...S, Q: { ...S.Q, at: c.tab } };
  if (c.close) {
    const i = S.Q.tabs.findIndex((/** @type {any} */ t) => t.id === c.close);
    const tabs = S.Q.tabs.filter((/** @type {any} */ t) => t.id !== c.close);
    return { ...S, Q: { ...S.Q, tabs, at: S.Q.at === c.close ? tabs[Math.min(i, tabs.length - 1)]?.id ?? null : S.Q.at } };
  }
  if (c.pane) return { ...S, Q: { ...S.Q, pane: c.pane } };
  if (c.usedb) { const t = tabOf(S); return t && !t.key ? setTab(S, t.id, { db: c.usedb }) : S; }
  if (c.exec) return execute(S, D, c);
  if (c.recordNow) return recordInstalled(S, D, c.recordNow, c.ran);
  if (c.asWas) {
    const w = S.Q.was[c.asWas];
    const o = w ? objectOf(S, D, w.key) : null;
    if (!o) return S;
    const text = scriptOf(D, w.source);
    return withTab(S, { key: o.key, db: o.db, title: fill(D.surface.sql.asWasTitle, { full: o.full }), text, was: '', asWas: c.asWas });
  }
  if (c.replace) {
    const t = tabOf(S), find = String(S.form.find ?? '');
    if (!t || !find) return S;
    const n = String(t.text ?? '').split(find).length - 1;
    if (!n) return { ...S, toast: fill(D.surface.sql.notFound, { find }) };
    return { ...setTab(S, t.id, { text: String(t.text).split(find).join(String(S.form.with ?? '')) }), toast: fill(D.surface.sql.replaced, { n }) };
  }
  if (c.form) {
    const { sql, ...rest } = c.form;
    let T = { ...S, form: { ...S.form, ...rest } };
    if (sql !== undefined) { const t = tabOf(T); if (t && t.text != null) T = setTab(T, t.id, { text: sql }); }
    return T;
  }
  if (c.up) return S.form.filter ? { ...S, form: { ...S.form, filter: '' } } : S;
  return null;
}

// ------------------------------------------------------------------ drawing

/** Whether a node of Object Explorer is open: as the person left it, else a database, and a folder small enough to read at a glance. @param {any} S @param {any} D @param {string} id */
function nodeOpen(S, D, id) {
  if (S.Q.open.includes(id)) return true;
  if (S.Q.shut.includes(id)) return false;
  if (id.startsWith('db:')) return true;
  const [, db, folder] = id.split(':');
  const f = D.kinds.sql.folders.find((/** @type {any} */ x) => x.id === folder);
  return !!f && objectsOf(S, D, db).filter((o) => f.types.includes(o.type) && o.state !== 'retired').length <= D.look.sql.openUnder;
}

/** T-SQL, highlighted line by line: keywords, strings, comments, numbers, variables, names in brackets. @param {any} D @param {string} text */
export function highlight(D, text) {
  const kw = new Set(D.kinds.sql.keywords.map((/** @type {string} */ k) => k.toUpperCase()));
  const re = /(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|(N?'(?:[^']|'')*'?)|(@@?\w+)|(\[[^\]\n]*\]?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w#$]*)|([^]?)/g;
  /** @type {string[][]} */
  const lines = [[]];
  /** @param {string} s @param {string} cls */
  const put = (s, cls) => s.split('\n').forEach((p, i) => { if (i) lines.push([]); if (p) lines[lines.length - 1].push(cls ? `<span class="${cls}">${esc(p)}</span>` : esc(p)); });
  for (const m of String(text).matchAll(re)) {
    if (!m[0]) break;
    if (m[1]) put(m[1], 'c'); else if (m[2]) put(m[2], 's'); else if (m[3]) put(m[3], 'v'); else if (m[4]) put(m[4], 'b'); else if (m[5]) put(m[5], 'n');
    else if (m[6]) put(m[6], kw.has(m[6].toUpperCase()) ? 'k' : ''); else put(m[0], '');
  }
  return lines.map((l, i) => `<span class="l"><i>${i + 1}</i>${l.join('')}</span>`).join('');
}

/** Object Explorer: the filter, each database, its folders by kind, every object; a database not read, as that. @param {any} S @param {any} D */
function explorerOf(S, D) {
  const W = D.surface.sql, Wa = D.surface.engineering.absent, K = D.kinds.sql, T = D.kinds.areas.objectTypes;
  const q = String(S.form.filter ?? '').trim().toLowerCase();
  const open = tabOf(S)?.key;
  let marked = false;
  const dbs = dbsOf(D).map((d) => {
    const u = unreadDbOf(D, d.area);
    const objs = objectsOf(S, D, d.id).filter((o) => o.state !== 'retired');
    const dbOpen = q ? true : nodeOpen(S, D, `db:${d.id}`);
    const folders = u ? '' : K.folders.map((/** @type {any} */ f) => {
      const all = objs.filter((o) => f.types.includes(o.type));
      const list = (q ? all.filter((o) => o.full.toLowerCase().includes(q)) : all).sort((a, b) => a.full.localeCompare(b.full));
      if (q && !list.length) return '';
      const id = `folder:${d.id}:${f.id}`, isOpen = q ? true : nodeOpen(S, D, id);
      const type = f.types.find((/** @type {string} */ t) => D.kinds.areas.newSql[t]);
      const head = `<div class="sx-row sx-folder">${btn(`node:${d.id}:${f.id}`, { node: id }, `${icon(isOpen ? 'chev-down' : 'chev-right', 'sx-tw')}${icon('folder')}<span>${esc(f.word)}</span><small>${num(q ? list.length : all.length)}</small>`, 'sx-node')}${type ? btn(`new:${d.id}:${f.id}`, { newq: d.id, folder: f.id }, `${icon('plus')}<span class="sr">${esc(fill(W.newIn, { word: T[type].word, db: d.name }))}</span>`, 'sx-add', false) : ''}</div>`;
      const rows = isOpen ? list.map((o) => {
        const t = `obj:${o.key}`, mark = q && !marked ? ' data-first="1"' : '';
        if (q) marked = true;
        return `<button type="button" class="sx-row sx-obj${o.key === open ? ' on' : ''}${o.drift ? ' drift' : ''}${o.state ? ` st-${o.state}` : ''}" data-t="${esc(t)}" data-cmd="${cmd({ obj: o.key })}"${mark}>${icon(T[o.type]?.glyph ?? 'cube', `tone-${T[o.type]?.tone ?? 'plain'}`)}<span>${esc(o.full)}</span>${o.drift ? `<i class="sx-flag">${icon('stale')}</i>` : ''}${o.state === 'created' || o.state === 'revised' ? `<i class="sx-flag ok">${icon('check')}</i>` : ''}</button>`;
      }).join('') : '';
      return `${head}${rows ? `<div class="sx-kids">${rows}</div>` : ''}`;
    }).join('');
    // A database whose inventory has not answered: that, its command, the code it answered and why; never empty folders.
    const absent = u ? `<p class="sx-none sx-absent${u.reading ? '' : ' warn'}" data-t="absent:${esc(d.id)}">${icon(u.reading ? 'hourglass' : Wa.glyph)}<span>${esc(u.reading ? fill(Wa.reading, u) : `${fill(Wa.short, u)}. ${fill(Wa.canvas, u)}`)}</span></p>` : '';
    return `<div class="sx-row sx-db">${btn(`node:${d.id}`, { node: `db:${d.id}` }, `${icon(dbOpen ? 'chev-down' : 'chev-right', 'sx-tw')}${icon(d.glyph)}<span>${esc(d.name)}</span><small>${esc(d.word)}</small>`, 'sx-node')}</div>${dbOpen ? `<div class="sx-kids">${absent || folders || `<p class="sx-none">${esc(W.none)}</p>`}</div>` : ''}`;
  }).join('');
  return `<aside class="sx-explorer" aria-label="${esc(W.explorer)}"><header class="sx-h">${icon('layers')}<b>${esc(W.explorer)}</b></header><label class="sx-filter">${icon('search')}<input data-t="input:filter" data-form="filter" value="${esc(S.form.filter ?? '')}" placeholder="${esc(W.filterHint)}" aria-label="${esc(W.filter)}" autocomplete="off" spellcheck="false"></label><div class="sx-tree" role="tree">${dbs}</div></aside>`;
}

/** What an object is, in a line of guides: each an icon with its value, its popup carrying the rest. @param {any} S @param {any} D @param {any} o */
function infoOf(S, D, o) {
  const W = D.surface.engineering, T = D.kinds.areas.objectTypes, Ws = D.surface.sql;
  const l = linksOf(S, D, o.key), rb = runByOf(D, o.full), hist = o.db === 'estate' ? historyOf(S, D, o.full) : [];
  /** @param {string} id @param {string} g @param {string} word @param {string} value @param {string} pop @param {{ tone?: string, go?: any }} [x] */
  const guide = (id, g, word, value, pop, x = {}) => {
    const inner = `${icon(g)}<span>${esc(value)}</span><span class="pop" role="tooltip"><b>${esc(word)}</b><span>${esc(pop)}</span></span>`;
    return x.go ? `<button type="button" class="sx-g${x.tone ? ` tone-${x.tone}` : ''}" data-t="info:${id}" data-cmd="${cmd(x.go)}">${inner}</button>` : `<span class="sx-g${x.tone ? ` tone-${x.tone}` : ''}" tabindex="0" data-t="info:${id}">${inner}</span>`;
  };
  const g = [
    guide('type', T[o.type]?.glyph ?? 'cube', W.tiles.type, T[o.type]?.word ?? o.type, `${T[o.type]?.word ?? o.type} · ${o.type === 'U' ? fill(W.tiles.cols, { n: o.cols ?? 0 }) : fill(W.tiles.chars, { n: num(o.len) })}`),
    guide('digest', 'digest', W.tiles.digest, dig(o.digest).slice(0, 8), o.digest ?? '—'),
    guide('uses', 'relations', W.tiles.uses, String(l?.uses?.length ?? o.uses ?? 0), (l?.uses ?? []).join('\n') || W.tiles.usesNone),
    guide('usedby', 'link', W.tiles.usedBy, String(l?.usedBy?.length ?? o.usedBy ?? 0), (l?.usedBy ?? []).join('\n') || W.tiles.usedNone),
    guide('runby', 'route', W.tiles.runBy, rb.length ? [...new Set(rb.map(([c]) => c))].join(', ') : W.tiles.runByNone, rb.map(([c, op]) => `${c} · ${op}`).join('\n') || W.tiles.runByNone, rb.length ? { tone: 'ok', go: { area: 'declarations', wb: rb[0][0] } } : {}),
  ];
  if (o.db === 'estate') g.push(guide('recorded', 'ledger', W.tiles.recorded, o.last ? when(o.last.change[1]) : W.tiles.never, hist.slice(0, 8).map((c) => `${when(c[1])} · ${c[2]}`).join('\n') || W.tiles.neverSub, { go: { pane: 'history' } }));
  if (o.drift) g.push(guide('drift', 'stale', W.drift.word, fill(W.drift.value, { installed: dig(o.digest).slice(0, 8), recorded: String(o.last?.after ?? '').slice(0, 8) }), fill(W.drift.pop, { installed: dig(o.digest), recorded: o.last?.after ?? '—' }), { tone: 'warn' }));
  return `<div class="sx-info">${g.join('')}${o.drift ? btn('sql:record', { recordNow: o.key }, `${icon('ledger')}<span>${esc(Ws.record)}</span>`, 'tb sx-tb warn') : ''}</div>`;
}

/** The record's read where it has not answered, for an object's history; else null. @param {any} D @param {any} o */
const recordUnreadOf = (D, o) => (o.db !== 'estate' ? null : Object.values(D.engineering.absent ?? {}).find((/** @type {any} */ x) => (D.kinds.areas.sql.reads ?? []).slice(1).includes(x.command)) ?? null);

/** The pane under the editor: Results, Messages and the open object's History. @param {any} S @param {any} D @param {any} tab */
function paneOf(S, D, tab) {
  const W = D.surface.sql, Nd = D.kinds.areas.needs, sev = D.checks.severity;
  const out = tab?.out;
  const o = tab?.key ? objectOf(S, D, tab.key) : null;
  const hist = o ? historyOf(S, D, o.full) : [];
  const counts = { results: out?.grids.length ?? 0, messages: out?.msgs.length ?? 0, history: hist.length };
  const tabs = ['results', 'messages', 'history'].map((p) => btn(`pane:${p}`, { pane: p }, `${icon(W.paneGlyphs[p])}<span>${esc(W.panes[p])}</span>${counts[/** @type {'results'} */ (p)] ? `<i class="count">${counts[/** @type {'results'} */ (p)]}</i>` : ''}`, `sx-pt${S.Q.pane === p ? ' on' : ''}`)).join('');
  let body = '';
  if (S.Q.pane === 'results') {
    body = out?.grids.length ? out.grids.map((/** @type {any} */ g) => `<table class="sx-grid"><thead><tr><th></th>${g.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${g.rows.map((/** @type {string[]} */ r, /** @type {number} */ i) => `<tr><td>${i + 1}</td>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('') : `<p class="sx-empty">${esc(W.noResults)}</p>`;
  } else if (S.Q.pane === 'messages') {
    body = out ? `<ol class="sx-msgs">${out.msgs.map((/** @type {any} */ m, /** @type {number} */ i) => {
      const g = m.sev === 'error' ? 'refused' : m.sev === 'need' ? sev.need.glyph : m.sev === 'time' ? 'clock' : 'check-circle';
      const n = m.need ? Nd[m.need] : null;
      return `<li class="sx-m m-${esc(m.sev)}" data-t="msg:${i + 1}" tabindex="0">${icon(g)}<span>${esc(m.text)}</span>${n ? `<em>${esc(`${sev.need.word} · ${n.capability}`)}</em><span class="pop" role="tooltip"><b>${esc(n.word)}</b><span>${esc(`${n.capability}: ${commandOf(D, n.capability)?.does ?? ''}\n\n${n.what}`)}</span></span>` : ''}</li>`;
    }).join('')}</ol>` : `<p class="sx-empty">${esc(W.noMessages)}</p>`;
  } else {
    const ru = o && !hist.length ? recordUnreadOf(D, o) : null;
    body = !o ? `<p class="sx-empty">${esc(W.historyNone)}</p>` : ru ? `<p class="sx-empty">${esc(fill(ru.reading ? D.surface.engineering.absent.reading : W.recordUnread, ru))}</p>` : !hist.length ? `<p class="sx-empty">${esc(fill(W.noHistory, { full: o.full }))}</p>` : `<ol class="sx-hist">${hist.map((c, i) => {
      const was = S.Q.was[c[0]];
      const mine = c[7].find((/** @type {any[]} */ x) => x[0] === o.full);
      return `<li data-t="hist:${i + 1}">${icon('ledger')}<b>${esc(when(c[1]))}</b><span>${esc(c[2])}</span><code>${esc(`${mine?.[2] ? String(mine[2]).slice(0, 8) : '∅'} → ${mine?.[3] ? String(mine[3]).slice(0, 8) : '∅'}`)}</code><small>${esc(String(c[6] ?? '').slice(0, 160))}</small>${was ? btn(`was:${i + 1}`, { asWas: c[0] }, `${icon('undo')}<span>${esc(W.asWas)}</span>`, 'tb sx-tb') : ''}</li>`;
    }).join('')}</ol>`;
  }
  return `<section class="sx-pane" aria-label="${esc(W.panes[S.Q.pane])}"><nav class="sx-pts">${tabs}</nav><div class="sx-pb">${body}</div></section>`;
}

/** SQL, whole: Object Explorer, the tabs, the toolbar, the editor and the pane under it. @param {any} S @param {any} D */
export function drawSql(S, D) {
  const W = D.surface.sql;
  const tab = tabOf(S);
  const tabs = S.Q.tabs.map((/** @type {any} */ t) => {
    const dirty = t.text != null && t.text !== t.was;
    return `<span class="sx-tab${t.id === S.Q.at ? ' on' : ''}">${btn(`tab:${t.id}`, { tab: t.id }, `${icon(t.key ? D.kinds.areas.objectTypes[objectOf(S, D, t.key)?.type ?? '']?.glyph ?? 'cube' : 'statement')}<span>${esc(t.title)}</span>${dirty ? `<i class="sx-dirty" title="${esc(W.dirty)}">●</i>` : ''}`, 'sx-tb-t')}${btn(`close:${t.id}`, { close: t.id }, `${icon('x')}<span class="sr">${esc(fill(W.close, { title: t.title }))}</span>`, 'sx-x')}</span>`;
  }).join('');
  const dbs = dbsOf(D);
  const db = tab?.db ?? dbs[0].id;
  const toolbar = `<div class="sx-bar">${btn('sql:new', { newq: db }, `${icon('plus')}<span>${esc(W.query)}</span><kbd>${esc(W.queryKey)}</kbd>`, 'tb sx-tb')}<span class="sx-dbs" role="radiogroup" aria-label="${esc(W.dbs)}">${dbs.map((d) => btn(`usedb:${d.id}`, { usedb: d.id }, `${icon(d.glyph)}<span>${esc(d.name)}</span>`, `sx-db-b${d.id === db ? ' on' : ''}`, !!tab?.key && d.id !== db)).join('')}</span>${btn('sql:exec', { exec: true }, `${icon('play')}<span>${esc(W.exec)}</span><kbd>${esc(W.execKey)}</kbd>`, 'tb primary sx-tb', !tab || tab.text == null)}<span class="sx-fr"><input data-t="input:find" data-form="find" value="${esc(S.form.find ?? '')}" placeholder="${esc(W.find)}" aria-label="${esc(W.find)}" class="mono" autocomplete="off" spellcheck="false"><input data-t="input:with" data-form="with" value="${esc(S.form.with ?? '')}" placeholder="${esc(W.with)}" aria-label="${esc(W.with)}" class="mono" autocomplete="off" spellcheck="false">${btn('replace', { replace: true }, `${icon('redo')}<span>${esc(W.replace)}</span>`, 'tb sx-tb', !tab || !String(S.form.find ?? ''))}</span></div>`;
  const o = tab?.key ? objectOf(S, D, tab.key) : null;
  const editor = !tab ? `<div class="sx-blank">${icon('database')}<p>${esc(W.empty)}</p></div>`
    : tab.text == null ? `<div class="sx-blank" data-t="src:${esc(tab.key)}">${icon('hourglass')}<p>${esc(S.X.src[tab.key]?.error ? fill(D.surface.engineering.unread, S.X.src[tab.key]) : W.reading)}</p></div>`
    : `<div class="sx-code"><pre class="sx-hl" aria-hidden="true"><code>${highlight(D, tab.text)}</code></pre><textarea data-t="input:sql" data-form="sql" class="sx-ta" wrap="off" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${esc(fill(W.editor, { title: tab.title }))}">${esc(tab.text)}</textarea></div>`;
  const L = D.look.sql;
  return `<div class="sx" style="--sx-explorer:${L.explorerW}px;--sx-line:${L.line}px;--sx-gutter:${L.gutter}px;--sx-pane:${L.paneH}px">${explorerOf(S, D)}<section class="sx-main"><nav class="sx-tabs">${tabs}${btn('tab:new', { newq: db }, `${icon('plus')}<span class="sr">${esc(W.query)}</span>`, 'sx-x sx-new')}</nav>${toolbar}${o ? infoOf(S, D, o) : ''}${editor}${paneOf(S, D, tab)}</section></div>`;
}
