// @ts-check
/**
 * Check a claim. It draws:
 *   - the statement as said: speaker, session, round, when, and the runs it names;
 *   - its propositions, each about one run and tested along its lines of inquiry, with the rows each line read, the coverage it had and its
 *     predicate. The run a proposition is about can be changed, to find a wrong attribution;
 *   - the last proven transition, and the next observation the trace showed;
 *   - the findings, corrections and evidence, each a separate timestamped entry. A finding is kept beside the claim, and says whether it was.
 * The blocking view opens the chain waiter → resource → holder, with an application lease and a database lock apart. Across claims counts
 * every finding by speaker, harness, version, capability and type, unreviewed kept, and each count opens its population.
 *
 * Adopted from the run analysis design's js/views/claim.js as the platform's own. Its departures:
 *   - Each line draws what the reads answered (js/claims.js), and a read not served yet as its absence.
 *   - A picked statement shows the claims grain's columns: the grain carries no session or round.
 *   - The live capture is what a session of this workspace samples, and none is open here.
 */
import { icon, btn, field, word, when, dur, pill, toneOf, idOf, jsonHtml } from '../ui.js';
import { esc } from '../../../sej/js/draw.js';
import { answerOf } from '../app.js';
import { findingsOf, blockingOf, acrossOf, pickRead, claimOf, predicateOf } from '../claims.js';
import { absence } from './absence.js';
import { ticksOf, iso7, PER_MS } from '../time.js';

/** @param {any} S @param {any} D @param {any} t */
export function claimView(S, D, t) {
  const C = D.surface.claim;
  const views = Object.keys(C.views);
  const out = [`<section class="cl"${t.claim ? ` data-t="claim:${esc(t.claim)}"` : ''}><div class="cl-views"><div class="seg" role="tablist">${views.map((v) => btn(`cv:${v}`, { set: { view: v } }, `${icon(C.viewGlyphs[v])}<span>${esc(C.views[v])}</span>`, `seg-b${t.view === v ? ' on' : ''}`, { role: 'tab', pressed: t.view === v })).join('')}</div><span class="grow"></span>${btn('cl:sql', { asSql: true }, `${icon('database')}<span>${esc(C.asSql)}</span>`, 'tb sm', { off: t.view !== 'inquiry' || !t.line })}</div>`];
  if (t.view === 'across') out.push(acrossView(S, D, t));
  else if (t.view === 'blocking') out.push(blockingView(S, D, t));
  else out.push(inquiryView(S, D, t));
  out.push('</section>');
  return { html: out.join(''), rows: null, complete: null };
}

/** The claim, its propositions and their lines. @param {any} S @param {any} D @param {any} t */
function inquiryView(S, D, t) {
  const C = D.surface.claim;
  const cl = claimOf(S, D, t);
  if (t.claim && cl.answer?.state !== 'ok') return absence(D, { ...cl.answer, id: cl.read.id, key: cl.read.key });
  if (!cl.text) return pickView(S, D, t);
  const F = findingsOf(S, D, t);
  const out = [];
  const round = cl.round == null ? '—' : word(D, 'claim.round', { n: cl.round });
  const refs = cl.refs.map((/** @type {string} */ r) => idOf(D, r, { open: { open: { kind: 'run', run: r } }, t: `claim:ref:${r.slice(0, 8)}` })).join(' ');
  out.push(`<div class="cl-said"><blockquote data-t="claim-text">“${esc(cl.text)}”</blockquote><dl class="kv">
    <dt>${esc(C.speaker)}</dt><dd>${esc(cl.speaker ?? '—')}</dd><dt>${esc(C.harness)}</dt><dd>${esc(cl.harness ?? '—')} <em>${esc(cl.version ?? '')}</em></dd>
    <dt>${esc(C.session)}</dt><dd>${esc(cl.session ?? '—')} · ${esc(round)}</dd><dt>${esc(C.said)}</dt><dd>${when(D, S, cl.at)}</dd>
    <dt>${esc(C.saidBy)}</dt><dd>${cl.saidBy ? idOf(D, cl.saidBy, { open: { open: { kind: 'run', run: cl.saidBy } }, t: 'claim:said-by' }) : '—'}</dd>
    <dt>${esc(C.refs)}</dt><dd>${refs || '—'}</dd></dl>
    ${cl.recorded ? pill(cl.id ? C.recordedRow : C.recordedHere, cl.id ? 'violet' : 'cyan') : ''}</div>`);
  out.push(`<div class="props">`);
  for (const p of F.props) {
    const on = t.prop === p.i;
    const auto = p.auto?.reading ? pill(word(D, 'platform.reading'), 'plain') : p.auto ? pill(D.surface.words[p.auto.finding] ?? p.auto.finding, toneOf(p.auto.finding), C.autoTitle) : '';
    out.push(`<div class="prop${on ? ' on' : ''}" data-t="prop:${p.i}">
      <div class="prop-h">${btn(`prop:${p.i}`, { set: { prop: p.i, line: null } }, `<b>${esc(word(D, 'claim.propN', { n: p.i + 1 }))}</b><span>“${esc(p.text)}”</span>`, 'prop-b', { pressed: on })}
        <span class="ptype">${esc(D.claims.types[p.type].word)}</span>${auto}</div>
      ${p.type !== 'causal' ? subjectsOf(D, t, F, p) : ''}
      ${p.runRead ? absence(D, { ...p.run, id: p.runRead.id, key: p.runRead.key }) : ''}
      ${on ? linesOf(S, D, t, p) : ''}
    </div>`);
  }
  out.push(`</div>`);
  out.push(entriesOf(S, D, t, cl, F));
  return out.join('');
}

