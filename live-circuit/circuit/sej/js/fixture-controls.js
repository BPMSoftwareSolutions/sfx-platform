// @ts-check
// Inline authoring on the same board as the picker. A read belongs only to
// the open editor. Changing boards, runs or modes discards a late response.
// An ask belongs to the circuit: a page that draws its board again neither
// stops it nor loses what it brings. Only the person's Close does.
import { esc } from './draw.js';
import { agentDrafts, evidenceDraft, scopeOf, validRun } from './fixture-drafts.js';
import { boardExpectation, readEvidence } from './fixture-agent.js';
import { draftFixtures } from './fixture-author.js';
import { askModel } from './ask-model.js';
import { inspectionOf } from './inspection.js';
import { fill } from './model.js';
import W from '../data/inspect.json' with { type: 'json' };

/** @typedef {{ drafts: any[], ask: any }} Board */
/** @type {WeakMap<object, Board>} */
const byObject = new WeakMap();
/** @type {Map<string, Board>} */
const byRevision = new Map();
/** What a board keeps, by the declaration it draws: its revision where it has one, so that reading it again keeps its drafts.
 * @param {any} context @returns {Board} */
function boardOf(context) {
  const { pin, doc, recorded, source } = context;
  const revision = recorded ? [recorded.scenarioId, 'run', recorded.runId] : pin?.version?.definitionDigest ?
    [pin.identity?.capabilityId, pin.version.id, pin.version.definitionDigest] : context.wire && doc?.source?.definition ? [doc.id, doc.source.definition] : null;
  const held = /** @type {any} */ (revision ? byRevision : byObject), key = revision ? revision.join('@') : source ?? doc?.source ?? doc;
  if (!key) return { drafts: [], ask: null };
  if (!held.has(key)) held.set(key, { drafts: [], ask: null });
  return held.get(key);
}
/** @param {any} context @returns {any[]} */
export const boardDrafts = context => boardOf(context).drafts;

/** @param {string} text */
function json(text) {
  try { return JSON.parse(text); } catch { throw Error(W.malformed); }
}

/** @param {string} path @param {AbortSignal} signal */
async function read(path, signal) {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal });
  if (!response.ok) throw Error(W.runFailed);
  return response.json();
}

/** @param {string} key @param {string} label */
const button = (key, label) => `<button type="button" data-${key}>${esc(label)}</button>`;
/** @param {string} mode @param {string} label */
const field = (mode, label) => `<label>${esc(label)}<textarea rows="2" data-${mode} spellcheck="false" autocomplete="off"></textarea></label>`;

/** @param {HTMLElement} body @param {any} view @param {any} context @param {AbortSignal} signal
 * @param {any[]} local @param {(i:number)=>void} refresh */
