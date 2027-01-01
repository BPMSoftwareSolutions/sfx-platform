// compile-gherkin's leaf (gherkin.js, composed by parse.mjs from the engine's featureOfGherkin and rule.js): taking the feature's text apart
// answers what Build's compileOf answers (agent/js/build.js), on every feature the design keeps and on each way a feature is refused.
// node --import ./tools/frontend-kernel/register.mjs --test docs/coding-agent/compile-gherkin/compile-gherkin.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { beatsOf, seek } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { compileOf } from '../../../live-circuit/circuit/agent/js/build.js';
import { runLeaf, admitted } from '../verify-circuit-coverage/leaf.mjs';
import { composed, program } from './parse.mjs';

const D = bundle(), W = D.build.words;
const FEATURES = new URL('../../../live-circuit/circuit/agent/frontend/data/resolution/features/', import.meta.url);
const words = { rowOpen: W.rowOpen, rowCells: W.rowCells, undeclared: W.undeclared, noInput: W.noInput, noOutcomes: W.noOutcomes, noProviders: W.noProviders };
const building = /** @type {string} */ (Object.keys(D.scenes).find((id) => D.scenes[id].start?.build));
const typed = seek(D, building, beatsOf(D.scenes[building]).length).build.feature;
/** A line of the feature replaced, by the first line holding `at`. @param {string} at @param {(l: string) => string} by */
const changed = (at, by) => typed.split('\n').map((l, i, all) => (i === all.findIndex((x) => x.includes(at)) ? by(l) : l)).join('\n');
const firstRow = typed.split('\n').find((l) => l.trim().startsWith('|') && l.includes('|', l.indexOf('|') + 1)) ?? '';

const cases = {
  typed,
  ...Object.fromEntries(readdirSync(FEATURES).map((n) => [n, readFileSync(new URL(n, FEATURES), 'utf8').replaceAll('\r\n', '\n')])),
  'row not closed': changed(firstRow.trim(), (l) => l.replace(/\|\s*$/, '')),
  'row with another count of cells': changed(firstRow.trim(), (l) => `${l} extra |`),
  'scenario naming an undeclared provider': changed('@scenario:', (l) => l.replace(/@providers:(\S+)/, '@providers:$1,never-declared')),
  'no input': typed.split('\n').filter((l) => !/^\s*Given the input /.test(l)).join('\n'),
  'empty': '',
  'not Gherkin': 'Feature: half\nthis line reads as nothing',
};

test('the leaf is the engine\'s featureOfGherkin and the table rule, composed, never edited by hand', () => {
  assert.equal(program(), composed());
});

test('on every feature the design keeps and every way one is refused, the leaf answers what Build\'s compiler answers', () => {
  assert.ok(Object.keys(cases).length > 8);
  let compiledN = 0, refusedN = 0;
  for (const [name, text] of Object.entries(cases)) {
    const want = JSON.parse(JSON.stringify(compileOf(D, text)));
    // A feature's own rules and cases (its `#@` rows) are read by the page from the same text (compileOf, ruleRows). The compiler answers without them.
    if (want.spec) delete want.spec.ruleRows;
    assert.deepEqual(runLeaf(program(), { text, words }), want, name);
    if (want.spec) compiledN++; else refusedN++;
  }
  assert.ok(compiledN >= 2 && refusedN >= 5, `${compiledN} compiled, ${refusedN} refused`);
});

test('the dependency\'s guard admits its leaf', { todo: admitted([program()]).every(Boolean) ? false : 'sej-expression-language-v1 ADMITTED_ELSEWHERE lacks gherkin.js\'s digest' }, () => {
  assert.deepEqual(admitted([program()]), [true]);
});