/** The runs a proposition can be about: the runs of its run's capability near it, the one it is about marked. @param {any} D @param {any} t @param {any} F @param {any} p */
function subjectsOf(D, t, F, p) {
  const C = D.surface.claim;
  const ids = [...F.related.ids];
  if (p.subject && !ids.includes(p.subject)) ids.push(p.subject);
  const runs = ids.map((/** @type {string} */ id) => btn(`subject:${p.i}:${id.slice(0, 8)}`, { set: { subjects: { ...(t.subjects ?? {}), [p.i]: id }, prop: p.i } }, `<code>${esc(id.slice(0, 8))}</code>`, `tb sm${p.subject === id ? ' on' : ''}`, { pressed: p.subject === id, title: id })).join('');
  const more = F.related.more ? `<em class="muted">${esc(word(D, 'claim.relatedMore', { n: F.related.more }))}</em>` : '';
  const missing = F.related.answer && F.related.answer.state !== 'ok' && F.related.answer.state !== 'reading' ? absence(D, F.related.answer) : '';
  return `<div class="prop-s"><span>${esc(C.about)}</span>${runs}${more}${missing}</div>`;
}

/** The empty document: paste a statement, or pick one the claims grain keeps. @param {any} S @param {any} D @param {any} t */
function pickView(S, D, t) {
  const C = D.surface.claim;
  const r = pickRead(D), a = answerOf(S, r.key);
  const rows = a.state === 'ok' ? a.value.rows ?? [] : [];
  const list = a.state === 'ok'
    ? `<ul class="cl-pick">${rows.map((/** @type {any} */ x) => `<li>${btn(`pick:${x.claim}`, { set: { claim: x.claim } }, `${icon('chat')}<span>${esc(x.text ?? '')}</span><em>${esc([x.speaker, x.harness, x.type].filter(Boolean).join(' · '))}</em>`, 'cl-pick-b')}</li>`).join('')}</ul>`
    : absence(D, { ...a, id: r.id, key: r.key });
  return `<div class="cl-new"><h3>${icon('explanation')}${esc(C.pasteH)}</h3><p class="lede">${esc(C.pasteLede)}</p>${field(S, `claim:${t.id}`, { area: 3, hint: C.pasteHint })}${btn('claim:record', { record: true }, `${icon('pin')}<span>${esc(C.record)}</span>`, 'tb primary')}
    <h5>${esc(C.orPick)}</h5>${list}</div>`;
}

/** What became of a send the document named: waiting, kept as a run, or refused with its code. @param {any} S @param {any} D @param {string | null} key */
function keptOf(S, D, key) {
  if (!key) return '';
  const x = S.ran?.[key];
  if (!x) return pill(D.surface.claim.keeping, 'plain');
  if (x.code) return pill(word(D, 'claim.notKept', { code: x.code }), 'red');
  return `${pill(D.surface.words.done, 'green')}${idOf(D, x.runId, { open: { open: { kind: 'run', run: x.runId } }, t: `kept:${key}` })}`;
}

