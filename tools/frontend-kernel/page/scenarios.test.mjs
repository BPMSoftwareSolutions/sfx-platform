// A page project's scenarios (docs/frontend-kernel/project-scenarios.md), held against the editable drawing project's real revision:
// the document read and every binding resolved against the revision's SEJ, the Event's operations written by rule as a circuit the engine
// draws, and each outcome variant decided by the shared verifier from what a fixture observed, never from the kernel's RETURNED.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parameters, entry } from './project.mjs';
import { readPageProject } from '../../../live-circuit/circuit/agent/js/page-project.js';
import { problems } from '../../../live-circuit/circuit/contract-check.js';
import { contracts as sejContracts } from '../../../live-circuit/circuit/sej/js/data.js';
import { circuitDocOfSej } from '../../../live-circuit/circuit/sej/js/from-sej.js';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { SCENARIOS, eventSourceOf, readScenarios } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { scenarioVerificationOf, variantStandingOf } from '../../../live-circuit/circuit/sej/js/verify-scenario.js';

const options = await parameters();
const text = await readFile(new URL('editor/main.js', import.meta.url), 'utf8');
const answer = await readPageProject({ ...options, files: { ...options.files, [entry]: text } });
const schema = JSON.parse(await readFile(new URL('../../../live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json', import.meta.url), 'utf8'));
// The revision as the board holds it (agent/js/project.js readProject): its digest is the page's, its sources every circuit written.
const revision = { digest: sha256(canonical(answer.page)), sources: { ...(answer.linked?.sources ?? {}), ...answer.written.sources } };

/** Rows openDrawing takes: n rectangles, the first selected. @param {number} n */
const rows = (n) => Array.from({ length: n }, (_, i) => ['Rectangle', `Rectangle ${i + 1}`, '', 84, 85, 'steelblue', i === 0]);
const press = (/** @type {string} */ t) => ({ press: { text: t } });
const saved = { call: 'saveDrawing' };
/** The scenario that failed to tell its outcomes apart, bound to this revision's own step names. */
const addItem = {
  id: 'add-item', label: 'Add an item', identity: 'proposed', basis: 'inferred',
  obligation: 'Add one item of the requested kind to the drawing and select it.',
  input: [{ name: 'drawing', says: 'The items drawn now.' }, { name: 'kind', says: 'The kind of item the control asks for.' }],
  event: 'The person presses a + control.',
  outcomes: [
    { id: 'added', label: 'Added', says: 'One new item of the requested kind is drawn and selected.', classification: 'success' },
    { id: 'at-capacity', label: 'At capacity', says: 'The drawing holds 64 items, so it stays as it was.', classification: 'refusal' },
    { id: 'drag-active', label: 'While dragging', says: 'An item is being dragged, so nothing is added.', classification: 'refusal' },
  ],
  operations: [
    { id: 'receive', label: 'Receive the request', does: 'Hands the kind the control asks for to the shape command.', basis: 'derived', at: [{ circuit: 'src-main-on-line-225' }] },
    { id: 'check-room', label: 'Check for room', does: 'Refuses while the drawing holds 64 items.', basis: 'derived', at: [{ circuit: 'src-main-full' }] },
    { id: 'make', label: 'Make the item', does: 'Builds the item of that kind.', basis: 'derived', at: [{ circuit: 'src-main-shape', from: 'raise-1', to: 'completion-9' }, { circuit: 'src-main-make-shape' }] },
    { id: 'place-select', label: 'Place and select it', does: 'Puts the item on the board and selects it.', basis: 'derived', at: [{ circuit: 'src-main-place' }, { circuit: 'src-main-select' }] },
  ],
  fixtures: [
    { id: 'add-64th', label: 'The 64th item is added', outcome: 'added', given: [{ call: 'openDrawing', args: [rows(63)] }], do: [press('+ Circle')],
      expect: [{ of: saved, at: ['length'], equals: 64, says: 'The drawing holds 64 items.' }, { of: saved, find: { 6: true }, at: [1], equals: 'Circle 64', says: 'Circle 64 is selected.' }] },
    { id: 'refuse-65th', label: 'The 65th item is refused', outcome: 'at-capacity', given: [{ call: 'openDrawing', args: [rows(64)] }], do: [press('+ Circle')],
      expect: [{ of: saved, unchanged: true, says: 'The drawing is as it was.' }, { of: { selector: 'svg text' }, at: [0, 'text'], equals: 'Drawing full (64 items)', says: 'The caption says the drawing is full.' }] },
  ],
};
const doc = (over = {}) => ({ contractId: 'project-scenarios.v1', revision: revision.digest, proposed: { command: 'propose-project-scenarios', run: 'run-1' }, scenarios: [addItem], unassigned: [{ at: { circuit: 'src-main-initialize' }, says: 'Starting the editor is not proposed yet.' }], ...over });
const read = (d) => readScenarios({ [SCENARIOS]: JSON.stringify(d) }, revision, schema);

