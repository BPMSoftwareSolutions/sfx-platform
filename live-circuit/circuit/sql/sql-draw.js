// @ts-check
/**
 * SQL drawn, as SSMS lays it out: the menu bar and the toolbar (kinds.json `sql.menus`, `sql.toolbar`), Object Explorer on the left and
 * Properties on the right, each resized by its splitter and hidden to a dock that brings it back; the document well of tabs; the editor
 * (zoomed, wrapped or not, its line numbers shown or not, the caret's line lit, a find's matches marked), its find box, IntelliSense's list
 * and the line of guides over it; the results pane under its splitter (Results as a grid of selectable cells, or as text, Messages and
 * History), maximized or hidden; the status bar (what the query did, the database, who runs it and through what, how long, how many rows,
 * where the caret is, and each zoom's slider); the menus a right-click opens; and the dialogs. Every word is surface.json `sql`, every size
 * look.json `sql`. Pure: a state in, markup out.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/sql-draw.js, at the revision the
 * adoption commit names) as the platform's own, drawn by the workbench's engine. Its departures:
 *   - Object Explorer draws a database whose inventory read has not answered as that absence: its command, the code it answered and why.
 *   - History says the record is not read where its read has not answered.
 *   - A need's popup says what its command does in data/commands.json's words, the one table of what each command does.
 *   - A result longer than execute-estate-sql's answer carries says so over its grid.
 *   - The status bar says when what was asked is not available yet.
 */
import { esc } from '../workbench/js/draw.js';
import { picHtml } from '../api-catalogue/js/art.js';
import { btn, icon } from '../workbench/js/lens.js';
import { commandOf } from '../api-catalogue/js/engineering-of.js';
import { historyOf, linksOf, objectOf, objectsOf, runByOf } from '../api-catalogue/js/engineering.js';
import { clock, cmdOf, dbsOf, dig, dirtyOf, enabledOf, fill, findsOf, nodeOpen, num, onOf, tabOf, unreadDbOf, when } from './sql.js';
import { isOn, spanOf, textOf, widthsOf } from './sql-grid.js';
import { posOf } from './sql-text.js';

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/**
 * A button the page and the scenes both press: its part, its command, then anything else it carries (a popup's words, a right-click menu,
 * its pressed state), so a scene reads its command where a person's click does.
 * @param {string} t @param {any} c @param {string} inner @param {string} [cls] @param {boolean} [off] @param {string} [more]
 */
const bt = (t, c, inner, cls = '', off = false, more = '') => `<button type="button" class="${cls}" data-t="${esc(t)}" data-cmd="${cmd(c)}"${more}${off ? ' disabled aria-disabled="true"' : ''}>${inner}</button>`;
/** A key as SSMS names it (surface.json `sql.keyNames`). @param {any} D @param {string} k */
const keyName = (D, k) => k.split(/([+ ])/).map((p) => D.surface.sql.keyNames[p] ?? p).join('');
/** A command's first key, named. @param {any} D @param {string} id */
const keyOf = (D, id) => { const k = D.kinds.sql.commands[id]?.keys?.[0]; return k ? keyName(D, k) : ''; };
/** A command's words with its key, for a title. @param {any} D @param {string} id */
const titleOf = (D, id) => { const k = keyOf(D, id); return `${D.surface.sql.commands[id]}${k ? ` (${k})` : ''}`; };

// ------------------------------------------------------------------ the editor's text

/**
 * T-SQL, highlighted line by line (keywords, strings, comments, numbers, variables, names in brackets), the caret's line lit and a find's
 * matches marked (the one selected stronger).
 * @param {any} D @param {string} text @param {{ cur?: number, marks?: [number, number][], hit?: [number, number] | null }} [o]
 */
export function highlight(D, text, o = {}) {
  const kw = new Set(D.kinds.sql.keywords.map((/** @type {string} */ k) => k.toUpperCase()));
  const re = /(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|(N?'(?:[^']|'')*'?)|(@@?\w+)|(\[[^\]\n]*\]?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w#$]*)|([^]?)/g;
  const marks = o.marks ?? [], hit = o.hit ?? null;
  /** @type {string[][]} */
  const lines = [[]];
  let k = 0;
  /** A piece of text at an offset, in its class, cut where a match starts or ends. @param {string} s @param {number} at @param {string} cls */
  const piece = (s, at, cls) => {
    const cuts = new Set([0, s.length]);
    for (const [a, b] of marks) { if (b <= at || a >= at + s.length) continue; cuts.add(Math.max(0, a - at)); cuts.add(Math.min(s.length, b - at)); }
    const xs = [...cuts].sort((p, q) => p - q);
    for (let i = 0; i < xs.length - 1; i += 1) {
      const part = s.slice(xs[i], xs[i + 1]), from = at + xs[i];
      const m = marks.find(([a, b]) => from >= a && from < b);
      part.split('\n').forEach((p, j) => {
        if (j) lines.push([]);
        if (!p) return;
        let h = cls ? `<span class="${cls}">${esc(p)}</span>` : esc(p);
        if (m) h = `<mark${hit && hit[0] === m[0] && hit[1] === m[1] ? ' class="hit"' : ''}>${h}</mark>`;
        lines[lines.length - 1].push(h);
      });
    }
  };
  for (const m of String(text).matchAll(re)) {
    if (!m[0]) break;
    const at = /** @type {number} */ (m.index);
    k = at;
    if (m[1]) piece(m[1], at, 'c'); else if (m[2]) piece(m[2], at, 's'); else if (m[3]) piece(m[3], at, 'v'); else if (m[4]) piece(m[4], at, 'b'); else if (m[5]) piece(m[5], at, 'n');
    else if (m[6]) piece(m[6], at, kw.has(m[6].toUpperCase()) ? 'k' : ''); else piece(m[0], at, '');
  }
  void k;
  return lines.map((l, i) => `<span class="l${o.cur === i + 1 ? ' cur' : ''}"><i>${i + 1}</i>${l.join('')}</span>`).join('');
}