/** The record: the claim, each finding kept beside it, and this document's findings, corrections and evidence, each its own. @param {any} S @param {any} D @param {any} t @param {any} cl @param {any} F */
function entriesOf(S, D, t, cl, F) {
  const C = D.surface.claim;
  const propN = (/** @type {string} */ text) => { const i = F.props.findIndex((/** @type {any} */ p) => p.text === text); return i < 0 ? text : i + 1; };
  const kept = cl.kept.map((/** @type {any} */ f, /** @type {number} */ i) => ({ kind: 'finding', at: f.at ? ticksOf(f.at) : null, n: propN(f.proposition), finding: f.finding, by: f.by ?? '', note: f.why ?? '', run: f.run, kept: i, evidence: f.evidence ?? [], missing: f.missing ?? null }));
  const mine = t.entries.map((/** @type {any} */ e) => (e.kind === 'finding' ? { ...e, n: e.prop + 1 } : e));
  const all = [...(cl.at != null || cl.text ? [{ kind: 'claim', at: cl.at, text: cl.text, key: t.recorded?.key ?? null }] : []), ...kept, ...mine.filter((/** @type {any} */ e) => e.kind !== 'claim')];
  const li = (/** @type {any} */ e) => `<li class="en en-${esc(e.kind)}">${when(D, S, e.at, { short: true })}${pill(C.entryKinds[e.kind] ?? e.kind, e.kind === 'finding' ? toneOf(e.finding) : 'plain')}<span>${e.kind === 'finding' ? esc(word(D, 'claim.findingEntry', { n: e.n, finding: D.surface.words[e.finding] ?? e.finding, by: e.by })) : esc(e.text ?? '')}</span>${e.note ? `<em>${esc(e.note)}</em>` : ''}${e.gaps?.length ? `<em class="muted">${esc(e.gaps.map((/** @type {any} */ g) => `${g.from} – ${g.to}`).join('; '))}</em>` : ''}${keptOf(S, D, e.key ?? null)}${e.kept != null ? keptRows(D, e) : ''}</li>`;
  const find = D.claims.findings.map((/** @type {string} */ f) => btn(`find:${f}`, { finding: { prop: t.prop ?? 0, value: f, by: 'engineer' } }, esc(D.surface.words[f]), `tb sm tone-${toneOf(f)}`)).join('');
  return `<div class="entries"><h4>${icon('ledger')}${esc(C.entriesH)}</h4><ol>${all.map(li).join('')}</ol>
    <div class="en-add">${field(S, `note:${t.id}`, { hint: C.noteHint })}${find}${btn('entry:correction', { entry: 'correction' }, esc(C.correction), 'tb sm')}${btn('entry:evidence', { entry: 'evidence' }, esc(C.evidence), 'tb sm')}</div></div>`;
}

/** A kept finding's run, each row it cites as JSON in colour, the row exactly, and what it says is missing. @param {any} D @param {any} e */
const keptRows = (D, e) => `<details class="en-ev" data-t="finding:${e.kept}"><summary>${idOf(D, e.run, { open: { open: { kind: 'run', run: e.run } }, t: `claim:finding-run:${e.kept}` })}</summary>${e.evidence.map((/** @type {any} */ row) => `<pre class="jv">${jsonHtml(D.languages, row)}</pre>`).join('')}${e.missing ? `<p class="muted">${esc(e.missing)}</p>` : ''}</details>`;