test('the test document holds the scenarios contract', () => {
  assert.deepEqual(problems(schema, doc()), []);
});

test('a project with no scenarios file has none, and one that breaks the contract is refused, never drawn', () => {
  assert.deepEqual(readScenarios({}, revision, schema), { absent: true });
  assert.ok(readScenarios({ [SCENARIOS]: '{' }, revision, schema).refused.length);
  const broken = read(doc({ scenarios: [{ ...addItem, outcomes: [] }] }));
  assert.ok(broken.refused.some((p) => /outcomes/.test(p)), broken.refused.join('; '));
});

test('every binding resolves against the revision, and coverage counts each step once', () => {
  const x = read(doc());
  assert.equal(x.refused, undefined, (x.refused ?? []).join('; '));
  assert.equal(x.same, true);
  const sc = x.scenarios[0], make = sc.operations.find((o) => o.id === 'make');
  assert.deepEqual(make.at[0].steps, revision.sources['src-main-shape'].steps.slice(0, 9).map((s) => s.name));
  assert.equal(make.at[1].steps.length, revision.sources['src-main-make-shape'].steps.length);
  assert.ok(sc.operations.every((o) => o.resolved && o.at.every((a) => a.resolved)));
  const total = Object.values(revision.sources).reduce((n, s) => n + s.steps.length, 0);
  const claimed = new Set(sc.operations.flatMap((o) => o.at.flatMap((a) => a.steps.map((n) => `${a.circuit}/${n}`))));
  assert.deepEqual(x.coverage, { steps: total, claimed: claimed.size, unassigned: revision.sources['src-main-initialize'].steps.length });
  // A source the operations share counts once; nothing unclaimed is made into a scenario.
  assert.equal(x.scenarios.length, 1);
});

test('a claimed model with a missing step, an unknown source, a duplicate id or a fixture of no variant is refused', () => {
  const op = (at) => ({ ...addItem, operations: [{ ...addItem.operations[0], at: [at] }] });
  assert.ok(read(doc({ scenarios: [op({ circuit: 'src-main-full', from: 'take-1', to: 'no-such-step' })] })).refused.some((p) => /no-such-step/.test(p)));
  assert.ok(read(doc({ scenarios: [op({ circuit: 'src-main-nowhere' })] })).refused.some((p) => /src-main-nowhere/.test(p)));
  assert.ok(read(doc({ scenarios: [op({ circuit: 'src-main-full', from: 'write-9', to: 'take-1' })] })).refused.some((p) => /write-9/.test(p)));
  assert.ok(read(doc({ scenarios: [addItem, addItem] })).refused.some((p) => /add-item/.test(p)));
  const stray = { ...addItem, fixtures: [{ ...addItem.fixtures[0], outcome: 'vanished' }] };
  assert.ok(read(doc({ scenarios: [stray] })).refused.some((p) => /vanished/.test(p)));
});

test('scenarios kept for another revision are rechecked: what still resolves stands, the rest is stale', () => {
  const other = { digest: `sha256:${'0'.repeat(64)}`, sources: { ...revision.sources } };
  delete other.sources['src-main-full'];
  const x = readScenarios({ [SCENARIOS]: JSON.stringify(doc()) }, other, schema);
  assert.equal(x.refused, undefined);
  assert.equal(x.same, false);
  const ops = x.scenarios[0].operations;
  assert.equal(ops.find((o) => o.id === 'check-room').resolved, false);
  assert.ok(ops.filter((o) => o.id !== 'check-room').every((o) => o.resolved));
  assert.deepEqual(x.stale, [{ scenario: 'add-item', operation: 'check-room', circuit: 'src-main-full' }]);
});

