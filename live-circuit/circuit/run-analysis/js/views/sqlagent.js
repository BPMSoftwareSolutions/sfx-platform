// @ts-check
/**
 * SQL Studio's agent, beside the editor: what the person asked (in words, or a statement the database refused), then each round of the
 * harness's loop as its runs answer. A round shows what the model thought, the tools it asked for and what the harness answered, its draft
 * against what it changes, and the harness's checks with what each found. A round turned back says it went back. The loop's end is the one
 * thing the person does: use the statements that held, or read why the loop stopped.
 *
 *   agentPane(S, D, t)        markup, for a SQL tab whose agent is open
 *   agentStep(S, D, t, c)     open, close, a new conversation, Compose, Repair with the agent, Use or Apply
 *   agentAdvance(S, D, id)    the loop carried on as its runs and reads answer: each round's describes and probes named, its checks made
 *                             once they have all answered, and the next round asked where one was turned back
 *   loopOf(S, D, t)           the rounds as they stand: each its turn, tools, checks and phase, and how the loop ended
 *   agentTables(S, D, t)      the tables the rounds' tools and drafts name, which the checks read in the catalog
 *
 * Only the person's word starts a loop (Compose, Ctrl+I, Repair with the agent); every run in it is one the harness names for that word:
 * per round, one ask-model run, one describe-sql-statement per statement, and one execute-estate-sql probe per probe the model asks, on a
 * session of the harness's own. Nothing here is a recording.
 *
 * Adopted from the run analysis design's js/views/sqlagent.js as the platform's own. Its departures: the design's loop is its recording,
 * worked out at once and revealed by the clock; here each round arrives as its runs answer, and a check is the harness's
 * (sql/sql-agent.js) on what the database described. The design's note that it is simulated is not drawn, because nothing is.
 */
import { icon, btn, field, word, pill, idOf } from '../ui.js';
import { answerOf } from '../app.js';
import { objectRead, objectOf } from './object.js';
import { runOf, databaseOf, textOf, ranOf } from './sql.js';
import { askOf, turnOf, checksOf, namedIn, holdsTo, diffOf, DRAFT } from '../../../sql/sql-agent.js';
import { joinsOf, outcomeOf } from '../../../sql/sql-studio.js';
import { esc } from '../../../sej/js/draw.js';

const TONES = /** @type {Record<string, string>} */ ({ working: 'blue', checking: 'blue', holds: 'green', back: 'red', held: 'green', failed: 'red', skipped: 'plain' });
/** Replace a tab by its id. @param {any} S @param {string} id @param {(t: any) => any} f */
const withTab = (S, id, f) => ({ ...S, tabs: S.tabs.map((/** @type {any} */ x) => (x.id === id ? f(x) : x)) });
/** A describe's answer: its output where it answered, null where it has not; refused, its code. @param {any} S @param {string} k */
const describedOf = (S, k) => { const r = S.ran?.[k]; return !r ? null : r.code ? { code: r.code } : r.output ?? null; };

/** The tables a round's tools and drafts name. @param {any} turn */
const tablesOfTurn = (turn) => [...(turn?.tools ?? []).filter((/** @type {any} */ x) => x.kind === 'columns').map((/** @type {any} */ x) => String(x.of)), ...(Array.isArray(turn?.reply?.statements) ? turn.reply.statements.flatMap((/** @type {any} */ s) => joinsOf(String(s?.sql ?? '')).map((j) => j.table)) : [])];

/** The tables the rounds' tools and drafts name, which the checks read in the catalog. @param {any} S @param {any} D @param {any} t */
export function agentTables(S, D, t) {
  return [...new Set((t.agent?.rounds ?? []).flatMap((/** @type {any} */ r) => tablesOfTurn(turnOf(S.ran?.[r.key]?.output))))].filter((n) => !n.startsWith('#'));
}

/**
 * The rounds as they stand: each its turn (once its ask answered), the harness's answers to its tools, its describes, its checks (once
 * every describe, probe and catalog read it needs has answered) and its phase; and how the loop ended. @param {any} S @param {any} D @param {any} t
 */