/** A proposition's lines of inquiry, the last proven transition and the next observation. @param {any} S @param {any} D @param {any} t @param {any} p */
function linesOf(S, D, t, p) {
  const C = D.surface.claim;
  const out = [];
  const tr = p.transition;
  if (tr) out.push(`<div class="trans">${icon('timeline')}<span>${esc(C.lastProven)}</span><code>${esc(word(D, 'claim.cursorOp', { cursor: tr.last.cursor, op: tr.last.op ?? tr.last.kind }))}</code>${when(D, S, tr.last.at, { short: true })}<span>${esc(C.nextExpected)}</span><code>${esc(word(D, 'claim.cursorOp', { cursor: tr.next.cursor, op: tr.next.op ?? tr.next.kind }))}</code>${when(D, S, tr.next.at, { short: true })}<b>${esc(word(D, 'claim.silence', { span: dur(tr.silence) }))}</b>${btn('trans:open', { open: { kind: 'run', run: p.subject, cursor: tr.last.cursor, view: 'waterfall' } }, `${icon('route')}<span>${esc(C.openAt)}</span>`, 'link')}</div>`);
  for (const l of p.lines) {
    const on = t.line === l.id;
    const L = D.claims.lines[l.id];
    const found = l.reading ? pill(word(D, 'platform.reading'), 'plain') : pill(D.surface.words[l.finding] ?? l.finding, toneOf(l.finding));
    out.push(`<div class="line${on ? ' on' : ''}"><div class="line-h">${btn(`line:${l.id}`, { set: { line: on ? null : l.id, prop: p.i } }, `${icon(L.glyph)}<b>${esc(L.word)}</b>${found}<span class="why">${esc(l.why)}</span>`, 'line-b', { pressed: on })}</div>
      ${on ? lineBody(S, D, t, p, l) : ''}</div>`);
  }
  return `<div class="lines">${out.join('')}</div>`;
}

/** A line opened: its mechanism, sources, coverage, the clocks that disagree, another run it fits, its rows and its predicate. @param {any} S @param {any} D @param {any} t @param {any} p @param {any} l */
function lineBody(S, D, t, p, l) {
  const C = D.surface.claim;
  const cov = l.coverage ? `<div class="cov">${icon(l.coverage.complete ? 'verified' : 'gap')}<span>${esc(l.coverage.complete ? C.covered : C.notCovered)}</span>${l.coverage.gaps.map((/** @type {any} */ g) => `<code>${esc(g.from)} – ${esc(g.to)}</code>${g.note ? `<em>${esc(g.note)}</em>` : ''}`).join(' ')}</div>` : '';
  const lease = l.cite?.[0];
  const conflict = l.against ? `<div class="conflict"><div>${icon('key')}<b>${esc(C.leaseClock)}</b><code>${esc(lease?.observed_at ?? '')}</code><em>${esc(l.sources?.[0]?.table ?? '')} · ${esc(lease?.clock ?? '')}</em></div><div>${icon('route')}<b>${esc(C.traceClock)}</b><code>${esc(l.against.at)}</code><em>${esc(word(D, 'claim.cursorOp', { cursor: l.against.cursor ?? '—', op: l.against.op }))}</em></div></div>` : '';
  const fits = l.others?.[0] ?? null, fitsRun = fits ? String(fits.run_id) : null;
  const reattribute = { set: { subjects: { ...(t.subjects ?? {}), [p.i]: fitsRun } } };
  const other = fits ? `<p class="note tone-amber">${icon('uncertain')}${esc(word(D, 'claim.otherAttempt', { run: fitsRun?.slice(0, 8), at: fits.observed_at }))} ${btn('other:open', reattribute, esc(C.reattribute), 'link')}</p>` : '';
  const text = predicateOf(l);
  const chain = l.id === 'lease' || l.id === 'sql' ? btn(`line:blocking:${l.id}`, { set: { view: 'blocking', chain: { kind: l.id, run: p.subject } } }, `${icon('relations')}<span>${esc(C.openBlocking)}</span>`, 'tb sm') : '';
  return `<div class="line-b2"><p class="muted">${esc(D.claims.lines[l.id].mechanism)}</p>
    <div class="srcs"><span>${esc(C.sources)}</span>${(l.sources ?? []).map((/** @type {any} */ s) => `<code>${esc(s.table)}</code>`).join(' ')}</div>
    ${cov}${conflict}${other}${l.absent ? absence(D, l.absent) : ''}${l.reading ? absence(D, { state: 'reading' }) : rowsTable(D, l.rows)}
    <details class="pred"><summary>${icon('braces')}${esc(C.predicate)}</summary><pre class="mono">${esc(text)}</pre>${btn(`line:sql:${l.id}`, { open: { kind: 'sql', text } }, `${icon('database')}<span>${esc(C.runIt)}</span>`, 'tb sm')}</details>
    ${chain}</div>`;
}

