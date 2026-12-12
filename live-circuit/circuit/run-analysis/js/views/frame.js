// @ts-check
/**
 * The workspace's frame, inside the one shell's page: the connection strip, the document tabs, the command bar, the object tree on the left,
 * the active document in the middle, the evidence inspector on the right, and the status strip along the bottom. Every pane can be hidden,
 * resized by its named splitter, maximized and restored; narrow, one pane shows at a time with a switch between them, the context kept.
 * Words are data/surface.json's, commands data/commands.json's.
 *
 * Adopted from the run analysis design's js/shell.js as the platform's own. Its departures: the bar, the rail, the theme and the command
 * palette are the one shell's (Ctrl+K lists this place's commands with their keys), so the frame draws none of them; the connection strip
 * names the database as the session answers it, never as words in data; nothing synthetic is marked, because nothing synthetic is shown.
 */
import { icon, btn, word, when, jsonHtml } from '../ui.js';
import { activeOf, titleOf, answerOf, inventoryRead, claimRead } from '../app.js';
import { explorerView } from './explorer.js';
import { runView } from './run.js';
import { compareView } from './compare.js';
import { analyzeView } from './analyze.js';
import { newrunView } from './newrun.js';
import { treeOf } from './tree.js';
import { inspectorOf } from './inspector.js';
import { absence } from './absence.js';
import { esc } from '../../../sej/js/draw.js';

/** @type {Record<string, Function>} */
const VIEWS = { explorer: explorerView, run: runView, claim: keptClaim, compare: compareView, analyze: analyzeView, newrun: newrunView };

/** Read-only inquiry at a kept claim. Each finding names its own run and the rows it rests on.
 * @param {any} S @param {any} D @param {any} t */
function keptClaim(S, D, t) {
  if (!t.claim) return pending(S, D, t);
  const r = claimRead(D, t.claim), a = answerOf(S, r.key), W = D.surface.claim;
  const result = (/** @type {string} */ html) => ({ html, rows: null, complete: null });
  if (a.state !== 'ok') return result(absence(D, { ...a, id: r.id, key: r.key }));
  const { claim, findings } = a.value;
  if (claim.id !== t.claim || (t.run && claim.run !== t.run)) {
    return result(absence(D, { state: 'refused', id: r.id, key: r.key, code: 'CLAIM_IDENTITY_MISMATCH' }));
  }
  const rows = findings.map((/** @type {any} */ f, /** @type {number} */ i) => {
    const evidence = f.evidence.map((/** @type {any} */ row) => `<pre class="jv">${jsonHtml(D.languages, row)}</pre>`).join('');
    const author = [f.by, f.at].filter(Boolean).map(esc).join(' · ');
    return `<details class="prop" data-t="finding:${i}"><summary class="prop-h"><b>${esc(D.surface.words[f.finding])}</b> ${esc(f.proposition)} <code>${esc(f.run)}</code></summary><div class="cl"><small>${author}</small><p>${esc(f.why)}</p>${evidence}${f.missing ? `<p>${esc(f.missing)}</p>` : ''}</div></details>`;
  }).join('');
  const round = claim.round == null ? null : word(D, 'claim.round', { n: claim.round });
  const by = [claim.speaker ?? claim.model, claim.harness, claim.session, round, claim.at].filter(Boolean).map(esc).join(' · ');
  return result(`<section class="cl" data-t="claim:${esc(claim.id)}"><div class="cl-said"><blockquote>${esc(claim.text)}</blockquote><small>${by}</small><span>${esc(W.saidBy)} <code>${esc(claim.run)}</code></span></div><div class="props">${rows || esc(D.surface.words.unreviewed)}</div></section>`);
}
/** @type {Record<string, string>} */
export const GLYPH = { explorer: 'history', run: 'route', sql: 'database', claim: 'explanation', compare: 'comparison', analyze: 'trend', newrun: 'play', session: 'chat', object: 'blocks', package: 'receipt' };

