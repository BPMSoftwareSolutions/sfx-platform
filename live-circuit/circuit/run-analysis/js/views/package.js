// @ts-check
/**
 * An evidence package, opened: what it holds as it was packed (every cited row with its source, key and what cites it; every query with what
 * it returned), its digest checked against its own bytes, every cited row checked against the database by its key, and every query run again
 * beside the observation it was packed with. Nothing here replaces the packed observation: both are kept side by side.
 *
 * Adopted from the run analysis design's js/views/package.js as the platform's own. Its departures: the package is what read-evidence-package
 * answered for its digest, never the page's own copy, and is drawn as that read's absence until it answers; a row is checked by asking again
 * the read it came from, and a row a line of inquiry read is drawn as not read again, because no read serves it by its key; a query runs
 * again as an execute-estate-sql run on the person's word, drawn as running until it answers and as not run, with its code, if it is refused.
 */
import { icon, btn, word, pill, when, jsonHtml } from '../ui.js';
import { ticksOf, iso7 } from '../time.js';
import { openedOf, reproducedOf } from '../investigation.js';
import { absence } from './absence.js';
import { esc } from '../../../sej/js/draw.js';

/** A result row's identity, to tell two observations apart. @param {any} r */
const rowId = (r) => JSON.stringify(r);
/** A query's results, from execute-estate-sql's answer: every batch's results in order. @param {any} out */
const resultsOf = (out) => (out?.batches ?? []).flatMap((/** @type {any} */ b) => b.results ?? []);
/** The tone a row's state is drawn in. @param {string} s */
const toneOf = (s) => (s === 'same' ? 'green' : s === 'changed' ? 'amber' : s === 'gone' || s === 'refused' ? 'red' : 'plain');

