// A page project's scenarios in the page's own frame: a fixture's presses are made as a person makes them, and what the page shows is read by
// rule. The reader's own cases are its consumer fixtures (fixtures/consumers/scenarios-js.json); every part's component source is held in
// propose.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const press = (/** @type {string} */ t) => ({ press: { text: t } });

test('the preview frame presses times over, each press once the circuit the one before started has completed', async () => {
  const { runFixture } = await import('../../../live-circuit/circuit/kernel/js/project-page.js'), { pagePolicy } = await import('../../../live-circuit/circuit/kernel/js/page-policy.js');
  const completed = [], seenAtPress = [];
  const button = { textContent: '+ Circle', children: [], click() { seenAtPress.push(completed.length); setTimeout(() => completed.push({ source: 'src-main-on-line-225', outcome: 'RETURNED' }), 5); } };
  const caption = { textContent: '\n  Drawing full (64 items) ', attributes: [{ name: 'x', value: '8' }] };
  const document = { querySelector: () => null, querySelectorAll: (/** @type {string} */ s) => (s === 'button' ? [button] : s === 'svg text' ? [caption] : []), body: { querySelectorAll: () => [] } };
  const api = { count: () => seenAtPress.length }, policy = pagePolicy({ Element: class {}, document });
  const fx = { given: [{ press: { text: '+ Circle' }, times: 64 }], do: [press('+ Circle')], expect: [{ of: { call: 'count' } }, { of: { selector: 'svg text' } }] };
  const report = await runFixture(fx, { win: { document }, api, drawing: null, policy, completed, pace: 0, repeat: 400 });
  assert.equal(report.error, null);
  // An element is read as the contract says: its trimmed text and its attributes.
  const read = [{ text: 'Drawing full (64 items)', attributes: { x: '8' } }];
  assert.deepEqual([report.before, report.after], [[64, read], [65, read]]);
  assert.deepEqual(seenAtPress.slice(0, 64), Array.from({ length: 64 }, (_, i) => i));
});
