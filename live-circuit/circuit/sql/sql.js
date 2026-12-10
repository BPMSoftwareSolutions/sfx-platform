// @ts-check
/**
 * SQL, the way SSMS works it: its state and the one step for every SQL command. One click from anywhere opens it; Object Explorer on the left
 * (each database, its folders by kind, every object, filtered as you type, an object's own right-click menu); click an object and its whole
 * source is open in a tab, scripted to change; type; F5 executes what is open, or what is selected, batch by batch between GO lines. While a
 * query runs, Execute is the square that cancels it (Alt+Break), the tab spins and the status bar keeps time. Results (to a grid whose cells,
 * rows and columns are selected, copied and saved, to text, or to a file), Messages and the object's History sit under the editor; Properties
 * beside it. Every window is resized by its splitter, hidden and shown again, and the editor zooms, wraps and numbers its lines. The workspace
 * itself is data: each command, its keys, the menus, the toolbar and the right-click menus are kinds.json `sql`; every word surface.json
 * `sql`; every size look.json `sql`. Pure: the page renders it (js/sql-draw.js), and the scene replays play every scene through it. A step that
 * needs the page (the clipboard, a download, the text box's own undo) answers it as `fx`, which the page carries out.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/sql.js, at the revision the adoption
 * commit names) as the platform's own, drawn by the workbench's engine. Its departures:
 *   - Object Explorer draws a database whose inventory read (read-estate-sql-inventory) has not answered as that absence, its command, the
 *     code it answered and why, never as empty folders; History says so where the record's read has not answered (js/sql-draw.js).
 *   - An object whose source read (read-estate-sql-object) did not answer keeps its tab unread, saying why, never an empty editor.
 *   - F5 is execute-estate-sql, admitted by the page on the person's word with what the tab holds, or what is selected in it, split into its
 *     batches (execRequestOf). The tab runs from the moment it is pressed (`exec` with `live`): Execute is the square, the tab spins and the
 *     page's clock keeps its time (`tick`), until the run's answer is folded in (`executed`) through the same model (js/engineering.js
 *     applyChange): SQL Server's messages, a SELECT's rows and every object a batch changed, read back by its digest and recorded. A command
 *     not published says so on its message, as not available yet, and nothing changes. Record what's installed is record-estate-sql-object,
 *     the same way.
 *   - Cancel is cancel-estate-sql, admitted with the run's ID (`cancel` with `ran`): until it answers, the query runs on to its end, and its
 *     message says so.
 *   - Parse needs execute-estate-sql to compile without running (need sql-parse), which it does not yet: the page's Parse sends nothing and
 *     says so (`parse` with `live`), rather than send the batches to a command that would run them.
 *   - Without a run's answer, executing, cancelling and parsing are the design's simulation, which only the scene replays use; the page
 *     never does.
 */
import { fill as fillWords } from '../workbench/js/model.js';
import { sha256 } from '../api-catalogue/js/sha256.js';
import { commandOf } from '../api-catalogue/js/engineering-of.js';
import { applyChange, changeOf, objectOf, objectsOf, preflightOf, recordOf, schemasOf, sourceOf, stageChange, statementsOf, clockOf, runIdOf } from '../api-catalogue/js/engineering.js';
import { batchesOf, editOf, identAt, lineAt, lineStart, matchesOf, msOf, parseOf } from './sql-text.js';
import { copyOf, pickOf, saveOf, spanOf, textOf, widthsOf } from './sql-grid.js';

/** The surface's words filled, a counted word in its form for the count. @param {any} s @param {any} v */
export const fill = (s, v) => fillWords(String(s).replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, many) => (v?.[k] == null ? m : Number(v[k]) === 1 ? one : many)), v);
/** A digest's first twelve hex characters. @param {string | null | undefined} d */
export const dig = (d) => (d ? String(d).replace(/^sha256:/, '').slice(0, 12) : '—');
/** @param {string | null | undefined} t */
export const when = (t) => (t ? String(t).replace('T', ' ').slice(0, 16) : '—');
/** @param {number} n */
export const num = (n) => Number(n ?? 0).toLocaleString('en-US');
/** A name without its brackets. @param {string} s */
const bare = (s) => String(s ?? '').replace(/^\[|\]$/g, '');
/** Elapsed time as SSMS shows it, hh:mm:ss. @param {number} ms */
export const clock = (ms) => { const s = Math.floor(Math.max(0, ms) / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, '0')).join(':'); };
/** A title as a file's name. @param {string} t */
const fileName = (t) => String(t).replace(/[\\/:*?"<>|]+/g, '_').trim() || 'query';

/** The command F5 admits, and the one the square admits. */
export const EXECUTE = 'execute-estate-sql';
export const CANCEL = 'cancel-estate-sql';

/** The workspace's layout as it starts (look.json `sql`), with what a person last left it at laid over it. @param {any} D @param {any} [was] */
export function uiOf(D, was = {}) {
  const L = D.look.sql;
  /** @type {Record<string, any>} */
  const base = { explorerW: L.explorerW, explorerHide: false, propsW: L.propsW, propsHide: true, paneH: L.paneH, paneHide: false, paneMax: false, zoom: L.zoom, gridZoom: L.gridZoom, wrap: false, lines: true, guides: true, full: false, to: 'grid' };
  for (const [k, v] of Object.entries(was ?? {})) if (k in base && typeof v === typeof base[k]) base[k] = v;
  return base;
}

/** Where SQL starts: nothing open, each database's node open, the layout as it was left. @param {any} D @param {any} [ui] */
export const sqlOf = (D, ui) => ({ tabs: [], at: null, open: D.engineering.databases.map((/** @type {any} */ d) => `db:${d.id}`), shut: [], pane: 'messages', n: 0, was: {}, ui: uiOf(D, ui), menu: null, dialog: null, find: null, suggest: null, props: null });

/** The databases, each with its area, word, glyph and picture. @param {any} D */
export const dbsOf = (D) => D.engineering.databases.map((/** @type {any} */ d) => {
  const area = D.kinds.areas.order.find((/** @type {string} */ id) => D.kinds.areas[id]?.kind === 'sql' && D.kinds.areas[id].database === d.id);
  const a = area ? D.kinds.areas[area] : null;
  return { id: d.id, name: d.name, area, word: a?.word ?? d.name, glyph: a?.glyph ?? 'database', art: a?.art ?? null };
});

/** The absence a database's inventory is drawn as, where its read has not answered 200; else null. @param {any} D @param {string | undefined} area */
export const unreadDbOf = (D, area) => (area ? D.engineering.unread?.[area] ?? null : null);

/** The active tab, or null. @param {any} S */
export const tabOf = (S) => S.Q.tabs.find((/** @type {any} */ t) => t.id === S.Q.at) ?? null;
/** Whether a tab is changed since it was opened, saved or run. @param {any} t */
export const dirtyOf = (t) => t.text != null && t.text !== t.was;
/** Whether any query is running. @param {any} S */
export const runningOf = (S) => S.Q.tabs.some((/** @type {any} */ t) => t.run);

/** An object's source with its CREATE or ALTER made another verb (kinds.json `sql.statements.verb`). @param {any} D @param {string} text @param {string} verb */
const verbAs = (D, text, verb) => String(text ?? '').replace(new RegExp(D.kinds.sql.statements.verb, 'i'), (m, lead, was, kind) => `${lead}${verb} ${kind}`);
/** An object's source scripted to change, as SSMS's Modify scripts it: its CREATE becomes CREATE OR ALTER. @param {any} D @param {string} text */
export const scriptOf = (D, text) => verbAs(D, text, 'CREATE OR ALTER');

/**
 * An object scripted as SSMS's Script as menu writes it: SELECT its top rows (a table), CREATE, ALTER, CREATE OR ALTER, DROP, DROP and CREATE,
 * or EXECUTE with each of its parameters (kinds.json `sql.scripts`). Null while its source is being read.
 * @param {any} S @param {any} D @param {any} o @param {string} how
 */
export function scriptFor(S, D, o, how) {
  const K = D.kinds.sql, P = K.scripts;
  if (how === 'select' || (o.type === 'U' && how !== 'drop')) return fill(K.table, { schema: o.sch, name: o.name });
  const drop = fill(P.drop, { kind: D.kinds.areas.objectTypes[o.type]?.create ?? 'PROCEDURE', schema: o.sch, name: o.name });
  if (how === 'drop') return drop;
  const src = sourceOf(S, D, o.key);
  if (src == null) return null;
  if (how === 'exec') {
    const head = new RegExp(K.statements.header, 'i').exec(src.replace(/--[^\n]*/g, ''))?.[1] ?? '';
    const params = [...head.matchAll(new RegExp(K.statements.params, 'g'))].map((m) => fill(P.param, { name: m[1] })).join(',');
    return fill(P.exec, { schema: o.sch, name: o.name, params });
  }
  const as = { create: 'CREATE', alter: 'ALTER', createOrAlter: 'CREATE OR ALTER', dropCreate: 'CREATE' }[how] ?? 'CREATE OR ALTER';
  const text = verbAs(D, src, as).replace(/\s*$/, '\n');
  return how === 'dropCreate' ? `${drop}${text}GO\n` : text;
}

/** The text a tab opens with for an object: its source scripted to change, a table's top rows, or null while it is read. @param {any} S @param {any} D @param {any} o */
function openTextOf(S, D, o) {
  if (o.type === 'U') return fill(D.kinds.sql.table, { schema: o.sch, name: o.name });
  const src = sourceOf(S, D, o.key);
  return src == null ? null : scriptOf(D, src);
}

/** A new tab, made active. @param {any} S @param {any} t */
const withTab = (S, t) => ({ ...S, view: 'sql', Q: { ...S.Q, n: S.Q.n + 1, tabs: [...S.Q.tabs, { id: `q${S.Q.n + 1}`, out: null, sel: [0, 0], ...t }], at: `q${S.Q.n + 1}` } });
/** Replace a tab. @param {any} S @param {string} id @param {any} v */
const setTab = (S, id, v) => ({ ...S, Q: { ...S.Q, tabs: S.Q.tabs.map((/** @type {any} */ t) => (t.id === id ? { ...t, ...v } : t)) } });
/** Replace SQL's own state. @param {any} S @param {any} v */
const setQ = (S, v) => ({ ...S, Q: { ...S.Q, ...v } });

/**
 * A command of the workspace (kinds.json `sql.commands`) as it is sent from where it is invoked: its $db, $tab, $key, $g and $i filled.
 * @param {any} S @param {any} D @param {string} id @param {{ key?: string, tab?: string, g?: number, i?: number }} [ctx]
 */
export function cmdOf(S, D, id, ctx = {}) {
  const tab = tabOf(S);
  /** @type {Record<string, any>} */
  const v = { $db: tab?.db ?? D.engineering.databases[0].id, $tab: ctx.tab ?? S.Q.at, $key: ctx.key ?? tab?.key ?? null, $g: ctx.g ?? tab?.pick?.g ?? 0, $i: ctx.i ?? 0 };
  /** @param {any} x @returns {any} */
  const put = (x) => (typeof x === 'string' && x in v ? v[x] : Array.isArray(x) ? x.map(put) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, put(y)])) : x);
  return put(D.kinds.sql.commands[id]?.cmd ?? {});
}