/** The whole workspace. @param {any} S @param {any} D */
export function frame(S, D) {
  const t = activeOf(S);
  const L = S.layout;
  const V = t ? (VIEWS[t.kind] ?? pending)(S, D, t) : { html: empty(D), rows: null, complete: null };
  const left = L.leftOpen && L.max == null, right = L.rightOpen && L.max == null;
  const cols = L.narrow ? '1fr' : [left ? 'var(--left) 5px' : '', 'minmax(0,1fr)', right ? '5px var(--right)' : ''].filter(Boolean).join(' ');
  const pane = L.narrow ? L.pane : null;
  const out = [];
  out.push(`<div class="ra${L.narrow ? ' is-narrow' : ''}${L.max ? ` max-${L.max}` : ''}" data-kind="${t?.kind ?? ''}">`);
  out.push(strip(S, D));
  out.push(tabs(S, D));
  out.push(commandBar(S, D, t));
  if (L.narrow) out.push(`<div class="narrow-switch seg" role="tablist" aria-label="${esc(word(D, 'shell.panes'))}">${['tree', 'main', 'inspector'].map((p) => btn(`pane:${p}`, { pane: p }, `${icon(p === 'tree' ? 'sidebar' : p === 'main' ? 'canvas' : 'panel-right')}<span>${esc(word(D, `shell.pane.${p}`))}</span>`, `seg-b${pane === p ? ' on' : ''}`, { role: 'tab', pressed: pane === p })).join('')}</div>`);
  out.push(`<div class="ra-body" style="--left:${L.left}px;--right:${L.right}px;grid-template-columns:${cols}">`);
  if ((left && !L.narrow) || pane === 'tree') out.push(`<aside class="tree" aria-label="${esc(word(D, 'tree.aria'))}">${treeOf(S, D)}</aside>${L.narrow ? '' : splitter(D, 'left', L.left)}`);
  if (!L.narrow || pane === 'main') out.push(`<main class="main${t?.detached ? ' is-detached' : ''}" aria-label="${esc(t ? titleOf(D, t) : word(D, 'shell.empty'))}">${t?.detached ? detached(D, t) : V.html}</main>`);
  if ((right && !L.narrow) || pane === 'inspector') out.push(`${L.narrow ? '' : splitter(D, 'right', L.right)}<aside class="insp" aria-label="${esc(word(D, 'inspector.aria'))}">${inspectorOf(S, D)}</aside>`);
  out.push('</div>');
  out.push(status(S, D, t, V));
  if (S.toast) out.push(toast(S, D));
  out.push('</div>');
  return out.join('');
}

/** The database as Object Explorer's read names it, and the session's own answer of its server and engine, once a session answers. @param {any} S @param {any} D */
export function connectionOf(S, D) {
  const inv = answerOf(S, inventoryRead(D).key);
  const session = S.session ?? null;
  return { database: inv.state === 'ok' ? inv.value.name : null, server: session?.server ?? null, engine: session?.engine ?? null, compat: session?.compatibility ?? null, inv };
}

/** The connection strip: what the workspace is connected to, which data it shows, the zone and the clock. @param {any} S @param {any} D */
function strip(S, D) {
  const c = connectionOf(S, D);
  const db = c.database ? `<b>${esc(c.database)}</b>` : `<span class="muted">${esc(word(D, 'platform.reading'))}</span>`;
  const server = c.server ? `<code>${esc(String(c.server).split('.')[0])}</code><span class="sl">/</span>` : '';
  const engine = c.engine ? `<span class="conn-e">${esc(word(D, 'shell.engine', { engine: c.engine, compat: c.compat ?? '' }))}</span>` : '';
  return `<header class="strip">
    <div class="conn" title="${esc(c.database && c.server ? word(D, 'shell.connTitle', { server: c.server, database: c.database }) : '')}">${icon('database')}${server}${db}${engine}</div>
    <div class="src">${c.inv.state === 'ok' ? `<span class="pill tone-cyan" title="${esc(word(D, 'shell.sourceTitle', { at: c.inv.value.readAt }))}"><i></i>${esc(word(D, 'shell.catalog'))}</span>` : ''}</div>
    <div class="grow"></div>
    <div class="zone seg" role="group" aria-label="${esc(word(D, 'shell.zone'))}">${['utc', 'local'].map((z) => btn(`zone:${z}`, { zone: z }, esc(D.look.zones[z].label), `seg-b${S.zone === z ? ' on' : ''}`, { pressed: S.zone === z })).join('')}
      ${btn('zone:utc-beside', { showUtc: !S.utc }, icon('globe'), `seg-b${S.utc ? ' on' : ''}`, { title: word(D, 'shell.utcBeside'), pressed: S.utc, off: S.zone === 'utc' })}</div>
    <div class="clock">${icon('clock')}${when(D, S, S.now, { short: true })}</div>
  </header>`;
}

