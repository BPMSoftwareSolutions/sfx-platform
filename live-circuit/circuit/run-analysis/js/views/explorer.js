// @ts-check
/**
 * The Run Explorer: the whole database's history at a grain (runs by default), with no owner predicate, hidden limit or sampling. Its head
 * holds scope, grain and search; its filter row the time field and range (quick, typed in the zone shown with an ambiguous wall time resolved
 * by offset, or recurring hours and weekdays), every filter as a removable chip, membership live or frozen, and grouping; its summary the
 * exact count matched beside what is loaded and the distinct runs, and a collapsible chart of the matched population by day; then the grid,
 * every cell a filter, every id a door; then continuation, selection across pages and what to do with the rows.
 *
 * Adopted from the run analysis design's js/views/explorer.js as the platform's own. Its departure: every count, row, group and day is what
 * read-run-grain answered for the query, never computed in the page. The head and filters are mounted before any answer; the summary, chart
 * and grid draw the answer, or its absence where the answer would stand. A count the database is still making is said to be pending.
 */
import { esc, icon, btn, field, word, when, dur, toneOf, pill, chip } from '../ui.js';
import { ROLLING, readOf } from '../runs.js';
import { grainOf, answerOf, explorerRead } from '../app.js';
import { fromWall, wall, PER_DAY, PER_MS, iso7 } from '../time.js';
import { absence } from './absence.js';

/** A count as words: the number, or the database still counting. @param {any} D @param {any} n */
const countOf = (D, n) => (typeof n === 'number' ? n.toLocaleString('en-US') : word(D, 'platform.counting'));

