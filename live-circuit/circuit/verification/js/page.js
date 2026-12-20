// @ts-check
/**
 * Formal verification, two views of Explorer: Verify at /circuit/verification and Ledger at /circuit/ledger, a capability
 * opened in Explorer named by ?capability=. The one shell draws the bar, the rail, the trail with Explorer's views and the dock
 * (navigation.json); this page draws its own body in the shell's page and the evidence of what is pressed with the agent's turns in the
 * shell's dock. Every panel is resized by the shared splitter, and every drawing is fitted by the camera.
 *
 * A selected subject uses Explorer's published reads and the engine's inspection. Until it is read the page shows the catalogue
 * needs. Opening admits no run, starts no job and polls nothing.
 *
 * The local inspection hands the page the design's scenes (display), and the page draws each state with js/view.js, as the replay does.
 */
import { mountShell, theme } from '../../shell.js';
import { beginAttempt, bindAttempts, attemptIndex } from './attempts.js';
import { morph } from '../../workbench/js/morph.js';
import { resizable } from '../../sej/js/splitter.js';
import { W } from '../../workbench/js/data.js';
import { INDEX, catalogueIndex } from '../../api-catalogue/js/publication.js';
import { camera } from './camera.js';
import { inspectedPage, readInspection } from './live.js';
import { apply, dockHtml, liveHtml, pageHtml, targets, typeIn } from './view.js';
import navigation from '../../shell/data/navigation.json' with { type: 'json' };
import languages from '../../agent/data/languages.json' with { type: 'json' };
import kernels from '../../sej/data/kernels.json' with { type: 'json' };
import surface from '../data/surface.json' with { type: 'json' };
import look from '../data/look.json' with { type: 'json' };
import glyphs from '../data/glyphs.json' with { type: 'json' };
import uses from '../data/uses.json' with { type: 'json' };
import needs from '../data/needs.json' with { type: 'json' };
import dispositions from '../../sej/data/dispositions.json' with { type: 'json' };
import rules from '../data/rules.json' with { type: 'json' };

const place = /** @type {any} */ (navigation.places.find((p) => p.id === surface.place));
// Explorer's views as the navigation names them; this page draws the two the surface names.
const mine = place.views.items.filter((/** @type {any} */ v) => surface.views.some((x) => x.id === v.id));
const here = mine.find((/** @type {any} */ v) => v.address === location.pathname) ?? mine[0];
const query = new URLSearchParams(location.search);
const capability = query.get('capability') ?? '';
/** Each of Explorer's views at its address, with the capability open. @param {any} v */
const hrefOf = (v) => {
  const selection = new URLSearchParams();
  for (const key of ['capability', 'namespace', 'scenario', 'doc', 'run', 'child', 'source', 'digest']) {
    if (query.has(key) && (mine.includes(v) || !['source', 'digest'].includes(key))) selection.set(key, query.get(key) ?? '');
  }
  return selection.size ? `${v.address}?${selection}` : v.address;
};

/** The page's data: the surface's own, and what this repository keeps that its drawing reads. @type {any} */
let D = {
  surface, look, glyphs, uses: uses.uses, needs: needs.needs, needsAbout: needs.about, dispositions, rules, acts: [], capabilities: [], scenes: {},
  shell: { places: navigation.places, bar: navigation.bar, dock: navigation.dock, rail: navigation.rail, trail: navigation.trail },
  languages: { json: languages.languages.json, java: languages.languages.java, sql: languages.languages.sql, tsql: languages.languages.sql },
  cm: { ...W, kernels, strip: W.surface.panels.strip, panels: W.surface.panels },
};
/** The live page's state: the capability, the view, and what the catalogue's list said. @type {any} */
let S = { live: true, view: here.id, capability, published: null, unread: '', dock: false, said: [], form: {} };

