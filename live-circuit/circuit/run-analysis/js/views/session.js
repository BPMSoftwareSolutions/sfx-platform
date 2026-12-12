// @ts-check
/**
 * An agent session as an investigation: the authoring agent's session as read-authoring-session answers it (N-11). Its stations (Choose,
 * Look, Specify), each with what it was offered, its rounds as tiles (each an ask-model run, with its response by digest, model, tokens and
 * length) and what it held; a round opened, with what it was given, what it found and the round that answered it; the blueprint held where
 * authoring ended; and, kept apart from it, what execution began: the runs of the capabilities it named, and those admitted and never
 * executed. What the session's record does not keep is said where it would be.
 *
 * Adopted from the run analysis design's js/views/session.js as the platform's own. Its departures: the session is the read's answer, never
 * a record kept in the page, and is drawn as that read's absence until it answers; a round's state and end are what the read says of its
 * run, and a run opens in the Run document; the approval is the read's, drawn as not recorded where it keeps none; Circuit maintenance is
 * the Maintenance place; a round selects nothing in the inspector, which draws no rounds.
 */
import { icon, btn, word, when, pill, idOf, toneOf } from '../ui.js';
import { answerOf } from '../app.js';
import { catalogueRead } from '../runs.js';
import { ticksOf } from '../time.js';
import { absence } from './absence.js';
import { esc } from '../../../sej/js/draw.js';

/** read-authoring-session for a session. @param {any} D @param {string} id */
export function sessionRead(D, id) {
  const r = catalogueRead(D, 'session'), path = r.route.replace('{id}', encodeURIComponent(id));
  return { key: path, id: r.id, path };
}

/** The rounds in order, each with its station, its place among its station's rounds and whether a later round answered it. @param {any} V */
export function roundsOf(V) {
  /** @type {any[]} */
  const out = [];
  for (const [si, s] of V.stations.entries()) for (const [ri, r] of s.rounds.entries()) {
    const last = ri === s.rounds.length - 1;
    out.push({ ...r, station: s.station, si, round: ri + 1, of: s.rounds.length, last, verdict: r.findings.length ? 'rejected' : last ? 'held' : 'passed' });
  }
  return out;
}

/** The tone a round's verdict is drawn in. @param {string} v */
const verdictTone = (v) => (v === 'rejected' ? 'red' : v === 'held' ? 'green' : 'blue');

