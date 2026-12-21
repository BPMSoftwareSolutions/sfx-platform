// @ts-check
/**
 * The Run document: one run, from what the console reads of it (js/inspect.js), its identity always in view; its milestones, each evidenced
 * on its own; a timeline to scrub, play and step by cursor; and six synchronized views of the same occurrences (Circuit, Waterfall, Calls,
 * Events, Documents, Raw). Each execution's circuit is Maintenance's drawing (workbench/js/layout.js, workbench/js/draw.js), imported, lit by
 * what the run testified. The lens beneath the selected part shows what the declaration obliges, what the part holds as SEJ beside its piece
 * of the capability's feature spec (the shared engine's specOfPart and linkedRevealHtmlOf), what was observed, its testimony, whom it
 * called and what came back. The side panel raises where the spec and the SEJ disagree (featureFindingsOf).
 *
 * Adopted from the run analysis design's js/views/run.js as the platform's own. Its departures: a run is the API host's answers (the run
 * read, its events and graphs, and the grains' rows for it), never a world in the page; a document the identity database keeps that no read
 * serves (a chunk's stored digest) is drawn as not read; a capability's feature spec is the one its circuit read carried, and a circuit with
 * none draws its SEJ alone.
 *
 *   runView(S, D, t)          → { html, rows, complete, at }
 *   inspected(S, D, t)        → the run's model as the reads answered it, or null while its run read has not answered
 *   cursorOf(S, D, t, c)      → where a cursor command lands
 *   sejSection, sourceOfCircuit, findingsOf, as the run analysis skill names them
 */
import { icon, btn, word, when, dur, toneOf, pill, jsonHtml } from '../ui.js';
import { inspectOf, lightsOfExec, covered } from '../inspect.js';
import { iso7, ticksOf } from '../time.js';
import { layoutCircuit } from '../../../workbench/js/layout.js';
import { worldOf } from '../dock.js';
import { drawCircuit } from '../../../workbench/js/draw.js';
import { specOfPart, featureFindingsOf } from '../../../sej/js/feature.js';
import { linkedRevealHtmlOf } from '../../../sej/js/sej-strip.js';
import { J } from '../../../sej/js/data.js';
import { kernelOfProvider } from '../../../sej/js/kernels.js';
import { paintOf } from '../../../agent/js/syntax.js';
import { sha256 } from '../../../api-catalogue/js/sha256.js';
import { carriedCircuitOf } from '../../../api-catalogue/js/run-circuit-of.js';
import { esc } from '../../../sej/js/draw.js';
import { answerOf, runReadsOf } from '../app.js';
import { absence } from './absence.js';

/** Maintenance's documents with the engine's own, as the reveal and the findings take them. @type {WeakMap<any, any>} */
const engines = new WeakMap();
/** @param {any} D */
export const engineOf = (D) => { if (!engines.has(D.cm)) engines.set(D.cm, { ...D.cm, repairs: J.repairs, sej: J.sej, kernel: { sej: J.operators.sej } }); return engines.get(D.cm); };

/** @type {Map<string, any>} */
const CACHE = new Map();
/** The run's model as its reads answered, cached by the answers it was made from. @param {any} S @param {any} D @param {any} t */
export function inspected(S, D, t) {
  const R = runReadsOf(S, D, t);
  const a = answerOf(S, R.run.key);
  if (a.state !== 'ok') return null;
  const circuits = Object.fromEntries(R.circuits.map((/** @type {any} */ r) => [r.cap, answerOf(S, r.key)]).filter(([, x]) => x.state === 'ok').map(([k, x]) => [k, x.value]));
  const rowsOf = (/** @type {any} */ r) => { const x = answerOf(S, r.key); return x.state === 'ok' ? x.value.rows : null; };
  const rows = rowsOf(R.row), req = rowsOf(R.request), att = rowsOf(R.attempts);
  // A document frozen while it follows draws the run as it stood at the cursor it froze at; what arrives after is kept, not drawn.
  const fc = t.follow?.frozenCursor ?? null;
  const k = JSON.stringify([R.run.key, Object.keys(circuits), !!rows, !!req, !!att, fc]);
  const hit = CACHE.get(k);
  if (hit && hit.a === a.value) return hit.I;
  if (CACHE.size > 40) CACHE.clear();
  const A = fc == null ? a.value : { ...a.value, events: (a.value.events ?? []).filter((/** @type {any} */ e) => (e?.cursor ?? 0) <= fc) };
  const I = inspectOf(A, { circuits, row: rows?.[0] ?? null, request: req?.[0] ?? null, attempts: att, digest: sha256 });
  CACHE.set(k, { a: a.value, I });
  return I;
}

/** Where a cursor command lands: a number, the next or previous, the first refusal, the last observation, the next gap. @param {any} S @param {any} D @param {any} t @param {any} c */
export function cursorOf(S, D, t, c) {
  const I = inspected(S, D, t);
  if (!I) return null;
  const last = I.last?.cursor ?? 0;
  const cur = t.cursor ?? last;
  if (typeof c === 'number') return Math.max(1, Math.min(last, c));
  if (c === null || c === 'all' || c === 'last') return null;
  if (c === 'next') return cur >= last ? null : cur + 1;
  if (c === 'prev') return Math.max(1, cur - 1);
  if (c === 'start') return 1;
  if (c === 'first-refusal') { const o = I.execs.flatMap((/** @type {any} */ x) => x.ops).filter((/** @type {any} */ o) => (o.state === 'refused' || o.state === 'failed') && o.cursor != null).sort((/** @type {any} */ a, /** @type {any} */ b) => a.cursor - b.cursor)[0]; return o?.cursor ?? cur; }
  if (c === 'next-unknown') return I.unread.find((/** @type {number} */ k) => k > cur) ?? cur;
  return cur;
}