// ------------------------------------------------------------------ menus

/**
 * A menu: each item a command with its glyph, its words and its key, ticked when it is a setting that is on, disabled when it can't be used
 * now; a separator; or the open tabs. A right-click menu on an object keeps the items for its kind, and Record What's Installed for one
 * changed outside the record.
 * @param {any} S @param {any} D @param {any[]} items @param {string} prefix @param {any} ctx
 */
function menuOf(S, D, items, prefix, ctx) {
  const W = D.surface.sql, C = D.kinds.sql.commands;
  const o = ctx.key ? objectOf(S, D, ctx.key) : null;
  const list = items.filter((it) => typeof it === 'string' || ((!it.types || (o && it.types.includes(o.type))) && (!it.drift || o?.drift))).map((it) => {
    if (it === '-') return '<hr>';
    if (it === '@tabs') return S.Q.tabs.length ? S.Q.tabs.map((/** @type {any} */ t) => bt(`${prefix}:tab:${t.id}`, { tab: t.id }, `<i class="sx-mck">${t.id === S.Q.at ? icon('check') : ''}</i>${icon(t.run ? 'hourglass' : 'statement')}<span>${esc(t.title)}${dirtyOf(t) ? ' *' : ''}</span>`, `sx-mi${t.id === S.Q.at ? ' on' : ''}`, false, ' role="menuitemradio"')).join('') : `<p class="sx-mnone">${esc(W.tabsNone)}</p>`;
    const id = typeof it === 'string' ? it : it.id;
    const on = onOf(S, D, id), k = keyOf(D, id);
    return bt(`${prefix}:${id}`, cmdOf(S, D, id, ctx), `<i class="sx-mck">${on ? icon('check') : ''}</i>${icon(C[id].glyph)}<span>${esc(W.commands[id])}</span>${k ? `<kbd>${esc(k)}</kbd>` : ''}`, `sx-mi${on ? ' on' : ''}`, !enabledOf(S, D, id, ctx), on == null ? ' role="menuitem"' : ` role="menuitemcheckbox" aria-checked="${on}"`);
  });
  // Separators only between items: none first, last or twice.
  const kept = list.filter((x, i) => x !== '<hr>' || (i > 0 && i < list.length - 1 && list[i - 1] !== '<hr>'));
  return kept.join('');
}

/** The menu bar: each menu, the one open dropped under it. @param {any} S @param {any} D */
function menubarOf(S, D) {
  const W = D.surface.sql;
  const bar = D.kinds.sql.menus.map((/** @type {any} */ m) => {
    const open = S.Q.menu?.bar === m.id;
    return `<span class="sx-mb">${bt(`menu:${m.id}`, { menu: { bar: m.id } }, `<span>${esc(W.menus[m.id])}</span>`, `sx-mbb${open ? ' on' : ''}`, false, ` aria-haspopup="menu" aria-expanded="${open}" data-bar="${esc(m.id)}"`)}${open ? `<div class="sx-menu" role="menu" aria-label="${esc(W.menus[m.id])}">${menuOf(S, D, m.items, 'mi', {})}</div>` : ''}</span>`;
  }).join('');
  return `<nav class="sx-menubar" role="menubar" aria-label="${esc(W.menubar)}">${bar}${S.Q.ui.full ? bt('sql:exitFull', { ui: { full: false } }, `${icon('collapse')}<span>${esc(W.exitFull)}</span><kbd>${esc(keyOf(D, 'full'))}</kbd>`, 'sx-exitfull') : ''}</nav>`;
}

/** The right-click menu open, where it was opened. @param {any} S @param {any} D */
function contextOf(S, D) {
  const m = S.Q.menu;
  if (!m?.ctx) return '';
  const items = D.kinds.sql.context[m.ctx] ?? [];
  const at = m.at ? ` style="left:${Math.round(m.at[0])}px;top:${Math.round(m.at[1])}px"` : '';
  return `<div class="sx-menu sx-ctx${m.at ? '' : ' at-default'}" role="menu"${at}>${menuOf(S, D, items, 'ctx', { key: m.key, tab: m.tab, g: m.g, i: m.i })}</div>`;
}

// ------------------------------------------------------------------ the toolbar

/** The toolbar: each command an icon with its words and key in its title, the database picker, and Execute, the square while a query runs. @param {any} S @param {any} D */
function toolbarOf(S, D) {
  const W = D.surface.sql, K = D.kinds.sql, tab = tabOf(S);
  const dbs = dbsOf(D), db = tab?.db ?? dbs[0].id;
  const items = K.toolbar.map((/** @type {string} */ it) => {
    if (it === '|') return '<i class="sx-sep" aria-hidden="true"></i>';
    if (it === '@db') return `<span class="sx-dbs" role="radiogroup" aria-label="${esc(W.dbs)}">${dbs.map((d) => btn(`usedb:${d.id}`, { usedb: d.id }, `${picHtml(D, d.art, d.glyph)}<span>${esc(d.name)}</span>`, `sx-db-b${d.id === db ? ' on' : ''}`, !!tab?.key && d.id !== db)).join('')}</span>`;
    if (it === '@exec') return tab?.run
      ? bt('sql:cancel', cmdOf(S, D, 'cancel'), `${icon('stop')}<span>${esc(W.cancel)}</span><kbd>${esc(W.cancelKey)}</kbd>`, 'tb sx-tb sx-exec is-running', false, ` title="${esc(titleOf(D, 'cancel'))}"`)
      : bt('sql:exec', cmdOf(S, D, 'exec'), `${icon('play')}<span>${esc(W.exec)}</span><kbd>${esc(W.execKey)}</kbd>`, 'tb primary sx-tb sx-exec', !enabledOf(S, D, 'exec'), ` title="${esc(titleOf(D, 'exec'))}"`);
    const on = onOf(S, D, it), worded = K.worded.includes(it);
    return bt(`sql:${it}`, cmdOf(S, D, it), `${icon(K.commands[it].glyph)}${worded ? `<span>${esc(it === 'new' ? W.query : W.commands[it])}</span>${keyOf(D, it) ? `<kbd>${esc(keyOf(D, it))}</kbd>` : ''}` : `<span class="sr">${esc(W.commands[it])}</span>`}`, `tb sx-tb${worded ? '' : ' icon-only'}${on ? ' on' : ''}`, !enabledOf(S, D, it), ` title="${esc(titleOf(D, it))}"${on == null ? '' : ` aria-pressed="${on}"`}`);
  }).join('');
  return `<div class="sx-toolbar" role="toolbar" aria-label="${esc(W.toolbar)}">${items}</div>`;
}