/** The document tabs, each closable and detachable, and the new-document menu. @param {any} S @param {any} D */
function tabs(S, D) {
  const out = S.tabs.map((/** @type {any} */ x) => {
    const on = x.id === S.active;
    const title = titleOf(D, x);
    return `<div class="tab${on ? ' on' : ''}${x.detached ? ' detached' : ''}" role="presentation">${btn(`tab:${x.id}`, { tab: x.id }, `${icon(GLYPH[x.kind])}<span class="tab-t">${esc(title)}</span>`, 'tab-b', { role: 'tab', pressed: on, title })}${btn(`detach:${x.id}`, { detach: x.id }, icon('external'), 'tab-x', { title: word(D, x.detached ? 'shell.dock' : 'shell.detach') })}${btn(`close:${x.id}`, { close: x.id }, icon('x'), 'tab-x', { title: word(D, 'shell.close') })}</div>`;
  });
  const menu = S.menu === 'new' ? `<div class="menu" role="menu">${D.surface.shell.newMenu.map((/** @type {any} */ m) => btn(`new:${m.id}`, { open: m.open }, `${icon(m.glyph)}<span>${esc(m.word)}</span>${m.key ? `<kbd>${esc(m.key)}</kbd>` : ''}`, 'menu-i', { role: 'menuitem' })).join('')}</div>` : '';
  return `<nav class="tabs" role="tablist" aria-label="${esc(word(D, 'shell.tabs'))}">${out.join('')}<div class="tab-new">${btn('new', { menu: S.menu === 'new' ? null : 'new', menuKeep: true }, icon('plus'), 'tb icon-only', { title: word(D, 'shell.new') })}${menu}</div></nav>`;
}

/** The command bar: the commands the active document offers, each with its key. @param {any} S @param {any} D @param {any} t */
function commandBar(S, D, t) {
  const kind = t?.kind ?? '';
  const mine = D.commands.commands.filter((/** @type {any} */ c) => c.in.includes(kind) && c.bar !== false);
  const L = S.layout;
  const off = (/** @type {any} */ c) => (c.id === 'compare' ? (t?.checked?.length ?? 0) < 2 : false);
  const on = (/** @type {any} */ c) => (c.id === 'freeze' ? t?.q?.membership === 'frozen' : c.id === 'follow' ? t?.q?.membership === 'live' : false);
  const bar = mine.map((/** @type {any} */ c) => btn(`cmd:${c.id}`, c.cmd, `${icon(c.glyph)}<span>${esc(c.word)}</span>`, `cb${on(c) ? ' on' : ''}`, { key: c.key, off: off(c), title: c.word }));
  const lay = [
    btn('lay:tree', { layout: { left: 'toggle' } }, icon('sidebar'), `cb icon-only${L.leftOpen ? ' on' : ''}`, { title: word(D, 'shell.toggleTree'), key: 'Ctrl+Alt+L', pressed: L.leftOpen }),
    btn('lay:max', { max: 'main' }, icon(L.max ? 'collapse' : 'expand'), `cb icon-only${L.max ? ' on' : ''}`, { title: word(D, L.max ? 'shell.restorePane' : 'shell.maxPane'), key: 'Ctrl+Shift+Space', pressed: !!L.max }),
    btn('lay:restore', { layout: { restore: true } }, icon('restart'), 'cb icon-only', { title: word(D, 'shell.restoreLayout') }),
    btn('lay:narrow', { narrow: !L.narrow }, icon(L.narrow ? 'desktop' : 'phone'), `cb icon-only${L.narrow ? ' on' : ''}`, { title: word(D, L.narrow ? 'shell.wide' : 'shell.narrow'), pressed: L.narrow }),
    btn('lay:inspector', { layout: { right: 'toggle' } }, icon('panel-right'), `cb icon-only${L.rightOpen ? ' on' : ''}`, { title: word(D, 'shell.toggleInspector'), key: 'Ctrl+Alt+I', pressed: L.rightOpen }),
  ];
  return `<div class="cmdbar" role="toolbar" aria-label="${esc(word(D, 'shell.commands'))}">${bar.join('')}<span class="grow"></span>${btn('cmd:save', { saveInvestigation: true }, `${icon('archive')}<span>${esc(word(D, 'inv.save'))}</span>`, 'cb', { key: 'Ctrl+S' })}${btn('cmd:package', { package: true }, `${icon('receipt')}<span>${esc(word(D, 'inv.package'))}</span>`, 'cb')}<span class="cb-sep"></span>${lay.join('')}</div>`;
}

