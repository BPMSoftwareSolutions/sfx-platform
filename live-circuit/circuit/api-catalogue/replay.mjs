// @ts-check
// For the tests only, never served (web-assets.mjs lists what the API catalogue serves): how a scene of the design is replayed on the page's
// own step, with the two places the platform departs from the design's page:
//
//   - The repair agent's dock is the shell's panel `agent` (shell.js mountShell dock), not drawn in the page: what is on the screen is the
//     page's drawing and, while the dock is open, the dock's (js/dock.js dockHtmlOf), so a beat that clicks in the dock finds what it clicks.
//   - Classify opens the person's classes (js/vault.js, the classify editor): a field's class and how a model reads it, each chosen. A scene
//     classifies with the design's own classes (security.json `classified`, kept in the tests), applied as the design applies them.
import { act as actOnScreen, beatsOf } from './js/scene.js';
import { initial, step, view } from './js/app.js';
import { dockHtmlOf } from './js/dock.js';

/** What the screen draws: the page, and the shell's dock beside it while it is open. @param {any} S @param {any} D @param {string} [strip] */
export const screenOf = (S, D, strip = '') => view(S, D, strip) + (S.R?.open ? dockHtmlOf(S, D) : '');

/** One action of a beat, done on the screen the state draws. @param {any} S @param {any} a @param {any} D @param {string} [html] */
export function act(S, a, D, html = screenOf(S, D)) {
  const T = actOnScreen(S, a, D, html);
  return T.editor?.vault === 'classify' && D.security.classified?.classes ? { ...step(T, { vaultClassify: true }, D), editor: null, form: {} } : T;
}

/** The state a scene starts from: its start, or where the scene it follows ends, replayed as above. @param {any} D @param {any} scene @returns {any} */
export const startOf = (D, scene) => (scene.start.after ? replay(D, D.scenes[scene.start.after]) : initial(D, scene.start));

/** The state before beat `upTo` (all of them: the end). @param {any} D @param {any} scene @param {number} [upTo] */
export function replay(D, scene, upTo) {
  const beats = beatsOf(scene), end = upTo == null ? beats.length : Math.min(upTo, beats.length);
  let S = startOf(D, scene);
  for (let i = 0; i < end; i += 1) for (const a of beats[i].do) S = act(S, a, D);
  return S;
}

/**
 * A scene played on to one of its beats, each act done on the screen the state before it draws: from where the scene starts (startOf), or
 * from where an earlier play of it stood (`from`: its state after `done` beats) when that is not past the beat. The capture tool draws
 * each beat's screen this way (capture.js).
 * @param {any} D @param {any} scene @param {string} beat the beat's id within its scene, `<chapter>/<beat>`
 * @param {{ S: any, done: number } | null} [from]
 * @returns {{ S: any, done: number }}
 */
export function playTo(D, scene, beat, from = null) {
  const beats = scene.chapters.flatMap((/** @type {any} */ ch) => ch.beats.map((/** @type {any} */ b) => ({ id: `${ch.id}/${b.id}`, b })));
  const i = beats.findIndex((/** @type {any} */ x) => x.id === beat);
  if (i < 0) throw new Error(`the scene ${scene.id} has no beat ${beat}`);
  const on = !!from && from.done <= i + 1;
  let S = on ? /** @type {any} */ (from).S : startOf(D, scene), done = on ? /** @type {any} */ (from).done : 0;
  for (; done <= i; done += 1) for (const a of beats[done].b.do ?? []) S = act(S, a, D);
  return { S, done };
}