// ------------------------------------------------------------------ Object Explorer and Properties

/**
 * Object Explorer: its header's commands, the filter, each database, its folders by kind, every object (dragged into the editor, right-clicked
 * for its menu); a database whose inventory has not answered, as that.
 * @param {any} S @param {any} D
 */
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
        return `<button type="button" class="sx-row sx-obj${o.key === open ? ' on' : ''}${o.drift ? ' drift' : ''}${o.state ? ` st-${o.state}` : ''}" data-t="${esc(t)}" data-cmd="${cmd({ obj: o.key })}" data-menu="${cmd({ menu: { ctx: 'obj', key: o.key } })}" draggable="true" data-drag="${esc(`[${o.sch}].[${o.name}]`)}"${mark}>${icon(T[o.type]?.glyph ?? 'cube', `tone-${T[o.type]?.tone ?? 'plain'}`)}<span>${esc(o.full)}</span>${o.drift ? `<i class="sx-flag">${icon('stale')}</i>` : ''}${o.state === 'created' || o.state === 'revised' ? `<i class="sx-flag ok">${icon('check')}</i>` : ''}</button>`;
      }).join('') : '';
      return `${head}${rows ? `<div class="sx-kids">${rows}</div>` : ''}`;
    }).join('');
    // A database whose inventory has not answered: that, its command, the code it answered and why; never empty folders.
    const absent = u ? `<p class="sx-none sx-absent${u.reading ? '' : ' warn'}" data-t="absent:${esc(d.id)}">${icon(u.reading ? 'hourglass' : Wa.glyph)}<span>${esc(u.reading ? fill(Wa.reading, u) : `${fill(Wa.short, u)}. ${fill(Wa.canvas, u)}`)}</span></p>` : '';
    return `<div class="sx-row sx-db">${btn(`node:${d.id}`, { node: `db:${d.id}` }, `${icon(dbOpen ? 'chev-down' : 'chev-right', 'sx-tw')}${picHtml(D, d.art, d.glyph)}<span>${esc(d.name)}</span><small>${esc(d.word)}</small>`, 'sx-node')}</div>${dbOpen ? `<div class="sx-kids">${absent || folders || `<p class="sx-none">${esc(W.none)}</p>`}</div>` : ''}`;
  }).join('');
  const acts = K.explorerBar.map((/** @type {string} */ id) => bt(`oe:${id}`, cmdOf(S, D, id), `${icon(id === 'explorer' ? 'x' : K.commands[id].glyph)}<span class="sr">${esc(id === 'explorer' ? W.hideExplorer : W.commands[id])}</span>`, 'sx-x', false, ` title="${esc(id === 'explorer' ? `${W.hideExplorer} (${keyOf(D, id)})` : titleOf(D, id))}"`)).join('');
  return `<aside class="sx-explorer" aria-label="${esc(W.explorer)}"><header class="sx-h">${icon('layers')}<b>${esc(W.explorer)}</b><span class="sx-hacts">${acts}</span></header><label class="sx-filter">${icon('search')}<input data-t="input:filter" data-form="filter" value="${esc(S.form.filter ?? '')}" placeholder="${esc(W.filterHint)}" aria-label="${esc(W.filter)}" autocomplete="off" spellcheck="false"></label><div class="sx-tree" role="tree">${dbs}</div></aside>`;
}

