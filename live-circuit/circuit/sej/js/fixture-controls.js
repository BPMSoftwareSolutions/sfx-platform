// @ts-check
// Inline authoring on the same board as the picker. A read belongs only to
// the open editor. Changing boards, runs or modes discards a late response.
// An ask belongs to the circuit: a page that draws its board again neither
// stops it nor loses what it brings. Only the person's Close does.
import { esc } from './draw.js';
import { agentDrafts, evidenceDraft, parseEvidence, scopeOf, validRun } from './fixture-drafts.js';
import { boardExpectation, readEvidence } from './fixture-agent.js';
import { differsAt, draftFixtures } from './fixture-author.js';
import { fixtureFromRun } from './from-run.js';
import { estateFixtures, runEvents } from './estate-fixtures.js';
import { savedFixtures as store } from './fixture-store.js';
import { declarationsOf, fixtureCircuits, matchDrawing } from './fixture-circuits.js';
import { fixtureReader, recordOf, revisionOf } from './fixture-records.js';
import { fromStructure, fromWritten } from './from-structure.js';
import { targetQuestion, targetsChosen } from './choose.js';
import { retainedRows } from '../../estate-runs.mjs';
import { askModel } from './ask-model.js';
import { inspectionOf, loadSaved, playFixture, verifyFixture } from './inspection.js';
import { followRun, showAsks } from './fixture-watch.js';
import { fill } from './model.js';
import W from '../data/inspect.json' with { type: 'json' };

/** @typedef {{ drafts: any[], ask: any, declared?: any, selected?: any, selectedRun?: string, key:string, restoreFailed?:boolean }} Board */
/** @type {WeakMap<object, Board>} */
const byObject = new WeakMap();
/** @type {Map<string, Board>} */
const byRevision = new Map();
/** What a board keeps, by the declaration it draws: its revision where it has one, so that reading it again keeps its drafts.
 * @param {any} context @returns {Board} */
function boardOf(context) {
  if (context.held) return context.held;
  const { pin, doc, recorded, source } = context;
  const revision = recorded || pin?.version?.definitionDigest || (context.wire && doc?.source?.definition);
  const held = /** @type {any} */ (revision ? byRevision : byObject), key = revision ? revisionOf(context) : source ?? doc?.source ?? doc;
  if (!key) return { drafts: [], ask: null, key: revisionOf(context) };
  if (!held.has(key)) held.set(key, { drafts: [], ask: null, key: revision ? key : revisionOf(context) });
  return held.get(key);
}
/** @param {any} context @returns {any[]} */
export const boardDrafts = context => boardOf(context).drafts;
/** @param {any} context */
export function boardSelection(context) {
  const board = boardOf(context), run = context.estate?.runId;
  if (context.fixtureId) return board.drafts.find(d => d.recordId === context.fixtureId);
  // A revision can hold drafts from several runs. On first opening a run,
  // prefer its own occurrence. Preserve the person's choice on a redraw.
  if (run && (board.selectedRun !== run || !board.selected)) {
    const origin = (/** @type {any} */ d) => d.evidence?.id ?? d.reference?.id ?? d.fromRun;
    const draft = board.drafts.find(d => origin(d) === run);
    if (draft) return draft;
    // No occurrence for this run yet. Never auto-load another run or
    // attribute its capture warning to the run that just opened.
    if (board.drafts.some(origin)) return board.drafts.find(d => !origin(d)) ?? null;
  }
  return board.selected;
}

/** @param {any} evidence */
const labelOf = evidence => evidence.cursor ?
  fill(W.event, evidence) + ' · ' + W.draftFrom + ' ' + evidence.id.slice(0, 8) : W.draftFrom + ' ' + evidence.id;

/** A record of the original execution, separate from the fixture verdict.
 * @param {any[]} recorded */
export function recordedSummary(recorded) {
  if (!recorded.length) return '';
  const summary = fill(W.recordedRun, { outcome: recorded[0].outcome ?? W.none, children: recorded.length - 1,
    failed: recorded.filter(r => r.failed).length });
  const visits = recorded.flatMap(r => r.visits ?? []);
  const counts = visits.length ? fill(W.captureCounts, { visits: visits.length,
    skipped: visits.filter(v => v.issue).length, references: recorded.reduce((n, r) => n + (r.references?.length ?? 0), 0) }) : '';
  const items = recorded.map(r => {
    const issues = (r.visits ?? []).filter((/** @type {any} */ v) => v.issue)
      .map((/** @type {any} */ v) => `<li>${esc(fill(W.skippedVisit, v))}</li>`).join('');
    const refs = (r.references ?? []).map((/** @type {any} */ v) => `<li>${esc(fill(W.recordedReference, v))}</li>`).join('');
    return `<li>${esc(r.capability)} · ${esc(fill(W.event, r))} · ${esc(r.outcome ?? W.none)}${r.failed ? ' · ' + esc(W.recordedFailure) : ''}
      ${issues ? '<ul>' + issues + '</ul>' : ''}${refs ? '<details><summary>' + esc(fill(W.referenceCount, { n: r.references.length })) +
        '</summary><ul>' + refs + '</ul></details>' : ''}</li>`;
  });
  const hint = recorded[0].missingCapture ? `<div role="status">${esc(W.missingCapture)}</div>` : '';
  return `<details class="si-recorded"><summary>${esc(summary)}</summary>${esc(counts)}<ol>${items.join('')}</ol></details>${hint}`;
}

/** Derive the list from this run's current drafts, including restored
 * occurrences. Editing or deleting a draft changes the count immediately.
 * @param {any[]} boards @param {string} id */
