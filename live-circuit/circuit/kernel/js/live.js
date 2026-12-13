// @ts-check
/**
 * Try it (live.html): one converted file live in a page of its own, which the Frontend kernel view keeps in a frame over a file page's
 * live pane (agent/js/page.js), so a redraw of the view never reloads it. On the left the console's own file, on the right its sources
 * through the frontend kernel, as the client serves them (the manifest's sources, kernel/sources/), both on the module's live example (the
 * input its kept parity ran on), with the browser's own hosts: real time and timers for a machine, the page's own elements for a view. A
 * person presses either side as they would the console; the view's buttons press one of the module's live controls (its `live` data, the
 * same actions parity presses) on both sides in order. Under each side, what it handed out of its ports. The words are the view's
 * (agent/frontend/data/surface.json, its parity section).
 *
 *   live.html?module=<id>&theme=dark|light      the view posts { control: <id> } to press a control
 */
import { verifiedSources } from './boot.js';
import { createKernel } from './kernel.js';
import { hostsOf } from './hosts.js';
import { fill } from '../../sej/js/model.js';

const q = new URLSearchParams(location.search);
document.documentElement.dataset.theme = q.get('theme') === 'light' ? 'light' : 'dark';
/**
 * A read that failed, or was cut off as the view took its frame away: said in the page, and nothing more is done, so it throws nothing.
 * @param {any} e @returns {Promise<never>}
 */
