// @ts-check
// For the capture tool only, never served (web-assets.mjs lists what the coding agent serves; tools/coverage/capture.mjs hands this module to
// the page it shoots at its own address, beside the page's own modules). A screen of a scene of the coding agent design, drawn by the page
// that stands in the shell. The scene is played in the capture tool through the page's own step, as the scenes test plays it (replay.mjs
// play: the design's kept conversations, lines and outputs answering each read), and the state after the screen's beat is handed here with
// the design's estate, files and examples the replay stands them in with. It is drawn as the page draws a state (js/page.js draw): the page's
// render morphed in place, the conversation made resizable, each run's circuit painted into its box, the dock in the body the shell hands the
// page, the view scrolled as the page scrolls it. The shell's list of conversations is the page's own, read from the list the capture tool
// answers with the beat's; every other read is held unanswered, so the page reads nothing more and admits nothing.
import { render } from './js/app.js';
import { W } from './js/data.js';
import { engineOf } from './js/program.js';
import { morph, paintOnce } from '../workbench/js/morph.js';
import { resizable } from '../sej/js/splitter.js';
import { W as MW } from '../workbench/js/data.js';
import { layoutCircuit } from '../workbench/js/layout.js';
import { drawCircuit, glyph, cut } from '../workbench/js/draw.js';
import { routeOf, lightsOf } from '../workbench/js/lights.js';
import { J } from '../sej/js/data.js';

/** Maintenance's engine, as the page loads it (js/page.js loadEngine), with the console's emblems. @type {Promise<any> | null} */
let engine = null;

/** Wait for the shell's dock to stand open or closed, by its own Agent. @param {boolean} open */
async function dockTo(open) {
  const body = () => /** @type {HTMLElement | null} */ (document.querySelector('.pp-dock-body'));
  if (!!body() === open) return body();
  /** @type {HTMLElement | null} */ (document.querySelector('[data-pp-command="agent"]'))?.click();
  for (let i = 0; i < 100 && !!body() !== open; i += 1) await new Promise((r) => setTimeout(r, 20));
  if (!!body() !== open) throw new Error(`the shell's dock did not ${open ? 'open' : 'close'}`);
  return body();
}

/**
 * Draw the screen a scene's beat leaves, in the page that stands here.
 * @param {{ beat: string }} o where the capture tool serves the beat: { S, estate, files, examples }
 */
export async function show(o) {
  const r = await fetch(o.beat);
  if (!r.ok) throw new Error(`${o.beat} answered ${r.status}`);
  const { S, estate, files, examples } = await r.json();
  engine ??= fetch('/circuit/console/registry.json').then((x) => x.json()).then((reg) => engineOf(MW, { layoutCircuit, drawCircuit, glyph, cut, routeOf, lightsOf, emblems: reg.emblems ?? {}, J }));
  const WX = { ...W, cm: await engine, estate, files, examples };
  // The shell's dock stood open or closed first: the page draws its own state again when it does, and this beat's is drawn over it.
  const body = await dockTo(!!S.repair?.open);
  const surface = /** @type {HTMLElement} */ (document.querySelector('.ca-surface:not(.ca-dock-surface)'));
  const root = /** @type {HTMLElement} */ (surface.querySelector('.ca-root'));
  const drawn = render(S, WX, true);
  morph(root, drawn.html);
  resizable(root, W.look.panels, { key: 'ca-panels', words: W.surface.split });
  if (body && S.repair?.open) {
    let at = /** @type {HTMLElement | null} */ (body.querySelector('.ca-dock-surface'));
    if (!at) { at = document.createElement('div'); at.className = 'ca-surface ca-dock-surface'; body.replaceChildren(at); }
    at.dataset.theme = surface.dataset.theme ?? '';
    morph(at, drawn.agent);
  }
  for (const box of root.querySelectorAll('.ca-circuit[data-preserve-children]')) {
    const run = box.getAttribute('data-t')?.slice('circuit:'.length);
    const svg = run && S.circuits[run]?.svg;
    if (svg) paintOnce(/** @type {HTMLElement} */ (box), svg, (/** @type {string} */ markup) => markup.replace(/ data-cmd="[^"]*"/g, ''));
  }
  for (const el of surface.querySelectorAll('.ca-circuit, .ca-bp')) /** @type {HTMLElement} */ (el).dataset.theme = surface.dataset.theme ?? 'dark';
  root.removeAttribute('aria-busy');
  // The view as the page leaves it: a project's page at its top, a conversation following its latest at its end.
  const v = /** @type {HTMLElement | null} */ (root.querySelector('.wb-view'));
  if (v) v.scrollTop = v.closest('[data-wb-route]')?.getAttribute('data-wb-route') === 'project' ? 0 : S.screen.follow ? v.scrollHeight : v.scrollTop;
  return { at: S.at, project: S.project, dock: !!S.repair?.open };
}
