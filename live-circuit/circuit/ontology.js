// The ontology maintenance surface (/circuit/ontology/<screen>): one page at every screen's address, the same in the
// browser and the desktop app. It mounts the bar and the sections before it reads anything, then reads only through the
// backends the API host publishes for these screens (READS), at the same paths under /workspace: the declarations and
// the topology when it opens, a declaration in full when a screen opens one, the reviews kept for the person when Quality
// trends opens, and the change sets kept for them when Change sets opens, then the one it opens. Reads go two at a time,
// the one a screen opens first. Opening a screen admits no run and writes nothing. Only the person's Run checks starts
// runs (RUNS, through POST /workspace/runs): the sample the checks name, a page of declarations a run, two runs at a time,
// each followed on its events until it exits; then, when every page is read, one run that keeps the review. Every read
// stays held while the person moves between screens (they move within this page), and each screen is projected from what
// is held (ontology-scope.js, ontology-review.js); a read or run that is refused or does not finish is said on the page.
import { pages, blocks, sizes, files, checks, surface, departures } from './ontology-data.js';
import { withBlocks, workspaceBlock, mountSprite, redraw, resolve } from './console-blocks.js';
import { scopeOf, projectionsOf } from './ontology-scope.js';
import { READS, RUNS, SETS, sampleOf, pagesOf, landedOf, historyOf, admissionOf } from './ontology-review.js';
import { readEventStream } from './observe-panel.js';

const W = surface.words, AT_ONCE = 2, RUNS_AT_ONCE = 2, HOME = '/circuit/ontology/';
// Where the client reads a backend: its path under /sfx/v1, under /workspace.
const workspace = route => '/workspace' + route.replace(/^GET \/sfx\/v1/, '');
const set = { blocks, sizes, links: new RegExp(`^(?:${Object.keys(pages).join('|')})(?:\\?|$)`) };
const measures = pages.trends.inputs.measure.options;
const fill = (t, r) => t.replace(/\{([a-z]+)\}/g, (m, k) => (r[k] === undefined || r[k] === null ? '' : String(r[k])));
const root = document.documentElement;
try { root.dataset.theme = localStorage.getItem('sfx.console.theme') === 'dark' ? 'dark' : 'light'; } catch { root.dataset.theme = 'light'; }
root.classList.add('om-live');

const frame = document.querySelector('[data-om=frame]'), top = frame.querySelector('[data-om=top]'), left = frame.querySelector('[data-om=left]');
const view = frame.querySelector('[data-om=view]'), status = frame.querySelector('[data-om=status]'), body = frame.querySelector('[data-om=page]');
mountSprite();

// The screen this address names; the surface opens on its findings.
const screen = () => /^\/circuit\/ontology\/([a-z-]+)$/.exec(location.pathname)?.[1];
if (!pages[screen()]) history.replaceState(null, '', HOME + 'findings' + location.search);

// What is held: each read as the API host answered it, each that did not finish, and what the person's runs read and kept.
// pages: the sample's pages not yet asked for; running: the pages being read; unread: what a page's run did not answer.
// history: the reviews kept for the person (historyOf); listed: the change sets kept for them; changes: each read in full.
const held = {
  catalogue: null, catalogueAt: null, topology: null, details: {}, refused: {}, asked: [], sample: null, said: new Map(),
  pages: [], running: new Set(), unread: [], checking: false, keeping: false,
  history: null, listed: null, changes: {}, reading: new Map(),
};
const queue = [], flying = new Set();
let P = null, checksAsked = false;

// A refusal's code, wherever the answer carries it: a gateway's error, the API's error object, or a backend's own code.
const codeOf = body => (typeof body?.error === 'string' ? body.error : body?.error?.code ?? (typeof body?.code === 'string' ? body.code : null));
async function call(path, init = {}) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', ...init, headers: { accept: 'application/json', ...init.headers } });
  let body = null;
  try { body = await r.json(); } catch { /* a body that is no JSON says nothing more than its status */ }
  return { status: r.status, body, code: codeOf(body) };
}
const get = path => call(path);
function refused(route, r) { held.said.set(route, fill(W['read-refused'], { route, status: r.status, code: r.code ?? '' })); }
function unfinished(route) { held.said.set(route, fill(W['read-unfinished'], { route })); }