/** Properties, as SSMS's window lists them: the object open (or picked in Object Explorer), then the query's connection, its last execution and the editor. @param {any} S @param {any} D */
function propsOf(S, D) {
  const W = D.surface.sql, P = W.props, E = D.surface.engineering, T = D.kinds.areas.objectTypes;
  const tab = tabOf(S), key = S.Q.props ?? tab?.key ?? null, o = key ? objectOf(S, D, key) : null;
  /** @type {[string, [string, string][]][]} */
  const groups = [];
  if (o) {
    const l = linksOf(S, D, o.key), rb = runByOf(D, o.full);
    groups.push([P.groups.general, [[P.keys.name, o.name], [P.keys.schema, o.sch], [P.keys.type, T[o.type]?.word ?? o.type], [P.keys.database, dbsOf(D).find((/** @type {any} */ d) => d.id === o.db)?.name ?? o.db], [P.keys.modified, when(o.modified)]]]);
    groups.push([P.groups.size, [[P.keys.size, o.type === 'U' ? fill(E.tiles.cols, { n: o.cols ?? 0 }) : fill(E.tiles.chars, { n: num(o.len) })]]]);
    if (o.db === 'estate') groups.push([P.groups.record, [[P.keys.digest, dig(o.digest)], [P.keys.recorded, o.last?.after ? String(o.last.after).slice(0, 12) : P.never], [P.keys.last, o.last ? `${when(o.last.change[1])} · ${o.last.change[2]}` : P.never], [P.keys.drift, o.drift ? P.yes : P.no]]]);
    groups.push([P.groups.relations, [[P.keys.uses, (l?.uses ?? []).join('\n') || String(o.uses ?? 0)], [P.keys.usedBy, (l?.usedBy ?? []).join('\n') || String(o.usedBy ?? 0)], [P.keys.runBy, rb.map(([c, op]) => `${c} · ${op}`).join('\n') || E.tiles.runByNone]]]);
  }
  if (tab) {
    const out = tab.out, via = D.kinds.areas.needs['sql-any'].capability, text = String(tab.text ?? '');
    groups.push([P.groups.connection, [[P.keys.database, dbsOf(D).find((/** @type {any} */ d) => d.id === tab.db)?.name ?? tab.db], [P.keys.login, W.status.as], [P.keys.via, via]]]);
    if (out) groups.push([P.groups.execution, [[P.keys.state, W.status[tab.run ? 'running' : out.state] ?? out.state], [P.keys.elapsed, clock(out.ms)], [P.keys.rows, num(out.rows)], [P.keys.batches, String(out.batches ?? 0)]]]);
    groups.push([P.groups.editor, [[P.keys.title, tab.title], [P.keys.lines, num(text.split('\n').length)], [P.keys.chars, num(text.length)], [P.keys.file, tab.file ?? '—']]]);
  }
  const body = groups.length ? groups.map(([h, rows]) => `<h4>${esc(h)}</h4><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`).join('') : `<p class="sx-none">${esc(P.none)}</p>`;
  return `<aside class="sx-props" aria-label="${esc(P.title)}"><header class="sx-h">${icon('panel-right')}<b>${esc(o ? `${P.title} · ${o.full}` : P.title)}</b><span class="sx-hacts">${bt('props:hide', cmdOf(S, D, 'props'), `${icon('x')}<span class="sr">${esc(P.hide)}</span>`, 'sx-x', false, ` title="${esc(`${P.hide} (${keyOf(D, 'props')})`)}"`)}</span></header><div class="sx-pg">${body}</div></aside>`;
}

/** A splitter: dragged, moved with the arrow keys, or double-clicked back to where it starts. @param {any} S @param {any} D @param {'explorer' | 'props' | 'pane'} id */
function splitOf(S, D, id) {
  const L = D.look.sql, u = S.Q.ui;
  const [now, lo, hi] = id === 'explorer' ? [u.explorerW, L.explorerMin, L.explorerMax] : id === 'props' ? [u.propsW, L.propsMin, L.propsMax] : [u.paneH, L.paneMin, 2000];
  return `<div class="sx-split ${id === 'pane' ? 'h' : 'v'}" role="separator" aria-orientation="${id === 'pane' ? 'horizontal' : 'vertical'}" tabindex="0" data-split="${id}" aria-valuenow="${now}" aria-valuemin="${lo}" aria-valuemax="${hi}" aria-label="${esc(D.surface.sql.split[id])}" title="${esc(D.surface.sql.split[id])}"></div>`;
}

/** A hidden window's dock, which brings it back. @param {any} S @param {any} D @param {'explorer' | 'props' | 'pane'} id */
const dockOf = (S, D, id) => bt(`dock:${id}`, cmdOf(S, D, id), `${icon(D.kinds.sql.commands[id].glyph)}<span>${esc(D.surface.sql.dock[id])}</span>`, `sx-dock d-${id}`, false, ` title="${esc(titleOf(D, id))}"`);

// ------------------------------------------------------------------ the document well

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

/** The tabs: each its glyph, its title and a mark when changed, dragged to reorder, closed by its × or a middle click, right-clicked for its menu. @param {any} S @param {any} D */
function tabsOf(S, D) {
  const W = D.surface.sql;
  const tabs = S.Q.tabs.map((/** @type {any} */ t) => {
    const g = t.run ? 'hourglass' : t.key ? D.kinds.areas.objectTypes[objectOf(S, D, t.key)?.type ?? '']?.glyph ?? 'cube' : 'statement';
    return `<span class="sx-tab${t.id === S.Q.at ? ' on' : ''}${t.run ? ' is-running' : ''}" draggable="true" data-tab="${esc(t.id)}">${bt(`tab:${t.id}`, { tab: t.id }, `${icon(g, t.run ? 'sx-spin' : '')}<span>${esc(t.title)}${t.run ? ` <em>${esc(W.executing)}</em>` : ''}</span>${dirtyOf(t) ? `<i class="sx-dirty" title="${esc(W.dirty)}">●</i>` : ''}`, 'sx-tb-t', false, ` data-menu="${cmd({ menu: { ctx: 'tab', tab: t.id } })}" title="${esc(t.title)}"`)}${btn(`close:${t.id}`, { close: t.id }, `${icon('x')}<span class="sr">${esc(fill(W.close, { title: t.title }))}</span>`, 'sx-x')}</span>`;
  }).join('');
  const db = tabOf(S)?.db ?? dbsOf(D)[0].id;
  return `<nav class="sx-tabs">${tabs}${btn('tab:new', { newq: db }, `${icon('plus')}<span class="sr">${esc(W.query)}</span>`, 'sx-x sx-new')}</nav>`;
}