test("the Event's operations are written by rule as one circuit the shared engine draws", () => {
  const x = read(doc()), sc = x.scenarios[0], src = eventSourceOf(sc);
  assert.deepEqual(problems(sejContracts.get('contracts/sej-source.schema.json'), src), []);
  assert.deepEqual(src.steps.map((s) => s.name), sc.operations.map((o) => o.id));
  // Each variant an outcome, spelt as SEJ spells one; a refusal is neither a success nor a failure of the circuit.
  assert.deepEqual(src.outcomes.map((o) => o.id), ['added', 'at_capacity', 'drag_active']);
  assert.deepEqual(src.outcomes.map((o) => o.classification), ['success', null, null]);
  assert.deepEqual(src.given.map((g) => g.name), sc.input.map((i) => i.name));
  const drawn = circuitDocOfSej(src);
  assert.ok(drawn, 'the engine reads it into a circuit');
  // Working it out again gives the same circuit: nothing about it is chosen at random or by the order things were read.
  assert.equal(canonical(eventSourceOf(read(doc()).scenarios[0])), canonical(src));
});

/** What the frame reports for a fixture: each expectation's probe before and after the Event, and the sources that completed. */
const seen = (before, after, extra = {}) => ({ ran: true, before, after, completed: [{ source: 'src-main-on-line-225', outcome: 'RETURNED' }], error: null, ...extra });
const full = rows(64), added = [...rows(63).map((r) => [...r.slice(0, 6), false]), ['Circle', 'Circle 64', '', 300, 200, 'teal', true]];
const caption = [{ text: 'Drawing full (64 items)', attributes: {} }];
const standing = (observed) => {
  const sc = read(doc()).scenarios[0];
  return Object.fromEntries(variantStandingOf(scenarioVerificationOf({ scenario: sc, source: eventSourceOf(sc), world: revision.sources, kernel: 'node-page', observed })).map((x) => [x.variant, x]));
};

test('the 64th item added is FIXTURE_PASSED, and the 65th refused claims nothing for EXPECTED_REFUSAL, though both ended RETURNED', () => {
  const s = standing({ 'add-64th': seen([rows(63), rows(63)], [added, added]), 'refuse-65th': seen([full, caption], [full, caption]) });
  assert.equal(s.added.disposition, 'FIXTURE_PASSED');
  assert.equal(s['at-capacity'].disposition, null);
  assert.equal(s['at-capacity'].reason, 'EXPECTED_REFUSAL');
  // A variant with no fixture has nothing seen that could show it.
  assert.equal(s['drag-active'].disposition, 'NOT_OBSERVABLE');
  // Every result names the verifier that worked it out and what it covered.
  assert.match(s.added.result.verifier, /^sha256:/);
  assert.match(s.added.result.digest, /^sha256:/);
});

test('an expectation that fails is a counterexample whose witness is the fixture; a fixture that could not run claims nothing', () => {
  const grew = [...full, ['Circle', 'Circle 65', '', 1, 1, 'teal', true]];
  const s = standing({ 'add-64th': { ran: false, error: 'frameFailed' }, 'refuse-65th': seen([full, caption], [grew, caption]) });
  assert.equal(s['at-capacity'].disposition, 'COUNTEREXAMPLE');
  assert.equal(s['at-capacity'].result.witness.label, 'The 65th item is refused');
  assert.equal(s.added.disposition, null);
  assert.equal(s.added.reason, 'NOT_RUN');
  const wrong = standing({ 'add-64th': seen([rows(63), rows(63)], [rows(63), rows(63)]) });
  assert.equal(wrong.added.disposition, 'COUNTEREXAMPLE');
  const check = wrong.added.result.checks[0];
  assert.deepEqual(check.rows.map((r) => r.holds), [false, false]);
});

test('what a variant covers moves with its fixtures and what they saw, so an older result is never taken for a newer one', () => {
  const a = standing({ 'add-64th': seen([rows(63), rows(63)], [added, added]) }).added.result.digest;
  const b = standing({ 'add-64th': seen([rows(63), rows(63)], [rows(63), rows(63)]) }).added.result.digest;
  assert.notEqual(a, b);
});

// ------------------------------------------------------------------ the board: Project code opens on what the page does

import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { here, altOf, ideSeen, scenarioDecision, scenarioProposal, scenarioBoardHtml } from '../../../live-circuit/circuit/agent/js/ide.js';
import { projectFrom, draftKey } from '../../../live-circuit/circuit/agent/js/project.js';

const projectSchema = JSON.parse(await readFile(new URL('../../../live-circuit/circuit/agent/frontend/contracts/project.schema.json', import.meta.url), 'utf8'));
/** The drawing project with its scenarios kept beside its code as the page holds them, its reading held, and its revision running in the preview. */
function opened(kept = JSON.stringify(doc())) {
  const D = dataOfKept({ scenariosText: kept });
  const { P } = projectFrom({ projectId: 'tiny', name: 'Tiny' }, { ...options.files, [entry]: text }, projectSchema, D.X.kernels);
  D.projects[P.id] = P;
  D.reads = true;
  D.drafts = { [draftKey(P, P.texts)]: answer };
  return { D, P, S: F.apply(D, F.initial(D, { screen: 'ide', project: P.id }), 'run:go') };
}
/** What a person reads on the board: its text, no markup. @param {string} html */
const shown = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