export function draftSummary(boards, id) {
  const drafts = [...new Set(boards.flatMap(boardDrafts))].filter(d => d.evidence?.id === id && d.evidence.cursor);
  const missing = drafts.filter(d => d.reason || d.gap);
  const summary = esc(fill(W.estateAdded, { drafts: drafts.length, pending: missing.length }));
  if (!missing.length) return summary;
  const items = missing.map(d => `<li><b>${esc(d.evidence.scenario)}</b> · ${esc(fill(W.event, d.evidence))} · ${esc(d.reason || d.gap)}</li>`);
  return `<details class="si-recorded"><summary>${summary} · ${esc(W.whyIncomplete)}</summary><ol>${items.join('')}</ol></details>`;
}

/** A draft can be completed in place. Only a mandatory call needs an
 * answer before running. The kernel decides conditional calls.
 * @param {any} row @param {any} context @param {any} [circuit] */
export function estateDraft(row, context, circuit) {
  const first = circuit?.phases[0], answers = { ...row.answers, ...first?.answers };
  const required = context.source.steps.filter((/** @type {any} */ s) => s.bound && !s.bound.when);
  const missing = required.filter((/** @type {any} */ s) => !first?.children[s.name] && !Object.hasOwn(answers, s.name))
    .map((/** @type {any} */ s) => s.name);
  const reason = row.reason || context.missing || circuit?.reason || (missing.length ? fill(W.needAnswers, { steps: missing.join(', ') }) : '');
  if (!circuit) return { ...row, label: labelOf(row.evidence), reason };
  const expect = { outcome: circuit.outcome, response: circuit.expected?.payload };
  const opening = !row.evidence.wholeOnly && required.every((/** @type {any} */ s) => Object.hasOwn(row.answers, s.name)) ? row : null;
  return { ...row, label: W.whole + ' · ' + labelOf(row.evidence), expect, circuit, opening, answers,
    reason: reason || (!circuit.expected ? W.noResponse : ''), gap: gapOf(circuit, answers) };
}

/** @param {any} circuit @param {any} [answers] @returns {string} */
function gapOf(circuit, answers) {
  if (circuit.reason) return circuit.reason;
  for (const [index, phase] of circuit.phases.entries()) {
    if (phase.reason) return phase.reason;
    for (const step of phase.source.steps) {
      const children = phase.children[step.name];
      if (children) {
        for (const child of children) {
          const gap = gapOf(child);
          if (gap) return gap;
        }
      } else if (step.bound && !step.bound.when) {
        if (step.bound.names || step.calls) return W.childMissing;
        if (!Object.hasOwn(index === 0 && answers ? answers : phase.answers, step.name))
          return fill(phase.references.includes(step.name) ? W.digestOnly : W.noAnswer, { step: phase.scenario + ' / ' + step.name });
      }
    }
  }
  return circuit.expected ? '' : W.noResponse;
}

/** @param {any} item */
function alreadyAdded({ board, draft }) {
  const e = draft.evidence;
  return boardDrafts(board).some(f => {
    const saved = f.evidence ?? f.reference;
    return saved?.id === e.id && (saved.rootExecutionId === e.rootExecutionId && saved.cellExecutionId === e.cellExecutionId ||
      e.admission && !saved.rootExecutionId && saved.digest === e.digest);
  });
}

/** Review is read-only. Apply once per run, invocation and scenario
 * occurrence, including when the same capability was invoked repeatedly.
 * @param {any[]} rows */
export function applyEstateFixtures(rows, addedDrafts = /** @type {any[]} */ ([])) {
  const added = new Map();
  for (const item of rows) {
    if (!item.draft || alreadyAdded(item)) continue;
    const held = boardOf(item.board), draft = estateDraft(item.draft, item.context, item.circuit);
    if (!added.has(held)) added.set(held, held.selected = draft);
    held.drafts.push(draft);
    addedDrafts.push({ held, draft });
  }
  return added;
}
/** The declaration a board found, kept with it: a redraw holds it, and its drafts stay this board's. @param {any} context @param {any} declared */
export function declaredOn(context, declared) {
  const held = boardOf(context);
  return (held.declared = { ...declared, held });
}
/**
 * The declaration of a circuit whose board holds its steps but not what each does, as a fixture asks for it: the one its board already
 * found, else read now through its lookup (context.declare) and kept with the board. Null where none matches.
 * @param {any} context @param {AbortSignal} signal
 */
export async function declaredContext(context, signal) {
  const held = boardContext(context);
  if (held !== context) return held;
  if (!context.declare) return null;
  const declared = await context.declare((/** @type {string} */ path) => read(path, signal), signal).catch(() => null);
  return declared && !signal.aborted ? declaredOn(context, declared) : null;
}
/** @param {any} context */
export function boardContext(context) {
  const held = boardOf(context);
  return held.declared && !context.source && !context.pin ? { ...held.declared, held } : context;
}

/** @param {string} text */
function json(text) {
  try { return JSON.parse(text); } catch { throw Error(W.malformed); }
}

/** @param {string} path @param {AbortSignal} signal */
async function read(path, signal) {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Object.assign(Error(W.runFailed), { status: response.status, code: body?.error ?? body?.code ?? null });
  }
  return path.startsWith('/workspace/retained-runs/') ? parseEvidence(await response.text()) : response.json();
}

