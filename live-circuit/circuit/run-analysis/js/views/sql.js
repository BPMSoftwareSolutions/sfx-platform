// @ts-check
/**
 * SQL Studio, the one SQL workspace's query as Run analysis opens it on the identity database, as an engineer who knows SSMS expects it: the
 * editor with line numbers over its results, on a session of its own (or one shared with another tab), its transaction state shown as the
 * database last answered it. F5 and Ctrl+E execute the selection or the whole text, Ctrl+L asks for the estimated plan, Ctrl+R hides the
 * results. Every result set in its own grid, messages in order with their lines, plans, this workspace's sessions, and each execution's own
 * text kept apart from later edits. The visual join editor and the text are one document: the diagram is drawn from the text's FROM and
 * JOINs and a change to it rewrites only the words it owns. A column that names a run opens it on its circuit. Beside the editor, the agent
 * composes a query from the person's words or repairs one the database refused (views/sqlagent.js, sql/sql-agent.js).
 *
 *   sqlView(S, D, t)          the document
 *   sqlStep(S, D, t, c)       its commands: execute (execute-estate-sql on the person's word), select, the join editor, the results' views,
 *                             the agent's asks (each round an ask-model run, on the person's one word)
 *   sqlRanStep(S, D, key)     what a run the studio admitted answered: the results' view chosen, the agent's loop carried on
 *   sqlAnsweredStep(S, D)     a read answered: the agent's loop carried on where it waited on the catalog
 *   sqlReadsOf(S, D, t)       the catalog reads the join editor and the agent need: each table it draws or a draft names
 *   executedOf(S, x)          a query tab's executions with what each returned, as an evidence package keeps them
 *
 * Adopted from the run analysis design's js/views/sql.js and the SQL half of its js/app.js as the platform's own. Its departures: the
 * design's engine (js/sql/) is not here: every execution is an execute-estate-sql run on a named session (N-08), admitted on the person's
 * word, and its answer is drawn as the database gave it; the catalog the diagram and the agent read is Object Explorer's read; the sessions
 * view lists this workspace's sessions as the database last answered them, and no lock is drawn, because no lock is read.
 */
import { icon, btn, field, word, when, pill, toneOf } from '../ui.js';
import { answerOf, inventoryRead } from '../app.js';
import { objectRead, objectOf } from './object.js';
import { agentPane, loopOf, agentStep, agentAdvance, agentTables } from './sqlagent.js';
import { execRequestOf, outcomeOf, joinsOf, verbatimOf, suggestOf, cardinalityOf, joinKindText, addJoinText } from '../../../sql/sql-studio.js';
import { iso7 } from '../time.js';
import { sha256 } from '../../../api-catalogue/js/sha256.js';
import { esc } from '../../../sej/js/draw.js';

/** Replace a tab by its id. @param {any} S @param {string} id @param {(t: any) => any} f */
const withTab = (S, id, f) => ({ ...S, tabs: S.tabs.map((/** @type {any} */ x) => (x.id === id ? f(x) : x)) });
/** The command of commands.json's catalogue a run is admitted as. @param {any} D @param {string} as */
export const runOf = (D, as) => D.commands.catalogue.runs.find((/** @type {any} */ r) => r.as === as).id;
/** The database the studio runs on: the one Object Explorer's read names. @param {any} S @param {any} D */
export function databaseOf(S, D) {
  const a = answerOf(S, inventoryRead(D).key);
  return a.state === 'ok' && a.value?.database ? a.value.database : decodeURIComponent(/\/sql\/([^/]+)\/objects/.exec(inventoryRead(D).path)?.[1] ?? '');
}
/** The name a tab's session is opened under on the database: this workspace's, and the tab that opened it. @param {any} S @param {any} t */
export const sessionName = (S, t) => `${S.boot ?? 0}.${t.session}`;
/** A tab's text as typed. @param {any} S @param {any} t */
export const textOf = (S, t) => String(S.form[`sql:${t.id}`] ?? t.text ?? '');
/** An execution's outcome, from what its run answered. @param {any} S @param {any} r */
export const ranOf = (S, r) => outcomeOf(r ? S.ran?.[r.key] : null);
/** Whether a code says the command is not published yet. @param {any} D @param {string | null | undefined} code */
const absentCode = (D, code) => !!code && D.commands.catalogue.absent.includes(code);

