// Supplied only by the inspection browser (tools/verification/inspect.mjs) and the capture tool: the gateway and the desktop never serve it.
// It hands the page the design's scenes, kept as design evidence, and draws a state of one with the page's own modules, as the replay does.
import { display } from './js/page.js';
import { beatsOf, seek } from './js/view.js';

/** @type {Promise<any> | undefined} */
let loaded;
/** The state after a beat of a scene, drawn. @param {{ bundle: string, scene: string, beat: string }} o */
export async function show({ bundle, scene, beat }) {
  loaded ??= fetch(bundle).then((r) => r.json());
  const D = await loaded;
  const end = beatsOf(D.scenes[scene]).findIndex((b) => `${b.chapter}/${b.id}` === beat);
  if (end < 0) throw Error(`${scene} has no beat ${beat}`);
  const state = seek(D, scene, end + 1);
  display(D, state);
  if (state.dock) {
    // A long turn must never scroll the shell's column past the next drawing.
    const frame = /** @type {Element} */ (document.querySelector('.pp-shell-dock')).getBoundingClientRect();
    const pane = document.querySelector('.fv-dock .rp-list')?.getBoundingClientRect();
    if (!pane || !pane.width || pane.bottom <= frame.top || pane.top >= frame.bottom) throw Error(`The conversation is outside the visible dock on ${scene}/${beat}`);
  }
}

/**
 * Every scene, beat by beat, stepped by a person: Alt+Right and Alt+Left, or the badge. The owner sees obligations first, from Derive to
 * every obligation discharged, then the counterexample through its loop, then each other scene in the order its use case comes.
 * @param {string} input the bundle's address
 */
export async function walk(input) {
  const D = await fetch(input).then((r) => r.json());
  const first = ['obligations', 'counterexample'].filter((id) => D.scenes[id]);
  const order = [...first, ...D.uses.map((/** @type {any} */ u) => u.scene).filter((/** @type {string} */ id, /** @type {number} */ i, /** @type {string[]} */ a) => D.scenes[id] && !first.includes(id) && a.indexOf(id) === i)];
  const steps = order.flatMap((scene) => [{ scene, k: 0, beat: '' }, ...beatsOf(D.scenes[scene]).map((b, i) => ({ scene, k: i + 1, beat: `${b.chapter}/${b.id}` }))]);
  let at = 0;
  const badge = document.createElement('button');
  badge.style.cssText = 'position:fixed;bottom:2px;left:50%;transform:translateX(-50%);z-index:9999;background:#172639;color:white;border:1px solid #4fbfd1;border-radius:5px;font:12px system-ui;padding:4px 10px;cursor:pointer';
  document.body.append(badge);
  /** @param {number} delta */
  function step(delta) {
    at = (at + delta + steps.length) % steps.length;
    const { scene, k, beat } = steps[at];
    display(D, seek(D, scene, k));
    badge.textContent = ['Local inspection', D.scenes[scene].title ?? scene, beat || 'Start', `${at + 1} of ${steps.length}`, 'Alt + ← / →'].join(' · ');
  }
  badge.onclick = () => step(1);
  window.addEventListener('keydown', (e) => {
    if (!e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  }, true);
  step(0);
}