export function authorFixtures(body, view, context, signal, local, refresh) {
  const scope = scopeOf(view, context), base = view.examples.length - local.length, held = boardOf(context), A = W.author;
  const action = /** @type {HTMLElement} */ (body.querySelector('.si-actions'));
  const select = action.querySelector('select');
  const current = () => local[(select?.selectedIndex ?? -1) - base];
  action.insertAdjacentHTML('beforeend', `<button type="button" data-ask title="${esc(A.about)}">${esc(W.ask)}</button>
    ${context.reading ? '' : button('evidence', W.use)}${button('import', W.applyAgent)}`);
  const editor = document.createElement('div');
  editor.className = 'si-editor';
  body.append(editor);
  const ask = /** @type {HTMLButtonElement} */ (action.querySelector('[data-ask]'));
  const extras = document.createElement('span');
  extras.className = 'si-extra';
  action.append(extras);
  /** @param {HTMLElement} el @param {string} key @param {()=>void} fn */
  const click = (el, key, fn) => { /** @type {HTMLButtonElement} */ (el.querySelector('[data-' + key + ']')).onclick = fn; };
  /** @type {AbortController | undefined} */
  let pending;
  const close = () => { pending?.abort(); editor.replaceChildren(); };
  // The board is drawn again, or closed: an ask goes on, and tells whichever toolbar is open on its circuit next.
  const leave = () => { if (held.ask?.tell === told) held.ask.tell = null; close(); };
  signal.addEventListener('abort', leave, { once: true });
  /** @param {string} html */
  function open(html) {
    close();
    editor.innerHTML = html + `<div class="si-actions">${button('close', W.close)}<span>${esc(W.scope)}</span></div><div role="status"></div>`;
    click(editor, 'close', () => { if (held.ask) { held.ask.stop.abort(); held.ask = null; ask.disabled = false; } close(); });
  }
  /** @param {string} message */
  const say = message => { /** @type {HTMLElement} */ (editor.querySelector('[role=status]')).textContent = message; };
  /** @param {unknown} error @param {string} fallback */
  const reason = (error, fallback) => error instanceof Error && Object.values(W).includes(error.message) ? error.message : fallback;
  /** @param {()=>void} change */
  function apply(change) {
    try { change(); } catch (error) { say(reason(error, W.invalidDraft)); }
  }
  /** The drafts as the board keeps them. @param {any[]} rows @param {number} index @param {any} now the board's context @param {string} [note] @param {string | null} [run] */
  const labelled = (rows, index, now, note, run) => rows.map((row, i) => ({ ...row,
    label: row.evidence ? W.draftFrom + ' ' + row.evidence.id : W.agentDraft + ' ' + (index + i + 1),
    note: [note, row.passes && fill(A.passes, { step: row.passes })].filter(Boolean).join(' '), run,
    reason: now.recorded && !now.source && !view.source ? (row.given ? W.recordedOnly : W.recordedInput) :
      row.reason || now.missing || now.notice || (!now.source && !view.source ? W.draftBlocked : '') }));
  /** @param {any[]} rows @param {any} [replace] @param {string} [note] */
  function add(rows, replace, note) {
    const index = replace ? local.indexOf(replace) : local.length;
    local.splice(index, replace ? 1 : 0, ...labelled(rows, index, context, note));
    shown(base + index);
  }
  /** @param {number} index @param {any} [next] the board's context, where asking read more of it */
  function shown(index, next) {
    close();
    signal.removeEventListener('abort', leave);
    if (held.ask?.tell === told) held.ask.tell = null;
    refresh(index, next);
  }
  /** @param {string} key */
  const value = key => /** @type {HTMLTextAreaElement} */ (editor.querySelector('[data-' + key + ']')).value.trim();

  /** The run that answered, to open beside the board. @param {HTMLElement} host @param {string | null} [id] */
  function ran(host, id) {
    if (!id || !validRun(id)) return;
    const a = document.createElement('a');
    a.href = '/circuit/run-analysis?run=' + encodeURIComponent(id);
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = A.run;
    host.append(' ', a);
  }

  /** What an ask tells the toolbar that is open on its circuit. @param {any} job */
  const told = (job) => {
    if (signal.aborted || !editor.isConnected) return;
    if (job.next && !job.error) return shown(job.next.index, job.next.context);
    if (!editor.querySelector('[role=status]')) open('');
    ask.disabled = !job.error;
    say(job.error ?? job.said);
    if (job.error) ran(editor, job.run);
  };
  // One asked for before this board was drawn again: where it stands, or what came of it.
  if (held.ask) { held.ask.tell = told; queueMicrotask(() => held.ask && told(held.ask)); }

  ask.onclick = () => {
    if (ask.disabled || signal.aborted) return;
    // The run the board holds, named before the question, itself a run, can take its place on a live board.
    const detail = { capability: scope.capability, nested: scope.nested, runId: null };
    body.dispatchEvent(new CustomEvent('sej-fixture-request', { bubbles: true, detail }));
    const id = current()?.evidence?.id ?? scope.recorded?.runId ?? detail.runId, stop = new AbortController();
    const job = held.ask = /** @type {any} */ ({ said: context.declare ? A.declaring : '', stop, tell: told, error: null, run: null, next: null });
    open('');
    told(job);
    void work(job, validRun(id) ? id : undefined);
  };

  /** One ask, from the circuit to its draft. @param {any} job @param {string | undefined} runId */
  async function work(job, runId) {
    const reads = (/** @type {string} */ path) => read(path, job.stop.signal), over = () => job.stop.signal.aborted;
    const say = (/** @type {string} */ words) => { job.said = words; job.tell?.(job); };
    // A circuit opened from a run holds what the run did. Its steps are its declaration's, read only now that they are needed.
    let now = context, on = view;
    if (!on.source && context.declare) {
      const declared = await context.declare(reads, job.stop.signal).catch(() => null);
      if (over()) return;
      if (declared) { now = declared; on = inspectionOf(now); }
    }
    const inner = scopeOf(on, now);
    const result = /** @type {any} */ (!on.source ? { error: now.missing || now.notice || A.undeclared } : await draftFixtures({ view: on, scope: inner, context: now, ask: admission => askModel(admission, job.stop.signal), current: () => !over(), say })
      .catch(() => ({ error: A.unanswered })));
    if (over()) return;
    // Where there is nothing to draft from, or no draft came, what a real run returned is still an expectation worth keeping.
    let { drafts, error = A.unanswered, run } = result, note = A.ready;
    if (!drafts?.length && !now.reading) {
      const captured = await boardExpectation(on, inner, runId, reads).catch(() => null);
      if (over()) return;
      if (captured && !held.drafts.some(f => f.evidence?.id === captured.evidence.id)) { drafts = [captured]; note = [error, captured.given ? W.runReady : W.expectationReady].join(' '); }
    }
    if (drafts?.length) {
      const index = held.drafts.length;
      held.drafts.push(...labelled(drafts, index, now, note, run));
      held.ask = null;
      job.next = { index: inspectionOf(now).examples.length + index, context: now };
    } else { Object.assign(job, { error, run }); }
    job.tell?.(job);
  }

  click(action, 'import', () => {
    open(field('proposal', W.paste) + button('add', W.add));
    editor.querySelector('textarea')?.focus();
    click(editor, 'add', () => apply(() => add(agentDrafts(view, scope, json(value('proposal'))))));
  });

  /** @param {any} evidence @param {any} [replace] */
  function review(evidence, replace) {
    const { id, given, variants, response, digest } = evidence;
    const tokens = [response?.status, response?.code].filter(v => typeof v === 'string' && /^[A-Z][A-Z0-9_]*$/.test(v));
    open(`<div><strong>${esc(W.recorded)}</strong> ${esc([id, ...tokens].join(' · '))}</div>
      <div>${esc(scope.continues ? W.intermediate : W.expectation)}</div>
      ${Object.keys(evidence.answers ?? {}).length ? `<div>${esc(W.captured)} ${esc(Object.keys(evidence.answers).join(', '))}</div>` : ''}
      <label>${esc(W.expectedOutcome)} <select data-outcome>${variants.map((/** @type {any} */ v) =>
        `<option>${esc(v.id)}</option>`).join('')}</select></label>
      <div>${esc(given ? W.matched : W.pending)} <code>${esc(digest)}</code></div>
      ${given ? '' : field('input', W.input)}
      ${view.source?.steps?.some((/** @type {any} */ s) => (s.provider || s.runs || s.statement) &&
        !Object.hasOwn(evidence.answers ?? {}, s.name)) ? field('answers', W.answers) : ''}
      ${button('apply', W.addData)}`);
    if (replace) {
      /** @type {HTMLSelectElement} */ (editor.querySelector('select')).value = replace.expect.outcome;
    }
    click(editor, 'apply', () => apply(() => {
      const input = !given && value('input') ? json(value('input')) : undefined;
      const answers = editor.querySelector('[data-answers]') && value('answers') ? json(value('answers')) : replace?.answers;
      add([evidenceDraft(view, scope, evidence, value('outcome'), input, answers)], replace);
    }));
  }
  function controls() {
    close();
    const draft = current();
    extras.innerHTML = draft ? (draft.evidence ? button('complete', draft.given ? W.reviewDraft : W.edit) : '') + button('remove', W.remove) : '';
    if (draft?.note) extras.append(' ',draft.note);
    if (draft?.run) ran(extras, draft.run);
    if (draft?.evidence) click(extras, 'complete', () => review(draft.evidence, draft));
    if (draft) click(extras, 'remove', () => {
      local.splice(local.indexOf(draft), 1);
      shown(-1);
    });
  }
  select?.addEventListener('change', controls);
  select?.addEventListener('sej-select', controls);
  controls();

  if (!context.reading) click(action, 'evidence', () => {
    if (scope.nested) { open(''); say(W.rootOnly); return; }
    open(`<div class="si-actions"><select aria-label="${esc(W.runs)}" disabled><option value="">${esc(W.choose)}</option></select>
      <input aria-label="${esc(W.runId)}" placeholder="${esc(W.runId)}" autocomplete="off" spellcheck="false">
      ${button('load', W.load)}</div>`);
    const list = /** @type {HTMLSelectElement} */ (editor.querySelector('select'));
    const input = /** @type {HTMLInputElement} */ (editor.querySelector('input'));
    const run = new URL(location.href).searchParams.get('run');
    if (run && validRun(run)) input.value = run;
    const alive = () => !signal.aborted && input.isConnected && editor.contains(input);
    const listing = pending = new AbortController();
    say(W.waiting);
    const query = new URLSearchParams({ capabilityId: scope.capability, limit: '30' });
    void read('/workspace/retained-runs?' + query, listing.signal).then(data => {
      if (!alive() || listing.signal.aborted) return;
      if (data?.status !== 'READ' || data.contractId !== 'retained-run-list.v1' || !Array.isArray(data.runs)) throw Error();
      for (const row of data.runs) {
        if (row.capabilityId !== scope.capability || scope.namespace && row.namespaceId !== scope.namespace || !validRun(row.runId)) continue;
        const option = new Option([row.completedAt ?? row.admittedAt, row.state, row.runId].join(' · '), row.runId);
        option.selected = input.value === row.runId;
        list.add(option);
      }
      list.disabled = list.length < 2;
      say(list.disabled ? W.empty : '');
    }).catch(() => { if (alive() && !listing.signal.aborted) say(W.listFailed); });
    list.onchange = () => { input.value = list.value; say(''); };
    input.oninput = () => { list.selectedIndex = 0; say(''); };
    click(editor, 'load', async () => {
      const id = input.value.trim();
      if (!validRun(id)) { say(W.invalidRun); return; }
      if (local.some(f => f.evidence?.id === id)) { say(W.duplicate); return; }
      pending?.abort();
      const loading = pending = new AbortController();
      say(W.waiting);
      try {
        const currentRun = () => alive() && !loading.signal.aborted && input.value.trim() === id;
        const evidence = await readEvidence(view, scope, id, path => read(path, loading.signal));
        if (currentRun()) review(evidence);
      } catch (error) { if (alive() && !loading.signal.aborted && input.value.trim() === id) say(reason(error, W.runFailed)); }
    });
  });
}
