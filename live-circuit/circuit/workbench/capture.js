// @ts-check
// For the capture tool only, never served (web-assets.mjs lists what Maintenance serves; tools/coverage/capture.mjs hands this module to the
// page it shoots at its own address, beside the page's own modules). A screen of a scene of the circuit maintenance design, drawn by the
// page that stands in the shell. The design's estate the scene stands on (design-estate.js) is played through the page's own step (js/scene.js
// act, each act on the screen the state before it draws, the shell's dock beside the page while it is open: replay.mjs), going on from the
// beat it last drew when the next one asked for comes after it, as a person goes on through a scene. It is then drawn
// by the page's own modules into the surface the page mounted and the dock body the shell handed it: the page's view, morphed in place;
// every panel the page's look declares, made resizable by the splitter the designs share; the drawing framed as the page frames it.
// The page's own reads are held unanswered by the capture tool, so the page reads nothing and admits nothing.
import { view } from './js/app.js';
import { W } from './js/data.js';
import { morph } from './js/morph.js';
import { drawEstate } from './js/estate.js';
import { framing, setBox } from './js/camera.js';
import { agentDockOf } from './js/agentview.js';
import { dockHtmlOf } from './js/repairs.js';
import { resizable } from '../sej/js/splitter.js';
import { designEstate } from './design-estate.js';
import { playTo } from './replay.mjs';

/** @type {Promise<any> | null} */
let estate = null;
/** Where the last scene played here stands, so the next beat of it plays on from there, as a person goes on through it. @type {{ scene: string, S: any, done: number } | null} */
let played = null;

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
 * @param {{ bundle: string, scene: string, beat: string }} o the design's bundle (the capture tool serves it), the scene's id in it, and the beat
 * @returns {Promise<{ view: string, dock: boolean }>}
 */
export async function show(o) {
  estate ??= Promise.all([fetch(o.bundle).then((r) => r.json()), fetch('/circuit/console/registry.json').then((r) => r.json())]).then(([design, reg]) => designEstate(design, reg.emblems ?? {}));
  const D = await estate;
  const scene = D.scenes?.[o.scene];
  if (!scene) throw new Error(`the design's estate has no scene ${o.scene}`);
  const on = playTo(D, scene, o.beat, played?.scene === o.scene ? played : null);
  played = { scene: o.scene, ...on };
  const S = on.S;
  // The shell's dock stood open or closed first: the page draws its own state again when it does, and this beat's is drawn over it.
  const dock = agentDockOf(S, D) || (S.repair?.open ? dockHtmlOf(S, D) : '');
  const body = await dockTo(!!dock);
  const app = /** @type {HTMLElement} */ (document.querySelector('.wb-surface .app'));
  morph(app, view(S, D, { estate: S.view === 'estate' ? drawEstate(S, D) : undefined }));
  app.removeAttribute('aria-busy');
  resizable(app, W.look.panels, { key: 'cm-panels', words: W.surface.split });
  // The dock: the authoring agent's while it builds, else the repair agent's while it is open, in the body the shell hands the page.
  if (body && dock) {
    const surface = /** @type {HTMLElement} */ (document.querySelector('.wb-surface:not(.wb-dock)'));
    let on = /** @type {HTMLElement | null} */ (body.querySelector('.wb-surface.wb-dock'));
    if (!on) { on = document.createElement('div'); on.className = 'wb-surface wb-dock'; body.replaceChildren(on); }
    on.dataset.theme = surface.dataset.theme ?? '';
    morph(on, dock);
  }
  // The drawing framed as the page frames it while following: what is open.
  const svg = /** @type {SVGSVGElement | null} */ (app.querySelector('.canvas > svg')), cv = /** @type {HTMLElement | null} */ (app.querySelector('.canvas'));
  if (svg && cv) setBox(svg, framing(svg, cv.clientWidth, cv.clientHeight, D.look.camera));
  return { view: S.view, dock: !!dock };
}