test("Project code opens on the first scenario's cell: its Input, Event and Outcome, and no mechanics before the person descends", () => {
  const { D, S } = opened();
  assert.equal(altOf(D, S), 'cell');
  const board = scenarioBoardHtml(D, S), says = shown(board);
  for (const w of ['Add an item', 'The person presses a + control.', 'Added', 'At capacity', 'While dragging', 'Proposed', 'The 64th item is added']) assert.ok(says.includes(w), w);
  for (const w of ['src-main-', 'raise-1', 'embody', 'RETURNED']) assert.ok(!says.includes(w), `${w} is not shown at the scenario's altitude`);
  const T = F.targets(D, S);
  for (const t of ['scn:add-item', 'alt:event', 'alt:circuits', 'sca:accept', 'sca:reject', 'scfx:run', 'unas:0']) assert.ok(T.has(t), t);
  assert.ok(![...T].some((t) => t.startsWith('src:') || t.startsWith('part:')), 'no circuit is offered at the cell');
  // Each press the cell draws is one the view offers.
  for (const [, t] of board.matchAll(/data-t="([^"]+)"/g)) assert.ok(T.has(t), `${t} is offered`);
  // Zoom and Fit move only the camera: the altitude stays.
  assert.equal(altOf(D, F.apply(D, F.apply(D, S, 'alt:event'), 'zoom:fit')), 'event');
});

test('the Event shows its operations as a circuit the engine draws; an operation opens its circuit, its steps framed; the crumbs go back', () => {
  const { D, S } = opened();
  const ev = F.apply(D, S, 'alt:event'), board = scenarioBoardHtml(D, ev);
  assert.equal(altOf(D, ev), 'event');
  for (const w of ['Receive the request', 'Check for room', 'Make the item', 'Place and select it']) assert.ok(shown(board).includes(w), w);
  assert.ok(!shown(board).includes('src-main-'), 'the Event names no callback');
  const T = F.targets(D, ev);
  for (const t of ['op:receive', 'op:make', 'part:operation:make', 'alt:cell']) assert.ok(T.has(t), t);
  for (const [, t] of board.matchAll(/data-t="([^"]+)"/g)) assert.ok(T.has(t), `${t} is offered`);
  const op = F.apply(D, ev, 'part:operation:make');
  assert.equal(altOf(D, op), 'op');
  assert.equal(here(D, op).source, 'src-main-shape');
  const drawn = scenarioBoardHtml(D, op), parts = /data-frame="op:make:0" data-parts="([^"]*)"/.exec(drawn);
  assert.ok(parts, 'the camera frames the operation');
  for (const p of ['provider:embody', 'operation:when-3', 'operation:completion-9']) assert.ok(parts[1].split(' ').includes(p), parts[1]);
  for (const t of ['alt:cell', 'alt:event', 'bind:0', 'bind:1', 'sej:one']) assert.ok(F.targets(D, op).has(t), t);
  assert.equal(here(D, F.apply(D, op, 'bind:1')).source, 'src-main-make-shape');
  const back = F.apply(D, F.apply(D, op, 'alt:event'), 'alt:cell');
  assert.equal(altOf(D, back), 'cell');
  assert.equal(scenarioBoardHtml(D, back).includes('data-t="alt:event"'), true);
  // Every circuit stays one press away.
  const all = F.apply(D, S, 'alt:circuits');
  assert.equal(altOf(D, all), 'circuits');
  assert.ok(F.targets(D, all).has('alt:cell'));
  assert.ok([...F.targets(D, all)].some((t) => t.startsWith('src:')));
});

