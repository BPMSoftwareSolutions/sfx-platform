// The walk host, exercised in a real page of this checkout's own web image. Every case of Walk A Page runs on a
// recorded answer, which proves the capability's rules and can say nothing about the host that answers it: the host's
// own body — the window it opens, the control it waits for, each step it makes and what it reads back — is only
// exercised by running it in a page. One screen is enough, and Foundry is the one that holds nobody's data.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/kernel/walk.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { webClient } from '../../../tools/coverage/clients.mjs';

/** One walk, asked for from a page of its own. No walk depends on another, so they are made at the same time. */
const walk = async (web, given) => {
  const page = await web.context.newPage();
  await page.goto(web.origin + '/circuit/estate-foundry', { waitUntil: 'load' });
  await page.waitForSelector('[data-t="view:estate"]', { timeout: 60000 });
  return page.evaluate(async q => {
    const m = await import('/circuit/kernel/js/hosts.js');
    return await m.hostsOf(document).walk(q);
  }, given);
};
const FOUNDRY = '/circuit/estate-foundry', TYPED = 'made-up-for-this-check';
const VAULT = { address: '/circuit/api-catalogue', ready: 'view:vault', settle: 2 };

test('the walk host opens a page, waits for its screen, makes each step and reads back what it showed', { timeout: 300000 }, async t => {
  const web = await webClient();
  t.after(() => web.close());

  const elsewhereAt = ['//example.test/circuit/agent', 'ftp://example.test/'];
  const [walked, byName, bySaying, bySelector, byNothing, outside, none, read, typed, ...elsewheres] = await Promise.all([
    { address: FOUNDRY, ready: '[data-t="view:estate"]', presses: ['view:inspect'], settle: 2 },
    { address: FOUNDRY, ready: 'view:estate', presses: ['view:inspect'], settle: 2 },
    { address: FOUNDRY, ready: 'Inspect', presses: [], settle: 2 },
    { address: FOUNDRY, ready: '[data-t="view:inspect"]', presses: [], settle: 2 },
    { address: FOUNDRY, ready: 'no-such-control', presses: ['view:inspect'], settle: 1 },
    { address: 'https://www.sidefx.io/', ready: 'main', presses: ['See the system'], settle: 2 },
    { address: FOUNDRY, ready: '[data-t="view:estate"]', presses: ['view:inspect'], settle: 2, browser: 'desktop' },
    { ...VAULT, presses: ['view:vault', 'act:add', { does: 'read', name: 'secret' }, 'crumb:catalogue'] },
    { ...VAULT, presses: ['view:vault', 'act:add', { does: 'fill', name: 'secret', text: TYPED }, 'crumb:catalogue'] },
    ...elsewhereAt.map(address => ({ address, ready: '[data-t="view:estate"]', presses: ['view:inspect'], settle: 2 })),
  ].map(given => walk(web, given)));

  assert.equal(walked.code, null, 'the walk reached the page');
  assert.equal(walked.answered, true);
  assert.equal(walked.ready, true, 'the control that says the screen is up was there');
  assert.equal(walked.ranIn, 'mine');
  assert.ok(walked.opened.controls.includes('view:inspect'), 'the screen offered the control the walk presses');
  assert.ok(walked.opened.words.length > 0, 'the words the screen showed came back');
  assert.equal(walked.steps.length, 1);
  assert.deepEqual({ control: walked.steps[0].control, does: walked.steps[0].does, offered: walked.steps[0].offered, done: walked.steps[0].done },
    { control: 'view:inspect', does: 'press', offered: true, done: true });
  assert.ok(walked.steps[0].controls.length > 0, 'the controls the screen then offered came back');

  // The control that says the screen is up is named the way every other control in a walk is named. A selector is one
  // way to name it and was once the only way, which answered NOT_READY for a good control name on a screen that was up.
  assert.equal(byName.ready, true, 'the name the application gave the control says the screen is up');
  assert.equal(byName.steps[0].done, true, 'and the walk goes on from there');
  // On a page that names its own controls, the words a control says are not a name: `ready: "Build"` matched the
  // shell's own Build in the rail and called a screen up that was not this page at all. The page's own names, or a
  // selector, and nothing else. The words are how a page that names no controls of its own is walked.
  assert.equal(bySaying.ready, false, 'the words a control says are not a name on a page that names its own');
  assert.equal(bySelector.ready, true, 'a selector names one exactly, on any page');
  assert.equal(byNothing.ready, false, 'a control that is not there still says the screen never came up');
  assert.deepEqual(byNothing.steps, [], 'and nothing is pressed');

  // A page may only read a page of its own origin, so a page that is not this application's is walked from outside the
  // page, by a client that opens its own windows. Asked for here, the answer is that no browser that could do it was had.
  assert.deepEqual({ code: outside.code, answered: outside.answered, steps: outside.steps, ranIn: outside.ranIn },
    { code: 'WALK_BROWSER_NOT_REALIZED', answered: false, steps: [], ranIn: null });

  // Any other origin is the same answer, however it is written. Which addresses the walk may be asked for at all is
  // the capability's rule, not the host's, and its own cases prove it: the host is asked only once the rule admits it.
  for (const [i, address] of elsewhereAt.entries()) {
    const elsewhere = elsewheres[i];
    assert.deepEqual({ address, code: elsewhere.code, answered: elsewhere.answered, steps: elsewhere.steps },
      { address, code: 'WALK_BROWSER_NOT_REALIZED', answered: false, steps: [] });
  }

  // A browser this page has not got is named as such, and nothing is opened.
  assert.deepEqual({ code: none.code, answered: none.answered, steps: none.steps }, { code: 'WALK_BROWSER_NOT_REALIZED', answered: false, steps: [] });

  // A password is the person's own. Read, the page says only what the field is and the walk stops. Typed, it says the field
  // holds it and the walk goes on, and the text is nowhere in what comes back: agents and models read a walk's answer.
  const stopped = read.steps.at(-1);
  assert.deepEqual({ control: stopped.control, offered: stopped.offered, kind: stopped.kind, text: stopped.text, steps: read.steps.length },
    { control: 'secret', offered: false, kind: 'password', text: null, steps: 3 });
  assert.deepEqual(typed.steps.map(s => [s.control, s.done, s.kind ?? null, s.text]),
    [['view:vault', true, null, null], ['act:add', true, null, null], ['secret', true, 'password', null], ['crumb:catalogue', true, null, null]]);
  assert.ok(!JSON.stringify(typed).includes(TYPED), 'what was typed into a password field is nowhere in the answer');
});
