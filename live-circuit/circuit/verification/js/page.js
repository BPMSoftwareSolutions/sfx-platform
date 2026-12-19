// @ts-check
/**
 * Formal verification, two views of Explorer: Verify at /circuit/verification and Ledger at /circuit/ledger, a capability
 * opened in Explorer named by ?capability=. The one shell draws the bar, the rail, the trail with Explorer's views and the dock
 * (navigation.json); this page draws its own body in the shell's page and the evidence of what is pressed with the agent's turns in the
 * shell's dock. Every panel is resized by the shared splitter, and every drawing is fitted by the camera.
 *
 * On the live page the capabilities under verification, their obligations and every method's run come from the catalogue's capabilities
 * the needs name (data/needs.json `by`). Opening the page reads only the selected catalogue's list, to say which of them it publishes; it
 * admits no run, starts no job and polls nothing. A capability the catalogue does not yet publish is drawn as not available yet.
 *
 * The local inspection hands the page the design's scenes (display), and the page draws each state with js/view.js, as the replay does.
 */
import { mountShell, theme } from '../../shell.js';
import { morph } from '../../workbench/js/morph.js';
import { resizable } from '../../sej/js/splitter.js';
import { W } from '../../workbench/js/data.js';
import { INDEX, catalogueIndex } from '../../api-catalogue/js/publication.js';
import { camera } from './camera.js';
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
const hrefOf = (v) => (capability ? `${v.address}?${new URLSearchParams({ capability })}` : v.address);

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
  dock(/** @type {HTMLElement | null} */ el) { body = el; if (S.dock !== !!el) { S = { ...S, dock: !!el }; render(); } },
});
// The page's body in the shell's page, and one sidebar kept in the shell's dock while it is open: the evidence of what is pressed above
// the agent's turns, each in its own pane that scrolls, the dock's width the shell's.
const app = document.createElement('div'), panel = document.createElement('div');
app.className = panel.className = 'wb-surface ca-surface fv-surface';
panel.classList.add('fv-sidebar');
shell.page.append(app);
theme.follow((/** @type {string} */ t) => { app.dataset.theme = panel.dataset.theme = t; });
const cam = camera(app, D.look.camera);
new ResizeObserver(() => cam.frame()).observe(app);

let shownSaid = 0;
function render() {
  morph(app, S.live ? liveHtml(D, S) : pageHtml(D, S));
  // The live page has no sidebar of its own yet: the shell's dock says so itself.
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
  S = apply(D, S, t);
  render();
}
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
  render();
}

// The live page: which of the capabilities the needs name the selected catalogue publishes, read once from its list.
S = { ...S, dock: shell.docked() };
render();
fetch(INDEX, { credentials: 'same-origin', cache: 'no-store', redirect: 'error' })
  .then(async (r) => { const b = await r.json().catch(() => null); if (r.status !== 200) throw new Error(b?.error?.code ?? b?.code ?? `HTTP ${r.status}`); return catalogueIndex(b); })
  .then((ix) => { if (S.live) { S = { ...S, published: ix.commands.map((/** @type {any} */ c) => c.id) }; render(); } })
  .catch((/** @type {any} */ e) => { if (S.live) { S = { ...S, unread: String(e?.message ?? e) }; render(); } });