/** @param {any} S @param {any} D @param {any} t */
export function runView(S, D, t) {
  const R = D.surface.run;
  const reads = runReadsOf(S, D, t);
  const a = answerOf(S, reads.run.key);
  if (a.state !== 'ok') {
    const html = a.state === 'refused' && /NOT_FOUND/.test(a.code ?? '') ? `<div class="empty">${icon('search', 'big')}<h2>${esc(word(D, 'run.notFound', { id: t.run }))}</h2><p>${esc(R.notFoundBody)}</p></div>` : `<div class="empty">${icon('route', 'big')}<h2>${esc(word(D, 'tabs.run', { id: t.run.slice(0, 8) }))}</h2>${absence(D, { ...a, id: reads.run.id, key: reads.run.key })}</div>`;
    return { html, rows: null, complete: null };
  }
  const I = /** @type {any} */ (inspected(S, D, t));
  // A run admitted that never executed has no execution: its circuit is drawn as declared, unlit, under what the reads say happened instead.
  const ex = I.execs.find((/** @type {any} */ x) => x.key === t.exec) ?? I.execs[0] ?? { key: 'root', i: 0, parent: null, cap: I.cap, ops: [], start: null, end: null, never: true };
  const out = [`<section class="ri" data-run="${esc(I.id)}">`];
  out.push(headOf(S, D, t, I, reads));
  if (I.state === 'active' || t.follow?.lostAt != null || t.follow?.resumedFrom != null || t.follow?.freezeAt != null) out.push(liveOf(S, D, t, I));
  out.push(milestonesOf(S, D, t, I));
  out.push(timelineOf(S, D, t, I));
  const views = ['circuit', 'waterfall', 'calls', 'events', 'documents', 'raw'];
  const counts = { circuit: I.execs.length, waterfall: I.execs.length, calls: I.calls.length, events: I.arrived, documents: I.pages.length, raw: rawReads(S, D, t).filter((x) => x.a.state === 'ok').length };
  out.push(`<div class="ri-views"><div class="seg" role="tablist" aria-label="${esc(R.viewsAria)}">${views.map((v) => btn(`view:${v}`, { view: v }, `${icon(R.viewGlyphs[v])}<span>${esc(R.views[v])}</span><em>${/** @type {any} */ (counts)[v]}</em>`, `seg-b${t.view === v ? ' on' : ''}`, { role: 'tab', pressed: t.view === v })).join('')}</div>
    <span class="grow"></span><span class="sync">${icon('link')}${esc(R.synced)}${t.cursor != null ? ` <b>${esc(word(D, 'run.atCursor', { cursor: t.cursor }))}</b>` : ''}${t.part ? ` · <code>${esc(t.part)}</code>` : ''}</span></div>`);
  out.push(`<div class="ri-body v-${t.view}">`);
  if (ex.never) out.push(`<p class="note tone-red" data-t="run:never">${icon('stop')}${esc(word(D, 'run.never', { at: I.r.admitted != null ? iso7(I.r.admitted) : '' }))}</p>`);
  if (t.view === 'circuit') out.push(circuitOf(S, D, t, I, ex, reads));
  if (t.view === 'waterfall') out.push(waterfallOf(S, D, t, I, ex));
  if (t.view === 'calls') out.push(callsOf(S, D, t, I));
  if (t.view === 'events') out.push(eventsOf(S, D, t, I));
  if (t.view === 'documents') out.push(documentsOf(S, D, t, I, reads));
  if (t.view === 'raw') out.push(rawOf(S, D, t));
  out.push('</div></section>');
  return { html: out.join(''), rows: word(D, 'run.statusRows', { events: I.arrived, chunks: I.pages.length }), complete: I.evidence.complete ? true : word(D, `run.evidence.${I.evidence.word}`) };
}

/** The run's identity, always in view, and what can be done from it. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} reads */
function headOf(S, D, t, I, reads) {
  const R = D.surface.run, r = I.r, row = I.row;
  const kv = (/** @type {string} */ k, /** @type {string} */ v) => `<div class="kv"><span>${esc(R.head[k])}</span><b>${v}</b></div>`;
  const rowAbsent = (/** @type {any} */ x) => { const a = answerOf(S, x.key); return a.state === 'ok' ? `<span class="muted">${esc(word(D, 'common.none'))}</span>` : `<span class="muted">${esc(word(D, a.state === 'reading' ? 'platform.reading' : 'platform.absent'))}</span>`; };
  const attempts = I.attempts;
  const attempt = attempts?.length ? word(D, 'run.attemptOf', { n: t.attempt ?? attempts.length, of: attempts.length }) : attempts ? R.noAttempt : null;
  const held = I.declaration.held;
  const outcome = r.outcome;
  return `<div class="ri-head">
    <div class="ri-id">${icon('route')}<code class="full" data-copy="${esc(I.id)}" title="${esc(R.copy)}">${esc(I.id)}</code>${btn('copy:run', { copy: I.id }, icon('copy'), 'tb icon-only sm', { title: R.copy })}
      ${pill(D.surface.words[I.state] ?? I.state, toneOf(I.state), R.head.state)}${outcome && (I.state === 'completed' || I.state === 'failed') ? pill(outcome.variant || R.unmatched, toneOf(outcome.classification === 'success' ? 'ok' : outcome.classification === 'refused' ? 'refused' : outcome.classification === 'failure' ? 'failed' : 'unmatched'), R.head.outcome) : ''}${pill(D.surface.words[I.evidence.word] ?? I.evidence.word, toneOf(I.evidence.word), R.head.evidence)}${I.state === 'active' ? pill(R.live, 'blue') : ''}</div>
    <div class="ri-kvs">
      ${kv('capability', `${esc(I.cap)}${r.version != null ? ` <em>v${esc(r.version)}</em>` : ''}`)}
      ${kv('declaration', held ? pill(R.held, 'green') : pill(R.notHeld, 'amber'))}
      ${kv('attempt', attempt == null ? rowAbsent(reads.attempts) : esc(attempt))}
      ${kv('environment', row ? `${esc(row.origin ?? '')}${row.writer ? ` · <code>${esc(row.writer)}</code>` : ''}` : rowAbsent(reads.row))}
      ${kv('principal', row ? esc(row.principal ?? '') : rowAbsent(reads.row))}
      ${kv('started', when(D, S, r.started))}
      ${kv('ended', when(D, S, r.ended))}
      ${kv('elapsed', I.elapsed != null ? `<span class="num">${esc(dur(I.elapsed))}</span>` : `<span class="muted">${esc(I.state === 'never' ? D.surface.words.never : R.running)}</span>`)}
    </div>
    <div class="ri-acts">
      ${btn('claim', { open: { kind: 'claim', run: I.id } }, `${icon('explanation')}<span>${esc(R.checkClaim)}</span>`, 'tb')}
      ${btn('compare-one', { open: { kind: 'compare', runs: [I.id] } }, `${icon('comparison')}<span>${esc(R.compare)}</span>`, 'tb')}
      ${btn('analyze-cap', { open: { kind: 'analyze', q: { grain: 'runs', scope: 'all', search: '', time: null, where: [{ field: 'capability', op: 'is', value: I.cap }], sort: [], page: { size: D.look.explorer.page, pages: 1, after: null }, membership: 'live', frozenAt: null, group: null }, focus: I.id } }, `${icon('trend')}<span>${esc(R.analyze)}</span>`, 'tb')}
      ${btn('fork', { open: { kind: 'newrun', source: I.id, cap: I.cap } }, `${icon('play')}<span>${esc(R.newRun)}</span>`, 'tb')}
      ${btn('as-sql', { asSql: true }, `${icon('database')}<span>${esc(R.asSql)}</span>`, 'tb', { off: answerOf(S, reads.row.key).state !== 'ok' })}
      <a class="tb" data-t="watch-live" href="/circuit/explorer?${esc(new URLSearchParams({ run: I.id }).toString())}">${icon('external')}<span>${esc(R.watchLive)}</span></a>
      <a class="tb" data-t="maintenance" href="/circuit/maintenance?${esc(new URLSearchParams({ run: I.id }).toString())}">${icon('external')}<span>${esc(R.maintenance)}</span></a>
    </div>
  </div>`;
}