export function loopOf(S, D, t) {
  const G = t.agent;
  if (!G?.rounds) return { rounds: [], end: null };
  const named = new Set(namedIn(G.error));
  const objOf = (/** @type {string} */ n) => objectOf(S, D, n);
  /** @type {any[]} */
  const rounds = [];
  for (const r of G.rounds) {
    const ran = S.ran?.[r.key] ?? null;
    if (!ran) { rounds.push({ ...r, phase: 'working' }); break; }
    if (ran.code) { rounds.push({ ...r, phase: 'stopped', code: ran.code, run: ran.runId ?? null }); break; }
    const turn = turnOf(ran.output);
    if (!turn) { rounds.push({ ...r, phase: 'stopped', code: null, run: ran.runId ?? null }); break; }
    const tools = turn.tools.map((/** @type {any} */ x, /** @type {number} */ i) => (x.kind === 'columns' ? { ...x, object: objOf(String(x.of)), read: answerOf(S, objectRead(D, String(x.of)).key) } : { ...x, outcome: outcomeOf(S.ran?.[r.probes?.[turn.tools.slice(0, i).filter((/** @type {any} */ y) => y.kind === 'probe').length] ?? '']) }));
    const base = { ...r, turn, tools, run: ran.runId ?? null };
    if (!r.describes) { rounds.push({ ...base, phase: 'checking' }); break; }
    const described = r.describes.map((/** @type {string} */ k) => describedOf(S, k));
    const refused = described.find((/** @type {any} */ d) => d?.code);
    if (refused) { rounds.push({ ...base, phase: 'stopped', code: refused.code }); break; }
    const waiting = described.some((/** @type {any} */ d) => d == null) || (r.probes ?? []).some((/** @type {string} */ k) => !S.ran?.[k]) || tablesOfTurn(turn).some((n) => !n.startsWith('#') && answerOf(S, objectRead(D, n).key).state === 'reading');
    if (waiting) { rounds.push({ ...base, phase: 'checking' }); break; }
    const checks = checksOf({ kind: G.kind, reply: turn.reply, given: { text: G.given }, described, objOf, named });
    for (const c of checks) for (const f of c.found) namedIn(f).forEach((n) => named.add(n));
    const held = checks.every((/** @type {any} */ c) => c.state !== 'failed');
    rounds.push({ ...base, phase: 'checked', checks, held, described });
    if (held) break;
  }
  const last = rounds.at(-1);
  const prev = rounds.at(-2);
  const end = !last ? null : last.phase === 'stopped' ? 'stopped' : last.phase !== 'checked' ? null : last.held ? 'held'
    : prev?.turn && JSON.stringify(prev.turn.reply) === JSON.stringify(last.turn.reply) ? 'unchanged' : null;
  return { rounds, end };
}

/** The ask of a new round, named in S.send. @param {any} S @param {any} D @param {any} t @param {any} G @param {any[]} before */
function ask(S, D, t, G, before) {
  const n = G.rounds.length + 1, key = `agent:${t.id}:${G.conv}:${n}`;
  const N = withTab(S, t.id, (x) => ({ ...x, agent: { ...G, rounds: [...G.rounds, { n, key, describes: null, probes: null }] } }));
  return { ...N, send: [...N.send, { key, as: 'ask', id: runOf(D, 'ask'), request: askOf(G, before) }] };
}

/**
 * The loop carried on: a round whose turn answered has its describes and probes named; a round checked and turned back has the next
 * round asked, unless its reply changed nothing; a loop that held or stopped is left as it ended. @param {any} S @param {any} D @param {string} id
 */
export function agentAdvance(S, D, id) {
  const t = S.tabs.find((/** @type {any} */ x) => x.id === id);
  const G = t?.agent;
  if (!G?.rounds?.length || G.end) return S;
  const L = loopOf(S, D, t);
  if (L.end) return withTab(S, id, (x) => ({ ...x, agent: { ...x.agent, end: L.end } }));
  const last = L.rounds.at(-1);
  const r = G.rounds[G.rounds.length - 1];
  if (last.phase === 'checking' && !r.describes && last.turn) {
    const database = databaseOf(S, D);
    const stmts = holdsTo(DRAFT, last.turn.reply).length ? [] : last.turn.reply.statements;
    const describes = stmts.map((/** @type {any} */ _, /** @type {number} */ i) => `${r.key}:d${i + 1}`);
    const probes = last.turn.tools.filter((/** @type {any} */ x) => x.kind === 'probe').map((/** @type {any} */ _, /** @type {number} */ i) => `${r.key}:p${i + 1}`);
    const sends = [
      ...stmts.map((/** @type {any} */ s, /** @type {number} */ i) => ({ key: describes[i], as: 'describe', id: runOf(D, 'describe'), request: { database, text: s.sql } })),
      ...last.turn.tools.filter((/** @type {any} */ x) => x.kind === 'probe').map((/** @type {any} */ p, /** @type {number} */ i) => ({ key: probes[i], as: 'execute', id: runOf(D, 'execute'), request: { database, session: null, batches: [{ text: String(p.sql), line: 1 }], plan: 'none' } })),
    ];
    const N = withTab(S, id, (x) => ({ ...x, agent: { ...x.agent, rounds: x.agent.rounds.map((/** @type {any} */ y, /** @type {number} */ i) => (i === x.agent.rounds.length - 1 ? { ...y, describes, probes } : y)) } }));
    const M = { ...N, send: [...N.send, ...sends] };
    // A reply that fails its contract has nothing to describe: its checks are made at once.
    return stmts.length ? M : agentAdvance(M, D, id);
  }
  if (last.phase !== 'checked' || last.held) return S;
  const before = L.rounds.map((/** @type {any} */ x) => ({ reply: x.turn.reply, found: x.checks.flatMap((/** @type {any} */ c) => c.found.map((/** @type {any} */ f) => ({ check: c.id, key: f.key, values: f.values }))) }));
  return ask(S, D, t, G, before);
}

