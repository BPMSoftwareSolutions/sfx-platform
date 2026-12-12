// @ts-check
/**
 * A scene is data: its chapters of beats, each beat what is said and what the person does (click a part, type into a field, hover a part,
 * wait). A beat acts only through what the screen draws: a click is the clicked part's own data-cmd, read from the markup the state draws, so
 * a scene can do nothing a person could not. The state before any beat is the start replayed through every beat before it, a pure function:
 * the player steps back and forward with it, the review page draws its screens with it, and scripts/check.mjs holds every beat with it.
 */
import { initial, step, view } from './app.js';
/** Every beat of a scene in order, each with its chapter. @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ ch, /** @type {number} */ ci) => ch.beats.map((/** @type {any} */ b) => ({ ...b, chapter: ci })));

/** Unescape an attribute value. @param {string} s */
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** @param {string} s */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * What a target is on the screen the state draws: its command, whether it is disabled, and whether it is a field.
 * @param {string} html @param {string} t
 * @returns {{ cmd: any, disabled: boolean, field: string | null } | null}
 */
export function targetIn(html, t) {
  const a = new RegExp(`data-t="${reEsc(t.replace(/&/g, '&amp;').replace(/"/g, '&quot;'))}" data-cmd="([^"]*)"([^>]*)>`).exec(html);
  if (a) return { cmd: JSON.parse(unesc(a[1])), disabled: /\sdisabled/.test(a[2]), field: null };
  const f = new RegExp(`data-t="${reEsc(t)}" data-form="([^"]*)"`).exec(html);
  if (f) return { cmd: null, disabled: false, field: f[1] };
  const plain = new RegExp(`data-t="${reEsc(t)}"`).exec(html);
  return plain ? { cmd: null, disabled: false, field: null } : null;
}

/**
 * One action of a beat, done to a state. Returns the next state, or throws what kept it from being done.
 * @param {any} S @param {any} a @param {any} D @param {string} [html] the state's screen, when already drawn
 */
export function act(S, a, D, html) {
  // The agent's turn is its own work, between what the person does: nothing on the screen is pressed for it.
  if (a.turn) return step(S, { agent: { turn: true } }, D);
  if (a.wait || a.hover && !a.click) {
    if (a.hover) { const h = html ?? view(S, D); if (!targetIn(h, a.hover)) throw new Error(`nothing to hover at ${a.hover}`); }
    return S;
  }
  const h = html ?? view(S, D);
  if (a.click) {
    const t = targetIn(h, a.click);
    if (!t) throw new Error(`nothing to click at ${a.click}`);
    if (t.disabled) throw new Error(`${a.click} is disabled`);
    if (!t.cmd) throw new Error(`${a.click} does nothing when clicked`);
    if (t.cmd.theme || t.cmd.cam) return S;
    return step(S, t.cmd, D);
  }
  if (a.type) {
    const t = targetIn(h, a.type);
    if (!t?.field) throw new Error(`nothing to type into at ${a.type}`);
    const was = String(S.form[t.field] ?? '');
    return step(S, { form: { [t.field]: a.append ? `${was}${a.text}` : a.text } }, D);
  }
  throw new Error(`no action in ${JSON.stringify(a)}`);
}

/** The state before beat `upTo` (all of them: the end). @param {any} D @param {any} scene @param {number} [upTo] */
export function replay(D, scene, upTo) {
  const beats = beatsOf(scene);
  let S = initial(D, scene.start);
  const end = upTo == null ? beats.length : Math.min(upTo, beats.length);
  for (let i = 0; i < end; i += 1) for (const a of beats[i].do) S = act(S, a, D);
  return S;
}