/** The find box: what to find and its options, where the selection stands among the matches, and Replace when it is open. @param {any} S @param {any} D @param {any} tab */
function findOf(S, D, tab) {
  const F = S.Q.find, W = D.surface.sql, Fw = W.findW;
  if (!F || !tab || tab.text == null) return '';
  const all = findsOf(S, tab), sel = tab.sel ?? [0, 0];
  const i = all.findIndex(([a, b]) => a === sel[0] && b === sel[1]);
  const count = !String(S.form.find ?? '') ? '' : all.length ? fill(Fw.count, { i: i >= 0 ? i + 1 : '?', n: all.length }) : Fw.none;
  const opt = (/** @type {string} */ id, /** @type {string} */ label) => bt(`find:${id}`, { findOpt: id }, `<b>${esc(label)}</b>`, `sx-fo${F[id] ? ' on' : ''}`, false, ` title="${esc(Fw[id])}" aria-pressed="${!!F[id]}"`);
  return `<div class="sx-find" role="search" aria-label="${esc(Fw.aria)}">${bt('find:toggle', { find: F.replace ? 'find' : 'replace' }, icon(F.replace ? 'chev-down' : 'chev-right'), 'sx-x', false, ` title="${esc(Fw.toggle)}"`)}<div class="sx-frows"><div class="sx-frow"><input data-t="input:find" data-form="find" value="${esc(S.form.find ?? '')}" placeholder="${esc(W.find)}" aria-label="${esc(W.find)}" class="mono" autocomplete="off" spellcheck="false">${opt('case', 'Aa')}${opt('word', 'ab')}${opt('regex', '.*')}<span class="sx-fcount${String(S.form.find ?? '') && !all.length ? ' none' : ''}">${esc(count)}</span>${bt('find:prev', { findNext: -1 }, icon('arrow-up'), 'sx-x', !all.length, ` title="${esc(Fw.prev)}"`)}${bt('find:next', { findNext: 1 }, `<span class="sx-down">${icon('arrow-up')}</span>`, 'sx-x', !all.length, ` title="${esc(Fw.next)}"`)}${bt('find:close', { find: null }, icon('x'), 'sx-x', false, ` title="${esc(Fw.close)}"`)}</div>${F.replace ? `<div class="sx-frow"><input data-t="input:with" data-form="with" value="${esc(S.form.with ?? '')}" placeholder="${esc(W.with)}" aria-label="${esc(W.with)}" class="mono" autocomplete="off" spellcheck="false">${bt('replace-one', { replaceOne: true }, `${icon('redo')}<span class="sr">${esc(Fw.one)}</span>`, 'sx-x', !all.length, ` title="${esc(Fw.one)}"`)}${bt('replace', { replace: true }, `${icon('reconcile')}<span>${esc(W.replace)}</span>`, 'sx-fall', !all.length)}</div>` : ''}</div></div>`;
}

/** IntelliSense's list, under the word being typed. @param {any} S @param {any} D @param {any} tab */
function suggestListOf(S, D, tab) {
  const sg = S.Q.suggest;
  if (!sg || sg.tab !== tab?.id) return '';
  const p = posOf(tab.text, sg.from);
  return `<div class="sx-suggest" role="listbox" aria-label="${esc(D.surface.sql.suggestAria)}" style="--l:${p.ln};--c:${p.col - 1}">${sg.items.map((/** @type {any} */ it, /** @type {number} */ i) => bt(`sug:${i}`, { suggestPick: i }, `${icon(it.glyph)}<span>${esc(it.label)}</span><small>${esc(it.kind)}</small>`, `sx-si${i === sg.i ? ' on' : ''}`, false, ` role="option" aria-selected="${i === sg.i}"`)).join('')}</div>`;
}

/** The editor: the source, lit, its line numbers, the caret's line and the find's matches, under the text box that holds it. @param {any} S @param {any} D @param {any} tab */
function editorOf(S, D, tab) {
  const W = D.surface.sql, u = S.Q.ui;
  if (!tab) return `<div class="sx-blank">${icon('database')}<p>${esc(W.empty)}</p></div>`;
  if (tab.text == null) return `<div class="sx-blank" data-t="src:${esc(tab.key)}">${icon('hourglass')}<p>${esc(S.X.src[tab.key]?.error ? fill(D.surface.engineering.unread, S.X.src[tab.key]) : W.reading)}</p></div>`;
  const sel = tab.sel ?? [0, 0], marks = S.Q.find ? findsOf(S, tab) : [];
  const hit = marks.find(([a, b]) => a === sel[0] && b === sel[1]) ?? null;
  const code = highlight(D, tab.text, { cur: posOf(tab.text, sel[1]).ln, marks, hit });
  return `<div class="sx-code${u.wrap ? ' is-wrap' : ''}${u.lines ? '' : ' no-lines'}" data-x="editor" data-menu="${cmd({ menu: { ctx: 'editor' } })}"><pre class="sx-hl" aria-hidden="true"><code>${code}</code></pre><textarea data-t="input:sql" data-form="sql" class="sx-ta" wrap="${u.wrap ? 'soft' : 'off'}" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${esc(fill(W.editor, { title: tab.title }))}">${esc(tab.text)}</textarea>${suggestListOf(S, D, tab)}</div>`;
}

// ------------------------------------------------------------------ the results pane