/** @param {any} S @param {any} D @param {any} t @param {any} c */
export function agentStep(S, D, t, c) {
  if (c.agentPane !== undefined) return withTab(S, t.id, (x) => ({ ...x, agent: { ...(x.agent ?? {}), open: c.agentPane === 'toggle' ? !x.agent?.open : !!c.agentPane } }));
  if (c.agentNew) return withTab(S, t.id, (x) => ({ ...x, agent: { open: true } }));
  if (c.agentAsk || c.agentRepair) {
    const last = t.runs.at(-1) ?? null;
    const error = c.agentRepair ? ranOf(S, last).msgs.find((/** @type {any} */ m) => m.error) ?? null : null;
    if (c.agentRepair && !error) return S;
    const kind = c.agentRepair ? 'repair' : 'compose';
    const request = c.agentRepair ? last.text : String(S.form[`agent:${t.id}`] ?? '').trim();
    if (!request) return S;
    const G = { open: true, kind, request, error, given: c.agentRepair ? last.text : textOf(S, t), at: S.now, conv: (t.convs ?? 0) + 1, rounds: [], used: false, end: null };
    return ask(withTab(S, t.id, (x) => ({ ...x, convs: G.conv, agent: G })), D, { ...t, agent: G }, G, []);
  }
  if (c.agentUse) {
    if (t.agent?.end !== 'held') return S;
    const L = loopOf(S, D, t);
    const text = `${L.rounds.at(-1).turn.reply.statements.map((/** @type {any} */ x) => x.sql).join('\n\n')}\n`;
    return withTab({ ...S, form: { ...S.form, [`sql:${t.id}`]: text } }, t.id, (x) => ({ ...x, sel: null, agent: { ...x.agent, used: true } }));
  }
  return S;
}

/* ------------------------------------------------------------------ the pane */

/** @param {any} S @param {any} D @param {any} t */
export function agentPane(S, D, t) {
  const W = D.surface.sqlAgent, G = t.agent ?? {};
  const L = loopOf(S, D, t);
  const model = L.rounds.find((/** @type {any} */ r) => r.turn?.model)?.turn ?? null;
  const head = `<header class="sa-h">${icon('ask')}<b>${esc(W.title)}</b>${model ? pill(word(D, 'sqlAgent.model', { model: model.model, capability: runOf(D, 'ask') }), 'magenta', model.provider ? word(D, 'sqlAgent.modelTitle', { capability: runOf(D, 'ask'), provider: model.provider }) : '') : ''}<span class="grow"></span>
    ${G.kind ? btn('agent:new', { agentNew: true }, icon('plus'), 'tb icon-only sm', { title: W.newConv }) : ''}${btn('agent:close', { agentPane: false }, icon('x'), 'tb icon-only sm', { title: W.close })}</header>`;
  const body = G.kind ? conversation(S, D, t, G, L) : askForm(S, D, t);
  return `<aside class="sq-agent" aria-label="${esc(W.title)}">${head}<div class="sa-body">${body}</div></aside>`;
}

/** The request, before anything is asked: the person's words. @param {any} S @param {any} D @param {any} t */
function askForm(S, D, t) {
  const W = D.surface.sqlAgent;
  return `<div class="sa-ask"><p>${esc(W.about)}</p>
    ${field(S, `agent:${t.id}`, { area: 5, hint: W.hint })}
    <div class="sa-acts">${btn('agent:ask', { agentAsk: true }, `${icon('ask')}<span>${esc(W.compose)}</span>`, 'tb primary sm')}</div>
    <p class="muted sa-how">${icon('alert')}<span>${esc(W.repairHow)}</span></p></div>`;
}

