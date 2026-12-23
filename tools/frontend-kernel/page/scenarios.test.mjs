// A page project's scenarios on the editable drawing project's real revision: a project with no assembly offers no fallback, and the
// preview frame runs a fixture's presses as a person makes them and reads what the page shows by rule. The reader's own cases are its
// consumer fixtures (fixtures/consumers/scenarios-js.json); every part's component source is held in propose.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parameters, entry } from './project.mjs';
import { readPageProject } from '../../../live-circuit/circuit/agent/js/page-project.js';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { scenarioBoardHtml, agentProposes } from '../../../live-circuit/circuit/agent/js/ide.js';
import { projectFrom, draftKey } from '../../../live-circuit/circuit/agent/js/project.js';

const options = await parameters();
const text = await readFile(new URL('editor/main.js', import.meta.url), 'utf8');
const answer = await readPageProject({ ...options, files: { ...options.files, [entry]: text } });
const projectSchema = JSON.parse(await readFile(new URL('../../../live-circuit/circuit/agent/frontend/contracts/project.schema.json', import.meta.url), 'utf8'));
const press = (/** @type {string} */ t) => ({ press: { text: t } });

test('a project without an assembly offers no fallback into individual functions', () => {
  const D = dataOfKept({ scenariosText: null });
  const { P } = projectFrom({ projectId: 'tiny', name: 'Tiny' }, { ...options.files, [entry]: text }, projectSchema, D.X.kernels);
  D.projects[P.id] = P;
  D.reads = true;
  D.drafts = { [draftKey(P, P.texts)]: answer };
  const S = F.apply(D, F.initial(D, { screen: 'ide', project: P.id }), 'run:go'), board = scenarioBoardHtml(D, S);
  // Transform is never drawn disabled or called unavailable: it is offered where the agent can take it, and nothing stands in for it.
  assert.equal(/data-t="transform"/.test(board), agentProposes(D, S));
  assert.doesNotMatch(board, /<button[^>]*disabled[^>]*>(?:(?!<\/button>)[\s\S])*Transform|unavailable|no saved assembly/i);
  assert.ok(![...F.targets(D, S)].some(t => /^(alt|src|unas|sca):/.test(t)));
  assert.doesNotMatch(board, /data-t="src:|All circuits/);
});

test('the preview frame presses times over, each press once the circuit the one before started has completed', async () => {
  const { runFixture } = await import('../../../live-circuit/circuit/kernel/js/project-page.js');
  const completed = [], seenAtPress = [];
  const button = { textContent: '+ Circle', children: [], click() { seenAtPress.push(completed.length); setTimeout(() => completed.push({ source: 'src-main-on-line-225', outcome: 'RETURNED' }), 5); } };
  const caption = { textContent: '\n  Drawing full (64 items) ', attributes: [{ name: 'x', value: '8' }] };
  const document = { querySelector: () => null, querySelectorAll: (/** @type {string} */ s) => (s === 'button' ? [button] : s === 'svg text' ? [caption] : []), body: { querySelectorAll: () => [] } };
  const api = { count: () => seenAtPress.length }, policy = { reset() {} };
  const fx = { given: [{ press: { text: '+ Circle' }, times: 64 }], do: [press('+ Circle')], expect: [{ of: { call: 'count' } }, { of: { selector: 'svg text' } }] };
  const report = await runFixture(fx, { win: { document }, api, drawing: null, policy, completed, pace: 0, repeat: 400 });
  assert.equal(report.error, null);
  // An element is read as the contract says: its trimmed text and its attributes.
  const read = [{ text: 'Drawing full (64 items)', attributes: { x: '8' } }];
  assert.deepEqual([report.before, report.after], [[64, read], [65, read]]);
  assert.deepEqual(seenAtPress.slice(0, 64), Array.from({ length: 64 }, (_, i) => i));
});

test('what a page shows is read by rule: each element by its tag, its text where it holds no element, and its short attributes', async () => {
  const { shownOf } = await import('../../../live-circuit/circuit/kernel/js/project-page.js');
  const el = (/** @type {string} */ tagName, /** @type {Record<string, string>} */ attrs, /** @type {string} */ textContent, children = 0) =>
    ({ tagName, textContent, children: { length: children }, attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })) });
  const all = [
    el('svg', { width: '640' }, 'Rectangle 1  /  Canvas', 2),
    el('g', { 'data-name': 'Rectangle 1', d: 'M'.repeat(400) }, '', 1),
    el('text', { x: '20' }, '\n Rectangle 1  /  Canvas '),
    el('script', { type: 'module' }, 'run()'),
    el('div', {}, '  '),
    el('BUTTON', {}, '+ Circle'),
  ];
  const document = { body: { querySelectorAll: (/** @type {string} */ s) => (s === '*' ? all : []) } };
  assert.deepEqual(shownOf(document, 10, 160), [
    { tag: 'svg', attributes: { width: '640' } },
    { tag: 'g', attributes: { 'data-name': 'Rectangle 1' } },
    { tag: 'text', text: 'Rectangle 1  /  Canvas', attributes: { x: '20' } },
    { tag: 'button', text: '+ Circle', attributes: {} },
  ]);
  assert.equal(shownOf(document, 2, 160).length, 2);
});
