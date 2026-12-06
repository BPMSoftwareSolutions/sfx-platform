// The ontology maintenance surface (/circuit/ontology/<screen>): one page at every screen's address, the same in the
// browser and the desktop app. It mounts the bar and the sections before it reads anything, then reads the estate only
// through the backends the API host publishes for these screens (READS), at the same paths under /workspace: the
// declarations and the topology when it opens, a declaration in full when a screen opens one, and the sample the checks
// name only when the person runs the checks. Reads go two at a time, the
// one a screen opens first. Every read stays held while the person moves between screens (they move within this page),
// and each screen is projected from what is held (ontology-scope.js, ontology-review.js); a read that is refused or does
// not finish is said on the page. Opening a screen admits no run and writes nothing.
import { pages, blocks, sizes, files, checks, surface } from './ontology-data.js';
import { withBlocks, workspaceBlock, mountSprite, redraw, resolve } from './console-blocks.js';
import { scopeOf, projectionsOf } from './ontology-scope.js';
import { READS, sampleOf } from './ontology-review.js';

const W = surface.words, AT_ONCE = 2, HOME = '/circuit/ontology/';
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

// What is held of the estate: each read as the API host answered it, and each that did not finish.
const held = { catalogue: null, catalogueAt: null, topology: null, details: {}, refused: {}, asked: [], sample: null, said: new Map() };
const queue = [], flying = new Set();
let P = null, checksAsked = false;

async function get(path) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', headers: { accept: 'application/json' } });
  let body = null;
  try { body = await r.json(); } catch { /* a body that is no JSON says nothing more than its status */ }
  return { status: r.status, body, code: typeof body?.error === 'string' ? body.error : body?.error?.code ?? null };
}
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

// A declaration read in full: the one a screen opens goes first; the sample in the order the checks name it.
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
function runChecks() {
  checksAsked = true;
  if (!held.catalogue) return;
  held.sample ??= sampleOf(held.catalogue, checks);
  for (const id of held.sample) want(id, false);
}

// What is read and being read, said in one line; the view is busy while a read is in flight.
function said() {
  const lines = [];
  if (!held.catalogue && !held.said.has(READS.catalogue)) lines.push(W['reading-catalogue']);
  if (held.sample) {
    const done = held.sample.filter(id => held.details[id] || held.refused[id]);
    if (done.length < held.sample.length) lines.push(fill(W['reading-sample'], { n: done.length, of: held.sample.length, refused: done.filter(id => held.refused[id]).length }));
  }
  for (const id of flying) if (!held.sample?.includes(id)) lines.push(fill(W['reading-declaration'], { id }));
  lines.push(...held.said.values());
  status.textContent = lines.join(' ');
  status.hidden = !lines.length;
  view.setAttribute('aria-busy', String(Boolean(flying.size || (!held.catalogue && !held.said.size))));
}

// The screen drawn from what is held. Drawn twice: the first drawing makes every subject the screen names, so an index
// over the subjects (a declaration's levels) finds them in the second, which is the one patched onto the page.
let due = false;
function changed() { P = null; if (!due) { due = true; requestAnimationFrame(() => { due = false; draw(); }); } }
function draw() {
  const id = screen(), page = pages[id], query = new URLSearchParams(location.search);
  if (held.catalogue && !P) P = projectionsOf({ catalogue: held.catalogue, catalogueAt: held.catalogueAt, details: held.details, refused: held.refused, topology: held.topology, tried: held.asked }, { checks, surface, measures });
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
