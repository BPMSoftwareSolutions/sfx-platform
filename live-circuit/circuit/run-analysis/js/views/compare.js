// @ts-check
/**
 * Compare: any number of runs pinned, one the baseline, aligned by operation identity (capability, invoking path, operation, occurrence)
 * with the match key shown. Each row an observation in every run: added, removed, reordered, unmatched, its absolute and percentage delta
 * with its denominator, raw values kept. The first configuration difference, the first observed divergence and the first different outcome
 * are told apart; nothing is called a cause because it came first. A difference opens both source records.
 *
 * Adopted from the run analysis design's js/views/compare.js as the platform's own. Its departures: each run is the platform's run model
 * (js/inspect.js) of the reads a Run document makes of it; the configuration compared is what those reads carry (the capability and its
 * version, the input the run read names, the model its runs row names); an operation's model binding per run is a need (N-09) and is not
 * compared until a read serves it; runs like one, to pin beside it, are a runs grain read of its capability.
 *
 *   compareReadsOf(S, D, t)   each pinned run's reads, and the similar runs' read while fewer than two are pinned
 *   compareView(S, D, t)      → { html, rows, complete }
 *   stepOf(S, D, t, key)      one step of the comparison in every pinned run
 */
import { icon, btn, word, dur, pill, toneOf, idOf, when, jsonHtml } from '../ui.js';
import { readOf, queryOf, pageOf } from '../runs.js';
import { esc } from '../../../sej/js/draw.js';
import { answerOf, runReadsOf } from '../app.js';
import { inspected } from './run.js';

/** A capability's family: its name without the revision a declaration adds to it (report-v12 and report-v13 are one report). @param {string} cap */
const familyOf = (cap) => cap.replace(/-v\d+$/, '');

/**
 * The observations of a run, keyed for alignment: by identity, the root's capability as named; across revisions, the root by its family, so the
 * same operation of two revisions lines up. @param {any} I @param {string} [align]
 */
function keyed(I, align = 'identity') {
  /** @type {Map<string, any>} */
  const m = new Map();
  const count = new Map();
  for (const x of I.execs) {
    const path = [];
    for (let y = x; y; y = y.parent == null ? null : I.execs[y.parent]) path.unshift(y.viaOp ? `${y.viaOp}>${y.cap}` : align === 'revision' ? familyOf(y.cap) : y.cap);
    for (const o of x.ops) {
      const base = `${path.join('/')}#${o.name}`;
      const n = (count.get(base) ?? 0) + 1;
      count.set(base, n);
      m.set(`${base}@${n}`, { exec: x, op: o, ms: o.end != null && o.start != null ? o.end - o.start : null, order: m.size });
    }
  }
  return m;
}

/** Each pinned run's model, as its reads answered it, in the order pinned: one not read yet is left out. @param {any} S @param {any} D @param {any} t */
const runsOf = (S, D, t) => t.runs.map((/** @type {string} */ id) => inspected(S, D, { run: id })).filter(Boolean);

/** The runs grain's read of runs like one: its capability, most recent first. @param {any} D @param {any} I */
const similarRead = (D, I) => readOf(D, { ...queryOf(D, 'all'), where: [{ field: 'capability', op: 'is', value: I.cap }], page: { size: D.look.compare.similar, pages: 1, after: null } }, { zone: 'utc' });

/** @param {any} S @param {any} D @param {any} t */
export function compareReadsOf(S, D, t) {
  const out = t.runs.flatMap((/** @type {string} */ id) => { const R = runReadsOf(S, D, { run: id }); return [R.run, R.row, R.request, R.attempts, ...R.circuits]; });
  const runs = runsOf(S, D, t);
  if (t.runs.length < 2 && runs[0]) out.push(similarRead(D, runs[0]));
  return out;
}

/** One step of a comparison in every pinned run: the run, and its cell under the comparison's alignment, or null. @param {any} S @param {any} D @param {any} t @param {string} key */
export function stepOf(S, D, t, key) {
  return runsOf(S, D, t).map((/** @type {any} */ r) => ({ run: r, c: keyed(r, t.align ?? 'identity').get(key) ?? null }));
}