/**
 * Whether a command can be used now: Execute while nothing runs in the tab, Cancel while something does, a grid's commands once there are
 * results, an edit while a query is open, a window's toggle always.
 * @param {any} S @param {any} D @param {string} id @param {{ g?: number }} [ctx]
 */
export function enabledOf(S, D, id, ctx = {}) {
  const tab = tabOf(S), text = tab?.text != null;
  const grid = tab?.out?.grids?.[ctx.g ?? tab?.pick?.g ?? 0];
  if (id === 'exec' || id === 'parse') return text && !tab.run;
  if (id === 'cancel') return !!tab?.run;
  if (['copyCells', 'copyHeaders', 'copyCsv', 'copyJson'].includes(id)) return !!grid && !!tab?.pick;
  if (['selectGrid', 'saveCsv', 'saveTxt', 'saveJson'].includes(id)) return !!grid;
  if (['save', 'close', 'closeOthers', 'copyTitle'].includes(id)) return !!tab;
  if (id === 'closeAll') return S.Q.tabs.length > 0;
  if (['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll', 'find', 'replace', 'findNext', 'findPrev', 'goto', 'comment', 'uncomment', 'indent', 'outdent', 'upper', 'lower', 'complete', 'definition'].includes(id)) return text;
  if (id === 'db') return !!tab && !tab.key;
  return true;
}

/** Whether a toggle a command names is on (kinds.json `sql.commands.*.on`). @param {any} S @param {any} D @param {string} id */
export function onOf(S, D, id) {
  const on = D.kinds.sql.commands[id]?.on, u = S.Q.ui;
  if (!on) return null;
  if (on === 'explorer') return !u.explorerHide;
  if (on === 'props') return !u.propsHide;
  if (on === 'pane') return !u.paneHide;
  if (['grid', 'text', 'file'].includes(on)) return u.to === on;
  return !!u[on];
}

// ------------------------------------------------------------------ executing

/**
 * The command F5 admits and its request: the database the tab runs on and what it runs, the tab or what is selected in it (its `sel`), in its
 * batches; null where there is nothing to run.
 * @param {any} S @param {any} D @returns {{ command: string, request: { database: string, batches: string[] } } | null}
 */
export function execRequestOf(S, D) {
  const tab = tabOf(S);
  if (!tab || tab.text == null) return null;
  const whole = String(tab.text), [a, b] = tab.sel ?? [0, 0];
  const batches = batchesOf(D, b > a ? whole.slice(a, b) : whole).map((x) => x.text);
  return batches.length ? { command: EXECUTE, request: { database: tab.db, batches } } : null;
}