async function opening() {
  const reads = [
    get(workspace(READS.catalogue)).then(r => r.status === 200 ? Object.assign(held, { catalogue: r.body.capabilities ?? [], catalogueAt: r.body.readAt ?? null }) : refused(READS.catalogue, r), () => unfinished(READS.catalogue)),
    get(workspace(READS.topology)).then(r => r.status === 200 ? (held.topology = r.body) : refused(READS.topology, r), () => unfinished(READS.topology)),
  ];
  await Promise.all(reads);
  if (checksAsked) runChecks();
  changed();
}

// A read of what is kept for the person, made once and said while in flight: an answer of 200 lands, any other is said.
const readFor = new Set();
function readOnce(key, route, path, saying, land) {
  if (readFor.has(key)) return;
  readFor.add(key); held.reading.set(key, saying);
  get(path).then(r => (r.status === 200 ? land(r.body) : refused(route, r)), () => unfinished(route))
    .finally(() => { held.reading.delete(key); changed(); });
  said();
}

// A declaration read in full: the one a screen opens goes first.
function want(id, first) {
  if (!id || held.asked.includes(id) || queue.includes(id)) { if (first && queue.includes(id)) queue.unshift(...queue.splice(queue.indexOf(id), 1)); return; }
  if (first) queue.unshift(id); else queue.push(id);
  pump();
}
function pump() {
  while (flying.size < AT_ONCE && queue.length) {
    const id = queue.shift(), route = READS.declaration.replace('{id}', id);
    held.asked.push(id); flying.add(id);
    get(workspace(READS.declaration.replace('{id}', encodeURIComponent(id))))
      // A refused declaration is the review's to say (what it tried and what each refusal's code was), not the status line's.
      .then(r => { if (r.status === 200) held.details[id] = r.body; else held.refused[id] = { status: r.status, code: r.code }; },
        () => unfinished(route))
      .finally(() => { flying.delete(id); pump(); changed(); });
  }
  said();
}

// A run the person's action starts: admitted, followed on its events until it exits, then its output read. It answers
// { runId, output }, or { code } saying why it gave none.
async function started(run, payload) {
  const admitted = await call('/workspace/runs', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() }, body: JSON.stringify(admissionOf(run, payload)) });
  const runId = admitted.body?.runId;
  if (typeof runId !== 'string' || !runId) return { code: admitted.code ?? 'HTTP_' + admitted.status };
  const at = '/workspace/runs/' + encodeURIComponent(runId), stop = new AbortController();
  let exit = null;
  try {
    const stream = await fetch(at + '/events/stream?after=0', { credentials: 'same-origin', cache: 'no-store', signal: stop.signal });
    await readEventStream(stream, (kind, event) => { if ((event?.kind ?? kind) === 'run.exited') { exit = event?.payload ?? {}; stop.abort(); } });
  } catch { /* the stream ended or was closed at the exit: the run's own document says how it ended */ }
  const state = exit?.state ?? (await get(at).catch(() => null))?.body?.state;
  if (state !== 'completed') return { runId, code: state ? 'RUN_' + String(state).toUpperCase() : 'RUN_UNFINISHED' };
  // The output may be published a moment after the exit.
  let output = null;
  for (let wait = 0; wait <= 4; wait++) {
    output = await get(at + '/output').catch(() => null);
    if (output?.status === 200) return { runId, output: output.body };
    await new Promise(r => setTimeout(r, 500 * (wait + 1)));
  }
  return { runId, code: output?.code ?? 'HTTP_' + (output?.status ?? 0) };
}