/** One result as a grid: its rows and what is selected over it with its commands, its column headers (each resized by its edge), its row numbers and its cells. @param {any} S @param {any} D @param {any} tab @param {any} g @param {number} i */
function gridOf(S, D, tab, g, i) {
  const W = D.surface.sql, K = D.kinds.sql, L = D.look.sql;
  const pick = tab.pick?.g === i ? tab.pick : null, sp = pick ? spanOf(pick) : null;
  const w = tab.colw?.[i] ?? widthsOf(D, g);
  const rowOn = (/** @type {number} */ r) => !!pick && pick.rs.some(([r0, c0, r1, c1]) => r >= r0 && r <= r1 && c0 === 0 && c1 === g.cols.length - 1);
  const colOn = (/** @type {number} */ c) => !!pick && pick.rs.some(([r0, c0, r1, c1]) => c >= c0 && c <= c1 && r0 === 0 && r1 === g.rows.length - 1);
  const bar = K.gridBar.map((/** @type {string} */ id) => bt(`grid:${i}:${id}`, cmdOf(S, D, id, { g: i }), icon(K.commands[id].glyph) + `<span class="sr">${esc(W.commands[id])}</span>`, 'sx-x', !enabledOf(S, D, id, { g: i }), ` title="${esc(titleOf(D, id))}"`)).join('');
  const head = `<tr><th class="sx-corner" data-t="corner:${i}" data-cmd="${cmd({ pick: { g: i, all: true } })}" title="${esc(W.grid.corner)}"></th>${g.cols.map((/** @type {string} */ c, /** @type {number} */ k) => `<th class="sx-ch${colOn(k) ? ' on' : ''}" data-t="col:${i}:${k}" data-cmd="${cmd({ pick: { g: i, c: k, col: true } })}" data-colh="${i}:${k}" title="${esc(fill(W.grid.col, { col: c }))}"><span>${esc(c)}</span><i class="sx-cr" data-colw="${i}:${k}" title="${esc(fill(W.split.col, { col: c }))}"></i></th>`).join('')}</tr>`;
  const body = g.rows.map((/** @type {any[]} */ r, /** @type {number} */ ri) => `<tr><th class="sx-rh${rowOn(ri) ? ' on' : ''}" data-t="row:${i}:${ri + 1}" data-cmd="${cmd({ pick: { g: i, r: ri, row: true } })}" data-rowh="${i}:${ri}">${ri + 1}</th>${r.map((v, ci) => `<td data-cell="${i}:${ri}:${ci}"${isOn(pick, ri, ci) || v == null || (pick && pick.at[0] === ri && pick.at[1] === ci) ? ` class="${[isOn(pick, ri, ci) ? 'on' : '', pick && pick.at[0] === ri && pick.at[1] === ci ? 'at' : '', v == null ? 'null' : ''].filter(Boolean).join(' ')}"` : ''}>${esc(v == null ? W.grid.null : v)}</td>`).join('')}</tr>`).join('');
  const width = L.rowHead + w.reduce((/** @type {number} */ a, /** @type {number} */ x) => a + x, 0);
  return `<div class="sx-gw" data-x="grid" data-g="${i}" tabindex="0" role="grid" aria-label="${esc(fill(W.grid.aria, { n: i + 1 }))}" data-menu="${cmd({ menu: { ctx: 'grid', g: i } })}"><div class="sx-gh">${icon('rows')}<b>${esc(fill(g.truncated ? W.grid.truncated : W.grid.rows, { n: g.rows.length }))}</b>${sp ? `<span>${esc(fill(W.grid.selected, { n: sp.n }))}</span>` : ''}<span class="sx-gbar">${bar}</span></div><div class="sx-gs"><table class="sx-grid" style="width:calc(${width}px * var(--sx-gz))"><colgroup><col style="width:calc(${L.rowHead}px * var(--sx-gz))">${w.map((/** @type {number} */ x) => `<col style="width:calc(${x}px * var(--sx-gz))">`).join('')}</colgroup><thead>${head}</thead><tbody>${body}</tbody></table></div></div>`;
}

/** The record's read where it has not answered, for an object's history; else null. @param {any} D @param {any} o */
const recordUnreadOf = (D, o) => (o.db !== 'estate' ? null : Object.values(D.engineering.absent ?? {}).find((/** @type {any} */ x) => (D.kinds.areas.sql.reads ?? []).slice(1).includes(x.command)) ?? null);

