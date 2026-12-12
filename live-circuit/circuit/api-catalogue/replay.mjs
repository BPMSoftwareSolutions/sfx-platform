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