let body = /** @type {HTMLElement | null} */ (null);
const shell = mountShell({
  place: surface.place, view: here.id, subject: capability || null,
  views: Object.fromEntries(place.views.items.map((/** @type {any} */ v) => [v.id, hrefOf(v)])),
  reload: () => location.reload(),
  dock(/** @type {HTMLElement | null} */ el) {
    // mountShell restores an open dock synchronously, before the page and camera exist.
    if (S.live) return false;
    body = el;
    if (S.dock !== !!el) { S = { ...S, dock: !!el }; render(); }
  },
});
// The page's body in the shell's page, and one sidebar kept in the shell's dock while it is open: the evidence of what is pressed above
// the agent's turns, each in its own pane that scrolls, the dock's width the shell's.
const app = document.createElement('div'), panel = document.createElement('div');
app.className = panel.className = 'wb-surface ca-surface fv-surface';
panel.classList.add('fv-sidebar');
shell.page.append(app);
bindAttempts(shell);
theme.follow((/** @type {string} */ t) => { app.dataset.theme = panel.dataset.theme = t; });
const cam = camera(app, D.look.camera);
new ResizeObserver(() => cam.frame()).observe(app);

let shownSaid = 0;
function render() {
  morph(app, S.live ? liveHtml(D, S) : pageHtml(D, S));
  // The shell owns the empty dock while a selection is being read.
  if (body && !S.live) {
    if (panel.parentNode !== body) body.append(panel);
    morph(panel, dockHtml(D, S));
  } else panel.remove();
  // Every panel the page and its sidebar draw, each with its handle: the sidebar's stands in the shell's dock.
  resizable(document.body, D.look.panels, { key: 'fv-panels', words: D.surface.panels });
  cam.frame();
  // The agent's newest turn, in sight as it lands.
  if (!S.live && S.said.length !== shownSaid) { [...panel.querySelectorAll('.fv-dock .rp-item')].at(-1)?.scrollIntoView({ block: 'end' }); shownSaid = S.said.length; }
  requestAnimationFrame(() => cam.frame());
}

/** @param {string} t @param {Element | null} [from] */
function dispatch(t, from = null) {
  if (t.startsWith('cam:')) { cam.command(t.slice(4), from); return; }
  if (t === 'agent') { shell.command('agent'); return; }
  const previous = S.view;
  if (D.inspected && t === 'attempts') {
    S = { ...S, index: S.index ? null : attemptIndex() };
    render();
    return;
  }
  const work = D.inspected && /^(derive$|verify:|run:)/.test(t);
  const record = work ? beginAttempt('verification', S.cap, {revision:D.inspected.digest}) : null;
  const count = S.inspections?.length ?? 0;
  try {
    S = apply(D, S, t);
    if (record) {
      const ran = (S.inspections ?? []).slice(count);
      const checked = ran.reduce((/** @type {number} */ n, /** @type {any} */ r) => n + r.items, 0);
      record(ran.some((/** @type {any} */ r) => r.disposition === D.dispositions.claims.fixtures?.fails) ? 'different' :
        checked || t === 'derive' ? 'checked' : 'unconfirmed', { checked });
      if (S.index) S.index = attemptIndex();
    }
  } catch (error) {
    record?.('failed');
    throw error;
  }
  if (D.inspected) {
    if (S.dock !== shell.docked()) shell.command('agent');
    if (previous !== S.view) {
      const to = mine.find((/** @type {any} */ v) => v.id === S.view);
      history.pushState(null, '', hrefOf(to));
      shell.update({ view: S.view });
    }
  }
  render();
}
// Switching between the two views of this inspection preserves the methods already run in memory.
shell.root.addEventListener('click', (ev) => {
  if (!D.inspected || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  const href = /** @type {Element} */ (ev.target).closest('a')?.getAttribute('href');
  const to = mine.find((/** @type {any} */ v) => hrefOf(v) === href);
  if (!to) return;
  ev.preventDefault();
  ev.stopPropagation();
  dispatch('view:' + to.id);
}, true);
window.addEventListener('popstate', () => {
  const to = mine.find((/** @type {any} */ v) => v.address === location.pathname);
  if (!D.inspected || !to) return;
  S = apply(D, S, 'view:' + to.id);
  shell.update({ view: S.view });
  render();
});
/** A press on the page or in the dock: only what the page draws for pressing now. @param {MouseEvent} ev */
function pressed(ev) {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-t]'));
  if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || S.live) return;
  const t = /** @type {string} */ (el.getAttribute('data-t'));
  if (t.startsWith('cam:')) { cam.command(t.slice(4), el); return; }
  if (cam.dragged()) return;
  if (targets(D, S).has(t)) dispatch(t, el);
}
app.addEventListener('click', pressed);
shell.root.addEventListener('click', (ev) => { if (body?.contains(/** @type {Node} */ (ev.target))) pressed(ev); });
document.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (!S.live && el.dataset.form && (app.contains(el) || body?.contains(el))) S = typeIn(S, `input:${el.dataset.form}`, el.value);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && document.body.classList.contains('fv-expanded')) { cam.command('expand', app.querySelector('.fv-over .fv-canvas')); return; }
  // A part of a drawing with the keyboard's focus is pressed with Enter or Space, as a button is.
  const on = /** @type {HTMLElement} */ (ev.target).closest?.('svg [data-t], .tile[data-t], .chip[data-t], .fv-card-i[data-t]');
  if (!S.live && on && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); const t = /** @type {string} */ (on.getAttribute('data-t')); if (targets(D, S).has(t)) dispatch(t, on); }
});

