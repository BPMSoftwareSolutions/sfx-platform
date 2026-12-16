// @ts-check
// For the capture tool only, never served (web-assets.mjs lists what the API catalogue serves; tools/coverage/capture.mjs hands this module
// to the page it shoots at its own address, beside the page's own modules). A screen of a scene of the API catalogue maintenance design or of
// the capability foundation design's Lifecycle, drawn by the page that stands in the shell. The catalogue and estate the scene stands on are
// the design's, as the scenes tests read them (design-answers.mjs sceneD; the Lifecycle's runs, the answers they read and the capabilities
// they run from the design's Lifecycle bundle, as lifecycle.test.mjs reads them, and its circuits' emblems as the page resolves them). Each is played through the page's own step: a catalogue
// scene by replay.mjs playTo (each act on the screen the state before it draws, the shell's dock beside the page while it is open), a
// Lifecycle scene by lifecycle-replay.mjs (each act reached where the page draws it), going on from the beat it last drew when the next one
// asked for comes after it. It is then drawn as the page draws a state (js/page.js render): the page's view morphed in place, the Lifecycle
// folded to the width it is drawn at and its invocations linked, every panel the page's look declares made resizable, the dock in the body
// the shell hands the page, and the drawing framed as the page frames it while following. The page's own reads are held unanswered by the
// capture tool, so it reads and admits nothing.
import { view } from './js/app.js';
import { A } from './js/data.js';
import { readerData, readerStart, readerStep, readerView } from './js/reader-review.js';
import { W as agentWords } from '../agent/js/data.js';
import { engineOf } from '../agent/js/program.js';
import { J } from '../sej/js/data.js';
import { drawCircuit, glyph, cut } from '../workbench/js/draw.js';
import { layoutCircuit } from '../workbench/js/layout.js';
import { W } from '../workbench/js/data.js';
import { morph } from '../workbench/js/morph.js';
import { framing, setBox } from '../workbench/js/camera.js';
import { resizable } from '../sej/js/splitter.js';
import { dockHtmlOf } from './js/dock.js';
import { connect as lcConnect } from './js/lifecycle-fold.js';
import { sceneD } from './design-answers.mjs';
import { playTo, act, screenOf } from './replay.mjs';
import { lifecyclePlayer } from './lifecycle-replay.mjs';

/** The design's estate for each bundle asked for, read once. @type {Map<string, Promise<any>>} */
const estates = new Map();
/** Where the last scene played here stands, so the next beat of it plays on from there. @type {{ scene: string, S: any, done: number } | null} */
let played = null;

/** @param {string} url */
const json = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r.json(); });

/**
 * The estate a scene stands on: the catalogue design's, and for a Lifecycle scene its runs too, with the page's own step to play it.
 * @param {{ bundle: string, lifecycle?: string }} o
 */
function estateOf(o) {
  const k = `${o.bundle}|${o.lifecycle ?? ''}`;
  if (!estates.has(k)) estates.set(k, (async () => {
    const design = await json(o.bundle);
    if (!o.lifecycle) return { D: sceneD(A, W, design), scenes: null, player: null };
    const [bundle, reg] = await Promise.all([json(o.lifecycle), json('/circuit/console/registry.json')]);
    // As the page holds it (js/page.js): the console's emblems, which each emblem the Lifecycle's circuits pin is drawn as.
    const D = { ...sceneD(A, W, design), lifecycle: { ...A.lifecycle, emblems: reg.emblems ?? {}, runs: bundle.runs, capOf: bundle.capOf, answers: bundle.answers } };
    return { D, scenes: bundle.scenes, player: lifecyclePlayer(D) };
  })());
  return /** @type {Promise<any>} */ (estates.get(k));
}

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
 * @param {{ bundle: string, lifecycle?: string, reader?: string, scene: string, beat: string, press?: string }} o the design's bundle (the capture tool serves it), the
 *   Lifecycle's bundle for a Lifecycle scene, the scene's id in its bundle, the beat (`<chapter>/<beat>`), and a press a person makes on
 *   the screen it leaves, where the capture tool reaches a panel that way (its target, pressed through the page's own step)
 */
export async function show(o) {
  if (o.reader) {
    if (!estates.has(o.reader)) estates.set(o.reader, json(o.reader).then(record => ({
      record, data:readerData(record,engineOf(W,{drawCircuit,glyph,cut,layoutCircuit,J}),agentWords,true)
    })));
    const {record,data} = await estates.get(o.reader);
    const sc = record.scenes[o.scene];
    let state = readerStart(), reached = false;
    outer: for (const ch of sc.chapters) for (const beat of ch.beats) {
      for (const a of beat.do ?? []) if (a.click) state = readerStep(data,state,a.click);
      if (ch.id + '/' + beat.id === o.beat) { reached = true; break outer; }
    }
    if (!reached) throw Error('Unknown reader review beat');
    const root = /** @type {HTMLElement} */ (document.querySelector('.wb-surface .app'));
    morph(root, readerView(data,state,record.words.consumers.head));
    root.removeAttribute('aria-busy');
    root.querySelector(state.q ? '.fk-catpage .fk-board' : state.sel ? '.fk-circuitrow' : '.fk-catpage > .lens')?.scrollIntoView({block:'start'});
    return { view:'consumer', dock:false };
  }
  const { D, scenes, player } = await estateOf(o);
  const scene = (scenes ?? D.scenes)?.[o.scene];
  if (!scene) throw new Error(`the design's estate has no scene ${o.scene}`);
  const from = played?.scene === `${o.lifecycle ?? ''}|${o.scene}` ? played : null;
  const on = player ? player.playTo(o.scene, scene, o.beat, from) : playTo(D, scene, o.beat, from);
  played = { scene: `${o.lifecycle ?? ''}|${o.scene}`, ...on };
  let S = on.S;
  if (o.press) S = player ? player.press(S, o.press) : act(S, { click: o.press }, D, screenOf(S, D));
  // The shell's dock stood open or closed first: the page draws its own state again when it does, and this beat's is drawn over it.
  const body = await dockTo(!!S.R?.open);
  const app = /** @type {HTMLElement} */ (document.querySelector('.wb-surface .app'));
  morph(app, view(S, D));
  app.removeAttribute('aria-busy');
  if (S.view === 'lifecycle') {
    const w = app.querySelector('.stage.v-lifecycle .lc-drawing')?.clientWidth;
    if (w && Math.abs(w - (S.L.width ?? 0)) > 8) { S = { ...S, L: { ...S.L, width: w } }; morph(app, view(S, D)); }
    const tree = /** @type {HTMLElement | null} */ (app.querySelector('.stage.v-lifecycle .lc-tree'));
    if (tree) lcConnect(tree);
  }
  resizable(app, D.look.panels, { key: 'ac-panels', words: D.surface.panels });
  if (body && S.R?.open) {
    const surface = /** @type {HTMLElement} */ (document.querySelector('.wb-surface:not(.wb-dock)'));
    let at = /** @type {HTMLElement | null} */ (body.querySelector('.wb-surface.wb-dock'));
    if (!at) { at = document.createElement('div'); at.className = 'wb-surface wb-dock'; body.replaceChildren(at); }
    at.dataset.theme = surface.dataset.theme ?? '';
    morph(at, dockHtmlOf(S, D));
  }
  const svg = /** @type {SVGSVGElement | null} */ (app.querySelector('.canvas > svg')), cv = /** @type {HTMLElement | null} */ (app.querySelector('.canvas'));
  if (svg && cv) setBox(svg, framing(svg, cv.clientWidth, cv.clientHeight, A.look.camera));
  return { view: S.view, dock: !!S.R?.open };
}
