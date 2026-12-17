// Supplied only by the inspection browser. The gateway and desktop do not serve this module.
import { display } from './js/page.js';
import { beatsOf, seek } from './js/view.js';
let loaded;
export async function show({ bundle, scene, beat }) {
  loaded ??= fetch(bundle).then(r => r.json());
  const D = await loaded;
  const end = beatsOf(D.scenes[scene]).findIndex(b => b.chapter + '/' + b.id === beat);
  if (end < 0) throw Error(beat);
  const state = seek(D, scene, end + 1);
  display(D, state);
  if (state.dock) {
    // A previous long turn must never scroll the whole shell column past the next drawing.
    const frame = document.querySelector('.pp-shell-dock').getBoundingClientRect();
    const pane = document.querySelector('.fy-talk').getBoundingClientRect();
    if (!pane.width || !pane.height || pane.bottom <= frame.top || pane.top >= frame.bottom)
      throw Error('The conversation pane is outside the visible dock on ' + scene + '/' + beat);
  }
}

export async function walk(input) {
  const D = await fetch(input).then(r => r.json());
  const order = [D.uses[0], D.uses.find(u => u.scene === 'reconstruct')];
  const steps = [...order, ...D.uses.filter(u => u.scene && !order.includes(u))].flatMap(u => [{scene: u.scene, k: 0}, ...beatsOf(D.scenes[u.scene]).map((b, i) =>
    ({scene: u.scene, k: i + 1, beat: b.chapter + '/' + b.id}))]);
  let at = 0;
  const badge = document.createElement('button');
  badge.style.cssText = 'position:fixed;bottom:2px;left:50%;transform:translateX(-50%);z-index:9999;background:#172639;color:white;border:1px solid #4fbfd1;border-radius:5px;font:12px system-ui;padding:4px 10px;cursor:pointer';
  document.body.append(badge);
  function step(delta) {
    at = (at + delta + steps.length) % steps.length;
    const { scene, k, beat } = steps[at];
    display(D, seek(D, scene, k));
    badge.textContent = ['Local inspection', scene, beat ?? 'Start', 'Alt + ← / →'].join(' · ');
  }
  badge.onclick = () => step(1);
  window.addEventListener('keydown', e => {
    if (!e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  }, true);
  step(0);
}