/** The session a tab runs on, as the database last answered it on any tab that shares it. @param {any} S @param {any} t */
export function sessionOf(S, t) {
  let best = null, at = -Infinity;
  for (const x of S.tabs) if (x.kind === 'sql' && x.session === t.session) for (const r of x.runs) {
    const ran = S.ran?.[r.key];
    const o = outcomeOf(ran);
    if (o.session && (ran?.at ?? 0) >= at) { best = o.session; at = ran?.at ?? 0; }
  }
  return best;
}

/** The catalog reads the join editor and the agent need: each table the diagram draws or suggests, and each a draft names. @param {any} S @param {any} D @param {any} t */
export function sqlReadsOf(S, D, t) {
  /** @type {string[]} */
  const names = [];
  if (t.editor === 'diagram') {
    const J = joinsOf(textOf(S, t));
    names.push(...J.map((j) => j.table));
    if (J.length) names.push(...D.surface.sql.diagram.suggest);
  }
  if (t.agent?.rounds?.length) names.push(...agentTables(S, D, t));
  return [...new Set(names.filter((n) => /^[^.\s]+\.[^.\s]+$/.test(n)))].map((n) => objectRead(D, n));
}

/** A query tab's executions with what each returned, as an evidence package keeps them. @param {any} S @param {any} x */
export function executedOf(S, x) {
  return (x.runs ?? []).flatMap((/** @type {any} */ r) => {
    const o = ranOf(S, r);
    if (o.state !== 'done' && o.state !== 'failed') return [];
    const results = o.sets.map((/** @type {any} */ s) => ({ columns: s.columns.map((/** @type {any} */ c) => c.name), rows: s.rows }));
    return [{ text: r.text, at: iso7(r.at), session: o.session?.spid ?? null, database: r.database ?? null, results, digest: `sha256:${sha256(JSON.stringify(results))}`, run: o.run }];
  });
}

/* ------------------------------------------------------------------ the step */

/** @param {any} S @param {any} D @param {any} t @param {any} c */
export function sqlStep(S, D, t, c) {
  const key = `sql:${t.id}`;
  if (c.exec) {
    const text = textOf(S, t);
    const sel = c.exec === 'selection' || (c.exec === 'auto' && t.sel) ? t.sel : null;
    const plan = c.plan === 'estimated' ? 'estimated' : t.actualPlan ? 'actual' : 'none';
    const database = databaseOf(S, D);
    const q = execRequestOf({ database, session: sessionName(S, t), text, sel, plan });
    if (!q || !database) return S;
    const n = t.runs.length + 1, rk = `sql:${t.id}:${n}`;
    const N = withTab(S, t.id, (x) => ({ ...x, runs: [...x.runs, { n, key: rk, at: S.now, text: q.run, whole: q.whole, sel, plan, offset: q.offset, database }], resultsOpen: true }));
    return { ...N, send: [...N.send, { key: rk, as: 'execute', id: runOf(D, 'execute'), request: q.request }] };
  }
  if (c.selectText !== undefined) {
    if (c.selectText === null) return withTab(S, t.id, (x) => ({ ...x, sel: null }));
    const i = textOf(S, t).indexOf(c.selectText);
    return i < 0 ? S : withTab(S, t.id, (x) => ({ ...x, sel: [i, i + c.selectText.length] }));
  }
  if (c.toggleResults) return withTab(S, t.id, (x) => ({ ...x, resultsOpen: !x.resultsOpen }));
  if (c.agentPane !== undefined || c.agentNew || c.agentAsk || c.agentRepair || c.agentUse) return agentStep(S, D, t, c);
  if (c.set) return withTab(S, t.id, (x) => ({ ...x, ...c.set }));
  if (c.joinKind) return { ...S, form: { ...S.form, [key]: joinKindText(textOf(S, t), c.joinKind.index, c.joinKind.kind) } };
  if (c.addJoin) return { ...S, form: { ...S.form, [key]: addJoinText(textOf(S, t), c.addJoin) } };
  if (c.actualPlan) return withTab(S, t.id, (x) => ({ ...x, actualPlan: !x.actualPlan }));
  if (c.resultsView) return withTab(S, t.id, (x) => ({ ...x, view: c.resultsView, resultsOpen: true }));
  if (c.snippet) return { ...S, form: { ...S.form, [key]: `${textOf(S, t)}${D.surface.sql.snippets[c.snippet] ?? ''}` } };
  if (c.format) return { ...S, form: { ...S.form, [key]: textOf(S, t).replace(new RegExp(`\\b(${D.look.results.keywords.join('|')})\\b`, 'gi'), (m) => m.toUpperCase()) } };
  return S;
}