/** @param {any} S @param {any} D @param {any} t */
export function explorerView(S, D, t) {
  const q = t.q;
  const G = D.grains.grains[q.grain];
  const X = D.surface.explorer;
  const r = explorerRead(S, D, t);
  const R = grainOf(S, D, r);
  const cols = G.columns.filter((/** @type {any} */ c) => (t.cols?.[c.id] ?? c.show));
  const out = [];
  out.push(`<section class="ex" data-grain="${esc(q.grain)}">`);
  // Head: scope, grain, search.
  out.push(`<div class="ex-head">
    <div class="seg" role="group" aria-label="${esc(X.scopeAria)}">${['all', 'mine'].map((s) => btn(`scope:${s}`, { scope: s }, `${icon(s === 'all' ? 'history' : 'user')}<span>${esc(s === 'all' ? X.all : X.mine)}</span>`, `seg-b${q.scope === s ? ' on' : ''}`, { pressed: q.scope === s })).join('')}</div>
    <div class="seg grains" role="tablist" aria-label="${esc(X.grainAria)}">${D.grains.order.map((/** @type {string} */ g) => btn(`grain:${g}`, { grain: g }, esc(D.grains.grains[g].word), `seg-b${q.grain === g ? ' on' : ''}`, { role: 'tab', pressed: q.grain === g })).join('')}</div>
    <form class="ex-search" data-submit="${esc(JSON.stringify({ search: true }))}">${icon('search')}${field(S, `search:${t.id}`, { hint: X.searchHint, mono: true })}${btn('search', { search: true }, esc(X.find), 'tb')}${q.search ? btn('search:clear', { search: '' }, icon('x'), 'tb icon-only', { title: X.clearSearch }) : ''}</form>
  </div>`);
  // Filters: time, chips, membership, grouping.
  out.push(`<div class="ex-filters">${timeRow(S, D, t, q)}</div>`);
  const chips = chipsOf(S, D, t, q);
  const A = R.state === 'ok' ? R.value : null;
  out.push(`<div class="ex-chips">${chips || `<span class="muted">${esc(X.noFilters)}</span>`}${chips ? btn('filters:clear', { clearScope: true }, `${icon('x')}<span>${esc(X.clearAll)}</span>`, 'link') : ''}
    <span class="grow"></span>
    <span class="memb">${q.membership === 'frozen' ? `${pill(X.frozen, 'cyan')} ${when(D, S, q.frozenAt, { short: true })} ${btn('follow', { freeze: false }, `${icon('signal')}<span>${esc(X.follow)}</span>`, 'tb')}` : `${pill(X.live, 'blue')} ${btn('freeze', { freeze: true }, `${icon('pin')}<span>${esc(X.freeze)}</span>`, 'tb', { off: !A })}`}</span>
    <label class="sel-l">${esc(X.group)} <select data-t="group" data-cmd-select="group">${['', ...G.groups ?? []].map((g) => `<option value="${esc(g)}"${(q.group ?? '') === g ? ' selected' : ''}>${esc(g ? X.groups[g] ?? g : X.noGroup)}</option>`).join('')}</select></label>
  </div>`);
  if (!A) {
    // The answer is not here: what stands in its place says why, and the head above stays usable.
    out.push(`<div class="ex-absent">${absence(D, { ...R, id: r.id, key: r.key })}</div></section>`);
    return { html: out.join(''), rows: R.state === 'reading' ? word(D, 'platform.reading') : null, complete: null, at: null };
  }
  // Summary and chart.
  const sub = [`<b class="n" data-t="matched"${A.counted ? '' : ` title="${esc(word(D, 'platform.pendingCount'))}"`}>${esc(countOf(D, A.matched))}</b> <span>${esc(X.matched)}</span>`, `<span>${esc(word(D, 'explorer.loaded', { loaded: (A.start + A.loaded).toLocaleString('en-US'), from: (A.start + 1).toLocaleString('en-US') }))}</span>`];
  if (A.distinct != null) sub.push(`<span>${esc(word(D, 'explorer.distinct', { n: A.distinct.toLocaleString('en-US') }))}</span>`);
  sub.push(`<span class="muted">${esc(X.asOf)} ${when(D, S, A.at, { short: true })}</span>`);
  if (t.checked.length) sub.push(`<span class="checked">${esc(word(D, 'explorer.checked', { n: t.checked.length.toLocaleString('en-US') }))}</span>`);
  out.push(`<div class="ex-sum">${sub.join('<i class="dot"></i>')}<span class="grow"></span>${A.days ? btn('charts', { charts: !t.charts }, `${icon(t.charts ? 'chev-down' : 'chev-right')}<span>${esc(X.charts)}</span>`, 'link', { pressed: t.charts }) : ''}</div>`);
  if (t.charts && A.days) out.push(chartOf(S, D, A));
  if (q.group && A.groups) out.push(groupsOf(S, D, t, A));
  // The grid.
  out.push(`<div class="grid-wrap" role="region" aria-label="${esc(G.word)}" tabindex="0"><table class="grid${S.density === 'comfortable' ? ' roomy' : ''}"><thead><tr>
    <th class="ck">${btn('check:all', { checkAll: !t.checkedAll }, icon(t.checkedAll ? 'check' : 'minus'), 'ck-b', { title: word(D, 'explorer.checkAll', { n: A.loaded }), pressed: !!t.checkedAll })}</th>
    ${cols.map((/** @type {any} */ c) => { const k = q.sort.findIndex((/** @type {any} */ s) => s.field === c.id); const s = q.sort[k]; return `<th class="c-${c.kind}" aria-sort="${s ? (s.dir === 'desc' ? 'descending' : 'ascending') : 'none'}">${btn(`sort:${c.id}`, { sort: c.id }, `<span>${esc(c.word)}</span>${s ? `${icon(s.dir === 'desc' ? 'chev-down' : 'arrow-up', 'so')}${q.sort.length > 1 ? `<sup>${k + 1}</sup>` : ''}` : ''}`, 'th-b', { title: X.sortHint })}</th>`; }).join('')}
  </tr></thead><tbody>`);
  for (const row of A.rows) {
    const on = t.focus === row.key;
    out.push(`<tr class="${on ? 'on' : ''}" data-key="${esc(row.key)}">`);
    out.push(`<td class="ck">${btn(`check:${row.key}`, { check: row.key }, icon(t.checked.includes(row.key) ? 'check' : 'minus'), `ck-b${t.checked.includes(row.key) ? ' on' : ''}`, { pressed: t.checked.includes(row.key), title: X.check })}</td>`);
    for (const c of cols) out.push(`<td class="c-${c.kind}">${cellOf(S, D, t, row, c)}</td>`);
    out.push('</tr>');
  }
  if (!A.rows.length) out.push(`<tr><td colspan="${cols.length + 1}" class="none">${icon('search')}${noneOf(S, D, t, q)}</td></tr>`);
  out.push('</tbody></table></div>');
  // Foot: continuation and actions.
  const more = A.continuation != null;
  const exporting = !!t.exporting;
  out.push(`<div class="ex-foot">
    ${btn('more', { more: true }, `${icon('chev-down')}<span>${esc(word(D, 'explorer.more', { n: typeof A.matched === 'number' ? Math.min(q.page.size, A.matched - A.start - A.loaded) : q.page.size }))}</span>`, 'tb', { off: !more })}
    ${btn('next', { nextPage: true }, `${icon('arrow-right')}<span>${esc(X.next)}</span>`, 'tb', { off: !more, title: more ? word(D, 'explorer.after', { keys: Object.entries(A.continuation).map(([k, v]) => `${k}=${typeof v === 'number' && k === 'at' ? iso7(v) : v}`).join(', ') }) : '' })}
    ${q.page.after ? btn('first', { firstPage: true }, `${icon('restart')}<span>${esc(X.first)}</span>`, 'tb') : ''}
    <label class="sel-l">${esc(X.pageSize)} <select data-t="page-size" data-cmd-select="pageSize">${D.look.explorer.pageSizes.map((/** @type {number} */ n) => `<option value="${n}"${q.page.size === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    ${q.page.after ? `<span class="cont" title="${esc(X.contTitle)}">${icon('pin')}<code>${esc(word(D, 'explorer.continued', { key: String(q.page.after.key).slice(0, 8) }))}</code></span>` : ''}
    <span class="grow"></span>
    ${field(S, `cohort:${t.id}`, { hint: X.cohortHint, cls: 'cohort-f' })}${btn('cohort', { saveCohort: true }, `${icon('pin')}<span>${esc(X.saveCohort)}</span>`, 'tb')}
    ${btn('compare', { compareChecked: true }, `${icon('comparison')}<span>${esc(word(D, 'explorer.compare', { n: t.checked.length }))}</span>`, 'tb', { off: t.checked.length < 2 })}
    ${btn('analyze', { analyzeQuery: true }, `${icon('trend')}<span>${esc(X.analyze)}</span>`, 'tb')}
    ${btn('export', { export: true }, `${icon(exporting ? 'hourglass' : 'download')}<span>${esc(word(D, 'explorer.export', { n: countOf(D, A.matched) }))}</span>`, 'tb', { off: exporting })}
    ${btn('as-sql', { asSql: true }, `${icon('database')}<span>${esc(X.asSql)}</span>`, 'tb primary', { key: 'Ctrl+Shift+Q' })}
  </div>`);
  out.push('</section>');
  return { html: out.join(''), rows: word(D, 'explorer.statusRows', { loaded: (A.start + A.loaded).toLocaleString('en-US'), matched: countOf(D, A.matched) }), complete: A.counted, at: A.at };
}

/**
 * Nothing on the page: say where the rows are when the scope hides them (the same query over all history, as its own read), never only
 * that nothing matched. @param {any} S @param {any} D @param {any} t @param {any} q
 */
function noneOf(S, D, t, q) {
  const X = D.surface.explorer;
  if (q.scope === 'mine') {
    const r = readOf(D, { ...q, scope: 'all', page: { ...q.page, size: 1, pages: 1, after: null } }, { zone: S.zone });
    const a = answerOf(S, r.key);
    if (a.state === 'ok' && a.value.matched !== 0) return `<span>${esc(word(D, 'explorer.elsewhere', { n: countOf(D, a.value.matched) }))}</span>${btn('none:all', { scope: 'all' }, `${icon('history')}<span>${esc(X.showAll)}</span>`, 'tb primary')}`;
    if (a.state !== 'ok') return absence(D, { ...a, id: r.id, key: r.key });
  }
  return `<span>${esc(X.noRows)}</span>${q.scope === 'mine' || q.where.length || q.search || q.time ? btn('none:clear', { clearScope: true }, esc(X.clearAll), 'link') : ''}`;
}

/** The time row: field, quick ranges, exact interval in the zone shown, recurring hours and weekdays. @param {any} S @param {any} D @param {any} t @param {any} q */
function timeRow(S, D, t, q) {
  const X = D.surface.explorer;
  const T = q.time;
  const fields = Object.keys(X.fields);
  const typedFrom = S.form[`from:${t.id}`] ?? '', typedTo = S.form[`to:${t.id}`] ?? '';
  const z = D.look.zones[S.zone];
  const amb = (/** @type {string} */ s, /** @type {string} */ side) => {
    if (!s || /Z|[+-]\d{2}:\d{2}$/.test(s.trim())) return '';
    const xs = fromWall(s, z);
    if (xs.length === 2) return `<span class="amb" data-t="ambiguous:${side}">${icon('uncertain')}<span>${esc(X.ambiguous)}</span>${xs.map((x, i) => btn(`pick:${side}:${i}`, { time: { typed: true, [side === 'from' ? 'pickFrom' : 'pickTo']: i, [side === 'from' ? 'pickTo' : 'pickFrom']: side === 'from' ? T?.typed?.pickTo ?? 0 : T?.typed?.pickFrom ?? 0 } }, esc(wall(x, z).text), `tb sm${(side === 'from' ? T?.typed?.pickFrom : T?.typed?.pickTo) === i ? ' on' : ''}`)).join('')}</span>`;
    if (xs.length === 0) return `<span class="amb bad" data-t="gap:${side}">${icon('alert')}<span>${esc(X.noSuchTime)}</span></span>`;
    return '';
  };
  const field0 = T?.field ?? D.grains.timeField;
  return `<div class="tr">
    <span class="lbl">${icon('clock')}${esc(X.time)}</span>
    <div class="seg sm" role="group" aria-label="${esc(X.timeField)}">${fields.map((f) => btn(`tfield:${f}`, { time: { field: f } }, esc(X.fields[f]), `seg-b${field0 === f ? ' on' : ''}`, { pressed: field0 === f, title: X.fieldTitles[f] })).join('')}</div>
    <div class="seg sm" role="group" aria-label="${esc(X.quick)}">${Object.keys(ROLLING).map((k) => btn(`rolling:${k}`, { time: { rolling: k } }, esc(X.rolling[k]), `seg-b${T?.rolling === /** @type {any} */ (ROLLING)[k] ? ' on' : ''}`)).join('')}</div>
    <span class="range"><label>${esc(X.from)} ${field(S, `from:${t.id}`, { hint: X.instantHint, mono: true, cls: 'when-f' })}</label><label>${esc(X.to)} ${field(S, `to:${t.id}`, { hint: X.instantHint, mono: true, cls: 'when-f' })}</label>${btn('apply-time', { time: { typed: true } }, esc(X.apply), 'tb sm', { off: !typedFrom && !typedTo })}<em class="muted">${esc(word(D, 'explorer.inZone', { zone: z.label }))}</em></span>
    ${amb(typedFrom, 'from')}${amb(typedTo, 'to')}
    <span class="rec">${btn('hours:work', { time: { hours: [9, 17] } }, esc(X.workHours), `tb sm${T?.hours ? ' on' : ''}`)}${btn('days:week', { time: { weekdays: [1, 2, 3, 4, 5] } }, esc(X.weekdays), `tb sm${T?.weekdays ? ' on' : ''}`)}</span>
    ${T ? btn('time:clear', { time: null }, icon('x'), 'tb sm icon-only', { title: X.clearTime }) : ''}
  </div>`;
}

/** Every active filter as a chip that removes it: scope, search, time, each predicate. @param {any} S @param {any} D @param {any} t @param {any} q */
function chipsOf(S, D, t, q) {
  const X = D.surface.explorer;
  const out = [];
  if (q.scope === 'mine') out.push(chip('chip:scope', X.mine, { scope: 'all' }, 'user'));
  if (q.search) out.push(chip('chip:search', word(D, 'explorer.chipSearch', { text: q.search }), { search: '' }, 'search'));
  if (q.time) {
    const f = X.fields[q.time.field ?? D.grains.timeField];
    if (q.time.rolling) out.push(chip('chip:time', word(D, 'explorer.chipRolling', { field: f, span: dur(q.time.rolling * PER_MS) }), { time: null }, 'clock'));
    else if (q.time.from != null || q.time.to != null) out.push(chip('chip:time', word(D, 'explorer.chipRange', { field: f, from: q.time.from != null ? iso7(q.time.from) : '…', to: q.time.to != null ? iso7(q.time.to) : '…' }), { time: null }, 'clock'));
    if (q.time.hours) out.push(chip('chip:hours', word(D, 'explorer.chipHours', { from: q.time.hours[0], to: q.time.hours[1], zone: D.look.zones[S.zone].label }), { time: { hours: null } }, 'clock'));
    if (q.time.weekdays) out.push(chip('chip:weekdays', X.weekdays, { time: { weekdays: null } }, 'calendar'));
  }
  q.where.forEach((/** @type {any} */ f, /** @type {number} */ i) => out.push(chip(`chip:where:${i}`, predicateWords(D, f), { where: { remove: i } })));
  return out.join('');
}
/** A predicate in words. @param {any} D @param {any} f @returns {string} */
export function predicateWords(D, f) {
  const X = D.surface.explorer;
  if (f.any) return `(${f.any.map((/** @type {any} */ x) => predicateWords(D, x)).join(` ${X.or} `)})`;
  if (f.all) return `(${f.all.map((/** @type {any} */ x) => predicateWords(D, x)).join(` ${X.and} `)})`;
  if (f.none) return `${X.not} (${f.none.map((/** @type {any} */ x) => predicateWords(D, x)).join(` ${X.or} `)})`;
  const v = Array.isArray(f.value) ? f.value.map((/** @type {any} */ x) => x ?? '∅').join(', ') : f.value ?? '';
  return word(D, `explorer.ops.${f.op}`, { field: f.field, value: v });
}

/** One cell: its value drawn by kind, and a door to filter by it. @param {any} S @param {any} D @param {any} t @param {any} r @param {any} c */
function cellOf(S, D, t, r, c) {
  const v = r[c.id];
  const filt = v == null || c.kind === 'time' || c.kind === 'span' ? '' : btn(`cell:filter:${r.key}:${c.id}`, { where: { add: { field: c.id, op: 'is', value: v } } }, icon('funnel'), 'cf', { title: word(D, 'explorer.filterBy', { value: String(v) }) });
  const short = (/** @type {any} */ x) => `<code class="id" title="${esc(x)}">${esc(String(x).slice(0, 8))}</code>`;
  let inner;
  switch (c.kind) {
    case 'time': inner = btn(`row:${r.key}`, { focus: r.key }, when(D, S, v, { short: true }), 'cell-b'); break;
    case 'id': inner = v ? (c.opens ? btn(`open:${r.key}:${c.id}`, { open: { kind: c.opens, [c.opens]: v } }, short(v), 'link') : short(v)) : `<span class="muted">${esc(D.surface.explorer.noRun)}</span>`; break;
    case 'state': case 'outcome': case 'evidence': case 'finding': inner = v == null ? '<span class="muted">—</span>' : pill(D.surface.words[v] ?? v, toneOf(v)); break;
    case 'span': inner = v == null ? '<span class="muted">—</span>' : `<span class="num">${esc(dur(v))}</span>`; break;
    case 'number': inner = v == null ? '<span class="muted">—</span>' : `<span class="num">${esc(Number(v).toLocaleString('en-US'))}</span>`; break;
    case 'bool': inner = v ? icon('check') : '<span class="muted">—</span>'; break;
    case 'capability': inner = `<span class="cap">${icon('cube')}<span>${esc(v ?? '')}</span>${c.version && r[c.version] != null ? `<em>v${esc(r[c.version])}</em>` : ''}</span>`; break;
    case 'event': inner = v ? `<code class="ev">${esc(v)}</code>` : '<span class="muted">—</span>'; break;
    default: inner = v == null ? '<span class="muted">—</span>' : `<span class="tx" title="${esc(v)}">${esc(String(v))}</span>`;
  }
  return `<div class="cell">${inner}${filt}</div>`;
}

/**
 * The matched population by day, by state, as the answer counted it: a small stacked bar per day, each bar's counts in its title, and how
 * many rows fall outside the days drawn. @param {any} S @param {any} D @param {any} A
 */
function chartOf(S, D, A) {
  const X = D.surface.explorer;
  const z = D.look.zones[S.zone];
  const days = D.look.explorer.chartsDays;
  const keys = Array.from({ length: days }, (_, i) => wall(A.at - (days - 1 - i) * PER_DAY, z).date);
  /** The states in the order the answer names them. */
  const states = [...new Set(A.days.filter((/** @type {any} */ d) => d.date != null).map((/** @type {any} */ d) => d.state ?? ''))];
  /** @type {Map<string, Record<string, number>>} */
  const m = new Map(keys.map((k) => [k, Object.fromEntries(states.map((s) => [s, 0]))]));
  let outside = 0;
  for (const d of A.days) { const b = d.date != null ? m.get(d.date) : undefined; if (b) b[d.state ?? ''] += d.count; else outside += d.count; }
  const max = Math.max(1, ...[...m.values()].map((b) => states.reduce((s, x) => s + b[x], 0)));
  const W = 22, H = 64, gap = 6;
  const name = (/** @type {string} */ s) => (s ? D.surface.words[s] ?? s : '—');
  const bars = keys.map((k, i) => {
    const b = /** @type {Record<string, number>} */ (m.get(k));
    let y = H;
    const total = states.reduce((s, x) => s + b[x], 0);
    const segs = states.filter((s) => b[s]).map((s) => { const h = Math.max(2, (b[s] / max) * (H - 4)); y -= h; return `<rect class="bar tone-${toneOf(s || null)}" x="${i * (W + gap)}" y="${y.toFixed(1)}" width="${W}" height="${(h - 2).toFixed(1)}" rx="2"/>`; }).join('');
    return `<g class="day" tabindex="0" data-t="chart:${k}"><title>${esc(`${k}: ${total} — ${states.filter((s) => b[s]).map((s) => `${b[s]} ${name(s)}`).join(', ')}`)}</title><rect class="hit" x="${i * (W + gap) - 2}" y="0" width="${W + 4}" height="${H + 14}"/>${segs}<text x="${i * (W + gap) + W / 2}" y="${H + 12}" text-anchor="middle">${esc(k.slice(8))}</text></g>`;
  }).join('');
  const legend = states.map((s) => `<span class="lg tone-${toneOf(s || null)}"><i></i>${esc(name(s))}</span>`).join('');
  return `<div class="ex-chart"><svg viewBox="-4 0 ${days * (W + gap) + 4} ${H + 16}" width="${days * (W + gap) + 4}" height="${H + 16}" role="img" aria-label="${esc(X.chartAria)}">${bars}</svg><div class="lgs">${legend}<span class="muted">${esc(word(D, 'explorer.chartNote', { days, outside: outside.toLocaleString('en-US'), zone: z.label }))}</span></div></div>`;
}

/** The groups of the matched population as the answer gave them: each its count, failures and median elapsed, a door to filter to it. @param {any} S @param {any} D @param {any} t @param {any} A */
function groupsOf(S, D, t, A) {
  const X = D.surface.explorer;
  const shown = A.groups.slice(0, 40);
  return `<div class="ex-groups"><table class="grid mini"><thead><tr><th>${esc(X.groups[t.q.group] ?? t.q.group)}</th><th class="c-number">${esc(X.count)}</th><th class="c-number">${esc(X.failedN)}</th><th class="c-span">${esc(X.median)}</th><th></th></tr></thead><tbody>${shown.map((/** @type {any} */ g) => `<tr><td>${esc(g.key ?? '∅')}</td><td class="c-number"><span class="num">${g.count.toLocaleString('en-US')}</span></td><td class="c-number"><span class="num">${g.failed}</span></td><td class="c-span"><span class="num">${esc(dur(g.median))}</span></td><td>${t.q.group === 'day' ? '' : btn(`group:open:${g.key}`, { where: { add: { field: t.q.group, op: 'is', value: g.key } } }, icon('funnel'), 'cf show', { title: word(D, 'explorer.filterBy', { value: g.key ?? '∅' }) })}</td></tr>`).join('')}</tbody></table>${A.groups.length > shown.length ? `<p class="muted">${esc(word(D, 'explorer.moreGroups', { n: A.groups.length - shown.length }))}</p>` : ''}</div>`;
}
