// @ts-check
/**
 * Analyze: the whole selected population (an explorer query, never a sample) measured by time bucket and a dimension: throughput,
 * concurrency, p50, p95 and p99 elapsed, queue share, retries, refusal rate, tokens, evidence coverage and outcomes. Every figure says its
 * unit, formula, grain, sample count, missing count and the query that computes it. A bucket brushed opens its contributors by the
 * dimension and by operation against the window before it, every contributing row one click away, and a controlled comparison from there.
 *
 * Adopted from the run analysis design's js/views/analyze.js as the platform's own. Its departures: the population is every page of the
 * runs grain's answer for the query (read-run-grain), read until whole, never a world in the page; a figure a runs row does not carry (the
 * queue's share, needing when the run was dispatched; the retries, needing its attempts) is counted missing for every run; the operations
 * of the brushed window and the window before are the events grain's testimonies there, each with its elapsed, read until whole.
 *
 *   analyzeReadsOf(S, D, t)   the reads it names: the population's pages, then the brushed windows' testimonies
 *   analyzeView(S, D, t)      → { html, rows, complete, at }
 */
import { icon, btn, word, dur } from '../ui.js';
import { readOf, pageOf, queryOf } from '../runs.js';
import { wall, PER_DAY, PER_H } from '../time.js';
import { predicateWords } from './explorer.js';
import { esc } from '../../../sej/js/draw.js';
import { answerOf } from '../app.js';
import { absence } from './absence.js';

/** A quantile of numbers. @param {number[]} xs @param {number} q */
const qOf = (xs, q) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const i = (s.length - 1) * q; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
/** @param {any[]} rs @param {number} q */
function el(rs, q) { const xs = rs.filter((r) => r.elapsed != null).map((r) => r.elapsed); return { v: qOf(xs, q), n: xs.length, missing: rs.length - xs.length }; }