/** A named splitter: drag it, or focus it and use the arrow keys. @param {any} D @param {string} side @param {number} at */
const splitter = (D, side, at) => `<div class="splitter" role="separator" tabindex="0" aria-orientation="vertical" aria-label="${esc(word(D, `shell.splitter.${side}`))}" aria-valuenow="${at}" data-split="${side}" data-t="split:${side}"></div>`;

/** The status strip: database, session, transaction, zone, capture time, rows returned, completeness. @param {any} S @param {any} D @param {any} t @param {any} V */
function status(S, D, t, V) {
  const c = connectionOf(S, D);
  const item = (/** @type {string} */ g, /** @type {string} */ k, /** @type {string} */ v, /** @type {string} */ cls = '') => `<span class="st ${cls}" title="${esc(word(D, `status.${k}`))}">${icon(g)}<span>${v}</span></span>`;
  return `<footer class="status" role="status">
    ${item('database', 'database', esc(c.database ?? word(D, 'status.none')))}
    ${item('link', 'session', esc(word(D, 'status.none')))}
    ${item('lock', 'transaction', esc(word(D, 'status.noSession')))}
    ${item('globe', 'zone', esc(D.look.zones[S.zone].label))}
    ${item('clock', 'capture', when(D, S, V.at ?? S.now, { short: true }))}
    ${item('rows', 'rows', V.rows == null ? esc(word(D, 'status.none')) : esc(V.rows))}
    ${item(V.complete === false ? 'gap' : 'verified', 'complete', esc(V.complete == null ? word(D, 'status.none') : V.complete === true ? word(D, 'status.whole') : V.complete === false ? word(D, 'platform.counting') : String(V.complete)), V.complete === true ? 'ok' : V.complete == null ? '' : 'warn')}
  </footer>`;
}

/** What a toast says after an action. @param {any} S @param {any} D */
function toast(S, D) {
  const x = S.toast;
  const text = x.kind === 'export' ? word(D, 'platform.exported', { rows: x.rows, matched: x.matched ?? '', format: x.format }) : x.kind === 'export-failed' ? word(D, 'platform.exportFailed', { command: x.command, code: x.code }) : x.kind === 'copied' ? word(D, 'toast.copied', { text: String(x.text).length > 48 ? `${String(x.text).slice(0, 48)}…` : x.text }) : '';
  const ok = x.kind !== 'export-failed' && (x.kind !== 'export' || x.rows === x.matched);
  return `<div class="toast tone-${ok ? 'green' : 'red'}" role="status" data-t="toast">${icon(ok ? 'check-circle' : 'alert')}<span>${esc(text)}</span></div>`;
}

/** No document open. @param {any} D */
const empty = (D) => `<div class="empty">${icon('history', 'big')}<h2>${esc(word(D, 'shell.emptyH'))}</h2><p>${esc(word(D, 'shell.emptyBody'))}</p>${btn('empty:explorer', { open: { kind: 'explorer', scope: 'all' } }, `${icon('history')}<span>${esc(word(D, 'tree.all'))}</span>`, 'tb primary')}</div>`;
/** A tab moved to its own window. @param {any} D @param {any} t */
const detached = (D, t) => `<div class="empty">${icon('external', 'big')}<p>${esc(word(D, 'shell.detached'))}</p>${btn(`dock:${t.id}`, { detach: t.id }, `${icon('undo')}<span>${esc(word(D, 'shell.dockIt'))}</span>`, 'tb primary')}</div>`;
/** A document whose reads the page draws as they stand. @param {any} S @param {any} D @param {any} t */
const pending = (S, D, t) => ({ html: `<div class="empty">${icon(GLYPH[t.kind] ?? 'history', 'big')}<h2>${esc(titleOf(D, t))}</h2>${absence(D, { state: 'reading' })}</div>`, rows: null, complete: null });
