// What a person enters in a project's page, from the code to what is told of it: a field heard as it is typed in and a button, read by rule,
// run as the kernel runs them, and told by the circuit that answered. The code is a page's own; its SEJ is the reading's; nothing is typed
// of either's answer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { linkedReader, attachmentOf } from './linked.mjs';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import { projectFrom, draftKey, runApp, hopsOf, answeredBy } from '../../../live-circuit/circuit/agent/js/project.js';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import * as IDE from '../../../live-circuit/circuit/agent/js/ide.js';
import { framesOf, segmentsOf } from '../../../live-circuit/circuit/agent/js/playback.js';
import { createKernel } from '../../../live-circuit/circuit/kernel/js/kernel.js';
import { uiOf, pressOf, pressData } from '../../../live-circuit/circuit/kernel/js/embodied.js';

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
const own = { id: 'door', entry: 'src/door.js', examples: { title: 'Door' }, fixtures: [{ id: 'arrives', label: 'Arrives', given: { title: { $example: 'title' } }, answers: {}, do: [], expect: { source: 'door-load', outcome: 'LOAD_DONE', shows: 'Open' } }] };
const files = { 'project.json': `${JSON.stringify(own, null, 1)}\n`, 'src/door.js': CODE };
const reader = await linkedReader();
const read = reader.read({ file: attachmentOf({ name: own.entry, path: own.entry, source: CODE }), links: [], frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } }, project: { id: own.id, operations: [], outcomes: [] } });
const K = dataOfKept(), contract = JSON.parse(readFileSync(new URL('../../../live-circuit/circuit/agent/frontend/contracts/project.schema.json', import.meta.url), 'utf8'));
const { P, refused } = projectFrom({ projectId: 'door', name: 'Door' }, files, contract, K.X.kernels);
const D = dataOfKept({ projects: { door: P }, drafts: { [draftKey(P, files)]: { written: read.written, linked: read.linked, links: read.links } }, places: { code: null, projects: [] }, mechanics: null, plays: true });
const begun = F.apply(D, F.initial(D, { screen: 'ide', project: 'door' }), 'run:go');
const c = IDE.here(D, begun), after = (/** @type {string[]} */ ...presses) => runApp(D, P, c.RR, P.fixtures[0], presses);

test('the code reads whole, and its one fixture holds', () => {
  assert.deepEqual(refused, []);
  assert.equal(read.written.holes.length, 0);
  assert.ok(c.proven.runs.every((r) => r.holds));
});

test('an entry is told by the circuit that answered it, with how it ended, and not by the listener that heard it', () => {
  for (const [value, wrong] of [['ab', 'Too short.'], ['abcd', '']]) {
    const app = after(`ui:word=${value}`), hops = hopsOf(D, P, c.RR, app);
    assert.equal(answeredBy(app), 'door-check');
    assert.equal(hops[0].kind, 'entered');
    assert.equal(hops[0].value, value);
    assert.equal(hops.filter((h) => h.kind === 'ended').map((h) => h.source).join(), 'door-check');
    assert.ok(hops.find((h) => h.kind === 'state').value.some((/** @type {any} */ x) => x.at === 'door.word' && x.now === value));
    assert.equal(app.state.door.wrong, wrong);
    assert.ok(app.secrets.has(value), 'what is typed where the page hides it is not kept as hidden');
  }
});

test('a press is answered by its own circuit', () => {
  const app = after('ui:word=abcd', 'ui:open');
  assert.equal(answeredBy(app), 'door-open');
  assert.deepEqual(hopsOf(D, P, c.RR, app).map((h) => h.kind), ['event', 'state', 'ended', 'draw', 'shows']);
  assert.equal(app.state.door.said, 'Open.');
});

test('the circuits run in the order the kernel runs them, and the state it ends on is the kernel\'s', async () => {
  const presses = ['ui:word=ab', 'ui:word=abcd', 'ui:open'], app = after(...presses), views = [];
  const k = createKernel({ app: c.RR.app, sources: c.RR.sources, profiles: { ...D.X.kernels.profiles, ...P.kernels.profiles }, hosts: new Proxy({}, { get: () => (/** @type {any} */ r) => { if (r?.view) views.push(r.view); return { drawn: true }; } }) });
  for (const v of c.RR.app.views) k.mountSync(v.region, {});
  const from = k.runs.length;
  await k.raise('load', { title: 'Door' });
  for (const t of presses) { const { name, value } = pressOf(t), ui = uiOf(views.at(-1), new Set()).get(name); await k.raise(ui.port, pressData(ui, value)); }
  const ran = k.runs.slice(from).map((/** @type {any} */ r) => r.source);
  assert.deepEqual(segmentsOf(framesOf(app)).map((g) => g.source), ran);
  assert.deepEqual(app.state, k.state());
});

test('the page is drawn again as an entry grows, though it is still one entry, and its key never holds what was entered', () => {
  let S = begun;
  const keys = ['a', 'ab', 'abcd'].map((v) => { S = F.apply(D, S, `ui:word=${v}`); return IDE.previewRun(D, S).key; });
  assert.equal(S.ide.run.presses.length, 1);
  assert.equal(new Set(keys).size, 3);
  assert.ok(keys.every((k) => !k.includes('abcd')));
});