test("Accept and Reject are the person's word: each gives the document the project keeps then, and opening keeps nothing", () => {
  const { D, S } = opened();
  const before = D.scenariosText, accepted = scenarioDecision(D, S, true);
  assert.equal(D.scenariosText, before, 'deciding keeps nothing by itself');
  assert.equal(JSON.parse(accepted).scenarios[0].identity, 'declared');
  assert.deepEqual(problems(schema, JSON.parse(accepted)), []);
  D.scenariosText = accepted;
  assert.ok(shown(scenarioBoardHtml(D, S)).includes('Accepted'));
  assert.ok(!F.targets(D, S).has('sca:accept'));
  // Only the press is the page's: the view's step for it changes nothing.
  assert.equal(F.apply(D, S, 'sca:reject').ide.files, S.ide.files);
  D.scenariosText = before;
  assert.equal(scenarioDecision(D, S, false), null, 'the last scenario rejected drops the file');
  D.scenarioKeeping = { busy: true };
  assert.ok(!F.targets(D, S).has('sca:accept'), 'nothing is decided twice while one is being kept');
  D.scenarioKeeping = null;
  D.scenariosText = null;
  assert.equal(altOf(D, S), 'circuits');
  assert.ok(shown(scenarioBoardHtml(D, S)).includes('Propose scenarios'));
  // Until the catalogue serves the command, Propose is drawn and not offered.
  assert.ok(!F.targets(D, S).has('sca:propose'));
  D.proposes = true;
  assert.ok(F.targets(D, S).has('sca:propose'));
});

test('a project awaiting its assembly offers Propose scenarios and keeps the source circuits one press away', () => {
  const { D, S } = opened(null);
  const board = scenarioBoardHtml(D, S), targets = F.targets(D, S);
  assert.ok(shown(board).includes('Propose scenarios'));
  assert.ok(targets.has('alt:circuits') && board.includes('data-t="alt:circuits"'));
  assert.ok(![...targets].some((t) => t.startsWith('src:')));
  assert.ok(!board.includes('data-t="src:'));
  const all = F.apply(D, S, 'alt:circuits');
  assert.equal(altOf(D, all), 'circuits');
  assert.ok([...F.targets(D, all)].some((t) => t.startsWith('src:')));
});

test('what the fixtures saw stands on each variant; a fixture changed since leaves its variant STALE', () => {
  const { D, S } = opened();
  const [add64, refuse65] = addItem.fixtures;
  const s1 = ideSeen(D, ideSeen(D, S, add64, seen([rows(63), rows(63)], [added, added])), refuse65, seen([full, caption], [full, caption]));
  const says = shown(scenarioBoardHtml(D, s1));
  assert.ok(says.includes('FIXTURE_PASSED'), says);
  assert.ok(says.includes('EXPECTED_REFUSAL'), says);
  assert.ok(says.includes('NOT_OBSERVABLE'), says);
  const changed = doc({ scenarios: [{ ...addItem, fixtures: [{ ...add64, label: 'The 64th item, again' }, refuse65] }] });
  D.scenariosText = JSON.stringify(changed);
  assert.ok(shown(scenarioBoardHtml(D, s1)).includes('STALE'));
});

test("a proposal keeps what the person accepted and replaces what was only proposed", () => {
  const { D, S } = opened();
  D.scenariosText = scenarioDecision(D, S, true);
  const other = { ...addItem, id: 'other', label: 'Another', identity: 'proposed' };
  const kept = JSON.parse(scenarioProposal(D, S, doc({ scenarios: [{ ...addItem, label: 'Renamed' }, other] }))).scenarios;
  assert.deepEqual(kept.map((x) => [x.id, x.identity, x.label]), [['add-item', 'declared', 'Add an item'], ['other', 'proposed', 'Another']]);
});

test('a press made times over is one step of the contract: a drawing filled as a person fills it, never a list of rows', () => {
  const filled = { ...addItem.fixtures[1], given: [{ press: { text: '+ Circle' }, times: 64 }] };
  assert.deepEqual(problems(schema, doc({ scenarios: [{ ...addItem, fixtures: [addItem.fixtures[0], filled] }] })), []);
  for (const times of [0, 257, 1.5]) assert.ok(problems(schema, doc({ scenarios: [{ ...addItem, fixtures: [{ ...filled, given: [{ press: { text: '+ Circle' }, times }] }] }] })).length, String(times));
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

test('each circuit no scenario names is listed by where it stands in the code, so a person can tell one from another and open it', () => {
  const { D, S } = opened();
  const said = 'No proposed scenario names this circuit.';
  D.scenariosText = JSON.stringify(doc({ unassigned: [{ at: { circuit: 'src-main-initialize' }, says: said }, { at: { circuit: 'src-main-nudge' }, says: said }] }));
  const html = scenarioBoardHtml(D, S);
  const rows = [...html.matchAll(/data-t="unas:\d+"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => shown(m[1]).trim());
  assert.equal(rows.length, 2);
  assert.notEqual(rows[0], rows[1], 'each row says which circuit it opens');
  for (const r of rows) assert.match(r, new RegExp(`^${entry.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, lines? \\d+`), r);
  assert.ok(!shown(html).includes('src-main-'), 'no circuit id at the scenario\'s altitude');
});