/**
 * What a run the studio admitted answered (already kept by ranStep): an execution's results shown where it returned rows (its plan where it
 * asked for one, its messages otherwise); an agent's run carries its loop on. @param {any} S @param {any} D @param {string} key
 */
export function sqlRanStep(S, D, key) {
  let N = S;
  for (const t of S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql')) {
    const last = t.runs.at(-1);
    if (last?.key === key) {
      const o = ranOf(N, last);
      const view = last.plan === 'estimated' && o.plans.length ? 'plan' : o.sets.length ? 'results' : 'messages';
      N = withTab(N, t.id, (x) => ({ ...x, view, resultsOpen: true }));
    }
    if (t.agent?.rounds?.length) N = agentAdvance(N, D, t.id);
  }
  return N;
}
/** A read answered: each agent loop waiting on the catalog carried on. @param {any} S @param {any} D */
export function sqlAnsweredStep(S, D) {
  return S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql' && x.agent?.rounds?.length && !x.agent.end).reduce((/** @type {any} */ N, /** @type {any} */ x) => agentAdvance(N, D, x.id), S);
}

/* ------------------------------------------------------------------ the document */

/** @param {any} S @param {any} D @param {any} t */
export function sqlView(S, D, t) {
  const Q = D.surface.sql;
  const text = textOf(S, t);
  const last = t.runs.at(-1) ?? null;
  const o = ranOf(S, last);
  const sess = sessionOf(S, t);
  const edited = last && last.whole && last.text !== text;
  const shared = S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql' && x.session === t.session).length > 1;
  const inv = answerOf(S, inventoryRead(D).key);
  const out = [`<section class="sq${t.resultsOpen ? '' : ' no-results'}${t.agent?.open ? ' with-agent' : ''} split-${S.layout.split}">`];
  out.push(`<div class="sq-bar">
    <span class="sq-target">${icon('database')}<b>${esc(inv.state === 'ok' ? inv.value.name : databaseOf(S, D))}</b></span>
    <span class="sq-sess" title="${esc(Q.sessionTitle)}">${icon('link')}<code>${esc(sess ? word(D, 'sql.spid', { spid: sess.spid }) : word(D, 'status.noSession'))}</code>${sess?.login ? `<span>${esc(sess.login)}</span>` : ''}${shared ? pill(Q.shared, 'violet') : ''}</span>
    <span class="sq-tran">${icon('lock')}${sess?.tranCount ? pill(word(D, 'sql.tranOpen', { n: sess.tranCount }), 'amber') : pill(Q.noTran, 'plain')}${sess?.isolation ? `<span class="muted">${esc(sess.isolation)}</span>` : ''}</span>
    <span class="grow"></span>
    <span class="sq-opt">${icon('hourglass')}${esc(Q.timeoutNone)}</span>
    ${t.from ? btn('sql:from', { tab: t.from.tab }, `${icon('undo')}<span>${esc(word(D, 'sql.backTo', { view: t.from.title }))}</span>`, 'link') : ''}
  </div>`);
  out.push(`<div class="sq-split" style="--res:${S.layout.results}">`);
  const mode = t.editor ?? 'text';
  out.push(`<div class="sq-ed"><div class="sq-edbar"><div class="seg sm">${['text', 'diagram'].map((m) => btn(`ed:${m}`, { set: { editor: m } }, `${icon(m === 'text' ? 'braces' : 'relations')}<span>${esc(Q.editors[m])}</span>`, `seg-b${mode === m ? ' on' : ''}`, { pressed: mode === m })).join('')}</div>
    ${t.sel ? `<span class="sq-selinfo">${icon('pointer')}${esc(word(D, 'sql.selected', { n: t.sel[1] - t.sel[0] }))}${btn('sel:clear', { selectText: null }, icon('x'), 'tb icon-only sm', { title: Q.clearSel })}</span>` : ''}
    ${edited ? `<span class="sq-dirty" title="${esc(Q.editedTitle)}">${icon('pencil')}${esc(Q.edited)}</span>` : ''}
    <span class="grow"></span>
    ${btn('format', { format: true }, icon('outline'), 'tb icon-only sm', { title: Q.format, key: 'Ctrl+K Ctrl+D' })}
    ${btn('sq:agent', { agentPane: 'toggle' }, `${icon('ask')}<span>${esc(D.surface.sqlAgent.title)}</span>`, `tb sm${t.agent?.open ? ' on' : ''}`, { title: D.surface.sqlAgent.toggle, key: 'Ctrl+I', pressed: !!t.agent?.open })}
  </div>`);
  if (mode === 'diagram') out.push(diagramOf(S, D, t, text));
  else {
    const lines = text.split('\n');
    const errLine = o.msgs.find((/** @type {any} */ m) => m.error)?.line ?? null;
    out.push(`<div class="sq-code"><ol class="gutter" aria-hidden="true">${lines.map((_, i) => `<li class="${errLine === i + 1 ? 'err' : ''}">${i + 1}</li>`).join('')}</ol>${field(S, `sql:${t.id}`, { area: Math.max(12, lines.length + 2), mono: true, cls: 'sql-text', hint: Q.hint })}</div>`);
  }
  out.push('</div>');
  if (t.resultsOpen) out.push(`<div class="splitter h" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="${esc(Q.splitter)}" data-split="results" data-t="split:results"></div>${resultsOf(S, D, t)}`);
  out.push('</div>');
  if (t.agent?.open) out.push(agentPane(S, D, t));
  out.push('</section>');
  const rows = last && (o.state === 'done' || o.state === 'failed') ? o.sets.reduce((/** @type {number} */ k, /** @type {any} */ r) => k + r.rows.length, 0) : null;
  return { html: out.join(''), rows: rows == null ? null : word(D, 'sql.statusRows', { n: rows.toLocaleString('en-US') }), complete: last ? (o.state === 'done' ? true : D.surface.words[o.state] ?? o.state) : null, at: last?.at ?? S.now };
}

