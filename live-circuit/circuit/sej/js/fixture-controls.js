// @ts-check
// Inline authoring on the same board as the picker. A read belongs only to
// the open editor. Changing boards, runs or modes discards a late response.
import { esc } from './draw.js';
import { agentAddress, agentDrafts, evidenceDraft, fromTrace, runEvidence, scopeOf, validRun } from './fixture-drafts.js';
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
  action.insertAdjacentHTML('beforeend', `<a data-ask href="${esc(agentAddress(scope))}" title="${esc(W.review)}">${esc(W.ask)}</a>
    ${button('evidence', W.use)}${button('import', W.applyAgent)}`);
  const editor = document.createElement('div');
  editor.className = 'si-editor';
  body.append(editor);
  const ask = /** @type {HTMLAnchorElement} */ (action.querySelector('[data-ask]'));
  const extras = document.createElement('span');
  extras.className = 'si-extra';
  action.append(extras);
  /** @param {HTMLElement} el @param {string} key @param {()=>void} fn */
  const click = (el, key, fn) => { /** @type {HTMLButtonElement} */ (el.querySelector('[data-' + key + ']')).onclick = fn; };
  /** @type {AbortController | undefined} */
  let pending;
  const close = () => { pending?.abort(); editor.replaceChildren(); };
  signal.addEventListener('abort', close, { once: true });
  /** @param {string} html */
  function open(html) {
    close();
    editor.innerHTML = html + `<div class="si-actions">${button('close', W.close)}<span>${esc(W.scope)}</span></div><div role="status"></div>`;
    click(editor, 'close', close);
  }
  /** @param {string} message */
  const say = message => { /** @type {HTMLElement} */ (editor.querySelector('[role=status]')).textContent = message; };
  /** @param {()=>void} change */
  function apply(change) {
    try { change(); } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      say(Object.values(W).includes(reason) ? reason : W.invalidDraft);
    }
  }
  /** @param {any[]} rows @param {any} [replace] */
  function add(rows, replace) {
    const index = replace ? local.indexOf(replace) : local.length;
    const next = rows.map((row, i) => ({ ...row,
      label: row.evidence ? W.draftFrom + ' ' + row.evidence.id : W.agentDraft + ' ' + (index + i + 1),
      reason: row.reason || context.missing || context.notice || (!view.source ? W.draftBlocked : '') }));
    local.splice(index, replace ? 1 : 0, ...next);
    close();
    signal.removeEventListener('abort', close);
    refresh(base + index);
  }
  /** @param {string} key */
  const value = key => /** @type {HTMLTextAreaElement} */ (editor.querySelector('[data-' + key + ']')).value.trim();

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
    ask.href = agentAddress(scope, draft?.evidence?.id);
    extras.innerHTML = draft ? (draft.evidence ? button('complete', draft.given ? W.reviewDraft : W.edit) : '') + button('remove', W.remove) : '';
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

  click(action, 'evidence', () => {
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
        const data = await read('/workspace/retained-runs/' + encodeURIComponent(id), loading.signal);
        if (!currentRun()) return;
        /** @type {any} */
        let evidence;
        apply(() => { evidence = runEvidence(scope, id, data, view.examples); });
        if (!evidence) return;
        // Read only the start of the trace. If that read is unavailable, the
        // user can still supply the exact request for the retained digest.
        const page = (scope.continues || !evidence.given) &&
          await read('/workspace/runs/' + id + '/events?limit=32', loading.signal).catch(() => null);
        if (currentRun()) apply(() => review(fromTrace(scope, evidence, page)));
      } catch { if (alive() && !loading.signal.aborted && input.value.trim() === id) say(W.runFailed); }
    });
  });
}