/** @param {any} S @param {any} D @param {any} t */
export function packageView(S, D, t) {
  const P = D.surface.package;
  const O = openedOf(S, D, t);
  if (!O.body) return { html: `<section class="pkg"><header class="pkg-head"><div class="pkg-title">${icon('receipt')}<h2>${esc(word(D, 'package.title', { n: t.package }))}</h2></div></header>${absence(D, O.answer.state === 'ok' ? { state: 'departs', id: O.read.id, first: 'body', key: O.read.key } : { ...O.answer, id: O.read.id, key: O.read.key })}</section>`, rows: null, complete: null };
  const B = O.body;
  const R = reproducedOf(S, t, B);
  const out = [`<section class="pkg">`];
  out.push(`<header class="pkg-head"><div class="pkg-title">${icon('receipt')}<h2>${esc(word(D, 'package.title', { n: O.n }))}</h2>${pill(P.frozen, 'cyan')}${S.fresh ? `<span title="${esc(P.freshTitle)}">${pill(P.fresh, 'green')}</span>` : ''}</div>
    <dl class="kv"><dt>${esc(P.name)}</dt><dd>${esc(B.name ?? '')}</dd><dt>${esc(P.made)}</dt><dd>${when(D, S, ticksOf(O.at), { short: true })}</dd><dt>${esc(P.database)}</dt><dd><code>${esc(B.database ?? '—')}</code></dd><dt>${esc(P.rows)}</dt><dd>${B.rows.length.toLocaleString('en-US')}</dd><dt>${esc(P.queries)}</dt><dd>${B.queries.length}</dd><dt>${esc(P.size)}</dt><dd>${esc(word(D, 'package.bytes', { n: O.bytes.toLocaleString('en-US') }))}</dd><dt>${esc(P.digest)}</dt><dd><code title="${esc(O.digest)}">${esc(String(O.digest).slice(0, 27))}</code></dd></dl>
    <div class="pkg-acts">${btn('pkg:verify', { verify: true }, `${icon('check-circle')}<span>${esc(P.verify)}</span>`, 'tb')}${btn('pkg:reproduce', { reproduce: true }, `${icon('rows')}<span>${esc(P.reproduce)}</span>`, 'tb')}</div>
    ${t.verified ? `<p class="note tone-${t.verified.match ? 'green' : 'red'}" data-t="pkg:verified">${icon(t.verified.match ? 'check' : 'alert')}${esc(t.verified.match ? P.verified : word(D, 'package.tampered', { digest: t.verified.digest.slice(0, 27) }))}</p>` : ''}
    ${R ? `<p class="note tone-${R.same === B.rows.length ? 'green' : 'amber'}" data-t="pkg:reproduced">${icon('rows')}${esc(R.checking ? P.checking : word(D, 'package.reproduced', { same: R.same, n: B.rows.length - R.unread, changed: R.changed, gone: R.gone }))}</p>${R.unread ? `<p class="note muted">${esc(word(D, 'package.unread', { n: R.unread }))}</p>` : ''}` : ''}</header>`);
  // The cited rows, as packed; each one's state in the database once checked.
  const shown = B.rows.slice(0, D.look.results.rowsShown);
  out.push(`<h4>${icon('rows')}${esc(P.cited)} <em>${B.rows.length}</em></h4><div class="grid-wrap pkg-rows"><table class="grid mini"><thead><tr><th>#</th><th>${esc(P.table)}</th><th>${esc(P.key)}</th><th>${esc(P.citedBy)}</th><th>${esc(P.now)}</th></tr></thead><tbody>${shown.map((/** @type {any} */ r, /** @type {number} */ i) => {
    const st = R?.states[i];
    const now = !st ? `<span class="muted">${esc(P.notChecked)}</span>` : st.state === 'unread' ? `<span class="muted" title="${esc(P.noReadTitle)}">${esc(P.noRead)}</span>` : st.state === 'checking' ? `<span class="muted">${esc(P.checking)}</span>` : st.state === 'refused' ? pill(word(D, 'platform.refused', { command: r.read?.id ?? '', code: st.code ?? '' }), 'red') : `${pill(P.states[st.state], toneOf(st.state))}${st.cols?.length ? ` <em>${esc(st.cols.join(', '))}</em>` : ''}`;
    const by = r.cites ? `${icon('explanation')}<span>${esc(word(D, 'package.finding', { subject: String(r.cites.subject ?? r.cites.prop).slice(0, 8), finding: D.surface.words[r.cites.finding] ?? r.cites.finding }))}</span>` : `${icon('route')}<code>${esc(String(r.row?.run ?? r.row?.run_id ?? '').slice(0, 8))}</code>`;
    return `<tr class="${t.row === i ? 'on' : ''}"><td>${i + 1}</td><td><code>${esc(r.table)}</code></td><td>${btn(`pkg:row:${i}`, { set: { row: t.row === i ? null : i } }, `<code>${esc(Object.values(r.key ?? {}).map(String).join(' · ').slice(0, 60))}</code>`, 'link', { title: P.rowTitle })}</td><td>${by}</td><td>${now}</td></tr>`;
  }).join('')}</tbody></table></div>${B.rows.length > shown.length ? `<p class="muted">${esc(word(D, 'package.more', { n: B.rows.length - shown.length }))}</p>` : ''}`);
  if (t.row != null && B.rows[t.row]) out.push(`<div class="pkg-row" data-t="pkg:row"><h5>${esc(word(D, 'package.rowH', { i: t.row + 1, table: B.rows[t.row].table }))}</h5><pre class="jv mono">${jsonHtml(D.look, JSON.stringify(B.rows[t.row].row, null, 2))}</pre></div>`);
  // The queries: the packed observation, and the same text run again now beside it.
  out.push(`<h4>${icon('database')}${esc(P.queriesH)} <em>${B.queries.length}</em></h4>`);
  if (!B.queries.length) out.push(`<p class="muted">${esc(P.noQueries)}</p>`);
  B.queries.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    const packed = (q.results ?? [])[0] ?? null;
    const asked = t.reruns?.[i] ?? null;
    const ran = asked ? S.ran?.[asked.key] ?? null : null;
    const now = ran && !ran.code ? resultsOf(ran.output)[0] ?? { columns: packed?.columns ?? [], rows: [] } : null;
    const before = new Set((packed?.rows ?? []).map(rowId));
    const after = new Set((now?.rows ?? []).map(rowId));
    const added = now ? now.rows.filter((/** @type {any} */ r) => !before.has(rowId(r))) : [];
    const gone = packed && now ? packed.rows.filter((/** @type {any} */ r) => !after.has(rowId(r))) : [];
    const same = now ? now.rows.length - added.length : 0;
    const cols = (packed ?? now)?.columns ?? [];
    const head = `<tr><th></th>${cols.map((/** @type {any} */ c) => `<th>${esc(typeof c === 'string' ? c : c.name)}</th>`).join('')}</tr>`;
    const line = (/** @type {any[]} */ r, /** @type {string} */ k) => `<tr class="pk-${k}"><td>${pill(P.marks[k], k === 'added' ? 'green' : k === 'gone' ? 'red' : 'plain')}</td>${r.map((v) => `<td><code>${esc(v == null ? 'NULL' : String(v))}</code></td>`).join('')}</tr>`;
    const again = !asked ? btn(`pkg:rerun:${i + 1}`, { rerun: i }, `${icon('play')}<span>${esc(P.rerun)}</span>`, 'tb primary')
      : !ran ? `<h5>${icon('hourglass')}${esc(P.rerunning)}</h5>`
        : ran.code ? `<p class="note tone-red">${icon('alert')}${esc(word(D, 'package.rerunFailed', { code: ran.code }))}</p>`
          : `<h5>${icon('refresh')}${esc(word(D, 'package.nowAt', { at: iso7(ran.at ?? asked.at).slice(0, 19).replace('T', ' ') }))}</h5><b>${esc(word(D, 'package.rowsN', { n: now?.rows.length ?? 0 }))}</b>`;
    out.push(`<div class="pkg-q"><pre class="mono">${esc(q.text ?? (q.batches ?? []).join('\nGO\n'))}</pre><div class="pkg-obs">
      <div class="obs"><h5>${icon('archive')}${esc(word(D, 'package.packedAt', { at: String(q.at ?? '').slice(0, 19).replace('T', ' ') }))}</h5><b>${esc(word(D, 'package.rowsN', { n: packed?.rows.length ?? 0 }))}</b><code title="${esc(P.obsDigest)}">${esc(String(q.digest ?? '').slice(0, 19))}</code></div>
      <div class="obs">${again}</div></div>
      ${asked ? `<p class="note tone-cyan" data-t="pkg:diff:${i + 1}">${icon('difference')}${esc(now ? `${word(D, 'package.diff', { added: added.length, gone: gone.length, same })} ${P.both}` : ran?.code ? word(D, 'package.rerunFailed', { code: ran.code }) : P.rerunning)}</p>${now ? `<div class="grid-wrap"><table class="grid mini">${head}${[...added.map((/** @type {any} */ r) => line(r, 'added')), ...gone.map((/** @type {any} */ r) => line(r, 'gone'))].slice(0, D.look.results.rowsShown).join('')}</table></div>` : ''}` : ''}</div>`);
  });
  out.push('</section>');
  return { html: out.join(''), rows: word(D, 'package.statusRows', { n: B.rows.length, q: B.queries.length }), complete: true };
}