/** @param {any} S @param {any} D @param {any} t */
export function compareView(S, D, t) {
  const C = D.surface.compare;
  const runs = runsOf(S, D, t);
  if (runs.length < 2) return { html: `<section class="cmp"><div class="empty">${icon('comparison', 'big')}<h2>${esc(C.needTwo)}</h2><p>${esc(C.needTwoBody)}</p>${runs[0] && t.runs.length < 2 ? similarOf(S, D, t, runs[0]) : ''}</div></section>`, rows: null, complete: null };
  const base = runs.find((/** @type {any} */ r) => r.id === t.baseline) ?? runs[0];
  const revisions = new Set(runs.map((/** @type {any} */ r) => r.cap)).size > 1 && new Set(runs.map((/** @type {any} */ r) => familyOf(r.cap))).size === 1;
  const align = t.align ?? 'identity';
  const K = runs.map((/** @type {any} */ r) => keyed(r, align));
  const keys = [...new Set(K.flatMap((m) => [...m.keys()]))];
  const bi = runs.indexOf(base);
  const rows = keys.map((k) => {
    const cells = K.map((m) => m.get(k) ?? null);
    const b = cells[bi];
    const status = cells.map((c, i) => (i === bi ? 'baseline' : !c && b ? 'removed' : c && !b ? 'added' : c && b && c.order !== b.order ? 'reordered' : c && b && c.op.state !== b.op.state ? 'changed' : 'same'));
    return { k, cells, status };
  }).sort((a, b) => (a.cells[bi]?.order ?? 1e9) - (b.cells[bi]?.order ?? 1e9));
  // The three firsts, kept apart.
  const cfg = runs.map((/** @type {any} */ r) => (r === base ? null : configDiff(base, r)));
  const div = runs.map((/** @type {any} */ r, /** @type {number} */ i) => (r === base ? null : rows.find((x) => x.status[i] !== 'same' && x.status[i] !== 'baseline')?.k ?? null));
  const out = runs.map((/** @type {any} */ r) => (r === base ? null : r.r.outcome?.variant !== base.r.outcome?.variant ? `${base.r.outcome?.variant ?? '∅'} → ${r.r.outcome?.variant ?? '∅'}` : null));
  // What adds up: each run's elapsed against the baseline's, the root operation that moved most, the other root operations, and what lies
  // outside them (queue, gaps); the three sum to the whole.
  const acct = runs.map((/** @type {any} */ r, /** @type {number} */ i) => {
    if (r === base || r.elapsed == null || base.elapsed == null) return null;
    const ds = rows.filter((x) => x.cells[i]?.exec.parent == null && x.cells[bi]?.exec.parent == null && x.cells[i]?.ms != null && x.cells[bi]?.ms != null).map((x) => ({ k: x.cells[i].op.name, d: x.cells[i].ms - x.cells[bi].ms })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    if (!ds.length) return null;
    const total = r.elapsed - base.elapsed;
    const others = ds.slice(1).reduce((s, x) => s + x.d, 0);
    return { total, top: ds[0], others, outside: total - ds[0].d - others };
  });
  const signed = (/** @type {number} */ x) => `${x >= 0 ? '+' : '−'}${dur(Math.abs(x))}`;
  const sel = t.diff;
  const html = [`<section class="cmp">`];
  html.push(`<div class="cmp-runs">${runs.map((/** @type {any} */ r, /** @type {number} */ i) => `<div class="cmp-run${r === base ? ' base' : ''}"><div class="cr-head">${btn(`base:${r.id.slice(0, 8)}`, { set: { baseline: r.id } }, `${icon(r === base ? 'pin' : 'route')}<code>${esc(r.id.slice(0, 8))}</code>`, 'link', { title: C.makeBaseline })}<span class="cr-cap">${esc(r.cap)} <em>v${esc(r.r.version ?? '?')}</em></span>${pill(D.surface.words[r.state] ?? r.state, toneOf(r.state))}<span class="num">${esc(dur(r.elapsed))}</span>${r === base ? pill(C.baseline, 'cyan') : ''}<span class="grow"></span>${btn(`fork:${r.id.slice(0, 8)}`, { open: { kind: 'newrun', source: r.id, within: { runs: t.runs, baseline: base.id } } }, `${icon('derive')}<span>${esc(C.forkW)}</span>`, 'tb sm', { title: C.fork })}${btn(`unpin:${r.id.slice(0, 8)}`, { set: { runs: t.runs.filter((/** @type {string} */ x) => x !== r.id) } }, icon('x'), 'tb icon-only sm', { title: C.unpin })}</div>${r === base ? '' : `<div class="firsts"><span title="${esc(C.cfgTitle)}">${icon('sliders')}<span>${cfg[i] ? `${esc(cfg[i][0])}${cfg[i].length > 1 ? ` <i class="tag" title="${esc(cfg[i].slice(1).join('; '))}">${esc(word(D, 'compare.moreCfg', { n: cfg[i].length - 1 }))}</i>` : ''}` : esc(C.noneCfg)}</span></span><span title="${esc(C.divTitle)}">${icon('difference')}<span>${div[i] ? `<code>${esc(div[i])}</code>` : esc(C.noneDiv)}</span></span><span title="${esc(C.outTitle)}">${icon('check-circle')}<span>${out[i] ? esc(out[i]) : esc(C.noneOut)}</span></span></div>${acct[i] ? `<p class="acct" data-t="acct:${r.id.slice(0, 8)}" title="${esc(C.acctTitle)}">${icon('measure')}<span>${esc(word(D, 'compare.account', { total: signed(acct[i].total), op: acct[i].top.k, top: signed(acct[i].top.d), others: signed(acct[i].others), outside: signed(acct[i].outside) }))}</span></p>` : ''}`}</div>`).join('')}</div>`);
  html.push(`<div class="cmp-align"><span class="muted">${icon('info')}${esc(C.align)}</span><div class="seg sm">${['identity', 'revision'].map((a) => btn(`align:${a}`, { set: { align: a, diff: null } }, esc(C.aligns[a]), `seg-b${align === a ? ' on' : ''}`, { pressed: align === a, title: C.alignTitles[a] })).join('')}</div><code>${esc(C.alignKeys[align])}</code>${revisions && align === 'identity' ? `<span class="note tone-amber">${icon('alert')}${esc(C.revisionsHint)}</span>` : ''}<span class="muted">${esc(C.noCause)}</span></div>`);
  html.push(`<div class="grid-wrap"><table class="grid cmpg"><thead><tr><th>${esc(C.key)}</th>${runs.map((/** @type {any} */ r) => `<th class="${r === base ? 'base' : ''}"><code>${esc(r.id.slice(0, 8))}</code></th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr class="${sel === row.k ? 'on' : ''}"><td class="cmp-k">${btn(`diff:${row.k}`, { set: { diff: row.k } }, `<code style="padding-left:${(row.k.split('/').length - 1) * 14}px">${esc(row.k.split('/').pop() ?? row.k)}</code>`, 'link', { title: row.k })}</td>${row.cells.map((c, i) => {
    const b = row.cells[bi];
    const d = c?.ms != null && b?.ms != null && i !== bi ? c.ms - b.ms : null;
    const pct = d != null && b.ms ? (d / b.ms) * 100 : null;
    return `<td class="st-${row.status[i]}">${c ? `<span class="num">${esc(dur(c.ms))}</span>${c.op.state !== 'ok' ? pill(D.surface.words[c.op.state] ?? c.op.state, toneOf(c.op.state)) : ''}${d != null ? `<em class="${d > 0 ? 'up' : 'down'}" title="${esc(word(D, 'compare.denominator', { base: dur(b.ms) }))}">${d > 0 ? '+' : '−'}${esc(dur(Math.abs(d)))}${pct != null ? ` (${pct > 0 ? '+' : '−'}${Math.abs(pct).toFixed(0)}%)` : ''}</em>` : ''}` : `<span class="muted">${esc(C.missing)}</span>`}${row.status[i] !== 'same' && row.status[i] !== 'baseline' ? `<i class="tag">${esc(C.status[row.status[i]])}</i>` : ''}</td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`);
  // The step's testimony: in the inspector beside the grid, or here when the inspector is closed.
  if (sel && !(S.layout.rightOpen && S.layout.max == null)) {
    const row = rows.find((x) => x.k === sel);
    html.push(`<div class="cmp-src"><h4>${icon('difference')}<code>${esc(sel)}</code></h4><div class="cmp-cols">${(row?.cells ?? []).map((c, i) => `<div>${idOf(D, runs[i].id)} ${c?.op.event ? `<pre class="jv mono">${jsonHtml(D.languages, c.op.event.payload)}</pre>${btn(`src:${i}`, { open: { kind: 'run', run: runs[i].id, exec: c.exec.key, cursor: c.op.event.cursor } }, `${icon('route')}<span>${esc(C.openSource)}</span>`, 'link')}` : `<p class="muted">${esc(C.noSource)}</p>`}</div>`).join('')}</div></div>`);
  }
  html.push('</section>');
  return { html: html.join(''), rows: word(D, 'compare.statusRows', { n: rows.length, runs: runs.length }), complete: true };
}

/**
 * The configuration differences between two runs, first first, from what their reads carry: the capability, its version, the input the run
 * read names and the model its runs row names. @param {any} a @param {any} b
 */
function configDiff(a, b) {
  const out = [];
  if (a.cap !== b.cap) out.push(`capability ${a.cap} → ${b.cap}`);
  if (a.r.version !== b.r.version) out.push(`version ${a.r.version} → ${b.r.version}`);
  const ia = a.run?.capability?.probeInput ?? {}, ib = b.run?.capability?.probeInput ?? {};
  for (const k of Object.keys({ ...ia, ...ib })) if (JSON.stringify(ia[k]) !== JSON.stringify(ib[k])) out.push(`input.${k} ${JSON.stringify(ia[k])} → ${JSON.stringify(ib[k])}`);
  if ((a.row?.model ?? null) !== (b.row?.model ?? null)) out.push(`model ${a.row?.model ?? '∅'} → ${b.row?.model ?? '∅'}`);
  return out.length ? out : null;
}
/** Runs like one, to pin beside it: its capability's runs the grain answered, most recent first. @param {any} S @param {any} D @param {any} t @param {any} I */
function similarOf(S, D, t, I) {
  const a = answerOf(S, similarRead(D, I).key);
  if (a.state !== 'ok') return '';
  const xs = pageOf(D, a.value).rows.filter((/** @type {any} */ r) => r.run !== I.id && (r.state === 'completed' || r.state === 'failed'));
  return `<div class="similar">${xs.map((/** @type {any} */ r) => btn(`pin:${String(r.run).slice(0, 8)}`, { set: { runs: [...t.runs, r.run] } }, `${icon('plus')}<code>${esc(String(r.run).slice(0, 8))}</code><span>v${esc(r.version ?? '?')}</span>${when(D, S, r.at, { short: true })}`, 'tb sm')).join('')}</div>`;
}
