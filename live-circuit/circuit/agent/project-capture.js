// Only the inspection and coverage clients supply this module and its inputs.
// The state and its controls belong to Project code, including the shell dock; the step's evidence stands in the Scenario run window.
import { showProject } from './js/page.js';
import { apply, beatsOf, seek } from './js/resolution-view.js';
import { captionHtml } from '../sej/js/experience.js';

let loaded;
const read = path => fetch(path).then(r => {
  if (!r.ok) throw Error(`${path} returned ${r.status}`);
  return r.json();
});
export async function show({ bundle, state }) {
  const [D, s] = await Promise.all([loaded ??= read(bundle), read(state)]);
  showProject(D, s);
  const beat = beatsOf(D.scenes[s.scene])[s.at - 1];
  if (!document.querySelector('#sr .sr-stage') || !document.querySelector('.sr-scen .step-show') ||
      document.querySelector('.step-show')?.dataset.scenario !== beat.id ||
      new URL(location.href).searchParams.get('view') !== s.view) throw Error(`Project code did not reach ${s.scene}/${beat.id}`);
  await new Promise(requestAnimationFrame);
}

// Step through the five features in experience order, or work directly in
// the IDE between steps. The inspection controls never ship in either app.
export async function walk(bundle, scene, beat, requestedView) {
  const D = await read(bundle);
  const steps = D.uses.flatMap(({ scene }) => [null, ...beatsOf(D.scenes[scene])].map((b, k) => ({ scene, b, k })));
  let i = scene ? steps.findIndex(x => x.scene === scene && (x.b?.id ?? '') === (beat ?? '')) : 0;
  if (i < 0) throw Error(`Unknown step ${scene}/${beat}`);
  const control = document.createElement('details');
  control.style.cssText = 'position:fixed;bottom:2px;left:50%;transform:translateX(-50%);z-index:9999;background:#14233b;color:#f2f6ff;border:1px solid #54bddb;border-radius:5px;font:12px system-ui;padding:4px 10px;max-width:90vw';
  control.innerHTML = '<summary style="cursor:pointer"></summary><div style="white-space:pre-line;padding:8px;max-height:35vh;overflow:auto"></div>';
  document.body.append(control);
  function move(by, view) {
    i = (i + by + steps.length) % steps.length;
    const { scene, b, k } = steps[i];
    const step = seek(D, scene, k);
    const requested = D.surface.views.find(v => v.id === view);
    showProject(D, requested && requested.id !== step.view ? apply(D, step, 'view:' + requested.id) : step);
    control.querySelector('summary').textContent = `Local inspection · ${scene} / ${b?.id ?? 'Start'} · ${i + 1} of ${steps.length} · Alt + ← / →`;
    control.lastElementChild.innerHTML = b ? captionHtml(b) : '';
  }
  window.addEventListener('keydown', e => {
    if (!e.altKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    move(e.key === 'ArrowRight' ? 1 : -1);
  }, true);
  move(0, requestedView);
}