// Run checks: the sample's pages not yet read, a run each, two at a time; then the review kept.
function runChecks() {
  checksAsked = true;
  if (!held.catalogue || held.checking || held.keeping) return;
  held.sample ??= sampleOf(held.catalogue, checks);
  held.pages = pagesOf(held.sample.filter(id => !held.asked.includes(id)));
  held.unread = [];
  held.said.delete('sample'); held.said.delete('keep');
  held.checking = true;
  turn();
}
function turn() {
  while (held.running.size < RUNS_AT_ONCE && held.pages.length) {
    // A declaration a screen has opened since is already read; the page asks for the rest.
    const ids = held.pages.shift().filter(id => !held.asked.includes(id));
    if (!ids.length) continue;
    held.asked.push(...ids); held.running.add(ids);
    started(RUNS.declarations, { capabilityIds: ids, sets: [...SETS] })
      .then(r => r.output ? landedOf(ids, r.output) : { details: {}, refused: {}, unanswered: ids, code: r.code }, () => ({ details: {}, refused: {}, unanswered: ids, code: 'RUN_UNFINISHED' }))
      .then(landed => {
        Object.assign(held.details, landed.details); Object.assign(held.refused, landed.refused);
        // What a run did not answer is not tried: Run checks asks for it again.
        if (landed.unanswered.length) {
          held.unread.push({ ids: landed.unanswered, code: landed.code ?? 'NOT_ANSWERED' });
          held.asked = held.asked.filter(id => !landed.unanswered.includes(id));
        }
      })
      .finally(() => { held.running.delete(ids); changed(); turn(); });
  }
  if (held.checking && !held.running.size && !held.pages.length) { held.checking = false; keep(); }
  said();
}
// The review the checks laid out, kept once every page of the sample is read; a review missing part of it is not kept.
async function keep() {
  const unread = held.unread.flatMap(u => u.ids);
  if (unread.length) { held.said.set('sample', fill(W['sample-unread'], { n: unread.length, code: [...new Set(held.unread.map(u => u.code))].join(', ') })); return changed(); }
  held.keeping = true; said();
  const r = await started(RUNS.review, { review: projected().P.review }).catch(() => ({ code: 'RUN_UNFINISHED' }));
  held.keeping = false;
  if (r.output?.status !== 'KEPT') held.said.set('keep', fill(W['review-unkept'], { code: r.output?.code ?? r.code }));
  changed();
}

// What is read and being read, said in one line; the view is busy while a read or a run is in flight.
function said() {
  const lines = [];
  if (!held.catalogue && !held.said.has(READS.catalogue)) lines.push(W['reading-catalogue']);
  if (held.checking) {
    const done = held.sample.filter(id => held.details[id] || held.refused[id]);
    lines.push(fill(W['reading-sample'], { n: done.length, of: held.sample.length, refused: done.filter(id => held.refused[id]).length }));
  }
  if (held.keeping) lines.push(W['keeping-review']);
  for (const id of flying) if (!held.sample?.includes(id)) lines.push(fill(W['reading-declaration'], { id }));
  lines.push(...held.reading.values());
  lines.push(...[...held.said.values()].filter(Boolean));
  status.textContent = lines.join(' ');
  status.hidden = !lines.length;
  view.setAttribute('aria-busy', String(Boolean(flying.size || held.running.size || held.keeping || held.reading.size || (!held.catalogue && !held.said.size))));
}

// What the screens draw of what is held.
function projected() {
  P ??= projectionsOf({ catalogue: held.catalogue, catalogueAt: held.catalogueAt, details: held.details, refused: held.refused, topology: held.topology, tried: held.asked },
    { checks, surface, measures, changes: held.changes, listed: held.listed, history: held.history });
  return P;
}

// The screen drawn from what is held. Drawn twice: the first drawing makes every subject the screen names, so an index
// over the subjects (a declaration's levels) finds them in the second, which is the one patched onto the page.
let due = false;
function changed() { P = null; if (!due) { due = true; requestAnimationFrame(() => { due = false; draw(); }); } }
function draw() {
  const id = screen(), page = pages[id], query = new URLSearchParams(location.search);
  if (held.catalogue) projected();
  // What is kept for the person is read when its screen first opens.
  if (id === 'trends') readOnce('reviews', READS.reviews, workspace(READS.reviews), W['reading-reviews'], b => { held.history = historyOf(b, departures); });
  if (id === 'changes') readOnce('change-sets', READS.changeSets, workspace(READS.changeSets), W['reading-change-sets'], b => { held.listed = Array.isArray(b?.changeSets) ? b.changeSets : []; });
  const scope = () => scopeOf(page, { files, projections: P?.projections ?? {}, query });
  let s;
  withBlocks(set, () => {
    if (P) { const first = scope().scope; const scratch = document.createElement('div'); for (const b of page.blocks) workspaceBlock(scratch, b, first); }
    const built = scope();
    for (const f of built.found) console.warn('ontology', id, f);
    s = built.scope;
    redraw(top, h => { for (const b of page.top ?? []) workspaceBlock(h, b, s); });
    redraw(left, h => { for (const b of page.panels?.left?.blocks ?? []) workspaceBlock(h, b, s); });
    redraw(body, h => { if (P) for (const b of page.blocks) workspaceBlock(h, b, s); });
  });
  document.title = `${resolve(page.title, s) || id} · ${surface.bar.product} · ${surface.bar.brand}`;
  // The subject a screen opens stays open as reads land: the address names it once it is open, so a finding the
  // reads make worse never moves the screen to another subject (or reads that one too).
  const pinned = new URLSearchParams(location.search);
  for (const [name, d] of Object.entries(page.inputs ?? {})) if (d.from && s.inputs[name] && pinned.get(name) !== s.inputs[name]) pinned.set(name, s.inputs[name]);
  if (P && String(pinned) !== location.search.slice(1)) history.replaceState(null, '', location.pathname + '?' + pinned);
  // A declaration or capability a screen opens is read in full.
  if (P) for (const [name, d] of Object.entries(page.inputs ?? {})) if (['@open/declarations', '@open/capabilities'].includes(d.from) && s.inputs[name]) want(P.ids.get(s.inputs[name]), true);
  // A change set a screen opens is read in full by the run that kept it, and drawn only if it holds to its contract.
  for (const [name, d] of Object.entries(page.inputs ?? {})) if (d.from === '@open/changes' && s.inputs[name]) {
    const kept = held.listed?.find(c => c.id === s.inputs[name]);
    if (kept && !held.changes[kept.id]) readOnce('change-set:' + kept.runId, READS.changeSet, workspace(READS.changeSet).replace('{runId}', encodeURIComponent(kept.runId)),
      fill(W['reading-change-set'], { id: kept.id }), b => {
        if (b?.status !== 'READ' || !b.changeSet || departures('change-set', b.changeSet).length) held.said.set('change-set:' + kept.id, fill(W['change-set-departs'], { id: kept.id }));
        else held.changes[kept.id] = b.changeSet;
      });
  }
  said();
}