/** @param {any} S @param {any} D @param {any} t @param {any} G @param {any} L */
function conversation(S, D, t, G, L) {
  const W = D.surface.sqlAgent;
  const out = [];
  out.push(`<div class="sa-you">${icon('user')}<div>${G.kind === 'repair' ? `<b>${esc(W.repairAsk)}</b><pre class="mono m-err">${esc(word(D, 'sql.msgHeader', { number: G.error?.number ?? 0, level: G.error?.level ?? 16, state: G.error?.state ?? 1, line: G.error?.line ?? 1 }))}\n${esc(G.error?.text ?? '')}</pre>` : `<p>${esc(G.request)}</p>`}</div></div>`);
  L.rounds.forEach((/** @type {any} */ r, /** @type {number} */ k) => out.push(roundOf(D, G, r, k ? L.rounds[k - 1] : null, k < L.rounds.length - 1 || !!(r.phase === 'checked' && !r.held && !L.end))));
  const last = L.rounds.at(-1);
  if (L.end === 'held') {
    const described = (last.described ?? []).map((/** @type {any} */ d, /** @type {number} */ i) => word(D, 'sqlAgent.describedOne', { n: i + 1, k: ((d?.results ?? []).at(-1)?.columns ?? []).length })).join(' · ');
    out.push(`<div class="sa-end ok" data-t="agent:holds">${icon('verified')}<div><b>${esc(word(D, L.rounds.length === 1 ? 'sqlAgent.holds1' : 'sqlAgent.holdsN', { n: L.rounds.length }))}</b><p>${esc(word(D, 'sqlAgent.described', { described }))}</p></div>
      ${G.used ? pill(W.used, 'green') : btn('agent:use', { agentUse: true }, `${icon(G.kind === 'repair' ? 'check' : 'pencil')}<span>${esc(G.kind === 'repair' ? W.apply : W.use)}</span>`, 'tb primary sm', { title: G.kind === 'repair' ? W.applyTitle : W.useTitle })}</div>`);
  } else if (L.end === 'unchanged') out.push(`<div class="sa-end bad" data-t="agent:declined">${icon('refused')}<b>${esc(W.declined.unchanged)}</b></div>`);
  else if (L.end === 'stopped') out.push(`<div class="sa-end bad" data-t="agent:declined">${icon('alert')}<b>${esc(last.code && D.commands.catalogue.absent.includes(last.code) ? word(D, 'platform.absent') : word(D, 'sqlAgent.stopped', { code: last.code ?? '' }))}</b></div>`);
  return out.join('');
}