/** @param {any} S @param {any} D @param {any} t */
export function sessionView(S, D, t) {
  const A = D.surface.session;
  const r = sessionRead(D, t.session);
  const a = answerOf(S, r.key);
  if (a.state !== 'ok') return { html: `<section class="ses"><header class="ses-head"><div class="ses-t">${icon('chat')}<h2>${esc(t.session)}</h2>${pill(A.authoring, 'violet')}</div></header>${absence(D, { ...a, id: r.id, key: r.key })}</section>`, rows: null, complete: null };
  const V = a.value;
  const rounds = roundsOf(V);
  const ids = [...rounds.map((x) => x.run), ...V.runs.map((/** @type {any} */ x) => x.run)];
  const sel = t.round != null ? rounds[t.round] ?? null : null;
  const out = [`<section class="ses">`];
  // Head: what the record is, where it came from, and the request it served.
  out.push(`<header class="ses-head"><div class="ses-t">${icon('chat')}<h2>${esc(V.id)}</h2>${pill(A.authoring, 'violet')}<q>${esc(V.request)}</q></div>
    <dl class="kv"><dt>${esc(A.recorded)}</dt><dd>${when(D, S, ticksOf(V.recorded))}</dd><dt>${esc(A.estate)}</dt><dd><code>${esc(V.estate ?? '—')}</code></dd>${V.description?.digest ? `<dt>${esc(A.description)}</dt><dd><code title="${esc(V.description.digest)}">${esc(V.description.digest.slice(0, 19))}</code></dd>` : ''}${V.source ? `<dt>${esc(A.record)}</dt><dd><code title="${esc(V.source.file ?? '')}">${esc(V.source.commit ?? '')}</code> <code title="${esc(V.source.sha256 ?? '')}">${esc(String(V.source.sha256 ?? '').slice(0, 12))}</code></dd>` : ''}</dl>
    <div class="ses-acts">${btn('ses:analyze', { open: { kind: 'explorer', scope: 'all', q: { search: ids.map((x) => x.slice(0, 8)).join(' ') }, origin: { kind: 'session', session: V.id, title: V.id } } }, `${icon('history')}<span>${esc(word(D, 'session.analyze', { n: ids.length }))}</span>`, 'tb')}
    ${btn('ses:claim', { open: { kind: 'claim' } }, `${icon('explanation')}<span>${esc(A.checkClaim)}</span>`, 'tb')}
    <a class="tb" data-t="ses:maintain" href="/circuit/maintenance" title="${esc(A.maintenanceTitle)}">${icon('blocks')}<span>${esc(A.maintenance)}</span></a></div></header>`);
  // The stations: a strip read left to right, each its offered choices, its rounds as tiles, and what it held.
  out.push(`<ol class="ses-stations">${V.stations.map((/** @type {any} */ s, /** @type {number} */ si) => `<li class="ses-st${t.station === si ? ' on' : ''}">
    ${btn(`station:${s.station}`, { set: { station: t.station === si ? null : si } }, `${icon(A.stationGlyphs[s.station] ?? 'cube')}<b>${esc(A.stations[s.station] ?? s.station)}</b><em>${esc(word(D, 'session.offered', { n: s.offered }))}</em>`, 'ses-st-h')}
    <div class="ses-rounds">${rounds.filter((x) => x.si === si).map((x) => { const k = rounds.indexOf(x); return btn(`round:${k}`, { set: { round: t.round === k ? null : k } }, `<span class="rn">${esc(word(D, 'session.roundN', { n: x.round }))}</span><code>${esc(x.run.slice(0, 8))}</code><span class="rt">${esc(x.seconds)} s · ${esc(x.tokens.input + x.tokens.output)} tok</span>${pill(A.verdicts[x.verdict], verdictTone(x.verdict))}`, `ses-round v-${x.verdict}${t.round === k ? ' on' : ''}`, { pressed: t.round === k }); }).join('<i class="ses-arrow">→</i>')}</div>
    <p class="ses-held">${icon('check')}${esc(heldText(D, s))}</p></li>`).join(`<li class="ses-join" aria-hidden="true">${icon('chev-right')}</li>`)}</ol>`);
  // The selected round: its run, its inputs, what it found, what answered it; what the record doesn't keep, said.
  if (sel) out.push(roundOf(S, D, sel, rounds));
  // Authoring ended here; execution is a separate thing, and what began of it.
  const held = V.stations[V.stations.length - 1]?.held ?? {};
  const scenarios = held.scenarios ?? [];
  const last = rounds.length ? rounds[rounds.length - 1].ended : null;
  out.push(`<div class="ses-split"><div class="ses-auth" data-t="ses:authoring"><h4>${icon('blocks')}${esc(A.blueprintH)}</h4>
    <p>${esc(word(D, 'session.blueprintIs', { cap: held.capability ?? '', providers: (held.providers ?? []).length, scenarios: scenarios.length }))}</p>
    ${scenarios.map((/** @type {any} */ sc) => `<div class="ses-bp"><div class="ses-bp-in">${icon('input-mark')}<code>${esc(sc.id)}</code><span>${sc.fields.map((/** @type {string} */ f) => `<code>${esc(f)}</code>`).join(' ')}</span></div>
      <ol class="ses-bp-steps">${sc.steps.map((/** @type {any} */ st) => `<li>${icon(A.stepGlyphs[st.kind] ?? 'cube')}<b>${esc(st.name)}</b><em>${esc(A.stepKinds[st.kind] ?? st.kind)}</em>${st.provider ? `<code class="tone-violet">${esc(st.provider)}</code>` : ''}</li>`).join('')}</ol>
      <div class="ses-bp-out">${sc.outcomes.map((/** @type {string} */ o) => pill(o, 'plain')).join(' ')}</div></div>`).join('')}
    ${V.approval ? `<p class="note tone-green" data-t="ses:approval">${icon('check')}${when(D, S, ticksOf(V.approval.at), { short: true })} ${V.approval.run ? idOf(D, V.approval.run, { open: { open: { kind: 'run', run: V.approval.run } }, t: `ses:approved:${V.approval.run.slice(0, 8)}` }) : ''}</p>` : `<p class="note tone-amber" data-t="ses:approval">${icon('alert')}${esc(A.approvalNotRecorded)}</p>`}</div>
    <div class="ses-exec" data-t="ses:execution"><h4>${icon('play')}${esc(A.executionH)}</h4>
    <p>${esc(A.executionIs)}</p>
    <div class="ses-trial"><table class="grid mini"><thead><tr><th>${esc(A.run)}</th><th>${esc(A.capability)}</th><th>${esc(A.admitted)}</th><th>${esc(A.state)}</th><th>${esc(A.record)}</th></tr></thead><tbody>
    ${V.runs.map((/** @type {any} */ x) => `<tr><td>${idOf(D, x.run, { open: { open: { kind: 'run', run: x.run } }, t: `ses:${x.executed ? 'trial' : 'stopped'}:${x.run.slice(0, 8)}` })}</td><td>${esc(x.capability)}</td><td>${when(D, S, ticksOf(x.admitted), { short: true })}</td><td>${pill(D.surface.words[x.state] ?? x.state, toneOf(x.state))}</td><td>${!x.executed ? pill(A.neverExecuted, 'red', x.note ?? '') : x.byPrefix ? pill(A.standIn, 'amber', x.note ?? '') : ''}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="muted" data-t="ses:ended">${icon('info')}${esc(word(D, 'session.ended', { at: '' }))}${last ? when(D, S, ticksOf(last), { short: true }) : esc(word(D, 'common.none'))}</p></div></div>`);
  out.push('</section>');
  return { html: out.join(''), rows: word(D, 'session.statusRows', { rounds: rounds.length, runs: ids.length }), complete: true };
}

/** What a station held, in words. @param {any} D @param {any} s */
function heldText(D, s) {
  const h = s.held ?? {};
  if (h.capability === 'none') return word(D, 'session.heldNone');
  if (h.phrases != null) return word(D, 'session.heldPhrases', { n: h.phrases });
  return word(D, 'session.heldBlueprint', { cap: h.capability ?? '' });
}

/** One round, opened: its run, inputs as the record keeps them, findings, and the round that answered them. @param {any} S @param {any} D @param {any} r @param {any[]} rounds */
function roundOf(S, D, r, rounds) {
  const A = D.surface.session;
  const k = rounds.indexOf(r);
  const next = rounds[k + 1]?.si === r.si ? rounds[k + 1] : null;
  const prev = rounds[k - 1]?.si === r.si ? rounds[k - 1] : null;
  return `<div class="ses-detail"><h4>${icon(A.stationGlyphs[r.station] ?? 'cube')}${esc(word(D, 'session.roundOf', { station: A.stations[r.station] ?? r.station, n: r.round, of: r.of }))} ${pill(A.verdicts[r.verdict], verdictTone(r.verdict))}</h4>
    <dl class="kv"><dt>${esc(A.run)}</dt><dd>${idOf(D, r.run, { n: 36, open: { open: { kind: 'run', run: r.run } }, t: `ses:run:${r.run.slice(0, 8)}` })} ${r.state ? pill(D.surface.words[r.state] ?? r.state, toneOf(r.state)) : ''}</dd>
    <dt>${esc(A.digest)}</dt><dd><code title="${esc(r.digest)}">${esc(r.digest.slice(0, 23))}</code></dd>
    <dt>${esc(A.model)}</dt><dd><code class="tone-magenta">${esc(r.model)}</code> <em>${esc(r.provider ?? '')}</em></dd>
    ${r.disposition ? `<dt>${esc(A.disposition)}</dt><dd>${pill(r.disposition, 'green')}</dd>` : ''}
    <dt>${esc(A.tokens)}</dt><dd>${esc(word(D, 'session.tokensAre', { input: r.tokens.input, output: r.tokens.output }))}</dd>
    <dt>${esc(A.took)}</dt><dd data-t="ses:took">${esc(r.seconds)} s ${r.ended ? pill(A.derivedAt, 'amber', A.derivedAtTitle) : ''}</dd></dl>
    <div class="ses-io"><div><h5>${icon('input-mark')}${esc(A.inputs)}</h5><p>${esc(prev ? word(D, 'session.inputRevision', { n: prev.round }) : word(D, 'session.inputFirst', { station: A.stations[r.station] ?? r.station }))}</p><p class="muted" data-t="ses:draft">${icon('info')}${esc(A.draftNotKept)}</p></div>
    <div><h5>${icon('alert')}${esc(A.findings)}</h5>${r.findings.length ? `<ul class="ses-f">${r.findings.map((/** @type {string} */ f) => `<li>${esc(f)}</li>`).join('')}</ul>` : `<p class="muted">${esc(A.noFindings)}</p>`}</div>
    <div><h5>${icon('replay')}${esc(A.answeredBy)}</h5>${next ? btn(`answered:${k + 1}`, { set: { round: k + 1 } }, `<span>${esc(word(D, 'session.roundN', { n: next.round }))}</span><code>${esc(next.run.slice(0, 8))}</code>`, 'tb sm') : `<p class="muted">${esc(r.findings.length ? A.unanswered : A.nothingToAnswer)}</p>`}</div></div></div>`;
}
