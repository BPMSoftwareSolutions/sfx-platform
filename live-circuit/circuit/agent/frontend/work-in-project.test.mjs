// @ts-check
// Keep my place while I work in a project (data/interface/work-in-project.v1.feature): what a press says when its command isn't published,
// and when the catalogue answers something other than the page expected. Drawn by the page's own steps on the scenes the replay plays.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/work-in-project.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { bundle } from './resolution-design.mjs';
import { initial, beatsOf, begin, act, waitedOn, shellHtml } from '../js/resolution-view.js';
import { foldAnswer, mismatchOf } from '../js/served.js';
import { W } from '../js/data.js';

const D = bundle(), COMMAND = 'keep-workspace-layout';
const need = D.needs.find((/** @type {any} */ n) => n.by.includes(COMMAND));
const BUILD = D.experience.features.find((/** @type {any} */ f) => f.feature.input.contract === W.resolutionBuild.contracts.request).scene;
/** @type {Map<string, any>} */
const ends = new Map();
/** A scene played once to its end, nothing said yet, with the window the project says things in drawn. @param {string} id @param {string} window */
function played(id, window) {
  if (ends.has(id)) return ends.get(id);
  let s = initial(D, id);
  for (const [k, b] of beatsOf(D.scenes[id]).entries()) { s = begin(D, s, k); for (const a of b.do) s = act(D, s, a); }
  ends.set(id, { ...s, said: [], dock: true, lay: { ...s.lay, peek: window } });
  assert.ok(!shellHtml(D, ends.get(id)).includes(COMMAND), 'the command is not on the screen before a press waits for it');
  return ends.get(id);
}
const waits = (/** @type {any} */ s) => shellHtml(D, waitedOn(D, s, need, need.title, [COMMAND]));
const differs = (/** @type {any} */ s) => shellHtml(D, foldAnswer(s, s, { need: need.id, by: COMMAND,
  answer: { contract: 'x.v1', value: { answer: 'OBSERVED-VALUE' } }, predicted: { contract: 'x.v1', value: { answer: 'EXPECTED-VALUE' } } },
(/** @type {any} */ m) => mismatchOf(D.surface.assembly, D.glyphs, m)));

for (const scene of ['transform', 'verify']) {
  test(`wait-for-command: ${scene} names the command the catalogue doesn't publish`, () => {
    assert.ok(waits(played(scene, 'agent')).includes(COMMAND));
  });
  test(`answer-differs: ${scene} shows the observed answer beside the expected one`, () => {
    const html = differs(played(scene, 'agent'));
    assert.ok(html.includes('OBSERVED-VALUE') && html.includes('EXPECTED-VALUE'));
  });
}

// Build keeps both messages and draws neither: its window is the Inspector, whose drawing leaves out what was said (resolution-view.js dock).
// Each stands here as the failing case until Build draws it.
test('wait-for-command: Build names the command the catalogue doesn\'t publish', { todo: 'Build keeps the message and never draws it' }, () => {
  assert.ok(waits(played(BUILD, 'inspector')).includes(COMMAND));
});
test('answer-differs: Build shows the observed answer beside the expected one', { todo: 'Build keeps both answers and never draws them' }, () => {
  const html = differs(played(BUILD, 'inspector'));
  assert.ok(html.includes('OBSERVED-VALUE') && html.includes('EXPECTED-VALUE'));
});
