import { mountShell, theme } from '../../shell.js';
import { beginAttempt, bindAttempts } from '../../verification/js/attempts.js';
import { morph } from '../../workbench/js/morph.js';
import { resizable } from '../../sej/js/splitter.js';
import { chordOf, keyOf, explorerViewOf as viewOf } from '../../sej/js/explorer.js';
import { keyOf as workKey } from '../../sej/js/workspace.js';
import { readEventStream } from '../../observe-panel.js';
import { started } from '../../workbench/js/runs.js';
import { INDEX, catalogueIndex } from '../../api-catalogue/js/publication.js';
import { fill } from '../../sej/js/model.js';
import { camera } from './camera.js';
import { apply, exDoc, exState, initial, pageHtml, dock, targets, typeIn, textOf } from './view.js';
import { readAction, requestOf, sourceOf, publicListing, retainedSnapshot, fileRequestOf, fileOf } from './sources.js';
import { commandEngine, commandObserver, linkCommands } from '../../workbench/js/live-command.js';
import navigation from '../../shell/data/navigation.json' with {type:'json'};
import languages from '../../agent/data/languages.json' with {type:'json'};
import commands from '../data/commands.json' with {type:'json'};
import surface from '../data/surface.json' with {type:'json'};
import look from '../data/look.json' with {type:'json'};
import explorer from '../data/explorer.json' with {type:'json'};
import workTree from '../data/explorer-work.json' with {type:'json'};
import doc from '../data/workspace.json' with {type:'json'};
import accounting from '../data/accounting.json' with {type:'json'};
import rules from '../data/rules.json' with {type:'json'};

let D = { surface, look, commands, accounting, rules, explorer, workspace: { doc, explorer: workTree },
  shell: navigation, languages: languages.languages, repository: {}, org: { lanes: [] }, files: [] };
let S = initial(D);
let body, lastTrail, ready = false;
const shell = mountShell({place: surface.place, reload: () => location.reload(), dock(el) {
  body = el;
  if (ready && S.dock !== !!el) { S = {...S, dock: !!el}; render(); }
}});
const app = document.createElement('div'), panel = document.createElement('div');
app.className = panel.className = 'wb-surface ca-surface fy-surface';
panel.classList.add('fy-sidebar');
shell.page.append(app);
bindAttempts(shell);
linkCommands(app);
theme.follow(t => { app.dataset.theme = panel.dataset.theme = t; });

