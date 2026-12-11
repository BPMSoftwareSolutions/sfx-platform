// @ts-check
/**
 * A scene is data: its chapters of beats, each beat what is said and what the person does (click a part, type into a field, hover a part,
 * wait, right-click a part for its menu). A beat acts only through what the screen draws: a click is the clicked part's own data-cmd, read
 * from the markup the state draws, and a right-click its data-menu, so a scene can do nothing a person could not. A click held with Shift or
 * Ctrl extends or adds to a grid's selection, as a person's does. A query a click starts runs to its end before the next action, unless the
 * click says not to wait (await: false): then waits move it on, so a scene can cancel it while it runs. The state before any beat is the start replayed through every beat before it: the player steps
 * back and forward with it, the review page draws its screens with it, and scripts/check.mjs holds every beat with it. The circuit
 * maintenance design's scene grammar, replayed through these screens' own step. What a beat does to the SEJ is data too (its `sej` edits,
 * sej/contracts/sej-edit.schema.json): the SEJ on the screen after k beats is the scene's start world with the first k beats' edits applied,
 * and what beat k did is the world before it against the world after it, drawn by the one SEJ engine's strip under that beat's work.
 */
import { initial, step, view } from './app.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { stripsOf } from './sej-view.js';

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

/** What a right-click on a target opens: its data-menu. @param {string} html @param {string} t */
export function menuIn(html, t) {
  const a = new RegExp(`data-t="${reEsc(t.replace(/&/g, '&amp;').replace(/"/g, '&quot;'))}"[^>]*?data-menu="([^"]*)"`).exec(html);
  return a ? JSON.parse(unesc(a[1])) : null;
}

/** Every running query moved on (a wait), or run to its end (after a click). @param {any} S @param {any} D @param {number | null} ms */
const running = (S, D, ms) => (S.Q?.tabs?.some((/** @type {any} */ t) => t.run) ? step(S, ms == null ? { finish: true } : { tick: ms }, D) : S);

/**
 * One action of a beat, done to a state. Returns the next state, or throws what kept it from being done.
 * @param {any} S @param {any} a @param {any} D @param {string} [html] the state's screen, when already drawn
 */
export function act(S, a, D, html) {
  if (a.wait) return running(S, D, a.wait);
  if (a.hover && !a.click) {
    const h = html ?? view(S, D); if (!targetIn(h, a.hover)) throw new Error(`nothing to hover at ${a.hover}`);
    return S;
  }
  if (a.menu) {
    const m = menuIn(html ?? view(S, D), a.menu);
    if (!m) throw new Error(`nothing to right-click at ${a.menu}`);
    return step(S, m, D);
  }
  const h = html ?? view(S, D);
  if (a.click) {
    const t = targetIn(h, a.click);
    if (!t) throw new Error(`nothing to click at ${a.click}`);
    if (t.disabled) throw new Error(`${a.click} is disabled`);
    if (!t.cmd) throw new Error(`${a.click} does nothing when clicked`);
    if (t.cmd.theme || t.cmd.cam) return S;
    const c = t.cmd.pick && (a.shift || a.ctrl) ? { ...t.cmd, pick: { ...t.cmd.pick, shift: !!a.shift, ctrl: !!a.ctrl } } : t.cmd;
    const next = step(S, c, D);
    return a.await === false ? next : running(next, D, null);
  }
  if (a.paste) {
    const t = targetIn(h, a.paste);
    if (!t?.field) throw new Error(`nothing to paste into at ${a.paste}`);
    return step(S, { form: { [t.field]: a.text } }, D);
  }
  if (a.type) {
    const t = targetIn(h, a.type);
    if (!t?.field) throw new Error(`nothing to type into at ${a.type}`);
    const was = String(S.form[t.field] ?? '');
    return step(S, { form: { [t.field]: a.append ? `${was}${a.text}` : a.text } }, D);
  }
  throw new Error(`no action in ${JSON.stringify(a)}`);
}

/**
 * The state a scene starts from: its start, or where the scene it follows ends (start.after), so scenes that build on each other chain.
 * @param {any} D @param {any} scene @returns {any}
 */
export const startOf = (D, scene) => (scene.start.after ? replay(D, D.scenes[scene.start.after]) : initial(D, scene.start));

/** The state before beat `upTo` (all of them: the end). @param {any} D @param {any} scene @param {number} [upTo] */
export function replay(D, scene, upTo) {
  const beats = beatsOf(scene);
  let S = startOf(D, scene);
  const end = upTo == null ? beats.length : Math.min(upTo, beats.length);
  for (let i = 0; i < end; i += 1) for (const a of beats[i].do) S = act(S, a, D);
  return S;
}

/** The SEJ sources on the screen after the first k beats: the scene's start world with each beat's edits applied (sej/js/from-sej.js applySejEdits). @param {any} scene @param {number} k */
export const worldAt = (scene, k) => beatsOf(scene).slice(0, k).reduce((w, /** @type {any} */ b) => applySejEdits(w, b.sej), scene.sejWorld ?? {});

/** What beat k did to the SEJ, drawn (sej/js/sej-strip.js stripOfWorld, stripHtmlOf), or '' when it changes no expression. @param {any} D @param {any} scene @param {number} k */
export function stripAt(D, scene, k) {
  if (!beatsOf(scene)[k]?.sej) return '';
  return stripsOf(D, worldAt(scene, k), worldAt(scene, k + 1));
}
