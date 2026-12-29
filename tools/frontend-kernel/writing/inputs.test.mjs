// What a person enters in a project's page, from the code to the state it leaves: a field heard as it is typed in and a button, read by rule
// and run by the kernel. The code is a page's own; its SEJ is the reading's; nothing is typed of either's answer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkedReader, attachmentOf } from './linked.mjs';
import { pressData, pressOf, uiOf } from './press.mjs';
import { createKernel } from '../../../live-circuit/circuit/kernel/js/kernel.js';

const CODE = `export class Door {
  constructor(title) {
    this.title = title;
    this.word = '';
    this.wrong = '';
    this.said = '';
  }
  check(word) {
    this.word = word;
    this.wrong = word.length < 3 ? 'Too short.' : '';
  }
  open() {
    this.said = 'Open.';
  }
  draw(root) {
    const box = document.createElement('input');
    box.type = 'password';
    box.setAttribute('aria-label', 'Word');
    box.value = this.word;
    box.addEventListener('input', (e) => this.check(e.target.value));
    const wrong = document.createElement('small');
    wrong.textContent = this.wrong;
    const go = document.createElement('button');
    go.textContent = 'Open';
    go.disabled = this.wrong !== '';
    go.addEventListener('click', () => this.open());
    const said = document.createElement('output');
    said.textContent = this.said;
    root.replaceChildren(box, wrong, go, said);
  }
}
`;
const reader = await linkedReader();
const read = reader.read({ file: attachmentOf({ name: 'src/door.js', path: 'src/door.js', source: CODE }), links: [], frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } }, project: { id: 'door', operations: [], outcomes: [] } });
const { app, sources } = read.written;

/** The page opened by the kernel, then each press made as the page makes it: every run in order, the state left, and what is drawn. @param {string[]} presses */
async function after(...presses) {
  const views = [], embody = { kernel: 'node', profile: 'embody', entry: 'embody', digest: 'embody' };
  const kernel = createKernel({ app, sources, profiles: { embody }, hosts: { embody: (/** @type {any} */ r) => { views.push(r.view); return { drawn: true }; } } });
  for (const v of app.views) kernel.mountSync(v.region, {});
  let from = kernel.runs.length;
  await kernel.raise('load', { title: 'Door' });
  for (const t of presses) {
    const { name, value } = pressOf(t), ui = uiOf(views.at(-1), new Set()).get(name);
    from = kernel.runs.length;
    await kernel.raise(ui.port, pressData(ui, value));
  }
  const drawing = new Set(app.views.map((/** @type {any} */ v) => v.source));
  return { state: kernel.state(), page: views.at(-1), answered: kernel.runs.slice(from).filter((/** @type {any} */ r) => !drawing.has(r.source)).map((/** @type {any} */ r) => [r.source, r.outcome]) };
}

test('the code reads whole, and the page opens on its title', async () => {
  assert.deepEqual(read.written.holes, []);
  const { answered, state, page } = await after();
  assert.deepEqual(answered, [['door-load', 'LOAD_DONE']]);
  assert.equal(state.door.title, 'Door');
  assert.ok(uiOf(page, new Set()).has('open'));
});

test('an entry is answered by the circuit of the method that checks it, not by the listener that heard it', async () => {
  for (const [value, wrong] of [['ab', 'Too short.'], ['abcd', '']]) {
    const { answered, state, page } = await after(`ui:word=${value}`);
    assert.equal(answered.at(-1)[0], 'door-check');
    assert.deepEqual([state.door.word, state.door.wrong], [value, wrong]);
    // The button is refused while the word is wrong, so nothing can press it.
    assert.equal(uiOf(page, new Set()).has('open'), wrong === '');
  }
});

test('a press is answered by its own circuit, on what was entered before it', async () => {
  const { answered, state } = await after('ui:word=ab', 'ui:word=abcd', 'ui:open');
  assert.equal(answered.at(-1)[0], 'door-open');
  assert.deepEqual([state.door.word, state.door.said], ['abcd', 'Open.']);
});