/** The words an execution's state is drawn with: its pill and tone. @param {any} D @param {any} o */
const stateOf = (D, o) => (o.state === 'refused' && absentCode(D, o.code) ? [D.surface.platform.absent, 'plain'] : [D.surface.words[o.state] ?? o.state, toneOf(o.state === 'done' ? 'ok' : o.state === 'running' ? 'active' : 'failed')]);

/** The results pane: each result set, the messages, the plan, this workspace's sessions, and the history. @param {any} S @param {any} D @param {any} t */
function resultsOf(S, D, t) {
  const Q = D.surface.sql;
  const last = t.runs.at(-1) ?? null;
  const o = ranOf(S, last);
  const errs = o.msgs.filter((/** @type {any} */ m) => m.error).length;
  const tabs = [['results', 'rows', word(D, 'sql.resultsN', { n: o.sets.length })], ['messages', errs ? 'alert' : 'list', word(D, 'sql.messagesN', { n: o.msgs.length })], ['plan', 'route', Q.plan], ['sessions', 'link', Q.sessions], ['history', 'history', word(D, 'sql.historyN', { n: t.runs.length })]];
  const [said, tone] = stateOf(D, o);
  const head = `<div class="sq-rtabs" role="tablist">${tabs.map(([k, g, w]) => btn(`res:${k}`, { resultsView: k }, `${icon(g)}<span>${esc(w)}</span>`, `seg-b${t.view === k ? ' on' : ''}${k === 'messages' && errs ? ' bad' : ''}`, { role: 'tab', pressed: t.view === k })).join('')}<span class="grow"></span>${last ? `<span class="sq-exec">${esc(word(D, 'sql.executed', { n: last.n, spid: o.session?.spid ?? '—' }))} ${when(D, S, last.at, { short: true })} ${pill(said, tone)}${last.whole ? '' : pill(Q.selection, 'cyan')}</span>` : ''}</div>`;
  let body = '';
  const refused = o.state === 'refused' ? `<p class="note tone-${absentCode(D, o.code) ? 'amber' : 'red'} pad">${icon(absentCode(D, o.code) ? 'hourglass' : 'alert')}<span>${esc(absentCode(D, o.code) ? word(D, 'platform.absentAbout', { command: runOf(D, 'execute'), why: D.surface.platform.why[runOf(D, 'execute')] ?? '' }) : word(D, 'platform.refused', { command: runOf(D, 'execute'), code: o.code ?? '' }))}</span></p>` : '';
  const running = o.state === 'running' && last ? `<p class="muted pad">${icon('hourglass')}<span>${esc(Q.waiting)}</span></p>` : '';
  if (t.view === 'results') body = !last ? `<p class="muted pad">${esc(Q.noRun)}</p>` : refused || running || (o.sets.length ? o.sets.map((/** @type {any} */ r, /** @type {number} */ i) => gridOf(S, D, t, r, i)).join('') : `<p class="muted pad">${esc(Q.noResults)}</p>`);
  if (t.view === 'messages') body = refused || running || `<pre class="msgs mono">${o.msgs.map((/** @type {any} */ m) => (m.error ? `<span class="m-err">${esc(word(D, 'sql.msgHeader', { number: m.number ?? 0, level: m.level ?? 16, state: m.state ?? 1, line: m.line ?? 1 }))}\n${esc(m.text)}</span>` : `<span class="m-info">${esc(m.text)}</span>`)).join('\n') || esc(Q.noMessages)}${last && o.at ? `\n\n<span class="m-info">${esc(word(D, 'sql.completionAt'))} ${esc(String(o.at).replace('T', ' '))}</span>` : ''}</pre>${errs ? `<div class="msg-acts">${btn('msg:repair', { agentRepair: true }, `${icon('ask')}<span>${esc(D.surface.sqlAgent.repairAsk)}</span>`, 'tb sm', { title: D.surface.sqlAgent.repairTitle })}</div>` : ''}`;
  if (t.view === 'plan') body = o.plans.length ? `<div class="plans">${o.plans.map((/** @type {any} */ p, /** @type {number} */ i) => `<div class="plan"><h5>${esc(word(D, 'sql.planOf', { n: p.statement ?? i + 1, kind: last?.plan === 'estimated' ? Q.estimated : Q.actual }))}</h5>${planNode(D, p, last?.plan !== 'estimated')}</div>`).join('')}</div>` : `<p class="muted pad">${esc(Q.noPlan)}</p>`;
  if (t.view === 'sessions') body = sessionsOf(S, D, t);
  if (t.view === 'history') body = `<ol class="hist">${t.runs.map((/** @type {any} */ r) => { const x = ranOf(S, r); const [w, tn] = stateOf(D, x); return `<li>${when(D, S, r.at, { short: true })} <code>${esc(word(D, 'sql.spid', { spid: x.session?.spid ?? '—' }))}</code> ${pill(w, tn)} ${r.whole ? '' : pill(Q.selection, 'cyan')}<pre class="mono">${esc(r.text)}</pre></li>`; }).reverse().join('')}</ol>`;
  return `<div class="sq-res">${head}<div class="sq-rbody">${body}</div></div>`;
}