/** The local inspection's: the design's scenes and one of their states, drawn as the replay draws them. @param {any} data @param {any} state */
export function display(data, state) {
  D = data;
  S = { ...state, dock: state.dock };
  // The trail stands on the view and the capability the state has open, as Explorer's views name them.
  const cap = S.cap ?? capability;
  shell.update({ view: S.view, subject: cap || null, views: Object.fromEntries(place.views.items.map((/** @type {any} */ v) => [v.id, cap ? `${v.address}?${new URLSearchParams({ capability: cap })}` : v.address])) });
  if (shell.docked() !== !!S.dock) shell.command('agent');
  else if (S.dock && !body) shell.redock();
  render();
}

/** @param {string} path */
async function read(path) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
  const b = await r.json().catch(() => null);
  if (!r.ok || !b) {
    const code = b?.error?.code ?? b?.code;
    throw Object.assign(Error(typeof code === 'string' && /^[A-Z_0-9]+$/.test(code) ? code : `HTTP ${r.status}`), { status: r.status });
  }
  return b;
}
/** @param {string} path */
async function text(path) {
  const r = await fetch(path, { credentials: 'same-origin', redirect: 'error' });
  if (!r.ok) throw Error(`HTTP ${r.status}`);
  return r.text();
}

async function openSelection() {
  try {
    const context = await readInspection(query, { read, text, signal: new AbortController().signal });
    if (!S.live) return;
    const page = inspectedPage(D, context, here.id, query.get('digest'));
    const next = { ...page.state, dock: shell.docked() };
    // Check that the projection can actually be drawn before replacing the availability view.
    pageHtml(page.D, next);
    D = page.D;
    S = next;
    if (shell.docked()) shell.redock();
    render();
    return;
  } catch (error) {
    if (!S.live) return;
    const reason = String(/** @type {Error} */ (error).message);
    S = { ...S, failed: /^[A-Z_0-9 ]+$/.test(reason) ? reason : 'CIRCUIT_SOURCE_UNREAD' };
    render();
  }
  await availability();
}

async function availability() {
  try {
    const ix = catalogueIndex(await read(INDEX));
    if (S.live) S = { ...S, published: ix.commands.map((/** @type {any} */ c) => c.id) };
  } catch (error) {
    if (S.live) S = { ...S, unread: String(/** @type {Error} */ (error).message) };
  }
  if (S.live) render();
}

S = { ...S, dock: shell.docked() };
render();
if (capability || query.has('doc')) void openSelection();
else void availability();