/**
 * Following a run still going: the connection to its event stream, the last cursor read, the gaps behind it, what reconnecting read and the
 * records it dropped as held already, and a point to freeze the drawing at. Drop lets the stream go; Reconnect reads it again from the last
 * cursor held. @param {any} S @param {any} D @param {any} t @param {any} I
 */
function liveOf(S, D, t, I) {
  const R = D.surface.run.follow, f = t.follow ?? {};
  const conn = f.connected ? pill(R.connected, 'green') : pill(R.lost, 'red', f.lostCode ?? '');
  const resumed = f.resumedFrom != null ? `<span class="lv-i">${icon('resume')}${esc(word(D, 'run.follow.resumed', { from: f.resumedFrom, got: Math.max(0, (I.last?.cursor ?? 0) - f.resumedFrom), dupes: f.dupes ?? 0 }))}</span>` : '';
  const going = I.state === 'active';
  return `<div class="ri-live${f.connected ? '' : ' lost'}" data-t="live">
    <span class="lv-h">${icon(f.connected ? 'signal' : 'signal-off')}<b>${esc(f.freezeAt != null ? R.frozen : going ? R.following : R.ended)}</b></span>
    <span class="lv-i"><span>${esc(R.connection)}</span>${conn}</span>
    <span class="lv-i"><span>${esc(R.lastRead)}</span><b>${esc(word(D, 'run.atCursor', { cursor: I.last?.cursor ?? 0 }))}</b>${when(D, S, I.last?.t ?? null, { short: true })}</span>
    <span class="lv-i"><span>${esc(R.gaps)}</span><b>${I.unread.length}</b></span>
    ${resumed}
    <span class="grow"></span>
    ${f.freezeAt != null ? `<span class="lv-i">${esc(R.frozenAt)} ${when(D, S, f.freezeAt, { short: true })}</span>${btn('live:unfreeze', { follow: { freeze: false } }, `${icon('play')}<span>${esc(R.unfreeze)}</span>`, 'tb sm')}` : btn('live:freeze', { follow: { freeze: true } }, `${icon('pin')}<span>${esc(R.freeze)}</span>`, 'tb sm', { off: !going })}
    ${f.connected ? btn('live:drop', { follow: { connected: false } }, `${icon('signal-off')}<span>${esc(R.drop)}</span>`, 'tb sm', { title: R.dropTitle, off: !going }) : btn('live:reconnect', { follow: { connected: true } }, `${icon('refresh')}<span>${esc(R.reconnect)}</span>`, 'tb sm primary')}
  </div>`;
}

/** The milestones, each with the read and record that evidences it, or none. @param {any} S @param {any} D @param {any} t @param {any} I */
function milestonesOf(S, D, t, I) {
  const R = D.surface.run;
  let prev = /** @type {number | null} */ (null);
  const items = I.milestones.map((/** @type {any} */ m) => {
    const on = S.sel?.kind === 'milestone' && S.sel.run === I.id && S.sel.id === m.id;
    const delta = m.at != null && prev != null ? `+${dur(m.at - prev)}` : '';
    if (m.at != null) prev = m.at;
    return `<li class="ms${m.at == null ? ' none' : ''}${on ? ' on' : ''}">${btn(`milestone:${m.id}`, { select: { kind: 'milestone', run: I.id, id: m.id } }, `<span class="ms-n">${esc(R.milestones[m.id])}</span><span class="ms-t">${m.at == null ? esc(R.notEvidenced) : when(D, S, m.at, { short: true })}</span><span class="ms-d">${esc(delta)}</span><span class="ms-s">${m.source ? `${icon('rows')}<code>${esc(m.source.key)}</code>` : `${icon('gap')}${esc(R.noRow)}`}</span>`, 'ms-b', { title: R.milestoneTitles[m.id] })}</li>`;
  });
  return `<ol class="milestones" aria-label="${esc(R.milestonesAria)}">${items.join(`<li class="ms-arrow" aria-hidden="true">${icon('chev-right')}</li>`)}</ol>`;
}

/** The flight recorder's timeline: every event a tick by kind, unread cursors marked, the cursor, and the transport. @param {any} S @param {any} D @param {any} t @param {any} I */
function timelineOf(S, D, t, I) {
  const R = D.surface.run;
  const n = I.last?.cursor ?? 0;
  const W = 1000, H = D.look.timeline.height;
  const x = (/** @type {number} */ k) => ((k - 0.5) / Math.max(1, n)) * W;
  const byCursor = new Map(I.events.map((/** @type {any} */ e) => [e.cursor, e]));
  const ticks = I.events.map((/** @type {any} */ e) => {
    const cls = e.kind === 'nested-capability-invocation.v1' ? 'call' : e.kind === 'execution-outcome-returned.v1' ? 'ret' : e.kind.startsWith('run.') ? 'run' : 'obs';
    return `<rect class="tk ${cls}" x="${(x(e.cursor) - 0.6).toFixed(1)}" y="${cls === 'call' || cls === 'run' ? 4 : 10}" width="1.6" height="${cls === 'call' || cls === 'run' ? H - 8 : H - 20}"/>`;
  }).join('');
  const holes = I.unread.map((/** @type {number} */ k) => `<rect class="hole s-missing" x="${(x(k) - W / Math.max(1, n) / 2).toFixed(1)}" y="1" width="${(W / Math.max(1, n)).toFixed(2)}" height="${H - 2}"/>`).join('');
  const cur = t.cursor ?? n;
  const marks = Array.from({ length: Math.min(n, D.look.timeline.marks) }, (_, i) => Math.max(1, Math.round(((i + 0.5) / Math.min(n, D.look.timeline.marks)) * n))).map((k) => `<text x="${x(k).toFixed(1)}" y="${H + 11}" text-anchor="middle">${k}</text>`).join('');
  const hits = I.events.map((/** @type {any} */ e) => `<rect class="hit" data-t="cursor:${e.cursor}" data-cmd="${esc(JSON.stringify({ cursor: e.cursor }))}" x="${(x(e.cursor) - W / Math.max(1, n) / 2).toFixed(1)}" y="0" width="${(W / Math.max(1, n)).toFixed(2)}" height="${H}"><title>${esc(word(D, 'run.tickTitle', { cursor: e.cursor, kind: e.kind, at: e.at ?? '' }))}</title></rect>`).join('');
  const ev = byCursor.get(cur);
  return `<div class="ri-tl">
    <div class="tl-t" role="toolbar" aria-label="${esc(R.transport)}">
      ${btn('tl:start', { cursor: 'start' }, icon('restart'), 'tb icon-only sm', { title: R.toStart })}
      ${btn('tl:prev', { cursor: 'prev' }, icon('step-back'), 'tb icon-only sm', { title: R.prev, key: '←' })}
      ${btn('tl:play', { play: !t.playing }, icon(t.playing ? 'pause' : 'play'), `tb icon-only sm${t.playing ? ' on' : ''}`, { title: t.playing ? R.pause : R.play, key: 'Space' })}
      ${btn('tl:next', { cursor: 'next' }, icon('step-fwd'), 'tb icon-only sm', { title: R.next, key: '→' })}
      ${btn('tl:last', { cursor: 'last' }, icon('redo'), 'tb icon-only sm', { title: R.toLast })}
      ${btn('tl:refusal', { cursor: 'first-refusal' }, `${icon('refused')}<span>${esc(R.firstRefusal)}</span>`, 'tb sm')}
      ${btn('tl:unknown', { cursor: 'next-unknown' }, `${icon('gap')}<span>${esc(R.nextGap)}</span>`, 'tb sm', { off: !I.unread.length })}
    </div>
    <svg class="tl" viewBox="0 0 ${W} ${H + 14}" preserveAspectRatio="none" role="img" aria-label="${esc(R.timelineAria)}">${holes}${ticks}<line class="cur" x1="${x(cur).toFixed(1)}" x2="${x(cur).toFixed(1)}" y1="0" y2="${H}"/>${hits}<g class="mk">${marks}</g></svg>
    <div class="tl-now"><b>${esc(t.cursor == null ? R.allOf : word(D, 'run.cursorOf', { cursor: cur, of: n }))}</b>${ev ? `<code>${esc(ev.kind)}</code>${when(D, S, ev.at ? ticksOf(ev.at) : null)}` : ''}</div>
  </div>`;
}