/** One round. @param {any} D @param {any} G @param {any} r @param {any} prev @param {boolean} more */
function roundOf(D, G, r, prev, more) {
  const W = D.surface.sqlAgent;
  const state = r.phase === 'working' ? 'working' : r.phase === 'checking' ? 'checking' : r.phase === 'stopped' ? 'back' : r.held ? 'holds' : 'back';
  const T = r.turn;
  const cost = T?.seconds != null && T?.tokens ? `<span class="muted">${esc(word(D, 'sqlAgent.cost', { s: Number(T.seconds).toFixed(1), in: Number(T.tokens.in ?? 0).toLocaleString('en-US'), out: Number(T.tokens.out ?? 0).toLocaleString('en-US') }))}</span>` : '';
  const out = [`<article class="sa-round st-${state}" data-t="agent:round:${r.n}">
    <header>${icon('loop')}<b>${esc(word(D, 'sqlAgent.roundN', { n: r.n }))}</b>${r.run ? idOf(D, r.run) : ''}${cost}<span class="grow"></span>${pill(W.states[state], TONES[state])}</header>`];
  if (r.n > 1) out.push(`<p class="sa-given">${icon('undo')}<span>${esc(W.given)}</span></p>`);
  if (!T) { out.push('</article>'); return out.join(''); }
  if (T.thought) out.push(`<p class="sa-thought">${icon('sparkle')}<span>${esc(T.thought)}</span></p>`);
  if (r.tools.length) out.push(`<ul class="sa-tools">${r.tools.map((/** @type {any} */ x) => toolOf(D, x)).join('')}</ul>`);
  const stmts = Array.isArray(T.reply?.statements) ? T.reply.statements : [];
  const text = stmts.map((/** @type {any} */ x) => x?.sql ?? '').join('\n\n');
  const base = G.kind === 'repair' ? G.given : prev?.turn ? (prev.turn.reply?.statements ?? []).map((/** @type {any} */ x) => x?.sql ?? '').join('\n\n') : text;
  out.push(`<div class="sa-draft"><h6>${icon('braces')}${esc(W.draft)}</h6><pre class="sa-sql mono">${diffOf(base, text).map((l) => `<span class="dl ${l.mark}">${esc(l.text) || ' '}</span>`).join('')}</pre>${T.reply?.note ? `<p class="sa-note">${esc(T.reply.note)}</p>` : ''}</div>`);
  if (r.phase !== 'checked') { out.push(`${r.phase === 'checking' ? `<p class="sa-checking muted">${icon('hourglass')}<span>${esc(W.checkingNow)}</span></p>` : ''}</article>`); return out.join(''); }
  out.push(`<ul class="sa-checks">${r.checks.map((/** @type {any} */ c) => `<li class="ck ck-${c.state}" data-t="agent:check:${r.n}:${c.id}" title="${esc(W.checks[c.id].about)}">${icon(D.look.results.checkGlyphs[c.id] ?? 'check')}<span>${esc(W.checks[c.id].word)}</span>${pill(W.checkStates[c.state], TONES[c.state])}${c.found.length ? `<ul class="found">${c.found.map((/** @type {any} */ f) => `<li>${foundOf(D, f)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`);
  const found = r.checks.reduce((/** @type {number} */ k, /** @type {any} */ c) => k + c.found.length, 0);
  if (!r.held && more) out.push(`<p class="sa-back">${icon('undo')}<span>${esc(word(D, found === 1 ? 'sqlAgent.sentBack1' : 'sqlAgent.sentBackN', { n: found }))}</span></p>`);
  out.push('</article>');
  return out.join('');
}

/** A finding, in the harness's words; the server's own message as the server gives it. @param {any} D @param {any} f */
function foundOf(D, f) {
  const v = Object.fromEntries(Object.entries(f.values).map(([k, x]) => [k, Array.isArray(x) ? x.map((y) => y || D.surface.sqlAgent.noName).join(', ') : x]));
  if (f.key === 'server') return `<span>${esc(word(D, 'sqlAgent.found.server', { n: v.n }))}</span><pre class="mono m-err">${esc(v.msg)}</pre>`;
  return `<span>${esc(word(D, `sqlAgent.found.${f.key}`, v))}</span>`;
}

/** A tool the model asked for, as the harness answered it: a table's columns and keys from the catalog, or a probe's rows. @param {any} D @param {any} x */
function toolOf(D, x) {
  const W = D.surface.sqlAgent.tools;
  if (x.kind === 'columns') {
    const o = x.object;
    if (!o) return `<li class="tool">${icon('catalog')}<span>${esc(word(D, 'sqlAgent.tools.columns', { table: x.of }))}</span><em>${esc(x.read?.state === 'reading' ? word(D, 'platform.reading') : word(D, 'platform.refused', { command: objectRead(D, String(x.of)).id, code: x.read?.code ?? '' }))}</em></li>`;
    const keys = o.foreignKeys ?? [];
    const about = `${(o.columns ?? []).map((/** @type {any} */ c) => `${c.name} ${c.type}`).join('\n')}${keys.length ? `\n\n${keys.map((/** @type {any} */ k) => `${k.columns.join(', ')} → ${k.references} (${k.refColumns.join(', ')})`).join('\n')}` : ''}`;
    return `<li class="tool" title="${esc(about)}">${icon('catalog')}<span>${esc(word(D, 'sqlAgent.tools.columns', { table: x.of }))}</span><em>${esc(word(D, 'sqlAgent.tools.columnsN', { n: (o.columns ?? []).length, k: keys.length }))}</em></li>`;
  }
  const o = x.outcome;
  const err = o.state === 'refused' ? word(D, 'platform.refused', { command: runOf(D, 'execute'), code: o.code ?? '' }) : o.msgs.find((/** @type {any} */ m) => m.error)?.text ?? null;
  const set = o.sets[0];
  const res = o.state === 'running' ? `<em>${esc(word(D, 'platform.reading'))}</em>` : err ? `<pre class="mono m-err">${esc(err)}</pre>` : set ? `<table class="grid mini"><thead><tr>${set.columns.map((/** @type {any} */ c) => `<th>${esc(c.name || D.surface.sqlAgent.noName)}</th>`).join('')}</tr></thead><tbody>${set.rows.slice(0, 5).map((/** @type {any[]} */ row) => `<tr>${row.map((v) => `<td><code>${esc(v)}</code></td>`).join('')}</tr>`).join('')}</tbody></table><em>${esc(word(D, set.rows.length === 1 ? 'sqlAgent.tools.rows1' : 'sqlAgent.tools.rows', { n: set.rows.length }))}</em>` : '';
  return `<li class="tool probe">${icon('search')}<span>${esc(W.probe)}</span><code class="wrap">${esc(x.sql)}</code>${res}</li>`;
}
