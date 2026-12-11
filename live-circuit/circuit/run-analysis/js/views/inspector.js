// @ts-check
/**
 * The evidence inspector on the right: whatever is selected, at full fidelity, with the row it comes from. A grid row, a database object,
 * a snapshot; with nothing selected, the active document's own summary. Every value is copyable whole; every id opens what it names.
 *
 * Adopted from the run analysis design's js/views/inspector.js as the platform's own. Its departure: a selection is drawn from the answer it
 * was picked in (the explorer's read-run-grain page, the tree's read-estate-sql-inventory), never looked up in a world the page holds. A
 * selection whose answer is no longer here says so. The documents that select parts of a run, cells, sessions and rounds add their own
 * cards beside these as they are built (`cards`).
 */
import { icon, btn, word, when, pill, toneOf, dur } from '../ui.js';
import { activeOf, answerOf, grainOf, explorerRead, inventoryRead } from '../app.js';
import { iso7 } from '../time.js';
import { inlineOf } from '../../../agent/js/syntax.js';
import { esc } from '../../../sej/js/draw.js';

/**
 * The cards a document adds for what it selects: kind → (S, D, t, s) → markup, or null when what was selected is not in its answer.
 * @type {Record<string, (S: any, D: any, t: any, s: any) => string | null>}
 */
export const cards = {};

/** @param {any} S @param {any} D */
export function inspectorOf(S, D) {
  const N = D.surface.inspector;
  const t = activeOf(S);
  const s = S.sel;
  const body = (s && bodyOf(S, D, t, s)) || summaryOf(S, D, t);
  return `<header class="insp-h">${icon('inspect')}<b>${esc(N.title)}</b>${s ? btn('insp:clear', { select: null }, icon('x'), 'tb icon-only sm', { title: N.clear }) : ''}${btn('insp:hide', { layout: { right: 'toggle' } }, icon('panel-right'), 'tb icon-only sm', { title: N.hide })}</header><div class="insp-b">${body}</div>`;
}

/** A labelled value, copyable. @param {any} D @param {string} k @param {string} html @param {string} [copy] */
export const kv = (D, k, html, copy) => `<dt>${esc(k)}</dt><dd>${html}${copy != null ? btn(`copy:${k}`, { copy }, icon('copy'), 'cp', { title: D.surface.inspector.copy }) : ''}</dd>`;

/** What the selection is, drawn. @param {any} S @param {any} D @param {any} t @param {any} s */
function bodyOf(S, D, t, s) {
  if (cards[s.kind]) return cards[s.kind](S, D, t, s);
  switch (s.kind) {
    case 'row': return rowCard(S, D, s);
    case 'object': return objectCard(S, D, s);
    case 'snapshot': {
      const N = D.surface.inspector;
      const k = S.inv.snapshots[s.i];
      if (!k) return null;
      return `<h4>${icon('history')}${esc(k.name ?? word(D, 'inspector.snapshotN', { n: s.i + 1 }))}</h4><dl class="kv col">${kv(D, N.at, when(D, S, k.at))}${k.rows != null ? kv(D, N.rows, `<span class="num">${k.rows}</span>`) : ''}${k.digest ? kv(D, N.digest, `<code class="wrap">${esc(k.digest)}</code>`, k.digest) : ''}</dl>`;
    }
    default: return null;
  }
}