/* ------------------------------------------------------------------ circuit */
/** The executions to choose from, the circuit drawn and lit, unmatched evidence and spec findings beside it, and the lens beneath. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} ex @param {any} reads */
function circuitOf(S, D, t, I, ex, reads) {
  const R = D.surface.run;
  const path = [];
  for (let x = ex; x; x = x.parent == null ? null : I.execs[x.parent]) path.unshift(x);
  const kids = I.execs.filter((/** @type {any} */ x) => x.parent === ex.i && !ex.never);
  const crumbs = path.map((x, i) => btn(`exec:${x.key}`, { exec: x.key }, `${icon(i === 0 ? 'route' : 'nest')}<span>${esc(x.cap)}</span>${x.key !== 'root' ? `<em>#${esc(x.key)}</em>` : ''}`, `crumb${x === ex ? ' here' : ''}`)).join(`<span class="sep">${icon('chev-right')}</span>`);
  const kidChips = kids.map((/** @type {any} */ x) => btn(`exec:${x.key}`, { exec: x.key }, `${icon('nest')}<span>${esc(x.cap)}</span><em>#${esc(x.key)}</em>${pill(x.outcome?.variant ?? (x.end == null ? D.surface.words.active : '?'), toneOf(x.outcome ? (x.outcome.disposition === 'completed' ? 'ok' : 'failed') : 'active'))}`, 'xchip')).join('');
  const out = [`<div class="cx-nav"><nav class="crumbs" aria-label="${esc(R.execPath)}">${crumbs}</nav>${kids.length ? `<div class="cx-kids"><span class="muted">${esc(word(D, 'run.calledN', { n: kids.length }))}</span>${kidChips}</div>` : ''}</div>`];
  const cr = reads.circuits.find((/** @type {any} */ x) => x.cap === ex.cap);
  const ca = cr ? answerOf(S, cr.key) : { state: 'reading' };
  // A capability the estate does not list (one of the API catalogue's, absent: CAPABILITY_NOT_FOUND) is drawn as this run carries it
  // for this execution, as Maintenance draws it (api-catalogue/js/run-circuit-of.js).
  const c = ca.state === 'ok' && !ca.value.unread?.['/'] ? ca.value
    : ca.state === 'absent' && ca.code === 'CAPABILITY_NOT_FOUND' ? carriedOf(I, ex, D) : null;
  if (!c) {
    out.push(`<div class="cx-missing">${icon('decl-gone', 'big')}<div><h3>${esc(R.noDeclaration)}</h3><p>${esc(R.noDeclarationBody)}</p>${ca.state === 'ok' ? '' : absence(D, { ...ca, id: cr?.id, key: cr?.key })}</div></div>${observedTree(S, D, t, ex)}`);
    return out.join('');
  }
  // Every provider stands under the runtime kernel that runs it (decision 17): the run's is the first of the engine's kernels, Node, where the
  // estate's runs execute, while the run's evidence records none.
  const lay = layoutCircuit(c, [], D.cm.look.layout, { edit: false, kernels: J.kernels });
  const lights = lightsOfExec(I, ex, c, t.cursor, J.kernels);
  const sel = t.part && lay.parts.some((/** @type {any} */ p) => p.t === t.part) ? t.part : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  const svg = drawCircuit(lay, { D: D.cm, c, cap: ex.cap, inspect: () => ({ world: worldOf(S, D), kernels: J.kernels }), sel, related, lights, lit: true });
  const legend = ['ok', 'fail', 'unknown', 'via', 'current', 'skip'].map((k) => `<span class="lg lt-${k}"><i></i>${esc(R.legend[k])}</span>`).join('');
  const declared = c.operations?.length ?? 0;
  const observed = ex.ops.filter((/** @type {any} */ o) => o.state !== 'pending' && o.state !== 'skipped').length;
  // Evidence the drawing has no part for: testimonies of cells the declaration doesn't name.
  const named = new Set((c.operations ?? []).map((/** @type {any} */ o) => o.name));
  const unmatched = I.events.filter((/** @type {any} */ e) => e.payload?.testimonyType && e.payload.rootExecutionId === ex.id).map((/** @type {any} */ e) => String(e.payload.cellId).replace(/^cell:[a-z]+:/, '').replace(`${ex.cap}.`, '')).filter((/** @type {string} */ n) => !named.has(n));
  out.push(`<div class="cx">
    <div class="cx-canvas" data-t="canvas" tabindex="0" aria-label="${esc(word(D, 'run.circuitAria', { cap: ex.cap }))}">${svg}
      <div class="cam">${btn('cam:fit', { cam: 'fit' }, icon('fit'), 'tb icon-only sm', { title: R.fit })}${btn('cam:zoom-in', { cam: 'zoom-in' }, icon('zoom-in'), 'tb icon-only sm', { title: R.zoomIn })}${btn('cam:zoom-out', { cam: 'zoom-out' }, icon('zoom-out'), 'tb icon-only sm', { title: R.zoomOut })}${btn('cam:expand', { max: 'main' }, icon('expand'), 'tb icon-only sm', { title: R.expand })}</div>
    </div>
    <aside class="cx-side">
      <div class="cx-legend">${legend}</div>
      <dl class="cx-count"><dt>${esc(R.declared)}</dt><dd>${declared}</dd><dt>${esc(R.observed)}</dt><dd>${observed}</dd><dt>${esc(R.unknown)}</dt><dd>${ex.ops.filter((/** @type {any} */ o) => o.state === 'unknown').length}</dd><dt>${esc(R.exclusive)}</dt><dd>${esc(dur(ex.exclusive))}</dd><dt>${esc(R.unaccounted)}</dt><dd>${esc(dur(ex.unaccounted))}</dd></dl>
      ${ex.overlap ? `<p class="note tone-blue">${icon('parallel')}${esc(R.overlapNote)}</p>` : ''}
      <h5>${esc(R.unmatchedH)}</h5>${unmatched.length ? [...new Set(unmatched)].map((o) => `<p class="note tone-amber">${icon('uncertain')}<code>${esc(o)}</code></p>`).join('') : `<p class="muted">${esc(R.noUnmatched)}</p>`}
      ${findingsOf(S, D, ex.cap, c, reads)}
    </aside>
  </div>`);
  out.push(lensOf(S, D, t, I, ex, c, sel));
  return out.join('');
}

/** Each execution's circuit as its run carries it, made once for the events the inspection holds. @type {WeakMap<any[], Map<string, any>>} */
const carried = new WeakMap();
/** @param {any} I @param {any} ex @param {any} D */
function carriedOf(I, ex, D) {
  if (!ex.id) return null;
  if (!carried.has(I.events)) carried.set(I.events, new Map());
  const made = /** @type {Map<string, any>} */ (carried.get(I.events));
  if (!made.has(ex.id)) made.set(ex.id, carriedCircuitOf(ex.cap, I.events, [ex.id], { runId: I.id, checks: D.cm['review-checks'] ?? null }));
  return made.get(ex.id);
}

/** The observed tree, for a run whose historical declaration isn't held: its operations as the trace testifies. @param {any} S @param {any} D @param {any} t @param {any} ex */
function observedTree(S, D, t, ex) {
  return `<ul class="otree">${ex.ops.map((/** @type {any} */ o) => `<li>${btn(`part:operation:${o.name}`, { sel: `operation:${o.name}` }, `${pill(D.surface.words[o.state] ?? o.state, toneOf(o.state))}<code>${esc(o.name)}</code><span class="num">${esc(dur(o.end != null && o.start != null ? o.end - o.start : null))}</span>`, `ot-b${t.part === `operation:${o.name}` ? ' on' : ''}`)}</li>`).join('')}</ul>`;
}

/**
 * The part of the capability's feature spec a clicked part is asked of, as the design's lens asks: given as its fields, unmatched as then,
 * a slot, provider or model as the operation bound through it, anything else as itself. @param {any} c @param {string} sel
 */
export function specPartOf(c, sel) {
  const [kind, name] = sel.split(/:(.*)/s);
  if (kind === 'given') return 'field:';
  if (kind === 'unmatched') return 'then';
  if (['slot', 'provider', 'model'].includes(kind)) return `operation:${(c.operations ?? []).find((/** @type {any} */ d) => d.slot === name || d.provider === name)?.name ?? name}`;
  return sel;
}

/** The lens beneath the selected part. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} ex @param {any} c @param {string | null} sel */
function lensOf(S, D, t, I, ex, c, sel) {
  const R = D.surface.run.lens;
  if (!sel) return `<div class="lens empty-lens">${icon('pointer')}<span>${esc(R.pick)}</span></div>`;
  const tabs = ['tree', 'text', 'bytes', 'diff'].map((k) => btn(`lens:${k}`, { lens: k }, esc(R.modes[k]), `seg-b${t.lens === k ? ' on' : ''}`, { pressed: t.lens === k })).join('');
  const rows = [];
  const fmt = (/** @type {any} */ v) => lensValue(t.lens, v, D);
  const [kind, name] = sel.split(/:(.*)/s);
  // Each reveal of its SEJ stands beside the piece of the capability's feature spec it comes from, linked.
  const E = engineOf(D);
  const linked = (/** @type {string} */ html) => linkedRevealHtmlOf(specOfPart(c.feature ?? null, specPartOf(c, sel), { requestSuffix: J.sej.derives.requestSuffix }), html, { D: E, W: D.cm.surface.panels.feature, paint: (/** @type {string} */ l, /** @type {string} */ x) => paintOf(D.languages, l, x), icon });
  if (kind === 'operation') {
    const o = ex.ops.find((/** @type {any} */ x) => x.name === name);
    const d = (c.operations ?? []).find((/** @type {any} */ x) => x.name === name);
    rows.push(section(R.obligation, fmt({ operation: name, kind: d?.kind ?? o?.kind ?? null, slot: d?.slot ?? null, provider: d?.provider ?? null, calls: d?.calls ?? null }), 'gold'));
    rows.push(linked(sejSection(D, t, R, sel, d ? [{ d, answered: o?.event?.payload }] : [])));
    if (o) {
      rows.push(section(R.observedH, `<div class="lv-row">${pill(D.surface.words[o.state] ?? o.state, toneOf(o.state))}<span>${esc(R.started)}</span>${when(D, S, o.start)}<span>${esc(R.endedW)}</span>${when(D, S, o.end)}<span class="num">${esc(dur(o.end != null && o.start != null ? o.end - o.start : null))}</span></div>`, 'blue'));
      if (o.event) rows.push(section(word(D, 'run.lens.testimony', { cursor: o.event.cursor }), fmt(o.event.payload), 'cyan', btn('lens:event', { select: { kind: 'event', run: I.id, cursor: o.event.cursor } }, `${icon('inspector')}<span>${esc(R.toInspector)}</span>`, 'link')));
      else if (o.state === 'unknown') rows.push(section(R.unknownH, `<p class="note tone-amber">${icon('gap')}${esc(word(D, 'run.lens.unknownBody', { cursor: I.unread[0] ?? '?' }))}</p>`, 'amber'));
      if (o.contact) rows.push(section(R.contact, fmt(o.contact), 'violet'));
      if (o.refusal) rows.push(section(R.refusal, fmt(o.refusal), 'red'));
      const calls = I.execs.filter((/** @type {any} */ x) => x.parent === ex.i && x.viaOp === name);
      if (calls.length) rows.push(section(R.called, calls.map((/** @type {any} */ x) => btn(`lens:exec:${x.key}`, { exec: x.key }, `${icon('nest')}<span>${esc(x.cap)}</span><em>#${esc(x.key)}</em>${pill(x.outcome?.variant ?? '…', toneOf(x.outcome?.disposition === 'completed' ? 'ok' : x.outcome ? 'failed' : 'active'))}`, 'xchip')).join(''), 'violet'));
      const page = I.pages.find((/** @type {any} */ k) => o.cursor != null && o.cursor >= k.first && o.cursor <= k.last);
      if (page) rows.push(section(R.source, pageLine(D, I, page), 'green'));
    }
  } else if (kind === 'given' || kind === 'field') {
    rows.push(linked(sejSection(D, t, R, sel, [], 'boundary')));
    rows.push(section(R.declaredInput, fmt(kind === 'field' ? (c.given?.fields ?? []).find((/** @type {any} */ f) => f.name === name) ?? null : c.given ?? {}), 'gold'));
  } else if (kind === 'then' || kind === 'variant' || kind === 'unmatched') {
    rows.push(linked(sejSection(D, t, R, sel, [], 'outcome')));
    rows.push(section(R.selectedOutcome, fmt(ex.outcome ?? { variant: null, note: R.noOutcomeYet }), ex.outcome?.disposition === 'completed' ? 'green' : 'red'));
  } else if (kind === 'kernel') {
    // A kernel holds no expression: the lens names it, its runtime and the providers it runs.
    const k = J.kernels.kernels.find((/** @type {any} */ x) => x.id === name), runs = (c.providers ?? []).filter((/** @type {any} */ p) => kernelOfProvider(J.kernels, p.id, null)?.kernel === name);
    rows.push(section(word(D, 'run.lens.sejH', { part: sel }), `<p class="muted">${esc(word(D, 'run.lens.sejNone', { part: sel }))} ${esc(R.sejBy.kernel)}</p>`, 'gold'));
    rows.push(section(R.kernelH, fmt({ kernel: k?.word ?? name, runtime: k?.runtime ?? null, providers: runs.map((/** @type {any} */ p) => p.id) }), 'green'));
  } else if (kind === 'event') {
    rows.push(section(R.eventH, fmt({ started: ex.start != null ? iso7(ex.start) : null, ended: ex.end != null ? iso7(ex.end) : null, attempt: I.attempts?.length ?? null, queue: dur(I.queue) }), 'blue'));
  } else {
    const ops = ex.ops.filter((/** @type {any} */ o) => o.slot === name || o.provider === name);
    rows.push(linked(sejSection(D, t, R, sel, (c.operations ?? []).filter((/** @type {any} */ d) => d.slot === name || d.provider === name).map((/** @type {any} */ d) => ({ d, answered: ex.ops.find((/** @type {any} */ o) => o.name === d.name)?.event?.payload })), 'boundary')));
    rows.push(section(R.providerH, fmt({ part: sel, operations: ops.map((/** @type {any} */ o) => ({ name: o.name, state: o.state, contact: o.contact })) }), 'violet'));
  }
  return `<div class="lens" data-t="lens"><div class="lens-h">${icon('inspect')}<b>${esc(sel)}</b><span class="grow"></span><div class="seg sm">${tabs}</div>${btn('lens:close', { sel }, icon('x'), 'tb icon-only sm', { title: R.close })}</div><div class="lens-b">${rows.join('')}</div></div>`;
}

/**
 * What the clicked part holds: the expression it exists because of, in colour, with what it answered on this run; or, where the declaration
 * keeps none, that it holds none and what it is instead. A binding the declaration keeps only the start of is shown as far as it goes.
 * @param {any} D @param {any} t @param {any} R @param {string} part @param {{ d: any, answered?: any }[]} steps the declared steps the part is
 * @param {string} [why] what a part with no step is
 */
export function sejSection(D, t, R, part, steps, why = 'boundary') {
  const body = steps.map(({ d, answered }) => {
    let x = null, text = null, named = null;
    if (d.kind === 'transformation' && typeof d.binding === 'string') {
      try { const b = JSON.parse(d.binding); if (b.expression) x = b.expression; else if (b.transformationId) named = b.transformationId; } catch { if (/^\s*\{\s*"expression"/.test(d.binding)) text = d.binding; }
    }
    const head = steps.length > 1 ? `<p class="muted"><code>${esc(d.name)}</code></p>` : '';
    const said = answered === undefined ? '' : `<p class="muted">${esc(R.sejAnswered)}</p>${lensValue(t.lens, answered, D)}`;
    if (x != null) return `${head}${lensValue(t.lens, x, D)}${said}`;
    if (text != null) return `${head}<pre class="jv mono">${jsonHtml(D.languages, text)}</pre><p class="muted">${esc(word(D, 'run.lens.sejPartial', { n: text.length - 1 }))}</p>${said}`;
    return `${head}<p class="muted">${esc(word(D, 'run.lens.sejNone', { part }))} ${esc(named ? word(D, 'run.lens.sejBy.named', { id: named }) : R.sejBy[d.kind] ?? R.sejBy.other)}</p>`;
  }).join('') || `<p class="muted">${esc(word(D, 'run.lens.sejNone', { part }))} ${esc(R.sejBy[why])}</p>`;
  return section(word(D, 'run.lens.sejH', { part }), body, 'gold');
}
/** @param {string} h @param {string} body @param {string} tone @param {string} [extra] */
const section = (h, body, tone, extra = '') => `<section class="ls tone-${tone}"><h5><i></i>${esc(h)}${extra}</h5>${body}</section>`;
/** A value as the lens shows it: tree (JSON), text, bytes or diff. @param {string} mode @param {any} v @param {any} D */
function lensValue(mode, v, D) {
  if (mode === 'text') return `<pre class="jv mono">${jsonHtml(D.languages, JSON.stringify(v) ?? 'null')}</pre>`;
  if (mode === 'bytes') { const b = new TextEncoder().encode(JSON.stringify(v) ?? 'null'); return `<pre class="jv mono bytes">${esc(Array.from(b.slice(0, 512), (x, i) => `${x.toString(16).padStart(2, '0')}${(i + 1) % 16 ? ' ' : '\n'}`).join(''))}${b.length > 512 ? `\n… ${b.length - 512} ${D.surface.run.lens.moreBytes}` : ''}</pre>`; }
  if (mode === 'diff') return `<pre class="jv mono">${esc(D.surface.run.lens.diffHint)}</pre>`;
  return `<pre class="jv mono">${jsonHtml(D.languages, v ?? null)}</pre>`;
}
/** A page of events' provenance: its cursors, the digest recomputed here, the one kept, which no read serves. @param {any} D @param {any} I @param {any} k */
function pageLine(D, I, k) {
  const R = D.surface.run.lens;
  return `<div class="chunk-line"><span>${icon('rows')}<code>${esc(I.id.slice(0, 8))} · ${k.first}</code></span><span>${esc(word(D, 'run.lens.cursors', { first: k.first, last: k.last }))}</span>
    <span>${esc(R.stored)} <code>—</code></span><span>${esc(R.recomputed)} <code title="${esc(k.recomputed ?? '')}">${esc(k.recomputed ? k.recomputed.slice(0, 16) : '—')}</code></span></div>`;
}

/* ------------------------------------------------------------------ waterfall */
/** Every execution and operation on one axis: queue, execution and provider time, exclusive time over the union of children. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} ex */
function waterfallOf(S, D, t, I, ex) {
  const R = D.surface.run.wf;
  const ends = [I.r.ended, ...I.execs.map((/** @type {any} */ x) => x.end)].filter((x) => x != null);
  const a0 = I.r.admitted ?? I.r.started ?? 0;
  const sel = t.part?.startsWith('operation:') ? ex.ops.find((/** @type {any} */ o) => `operation:${o.name}` === t.part) : null;
  const [a, b] = t.zoom === 'exec' && ex.start != null ? [ex.start, ex.end ?? Math.max(ex.start, ...ends)] : t.zoom === 'call' && sel?.start != null ? [sel.start, sel.end ?? sel.start] : [a0, Math.max(a0 + 1, ...ends)];
  const span = Math.max(1, b - a);
  const pct = (/** @type {number} */ x) => Math.max(0, Math.min(100, ((x - a) / span) * 100));
  const bar = (/** @type {number | null} */ s, /** @type {number | null} */ e, /** @type {string} */ cls, /** @type {string} */ title) => (s == null ? '' : `<i class="wb ${cls}" style="left:${pct(s).toFixed(3)}%;width:${Math.max(0.15, pct(e ?? b) - pct(s)).toFixed(3)}%" title="${esc(title)}"></i>`);
  const rows = [];
  const r = I.r;
  rows.push(`<div class="wr run"><div class="wl">${icon('route')}<b>${esc(R.run)}</b></div><div class="wt">${bar(r.admitted, r.started, 'q', `${R.queue} ${dur(I.queue)}`)}${bar(r.started, r.ended, 'x', R.execution)}</div><div class="wn"><span>${esc(dur(I.elapsed))}</span></div></div>`);
  for (const x of I.execs) {
    const on = x.key === ex.key;
    rows.push(`<div class="wr ex${on ? ' on' : ''}" style="--d:${x.depth}">${btn(`wf:exec:${x.key}`, { exec: x.key }, `${icon(x.depth ? 'nest' : 'route')}<span>${esc(x.cap)}</span>${x.key !== 'root' ? `<em>#${esc(x.key)}</em>` : ''}`, 'wl')}<div class="wt">${bar(x.start, x.end, `x${x.outcome && x.outcome.disposition !== 'completed' ? ' bad' : ''}`, `${x.cap} ${dur(x.total)}`)}</div><div class="wn"><span title="${esc(R.exclusiveTitle)}">${esc(dur(x.exclusive))}</span>${x.overlap ? icon('parallel') : ''}</div></div>`);
    if (!on && t.zoom !== 'exec') continue;
    for (const o of x.ops) {
      if (o.state === 'pending' || o.state === 'skipped') continue;
      const k = `operation:${o.name}`;
      const isOn = on && t.part === k;
      const prov = o.contact?.requestedAt ? bar(ticksOf(o.contact.requestedAt), o.contact.respondedAt ? ticksOf(o.contact.respondedAt) : o.end, 'v', R.provider) : '';
      rows.push(`<div class="wr op${isOn ? ' on' : ''}" style="--d:${x.depth + 1}">${btn(`wf:op:${x.key}:${o.name}`, { exec: x.key, part: k }, `${icon(o.state === 'unknown' ? 'gap' : 'step-fwd')}<span>${esc(o.name)}</span>`, 'wl')}<div class="wt">${o.start != null ? bar(o.start, o.end, `o s-${o.state}`, `${o.name} ${dur(o.end != null ? o.end - o.start : null)}`) : `<i class="wb unk" style="left:0;width:100%" title="${esc(R.unknownTitle)}"></i>`}${prov}</div><div class="wn">${esc(o.end != null && o.start != null ? dur(o.end - o.start) : o.state === 'unknown' ? R.unknown : '')}</div></div>`);
    }
    if (on && x.unaccounted) rows.push(`<div class="wr ua" style="--d:${x.depth + 1}"><div class="wl">${icon('hourglass')}<span>${esc(R.unaccounted)}</span></div><div class="wt"></div><div class="wn">${esc(dur(x.unaccounted))}</div></div>`);
  }
  const ticks = Array.from({ length: D.look.waterfall.ticks + 1 }, (_, i) => `<span class="tax-e" style="left:${(i / D.look.waterfall.ticks) * 100}%">+${esc(dur((span * i) / D.look.waterfall.ticks))}</span>`).join('');
  const zooms = ['run', 'exec', 'call'].map((z) => btn(`zoom:${z}`, { zoom: z }, esc(R.zoom[z]), `seg-b${t.zoom === z ? ' on' : ''}`, { off: z === 'call' && !sel, pressed: t.zoom === z })).join('');
  return `<div class="wf-bar"><div class="seg sm">${zooms}</div><span class="grow"></span><span class="lg wf-q"><i></i>${esc(R.queue)}</span><span class="lg wf-x"><i></i>${esc(R.execution)}</span><span class="lg wf-v"><i></i>${esc(R.provider)}</span><span class="lg wf-u"><i></i>${esc(R.unknown)}</span></div><div class="wf"><div class="wf-axis"><span class="wf-lab"></span><div class="tax">${ticks}</div></div>${rows.join('')}</div>`;
}

/* ------------------------------------------------------------------ calls, events, documents, raw */
/** The calls the run made, as the console's executions show them. @param {any} S @param {any} D @param {any} t @param {any} I */
function callsOf(S, D, t, I) {
  const R = D.surface.run.calls;
  const rows = I.calls.map((/** @type {any} */ c) => `<tr class="${t.exec === String(c.cursor) ? 'on' : ''}"><td class="c-number"><span class="num">${c.cursor ?? ''}</span></td><td style="padding-left:${8 + c.depth * 16}px">${btn(`call:${c.cursor}`, { exec: String(c.cursor) }, `${icon('nest')}<span>${esc(c.capabilityId)}</span>`, 'link')}</td><td><code>${esc(c.operationId ?? '—')}</code></td><td>${c.parent == null ? `<span class="muted">${esc(R.root)}</span>` : `<code>#${c.parent}</code>`}</td><td>${c.returned ? pill(c.returned.outcomeVariant ?? c.returned.disposition, toneOf(c.returned.disposition === 'completed' ? 'ok' : 'failed')) : pill(R.noReturn, 'amber')}</td><td>${when(D, S, c.at, { short: true })}</td></tr>`).join('');
  return `<p class="muted note-h">${icon('relations')}${esc(R.about)}</p><div class="grid-wrap"><table class="grid"><thead><tr><th>${esc(R.cursor)}</th><th>${esc(R.capability)}</th><th>${esc(R.invokingCell)}</th><th>${esc(R.parent)}</th><th>${esc(R.returned)}</th><th>${esc(R.at)}</th></tr></thead><tbody>${rows || `<tr><td colspan="6" class="none">${esc(R.none)}</td></tr>`}</tbody></table></div>`;
}
/** Every event the run kept, in cursor order, same-time events kept apart; a cursor no read answered its own row. @param {any} S @param {any} D @param {any} t @param {any} I */
function eventsOf(S, D, t, I) {
  const R = D.surface.run.events;
  const byCursor = new Map(I.events.map((/** @type {any} */ e) => [e.cursor, e]));
  const exOf = new Map(I.execs.map((/** @type {any} */ x) => [x.id, x]));
  const n = I.last?.cursor ?? 0;
  const rows = Array.from({ length: n }, (_, i) => {
    const k = i + 1;
    const e = byCursor.get(k);
    const on = t.cursor === k;
    if (!e) return `<tr class="unread${on ? ' on' : ''}"><td class="c-number"><span class="num">${k}</span></td><td colspan="4">${icon('gap')}<span>${esc(word(D, 'run.events.unread', { chunk: D.surface.words.missing }))}</span></td><td>${btn(`ev:${k}`, { cursor: k }, icon('pin'), 'cf show', { title: R.moveCursor })}</td></tr>`;
    const same = byCursor.get(k - 1)?.at === e.at;
    const x = exOf.get(e.payload?.rootExecutionId ?? e.rootExecutionId);
    const op = e.payload?.testimonyType && x ? String(e.payload.cellId).replace(/^cell:[a-z]+:/, '').replace(`${x.cap}.`, '') : null;
    const status = e.payload?.status ?? null;
    return `<tr class="${on ? 'on' : ''}${same ? ' same' : ''}"><td class="c-number"><span class="num">${k}</span></td><td>${btn(`ev:${k}`, { cursor: k, ...(op && x ? { exec: x.key, part: `operation:${op}` } : {}), select: { kind: 'event', run: I.id, cursor: k } }, `${when(D, S, e.at ? ticksOf(e.at) : null, { short: true })}${same ? `<i class="same-t" title="${esc(R.sameTime)}">=</i>` : ''}`, 'cell-b')}</td><td><code class="ev">${esc(e.kind)}</code></td><td>${x ? esc(x.cap) : ''}</td><td>${op ? `<code>${esc(op)}</code>` : ''}</td><td>${status ? pill(status, toneOf(status === 'completed' ? 'ok' : status)) : ''}</td></tr>`;
  }).join('');
  return `<div class="grid-wrap"><table class="grid"><thead><tr><th>${esc(R.cursor)}</th><th>${esc(R.at)}</th><th>${esc(R.kind)}</th><th>${esc(R.capability)}</th><th>${esc(R.operation)}</th><th>${esc(R.status)}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/** The documents the run keeps: its request, its events by page, each digested here, and its completion. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} reads */
function documentsOf(S, D, t, I, reads) {
  const R = D.surface.run.docs;
  const q = I.request;
  const qa = answerOf(S, reads.request.key);
  const out = [];
  out.push(`<h4>${icon('envelope')}${esc(R.request)} <i class="tag tone-violet">N-01</i></h4>${q ? `<div class="doc">${btn('doc:request', { select: { kind: 'row', grain: 'requests', key: q.key, tab: t.id } }, `<code>${esc(q.request ?? q.key)}</code><span>${esc(q.response ?? '')}</span>`, 'doc-b')}</div>` : qa.state === 'ok' ? `<p class="muted">${esc(R.noRequest)}</p>` : absence(D, { ...qa, id: reads.request.id, key: reads.request.key })}`);
  out.push(`<h4>${icon('rows')}${esc(word(D, 'run.docs.pages', { n: I.pages.length }))}</h4><p class="muted">${esc(R.storedUnserved)}</p><div class="grid-wrap"><table class="grid"><thead><tr><th>${esc(R.cursors)}</th><th>${esc(R.records)}</th><th>${esc(R.received)}</th><th>${esc(R.stored)}</th><th>${esc(R.recomputed)}</th></tr></thead><tbody>${I.pages.map((/** @type {any} */ k) => `<tr><td>${btn(`page:${k.first}`, { cursor: k.first }, `<code>${k.first}–${k.last}</code>`, 'link')}</td><td class="c-number"><span class="num">${k.count}</span></td><td>${when(D, S, k.received, { short: true })}</td><td><code class="muted">—</code></td><td><code title="${esc(k.recomputed ?? '')}">${esc(k.recomputed ? k.recomputed.slice(0, 12) : '—')}</code></td></tr>`).join('')}</tbody></table></div>`);
  out.push(`<h4>${icon('receipt')}${esc(R.completion)}</h4>${I.state === 'completed' || I.state === 'failed' ? `<pre class="jv mono">${jsonHtml(D.languages, I.run)}</pre>` : `<p class="muted">${esc(R.noCompletion)}</p>`}`);
  return out.join('');
}
/** The reads behind the document, each as it answered. @param {any} S @param {any} D @param {any} t */
function rawReads(S, D, t) {
  const R = runReadsOf(S, D, t);
  return [R.run, R.row, R.request, R.attempts, ...R.circuits].map((r) => ({ r, a: answerOf(S, r.key) }));
}
/** Every read behind the run, as it answered: the run and its events, the grains' rows for it, the circuits it reached. @param {any} S @param {any} D @param {any} t */
function rawOf(S, D, t) {
  const R = D.surface.run.raw;
  return rawReads(S, D, t).map(({ r, a }) => {
    const body = a.state === 'ok' ? (r.grain ? a.value.rows : r.key === runReadsOf(S, D, t).run.key ? a.value.run : a.value) : null;
    const sql = r.grain && a.state === 'ok' ? btn(`raw:sql:${r.grain}`, { open: { kind: 'sql', text: a.value.statement.text } }, `${icon('database')}<span>${esc(R.asSql)}</span>`, 'link') : '';
    return `<h4>${icon('rows')}<code>${esc(r.path)}</code> ${sql}</h4>${a.state === 'ok' ? `<pre class="jv mono">${jsonHtml(D.languages, body)}</pre>` : absence(D, { ...a, id: r.id, key: r.key })}`;
  }).join('');
}
export { covered };

/** A capability's SEJ as its kept circuit has it: its inputs, a call for each operation to its provider, its outcomes as the estate picks them. @param {any} c @param {Record<string, string>} [bindings] */
export const sourceOfCircuit = (c, bindings = {}) => ({ id: c.id, given: (c.given?.fields ?? []).map((/** @type {any} */ f) => ({ name: f.name })), steps: (c.operations ?? []).filter((/** @type {any} */ o) => o.provider).map((/** @type {any} */ o) => ({ name: o.name, provider: bindings[o.name] ?? o.provider })), outcomes: (c.then?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.id, when: null })) });

/**
 * Where the capability's feature spec and its SEJ disagree (featureFindingsOf), each at its level, or that they agree; with no spec read,
 * that it was not read and why. @param {any} S @param {any} D @param {string} cap @param {any} c @param {any} reads
 */
export function findingsOf(S, D, cap, c, reads) {
  const head = `<h5 data-t="spec-findings">${esc(D.surface.run.specFindings)}</h5>`;
  const spec = c.feature ?? null;
  if (!spec) return `${head}<p class="muted" data-t="spec-unread">${esc(D.cm.surface.agent.repair.unserved)}</p>`;
  const specs = Object.fromEntries(reads.circuits.map((/** @type {any} */ r) => [r.cap, answerOf(S, r.key)]).filter(([, a]) => a.state === 'ok' && a.value.feature).map(([k, a]) => [k, a.value.feature]));
  const F = featureFindingsOf(spec, sourceOfCircuit(c), { specs });
  const fill = (/** @type {string} */ s, /** @type {any} */ v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  return `${head}${F.map((f) => `<p class="note tone-${J.sej.feature.rules[f.rule]?.level === 'block' ? 'red' : 'amber'}" data-rule="${esc(f.rule)}">${icon('alert')}${esc(fill(D.cm.surface.panels.feature.rules[f.rule], f.vars))}</p>`).join('') || `<p class="muted">${esc(D.surface.run.specHolds)}</p>`}`;
}