/** Each metric over a bucket's runs rows: its value, the rows it counted and those missing what it needs. @type {Record<string, (rs: any[]) => { v: number | null, n: number, missing: number }>} */
const METRICS = {
  throughput: (rs) => ({ v: rs.length, n: rs.length, missing: 0 }),
  p50: (rs) => el(rs, 0.5), p95: (rs) => el(rs, 0.95), p99: (rs) => el(rs, 0.99),
  // A runs row keeps when the run was admitted and how long it took, not when it was dispatched or how many attempts it made.
  queue: (rs) => ({ v: null, n: 0, missing: rs.length }),
  retries: (rs) => ({ v: null, n: 0, missing: rs.length }),
  failed: (rs) => { const done = rs.filter((r) => r.state === 'completed' || r.state === 'failed'); return { v: done.length ? done.filter((r) => r.state === 'failed').length / done.length : null, n: done.length, missing: rs.length - done.length }; },
  tokens: (rs) => { const xs = rs.filter((r) => r.tokens != null).map((r) => r.tokens); return { v: xs.length ? xs.reduce((a, b) => a + b, 0) : null, n: xs.length, missing: rs.length - xs.length }; },
  coverage: (rs) => ({ v: rs.length ? rs.filter((r) => r.evidence === 'whole').length / rs.length : null, n: rs.length, missing: 0 }),
  concurrency: (rs) => { const iv = rs.filter((r) => r.at != null).flatMap((r) => [[r.at, 1], [r.at + (r.elapsed ?? 0), -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); let c = 0, m = 0; for (const [, d] of iv) { c += d; m = Math.max(m, c); } return { v: rs.length ? m : null, n: rs.length, missing: 0 }; },
};

/** The page size a whole population is read in. @param {any} D */
const pageSize = (D) => Math.max(...D.look.explorer.pageSizes);

/**
 * Every page of one grain query, read in turn until its continuation ends: the reads named so far, the rows they answered, and whether it is
 * whole; a page refused or not available stops it, and says so. @param {any} S @param {any} D @param {any} q
 */
function wholeOf(S, D, q) {
  const reads = [], rows = [];
  let after = null, at = null;
  for (;;) {
    const r = readOf(D, { ...q, page: { size: pageSize(D), pages: 1, after } }, { zone: 'utc' });
    reads.push(r);
    const a = answerOf(S, r.key);
    if (a.state !== 'ok') return { reads, rows, whole: false, stopped: a.state === 'reading' ? null : { ...a, id: r.id, key: r.key }, at };
    const p = pageOf(D, a.value);
    rows.push(...p.rows);
    at = at ?? p.at;
    if (!p.continuation || !p.rows.length) return { reads, rows, whole: true, stopped: null, at };
    after = p.continuation;
  }
}

/** The population: the tab's query over the runs grain, every page. @param {any} S @param {any} D @param {any} t */
const populationOf = (S, D, t) => wholeOf(S, D, { ...t.q, grain: 'runs', group: null });

/** The buckets of the population, the last ones the look shows. @param {any} D @param {any} t @param {any[]} rs */
function bucketsOf(D, t, rs) {
  const bucket = t.bucket === 'hour' ? PER_H : PER_DAY;
  /** @type {Map<number, any[]>} */
  const by = new Map();
  for (const r of rs) { if (r.at == null) continue; const k = Math.floor(r.at / bucket) * bucket; if (!by.has(k)) by.set(k, []); /** @type {any[]} */ (by.get(k)).push(r); }
  const ks = [...by.keys()].sort((a, b) => a - b).slice(-D.look.analyze.buckets);
  return { bucket, ks, by };
}

/** The brushed window and the window before it, as instants and as the rows in each. @param {any} t @param {any} B */
function windowsOf(t, B) {
  if (!t.brush) return null;
  const [a, b] = t.brush, len = b - a + 1, lo = Math.max(0, a - len);
  const rowsIn = (/** @type {number} */ i, /** @type {number} */ j) => B.ks.slice(i, j + 1).flatMap((/** @type {number} */ k) => B.by.get(k) ?? []);
  return { inside: rowsIn(a, b), before: a > 0 ? rowsIn(lo, a - 1) : [], from: B.ks[lo], start: B.ks[a], to: B.ks[b] + B.bucket };
}

/**
 * The testimonies of the brushed window and the one before it: for each capability the runs there ran, the events grain's rows whose cell is
 * one of that capability's own, every page. @param {any} S @param {any} D @param {any} w
 */
function testimoniesOf(S, D, w) {
  const caps = [...new Set([...w.before, ...w.inside].map((r) => r.capability).filter(Boolean))].sort();
  const each = caps.map((cap) => wholeOf(S, D, { ...queryOf(D, 'all'), grain: 'events', time: { field: D.grains.timeField, from: w.from, to: w.to }, where: [{ field: 'operation', op: 'has', value: `:${cap}.` }] }));
  return { reads: each.flatMap((x) => x.reads), rows: each.flatMap((x) => x.rows), whole: each.every((x) => x.whole), stopped: each.find((x) => x.stopped)?.stopped ?? null };
}

/** The reads the document names. @param {any} S @param {any} D @param {any} t */
export function analyzeReadsOf(S, D, t) {
  const P = populationOf(S, D, t);
  if (!P.whole) return P.reads;
  const w = windowsOf(t, bucketsOf(D, t, P.rows));
  return w ? [...P.reads, ...testimoniesOf(S, D, w).reads] : P.reads;
}

/** Each root operation's times in a set of runs: the testimonies whose cell is one of the run's own capability's. @param {any[]} runs @param {any[]} ts */
function opsOf(runs, ts) {
  const caps = new Map(runs.map((r) => [r.run, r.capability]));
  /** @type {Map<string, number[]>} */
  const m = new Map();
  for (const e of ts) {
    const cap = caps.get(e.run);
    if (!cap || e.elapsed == null || typeof e.operation !== 'string') continue;
    const name = e.operation.replace(/^cell:[a-z]+:/, '');
    if (!name.startsWith(`${cap}.`)) continue;
    const k = name.slice(cap.length + 1);
    if (!m.has(k)) m.set(k, []);
    /** @type {number[]} */ (m.get(k)).push(e.elapsed);
  }
  return m;
}

/** @param {any} S @param {any} D @param {any} t */
export function analyzeView(S, D, t) {
  const A = D.surface.analyze;
  const P = populationOf(S, D, t);
  if (!P.whole) {
    const html = P.stopped ? absence(D, P.stopped) : `<p class="muted pad">${icon('hourglass')}${esc(word(D, 'analyze.reading', { n: P.rows.length.toLocaleString('en-US') }))}</p>`;
    return { html: `<section class="an">${html}</section>`, rows: null, complete: false, at: P.at };
  }
  const rs = P.rows;
  const z = D.look.zones[S.zone];
  const B = bucketsOf(D, t, rs);
  const fmt = (/** @type {number} */ x) => (t.bucket === 'hour' ? `${wall(x, z).date} ${String(wall(x, z).hour).padStart(2, '0')}h` : wall(x, z).date);
  const L = D.look.analyze;
  const metric = t.metric;
  const M = METRICS[metric];
  const series = B.ks.map((k) => ({ k, rs: B.by.get(k) ?? [], ...M(B.by.get(k) ?? []) }));
  const max = Math.max(1e-9, ...series.map((s) => s.v ?? 0));
  const unit = A.units[metric];
  const show = (/** @type {number | null} */ v) => (v == null ? '—' : unit === 'span' ? dur(v) : unit === 'share' ? `${(v * 100).toFixed(1)}%` : Math.round(v).toLocaleString('en-US'));
  const brush = t.brush;
  const inBrush = (/** @type {number} */ i) => brush && i >= brush[0] && i <= brush[1];
  const out = [`<section class="an">`];
  out.push(`<div class="an-head"><div class="an-pop">${icon('funnel')}<b>${esc(word(D, 'analyze.population', { n: rs.length.toLocaleString('en-US') }))}</b>${t.q.where.map((/** @type {any} */ f, /** @type {number} */ i) => `<span class="fchip">${icon('funnel')}<span>${esc(predicateWords(D, f))}</span>${btn(`an:rm:${i}`, { set: { q: { ...t.q, where: t.q.where.filter((/** @type {any} */ _, /** @type {number} */ j) => j !== i) }, brush: null } }, icon('x'), 'fchip-x', { title: A.remove })}</span>`).join('')}${t.q.where.length ? '' : `<span class="muted">${esc(A.all)}</span>`}</div>
    <div class="an-ctl"><label class="sel-l">${esc(A.metric)} <select data-t="metric" data-cmd-select="metric">${Object.keys(METRICS).map((m) => `<option value="${m}"${m === metric ? ' selected' : ''}>${esc(A.metrics[m])}</option>`).join('')}</select></label>
    <label class="sel-l">${esc(A.by)} <select data-t="dim" data-cmd-select="dim">${A.dims.map((/** @type {string} */ d) => `<option value="${d}"${d === t.dim ? ' selected' : ''}>${esc(A.dimWords[d])}</option>`).join('')}</select></label>
    <div class="seg sm">${['day', 'hour'].map((b) => btn(`bucket:${b}`, { set: { bucket: b, brush: null } }, esc(A.buckets[b]), `seg-b${t.bucket === b ? ' on' : ''}`, { pressed: t.bucket === b })).join('')}</div>
    ${btn('an:table', { set: { table: !t.table } }, `${icon('rows')}<span>${esc(A.table)}</span>`, `tb sm${t.table ? ' on' : ''}`, { pressed: !!t.table })}</div></div>`);
  // The chart: one bar per bucket, a brush over it; where a revision's first run lands, a marker, and a brush from it to now.
  const W0 = L.bar, gap = L.gap, H = L.height;
  /** @type {Map<string, any>} */
  const firsts = new Map();
  for (const r of rs) { if (r.at == null) continue; const k = `${r.capability} v${r.version}`; if (!firsts.has(k) || r.at < firsts.get(k).at) firsts.set(k, { k, at: r.at }); }
  const revs = [...firsts.values()].map((f) => ({ ...f, i: B.ks.findIndex((k) => k === Math.floor(f.at / B.bucket) * B.bucket) })).filter((f) => f.i > 0).sort((a, b) => a.i - b.i);
  const marks = revs.map((f) => `<g class="an-rev"><line x1="${f.i * (W0 + gap) - gap / 2}" x2="${f.i * (W0 + gap) - gap / 2}" y1="0" y2="${H}"/></g>`).join('');
  const bars = series.map((s, i) => { const h = s.v == null ? 0 : Math.max(2, (s.v / max) * (H - 20)); return `<g class="ab${inBrush(i) ? ' in' : ''}" data-t="bar:${i}" data-cmd="${esc(JSON.stringify({ set: { brush: brush && !inBrush(i) && i === brush[1] + 1 ? [brush[0], i] : brush && i === brush[0] - 1 ? [i, brush[1]] : [i, i] } }))}" tabindex="0"><title>${esc(word(D, 'analyze.barTitle', { at: fmt(s.k), v: show(s.v), n: s.n, missing: s.missing }))}</title><rect class="hit" x="${i * (W0 + gap)}" y="0" width="${W0}" height="${H}"/><rect class="bar" x="${i * (W0 + gap)}" y="${H - h}" width="${W0}" height="${h}" rx="3"/>${i % Math.ceil(series.length / 10) === 0 ? `<text x="${i * (W0 + gap) + W0 / 2}" y="${H + 12}" text-anchor="middle">${esc(fmt(s.k).slice(5))}</text>` : ''}</g>`; }).join('');
  const peak = series.reduce((/** @type {any} */ b, s, i) => (s.v != null && (b == null || s.v > series[b].v) ? i : b), null);
  out.push(`<div class="an-chart"><svg viewBox="-4 -4 ${series.length * (W0 + gap) + 8} ${H + 20}" width="${series.length * (W0 + gap) + 8}" height="${H + 20}" role="img" aria-label="${esc(word(D, 'analyze.chartAria', { metric: A.metrics[metric] }))}">${bars}${marks}</svg>
    ${revs.length ? `<div class="an-revs">${revs.map((f) => btn(`change:${f.k}`, { set: { brush: [f.i, series.length - 1] } }, `${icon('derive')}<span>${esc(word(D, 'analyze.changeMark', { rev: f.k, at: fmt(f.at) }))}</span>`, `tb sm${brush && brush[0] === f.i && brush[1] === series.length - 1 ? ' on' : ''}`, { title: A.changeTitle })).join('')}</div>` : ''}
    ${peak != null ? `<span class="an-peak">${esc(word(D, 'analyze.peak', { at: fmt(series[peak].k), v: show(series[peak].v) }))}</span>` : ''}
    <dl class="an-def"><dt>${esc(A.unit)}</dt><dd>${esc(A.unitWords[unit])}</dd><dt>${esc(A.formula)}</dt><dd>${esc(A.formulas[metric])}</dd><dt>${esc(A.grain)}</dt><dd>${esc(word(D, 'analyze.grainIs', { bucket: A.buckets[t.bucket] }))}</dd><dt>${esc(A.samples)}</dt><dd>${series.reduce((s, x) => s + x.n, 0).toLocaleString('en-US')}</dd><dt>${esc(A.missing)}</dt><dd>${series.reduce((s, x) => s + x.missing, 0).toLocaleString('en-US')}</dd></dl>
    <details class="pred"><summary>${icon('braces')}${esc(A.sourceQuery)}</summary><pre class="mono">${esc(A.sql[metric] ?? A.sql.p95)}</pre>${btn('an:sql', { open: { kind: 'sql', text: A.sql[metric] ?? A.sql.p95 } }, `${icon('database')}<span>${esc(A.runIt)}</span>`, 'tb sm')}</details></div>`);
  if (t.table) out.push(`<div class="grid-wrap"><table class="grid mini"><thead><tr><th>${esc(A.buckets[t.bucket])}</th><th class="c-number">${esc(A.metrics[metric])}</th><th class="c-number">${esc(A.samples)}</th><th class="c-number">${esc(A.missing)}</th></tr></thead><tbody>${series.map((s) => `<tr><td>${esc(fmt(s.k))}</td><td class="c-number"><span class="num">${esc(show(s.v))}</span></td><td class="c-number">${s.n}</td><td class="c-number">${s.missing}</td></tr>`).join('')}</tbody></table></div>`);
  const w = windowsOf(t, B);
  if (w && brush) {
    const { inside, before } = w;
    out.push(`<div class="an-brush"><h4>${icon('funnel')}${esc(word(D, 'analyze.brushed', { from: fmt(w.start), to: fmt(B.ks[brush[1]]), n: inside.length, before: before.length }))}</h4>`);
    // By the dimension.
    const dimKey = (/** @type {any} */ r) => (t.dim === 'version' ? `${r.capability} v${r.version}` : String(r[t.dim] ?? '∅'));
    /** @type {Map<string, any>} */
    const groups = new Map();
    for (const [side, xs] of /** @type {[string, any[]][]} */ ([['in', inside], ['before', before]])) for (const r of xs) { const k = dimKey(r); if (!groups.has(k)) groups.set(k, { k, in: [], before: [] }); groups.get(k)[side].push(r); }
    const gs = [...groups.values()].map((g) => ({ ...g, a: M(g.in), b: M(g.before) })).sort((x, y) => (y.a.v ?? 0) - (y.b.v ?? 0) - ((x.a.v ?? 0) - (x.b.v ?? 0)));
    out.push(`<table class="grid mini"><thead><tr><th>${esc(A.dimWords[t.dim])}</th><th class="c-number">${esc(A.before)}</th><th class="c-number">${esc(A.inBrush)}</th><th class="c-number">${esc(A.delta)}</th><th class="c-number">${esc(A.samples)}</th><th></th></tr></thead><tbody>${gs.slice(0, 12).map((g) => `<tr><td>${esc(g.k)}</td><td class="c-number"><span class="num">${esc(show(g.b.v))}</span></td><td class="c-number"><span class="num">${esc(show(g.a.v))}</span></td><td class="c-number">${g.a.v != null && g.b.v != null ? `<span class="num ${g.a.v > g.b.v ? 'up' : 'down'}">${esc(unit === 'span' ? `${g.a.v > g.b.v ? '+' : '−'}${dur(Math.abs(g.a.v - g.b.v))}` : show(g.a.v - g.b.v))}</span>` : '<span class="muted">—</span>'}</td><td class="c-number">${g.a.n}/${g.b.n}</td><td>${btn(`an:rows:${g.k}`, { open: { kind: 'explorer', scope: 'all', q: { ...t.q, where: [...t.q.where, ...(t.dim === 'version' ? [{ field: 'capability', op: 'is', value: g.in[0]?.capability ?? g.before[0]?.capability }, { field: 'version', op: 'is', value: (g.in[0] ?? g.before[0])?.version }] : [{ field: t.dim, op: 'is', value: g.k === '∅' ? null : g.k }])], time: { field: 'admitted', from: w.start, to: w.to } } } }, `${icon('rows')}<span>${esc(A.openRows)}</span>`, 'link')}</td></tr>`).join('')}</tbody></table>`);
    // By operation: the root's operations as the testimonies of each window testified them, the brush against the window before.
    const T = testimoniesOf(S, D, w);
    if (!T.whole) out.push(T.stopped ? absence(D, T.stopped) : `<p class="muted pad">${icon('hourglass')}${esc(word(D, 'analyze.readingOps', { n: T.rows.length.toLocaleString('en-US') }))}</p>`);
    else {
      const oa = opsOf(inside, T.rows), ob = opsOf(before, T.rows);
      const ops = [...new Set([...oa.keys(), ...ob.keys()])].map((k) => ({ k, a: qOf(oa.get(k) ?? [], 0.95), b: qOf(ob.get(k) ?? [], 0.95), na: (oa.get(k) ?? []).length, nb: (ob.get(k) ?? []).length })).sort((x, y) => ((y.a ?? 0) - (y.b ?? 0)) - ((x.a ?? 0) - (x.b ?? 0)));
      // What adds up: means. The mean elapsed's change is the root operations' mean changes plus what lies outside them (queue, gaps).
      const meanOf = (/** @type {number[]} */ xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
      const ended = (/** @type {any[]} */ xs) => xs.filter((r) => r.elapsed != null);
      const total = meanOf(ended(inside).map((r) => r.elapsed)) - meanOf(ended(before).map((r) => r.elapsed));
      const ma = opsOf(ended(inside), T.rows), mb = opsOf(ended(before), T.rows);
      const per = [...new Set([...ma.keys(), ...mb.keys()])].map((k) => ({ k, d: meanOf(ma.get(k) ?? []) * ((ma.get(k) ?? []).length / Math.max(1, ended(inside).length)) - meanOf(mb.get(k) ?? []) * ((mb.get(k) ?? []).length / Math.max(1, ended(before).length)) })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
      const top = per[0] ?? null;
      const others = per.slice(1).reduce((s, o) => s + o.d, 0);
      const outside = total - (top?.d ?? 0) - others;
      const signed = (/** @type {number} */ x) => `${x >= 0 ? '+' : '−'}${dur(Math.abs(x))}`;
      out.push(`<h5>${icon('step-fwd')}${esc(A.byOperation)}</h5>${ops.length ? `<table class="grid mini"><thead><tr><th>${esc(A.operation)}</th><th class="c-number">${esc(A.p95before)}</th><th class="c-number">${esc(A.p95in)}</th><th class="c-number">${esc(A.delta)}</th><th class="c-number">${esc(A.samples)}</th></tr></thead><tbody>${ops.slice(0, 10).map((o) => `<tr><td><code>${esc(o.k)}</code></td><td class="c-number"><span class="num">${esc(dur(o.b))}</span></td><td class="c-number"><span class="num">${esc(dur(o.a))}</span></td><td class="c-number">${o.a != null && o.b != null ? `<span class="num ${o.a > o.b ? 'up' : 'down'}">${o.a > o.b ? '+' : '−'}${esc(dur(Math.abs(o.a - o.b)))}</span>` : '—'}</td><td class="c-number">${o.na}/${o.nb}</td></tr>`).join('')}</tbody></table>` : `<p class="muted pad">${esc(word(D, 'analyze.noOps', { n: T.rows.length }))}</p>`}
        ${top ? `<p class="note tone-${Math.abs(outside) + Math.abs(others) > Math.abs(total) * 0.25 ? 'amber' : 'cyan'}" data-t="an:account">${icon('measure')}${esc(word(D, 'analyze.account', { total: signed(total), op: top.k, top: signed(top.d), others: signed(others), outside: signed(outside) }))}</p>` : ''}`);
    }
    const slow = [...inside].filter((r) => r.elapsed != null).sort((a, b) => b.elapsed - a.elapsed)[0];
    const typical = [...before].filter((r) => r.elapsed != null).sort((a, b) => a.elapsed - b.elapsed)[Math.floor(before.length / 2)];
    out.push(`<div class="an-acts">${slow && typical ? btn('an:compare', { open: { kind: 'compare', runs: [typical.run, slow.run], baseline: typical.run } }, `${icon('comparison')}<span>${esc(word(D, 'analyze.compareSlow', { slow: slow.run.slice(0, 8), typical: typical.run.slice(0, 8) }))}</span>`, 'tb primary') : ''}${btn('an:open', { open: { kind: 'explorer', scope: 'all', q: { ...t.q, time: { field: 'admitted', from: w.start, to: w.to } } } }, `${icon('rows')}<span>${esc(word(D, 'analyze.openAll', { n: inside.length }))}</span>`, 'tb')}${btn('an:clear', { set: { brush: null } }, `${icon('x')}<span>${esc(A.clearBrush)}</span>`, 'tb')}</div></div>`);
  } else out.push(`<p class="muted pad">${icon('pointer')}${esc(A.brushHint)}</p>`);
  out.push('</section>');
  return { html: out.join(''), rows: word(D, 'analyze.statusRows', { n: rs.length.toLocaleString('en-US') }), complete: true, at: P.at };
}