const fetchSaved = (/** @type {string} */ path) => read(path, AbortSignal.timeout(60000));
const project = fixtureCircuits(fetchSaved);
/** @param {any} context */
export async function prepareDrawing(context) {
  const boards = context.estate?.boards ?? [context];
  if (!context.onFixture || !boards.every((/** @type {any} */ b) => b.pin) || declarationsOf(context.pin?.identity)) return;
  const addresses = boards.map((/** @type {any} */ b) => ({
    capability: b.pin.identity.capabilityId, scenario: b.pin.version.id, namespace: b.pin.identity.namespaceId,
  }));
  const decks = await project(addresses);
  decks?.forEach((deck, index) => matchDrawing(boards[index].pin, deck));
}
/** Only the two reads for the requested occurrence can start before its drawing arrives.
 * Hand the answers off once to the normal evidence validation path. */
const ahead = /** @type {Map<string,Promise<any>>} */ (new Map());
const restore = fixtureReader(path => {
  const early = ahead.get(path);
  ahead.delete(path);
  return early ?? fetchSaved(path);
}, estateFixtures, project);

/** @param {{capability:string, scenario?:string|null, namespace?:string|null}} selection
 * @param {string|null} fixtureId */
export async function fixtureDeck(selection, fixtureId) {
  const matches = (/** @type {any} */ a) => a.capability === selection.capability &&
    a.scenario === selection.scenario && a.namespace === selection.namespace;
  const rows = await store.load().catch(() => []);
  const row = rows.findLast(r => (!fixtureId || fixtureId === r.id) && r.evidence?.cursor && validRun(r.evidence.id) &&
    r.origin?.boards?.some((/** @type {any} */ a) => a.revision === r.board && matches(a)));
  const addresses = row?.origin.boards ?? [selection];
  if (row) {
    const id = row.evidence.id;
    for (const path of ['/workspace/retained-runs/' + id, '/workspace/runs/' + id + '/events?after=0']) {
      const early = fetchSaved(path);
      ahead.set(path, early);
      early.catch(() => ahead.delete(path));
    }
  }
  const decks = await project(addresses);
  return decks?.[addresses.findIndex(matches)] ?? null;
}

/** Restore all the boards on this drawing. A redraw or a switch of selection
 * can overlap the same read. Check membership again after every await.
 * @param {any} context @param {AbortSignal} signal
 * @param {typeof store} [storage] @param {typeof restore} [readDraft] */
export async function restoreFixtures(context, signal, storage = store, readDraft = restore) {
  const held = boardOf(context), mounted = context.estate?.boards ?? [context];
  const targets = new Map(mounted.map((/** @type {any} */ b) => [boardOf(b).key, b]));
  targets.set(held.key, context);
  try {
    const rows = await storage.load();
    if (signal.aborted) return;
    const matching = rows.filter(r => targets.has(r.board));
    const preferred = context.fixtureId ?? matching.at(-1)?.id;
    const loaded = await Promise.allSettled(matching.map(async row => {
      const board = targets.get(row.board), owner = boardOf(board);
      const run = context.estate?.runId;
      const wanted = run ? (row.evidence?.id ?? row.fromRun) === run : row.id === preferred;
      const existing = owner.drafts.find(d => d.recordId === row.id);
      if (existing) {
        if (wanted && existing.loadFixture) await loadSaved(existing);
        return;
      }
      // Both screens list all saved records. Only the selected run is on
      // the critical path. No placeholder can pass, run, or be edited.
      if ((context.fixtureTrace || context.onFixture) && !wanted && (row.evidence || row.fromRun)) {
        const label = row.evidence ? labelOf(row.evidence) : row.label;
        const draft = { recordId: row.id, label, reason: W.reading, reference: row.evidence, fromRun: row.fromRun,
          expect: { outcome: row.evidence?.outcome }, loadFixture: () => readDraft(row, board, mounted, estateDraft) };
        return { owner, draft };
      }
      const draft = await readDraft(row, board, mounted, estateDraft);
      draft.label ??= labelOf(draft.evidence);
      return { owner, draft };
    }));
    if (signal.aborted) return;
    const current = new Set((await storage.load()).map(row => row.id));
    if (signal.aborted) return;
    held.restoreFailed = loaded.some(r => r.status === 'rejected');
    for (const result of loaded) {
      if (result.status !== 'fulfilled' || !result.value) continue;
      const { owner, draft } = result.value;
      if (current.has(draft.recordId) && !owner.drafts.some(d => d.recordId === draft.recordId)) {
        owner.drafts.push(draft);
        if (!context.estate && (context.fixtureTrace || context.onFixture) &&
            draft.recordId === preferred && !context.fixtureId && !owner.selected) owner.selected = draft;
      }
    }
  } catch { if (!signal.aborted) held.restoreFailed = true; }
}

/** @param {any[]} rows @param {any} estate @param {typeof store} [storage] */
export function saveEstateFixtures(rows, estate, storage = store) {
  const additions = /** @type {any[]} */ ([]);
  const added = applyEstateFixtures(rows, additions);
  if (additions.length) void storage.change(additions.map(({ held, draft }) => recordOf(held.key, draft, estate)));
  return added;
}

/** @param {string} key @param {string} label */
const button = (key, label) => `<button type="button" data-${key}>${esc(label)}</button>`;
/** @param {string} mode @param {string} label */
const field = (mode, label) => `<label>${esc(label)}<textarea rows="2" data-${mode} spellcheck="false" autocomplete="off"></textarea></label>`;

/** @param {HTMLElement} body @param {any} view @param {any} context @param {AbortSignal} signal
 * @param {any[]} local @param {(i:number, next?:any)=>void} refresh @param {Element} [board] the circuit drawn, where a check the page makes is played */
