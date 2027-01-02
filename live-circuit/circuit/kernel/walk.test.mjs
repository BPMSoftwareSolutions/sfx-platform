// The browser host and the step it serves, in a real page of this checkout's own web image. Every case of Walk A Page and of its step
// replays what a browser once answered, which proves their rules and can say nothing about the host: the window it opens, what it lists, and
// what its press and its typing really do are only exercised in a page. Foundry is the screen that holds nobody's data.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/kernel/walk.test.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { validate } from '../sej/js/schema.js';
import { fixtureRun } from './js/kernel.js';
import { webClient } from '../../../tools/coverage/clients.mjs';

/** One walk, asked for from a page of its own, each step made by the page's host. No walk depends on another, so they are made together. */
const walk = async (web, given) => {
  const page = await web.context.newPage();
  await page.goto(web.origin + '/circuit/estate-foundry', { waitUntil: 'load' });
  await page.waitForSelector('[data-t="view:estate"]', { timeout: 60000 });
  return page.evaluate(async q => {
    const [{ hostsOf }, { openSej }] = await Promise.all([import('/circuit/kernel/js/hosts.js'), import('/circuit/kernel/js/open-sej.js')]);
    const { walkAPage } = await openSej('agent/js/walk-a-page.sej.json');
    return walkAPage(q.address, q.ready, q.presses, q.settle, q.browser ?? null, { 'walk-one-step': hostsOf(document)['walk-one-step'] });
  }, given);
};
const FOUNDRY = '/circuit/estate-foundry', TYPED = 'made-up-for-this-check';
const VAULT = { address: '/circuit/api-catalogue', ready: 'view:vault', settle: 2 };

test('the browser host opens a page, makes each step the circuit chooses and reads back what it showed', { timeout: 300000 }, async t => {
  const web = await webClient();
  t.after(() => web.close());
  const [walked, byName, bySaying, byNothing, outside, none, read, typed, picture] = await Promise.all([
    { address: FOUNDRY, ready: '[data-t="view:estate"]', presses: ['view:inspect'], settle: 2 },
    { address: FOUNDRY, ready: 'view:estate', presses: ['view:inspect'], settle: 2 },
    { address: FOUNDRY, ready: 'Inspect', presses: [], settle: 1 },
    { address: FOUNDRY, ready: 'no-such-control', presses: ['view:inspect'], settle: 1 },
    { address: 'https://www.sidefx.io/', ready: 'main', presses: ['See the system'], settle: 2 },
    { address: FOUNDRY, ready: 'view:estate', presses: ['view:inspect'], settle: 2, browser: 'desktop' },
    { ...VAULT, presses: ['view:vault', 'act:add', { does: 'read', name: 'secret' }, 'crumb:catalogue'] },
    { ...VAULT, presses: ['view:vault', 'act:add', { does: 'fill', name: 'secret', text: TYPED }, 'crumb:catalogue'] },
    { address: FOUNDRY, ready: 'view:estate', presses: [{ does: 'picture' }, 'view:inspect'], settle: 1 },
  ].map(given => walk(web, given)));
  const made = (/** @type {any} */ r) => r.presses.map((/** @type {any} */ s) => [s.control, s.offered, s.done]);

  assert.deepEqual([walked.status, walked.ranIn, made(walked)], ['WALKED', 'mine', [['view:inspect', true, true]]]);
  assert.ok(walked.opened.controls.includes('view:inspect') && walked.opened.words.length > 0, 'the controls and the words of the screen came back');
  assert.ok(walked.presses[0].controls.length > 0, 'and those the screen showed after the press');
  assert.deepEqual([byName.status, made(byName)], ['WALKED', [['view:inspect', true, true]]]);
  // The words a control says are no name for it where the page names its own, and a screen that isn't up is pressed nowhere.
  assert.deepEqual([bySaying.status, byNothing.status, byNothing.presses], ['NOT_READY', 'NOT_READY', []]);
  // A page reads only its own origin, and is the one browser it is already in.
  for (const nowhere of [outside, none]) assert.deepEqual([nowhere.status, nowhere.opened, nowhere.presses], ['NO_BROWSER', null, []]);

  const stopped = read.presses.at(-1);
  assert.deepEqual([read.status, read.presses.length, stopped.control, stopped.kind, stopped.text], ['NOT_OFFERED', 3, 'secret', 'password', null]);
  assert.deepEqual([typed.status, made(typed)], ['WALKED', ['view:vault', 'act:add', 'secret', 'crumb:catalogue'].map(c => [c, true, true])]);
  assert.ok(!JSON.stringify(typed).includes(TYPED), 'what was typed into a password field is nowhere in the answer');
  assert.deepEqual([picture.status, picture.presses.length, picture.presses[0].picture ?? null], ['NOT_OFFERED', 1, null]);
});

const source = async (/** @type {string} */ id) => JSON.parse(await readFile(new URL(`../agent/js/${id}.sej.json`, import.meta.url), 'utf8')).module.sources[id];

// A recorded answer shows what a rule does with a true reply. Whether it would also believe a false one only shows once the reply is contradicted.
test('a walk is never counted as made on an answer that contradicts what was asked', async () => {
  const [walkSource, stepSource] = await Promise.all(['walk-a-page', 'walk-one-step'].map(source));
  const ends = (/** @type {any} */ src, /** @type {any} */ c, /** @type {any} */ answers) => fixtureRun(src, { ...c, ...c.expect, answers }, { world: { [src.id]: src } });
  const lies = {
    'said not done': (/** @type {any} */ s) => { s.done = false; }, 'status says not made': (/** @type {any} */ s) => { s.status = 'NOT_MADE'; },
    'another control': (/** @type {any} */ s) => { s.control += ', another'; }, 'another action': (/** @type {any} */ s) => { s.does = s.does === 'read' ? 'press' : 'read'; },
  };
  let asked = 0;
  for (const c of walkSource.examples) {
    for (const s of c.answers.made ?? []) assert.deepEqual(validate(stepSource.answer, s) ?? [], [], c.label + ': an answer the step could not have given');
    if (c.expect.outcome !== 'WALKED') continue;
    for (const [i, press] of ['', ...c.given.presses].entries()) for (const [lie, tell] of Object.entries(lies)) {
      const answers = structuredClone(c.answers);
      tell(answers.made[i]);
      const { outcome, result } = await ends(walkSource, c, answers);
      // The first step opens the page, so a screen nobody vouches for was never ready.
      assert.deepEqual([outcome, result.notOffered?.control ?? null], i ? ['NOT_OFFERED', press.name ?? press.does ?? press] : ['NOT_READY', null], `${c.label}, step ${i}, ${lie}`);
      asked++;
    }
  }
  for (const c of stepSource.examples.filter((/** @type {any} */ e) => e.expect.outcome === 'MADE')) for (const step of ['seen', 'acted']) for (const i of c.answers[step].did.keys()) {
    const answers = structuredClone(c.answers), { does } = answers[step].did[i];
    answers[step].did[i] = { does: does === 'press' ? 'type' : 'press' };
    assert.equal((await ends(stepSource, c, answers)).outcome, 'NOT_MADE', `${c.label}: ${does} answered as ${answers[step].did[i].does}`);
    asked++;
  }
  assert.ok(asked > 100, 'every made step was contradicted');
});