/** The JSON document a text holds: an object or an array, written whole; undefined for any other text. @param {string} text */
function jsonIn(text) {
  if (!/^\s*[[{]/.test(text)) return undefined;
  try { const v = JSON.parse(text); return v !== null && typeof v === 'object' ? v : undefined; } catch { return undefined; }
}

/**
 * A grid row whole, as the page it was picked in answered it: every column of its grain, shown or not, each value copyable, each id a
 * door, and what can be done with the run it names. @param {any} S @param {any} D @param {any} s
 */
function rowCard(S, D, s) {
  const N = D.surface.inspector;
  const x = S.tabs.find((/** @type {any} */ y) => y.id === s.tab);
  if (x?.kind !== 'explorer') return null;
  const a = grainOf(S, D, explorerRead(S, D, x));
  const r = a.state === 'ok' ? a.value.rows.find((/** @type {any} */ y) => y.key === s.key) : null;
  const G = D.grains.grains[s.grain];
  if (!r || !G) return `<h4>${icon('rows')}${esc(G?.one ?? '')}</h4><dl class="kv col">${kv(D, N.key, `<code class="wrap">${esc(s.key)}</code>`, s.key)}</dl>`;
  const value = (/** @type {any} */ c) => {
    const v = r[c.id];
    if (v == null) return [`<span class="muted">NULL</span>`, undefined];
    if (c.kind === 'time') return [when(D, S, v), iso7(v)];
    if (c.kind === 'span') return [`<span class="num">${esc(dur(v))}</span>`, String(v)];
    if (c.kind === 'id') return [c.opens ? btn(`insp:open:${c.id}`, { open: { kind: c.opens, [c.opens]: v } }, `<code class="wrap">${esc(v)}</code>`, 'link') : `<code class="wrap">${esc(v)}</code>`, String(v)];
    if (c.kind === 'state' || c.kind === 'outcome' || c.kind === 'evidence' || c.kind === 'finding') return [pill(D.surface.words[v] ?? v, toneOf(v)), String(v)];
    const text = typeof v === 'string' ? v : JSON.stringify(v);
    // A JSON document, held as one or as its text, is shown in colour on its line (agent/js/syntax.js inlineOf), and copied as it was held.
    const doc = typeof v === 'object' ? v : jsonIn(text);
    if (doc !== undefined) return [inlineOf(D.languages, doc), text];
    return [`<code class="wrap">${esc(text)}</code>`, text];
  };
  const runCol = G.columns.find((/** @type {any} */ c) => c.opens === 'run' && r[c.id] != null);
  const run = runCol ? r[runCol.id] : null;
  const acts = run ? `<div class="insp-acts">${btn('insp:openrun', { open: { kind: 'run', run } }, `${icon('route')}<span>${esc(N.openRun)}</span>`, 'tb sm primary')}${btn('insp:fork', { open: { kind: 'newrun', source: run } }, `${icon('play')}<span>${esc(N.fork)}</span>`, 'tb sm')}${btn('insp:claim', { open: { kind: 'claim', run } }, `${icon('explanation')}<span>${esc(N.claim)}</span>`, 'tb sm')}</div>` : '';
  return `<h4>${icon(G.glyph ?? 'rows')}${esc(G.one)}</h4><dl class="kv col">${kv(D, N.key, `<code class="wrap">${esc(r.key)}</code>`, r.key)}${G.columns.map((/** @type {any} */ c) => { const [html, copy] = value(c); return kv(D, c.word, html, copy); }).join('')}</dl>${acts}`;
}

/** A database object as the inventory read it: its type, size, digest, when it changed, what it uses and what uses it. @param {any} S @param {any} D @param {any} s */
function objectCard(S, D, s) {
  const N = D.surface.inspector;
  const O = D.surface.object;
  const a = answerOf(S, inventoryRead(D).key);
  const o = a.state === 'ok' ? a.value.objects.find((/** @type {any} */ x) => `${x.schema}.${x.name}` === s.object) : null;
  if (!o) return null;
  return `<h4>${icon(O.typeGlyphs[o.type] ?? 'cube')}<code>${esc(s.object)}</code></h4><dl class="kv col">${kv(D, N.type, esc(O.types[o.type] ?? o.type))}${o.columns != null ? kv(D, N.columns, `<span class="num">${o.columns}</span>`) : ''}${o.length != null ? kv(D, N.length, `<span class="num">${Number(o.length).toLocaleString('en-US')}</span>`) : ''}${o.digest ? kv(D, N.digest, `<code class="wrap">${esc(o.digest)}</code>`, o.digest) : ''}${o.modified ? kv(D, O.modified, esc(o.modified), o.modified) : ''}${o.uses != null ? kv(D, O.views.references, `<span class="num">${o.uses}</span>`) : ''}${o.usedBy != null ? kv(D, O.views.dependents, `<span class="num">${o.usedBy}</span>`) : ''}</dl>
    <div class="insp-acts">${btn('insp:object', { open: { kind: 'object', object: s.object } }, `${icon('database')}<span>${esc(N.openObject)}</span>`, 'tb sm primary')}${btn('insp:copyname', { copy: s.object }, `${icon('copy')}<span>${esc(O.copyName)}</span>`, 'tb sm')}</div>`;
}

/** Nothing selected: what the active document is, and how to select. @param {any} S @param {any} D @param {any} t */
function summaryOf(S, D, t) {
  const N = D.surface.inspector;
  const own = t && cards[`summary:${t.kind}`]?.(S, D, t, null);
  if (own) return own;
  return `<div class="insp-empty">${icon('pointer', 'big')}<p>${esc(N.empty[t?.kind] ?? N.empty.default)}</p></div>`;
}