/** The request the square sends for a tab's run: the run's ID, once its admission answered; else null. @param {any} S @param {string} [id] */
export function cancelRequestOf(S, id) {
  const tab = S.Q.tabs.find((/** @type {any} */ t) => t.id === (id ?? S.Q.at));
  return tab?.run?.live && tab.run.runId ? { command: CANCEL, request: { runId: tab.run.runId } } : null;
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
 * One batch run, as SQL Server runs it, in the design's simulation (the scene replays only): parsed first, a syntax error ending it; then each
 * object it changes installed, read back by its digest and recorded; a SELECT of a catalog view answered from what the design holds; anything
 * else run and kept in the record, with what the backend must add beside it. Each message carries the editor line it points at.
 * @param {any} S @param {any} D @param {string} db @param {{ text: string, line: number }} b
 * @returns {{ S: any, msgs: any[], grids: any[], rows: number }}
 */
function batchRun(S, D, db, b) {
  const W = D.surface.sql.msg, Nd = D.kinds.areas.needs, Q = D.checks.sql;
  const batch = b.text;
  /** @type {any[]} */
  const msgs = [];
  /** @type {any[]} */
  const grids = [];
  const bad = parseOf(D, batch);
  if (bad) return { S, msgs: [{ sev: 'error', text: fill(W[bad.key], { line: bad.line, near: bad.near, n: bad.n }), at: b.line + bad.line - 1 }], grids, rows: 0 };
  const x = batchOf(D, batch);
  const area = db === 'identity' ? 'identity' : 'sql';
  const key = x.full ? `${db}:${x.full}` : null;
  let X = S, wasOf = { ...S.Q.was };
  const o = key ? objectOf(X, D, key) : null;
  const live = o && o.state !== 'retired' ? o : null;
  const at = { line: 1, at: b.line };
  const go = (/** @type {any} */ v) => {
    const ch = { ...changeOf(X, D, { area, ...v }), exec: true };
    const pre = preflightOf(X, D, ch);
    const staged = stageChange(X, { ...ch, pre });
    const before = recordOf(X, D).length;
    const r = applyChange(staged, D, ch.id);
    for (const e of recordOf(r.S, D).slice(before)) if (ch.was != null) wasOf = { ...wasOf, [e[0]]: { key: ch.key, source: ch.was } };
    X = r.S;
    return r.receipt;
  };
  const done = (/** @type {any[]} */ more, rows = 0) => ({ S: setQ(X, { was: wasOf }), msgs: [...msgs, ...more], grids, rows });
  for (const t of Q.tokens) if (new RegExp(t.pattern, 'i').test(statementsOf(batch))) msgs.push({ sev: 'need', text: fill(W.token, { what: t.word, code: Q.codes.token }), need: 'sql-any' });
  if (statementsOf(batch).split(/;\s*\S/).length > 1 && x.kind !== 'module') msgs.push({ sev: 'need', text: W.several, need: 'sql-any' });
  const run8 = (/** @type {any} */ r) => String(r?.run ?? '').slice(0, 8);
  if (x.kind === 'module') {
    if (x.verb === 'CREATE' && live) return done([{ sev: 'error', text: fill(W.exists, { full: x.full, ...at }), ...at }]);
    if (x.verb === 'ALTER' && !live) return done([{ sev: 'error', text: fill(W.missing, { full: x.full, ...at }), ...at }]);
    const r = live ? go({ verb: 'revise', key, text: batch }) : go({ verb: 'create', db, full: x.full, type: typeOfNew(D, x.objKind ?? '', batch), text: batch });
    return done([...(live ? [] : [{ sev: 'need', text: Nd['sql-create'].what, need: 'sql-create' }]), { sev: 'ok', text: fill(live ? W.revised : W.created, { verb: x.word, full: x.full, read: dig(r?.read), run: run8(r) }) }]);
  }
  if (x.kind === 'drop') {
    if (!live) return done([{ sev: x.verb ? 'ok' : 'error', text: x.verb ? W.done : fill(W.dropMissing, { kind: x.objKind, full: x.full, ...at }), ...(x.verb ? {} : at) }]);
    const r = go({ verb: 'drop', key });
    return done([{ sev: 'need', text: Nd['sql-drop'].what, need: 'sql-drop' }, { sev: 'ok', text: fill(W.dropped, { verb: x.word, full: x.full, run: run8(r) }) }]);
  }
  if (x.kind === 'column') {
    if (!live) return done([{ sev: 'error', text: fill(W.missing, { full: x.full, ...at }), ...at }]);
    const r = go({ verb: 'add-column', key, column: x.col });
    return done([{ sev: 'need', text: Nd['sql-table'].what, need: 'sql-table' }, { sev: 'ok', text: fill(W.column, { full: x.full, col: x.col.name, run: run8(r) }) }]);
  }
  if (x.kind === 'table') {
    if (live) return done([{ sev: 'error', text: fill(W.exists, { full: x.full, ...at }), ...at }]);
    const r = go({ verb: 'create', db, full: x.full, type: 'U', text: batch });
    return done([{ sev: 'need', text: Nd['sql-create'].what, need: 'sql-create' }, { sev: 'ok', text: fill(W.created, { verb: x.word, full: x.full, read: dig(r?.read), run: run8(r) }) }]);
  }
  if (x.kind === 'select' && x.view) {
    const g = rowsOf(X, D, db, x.view, batch);
    grids.push(g);
    return done([{ sev: 'ok', text: fill(W.rows, { n: g.rows.length }) }], g.rows.length);
  }
  // A WAITFOR on its own only waits: its time is the batch's (msOf), and nothing is changed or recorded.
  if (x.kind === 'other' && !msgs.length && new RegExp(`^\\s*(?:${D.kinds.sql.statements.waitfor})\\s*;?\\s*$`, 'i').test(statementsOf(batch))) return done([{ sev: 'ok', text: W.done }]);
  // Any other statement runs as written and is kept in the record: what the design can't answer is the need beside it.
  const stamp = clockOf(D, X.X.n + 1), run = runIdOf(`batch|${db}|${sha256(batch)}|${stamp}`);
  if (x.kind !== 'select' && db === 'estate') X = { ...X, X: { ...X.X, n: X.X.n + 1, record: [...X.X.record, [runIdOf(`change|${db}|${sha256(batch)}|${stamp}`), stamp, 'engineering-change', 'commit', 'COMMITTED', 'run', fill(W.recordNote, { word: x.word, run }), []]] } };
  else X = { ...X, X: { ...X.X, n: X.X.n + 1 } };
  return done([{ sev: 'need', text: fill(x.kind === 'select' ? W.noRows : W.ran, { verb: x.word, run: run.slice(0, 8) }), need: 'sql-any' }]);
}

/** The model's verb for what a batch did to an object, as execute-estate-sql answers it. */
const VERBS = Object.freeze({ created: 'create', altered: 'revise', dropped: 'drop', 'column-added': 'add-column' });

/**
 * A run of execute-estate-sql folded in: SQL Server's messages and a SELECT's rows as each batch answered them, and every object a batch changed
 * installed at the digest it was read back with and recorded, through the model's applyChange. A run that did not answer says why, and nothing
 * changes: not published yet, or not run, with its code.
 * @param {any} S @param {any} D @param {any} tab @param {string[]} batches the request's
 * @param {{ ok: boolean, run: string | null, at: string, code?: string | null, absent?: boolean, answer?: any }} ran
 * @returns {{ S: any, msgs: any[], grids: any[], rows: number, was: any, ran: boolean, absent: boolean }}
 */
function answered(S, D, tab, batches, ran) {
  const W = D.surface.sql.msg;
  /** @type {any[]} */
  const msgs = [];
  /** @type {any[]} */
  const grids = [];
  let X = S, wasOf = { ...S.Q.was }, rows = 0;
  const a = ran.answer;
  if (!ran.ok || !a) {
    if (ran.absent) msgs.push({ sev: 'need', text: fill(W.notYet, { command: EXECUTE, why: commandOf(D, EXECUTE)?.why ?? '' }), need: 'sql-any' });
    else if (a?.status === 'REFUSED') msgs.push({ sev: 'error', text: fill(W.refused, { full: tab.title, code: a.code ?? ran.code ?? '' }) });
    else msgs.push({ sev: 'error', text: fill(W.failed, { command: EXECUTE, code: ran.code ?? '' }) });
    msgs.push({ sev: 'time', text: fill(W.time, { at: when(ran.at) }) });
    return { S, msgs, grids, rows, was: wasOf, ran: false, absent: !!ran.absent };
  }
  const db = a.database ?? tab.db, area = db === 'identity' ? 'identity' : 'sql';
  const run = String(ran.run ?? '').slice(0, 8);
  for (const b of a.batches ?? []) {
    const batch = batches[b.index] ?? '', said = batchOf(D, batch);
    for (const m of b.messages ?? []) msgs.push({ sev: m.severity === 'error' ? 'error' : 'ok', text: m.text });
    for (const g of b.results ?? []) {
      // A NULL stays null: the grid draws it as NULL, and a copy or a save carries it as SQL Server would.
      grids.push({ cols: g.columns, rows: g.rows.map((/** @type {any[]} */ r) => r.map((v) => (v == null ? null : String(v)))), ...(g.truncated ? { truncated: true } : {}) });
      rows += g.rows.length;
      msgs.push({ sev: 'ok', text: fill(W.rows, { n: g.rows.length }) });
      if (g.truncated) msgs.push({ sev: 'info', text: fill(W.truncated, { n: g.rows.length }) });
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
  return { S: X, msgs, grids, rows, was: wasOf, ran: true, absent: false };
}

/** How long a run's batches take, whole. @param {any} run */
const totalOf = (run) => run.plan.reduce((/** @type {number} */ a, /** @type {any} */ p) => a + p.ms, 0);

/**
 * Execute the active tab's text, or the part of it selected (its `sel`): the run starts, Execute becomes the square that cancels it, and the
 * tab runs. Results and Messages are cleared as SSMS clears them. Live (the page's F5), the run is the execute-estate-sql run the page admits,
 * its batches ending together when its answer is folded in (`executed`); otherwise, in the scene replays, each batch ends in its own time
 * (look.json `sql.batchMs`, and a WAITFOR's delay): see advance.
 * @param {any} S @param {any} D @param {boolean} [live]
 */
export function execute(S, D, live = false) {
  const tab = tabOf(S);
  if (!tab || tab.text == null || tab.run) return S;
  const whole = String(tab.text);
  const [a, b] = tab.sel ?? [0, 0];
  const part = b > a;
  const plan = batchesOf(D, part ? whole.slice(a, b) : whole, part ? lineAt(whole, a) : 1).map((x) => ({ ...x, ms: live ? 0 : msOf(D, x.text) }));
  if (live && !plan.length) return S;
  const out = { msgs: [], grids: [], n: (tab.out?.n ?? 0) + 1, state: 'running', ms: 0, rows: 0, to: S.Q.ui.to, batches: plan.length };
  const T = setTab(S, tab.id, { run: { plan, i: 0, el: 0, part, whole, ...(live ? { live: true, runId: null } : {}) }, out, pick: null, colw: {} });
  return live ? T : advance(T, D, tab.id, 0);
}

/**
 * A run ended: Completion time, the status (executed successfully, completed with errors, or not available yet), Results shown when there are
 * rows, and Results to File's report saved.
 * @param {any} S the state with the run's model changes folded in @param {any} D @param {any} tab the tab as it ran @param {any} out @param {{ ms: number, was: string, state?: string }} end
 */
function ended(S, D, tab, out, end) {
  const W = D.surface.sql.msg, K = D.kinds.sql;
  const msgs = [...out.msgs];
  const file = out.to === 'file' && out.grids.length ? { name: fill(K.scripts.results, { title: fileName(tab.title), ext: 'rpt' }), type: K.formats.rpt.type, text: textOf(D, out.grids, (n) => fill(W.rows, { n })) } : null;
  if (file) msgs.splice(Math.max(0, msgs.length - (msgs.at(-1)?.sev === 'time' ? 1 : 0)), 0, { sev: 'ok', text: fill(W.toFile, { name: file.name }) });
  const o = tab.key ? objectOf(S, D, tab.key) : null;
  const errors = msgs.some((m) => m.sev === 'error');
  const next = setTab(S, tab.id, { run: null, out: { ...out, msgs, state: end.state ?? (errors ? 'error' : 'ok'), ms: end.ms, file: file?.name ?? null }, was: end.was, base: o?.digest ?? tab.base });
  return { ...setQ(next, tab.id === S.Q.at ? { pane: out.grids.length && out.to !== 'file' ? 'results' : 'messages' } : {}), ...(file ? { fx: { download: file } } : {}) };
}

/**
 * A running tab's run moved on by some milliseconds. Live, only its clock moves: its answer ends it. In the simulation, each batch whose time
 * has come runs, its messages and rows added as it ends; once the last has, the run ends.
 * @param {any} S @param {any} D @param {string} id @param {number} ms
 */
function advance(S, D, id, ms) {
  const tab = S.Q.tabs.find((/** @type {any} */ t) => t.id === id);
  if (!tab?.run) return S;
  const run = { ...tab.run, el: tab.run.el + ms };
  if (run.live) return setTab(S, id, { run, out: { ...tab.out, ms: run.el } });
  let X = S, out = tab.out, at = 0;
  for (let k = 0; k < run.i; k += 1) at += run.plan[k].ms;
  while (run.i < run.plan.length && run.el >= at + run.plan[run.i].ms) {
    at += run.plan[run.i].ms;
    const r = batchRun(X, D, tab.db, run.plan[run.i]);
    X = r.S;
    out = { ...out, msgs: [...out.msgs, ...r.msgs], grids: [...out.grids, ...r.grids], rows: out.rows + r.rows };
    run.i += 1;
  }
  if (run.i < run.plan.length) return setTab(X, id, { run, out: { ...out, ms: run.el } });
  const W = D.surface.sql.msg;
  const msgs = [...out.msgs];
  if (!run.plan.length) msgs.push({ sev: 'ok', text: W.nothing });
  msgs.push({ sev: 'time', text: fill(W.time, { at: when(clockOf(D, X.X.n)) }) });
  return ended(X, D, tab, { ...out, msgs }, { ms: totalOf(run), was: run.part ? tab.was : run.whole });
}

/**
 * The answer of the execute-estate-sql run a tab's F5 admitted, folded in, and the run ended: SQL Server's messages and rows, each object a
 * batch changed installed, read back and recorded. What ran is no longer a change in the tab; what did not run still is. A tab closed while
 * it ran keeps nothing of it.
 * @param {any} S @param {any} D @param {string} id @param {any} ran js/engineering-runs.js ranOf
 */
function executed(S, D, id, ran) {
  const tab = S.Q.tabs.find((/** @type {any} */ t) => t.id === id);
  if (!tab?.run?.live) return S;
  const r = answered(S, D, tab, tab.run.plan.map((/** @type {any} */ p) => p.text), ran);
  const out = { ...tab.out, msgs: [...tab.out.msgs, ...r.msgs], grids: r.grids, rows: r.rows };
  return ended(setQ(r.S, { was: r.was }), D, tab, out, { ms: ran.ms ?? tab.run.el, was: r.ran && !tab.run.part ? tab.run.whole : tab.was, state: r.absent ? 'unavailable' : r.ran ? undefined : 'error' });
}

/** Every running query moved on by some milliseconds (the page's clock, or a scene's wait). @param {any} S @param {any} D @param {number} ms */
export function tick(S, D, ms) {
  let X = S;
  for (const t of S.Q.tabs) if (t.run) X = advance(X, D, t.id, ms);
  return X;
}

/** Every simulated query run to its end (a scene's click waits for what it starts); a live one ends when its answer comes. @param {any} S @param {any} D */
export function finish(S, D) {
  let X = S;
  for (const t of S.Q.tabs) if (t.run && !t.run.live) X = advance(X, D, t.id, totalOf(t.run) - t.run.el);
  return X;
}

/**
 * Cancel a tab's running query, as Cancel Executing Query does. In the simulation, the batch it is in is rolled back and those before it stay
 * committed. Live, `ran` is the answer of the cancel-estate-sql run the page admitted: not published, or not run, and the query runs on to its
 * end, its message saying so; sent, and the execute run's own answer says what completed.
 * @param {any} S @param {any} D @param {string} [id] @param {any} [ran]
 */
function cancel(S, D, id, ran) {
  const tab = S.Q.tabs.find((/** @type {any} */ t) => t.id === (id ?? S.Q.at));
  if (!tab?.run) return S;
  const W = D.surface.sql.msg;
  if (tab.run.live) {
    if (!ran) return S;
    const m = ran.ok ? { sev: 'info', text: fill(W.cancelSent, { run: String(tab.run.runId ?? '').slice(0, 8) }) }
      : ran.absent ? { sev: 'need', text: fill(W.notYet, { command: CANCEL, why: commandOf(D, CANCEL)?.why ?? '' }), need: 'sql-cancel' }
        : { sev: 'error', text: fill(W.failed, { command: CANCEL, code: ran.code ?? '' }) };
    return setQ(setTab(S, tab.id, { out: { ...tab.out, msgs: [...tab.out.msgs, m] } }), tab.id === S.Q.at ? { pane: 'messages' } : {});
  }
  const msgs = [...tab.out.msgs, { sev: 'cancel', text: W.canceled, need: 'sql-cancel' }, { sev: 'info', text: tab.run.i ? fill(W.canceledNote, { n: tab.run.i }) : W.canceledFirst }, { sev: 'time', text: fill(W.time, { at: when(clockOf(D, S.X.n)) }) }];
  return setQ(setTab(S, tab.id, { run: null, out: { ...tab.out, msgs, state: 'canceled', ms: tab.run.el } }), { pane: 'messages' });
}

/**
 * Parse the tab's text, or the part selected, as SSMS's Parse does: each batch compiled and none run. Live, Parse needs execute-estate-sql
 * to compile without running (need sql-parse), which it does not yet: nothing is sent, and the message says so. Otherwise, the design's
 * simulation, for the scene replays.
 * @param {any} S @param {any} D @param {boolean} [live]
 */
function parse(S, D, live = false) {
  const tab = tabOf(S);
  if (!tab || tab.text == null || tab.run) return S;
  const W = D.surface.sql.msg, whole = String(tab.text), [a, b] = tab.sel ?? [0, 0];
  const msgs = [];
  if (live) msgs.push({ sev: 'need', text: W.parseNotYet, need: 'sql-parse' });
  else {
    for (const x of batchesOf(D, b > a ? whole.slice(a, b) : whole, b > a ? lineAt(whole, a) : 1)) {
      const bad = parseOf(D, x.text);
      if (bad) msgs.push({ sev: 'error', text: fill(W[bad.key], { line: bad.line, near: bad.near, n: bad.n }), at: x.line + bad.line - 1 });
    }
    if (!msgs.length) msgs.push({ sev: 'ok', text: W.parsed, need: 'sql-parse' });
  }
  const state = live ? 'unavailable' : msgs.some((m) => m.sev === 'error') ? 'error' : 'parsed';
  return setQ(setTab(S, tab.id, { out: { msgs, grids: [], n: (tab.out?.n ?? 0) + 1, state, ms: 0, rows: 0, to: S.Q.ui.to, batches: 0 }, pick: null }), { pane: 'messages' });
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
  const said = (/** @type {any} */ X, /** @type {any} */ msg, /** @type {string} */ state) => { const next = tab ? setTab(X, tab.id, { out: { msgs: [msg], grids: [], n: (tab.out?.n ?? 0) + 1, state, ms: 0, rows: 0, to: S.Q.ui.to, batches: 1 } }) : X; return setQ(next, { pane: 'messages' }); };
  if (ran && !ran.ok && !ran.answer) return said(S, ran.absent ? { sev: 'need', text: fill(W.notYet, { command: 'record-estate-sql-object', why: commandOf(D, 'record-estate-sql-object')?.why ?? '' }) } : { sev: 'error', text: fill(W.failed, { command: 'record-estate-sql-object', code: ran.code ?? '' }) }, ran.absent ? 'unavailable' : 'error');
  const r = applyChange(stageChange(S, ch), D, ch.id, ran ?? null);
  if (!r.receipt?.ok) return said(S, { sev: 'error', text: fill(W.refused, { full: o.full, code: r.receipt?.code ?? '' }) }, 'error');
  return said(r.S, { sev: 'ok', text: fill(W.recorded, { full: o.full, read: dig(r.receipt?.read) }) }, 'ok');
}

// ------------------------------------------------------------------ the editor

/** What IntelliSense lists at the caret: after a schema, its objects; otherwise schemas, objects and keywords, each starting with what is typed. @param {any} S @param {any} D @param {any} tab @param {boolean} explicit */
export function suggestOf(S, D, tab, explicit) {
  const text = String(tab.text ?? ''), c = tab.sel?.[1] ?? text.length, W = D.surface.sql, T = D.kinds.areas.objectTypes;
  const m = /(?:(\[[^\]\n]*\]|[A-Za-z_][\w$#]*)\.)?(\[[^\]\n]*|[A-Za-z_][\w$#]*)?$/.exec(text.slice(0, c));
  const sch = m?.[1] ? bare(m[1]) : null, typed = m?.[2] ?? '', part = typed.replace(/^\[/, '');
  if (!sch && !part && !explicit) return null;
  const low = part.toLowerCase(), starts = (/** @type {string} */ s) => s.toLowerCase().startsWith(low);
  const objs = objectsOf(S, D, tab.db).filter((o) => o.state !== 'retired').sort((a, b) => a.full.localeCompare(b.full));
  const item = (/** @type {any} */ o, /** @type {string} */ label) => ({ label, insert: label, glyph: T[o.type]?.glyph ?? 'cube', kind: T[o.type]?.word ?? o.type });
  const items = sch
    ? objs.filter((o) => o.sch.toLowerCase() === sch.toLowerCase() && starts(o.name)).map((o) => item(o, o.name))
    : [...schemasOf(S, D, tab.db).filter((s) => starts(s.sch)).map((s) => ({ label: s.sch, insert: s.sch, glyph: 'folder', kind: W.suggestKinds.schema })),
      ...objs.filter((o) => starts(o.name) || starts(o.full)).map((o) => item(o, o.full)),
      ...D.kinds.sql.keywords.filter(starts).map((/** @type {string} */ k) => ({ label: k, insert: k, glyph: 'statement', kind: W.suggestKinds.keyword }))];
  if (!items.length || (items.length === 1 && items[0].insert.toLowerCase() === low && !explicit)) return null;
  return { tab: tab.id, from: c - typed.length, to: c, items, i: 0 };
}

/** A tab's text and selection after an edit, with the edit for the page to make through the text box's own undo. @param {any} S @param {any} tab @param {string} text @param {[number, number]} sel @param {any} [more] */
const edited = (S, tab, text, sel, more = {}) => ({ ...setTab(S, tab.id, { text, sel }), fx: { text, sel, ...more } });

/** Every match of the find in the tab, with the options set. @param {any} S @param {any} tab */
export const findsOf = (S, tab) => matchesOf(String(tab?.text ?? ''), String(S.form.find ?? ''), S.Q.find ?? {});

/** The next (or previous) match from the selection, wrapping round. @param {[number, number][]} all @param {[number, number]} sel @param {number} dir */
function nextOf(all, sel, dir) {
  if (!all.length) return null;
  if (dir > 0) return all.find(([a]) => a >= sel[1]) ?? all[0];
  return [...all].reverse().find(([, b]) => b <= sel[0]) ?? all[all.length - 1];
}

// ------------------------------------------------------------------ the one step for SQL's commands

/**
 * SQL's commands: open it; Object Explorer's nodes, objects, right-click menus and filter; tabs (open, move, close, save, open from a file);
 * execute, cancel, parse, the page's clock moving a run on, and a live run's ID and answer; the panes, the windows and the layout; the
 * grid's selection, copies and saves; the editor's edits, find and replace, go to line, IntelliSense and go to definition; menus and dialogs;
 * and what is typed. Returns the next state, or null when the command is not one of SQL's.
 * @param {any} S the state before (toast and fx cleared, counted) @param {any} c @param {any} D
 */
export function sqlStep(S, c, D) {
  const K = D.kinds.sql, W = D.surface.sql, Ts = W.toasts;
  if (c.area && D.kinds.areas[c.area]?.kind === 'sql') return sqlStep(S, { sql: D.kinds.areas[c.area].database }, D);
  if (c.tick != null) return tick(S, D, Number(c.tick));
  if (c.finish) return finish(S, D);
  // A live run's ID once its admission answered, and its answer once it ended: the tab it ran from, wherever the view stands.
  if (c.running) { const t = S.Q.tabs.find((/** @type {any} */ x) => x.id === c.running.tab); return t?.run?.live ? setTab(S, t.id, { run: { ...t.run, runId: c.running.runId } }) : S; }
  if (c.executed) return executed(S, D, c.executed, c.ran);
  if (c.sql) {
    const db = typeof c.sql === 'string' ? c.sql : null;
    const open = db ? [...new Set([...S.Q.open, `db:${db}`])] : S.Q.open;
    const T = { ...S, view: 'sql', sel: null, editor: null, panel: null, Q: { ...S.Q, open, shut: S.Q.shut.filter((/** @type {string} */ n) => n !== `db:${db}`) } };
    return T.Q.tabs.length ? T : withTab(T, { key: null, db: db ?? D.engineering.databases[0].id, title: fill(W.untitled, { n: 1 }), text: '', was: '' });
  }
  if (c.loaded) {
    const k = c.loaded.key;
    const T = { ...S, X: { ...S.X, src: { ...S.X.src, [k]: c.loaded } } };
    const o = objectOf(T, D, k);
    // A source that could not be read keeps its tab unread, saying why: never an empty editor that looks read.
    if (c.loaded.error || !o) return T;
    return { ...T, Q: { ...T.Q, tabs: T.Q.tabs.map((/** @type {any} */ t) => { if (t.key !== k || t.text != null) return t; const text = t.script ? scriptFor(T, D, o, t.script) ?? '' : openTextOf(T, D, o); return { ...t, text, was: t.script ? '' : text, ...(t.script ? {} : { base: o.digest }) }; }) } };
  }
  // A script handed over whole from elsewhere (a consumer's store to make): opened in a new tab on its database, ready for F5.
  if (c.draft) {
    const db = c.draft.db;
    const T = { ...S, view: 'sql', sel: null, editor: null, panel: null, Q: { ...S.Q, open: [...new Set([...S.Q.open, `db:${db}`])], shut: S.Q.shut.filter((/** @type {string} */ n) => n !== `db:${db}`) } };
    return withTab(T, { key: null, db, title: c.draft.title.replace(/\.sql$/i, ''), text: c.draft.text, was: '', file: c.draft.title });
  }
  if (S.view !== 'sql') return null;
  const tab = tabOf(S);
  if (c.caret) {
    if (!tab || (tab.sel?.[0] === c.caret[0] && tab.sel?.[1] === c.caret[1])) return S;
    const sg = S.Q.suggest;
    return setQ(setTab(S, tab.id, { sel: c.caret }), sg && (c.caret[1] < sg.from || c.caret[1] > sg.to + 64) ? { suggest: null } : {});
  }
  // Any command but these closes an open menu, and a suggestion list.
  if (S.Q.menu && !c.menu) S = setQ(S, { menu: null });
  if (S.Q.suggest && !(c.suggest || c.suggestMove != null || c.suggestPick != null || c.form?.sql != null)) S = setQ(S, { suggest: null });
  if (c.menu !== undefined) {
    if (!c.menu) return setQ(S, { menu: null });
    const m = c.menu;
    if (m.bar && S.Q.menu?.bar === m.bar && !m.hover) return setQ(S, { menu: null });
    let T = S;
    if (m.ctx === 'grid' && tab?.out?.grids?.[m.g] && m.r != null && !(tab.pick?.g === m.g && tab.pick.rs.some((/** @type {number[]} */ [r0, c0, r1, c1]) => m.r >= r0 && m.r <= r1 && m.c >= c0 && m.c <= c1))) T = setTab(T, tab.id, { pick: pickOf(tab.out.grids[m.g], tab.pick, { g: m.g, r: m.r, c: m.c }) });
    if (m.ctx === 'tab' && m.tab) T = setQ(T, { at: m.tab });
    return setQ(T, { menu: m });
  }
  if (c.dialog !== undefined) {
    if (c.dialog === 'goto' && tab?.text != null) return { ...setQ(S, { dialog: 'goto' }), form: { ...S.form, line: String(lineAt(tab.text, tab.sel?.[0] ?? 0)) }, fx: { focus: 'goto' } };
    return setQ(S, { dialog: c.dialog });
  }
  if (c.ui) {
    const L = D.look.sql;
    if (c.ui === 'reset') return setQ(S, { ui: uiOf(D) });
    const ui = { ...S.Q.ui };
    const clampTo = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.round(Math.max(lo, Math.min(hi, v)));
    for (const [k, v] of Object.entries(c.ui)) {
      if (v === 'toggle') ui[k] = !ui[k];
      else if (k === 'zoom' || k === 'gridZoom') ui[k] = v === '+' ? Math.min(L.zoomMax, ui[k] + L.zoomStep) : v === '-' ? Math.max(L.zoomMin, ui[k] - L.zoomStep) : v === '=' ? L[k] : clampTo(Number(v), L.zoomMin, L.zoomMax);
      else if (k === 'explorerW') ui[k] = clampTo(Number(v), L.explorerMin, L.explorerMax);
      else if (k === 'propsW') ui[k] = clampTo(Number(v), L.propsMin, L.propsMax);
      else if (k === 'paneH') ui[k] = Math.round(Math.max(L.paneMin, Number(v)));
      else ui[k] = v;
    }
    if (c.ui.paneMax && ui.paneMax) ui.paneHide = false;
    if (c.ui.paneHide && ui.paneHide) ui.paneMax = false;
    if (c.ui.explorerW != null) ui.explorerHide = false;
    if (c.ui.propsW != null) ui.propsHide = false;
    if (c.ui.paneH != null) ui.paneHide = false;
    if ((c.ui.explorerHide === 'toggle' && !ui.explorerHide) || (c.ui.propsHide === 'toggle' && !ui.propsHide)) ui.full = false;
    return setQ(S, { ui });
  }
  if (c.node) {
    const isOpen = nodeOpen(S, D, c.node);
    return setQ(S, { open: isOpen ? S.Q.open.filter((/** @type {string} */ n) => n !== c.node) : [...S.Q.open, c.node], shut: isOpen ? [...S.Q.shut, c.node] : S.Q.shut.filter((/** @type {string} */ n) => n !== c.node) });
  }
  if (c.collapse) return setQ(S, { open: [], shut: D.engineering.databases.map((/** @type {any} */ d) => `db:${d.id}`) });
  if (c.refresh) return { ...S, toast: Ts.refreshed };
  if (c.obj) {
    const had = S.Q.tabs.find((/** @type {any} */ t) => t.key === c.obj && !t.asWas && !t.script);
    if (had) return setQ(S, { at: had.id });
    const o = objectOf(S, D, c.obj);
    if (!o) return S;
    const text = openTextOf(S, D, o);
    return withTab(S, { key: o.key, db: o.db, title: o.full, text, was: text, base: o.digest });
  }
  if (c.script) {
    const o = objectOf(S, D, c.key);
    if (!o) return S;
    if (c.script === 'select' || (o.type === 'U' && c.script !== 'drop')) return withTab(S, { key: null, db: o.db, title: fill(W.scriptTitle, { full: o.full, how: W.commands.selectTop }), text: scriptFor(S, D, o, 'select'), was: '' });
    const id = { exec: 'scriptExec', create: 'scriptCreate', alter: 'scriptAlter', createOrAlter: 'scriptCreateOrAlter', drop: 'scriptDrop', dropCreate: 'scriptDropCreate' }[/** @type {string} */ (c.script)] ?? 'scriptCreate';
    return withTab(S, { key: o.key, script: c.script, db: o.db, title: fill(W.scriptTitle, { full: o.full, how: W.commands[id] }), text: scriptFor(S, D, o, c.script), was: '' });
  }
  if (c.props) return setQ(S, { props: c.props, ui: { ...S.Q.ui, propsHide: false, full: false } });
  if (c.newq) {
    const f = c.folder ? K.folders.find((/** @type {any} */ x) => x.id === c.folder) : null;
    const type = f?.types.find((/** @type {string} */ t) => D.kinds.areas.newSql[t]);
    const text = type ? fill(D.kinds.areas.newSql[type], { schema: schemasOf(S, D, c.newq)[0]?.sch ?? 'dbo', name: f.newName }) : '';
    return withTab(S, { key: null, db: c.newq, title: type ? fill(W.newTitle, { word: D.kinds.areas.objectTypes[type].word }) : fill(W.untitled, { n: S.Q.tabs.filter((/** @type {any} */ t) => !t.key).length + 1 }), text, was: '' });
  }
  if (c.opened) return { ...withTab(S, { key: null, db: tab?.db ?? D.engineering.databases[0].id, title: String(c.opened.name).replace(/\.sql$/i, ''), text: String(c.opened.text).replace(/\r\n/g, '\n'), was: String(c.opened.text).replace(/\r\n/g, '\n'), file: c.opened.name }), toast: fill(Ts.opened, { name: c.opened.name }) };
  if (c.tab) return setQ(S, { at: c.tab });
  if (c.moveTab) {
    const t = S.Q.tabs.find((/** @type {any} */ x) => x.id === c.moveTab.id);
    if (!t || c.moveTab.id === c.moveTab.before) return S;
    const rest = S.Q.tabs.filter((/** @type {any} */ x) => x.id !== t.id);
    const i = c.moveTab.before ? rest.findIndex((/** @type {any} */ x) => x.id === c.moveTab.before) : rest.length;
    return setQ(S, { tabs: [...rest.slice(0, i < 0 ? rest.length : i), t, ...rest.slice(i < 0 ? rest.length : i)] });
  }
  if (c.close) {
    const t = S.Q.tabs.find((/** @type {any} */ x) => x.id === c.close);
    if (!t) return S;
    if (!c.force && !c.save && (t.run || dirtyOf(t))) return setQ(S, { dialog: { confirm: t.id, running: !!t.run }, at: t.id });
    const fx = c.save ? { download: { name: fill(K.scripts.file, { title: fileName(t.title) }), type: K.formats.sql.type, text: t.text ?? '' } } : null;
    const i = S.Q.tabs.findIndex((/** @type {any} */ x) => x.id === c.close);
    const tabs = S.Q.tabs.filter((/** @type {any} */ x) => x.id !== c.close);
    return { ...setQ(S, { tabs, dialog: null, at: S.Q.at === c.close ? tabs[Math.min(i, tabs.length - 1)]?.id ?? null : S.Q.at }), ...(fx ? { fx } : {}) };
  }
  if (c.closeAll || c.closeOthers) {
    const keep = S.Q.tabs.filter((/** @type {any} */ t) => t.id === c.closeOthers || t.run || dirtyOf(t));
    const kept = keep.filter((/** @type {any} */ t) => t.id !== c.closeOthers).length;
    return { ...setQ(S, { tabs: keep, at: keep.some((/** @type {any} */ t) => t.id === S.Q.at) ? S.Q.at : keep[0]?.id ?? null }), toast: kept ? fill(W.keptOpen, { n: kept }) : null };
  }
  if (c.pane) return setQ(S, { pane: c.pane, ui: { ...S.Q.ui, paneHide: false } });
  if (c.usedb) return tab && !tab.key ? setTab(S, tab.id, { db: c.usedb }) : S;
  if (c.exec) return execute(S, D, !!c.live);
  if (c.cancel) return cancel(S, D, typeof c.cancel === 'string' ? c.cancel : undefined, c.ran);
  if (c.parse) return parse(S, D, !!c.live);
  if (c.recordNow) return recordInstalled(S, D, c.recordNow, c.ran);
  if (c.asWas) {
    const w = S.Q.was[c.asWas];
    const o = w ? objectOf(S, D, w.key) : null;
    if (!o) return S;
    return withTab(S, { key: o.key, db: o.db, title: fill(W.asWasTitle, { full: o.full }), text: scriptOf(D, w.source), was: '', asWas: c.asWas });
  }
  // The results: what is selected, copied and saved, and each column's width.
  if (c.pick) {
    const grid = tab?.out?.grids?.[c.pick.g];
    return grid ? setTab(S, tab.id, { pick: pickOf(grid, tab.pick ?? null, c.pick) }) : S;
  }
  if (c.colw) {
    const grid = tab?.out?.grids?.[c.colw.g];
    if (!grid) return S;
    const w = [...(tab.colw?.[c.colw.g] ?? widthsOf(D, grid))];
    w[c.colw.c] = c.colw.fit ? widthsOf(D, grid)[c.colw.c] : Math.round(Math.max(D.look.sql.colMin, Math.min(D.look.sql.colMax, Number(c.colw.w))));
    return setTab(S, tab.id, { colw: { ...tab.colw, [c.colw.g]: w } });
  }
  if (c.copy) {
    if (['cells', 'headers', 'csv', 'json'].includes(c.copy)) {
      const g = Number(c.g ?? tab?.pick?.g ?? 0), grid = tab?.out?.grids?.[g];
      if (!grid || !tab.pick || tab.pick.g !== g) return { ...S, toast: Ts.noSelection };
      const r = copyOf(D, grid, tab.pick, c.copy);
      return { ...S, fx: { copy: r.text }, toast: fill({ cells: Ts.copied, headers: Ts.copiedHeaders, csv: Ts.copiedCsv, json: Ts.copiedJson }[/** @type {string} */ (c.copy)], { n: r.n }) };
    }
    if (c.copy === 'name' || c.copy === 'script') {
      const o = objectOf(S, D, c.key);
      if (!o) return S;
      if (c.copy === 'name') return { ...S, fx: { copy: `[${o.sch}].[${o.name}]` }, toast: fill(Ts.copiedName, { what: `[${o.sch}].[${o.name}]` }) };
      const text = scriptFor(S, D, o, 'create');
      return text == null ? { ...S, toast: Ts.noSource } : { ...S, fx: { copy: text }, toast: fill(Ts.copiedScript, { what: o.full }) };
    }
    if (c.copy === 'title') { const t = S.Q.tabs.find((/** @type {any} */ x) => x.id === (c.tab ?? S.Q.at)); return t ? { ...S, fx: { copy: t.title }, toast: fill(Ts.copiedName, { what: t.title }) } : S; }
    const msgs = tab?.out?.msgs ?? [];
    const pick = c.copy === 'msg' ? msgs.slice(Number(c.i), Number(c.i) + 1) : msgs;
    return pick.length ? { ...S, fx: { copy: pick.map((/** @type {any} */ m) => m.text).join('\r\n') }, toast: fill(Ts.copiedMsgs, { n: pick.length }) } : S;
  }
  if (c.save) {
    const g = Number(c.g ?? tab?.pick?.g ?? 0), grid = tab?.out?.grids?.[g];
    if (!grid) return { ...S, toast: Ts.noResults };
    const name = fill(K.scripts.results, { title: fileName(tab.title), ext: c.save });
    return { ...S, fx: { download: { name, type: K.formats[c.save].type, text: saveOf(D, grid, c.save) } }, toast: fill(Ts.saved, { n: grid.rows.length, name }) };
  }
  // The editor: the page's own commands, an edit through its undo, find and replace, go to a line, IntelliSense and go to definition.
  if (c.op) {
    if (c.op === 'open') return { ...S, fx: { open: true } };
    if (c.op === 'db') return { ...S, fx: { focus: 'db' } };
    if (!tab) return S;
    if (c.op === 'save') { const t = S.Q.tabs.find((/** @type {any} */ x) => x.id === (c.tab ?? S.Q.at)) ?? tab; const name = fill(K.scripts.file, { title: fileName(t.title) }); return { ...setTab(S, t.id, { file: name }), fx: { download: { name, type: K.formats.sql.type, text: t.text ?? '' } }, toast: fill(Ts.savedQuery, { name }) }; }
    if (['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll'].includes(c.op)) return { ...S, fx: { native: c.op } };
    if (tab.text == null) return S;
    const [a, b] = tab.sel ?? [0, 0];
    const r = editOf(D, tab.text, a, b, c.op);
    return r.text === tab.text ? S : edited(S, tab, r.text, r.sel);
  }
  if (c.find !== undefined) {
    if (!c.find) return setQ(S, { find: null });
    const seed = tab?.text != null && tab.sel && tab.sel[1] > tab.sel[0] && !tab.text.slice(tab.sel[0], tab.sel[1]).includes('\n') ? tab.text.slice(tab.sel[0], tab.sel[1]) : null;
    return { ...setQ(S, { find: { ...(S.Q.find ?? {}), replace: c.find === 'replace' } }), form: seed ? { ...S.form, find: seed } : S.form, fx: { focus: 'find' } };
  }
  if (c.findOpt) return setQ(S, { find: { ...(S.Q.find ?? {}), [c.findOpt]: !S.Q.find?.[c.findOpt] } });
  if (c.findNext) {
    if (!tab || tab.text == null) return S;
    if (!String(S.form.find ?? '')) return { ...setQ(S, { find: { ...(S.Q.find ?? {}), replace: false } }), fx: { focus: 'find' } };
    const m = nextOf(findsOf(S, tab), tab.sel ?? [0, 0], c.findNext);
    return m ? { ...setTab(S, tab.id, { sel: m }), fx: { select: m } } : { ...S, toast: fill(W.notFound, { find: S.form.find }) };
  }
  if (c.replaceOne) {
    if (!tab || tab.text == null) return S;
    const all = findsOf(S, tab), sel = tab.sel ?? [0, 0];
    const hit = all.find(([a, b]) => a === sel[0] && b === sel[1]);
    if (!hit) { const m = nextOf(all, sel, 1); return m ? { ...setTab(S, tab.id, { sel: m }), fx: { select: m } } : { ...S, toast: fill(W.notFound, { find: S.form.find }) }; }
    const piece = S.Q.find?.regex ? tab.text.slice(hit[0], hit[1]).replace(new RegExp(String(S.form.find), S.Q.find?.case ? '' : 'i'), String(S.form.with ?? '')) : String(S.form.with ?? '');
    const text = tab.text.slice(0, hit[0]) + piece + tab.text.slice(hit[1]);
    const after = [hit[0] + piece.length, hit[0] + piece.length];
    const T = { ...S, Q: { ...S.Q, tabs: S.Q.tabs.map((/** @type {any} */ t) => (t.id === tab.id ? { ...t, text } : t)) } };
    const m = nextOf(findsOf(T, { ...tab, text }), /** @type {[number, number]} */ (after), 1);
    return edited(S, tab, text, m ?? /** @type {[number, number]} */ (after));
  }
  if (c.replace) {
    const find = String(S.form.find ?? '');
    if (!tab || tab.text == null || !find) return S;
    const all = findsOf(S, tab);
    if (!all.length) return { ...S, toast: fill(W.notFound, { find }) };
    let text = '', from = 0;
    const re = S.Q.find?.regex ? new RegExp(find, S.Q.find?.case ? '' : 'i') : null;
    for (const [a, b] of all) { text += tab.text.slice(from, a) + (re ? tab.text.slice(a, b).replace(re, String(S.form.with ?? '')) : String(S.form.with ?? '')); from = b; }
    text += tab.text.slice(from);
    return { ...edited(S, tab, text, /** @type {[number, number]} */ ([0, 0]), { keep: true }), toast: fill(W.replaced, { n: all.length }) };
  }
  if (c.gotoLine || c.line) {
    if (!tab || tab.text == null) return S;
    const n = Math.max(1, Math.min(String(tab.text).split('\n').length, Number(c.line ?? S.form.line) || 1));
    const at = lineStart(tab.text, n);
    return { ...setQ(setTab(S, tab.id, { sel: [at, at] }), { dialog: null }), fx: { select: [at, at], focus: 'editor' } };
  }
  if (c.suggest) {
    if (!tab || tab.text == null) return S;
    return setQ(S, { suggest: suggestOf(S, D, tab, c.suggest === true) });
  }
  if (c.suggestMove != null) {
    const sg = S.Q.suggest;
    return sg ? setQ(S, { suggest: { ...sg, i: (sg.i + c.suggestMove + sg.items.length) % sg.items.length } }) : S;
  }
  if (c.suggestPick != null) {
    const sg = S.Q.suggest, it = sg?.items[c.suggestPick];
    if (!sg || !it || !tab || tab.id !== sg.tab) return setQ(S, { suggest: null });
    const text = tab.text.slice(0, sg.from) + it.insert + tab.text.slice(sg.to);
    const at = sg.from + it.insert.length;
    return setQ(edited(S, tab, text, [at, at]), { suggest: null });
  }
  if (c.definition) {
    if (!tab || tab.text == null) return S;
    const id = identAt(D, tab.text, tab.sel?.[0] ?? 0);
    const o = !id ? null : id.sch ? objectOf(S, D, `${tab.db}:${id.sch}.${id.name}`) : objectsOf(S, D, tab.db).find((x) => x.name.toLowerCase() === id.name.toLowerCase() && x.state !== 'retired');
    return o ? sqlStep(S, { obj: o.key }, D) : { ...S, toast: fill(Ts.noDef, { name: id ? (id.sch ? `${id.sch}.${id.name}` : id.name) : '—', db: dbsOf(D).find((/** @type {any} */ d) => d.id === tab.db)?.name ?? tab.db }) };
  }
  if (c.form) {
    const { sql, ...rest } = c.form;
    let T = { ...S, form: { ...S.form, ...rest } };
    if (sql !== undefined) { const t = tabOf(T); if (t && t.text != null) T = setTab(T, t.id, { text: sql }); }
    return T;
  }
  if (c.up) {
    if (S.Q.suggest) return setQ(S, { suggest: null });
    if (S.Q.menu) return setQ(S, { menu: null });
    if (S.Q.dialog) return setQ(S, { dialog: null });
    if (S.Q.find) return { ...setQ(S, { find: null }), fx: { focus: 'editor' } };
    if (S.Q.ui.full) return setQ(S, { ui: { ...S.Q.ui, full: false } });
    return S.form.filter ? { ...S, form: { ...S.form, filter: '' } } : S;
  }
  return null;
}

/** Whether a node of Object Explorer is open: as the person left it, else a database, and a folder small enough to read at a glance. @param {any} S @param {any} D @param {string} id */
export function nodeOpen(S, D, id) {
  if (S.Q.open.includes(id)) return true;
  if (S.Q.shut.includes(id)) return false;
  if (id.startsWith('db:')) return true;
  const [, db, folder] = id.split(':');
  const f = D.kinds.sql.folders.find((/** @type {any} */ x) => x.id === folder);
  return !!f && objectsOf(S, D, db).filter((o) => f.types.includes(o.type) && o.state !== 'retired').length <= D.look.sql.openUnder;
}

export { spanOf };