// Moving between screens and settings stays in this page, so what is read stays held.
function go(url, push = true) {
  const was = screen();
  if (url.searchParams.get('checks') === 'run') { url.searchParams.delete('checks'); runChecks(); }
  history[push ? 'pushState' : 'replaceState'](null, '', url.pathname + url.search);
  draw();
  if (screen() !== was) window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  // An action that is not available goes nowhere.
  if (a?.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
  if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const url = new URL(a.getAttribute('href'), location.href);
  if (url.origin !== location.origin || !/^\/circuit\/ontology\/[a-z-]+$/.test(url.pathname) || !pages[url.pathname.slice(HOME.length)]) return;
  e.preventDefault(); go(url);
});
// A control the page draws sets the screen's address at once: the form's own fields, the last of each name standing.
const settle = () => { const q = new URLSearchParams(); for (const [k, v] of new FormData(frame)) if (typeof v === 'string') q.set(k, v); go(new URL(location.pathname + '?' + q, location.href)); };
frame.addEventListener('change', e => { if (e.target.closest?.('[data-ws-input]')) settle(); });
frame.addEventListener('submit', e => { e.preventDefault(); settle(); });
window.addEventListener('popstate', () => draw());
// A popup opens while what it explains is pointed at or focused: below it, or above it when the window has no room
// below, and always inside the window. Closed, it takes no room, so no screen scrolls sideways.
const GAP = 6;
let explaining = null;
const explained = n => { for (; n && n !== frame; n = n.parentElement) { const pop = n.querySelector?.(':scope > .om-pop'); if (pop) return pop; } return null; };
function explain(pop) {
  if (pop === explaining) return;
  explaining?.removeAttribute('data-om-open');
  if (!(explaining = pop)) return;
  pop.setAttribute('data-om-open', '');
  const a = pop.parentElement.getBoundingClientRect(), p = pop.getBoundingClientRect(), w = root.clientWidth, h = root.clientHeight;
  const below = a.bottom + GAP, above = a.top - GAP - p.height;
  pop.style.left = Math.max(GAP, Math.min(a.left, w - GAP - p.width)) + 'px';
  pop.style.top = (below + p.height <= h - GAP || above < GAP ? below : above) + 'px';
}
frame.addEventListener('pointerover', e => explain(explained(e.target)));
frame.addEventListener('pointerleave', () => explain(null));
frame.addEventListener('focusin', e => explain(explained(e.target)));
frame.addEventListener('focusout', e => { if (!explained(e.relatedTarget)) explain(null); });
document.addEventListener('scroll', () => explain(null), true);

const first = new URL(location.href);
if (first.searchParams.get('checks') === 'run') { first.searchParams.delete('checks'); history.replaceState(null, '', first.pathname + first.search); }
draw();
await opening();
