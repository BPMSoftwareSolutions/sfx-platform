// @ts-check
// For the tests only, never served (web-assets.mjs lists what Maintenance serves): what is on the screen while a scene of the design is
// replayed on the page's own step. The agents' dock is the shell's panel `agent` (shell.js mountShell dock), not drawn in the page, so the
// screen is the page's drawing and the dock's: the authoring agent's while it builds (js/agentview.js agentDockOf), else, while it is open,
// the repair agent's (js/repairs.js dockHtmlOf). A beat that clicks or hovers in the dock finds what it acts on, as it does in the API
// catalogue's replay (api-catalogue/replay.mjs).
import { initial, view } from './js/app.js';
import { act } from './js/scene.js';
import { dockHtmlOf } from './js/repairs.js';
import { agentDockOf } from './js/agentview.js';

/** What the screen draws: the page, and the shell's dock beside it while it is open. @param {any} S @param {any} D */
export const screenOf = (S, D) => view(S, D) + (agentDockOf(S, D) || (S.repair?.open ? dockHtmlOf(S, D) : ''));

/**
 * A scene played on to one of its beats, each act done on the screen the state before it draws, as the scenes test plays it: from the start,
 * or from where an earlier play of it stood (`from`: its state after `done` beats) when that is not past the beat.
 * @param {any} D @param {any} scene @param {string} beat the beat's id within its scene, `<chapter>/<beat>`
 * @param {{ S: any, done: number } | null} [from]
 * @returns {{ S: any, done: number }}
 */
export function playTo(D, scene, beat, from = null) {
  const beats = scene.chapters.flatMap((/** @type {any} */ ch) => ch.beats.map((/** @type {any} */ b) => ({ id: `${ch.id}/${b.id}`, b })));
  const i = beats.findIndex((/** @type {any} */ x) => x.id === beat);
  if (i < 0) throw new Error(`the scene ${scene.id} has no beat ${beat}`);
  let S = from && from.done <= i + 1 ? from.S : initial(D, scene.start), done = from && from.done <= i + 1 ? from.done : 0;
  for (; done <= i; done += 1) for (const a of beats[done].b.do ?? []) S = act(S, a, D, screenOf(S, D));
  return { S, done };
}

/** The state a scene leaves after one of its beats. @param {any} D @param {any} scene @param {string} beat */
export const stateAfter = (D, scene, beat) => playTo(D, scene, beat).S;