export function authorFixtures(body, view, context, signal, local, refresh, board) {
  const scope = scopeOf(view, context), base = view.examples.length - local.length, held = boardOf(context), A = W.author;
  context.estate?.counts((/** @type {any} */ b) => boardDrafts(b).length);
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
  const status = document.createElement('span'), watching = new AbortController();
  status.setAttribute('role', 'status');
  action.append(status);
  store.watch(() => {
    const state = store.status;
    const retryRead = held.restoreFailed && state === 'saved';
    status.textContent = retryRead ? W.restoreFailed : state === 'saved' && !local.length ? '' : W[state];
    if (retryRead || state === 'unsaved') {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = W.retry;
      retry.onclick = async () => {
        retry.disabled = true;
        if (!retryRead) return store.flush();
        await restoreFixtures(context, signal);
        if (!signal.aborted) shown(-1);
      };
      status.append(' ', retry);
    }
  }, watching.signal);
  /** @param {HTMLElement} el @param {string} key @param {()=>void} fn */
  const click = (el, key, fn) => { /** @type {HTMLButtonElement} */ (el.querySelector('[data-' + key + ']')).onclick = fn; };
  /** @type {AbortController | undefined} */
  let pending;
  const close = () => { pending?.abort(); editor.replaceChildren(); };
  // The board is drawn again, or closed: an ask goes on, and tells whichever toolbar is open on its circuit next.
  const leave = () => { watching.abort(); if (held.ask?.tell === told) held.ask.tell = null; close(); };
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
  /** The drafts as the board keeps them, each with the asks that wrote it. @param {any[]} rows @param {number} index @param {any} now the board's context @param {string} [note] @param {string | null} [run] @param {any[]} [asks] @param {any} [on] the view it was written on */
  const labelled = (rows, index, now, note, run, asks, on = view) => rows.map((row, i) => ({ ...row, ...(asks?.length ? { asks } : {}),
    label: row.circuit ? row.label : row.fromStructure ? A.structure.label : row.fromRun ? fill(A.fromRun.label, { run: row.fromRun.slice(0, 8) }) : row.evidence ? labelOf(row.evidence) : W.agentDraft + ' ' + (index + i + 1),
    note: [note, row.passes && fill(A.passes, { step: row.passes })].filter(Boolean).join(' '), run,
    reason: now.recorded && !on.source ? (row.given ? W.recordedOnly : W.recordedInput) :
      row.reason || now.missing || now.notice || (!on.source ? W.draftBlocked : '') }));
  /** @param {any[]} rows @param {any} [replace] @param {string} [note] */
  function add(rows, replace, note) {
    const index = replace ? local.indexOf(replace) : local.length;
    if (index < 0) throw Error(W.invalidDraft);
    const drafts = labelled(rows, index, context, note);
    if (replace) Object.assign(drafts[0], { recordId: replace.recordId, origin: replace.origin });
    const records = drafts.map(d => recordOf(held.key, d, context.estate));
    local.splice(index, replace ? 1 : 0, ...drafts);
    void store.change(records);
    shown(base + index);
  }
  /** @param {number} index @param {any} [next] the board's context, where asking read more of it */
  function shown(index, next) {
    watching.abort();
    body.removeAttribute('data-asking');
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
    // While it asks, a check played on the circuit stands beside the toolbar and does not take its place.
    body.toggleAttribute('data-asking', held.ask === job && !job.error);
    say(job.error ?? job.said);
    watched([...job.reads ?? [], ...job.asks], job.view);
    if (job.error) ran(editor, job.run);
  };
  const theme = () => body.closest('[data-theme]')?.getAttribute('data-theme') ?? document.documentElement.dataset.theme ?? 'dark';
  /** Each ask as it goes, and each check the page made, played on the circuit the moment it is made. @param {any[] | undefined} asks @param {any} on @param {HTMLElement} [into] */
  function watched(asks, on, into = editor) {
    if (!asks?.length) return;
    let host = /** @type {HTMLElement | null} */ (into.querySelector(':scope > .si-asks-host'));
    if (!host) { host = document.createElement('div'); host.className = 'si-asks-host'; into.append(host); }
    const play = (/** @type {any} */ one) => board && on && playFixture(board, on, one.check, signal);
    showAsks(host, asks, { theme: theme(), play });
    for (const one of asks) if (one.check && !one.played && held.ask) { one.played = true; play(one); }
  }
  // One asked for before this board was drawn again: where it stands, or what came of it.
  if (held.ask) { held.ask.tell = told; queueMicrotask(() => held.ask && told(held.ask)); }

  ask.onclick = () => {
    if (ask.disabled || signal.aborted) return;
    // The run the board holds, named before the question, itself a run, can take its place on a live board.
    const detail = { capability: scope.capability, nested: scope.nested, runId: null };
    body.dispatchEvent(new CustomEvent('sej-fixture-request', { bubbles: true, detail }));
    const id = current()?.evidence?.id ?? scope.recorded?.runId ?? context.estate?.runId ?? detail.runId, stop = new AbortController();
    const job = held.ask = /** @type {any} */ ({ said: context.declare ? A.declaring : '', stop, tell: told, error: null, run: null, next: null, asks: [], reads: [], view });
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
      // Each read made to find it is a row on the board, with what it answered.
      const note = (/** @type {any} */ r) => {
        const R = A.reads;
        job.reads.push({ n: 'r' + (job.reads.length + 1), title: fill(R[/** @type {'catalogue' | 'estate'} */ (r.read)], r), state: r.said === 'same' ? 'found' : r.said === 'failed' ? 'failed' : 'read', run: null, ms: r.ms, read: null, reply: null, verdict: fill(R[/** @type {keyof typeof R} */ (r.said)], r) });
        job.tell?.(job);
      };
      const declared = await context.declare(reads, job.stop.signal, note).catch(() => null);
      if (over()) return;
      if (declared) { now = declaredOn(context, declared); on = inspectionOf(now); }
    }
    const inner = scopeOf(on, now);
    job.view = on;
    // Each ask is a run: its events are kept as its stream sends them, and it is drawn on its circuits while it runs.
    /** @type {Map<string, any[]>} */ const events = new Map();
    let live = /** @type {any[] | null} */ (null);
    const ask = (/** @type {any} */ admission, /** @type {any} */ w) => askModel(admission, job.stop.signal, { admitted: run => { live = []; events.set(run, live); w.admitted(run); }, event: e => live?.push(e) });
    const observe = (/** @type {any[]} */ asks) => {
      job.asks = asks;
      for (const one of asks) if (one.run && !one.followed) { one.followed = true; void followRun(one, events.get(one.run) ?? [], job.stop.signal); }
      job.tell?.(job);
    };
    // A published circuit that has run is its own fixture: its records hold every step's payload. The agent is asked only where none will do.
    const recorded = on.source?.carries ? await fromRuns(job, on, inner, runId, reads) : null;
    if (over()) return;
    // Else its structure: each call answered with what later steps read of it, a typed choice put to System One where the structure leaves one.
    // A circuit the rules wrote from code is worked out the same way, the page's own rules answering what they decide; the agent is asked only
    // where no choice reaches a success, and the row says where it stopped.
    const worked = recorded || !on.source ? null : on.source.carries ? await fromItsStructure(job, on, now, ask, observe) : await fromItsWriting(job, on, inner, now);
    if (over()) return;
    const result = /** @type {any} */ (recorded ?? (worked?.drafts || on.source?.carries ? worked : !on.source ? { error: now.missing || now.notice || A.undeclared } : await draftFixtures({ view: on, scope: inner, context: now, ask, current: () => !over(), say, observe })
      .catch(() => ({ error: A.unanswered }))));
    if (over()) return;
    // Where there is nothing to draft from, or no draft came, what a real run returned is still an expectation worth keeping.
    let { drafts, error = A.unanswered, run } = result, note = result.note ?? A.ready;
    // Only a draft that can run here: a run's request and its answer, where the run carries the request.
    if (!drafts?.length && !now.reading && on.source) {
      const captured = await boardExpectation(on, inner, runId, reads).catch(() => null);
      if (over()) return;
      if (captured?.given && !captured.reason && !held.drafts.some(f => f.evidence?.id === captured.evidence.id)) { drafts = [captured]; note = [error, captured.given ? W.runReady : W.expectationReady].join(' '); }
    }
    if (drafts?.length) {
      const index = held.drafts.length;
      const generated = labelled(drafts, index, now, note, run, [...job.reads, ...job.asks], on);
      held.drafts.push(...generated);
      void store.change(generated.map(d => recordOf(held.key, d, context.estate)));
      held.ask = null;
      job.next = { index: inspectionOf(now).examples.length + index, context: now };
    } else { Object.assign(job, { error, run }); }
    job.tell?.(job);
  }

  /**
   * A fixture made from a run of the circuit: the run the board holds, else the newest completed ones, three at most. Each read is a row.
   * @param {any} job @param {any} on @param {any} inner @param {string | undefined} runId @param {(path: string) => Promise<any>} reads
   * @returns {Promise<{ drafts: any[], note: string } | null>}
   */
  async function fromRuns(job, on, inner, runId, reads) {
    const R = A.fromRun, row = (/** @type {string} */ title, /** @type {string} */ state, /** @type {string} */ verdict, /** @type {number} */ began) => {
      job.reads.push({ n: 'r' + (job.reads.length + 1), title, state, run: null, ms: Date.now() - began, read: null, reply: null, verdict });
      job.tell?.(job);
    };
    // Ask stays on this board. Use the same invocation boundaries as the
    // estate review, including when several calls reached this scenario.
    if (runId && runId === context.estate?.runId) {
      const began = Date.now(), title = fill(R.read, { run: runId.slice(0, 8) });
      try {
        const capture = await estateFixtures(context.estate, reads, job.stop.signal);
        const rows = capture.rows.filter(item => boardOf(item.board) === held);
        const available = rows.filter(item => item.draft && !alreadyAdded(item)).map(item => estateDraft(item.draft, context, item.circuit));
        const drafts = available.filter(draft => !draft.reason && !draft.gap);
        if (!drafts.length) {
          row(title, 'read', available[0]?.reason || available[0]?.gap || rows[0]?.reason || (rows.length ? W.duplicate : W.noMatches), began);
          return null;
        }
        row(title, 'found', W.runReady, began);
        if (drafts.length > 1) return { drafts, note: W.runReady };
        const check = verifyFixture(on, drafts[0]);
        return { drafts, note: check.state === 'scenarioMatch' ? W.scenarioMatch : check.state === 'success' ?
          fill(R.holds, { run: runId.slice(0, 8), outcome: drafts[0].expect.outcome }) : W.runReady };
      } catch (error) {
        if (!job.stop.signal.aborted) row(title, 'failed', reason(error, W.runFailed), began);
        return null;
      }
    }
    const ids = validRun(runId) ? [/** @type {string} */ (runId)] : [];
    let began = Date.now();
    try {
      const listed = retainedRows(await reads('/workspace/retained-runs?' + new URLSearchParams({ capabilityId: inner.capability, limit: '30' }))) ?? [];
      const done = listed.filter(r => r.capabilityId === inner.capability && (!inner.namespace || r.namespaceId === inner.namespace) && r.state === 'completed' && validRun(r.runId));
      for (const r of done) if (!ids.includes(r.runId)) ids.push(r.runId);
      row(R.list, done.length ? 'found' : 'read', done.length ? fill(R.listed, { n: done.length }) : R.none, began);
    } catch (error) { row(R.list, 'failed', fill(A.reads.failed, { code: /** @type {any} */ (error)?.code ?? 'UNREADABLE' }), began); }
    for (const id of ids.slice(0, 3)) {
      if (job.stop.signal.aborted) return null;
      began = Date.now();
      const title = fill(R.read, { run: id.slice(0, 8) });
      try {
        const events = await runEvents(id, reads);
        const made = /** @type {any} */ (fixtureFromRun(on.source, on.world ?? {}, events, id));
        if (!made.fixture) {
          row(title, 'read', fill(R[/** @type {'unrecorded' | 'valueless' | 'incomplete' | 'unsuccessful'} */ (made.why)], { ...made, events: events.length }), began);
          // A run that keeps no values says so of every run the host records alike: one is enough to know.
          if (made.why === 'valueless') break;
          continue;
        }
        row(title, 'found', fill(R.found, { steps: made.steps, calls: made.calls }), began);
        // Run through the declared steps: it holds only where the declaration does what the kernel did.
        const ran = verifyFixture(on, made.fixture), paths = ran.run && !ran.run.caught ? differsAt(made.fixture.expect.response, ran.run.result) : [];
        return { drafts: [made.fixture], note: ran.state === 'scenarioMatch' ? W.scenarioMatch : ran.state === 'success' ? fill(R.holds, { run: id.slice(0, 8), outcome: made.fixture.expect.outcome }) : fill(R.differs, { run: id.slice(0, 8), paths: paths.join(', ') || ran.reason || ran.run?.caught?.step || '' }) };
      } catch (error) { row(title, 'failed', fill(A.reads.failed, { code: /** @type {any} */ (error)?.code ?? 'UNREADABLE' }), began); }
    }
    return null;
  }

  /**
   * A published circuit's fixture worked out from its own structure (from-structure.js); where it leaves a step's capability open, a typed
   * question to System One, its run drawn as every ask's is (choose.js). @param {any} job @param {any} on @param {any} now @param {any} ask @param {any} observe
   * @returns {Promise<{ drafts?: any[], note?: string, error?: string }>}
   */
  async function fromItsStructure(job, on, now, ask, observe) {
    const S = A.structure, began = Date.now(), first = /** @type {any} */ (fromStructure(on, now));
    /** @type {Record<string, string>} */ const targets = {};
    const plan = first.open?.length ? targetQuestion(on.source, first.open) : null;
    if (plan) {
      const one = /** @type {any} */ ({ n: 'c1', command: S.choose.command, title: fill(S.choose.title, { step: Object.values(plan.slots).join(', ') }), state: 'asking', run: null, ms: null,
        told: Object.values(plan.admission.input.questions).map((/** @type {any} */ q) => `${q.instructions}\n${Object.entries(q.criteria).map(([k, v]) => `  ${k}: ${v}`).join('\n')}`).join('\n\n'),
        read: Object.values(plan.admission.input.state).join('\n\n'), reply: null, verdict: '', check: null });
      const asks = [...job.asks, one];
      observe(asks);
      const t = Date.now(), r = await ask(plan.admission, { admitted: (/** @type {string} */ run) => { one.run = run; observe(asks); } }).catch(() => null);
      if (job.stop.signal.aborted) return {};
      Object.assign(one, { run: r?.runId ?? one.run, ms: Date.now() - t, reply: r?.output ? JSON.stringify(r.output.answers ?? r.output, null, 2) : null });
      try {
        const chosen = targetsChosen(plan, r?.output);
        for (const [step, c] of Object.entries(chosen)) targets[step] = c.id;
        Object.assign(one, { state: 'answered', ok: true, verdict: Object.entries(chosen).map(([step, c]) => fill(S.choose.chose, { step, choice: c.id, p: c.p == null ? '–' : c.p.toFixed(2) })).join(' ') || S.choose.unknown });
      } catch (error) { Object.assign(one, { state: 'failed', verdict: fill(S.choose.failed, { code: /** @type {any} */ (error)?.message ?? r?.code ?? 'UNANSWERED' }) }); }
      observe(asks);
    }
    const worked = /** @type {any} */ (Object.keys(targets).length ? fromStructure(on, now, { targets }) : first);
    const said = worked.drafts ? fill(S.reached, { input: worked.input === 'schema' ? S.schema : fill(S.case, { n: String(worked.input).replace('case ', '') }), calls: worked.calls, ends: worked.drafts.map((/** @type {any} */ d) => d.end).join(', '), tried: worked.tried })
      : fill(S.unreached, { tried: worked.tried ?? 0, why: !worked.stop ? S.why.refusal : worked.stop.side === 'end' ? S.why.end : fill(S.why.step, { step: worked.stop.step, why: (worked.stop.errors ?? []).map((/** @type {any} */ e) => e.message).filter(Boolean).join('; ') || worked.stop.side }) });
    job.reads.push({ n: 'r' + (job.reads.length + 1), title: S.title, state: worked.drafts ? 'found' : 'failed', run: null, ms: Date.now() - began, read: null, reply: null, verdict: said });
    job.tell?.(job);
    return worked.drafts ? { drafts: worked.drafts.map((/** @type {any} */ d) => d.fixture), note: said } : { error: said };
  }

  /**
   * A circuit the rules wrote from code, its fixture worked out from its structure (from-structure.js fromWritten): one row, what it reached or
   * where it stopped. Only a draft that runs and holds here is kept. @param {any} job @param {any} on @param {any} inner @param {any} now
   * @returns {Promise<{ drafts?: any[], note?: string, error?: string } | null>}
   */
  async function fromItsWriting(job, on, inner, now) {
    const S = A.structure, began = Date.now();
    // What it is doing is said before the work, which runs here, on the page.
    job.said = S.title;
    job.tell?.(job);
    await new Promise((go) => setTimeout(go, 0));
    if (job.stop.signal.aborted) return null;
    const worked = /** @type {any} */ (fromWritten(on, now));
    let drafts = null, why = '';
    if (worked.drafts) {
      try { drafts = agentDrafts(on, inner, { scenario: inner.scenario, definition: inner.definition, fixtures: worked.drafts.map((/** @type {any} */ d) => { const { fromStructure: _, ...f } = d.fixture; return f; }) }).map((d) => ({ ...d, fromStructure: worked.input })); }
      catch (error) { why = error instanceof Error ? error.message : String(error); }
    }
    const input = worked.input === 'structure' ? S.compared : String(worked.input ?? '').startsWith('example ') ? fill(S.example, { n: String(worked.input).slice(8) }) : S.compared;
    const stop = worked.stop, said = drafts ? fill(worked.ruled ? S.page : S.reached, { input, ruled: worked.ruled, calls: worked.calls, ends: worked.drafts.map((/** @type {any} */ d) => d.end).join(', '), tried: worked.tried })
      : fill(S.unreached, { tried: worked.tried ?? 0, why: why || (worked.why === 'noSuccess' ? S.why.end : !stop ? S.why.refusal : stop.side === 'end' ? S.why.end : fill(S.why.step, { step: stop.step, why: (stop.errors ?? []).map((/** @type {any} */ e) => e.message).filter(Boolean).join('; ') || stop.side })) });
    job.reads.push({ n: 'r' + (job.reads.length + 1), title: S.title, state: drafts ? 'found' : 'failed', run: null, ms: Date.now() - began, read: null, reply: null, verdict: drafts ? said : `${said} ${S.agent}` });
    job.tell?.(job);
    return drafts ? { drafts, note: said } : { error: said };
  }

  click(action, 'import', () => {
    open(field('proposal', W.paste) + button('add', W.add));
    editor.querySelector('textarea')?.focus();
    click(editor, 'add', () => apply(() => add(agentDrafts(view, scope, json(value('proposal'))))));
  });

  /** @param {{input:any, rows:any[], recorded:any[]}} capture @param {any} estate */
  function reviewEstate({ input, rows, recorded }, estate) {
    if (!rows.length) { say(W.noMatches); return; }
    const fresh = rows.filter(item => item.draft && !alreadyAdded(item));
    const skipped = rows.filter(item => !item.draft).length;
    const counts = { drafts: fresh.length, boards: new Set(fresh.map(x => x.board)).size,
      pending: 0, skipped, existing: rows.length - fresh.length - skipped };
    const details = rows.map(item => {
      const draft = item.draft && estateDraft(item.draft, item.context, item.circuit);
      const issue = draft?.reason || draft?.gap;
      if (issue && fresh.includes(item)) counts.pending++;
      const status = item.reason ?? (alreadyAdded(item) ? W.duplicate : issue || W.ready);
      return `<li><b>${esc(item.scenario)}</b> · ${esc(fill(W.event, item))} · ${esc(item.outcome)} · ${esc(status)}</li>`;
    }).join('');
    open(`<div><strong>${esc(W.recorded)}</strong> ${esc(input.id)} · <code>${esc(input.digest)}</code></div>
      ${recordedSummary(recorded)}
      <div class="si-actions">${fresh.length ? button('apply', W.addData) : ''}<strong>${esc(fill(W.estateReview, counts))}</strong></div>
      <details><summary>${esc(W.estateDetails)}</summary><ul>${details}</ul></details>`);
    if (!fresh.length) return;
    click(editor, 'apply', () => {
      const added = saveEstateFixtures(fresh, estate);
      if (!added.size) { say(W.duplicate); return; }
      const selected = added.get(held) ?? added.values().next().value;
      if (!added.has(held)) {
        context.estate.choose(fresh[0].board);
        return;
      }
      shown(base + local.indexOf(selected));
    });
  }

  /** @param {any} evidence @param {any} [replace] */
  function review(evidence, replace) {
    const { id, given, variants, response, digest } = evidence;
    const tokens = [response?.status, response?.code].filter(v => typeof v === 'string' && /^[A-Z][A-Z0-9_]*$/.test(v));
    const status = digest ? (given ? W.matched : W.pending) : given ? W.ownInput : W.noInput;
    open(`<div><strong>${esc(W.recorded)}</strong> ${esc([id, ...tokens, ...(evidence.cursor ? [fill(W.event, evidence)] : [])].join(' · '))}</div>
      ${replace?.circuit ? `<div><strong>${esc(W.whole)}</strong> · ${esc(W.expected)} ${esc(replace.expect.outcome ?? W.none)}</div>` : ''}
      <div>${esc(scope.continues && !evidence.wholeOnly ? W.intermediate : W.expectation)}</div>
      ${Object.keys(evidence.answers ?? {}).length ? `<div>${esc(W.captured)} ${esc(Object.keys(evidence.answers).join(', '))}</div>` : ''}
      <label>${esc(W.expectedOutcome)} <select data-outcome>${variants.map((/** @type {any} */ v) =>
        `<option>${esc(v.id)}</option>`).join('')}</select></label>
      <div>${esc(status)} <code>${esc(digest ?? '')}</code></div>
      ${given ? '' : field('input', W.input)}
      ${view.source?.steps?.some((/** @type {any} */ s) => (s.provider || s.runs || s.statement) &&
        !replace?.circuit?.phases[0]?.children[s.name] &&
        !Object.hasOwn(evidence.answers ?? {}, s.name)) ? field('answers', W.answers) : ''}
      ${button('apply', W.addData)}`);
    if (replace) {
      /** @type {HTMLSelectElement} */ (editor.querySelector('select')).value = variants.length === 1 ? variants[0].id : replace.expect.outcome;
      const field = /** @type {HTMLTextAreaElement | null} */ (editor.querySelector('[data-answers]'));
      if (field && replace.supplied?.answers) field.value = JSON.stringify(replace.supplied.answers, null, 2);
    }
    click(editor, 'apply', () => apply(() => {
      const input = !given && value('input') ? json(value('input')) : replace?.supplied?.input;
      const answers = editor.querySelector('[data-answers]') && value('answers') ? json(value('answers')) : undefined;
      const draft = evidenceDraft(view, scope, evidence, value('outcome'), input, answers);
      const next = evidence.cursor ? estateDraft(draft, context, replace?.circuit) : draft;
      add([{ ...next, supplied: { input, answers } }], replace);
    }));
  }
  function controls() {
    close();
    const draft = current();
    held.selected = draft;
    held.selectedRun = context.estate?.runId;
    context.onFixture?.(draft);
    const editable = draft?.evidence && (draft.given || draft.evidence.digest);
    extras.innerHTML = draft ? (editable ? button('complete', draft.given && !draft.reason ? W.reviewDraft : W.edit) : '') + button('remove', W.remove) : '';
    if (draft?.note) extras.append(' ',draft.note);
    if (draft?.evidence?.cursor && context.estate)
      extras.insertAdjacentHTML('beforeend', draftSummary(context.estate.boards, draft.evidence.id));
    if (draft?.circuit?.recorded) extras.insertAdjacentHTML('beforeend', recordedSummary(draft.circuit.recorded));
    if (draft?.opening?.intermediate && !draft.opening.reason && board) {
      extras.insertAdjacentHTML('beforeend', button('opening', W.eachScenario));
      click(extras, 'opening', () => playFixture(board, view, { ...draft.opening, label: labelOf(draft.evidence) }, signal));
    }
    if (draft?.run) ran(extras, draft.run);
    // How the agent wrote it, each ask as it went.
    if (draft?.asks) {
      const how = document.createElement('details');
      how.className = 'si-asks-done';
      how.innerHTML = '<summary></summary>';
      // A draft no model wrote says how it was worked out; one the agent wrote, how many asks it took.
      const asked = draft.asks.filter((/** @type {any} */ x) => !x.title).length;
      /** @type {HTMLElement} */ (how.firstElementChild).textContent = asked ? fill(A.asks.how, { n: asked }) : A.asks.worked;
      editor.append(how);
      watched(draft.asks, view, how);
    }
    if (editable) click(extras, 'complete', () => review(draft.evidence, draft));
    if (draft) click(extras, 'remove', () => {
      const index = local.indexOf(draft);
      if (index < 0) return;
      local.splice(index, 1);
      held.selected = undefined;
      void store.change([], [draft.recordId]);
      shown(-1);
    });
  }
  select?.addEventListener('change', controls);
  select?.addEventListener('sej-select', controls);
  controls();

  if (!context.reading) click(action, 'evidence', () => {
    const child = context.childRun?.();
    const estate = context.estate ?? (child && { ...child, boards: [context] });
    if (scope.nested && !estate) { open(''); say(W.rootOnly); return; }
    open(`<div class="si-actions"><select aria-label="${esc(W.runs)}" disabled><option value="">${esc(W.choose)}</option></select>
      <input aria-label="${esc(W.runId)}" placeholder="${esc(W.runId)}" autocomplete="off" spellcheck="false">
      ${button('load', W.load)}</div>`);
    const list = /** @type {HTMLSelectElement} */ (editor.querySelector('select'));
    const input = /** @type {HTMLInputElement} */ (editor.querySelector('input'));
    const run = estate?.runId ?? new URL(location.href).searchParams.get('run');
    if (run && validRun(run)) {
      input.value = run;
      if (estate) list.add(new Option(run, run, true, true));
    }
    const alive = () => !signal.aborted && input.isConnected && editor.contains(input);
    const listing = pending = new AbortController();
    say(W.waiting);
    const query = new URLSearchParams({ capabilityId: scope.capability, limit: '30' });
    void read('/workspace/retained-runs?' + query, listing.signal).then(data => {
      if (!alive() || listing.signal.aborted) return;
      if (data?.status !== 'READ' || data.contractId !== 'retained-run-list.v1' || !Array.isArray(data.runs)) throw Error();
      for (const row of data.runs) {
        if (row.runId === estate?.runId) continue;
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
      const across = id === estate?.runId;
      if (!across && local.some(f => f.evidence?.id === id)) { say(W.duplicate); return; }
      pending?.abort();
      const loading = pending = new AbortController();
      say(W.waiting);
      try {
        const currentRun = () => alive() && !loading.signal.aborted && input.value.trim() === id;
        if (across) {
          const capture = await estateFixtures(estate, path => read(path, loading.signal), loading.signal);
          if (currentRun()) reviewEstate(capture, estate);
          return;
        }
        const evidence = await readEvidence(view, scope, id, path => read(path, loading.signal));
        if (currentRun()) review(evidence);
      } catch (error) { if (alive() && !loading.signal.aborted && input.value.trim() === id) say(reason(error, W.runFailed)); }
    });
  });
}