async function call(path, init = {}) {
  const response = await fetch(path, { ...init, credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
  const body = await response.json();
  return { status: response.status, body, code: body?.error?.code ?? body?.code };
}

/**
 * The commands the selected catalogue publishes, from its list (host-catalog-list.v1: names and routes, about 8 KB), never from every
 * declaration (the active read, 6 MB and tens of seconds): whether a command is published is all the page asks.
 * @returns {Promise<Set<string>>}
 */
async function publishedNow() {
  const answer = await call(INDEX);
  if (answer.status !== 200) throw Error(answer.code ?? 'CATALOGUE_UNREADABLE');
  return new Set(catalogueIndex(answer.body).commands.map((/** @type {any} */ c) => c.id));
}

function showListing(data) {
  const count = data.repositories.length;
  D = {...D, org: data, measures: {repositories: count, named: count, evidence: {source: data.repositories.map(r => r.name)}}};
  S = {...S, connected: true, discovered: true, granting: false, focus: null, form: {}};
}

function showRepository(data, destination) {
  // No file of another inventory or commit may be shown in the new snapshot.
  D = {...D, repository: {...data, ways: data.sites}, files: []};
  published = null;
  S = {...S, view:destination, read:true, focus:null, tree:true, open:[], shut:[], form:{}, opened:null, tabs:[], more:{}, reading:{}};
}

// Preserve a public snapshot by run identity alone. Use a file's position in its
// immutable inventory so even long paths and source text stay out of the link.
function snapshotAddress() {
  if (!D.commands || !D.org.runIds?.length) return;
  const url = new URL(location.href), q = url.searchParams;
  q.delete('listing');
  for (const id of D.org.runIds) q.append('listing', id);
  if (S.read) {
    q.set('inventory', D.repository.runId);
    q.set('view', S.view);
    if (S.opened) q.set('file', D.repository.paths.indexOf(S.opened));
    else q.delete('file');
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}

async function restore(query) {
  S = {...S, restoring:true};
  render();
  try {
    const { org, repo } = await retainedSnapshot(query, call, rules, accounting);
    const file = query.get('file'), view = query.get('view');
    if (file !== null && (!/^(0|[1-9][0-9]*)$/.test(file) || !repo?.paths[Number(file)])) throw Error('INVALID_FILE');
    showListing(org);
    const kept = (data, owner, earlier = []) => ({ owner, subject:data.capability, runId:data.runId, earlier, stage:'done' });
    S.listing = kept({...org, runId:org.runIds.at(-1)}, org.id, org.runIds.slice(0,-1));
    if (repo) {
      showRepository(repo, surface.views.some(v => v.id === view) ? view : 'repository');
      S.inventory = kept(repo, org.id + '/' + repo.id);
      if (file !== null) {
        const path = repo.paths[Number(file)];
        S = {...S, opened:path, tabs:[path], focus:['inspect','work'].includes(S.view) ? 'file:' + path : null};
      }
    }
  } catch {
    S = {...S, restoreFailed:true};
  } finally {
    S = {...S, restoring:false};
    render();
  }
}

// Check the selected catalogue only on an explicit request. Never fall back to the inspection data.
async function source(target, destination = 'repository') {
  if (S.pending) return;
  const W = surface.estate.source;
  const list = target === 'public' || target === 'grant';
  const action = target === 'public' ? 'public' : list ? 'list' : readAction(D.org);
  const name = target.slice(5);
  const org = list ? S.form.organization?.trim() ?? '' : D.org.id;
  if (!list && !D.org.repositories?.some(r => r.name === name)) return;
  let request;
  // No commit typed: the source reads the repository's current head and answers the commit it read.
  try { request = requestOf(action, org, name, S.form.commit?.trim() || undefined); }
  catch { S = {...S, notice: list ? W.invalid : W.invalidCommit}; return render(); }
  const slot = list ? 'listing' : 'inventory';
  const watch = { owner: list ? org : org + '/' + name, subject: request.subject, stage: 'checking', earlier: [] };
  S = {...S, pending: target, notice: null, failedRun: null, [slot]: watch};
  render();
  const engine = commandEngine(call);
  let runId;
  const run = async admission => {
    if (runId) watch.earlier.push(runId);
    Object.assign(watch, { stage: 'admitting', page: admission.input.page, runId: null,
      cursor: 0, operation: null, svg: null, unread: false, partial: false });
    render();
    runId = null;
    let observer;
    const admitted = id => {
      runId = id;
      Object.assign(watch, { runId, stage: 'admitted' });
      render();
      observer = commandObserver(id, request.subject, engine, () => S[slot] === watch && watch.runId === id, change => {
        Object.assign(watch, change);
        if (watch.cursor && watch.stage === 'admitted') watch.stage = 'running';
        if (S.view === 'estate') render();
      });
    };
    const stream = async (path, on, signal) => readEventStream(
      await fetch(path, {signal, credentials:'same-origin', cache:'no-store'}), (kind, event) => {
        observer?.receive(kind, event);
        return on(kind, event);
      });
    const result = await started(call, stream, admission, admitted, undefined, () => {
      watch.stage = 'reading'; render();
    });
    observer?.finish(!!result.output || ['RUN_FAILED', 'RUN_CANCELLED'].includes(result.code));
    if (!runId || !result.output) throw Error(result.code);
    watch.stage = 'checkingResult'; render();
    return result;
  };
  try {
    if (!(await publishedNow()).has(request.subject)) {
      watch.stage = 'issue';
      S = {...S, notice: fill(W.unavailable, {command: request.subject})};
      return;
    }
    const data = action === 'public' ? await publicListing(request, run, rules)
      : sourceOf(request, (await run(request)).output, rules, accounting);
    data.runId ??= runId;
    watch.stage = 'done';
    if (list) showListing(data);
    else showRepository(data, destination);
  } catch (error) {
    watch.stage = error?.message === 'RUN_UNFINISHED' ? 'unfinished' : 'issue';
    const message = error?.message === 'NO_PUBLIC_REPOSITORIES' ? W.none :
      error?.message === 'RUN_FAILED' && action === 'list' ? W.grantFailed : fill(W.failed, {code: request.subject});
    S = {...S, notice: message, failedRun: runId};
  } finally { S = {...S, pending: false}; render(); }
}

/** The selected catalogue's commands, read once for the repository read, on the first file opened. @type {Set<string> | null} */
let published = null;
/**
 * A file opened is read through the declared read (data/commands.json, action file): one GET of a published read at the commit its listing
 * was read at, never a run. Its text is taken only when it is the file asked for and gives its digest; otherwise the editor says what
 * stands in the way. Each file is read once per repository read.
 * @param {string} path
 */
async function readFile(path) {
  const at = D.repository;
  S = {...S, reading: {...S.reading, [path]: 'pending'}};
  render();
  let status = null;
  try {
    const request = fileRequestOf(D.org.id, at, path);
    if (!published) {
      const active = await publishedNow();
      if (D.repository !== at) return;
      published = active;
    }
    if (!published.has(request.subject)) status = 'unpublished';
    else {
      const answer = await call(request.url);
      if (answer.status !== 200) status = 'failed:' + (answer.code ?? answer.status);
      else { const file = await fileOf(request, answer.body); if (D.repository === at && !textOf(D, path)) D.files.push(file); }
    }
  } catch (e) { status = 'failed:' + (/** @type {Error} */ (e)?.message || 'UNREADABLE'); }
  // Another repository read meanwhile: this answer is not its.
  if (D.repository !== at) return;
  const { [path]: _, ...rest } = S.reading;
  S = {...S, reading: status ? {...rest, [path]: status} : rest};
  render();
}
/** The file opened, read when the page holds none of its text and no read of it stands. */
function wanted() {
  const f = S.opened;
  if (D.commands && S.read && f && !S.reading?.[f] && !textOf(D, f)) readFile(f);
}

const cam = camera(app, D.look.camera);
new ResizeObserver(() => cam.frame()).observe(app);

let shownFile = '', shownPane = /** @type {Element | null} */ (null);
let shownSel = /** @type {string | null} */ (null), shownSaid = 0, shownReplaced = false, shownRow = '', shownList = /** @type {Element | null} */ (null), shownTerm = 0, shownMark = '';
// The explorer's selected row, or else its open file: its classes are the explorer's document's (row.states).
const inSight = `.fy-tlist .fy-trow.${D.explorer.row.states.selected}, .fy-tlist .fy-trow.${D.explorer.row.states.editor}`;
const listSize = new ResizeObserver(() => /** @type {HTMLElement | null} */ (app.querySelector(inSight))?.scrollIntoView({ block: 'nearest' }));
function render() {
  snapshotAddress();
  if (S.dock !== shell.docked()) shell.command('agent');
  const view = D.surface.views.find(v => v.id === S.view);
  const repo = S.view === 'work' ? S[D.workspace.doc.state]?.repo ?? D.repository.id : S.view === 'estate' ? null : D.repository.id;
  const steps = [S.connected && D.org?.id, repo, view.label].filter(Boolean).map(label => ({label, href: location.pathname}));
  if (lastTrail !== JSON.stringify(steps)) {
    lastTrail = JSON.stringify(steps);
    shell.update({ steps, subject: view.label });
  }
  morph(app, pageHtml(D, S));
  if (body) {
    if (panel.parentNode !== body) body.append(panel);
    morph(panel, dock(D, S));
  }
  resizable(document.body, D.look.panels, { key: 'fy-panels', words: D.surface.panels });
  cam.frame();
  // Another file in the editor starts at its top, or at the converted method; the page keeps the same pane, so its scroll is set here.
  const pane = /** @type {HTMLElement | null} */ (app.querySelector('section.fy-code[data-file]'));
  if (pane && (pane.dataset.file !== shownFile || pane !== shownPane)) {
    const first = D.writings && pane.dataset.file === D.code?.file ? /** @type {HTMLElement | null} */ (pane.querySelector(`[data-t="line:${D.code.method.line - 1}"]`)) : null;
    pane.scrollTop = first ? Math.max(0, first.offsetTop - (pane.querySelector('header')?.offsetHeight ?? 0)) : 0;
  }
  shownFile = pane?.dataset.file ?? ''; shownPane = pane;
  // A line picked, in sight in the original; the agent's newest turn, in sight as it lands.
  if (S.sel !== shownSel) app.querySelector('.fy-line.on')?.scrollIntoView({ block: 'center' });
  shownSel = S.sel;
  // The explorer's row pressed, or else the file the page is about, in sight as VS Code reveals it: only when it changes, so it never
  // takes the scroll from the person (a list drawn anew, which starts at its top, reveals it again).
  const list = app.querySelector('.fy-tlist'), row = /** @type {HTMLElement | null} */ (list ? app.querySelector(inSight) : null);
  const rowKey = row?.querySelector('[data-t]')?.getAttribute('data-t') ?? '';
  if (row && (rowKey !== shownRow || list !== shownList)) row.scrollIntoView({ block: 'nearest' });
  // As VS Code does, the row stays in sight when the list changes size (a panel resized, the player's bar standing up).
  if (list !== shownList) { listSize.disconnect(); if (list) listSize.observe(list); }
  shownRow = rowKey; shownList = list;
  if (S.said.length !== shownSaid) { [...panel.querySelectorAll('.fy-dock .rp-item')].at(-1)?.scrollIntoView({ block: 'end' }); shownSaid = S.said.length; }
  // The replacement, in sight as it is written.
  if (S.replaced && !shownReplaced) app.querySelector('.fy-replaced')?.scrollIntoView({ block: 'start' });
  shownReplaced = S.replaced;
  // The terminal follows its newest line, as a terminal does; the editor keeps the line a problem opened it at, or a diff's first change, in
  // sight. Each only when it changes, so neither takes the scroll from the person.
  const term = app.querySelector('.fy-bottom .fy-term'), lines = term ? term.children.length : 0;
  if (term && lines !== shownTerm) { const b = term.closest('.fy-pbody'); if (b) b.scrollTop = b.scrollHeight; }
  shownTerm = lines;
  const mark = app.querySelector('.fy-edbody .fy-hl, .fy-edbody .fy-d.add, .fy-edbody .fy-d.del'), markKey = mark ? `${S[D.workspace.doc.state]?.file}|${mark.className}|${mark.getAttribute('style') ?? ''}` : '';
  if (mark && markKey !== shownMark) mark.scrollIntoView({ block: 'center' });
  shownMark = markKey;
  requestAnimationFrame(() => cam.frame());
  queueMicrotask(wanted);
}
/** @param {string} t */
function dispatch(t) {
  if (S.restoring) return;
  if (S.restoreFailed && t === 'connect') {
    history.replaceState(history.state, '', location.pathname);
    S = {...S, restoreFailed:false};
  }
  if (t.startsWith('cam:')) { cam.command(t.slice(4)); return; }
  if (D.commands) {
    if (t === 'public' || t === 'grant' || t.startsWith('read:')) return void source(t);
    if (t.startsWith('reread:')) published = null;
    if (t.startsWith('work:') && !D.workspace.project) return void source('read:' + t.slice(5), 'work');
    if (t === 'ask:go') { S = { ...S, askNotice: D.surface.estate.source.ask }; return render(); }
    if (t === 'connect' || t.startsWith('repo:')) S = { ...S, notice: null, failedRun: null, ...(t === 'connect' && {listing: null}), form: { ...S.form, commit:'' } };
  }
  // A workbench transformation is local. Reading a repository and inspecting a writing do not count.
  const transform = D.commands && D.workspace.project && t.startsWith(D.workspace.doc.targets.transform + ':');
  const record = transform ? beginAttempt('conversion', t, { previous:D.repository.runId }) : null;
  try {
    S = apply(D, S, t);
    record?.(D.workspace.transform?.sources ? 'written' : 'unconfirmed');
  } catch (error) {
    record?.('failed');
    throw error;
  }
  render();
}
document.addEventListener('click', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-t]'));
  if (!el || !(app.contains(el) || panel.contains(el)) || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  const t = /** @type {string} */ (el.dataset.t ?? el.getAttribute('data-t'));
  if (t.startsWith('cam:')) { cam.command(t.slice(4)); return; }
  if (cam.dragged()) return;
  if (targets(D, S).has(t) || (D.commands && t === 'read:' + S.focus?.slice(5))) dispatch(t);
});
document.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (!(app.contains(el) || panel.contains(el))) return;
  if (el.dataset.form) S = typeIn(S, `input:${el.dataset.form}`, el.value);
  if (['organization', 'commit'].includes(el.dataset.form)) S = {...S, notice: null, failedRun: null, ...(el.dataset.form === 'organization' && {listing: null})};
  // A field that draws as it is typed (the explorer's filter, a file in the editor) redraws the page; the others keep what is typed until it is sent.
  if (el.dataset.live) render();
  // In the editor, the line the caret is on stays in sight as it is typed.
  const body = el.closest('.fy-edbody');
  if (body && el.tagName === 'TEXTAREA') {
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20, y = (el.value.slice(0, el.selectionStart ?? 0).split('\n').length - 1) * lh;
    if (y < body.scrollTop || y > body.scrollTop + body.clientHeight - 2 * lh) body.scrollTop = Math.max(0, y - body.clientHeight / 2);
  }
});
document.addEventListener('keydown', (ev) => {

  if (ev.key === 'Escape' && document.body.classList.contains('fy-expanded')) { cam.command('expand'); return; }
  // The explorer's keys, as its document names them (circuit maintenance's explorer engine): its chord shows or hides it from anywhere,
  // and on a row with the keyboard's focus a key moves to another row or presses one, the focus kept on the row it lands on.
  const X = exDoc(D, S);
  if (chordOf(X, ev) && targets(D, S).has(X.targets.toggle)) { ev.preventDefault(); dispatch(X.targets.toggle); return; }
  // The workspace's keys, as its document names them (circuit maintenance's workspace engine): save, build, the panel; in the editor too.
  if (S.view === 'work' && D.workspace.project) { const k = workKey(D, D.workspace.doc, ev); if (k && targets(D, S).has(k)) { ev.preventDefault(); dispatch(k); return; } }
  const on = /** @type {HTMLElement} */ (ev.target).closest?.('.fy-tlist [data-t]');
  if (on) {
    const rows = viewOf(D, X, exState(D, S), {}).rows, k = keyOf(X, rows, rows.findIndex((/** @type {any} */ r) => r.target === on.getAttribute('data-t')), ev.key);
    if (k) {
      ev.preventDefault();
      const t = 'press' in k ? k.press : rows[k.move].target;
      if ('press' in k) dispatch(k.press);
      /** @type {HTMLElement | null} */ (app.querySelector(`.fy-tlist [data-t="${CSS.escape(t)}"]`))?.focus();
      return;
    }
  }
});
export function display(data, state) {
  D = data;
  S = state;
  render();
}
ready = true;
S.dock = shell.docked();
const query = new URLSearchParams(location.search);
if (query.has('listing')) void restore(query);
else render();
