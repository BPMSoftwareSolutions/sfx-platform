// Where each scene of the circuit maintenance design stops, played on the design's estate through Maintenance's own step: the beats held of
// the scene's beats, the act it stopped at and why, and each hook its acts name that the screen before them did not draw. The same play as
// scenes.test.mjs (tools/coverage/evidence.mjs playScene, replay.mjs screenOf), one scene at a time and without the test's ledger, for
// working on a scene until it plays whole.
//
//   node live-circuit/circuit/workbench/stops.mjs                 every scene
//   node live-circuit/circuit/workbench/stops.mjs sej kernels     the scenes named
import { D } from './design.mjs';
import { act, targetIn } from './js/scene.js';
import { initial } from './js/app.js';
import { screenOf } from './replay.mjs';
import { playScene } from '../../../tools/coverage/evidence.mjs';

const bad = /undefined|NaN|\[object |\{[a-zA-Z][a-zA-Z0-9.]*\}/;
// A box's text is the person's, and a string inside JSON drawn as code is data: only the screen's own words must be filled (as
// scenes.test.mjs reads them).
const typed = (/** @type {string} */ h) => h
  .replace(/&quot;(?:[^&<]|&(?!quot;))*?&quot;/g, '&quot;&quot;')
  .replace(/(class="sej-at"(?:(?!<\/button>)[\s\S])*?<code>)[^<]*(<\/code>)/g, '$1$2')
  .replace(/<input data-t="[^"]*" data-form="[^"]*"[^>]*>/g, (t) => t.replace(/ (value|placeholder)="[^"]*"/g, ''))
  .replace(/(<textarea data-t="[^"]*" data-form="[^"]*"[^>]*?) placeholder="[^"]*">[^<]*<\/textarea>/g, '$1></textarea>');

const named = process.argv.slice(2);
let stopped = 0;
for (const id of named.length ? named : Object.keys(D.scenes)) {
  const scene = D.scenes[id];
  if (!scene) { console.log(`${id}: no such scene`); stopped += 1; continue; }
  const r = playScene({
    design: 'circuit-maintenance', scene,
    start: () => initial(D, scene.start),
    screen: (S) => screenOf(S, D),
    act: (S, a, html) => act(S, a, D, html),
    found: (html, h) => !!targetIn(html, h),
    clean: (html) => { const m = bad.exec(typed(html)); return m ? `“${html.slice(Math.max(0, m.index - 60), m.index + 20).replace(/\s+/g, ' ')}”` : null; },
  });
  const held = r.beats.filter((/** @type {any} */ b) => b.held).length, of = scene.chapters.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + c.beats.length, 0);
  const missing = r.beats.flatMap((/** @type {any} */ b) => Object.entries(b.hooks).filter(([, v]) => v === 'missing').map(([h]) => `${b.id.split('/').slice(2).join('/')} ${h}`));
  if (r.stopped || missing.length) stopped += 1;
  console.log(`${id}: ${held} of ${of}${r.stopped ? `, stops at ${r.stopped}` : ''}${missing.length ? `\n  not drawn: ${missing.join(', ')}` : ''}`);
}
process.exitCode = stopped ? 1 : 0;