/** The pane under the editor: Results (grids, or text), Messages and the open object's History, with its own maximize and hide. @param {any} S @param {any} D @param {any} tab */
function paneOf(S, D, tab) {
  const W = D.surface.sql, Nd = D.kinds.areas.needs, sev = D.checks.severity, u = S.Q.ui;
  const out = tab?.out;
  const o = tab?.key ? objectOf(S, D, tab.key) : null;
  const hist = o ? historyOf(S, D, o.full) : [];
  const counts = { results: out?.grids.length ?? 0, messages: out?.msgs.length ?? 0, history: hist.length };
  const tabs = ['results', 'messages', 'history'].map((p) => btn(`pane:${p}`, { pane: p }, `${icon(W.paneGlyphs[p])}<span>${esc(W.panes[p])}</span>${counts[/** @type {'results'} */ (p)] ? `<i class="count">${counts[/** @type {'results'} */ (p)]}</i>` : ''}`, `sx-pt${S.Q.pane === p ? ' on' : ''}`)).join('');
  const acts = `<span class="sx-pacts">${bt('pane:max', cmdOf(S, D, 'paneMax'), icon(u.paneMax ? 'collapse' : 'expand') + `<span class="sr">${esc(u.paneMax ? W.paneRestore : W.paneMax)}</span>`, `sx-x${u.paneMax ? ' on' : ''}`, false, ` title="${esc(u.paneMax ? W.paneRestore : W.paneMax)}" aria-pressed="${u.paneMax}"`)}${bt('pane:hide', cmdOf(S, D, 'pane'), `${icon('x')}<span class="sr">${esc(W.paneHide)}</span>`, 'sx-x', false, ` title="${esc(W.paneHide)}"`)}</span>`;
  let body = '';
  if (S.Q.pane === 'results') {
    if (out?.grids.length && out.to === 'text') body = `<pre class="sx-text" tabindex="0" aria-label="${esc(W.textAria)}">${esc(textOf(D, out.grids, (n) => fill(W.msg.rows, { n })))}</pre>`;
    else if (out?.grids.length && out.to !== 'file') body = `<div class="sx-grids${out.grids.length > 1 ? ' many' : ''}">${out.grids.map((/** @type {any} */ g, /** @type {number} */ i) => gridOf(S, D, tab, g, i)).join('')}</div>`;
    else body = `<p class="sx-empty">${esc(tab?.run ? W.status.running : out?.file ? fill(W.msg.toFile, { name: out.file }) : W.noResults)}</p>`;
  } else if (S.Q.pane === 'messages') {
    body = out?.msgs.length ? `<ol class="sx-msgs">${out.msgs.map((/** @type {any} */ m, /** @type {number} */ i) => {
      const g = m.sev === 'error' ? 'refused' : m.sev === 'need' ? sev.need.glyph : m.sev === 'time' ? 'clock' : m.sev === 'cancel' ? 'stop' : m.sev === 'info' ? 'info' : 'check-circle';
      const n = m.need ? Nd[m.need] : null;
      const go = m.at ? ` data-cmd="${cmd({ line: m.at })}" role="button"` : '';
      return `<li class="sx-m m-${esc(m.sev)}${m.at ? ' go' : ''}" data-t="msg:${i + 1}"${go} tabindex="0" data-menu="${cmd({ menu: { ctx: 'msg', i } })}">${icon(g)}<span>${esc(m.text)}</span>${n ? `<em>${esc(`${sev.need.word} · ${n.capability}`)}</em><span class="pop" role="tooltip"><b>${esc(n.word)}</b><span>${esc(`${n.capability}: ${commandOf(D, n.capability)?.does ?? ''}\n\n${n.what}`)}</span></span>` : ''}</li>`;
    }).join('')}</ol>` : `<p class="sx-empty">${esc(tab?.run ? W.status.running : W.noMessages)}</p>`;
  } else {
    const ru = o && !hist.length ? recordUnreadOf(D, o) : null;
    body = !o ? `<p class="sx-empty">${esc(W.historyNone)}</p>` : ru ? `<p class="sx-empty">${esc(fill(ru.reading ? D.surface.engineering.absent.reading : W.recordUnread, ru))}</p>` : !hist.length ? `<p class="sx-empty">${esc(fill(W.noHistory, { full: o.full }))}</p>` : `<ol class="sx-hist">${hist.map((c, i) => {
      const was = S.Q.was[c[0]];
      const mine = c[7].find((/** @type {any[]} */ x) => x[0] === o.full);
      return `<li data-t="hist:${i + 1}">${icon('ledger')}<b>${esc(when(c[1]))}</b><span>${esc(c[2])}</span><code>${esc(`${mine?.[2] ? String(mine[2]).slice(0, 8) : '∅'} → ${mine?.[3] ? String(mine[3]).slice(0, 8) : '∅'}`)}</code><small>${esc(String(c[6] ?? '').slice(0, 160))}</small>${was ? btn(`was:${i + 1}`, { asWas: c[0] }, `${icon('undo')}<span>${esc(W.asWas)}</span>`, 'tb sx-tb') : ''}</li>`;
    }).join('')}</ol>`;
  }
  return `<section class="sx-pane" aria-label="${esc(W.panes[S.Q.pane])}"><nav class="sx-pts">${tabs}${acts}</nav><div class="sx-pb">${body}</div></section>`;
}

// ------------------------------------------------------------------ the status bar and the dialogs

/** The status bar: what the query did, its database, who runs it and through what, how long it took, how many rows; where the caret is; each zoom. @param {any} S @param {any} D */
function statusOf(S, D) {
  const W = D.surface.sql, St = W.status, L = D.look.sql, u = S.Q.ui, tab = tabOf(S);
  const out = tab?.out, state = tab?.run ? 'running' : out?.state ?? (tab ? 'idle' : 'none');
  const g = { running: 'hourglass', ok: 'check-circle', error: 'refused', canceled: 'stop', parsed: 'check', idle: 'connect', none: 'database', unavailable: D.checks.severity.need.glyph }[/** @type {string} */ (state)] ?? 'info';
  const via = D.kinds.areas.needs['sql-any'].capability;
  const db = tab ? dbsOf(D).find((/** @type {any} */ d) => d.id === tab.db) : null;
  const p = tab?.text != null ? posOf(tab.text, tab.sel?.[1] ?? 0) : null;
  const seg = (/** @type {string} */ id, /** @type {string} */ glyph, /** @type {string} */ text, /** @type {string} */ title) => `<span class="sx-ss" data-s="${id}" title="${esc(title)}">${icon(glyph)}<span>${esc(text)}</span></span>`;
  const zoom = (/** @type {'zoom' | 'gridZoom'} */ k) => `<label class="sx-zoom" title="${esc(St[k])}">${icon(k === 'zoom' ? 'zoom-in' : 'rows')}<input type="range" data-ui="${k}" min="${L.zoomMin}" max="${L.zoomMax}" step="${L.zoomStep}" value="${u[k]}" aria-label="${esc(St[k])}"><span>${u[k]}%</span></label>`;
  return `<footer class="sx-status st-${state}" aria-label="${esc(St.aria)}"><span class="sx-st" role="status">${icon(g, state === 'running' ? 'sx-spin' : '')}<span>${esc(St[state] ?? state)}</span></span>`
    + (db ? seg('db', db.glyph, db.name, W.dbs) : '')
    + (tab ? seg('as', 'user', St.as, fill(St.asPop, { via })) + seg('via', 'route', fill(St.via, { via }), via) : '')
    + (out ? seg('time', 'clock', clock(out.ms), St.elapsed) + seg('rows', 'rows', fill(St.rows, { n: out.rows }), fill(St.rows, { n: out.rows })) : '')
    + '<span class="sx-sgap"></span>'
    + (p ? `<span class="sx-ss sx-pos">${esc(fill(St.pos, { ln: p.ln }))}</span><span class="sx-ss sx-pos">${esc(fill(St.col, { col: p.col }))}</span><span class="sx-ss sx-pos">${esc(fill(St.ch, { ch: p.col }))}</span><span class="sx-ss sx-pos">${esc(St.ins)}</span>` : '')
    + zoom('zoom') + zoom('gridZoom') + '</footer>';
}

