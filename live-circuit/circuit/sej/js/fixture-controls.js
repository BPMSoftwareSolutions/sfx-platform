// @ts-check
// Inline authoring on the same board as the picker. A read belongs only to
// the open editor. Changing boards, runs or modes discards a late response.
import { esc } from './draw.js';
import { agentDrafts, evidenceDraft, scopeOf, validRun } from './fixture-drafts.js';
import { askForDrafts, boardExpectation, readEvidence } from './fixture-agent.js';
import W from '../data/inspect.json' with { type: 'json' };

/** @type {WeakMap<object, any[]>} */
const drafts = new WeakMap();
/** @param {any} context */
export function boardDrafts(context) {
  const key = context.pin?.version ?? context.source ?? context.doc?.source ?? context.doc;
  if (!key || typeof key !== 'object') return [];
  if (!drafts.has(key)) drafts.set(key, []);
  return /** @type {any[]} */ (drafts.get(key));
}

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
  const scope = scopeOf(view, context), base = view.examples.length - local.length;
  const action = /** @type {HTMLElement} */ (body.querySelector('.si-actions'));
  const select = action.querySelector('select');
  const current = () => local[(select?.selectedIndex ?? -1) - base];
  action.insertAdjacentHTML('beforeend', `<button type="button" data-ask title="${esc(context.author?.words.about ?? W.review)}">${esc(W.ask)}</button>
    ${context.author ? '' : button('evidence', W.use)}${button('import', W.applyAgent)}`);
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
  const close = () => { pending?.abort(); ask.disabled = false; editor.replaceChildren(); };
  signal.addEventListener('abort', close, { once: true });
  /** @param {string} html */
  function open(html) {
    close();
    editor.innerHTML = html + `<div class="si-actions">${button('close', W.close)}<span>${esc(W.scope)}</span></div><div role="status"></div>`;
    click(editor, 'close', close);
  }
  /** @param {string} message */
  const say = message => { /** @type {HTMLElement} */ (editor.querySelector('[role=status]')).textContent = message; };
  /** @param {unknown} error @param {string} fallback */
  const reason = (error, fallback) => error instanceof Error && Object.values(W).includes(error.message) ? error.message : fallback;
  /** @param {()=>void} change */
  function apply(change) {
    try { change(); } catch (error) { say(reason(error, W.invalidDraft)); }
  }
  /** @param {any[]} rows @param {any} [replace] @param {string} [note] @param {string} [conversation] @param {string | null} [run] */
  function add(rows, replace, note, conversation, run) {
    const index = replace ? local.indexOf(replace) : local.length;
    const next = rows.map((row, i) => ({ ...row,
      label: row.evidence ? W.draftFrom + ' ' + row.evidence.id : W.agentDraft + ' ' + (index + i + 1),
      note, conversation, run,
      reason: scope.recorded && !view.source ? (row.given ? W.recordedOnly : W.recordedInput) :
        row.reason || context.missing || context.notice || (!view.source ? W.draftBlocked : '') }));
    local.splice(index, replace ? 1 : 0, ...next);
    close();
    signal.removeEventListener('abort', close);
    refresh(base + index);
  }
  /** @param {string} key */
  const value = key => /** @type {HTMLTextAreaElement} */ (editor.querySelector('[data-' + key + ']')).value.trim();

  /** @param {HTMLElement} host @param {string} [id] */
  function link(host, id) {
    if (!validRun(id)) return;
    const a = document.createElement('a');
    a.href = '/circuit/agent?conversation=' + encodeURIComponent(String(id));
    a.textContent = W.openAgent;
    host.append(' ', a);
  }

  /** The run that answered, to open beside the board. @param {HTMLElement} host @param {string | null} [id] */
  function ran(host, id) {
    if (!id || !validRun(id)) return;
    const a = document.createElement('a');
    a.href = '/circuit/run-analysis?run=' + encodeURIComponent(id);
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = context.author.words.run;
    host.append(' ', a);
  }

  /** A circuit that stands only on this page: whoever draws it asks for its fixture, with what it knows of it. */
  async function askAuthor() {
    open('');
    const request = pending = new AbortController(), alive = () => !signal.aborted && !request.signal.aborted && editor.isConnected;
    ask.disabled = true;
    try {
      const result = await context.author.draft(view, scope, { current: alive, say: (/** @type {string} */ words) => { if (alive()) say(words); } }).catch(() => ({ error: context.author.words.unanswered }));
      if (!alive()) return;
      if (result.drafts?.length) add(result.drafts, undefined, context.author.words.ready, undefined, result.run);
      else { say(result.error ?? context.author.words.unanswered); ran(editor, result.run); }
    } finally { if (alive()) ask.disabled = false; }
  }

  ask.onclick = async () => {
    if (ask.disabled || signal.aborted) return;
    if (context.author) return void askAuthor();
    const selected = current();
    const detail = { capability: scope.capability, nested: scope.nested, runId: null };
    body.dispatchEvent(new CustomEvent('sej-fixture-request', { bubbles: true, detail }));
    if (signal.aborted || !body.isConnected) return;
    const id = selected?.evidence?.id ?? scope.recorded?.runId ?? detail.runId ??
      (location.pathname === '/circuit/explorer' && !scope.nested ? new URL(location.href).searchParams.get('run') : null);
    const runId = validRun(id) ? id : undefined;
    open('');
    const request = pending = new AbortController();
    const alive = () => !signal.aborted && !request.signal.aborted && editor.isConnected;
    ask.disabled = true;
    say(W.asking);
    try {
      // Prepare a draft from the actual run while the agent works. A refusal
      // never becomes an agent answer or a successful verification.
      const capture = boardExpectation(view, scope, runId, path => read(path, request.signal))
        .then(draft => ({ draft, error: '' }), error => ({ draft: null, error: reason(error, W.runFailed) }));
      say(W.agentSent);
      const result = await askForDrafts(view, scope, runId, request.signal, capture).catch(error => ({ error }));
      if (!alive()) return;
      const conversation = 'conversation' in result ? result.conversation : undefined;
      if ('drafts' in result && result.drafts?.length) {
        const prior = scope.recorded ? local.find(f => f.evidence?.id === runId) : undefined;
        add(result.drafts, prior, scope.recorded ? W.runReady : W.agentReady, conversation);
        return;
      }
      const failure = 'error' in result ? result.error : null;
      const why = reason(failure, W.agentFailed);
      const captured = await capture;
      if (!alive()) return;
      const prior = captured.draft && local.find(f => f.evidence?.id === captured.draft.evidence.id);
      if (captured.draft && !prior) add([captured.draft], undefined, (captured.draft.given ? W.runReady : W.expectationReady) + ' ' + why, conversation);
      else { say([why, prior ? W.duplicate : captured.error].filter(Boolean).join(' ')); link(editor, conversation); }
    } finally { if (alive()) ask.disabled = false; }
  };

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
    if (draft?.conversation) link(extras, draft.conversation);
    if (draft?.run) ran(extras, draft.run);
    if (draft?.evidence) click(extras, 'complete', () => review(draft.evidence, draft));
    if (draft) click(extras, 'remove', () => {
      close();
      signal.removeEventListener('abort', close);
      local.splice(local.indexOf(draft), 1);
      refresh(-1);
    });
  }
  select?.addEventListener('change', controls);
  select?.addEventListener('sej-select', controls);
  controls();

  if (!context.author) click(action, 'evidence', () => {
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
