// @ts-check
// Keep my place while I work in a project (data/interface/work-in-project.v1.feature): what a press says when its command isn't published,
// and when the catalogue answers something other than the page expected. Drawn by the page's own steps on the scenes the replay plays.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/work-in-project.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bundle } from './resolution-design.mjs';
import { initial, beatsOf, begin, act, apply, movedOn, needOfPress, waitedOn, shellHtml } from '../js/resolution-view.js';
import { foldAnswer, mismatchOf, servedOf } from '../js/served.js';
import { W } from '../js/data.js';

const D = bundle(), COMMAND = 'keep-workspace-layout';
const need = D.needs.find((/** @type {any} */ n) => n.by.includes(COMMAND));
const BUILD = D.experience.features.find((/** @type {any} */ f) => f.feature.input.contract === W.resolutionBuild.contracts.request).scene;
/** @type {Map<string, any>} */
const ends = new Map();
/** A scene played once to its end, nothing said yet, with the window it names slid out, or none. @param {string} id @param {string | null} window */
function played(id, window) {
  if (!ends.has(id)) {
    let s = initial(D, id);
    for (const [k, b] of beatsOf(D.scenes[id]).entries()) { s = begin(D, s, k); for (const a of b.do) s = act(D, s, a); }
    ends.set(id, s);
  }
  const s = ends.get(id), at = { ...s, said: [], dock: true, lay: { ...s.lay, peek: window } };
  assert.ok(!shellHtml(D, at).includes(COMMAND), 'the command is not on the screen before a press waits for it');
  return at;
}
// The two ways the page adds to what was said without a press of the view's (js/page.js needPress).
const waited = (/** @type {any} */ s, n = need, lacks = [COMMAND]) => waitedOn(D, s, n, n.title, lacks);
const differed = (/** @type {any} */ s, observed = 'OBSERVED-VALUE') => foldAnswer(s, s, { need: need.id, by: COMMAND,
  answer: { contract: 'observed.v1', value: { answer: observed } }, predicted: { contract: 'expected.v1', value: { answer: 'EXPECTED-VALUE' } } },
(/** @type {any} */ m) => mismatchOf(D.surface.assembly, D.glyphs, m));

for (const scene of ['transform', 'verify']) {
  test(`wait-for-command: ${scene} names the command the catalogue doesn't publish`, () => {
    assert.ok(shellHtml(D, waited(played(scene, 'agent'))).includes(COMMAND));
  });
  test(`answer-differs: ${scene} shows the observed answer beside the expected one`, () => {
    const html = shellHtml(D, differed(played(scene, 'agent')));
    assert.ok(html.includes('OBSERVED-VALUE') && html.includes('EXPECTED-VALUE'));
  });
}

for (const scene of ['transform', 'verify']) {
  test(`what a press says in ${scene} is on the screen with the agent folded to its edge, hidden or behind a file, and folds away again`, () => {
    const s = played(scene, null), file = s.ide.tabs.at(-1), dock = (/** @type {any} */ y) => shellHtml(D, y).includes('<div class="sr-talk">');
    assert.ok(!dock(s), 'the agent is folded before the press');
    for (const presses of [[], ['lay:pin:agent'], ['lay:float:agent'], ['lay:hide:agent'], ...(file ? [[`lay:max:file:${file}`]] : [])]) {
      const at = presses.reduce((/** @type {any} */ y, t) => apply(D, y, t), s);
      assert.ok(shellHtml(D, waited(at)).includes(COMMAND), `after ${presses.join(', ') || 'nothing'} the press says nothing`);
      assert.ok(shellHtml(D, differed(at)).includes('OBSERVED-VALUE'), `after ${presses.join(', ') || 'nothing'} the difference isn't shown`);
    }
    const folded = apply(D, waited(s), 'lay:peek:agent');
    assert.ok(!dock(folded), 'the engineer folds it away, and it stays folded');
    assert.ok(shellHtml(D, apply(D, folded, 'lay:peek:agent')).includes(COMMAND), 'slid out again, the message is still there');
  });
}