/** The dialog open: the keyboard shortcuts, Go To Line, or whether to save a query being closed. @param {any} S @param {any} D */
function dialogOf(S, D) {
  const W = D.surface.sql, d = S.Q.dialog, K = D.kinds.sql;
  if (!d) return '';
  let inner = '';
  if (d === 'keys') {
    const Kw = W.keysW;
    const rows = K.menus.map((/** @type {any} */ m) => `<tr class="sx-kh"><th colspan="2">${esc(W.menus[m.id])}</th></tr>${m.items.filter((/** @type {string} */ x) => x !== '-' && x !== '@tabs' && K.commands[x]?.keys.length).map((/** @type {string} */ x) => `<tr><td>${icon(K.commands[x].glyph)}<span>${esc(W.commands[x])}</span></td><td>${K.commands[x].keys.map((/** @type {string} */ k) => `<kbd>${esc(keyName(D, k))}</kbd>`).join(' ')}${K.commands[x].native ? ` <small>${esc(Kw.native)}</small>` : ''}</td></tr>`).join('')}`).join('');
    inner = `<header>${icon('keyboard')}<b>${esc(Kw.title)}</b></header><p>${esc(Kw.sub)}</p><div class="sx-keys"><table><thead><tr><th>${esc(Kw.command)}</th><th>${esc(Kw.keys)}</th></tr></thead><tbody>${rows}</tbody></table></div><footer>${bt('dlg:close', { dialog: null }, `<span>${esc(Kw.close)}</span>`, 'act primary')}</footer>`;
  } else if (d === 'goto') {
    const G = W.gotoW, n = String(tabOf(S)?.text ?? '').split('\n').length;
    inner = `<header>${icon('route')}<b>${esc(G.title)}</b></header><label class="sx-dl"><span>${esc(fill(G.label, { n }))}</span><input data-t="input:line" data-form="line" value="${esc(S.form.line ?? '')}" inputmode="numeric" class="mono" autocomplete="off"></label><footer>${bt('goto:ok', { gotoLine: true }, `<span>${esc(G.ok)}</span>`, 'act primary')}${bt('dlg:close', { dialog: null }, `<span>${esc(G.cancel)}</span>`, 'act')}</footer>`;
  } else if (d.confirm) {
    const C = W.confirm, t = S.Q.tabs.find((/** @type {any} */ x) => x.id === d.confirm);
    if (!t) return '';
    inner = `<header>${icon(d.running ? 'hourglass' : 'alert')}<b>${esc(C.title)}</b></header><p>${esc(fill(d.running ? C.running : C.dirty, { title: t.title }))}</p><footer>${d.running ? bt('dlg:stop', { close: t.id, force: true }, `<span>${esc(C.stop)}</span>`, 'act primary danger') : `${bt('dlg:save', { close: t.id, save: true }, `<span>${esc(C.save)}</span>`, 'act primary')}${bt('dlg:discard', { close: t.id, force: true }, `<span>${esc(C.discard)}</span>`, 'act')}`}${bt('dlg:close', { dialog: null }, `<span>${esc(C.keep)}</span>`, 'act')}</footer>`;
  }
  return `<div class="sx-dlg-back">${''}<div class="sx-dlg${d === 'keys' ? ' wide' : ''}" role="dialog" aria-modal="true">${inner}</div></div>`;
}

// ------------------------------------------------------------------ SQL, whole

/** SQL, whole: the menu bar, the toolbar, Object Explorer, the document well, Properties, the status bar, any menu and any dialog. @param {any} S @param {any} D */
export function drawSql(S, D) {
  const L = D.look.sql, u = S.Q.ui, tab = tabOf(S);
  const full = u.full, exHide = full || u.explorerHide, prHide = full || u.propsHide;
  const o = tab?.key ? objectOf(S, D, tab.key) : null;
  const style = [`--sx-ew:${u.explorerW}px`, `--sx-pw:${u.propsW}px`, `--sx-ph:${u.paneH}px`, `--sx-split:${L.split}px`, `--sx-dock:${L.dock}px`, `--sx-line:${L.line}px`, `--sx-font:${L.font}px`, `--sx-gutter:${L.gutter}px`, `--sx-z:${u.zoom / 100}`, `--sx-gz:${u.gridZoom / 100}`, `--sx-menubar:${L.menubar}px`, `--sx-toolbar:${L.toolbar}px`, `--sx-status:${L.status}px`, `--sx-sugw:${L.suggestW}px`, `--sx-sugr:${L.suggestRows}`, `--sx-tab:${L.tabSize}`, `--sx-edmin:${L.editorMin}px`, `--sx-panemin:${L.paneMin}px`, `--sx-rowh:${L.rowHead}px`].join(';');
  const main = `<section class="sx-main${u.paneHide ? ' pane-hide' : ''}${u.paneMax ? ' pane-max' : ''}">${tabsOf(S, D)}${o && u.guides ? infoOf(S, D, o) : ''}<div class="sx-ed">${editorOf(S, D, tab)}${findOf(S, D, tab)}</div>${u.paneHide ? dockOf(S, D, 'pane') : `${splitOf(S, D, 'pane')}${paneOf(S, D, tab)}`}</section>`;
  const left = exHide ? (full ? '' : dockOf(S, D, 'explorer')) : `${explorerOf(S, D)}${splitOf(S, D, 'explorer')}`;
  const right = prHide ? (full ? '' : dockOf(S, D, 'props')) : `${splitOf(S, D, 'props')}${propsOf(S, D)}`;
  return `<div class="sx${full ? ' is-full' : ''}" style="${style}">${menubarOf(S, D)}${toolbarOf(S, D)}<div class="sx-body">${left}${main}${right}</div>${statusOf(S, D)}${contextOf(S, D)}${dialogOf(S, D)}</div>`;
}