/** Rows a line read, as they are. @param {any} D @param {any[]} rows */
function rowsTable(D, rows) {
  if (!rows?.length) return `<p class="muted">${esc(D.surface.claim.noRows)}</p>`;
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r ?? {})))].filter((c) => rows.every((r) => r?.[c] == null || typeof r[c] !== 'object'));
  return `<div class="grid-wrap"><table class="grid mini"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td><code title="${esc(r?.[c] ?? '')}">${esc(String(r?.[c] ?? 'NULL'))}</code></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/**
 * Blocking: the chain waiter → resource → holder on one time axis, an application lease and a database lock apart, with every observation of
 * each, and the capture's coverage. @param {any} S @param {any} D @param {any} t
 */
function blockingView(S, D, t) {
  const C = D.surface.claim.block;
  const B = blockingOf(S, D, t);
  const out = [];
  out.push(`<div class="chain"><h4>${icon('key')}${esc(C.leaseH)} ${pill(C.application, 'violet')}</h4>`);
  if (!B.lease) out.push(absence(D, { state: 'reading' }));
  else if (!B.lease.ok) out.push(absence(D, B.lease.a));
  else if (B.denial) {
    const d = B.denial;
    out.push(`<div class="wrh"><div class="wrh-n tone-amber">${icon('hourglass')}<b>${esc(C.waiter)}</b>${idOf(D, d.run_id, { open: { open: { kind: 'run', run: d.run_id } }, t: 'chain:waiter' })}<span>${esc(word(D, 'claim.block.attempt', { n: d.attempt }))}</span>${when(D, S, ticksOf(d.observed_at), { short: true })}</div><span class="wrh-a">${icon('arrow-right')}</span>
      <div class="wrh-n tone-violet">${icon('key')}<b>${esc(C.resource)}</b><code>${esc(d.lease_key)}</code><span>${esc(C.leaseMech)}</span></div><span class="wrh-a">${icon('arrow-right')}</span>
      <div class="wrh-n tone-blue">${icon('lock')}<b>${esc(C.holder)}</b>${idOf(D, d.holder_run_id, { open: { open: { kind: 'run', run: d.holder_run_id } }, t: 'chain:holder' })}<span>${esc(word(D, 'claim.block.attempt', { n: d.holder_attempt ?? '—' }))}</span><span>${esc(word(D, 'claim.block.expires', { at: d.expires_at ?? '—' }))}</span></div></div>`);
  } else out.push(`<p class="muted">${esc(C.noDenial)}</p>`);
  out.push(timeAxis(B.obs.map((/** @type {any} */ x) => ({ at: ticksOf(x.observed_at), label: x.event, who: String(x.run_id).slice(0, 8), tone: code(D, 'denied', x.event) ? 'red' : code(D, 'acquired', x.event) ? 'blue' : 'amber', clock: x.clock }))));
  out.push('</div>');
  out.push(`<div class="chain"><h4>${icon('lock')}${esc(C.sqlH)} ${pill(C.database, 'cyan')}</h4>`);
  if (!B.waitsAnswer.ok) out.push(absence(D, B.waitsAnswer.a));
  for (const w of B.waits) {
    const h = w.holder, forRun = w.run_id ?? null;
    const runOpen = forRun ? `<span>${esc(C.forRun)}</span>${idOf(D, forRun, { open: { open: { kind: 'run', run: forRun } }, t: 'chain:sql-run' })}` : '';
    out.push(`<div class="wrh"><div class="wrh-n tone-amber">${icon('hourglass')}<b>${esc(C.waiter)}</b><code>${esc(word(D, 'sql.spid', { spid: w.session_id }))}</code><code>${esc(w.wait_type ?? '')}</code><span>${esc(dur((w.wait_ms ?? 0) * PER_MS))}</span><code class="stmt">${esc(w.statement_text ?? '')}</code>${runOpen}</div><span class="wrh-a">${icon('arrow-right')}</span>
      <div class="wrh-n tone-violet">${icon('rows')}<b>${esc(C.resource)}</b><code class="res">${esc(w.resource ?? '')}</code><span>${esc(word(D, 'claim.block.modes', { want: w.lock_mode ?? '?', held: h?.lock_mode ?? '?' }))}</span></div><span class="wrh-a">${icon('arrow-right')}</span>
      <div class="wrh-n tone-blue">${icon('lock')}<b>${esc(C.holder)}</b><code>${esc(word(D, 'sql.spid', { spid: w.blocking_session_id }))}</code><code class="stmt">${esc(h?.statement_text ?? '')}</code><span>${esc(word(D, 'claim.block.tranAge', { span: dur((h?.transaction_ms ?? 0) * PER_MS) }))}</span></div></div>
      <p class="muted">${icon('link')}${esc(C.correlation)}</p>`);
  }
  const cov = B.coverage;
  out.push(cov ? `<div class="cov">${icon(cov.complete ? 'verified' : 'gap')}<span>${esc(C.coverage7)}</span>${cov.gaps.map((/** @type {any} */ g) => `<code>${esc(g.from)} – ${esc(g.to)}</code>${g.note ? `<em>${esc(g.note)}</em>` : ''}`).join(' ') || esc(C.noGaps)}</div>` : absence(D, B.captureAnswer.a));
  out.push('</div>');
  out.push(`<div class="chain"><h4>${icon('signal')}${esc(C.liveH)}</h4><p class="muted">${esc(C.liveNoEngine)}</p><p class="muted">${esc(C.liveNote)}</p>${btn('capture:snap', { entry: 'evidence' }, `${icon('pin')}<span>${esc(C.snapshot)}</span>`, 'tb sm')}</div>`);
  return out.join('');
}
/** Whether a value is what claims.json codes a thing as. @param {any} D @param {string} k @param {any} v */
const code = (D, k, v) => new RegExp(D.claims.codes[k]).test(String(v ?? ''));

/** Events on one time axis, each with its clock. @param {any[]} evs */
function timeAxis(evs) {
  if (!evs.length) return '';
  const a = Math.min(...evs.map((e) => e.at)), b = Math.max(...evs.map((e) => e.at)), span = Math.max(1, b - a);
  return `<div class="tax">${evs.map((e) => `<div class="tax-e tone-${e.tone}" style="left:${(((e.at - a) / span) * 92 + 2).toFixed(2)}%"><i></i><b>${esc(e.label)}</b><code>${esc(e.who)}</code><span>${esc(iso7(e.at).slice(11, 23))}</span><em>${esc(e.clock ?? '')}</em></div>`).join('')}</div>`;
}

/** Across claims: grouped, each finding counted by the claims grain, unreviewed kept, every count a door to its population. @param {any} S @param {any} D @param {any} t */
function acrossView(S, D, t) {
  const C = D.surface.claim.across;
  const A = acrossOf(S, D, t);
  const cols = [...D.claims.findings, D.claims.unreviewed];
  const max = Math.max(1, ...A.groups.map((g) => g.total));
  const door = (/** @type {any} */ g, /** @type {string} */ f) => ({ open: { kind: 'explorer', scope: 'all', q: { grain: 'claims', where: [g.key == null ? { field: A.by, op: 'null' } : { field: A.by, op: 'is', value: g.key }, { field: 'finding', op: 'is', value: f }] } } });
  const rows = A.groups.map((g) => `<tr><td>${esc(g.key ?? '—')}</td><td class="c-number"><span class="num">${g.total}</span></td>${cols.map((c) => `<td class="c-number">${g[c] ? btn(`across:${g.key ?? ''}:${c}`, door(g, c), `<span class="num">${g[c]}</span>`, 'link') : '<span class="muted">0</span>'}</td>`).join('')}<td><span class="stack" title="${esc(cols.map((c) => `${g[c]} ${D.surface.words[c]}`).join(', '))}">${cols.map((c) => `<i class="tone-${toneOf(c)}" style="width:${((g[c] / max) * 100).toFixed(1)}%"></i>`).join('')}</span></td></tr>`).join('');
  return `<div class="across"><div class="seg sm">${D.claims.groupings.map((/** @type {string} */ g) => btn(`by:${g}`, { set: { by: g } }, esc(C.by[g]), `seg-b${A.by === g ? ' on' : ''}`, { pressed: A.by === g })).join('')}</div>
    ${A.absent && A.absent.state !== 'reading' ? absence(D, A.absent) : ''}
    <table class="grid"><thead><tr><th>${esc(C.by[A.by])}</th><th class="c-number">${esc(C.total)}</th>${cols.map((c) => `<th class="c-number">${esc(D.surface.words[c])}</th>`).join('')}<th>${esc(C.share)}</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted">${esc(C.note)}</p></div>`;
}