const failed = (e) => { const p = document.createElement('p'); p.className = 'lv-failed'; p.textContent = String(e?.message ?? e); document.body.prepend(p); return new Promise(() => {}); };
const get = (/** @type {string} */ p) => fetch(new URL(p, new URL('../', import.meta.url)), { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${p}: ${r.status}`)))).catch(failed);

const reg = await get('registry.json');
const ids = reg.documents.filter((/** @type {any} */ d) => d.as === 'module').map((/** @type {any} */ d) => d.file);
const file = ids.find((/** @type {string} */ f) => f.endsWith(`/${q.get('module')}.json`)) ?? ids[0];
const [data, K, KS, surface] = await Promise.all([get(file), get(reg.documents.find((/** @type {any} */ d) => d.as === 'kernel').file), get('../sej/data/kernels.json'), get('../agent/frontend/data/surface.json')]);
const written = await get(reg.documents.find((/** @type {any} */ d) => d.as === 'written' && d.file.endsWith(`/${data.id}.json`)).file);
const m = { ...data, ...written };
const parity = await get(reg.documents.find((/** @type {any} */ d) => d.as === 'parity' && d.file.endsWith(`/${m.id}.json`)).file);
const loaded = Object.fromEntries(await Promise.all(m.sources.map(async (/** @type {string} */ s) => [s, await get(reg.documents.find((/** @type {any} */ d) => d.as === 'source' && d.file.endsWith(`/${s}.json`)).file)])));
const sources = await get('manifest.json').then((manifest) => verifiedSources(manifest, written, parity, loaded)).catch(failed);
const W = surface.parity;
const ex = m.examples[m.live.example], input = parity.revisions.find((/** @type {any} */ r) => r.digest === m.revision.digest).examples[m.live.example].input;
const profiles = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, KS.profiles[h.id]]));
const contracts = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));

const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const el = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const A = el('a'), B = el('b'), logA = el('out-a'), logB = el('out-b');
el('head-a').textContent = `${W.sideA} · ${m.file}`;
el('head-b').textContent = `${W.sideB} · ${fill(W.sources, { n: m.sources.length })}`;
for (const h of document.querySelectorAll('[data-handed]')) h.textContent = W.handed;
/** What a side handed out, newest first, the last few. @param {HTMLElement} log @param {string} port @param {any} v */
const handed = (log, port, v) => {
  const li = document.createElement('li');
  li.innerHTML = `<b>${esc(port)}</b> <code>${esc(v === undefined || v === null ? '' : JSON.stringify(v).slice(0, 140))}</code>`;
  log.prepend(li);
  while (log.children.length > 6) log.lastElementChild?.remove();
};

const mod = await import(new URL(`../../${m.copy}`, import.meta.url).pathname).catch(failed);
const kernel = createKernel({ app: m.app, sources, profiles, hosts: hostsOf(document), contracts });
for (const port of Object.keys(m.app.ports).filter((p) => m.app.ports[p].out)) kernel.on(port, (/** @type {any} */ d) => handed(logB, port, d));
kernel.on('failed', (/** @type {any} */ f) => handed(logB, 'failed', f?.outcome ?? f));
kernel.on('fault', (/** @type {any} */ f) => handed(logB, 'fault', f?.caught?.errors?.[0]?.message ?? f));

/** @type {any} */ let clock = null;
if (m.original.kind === 'machine') {
  // The class on its own defaults (performance.now and setTimeout), the kernel on its clock and timer hosts: each keeps its own time.
  const step = ex.actions.find((/** @type {any} */ a) => a.method === 'new');
  const Class = mod[m.original.call];
  const given = { ...step.with, timeline: input.timeline };
  clock = new Class(...m.original.construct.map((/** @type {any} */ c) => {
    if (c.data) return given[c.param];
    if (c.port) return (/** @type {any} */ x) => handed(logA, c.port, x);
    return Object.fromEntries(c.options.filter((/** @type {any} */ x) => x.data && given[x.key] != null).map((/** @type {any} */ x) => [x.key, given[x.key]]));
  }));
  await kernel.raise(step.port, { ...step.with, timeline: input.timeline });
  A.innerHTML = B.innerHTML = '<div class="lv-bar"><i></i></div><p class="lv-at"></p><pre class="lv-fields"></pre>';
  const show = (/** @type {HTMLElement} */ side, /** @type {any} */ c) => {
    if (!c) return;
    /** @type {HTMLElement} */ (side.querySelector('.lv-bar > i')).style.width = `${(100 * c.position) / input.timeline.duration}%`;
    /** @type {HTMLElement} */ (side.querySelector('.lv-at')).textContent = fill(W.position, { position: Math.round(c.position), duration: input.timeline.duration, index: c.index, frames: input.timeline.frames.length, rate: c.rate });
    /** @type {HTMLElement} */ (side.querySelector('.lv-fields')).textContent = JSON.stringify({ index: c.index, position: Math.round(c.position), rate: c.rate, paused: c.paused, done: c.done });
  };
  const frame = () => { show(A, clock); show(B, kernel.state()[m.original.state]); requestAnimationFrame(frame); };
  frame();
} else {
  // The function on the example's declaration, on the left; the kernel's region on the right, opened on the same data.
  const { deck, detail } = input;
  const args = { root: A, deck, detail, [m.original.out?.navigate ?? 'navigate']: (/** @type {any} */ t) => handed(logA, 'navigate', t) };
  mod[m.original.call](...m.original.open.map((/** @type {string} */ n) => /** @type {any} */ (args)[n]));
  await kernel.mount(m.original.region, B);
  await kernel.raise('open', { deck, detail });
}

/** The tree at a path of member labels. @param {Element} root @param {string[]} at */
function treeAt(root, at) {
  let t = root.querySelector(':scope > details.authority-tree');
  for (const label of at) {
    if (!t) return null;
    t = [...t.querySelectorAll(':scope > .authority-children > details.authority-tree')].find((d) => (d.querySelector(':scope > summary')?.textContent ?? '').startsWith(`${label} · `)) ?? null;
  }
  return t;
}
/** The element a view action presses on one side. @param {Element} root @param {any} a */
function elementOf(root, a) {
  if (a.do === 'toggle') return treeAt(root, a.at)?.querySelector(':scope > summary') ?? null;
  if (a.do === 'more') return treeAt(root, a.at)?.querySelector(':scope > button') ?? null;
  if (a.do === 'json') return [...root.querySelectorAll(':scope > details:not(.authority-tree)')].at(-1)?.querySelector(':scope > summary') ?? null;
  if (a.do === 'link') return [...root.querySelectorAll(':scope > nav a')].at(a.n) ?? null;
  return null;
}
/** One action on both sides, as the parity bench plays it. @param {any} a */
async function act(a) {
  if (a.method) {
    const args = (a.args ?? []).map((/** @type {any} */ x) => (typeof x === 'string' && x.startsWith('@') ? () => handed(logA, x.slice(1), null) : x));
    try { clock[a.method](...args); } catch (e) { handed(logA, 'failed', m.original.throws?.[String(/** @type {any} */ (e).message)] ?? String(/** @type {any} */ (e).message)); }
    await kernel.raise(a.port, a.with ?? null);
    return;
  }
  for (const side of [A, B]) {
    const at = /** @type {HTMLElement | null} */ (elementOf(side, a));
    if (!at) continue;
    // A summary toggles its details on a click, an anchor follows its handler: the browser's own click, as a person's.
    at.click();
    await new Promise((ok) => setTimeout(ok, 60));
  }
}
let busy = Promise.resolve();
addEventListener('message', (ev) => {
  if (ev.origin !== location.origin) return;
  const c = m.live.controls.find((/** @type {any} */ x) => x.id === ev.data?.control);
  if (!c) return;
  busy = busy.then(async () => { for (const a of c.actions) await act(a); });
});
// A link inside the left side's declaration stays on the page, as the console's own navigation does.
A.addEventListener('click', (ev) => { if (/** @type {HTMLElement} */ (ev.target).closest('a[href="#"]')) ev.preventDefault(); });
document.body.dataset.ready = '1';