// Build's window is the Inspector, folded to its edge until something is in it.
/** The Inspector as the screen draws it, or nothing where it isn't drawn. @param {any} s @param {any} [data] */
const inspector = (s, data = D) => shellHtml(data, s).match(/<aside class="ag-dock[^]*?<\/aside>/)?.[0] ?? '';
/** What the last press said, in the Inspector. @param {any} s @param {any} [data] */
const told = (s, data = D) => inspector(s, data).match(/<div class="sr-talk" role="status">[^]*?<\/ol><\/div>/)?.[0] ?? '';
const shut = () => { const s = played(BUILD, null); assert.equal(inspector(s), '', 'the Inspector is folded before the press'); return s; };

test('wait-for-command: Build names the command the catalogue doesn\'t publish, and starts nothing', () => {
  const s = shut(), x = waited(s);
  assert.ok(told(x).includes(need.title) && told(x).includes(COMMAND));
  assert.equal(x.build, s.build);
});
test('wait-for-command: Build says why a bind press waits when the ports can\'t be read', () => {
  const bind = D.needs.find((/** @type {any} */ n) => n.id === needOfPress(D, shut(), 'build:stage:bind'));
  const html = told(waited(shut(), bind, ['PORTS_UNREAD']));
  assert.ok(html.includes(bind.title) && html.includes('PORTS_UNREAD'));
});
test('wait-for-command: every Build press that waits says so, and the same press works once the command is published', () => {
  const live = (/** @type {Set<string> | null} */ active) => ({ ...D, takes: { transform: [] }, ...servedOf({ needs: D.needs, experience: D.experience, active }) });
  const off = live(null), on = live(new Set(D.needs.flatMap((/** @type {any} */ n) => n.by)));
  let s = initial(D, BUILD), presses = 0;
  for (const [k, b] of beatsOf(D.scenes[BUILD]).entries()) {
    s = begin(D, s, k);
    for (const a of b.do) {
      const id = a.click ? needOfPress(off, s, a.click) : null;
      if (id && on.served.includes(id)) {
        // A live project plays no scene, so no beat of one is showing.
        const from = { ...s, at: 0, showing: false }, wait = apply(off, from, a.click), done = apply(on, wait, a.click);
        for (const lack of off.missing[id]) assert.ok(told(wait, off).includes(lack), `${a.click} doesn't say it waits for ${lack}`);
        assert.equal(told(done, on), '', `${a.click} works, and the screen still says it waits`);
        assert.deepEqual(done.build, apply(on, from, a.click).build, `${a.click} doesn't work once its command is published`);
        presses++;
      }
      s = act(D, s, a);
    }
  }
  assert.ok(presses > 0, 'the scene has presses that wait');
});
test('answer-differs: Build shows the observed answer beside the expected one, each with its contract', () => {
  const s = shut(), x = differed(s), html = told(x);
  for (const shown of ['OBSERVED-VALUE', 'observed.v1', 'EXPECTED-VALUE', 'expected.v1']) assert.ok(html.includes(shown), `${shown} is not on the screen`);
  assert.equal(x.build, s.build, 'the project changed');
});
test('what Build says stands beside the record of what is pressed, and brings no agent to ask', () => {
  const s = apply(D, shut(), 'build:show:request'), record = inspector(s).match(/<section class="sr-evidence"[^]*<\/section>/)?.[0];
  assert.ok(record, 'the press opens a record');
  for (const x of [waited(s), differed(s)]) {
    assert.ok(told(x) && inspector(x).includes(record));
    assert.doesNotMatch(inspector(x), /sr-ask|ask:go|data-t="transform"/);
  }
});
test('Build says only what the last press said, until the work moves on', () => {
  const x = differed(waited(shut()));
  assert.ok(told(x).includes('OBSERVED-VALUE') && !told(x).includes(need.title));
  // Looking keeps it: folded to its edge and slid out again, it is still there, and it slides out on its own only once.
  const folded = apply(D, x, 'lay:peek:inspector');
  assert.equal(inspector(folded), '');
  assert.ok(told(apply(D, folded, 'lay:peek:inspector')).includes('OBSERVED-VALUE'));
  // A press that opens a record moves the work on.
  const next = apply(D, x, 'build:show:request');
  assert.ok(inspector(next).includes('sr-evidence') && !told(next));
});
test('a press the page answers itself (Compile feature, binding from the estate, Send request) takes the last message away too', () => {
  const x = waited(shut());
  for (const t of ['build:compile', 'build:stage:bind', 'build:send-request']) assert.deepEqual(movedOn(x, t).said, [], t);
  for (const t of ['lay:peek:inspector', 'theme', 'close', 'explorer']) assert.equal(movedOn(x, t), x, t);
  const page = readFileSync(new URL('../../retirement/agent/js/page.js', import.meta.url), 'utf8'), press = page.slice(page.indexOf('function projectPress('));
  assert.ok(press.indexOf('resolution.movedOn(') > 0 && press.indexOf('resolution.movedOn(') < press.indexOf('compileProjectFeature('), 'the page asks before it answers any press');
});
test('what Build says is on the screen wherever the engineer keeps the Inspector', () => {
  const s = shut(), file = s.ide.tabs.at(-1);
  for (const presses of [['lay:pin:inspector'], ['lay:float:inspector'], ['lay:hide:inspector'], [`lay:max:file:${file}`], ['lay:pin:inspector', `lay:max:file:${file}`]]) {
    const at = presses.reduce((y, t) => apply(D, y, t), s);
    for (const x of [waited(at), differed(at)]) assert.ok(told(x), `after ${presses.join(', ')} the press says nothing`);
  }
});
test('what is said in a converted project\'s workspace stays there: Build never shows it, and it is there again on the way back', () => {
  const data = { ...D, estateProject: { files: {} } }, workspace = apply(data, shut(), 'build:workspace');
  assert.ok(!workspace.build, 'the workspace is in front');
  const asked = waited(workspace), build = apply(data, asked, 'build:page');
  assert.ok(build.build && !told(build));
  assert.deepEqual(apply(data, waited(build), 'build:workspace').said, asked.said);
});
