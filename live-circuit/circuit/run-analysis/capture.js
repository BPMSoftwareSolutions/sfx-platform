// @ts-check
// For the capture tool only, never served (web-assets.mjs lists what Run analysis serves; tools/coverage/capture.mjs hands this module to the
// page it shoots at its own address, beside the page's own modules). A screen of a scene of the Run analysis design, drawn by the page that
// stands in the shell. The scene is played in the capture tool through the page's own step, as the scenes test plays it (replay.mjs: every
// read the page names answered as the design's run answered it), and the state after the screen's beat is handed here. It is drawn as the
// page draws a state (js/page.js draw): the page's view morphed into its root, every panel its look declares made resizable in the surface's
// words, the dock drawn into the body the shell hands the page while it is open, and the run's circuit framed as the page's camera frames it.
// The design keeps each circuit it read with its emblems pinned ({ id, sha256 }); each is drawn as the page's own circuit read resolves it
// (js/page.js circuitLoad, workbench/js/circuit-of.js emblemsDrawn): the console's picture of that subject, or none.
// The page keeps its own state and redraws it each second (its clock): the screen is drawn into a root of its own put in the page's place,
// so the page's drawing goes on beside the screen and never over it. The page's reads are held unanswered by the capture tool, so it reads
// and admits nothing.
import { view } from './js/app.js';
import { R as D } from './js/data.js';
import { dockHtmlOf } from './js/dock.js';
import { morph } from '../workbench/js/morph.js';
import { resizable } from '../sej/js/splitter.js';
import { framing, setBox } from '../workbench/js/camera.js';
import { emblemsDrawn } from '../workbench/js/circuit-of.js';

/** The console's emblem art by subject ID, as the page reads it. @type {Promise<Record<string, string>> | null} */
let art = null;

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
 * @param {{ beat: string }} o where the capture tool serves the beat: { S }
 */
export async function show(o) {
  const r = await fetch(o.beat);
  if (!r.ok) throw new Error(`${o.beat} answered ${r.status}`);
  const { S } = await r.json();
  const emblems = await (art ??= fetch('/circuit/console/registry.json').then((x) => x.json()).then((x) => x.emblems ?? {}));
  for (const a of Object.values(S.answers ?? {})) if (Array.isArray(/** @type {any} */ (a)?.value?.providers)) /** @type {any} */ (a).value = emblemsDrawn(/** @type {any} */ (a).value, emblems);
  // The shell's dock stood open or closed first: the page draws its own state again when it does, and this beat's is drawn after it.
  const body = await dockTo(!!S.repair?.open);
  const surface = /** @type {HTMLElement} */ (document.querySelector('.ra-surface'));
  let root = /** @type {HTMLElement} */ (surface.querySelector('.ra-root[data-capture]'));
  if (!root) {
    const page = /** @type {HTMLElement} */ (surface.querySelector('.ra-root'));
    root = document.createElement('div');
    root.className = 'ra-root';
    root.dataset.capture = '';
    page.replaceWith(root);
  }
  morph(root, view(S, D));
  const P = D.surface.shell.panel;
  for (const p of D.look.panels) resizable(root, [p], { key: 'ra-panels', words: { handle: P.handle.replace('{panel}', P.names[p.id] ?? p.id), collapsed: P.collapsed } });
  if (body && S.repair?.open) morph(body, dockHtmlOf(S, D));
  root.removeAttribute('aria-busy');
  // The run's circuit framed as the page's camera frames what is open, following it.
  const svg = /** @type {SVGSVGElement | null} */ (root.querySelector('.cx-canvas > svg'));
  const cv = svg?.parentElement;
  if (svg && cv?.clientWidth) setBox(svg, framing(svg, cv.clientWidth, cv.clientHeight, D.cm.look.camera));
  return { tabs: S.tabs.map((/** @type {any} */ t) => t.kind), dock: !!S.repair?.open };
}