/** One result set as a grid: every row, each column's type, any column that names a run a door to it. @param {any} S @param {any} D @param {any} t @param {any} r @param {number} i */
function gridOf(S, D, t, r, i) {
  const Q = D.surface.sql, L = D.look.results;
  const cols = r.columns.map((/** @type {any} */ c) => String(c.name).toLowerCase());
  const runCol = cols.findIndex((/** @type {string} */ c) => L.runColumns.includes(c));
  const attCol = cols.indexOf(L.attemptColumn);
  const curCol = cols.findIndex((/** @type {string} */ c) => L.cursorColumns.includes(c));
  const shown = r.rows.slice(0, L.rowsShown);
  const map = runCol >= 0 ? (attCol >= 0 ? Q.mapAttempt : curCol >= 0 ? Q.mapEvent : Q.mapRun) : null;
  return `<div class="rset"><div class="rset-h"><b>${esc(word(D, 'sql.resultN', { n: i + 1 }))}</b><span>${esc(word(D, 'sql.rowsN', { n: r.rows.length.toLocaleString('en-US') }))}</span>${map ? `<span class="map">${icon('link')}${esc(map)}</span>` : `<span class="muted">${esc(Q.noMap)}</span>`}</div>
  <div class="grid-wrap"><table class="grid sqlg"><thead><tr><th class="rn">#</th>${r.columns.map((/** @type {any} */ c) => `<th><span>${esc(c.name || Q.noName)}</span>${c.type ? `<em>${esc(c.type)}</em>` : ''}</th>`).join('')}</tr></thead><tbody>${shown.map((/** @type {any[]} */ row, /** @type {number} */ ri) => `<tr><td class="rn">${ri + 1}</td>${row.map((v, ci) => {
    const s = v == null ? 'NULL' : String(v);
    const open = ci === runCol && v != null ? btn(`open:${i}:${ri}`, { open: { kind: 'run', run: String(v), ...(curCol >= 0 && row[curCol] != null ? { cursor: Number(row[curCol]) } : {}), ...(attCol >= 0 ? { attempt: Number(row[attCol]) } : {}) } }, icon('route'), 'cf show', { title: Q.openRun }) : '';
    return `<td class="${v == null ? 'null' : typeof v === 'number' ? 'num' : ''}"><span class="mono">${esc(s.length > L.cellMax ? `${s.slice(0, L.cellMax)}…` : s)}</span>${open}</td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>${r.rows.length > shown.length ? `<p class="muted">${esc(word(D, 'sql.moreRows', { shown: shown.length, n: r.rows.length.toLocaleString('en-US') }))}</p>` : ''}${r.truncated ? `<p class="muted">${esc(Q.continued)}</p>` : ''}</div>`;
}

/** A plan operator and its children: estimated against actual rows, cost share, predicate. @param {any} D @param {any} p @param {boolean} actual */
function planNode(D, p, actual) {
  const off = actual && p.actualRows != null && p.estimatedRows > 0 ? p.actualRows / p.estimatedRows : 1;
  const warn = actual && (off > 10 || off < 0.1);
  return `<div class="pn"><div class="pn-op${warn ? ' warn' : ''}"><b>${esc(p.op)}</b>${p.logical ? `<span>${esc(p.logical)}</span>` : ''}${p.object ? `<code>${esc(p.object)}</code>` : ''}<span class="cost" style="--c:${Math.round((p.costShare ?? 0) * 100)}%"><i></i>${Math.round((p.costShare ?? 0) * 100)}%</span>
    <span class="rows">${esc(word(D, 'sql.estRows', { n: p.estimatedRows }))}${actual && p.actualRows != null ? ` · ${esc(word(D, 'sql.actRows', { n: p.actualRows }))}` : ''}</span>${p.predicate ? `<code class="pred">${esc(p.predicate)}</code>` : ''}</div>${(p.children ?? []).length ? `<div class="pn-kids">${p.children.map((/** @type {any} */ c) => planNode(D, c, actual)).join('')}</div>` : ''}</div>`;
}

/** This workspace's sessions, each as the database last answered it: its process, login, state, transaction depth and isolation. @param {any} S @param {any} D @param {any} t */
function sessionsOf(S, D, t) {
  const Q = D.surface.sql;
  const names = [...new Set(S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql').map((/** @type {any} */ x) => x.session))];
  const rows = names.map((n) => {
    const x = S.tabs.find((/** @type {any} */ y) => y.kind === 'sql' && y.session === n);
    const s = sessionOf(S, x);
    const busy = S.tabs.some((/** @type {any} */ y) => y.kind === 'sql' && y.session === n && y.runs.length && ranOf(S, y.runs.at(-1)).state === 'running');
    return `<tr class="${n === t.session ? 'on' : ''}"><td><code>${esc(s?.spid ?? '—')}</code></td><td>${esc(s?.login ?? '—')}</td><td>${esc(s?.program ?? '—')}</td><td>${pill(D.surface.words[busy ? 'running' : s ? 'done' : 'never'] ?? '', busy ? 'blue' : 'plain')}</td><td>${esc(String(s?.tranCount ?? 0))}</td><td>${esc(s?.isolation ?? '—')}</td></tr>`;
  });
  return `<div class="sess"><table class="grid"><thead><tr><th>${esc(Q.cols.spid)}</th><th>${esc(Q.cols.login)}</th><th>${esc(Q.cols.program)}</th><th>${esc(Q.cols.status)}</th><th>${esc(Q.cols.tran)}</th><th>${esc(Q.cols.isolation)}</th></tr></thead><tbody>${rows.join('')}</tbody></table><p class="muted">${icon('info')}${esc(Q.noLocksRead)}</p></div>`;
}

/** The visual join editor: the statement's tables, their columns as the catalog reads them, the joins with kind, predicate and cardinality. @param {any} S @param {any} D @param {any} t @param {string} text */
function diagramOf(S, D, t, text) {
  const Q = D.surface.sql.diagram;
  const J = joinsOf(text);
  const objOf = (/** @type {string} */ n) => objectOf(S, D, n);
  if (!J.length) return `<div class="jd empty-lens">${icon('relations')}<span>${esc(Q.none)}</span></div>`;
  const boxes = J.map((j, i) => {
    const r = objectRead(D, j.table);
    const a = answerOf(S, r.key);
    const o = a.state === 'ok' ? a.value : null;
    const cols = o?.columns?.slice(0, 9) ?? [];
    const card = i === 0 ? null : cardinalityOf(j, objOf);
    const kinds = ['inner', 'left', 'right', 'full', 'cross'].map((k) => btn(`jk:${i}:${k}`, { joinKind: { index: i, kind: k } }, esc(Q.kinds[k]), `seg-b${j.kind === k ? ' on' : ''}`, { pressed: j.kind === k })).join('');
    return `<div class="jb" data-t="table:${esc(j.alias)}">
      <div class="jb-h">${icon(o ? 'rows' : 'calc')}<b>${esc(j.table)}</b><em>${esc(j.alias)}</em></div>
      ${i ? `<div class="jb-j"><div class="seg sm">${j.kind.includes('apply') ? `<span class="seg-b on">${esc(Q.kinds[j.kind] ?? j.kind)}</span>` : kinds}</div>${j.on ? `<code>${esc(j.on)}</code>` : ''}${card ? `<span class="card">${esc(card === 'one' ? Q.toOne : Q.toMany)}</span>` : ''}</div>` : `<div class="jb-j muted">${esc(Q.root)}</div>`}
      ${o ? `<ul>${cols.map((/** @type {any} */ c) => `<li><code>${esc(c.name)}</code><em>${esc(c.type)}</em></li>`).join('')}${(o.columns?.length ?? 0) > 9 ? `<li class="muted">${esc(word(D, 'sql.diagram.more', { n: o.columns.length - 9 }))}</li>` : ''}</ul>` : /^#/.test(j.table) ? '' : `<div class="jb-absent">${absenceShort(D, a, r)}</div>`}
    </div>`;
  });
  const keep = verbatimOf(text);
  const suggest = suggestOf(J, objOf, D.surface.sql.diagram.suggest, D.look.results.joinOn);
  return `<div class="jd"><div class="jd-row">${boxes.join(`<span class="jd-arrow">${icon('arrow-right')}</span>`)}</div>
    ${keep.length ? `<p class="note tone-cyan">${icon('braces')}${esc(word(D, 'sql.diagram.verbatim', { parts: keep.map((k) => Q.partWords?.[k] ?? k).join(', ') }))}</p>` : ''}
    ${suggest.length ? `<div class="jd-add"><span>${esc(Q.add)}</span>${suggest.map((s, i) => btn(`addjoin:${i}`, { addJoin: s }, `${icon('plus')}<code>${esc(s.table)}</code><span>${esc(s.on)}</span>`, 'tb sm')).join('')}</div>` : ''}</div>`;
}
/** A table's read not answered, said in a line. @param {any} D @param {any} a @param {any} r */
const absenceShort = (D, a, r) => (a.state === 'reading' ? `<span class="muted">${icon('hourglass')}${esc(word(D, 'platform.reading'))}</span>` : `<span class="muted">${icon('alert')}${esc(word(D, 'platform.refused', { command: r.id, code: a.code ?? a.state }))}</span>`);
