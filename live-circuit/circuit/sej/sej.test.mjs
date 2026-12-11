// The one SEJ engine (sej/), held to what the kernels answer and to its own contracts. sej/js/sej.js answers every vector of
// sej/data/sej-vectors.json as the runtime kernels' evaluator does: their answers were read once from the SDA Node evaluator at the digest
// sej/data/operators.json names, and are retained (docs/maintenance/evidence/2026-12-11/sej-vectors/kernel-answers.json). Every operator
// the kernels evaluate is exercised, and the engine's derivation is the one its data declares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { J } from './js/data.js';
import { evaluate } from './js/sej.js';
import { DERIVES, circuitDocOfSej, applySejEdits } from './js/from-sej.js';
import { problems } from '../contract-check.js';

const kernels = JSON.parse(await readFile(new URL('../../../docs/maintenance/evidence/2026-12-11/sej-vectors/kernel-answers.json', import.meta.url), 'utf8'));
const contract = async (/** @type {string} */ f) => JSON.parse(await readFile(new URL(`./contracts/${f}`, import.meta.url), 'utf8'));

/** @param {any} x */
const run = (x) => { try { return { value: evaluate(x, { input: J.vectors.input }) }; } catch (e) { return { refused: /** @type {any} */ (e).code ?? String(/** @type {Error} */ (e).message) }; } };

test("sej.js answers every vector as the kernels' evaluator does, value or refusal code", () => {
  assert.equal(kernels.read.digest, J.operators.sej.evaluator.digest, 'the retained answers are not the evaluator the operators name');
  assert.deepEqual(J.vectors.vectors.map((/** @type {any} */ v) => v.id), kernels.answers.map((/** @type {any} */ a) => a.id), 'the retained answers are not the vectors');
  for (const [i, v] of J.vectors.vectors.entries()) {
    const { id, ...theirs } = kernels.answers[i];
    assert.deepEqual(JSON.parse(JSON.stringify(run(v.expression))), theirs, `vector ${v.id}`);
  }
});

test('every operator the kernels evaluate is exercised by a vector', () => {
  const covered = new Set(J.vectors.vectors.map((/** @type {any} */ v) => v.expression.op));
  assert.deepEqual(J.operators.sej.operators.map((/** @type {any} */ o) => o.op).filter((/** @type {string} */ op) => !covered.has(op)), []);
});

test("the engine's own derivation is the one its data declares", () => {
  const { shapes, ...base } = J.sej.derives;
  assert.deepEqual(DERIVES, base);
});

test("each contract's example holds it, and an example's edits applied resolve into a circuit", async () => {
  const source = await contract('sej-source.schema.json'), edit = await contract('sej-edit.schema.json');
  for (const ex of source.examples ?? []) {
    assert.deepEqual(problems(source, ex), []);
    const doc = circuitDocOfSej(ex, { derives: J.sej.derives });
    assert(doc.operations.length >= ex.steps.length && doc.then.variants.length === ex.outcomes.length, `${ex.id} does not resolve into its steps and outcomes`);
  }
  for (const ex of edit.examples ?? []) assert.deepEqual(problems(edit, ex), []);
  // An edit list is a world's next world: a scaffold, then a change at a pointer by names.
  const [scaffold, change] = edit.examples[0];
  const w = applySejEdits({}, [scaffold]);
  assert(w[scaffold.source]?.steps.length, 'a scaffold writes no step');
  assert.throws(() => applySejEdits(w, [change]), /Nothing at/, 'a change at a pointer the source does not hold is not refused');
});
