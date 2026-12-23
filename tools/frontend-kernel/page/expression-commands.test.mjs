// The Edit scene's two backend commands and the evaluator they hand SEJ to, held to what the page answers on the same states:
//   read-expression-into-sej       docs/coding-agent/read-expression-into-sej/
//   verify-expression-projection   docs/coding-agent/verify-expression-projection/
//   cpython-written-steps-v1       docs/coding-agent/cpython-written-steps-v1/
// Each command's own steps are read by the linked reader from code and lowered by rule; its language step is the platform's expression
// reader realized by the Node language (read-expression-into-sej/language.mjs). Every fixture is a state the consumer fixtures name
// (states.json), and its expected answer is what the command's declared steps answer there, which must be what the page answers.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/expression-commands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { linkedReader } from '../writing/linked.mjs';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { canonical } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { readExpression, nodeAt } from '../../../live-circuit/circuit/sej/js/expression.js';
import { problems, inlined } from '../../../live-circuit/circuit/contract-check.js';
import { loweredSteps, opsOf, KERNEL_OPS } from './lowered-steps.mjs';
import * as rulesCode from '../../../docs/coding-agent/cpython-written-steps-v1/rules.js';
import * as readCode from '../../../docs/coding-agent/read-expression-into-sej/steps.js';
import * as verifyCode from '../../../docs/coding-agent/verify-expression-projection/steps.js';
import * as evaluator from '../../../docs/coding-agent/cpython-written-steps-v1/form.mjs';
import * as reading from '../../../docs/coding-agent/read-expression-into-sej/form.mjs';
import * as verifying from '../../../docs/coding-agent/verify-expression-projection/form.mjs';
import { declaration, runStep, PROGRAMS, MODULES, PROVIDER } from '../../../docs/coding-agent/read-expression-into-sej/language.mjs';
import { keptStates } from '../../../docs/coding-agent/read-expression-into-sej/scene.mjs';
import CHANGE from '../../../live-circuit/circuit/agent/frontend/contracts/flow/expression-change.v1.schema.json' with { type: 'json' };
import VERIFICATION from '../../../live-circuit/circuit/agent/frontend/contracts/flow/expression-verification.v1.schema.json' with { type: 'json' };
import EVALUATION from '../../../docs/coding-agent/cpython-written-steps-v1/sej-evaluation.v1.schema.json' with { type: 'json' };

const json = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const { states } = json('../../../docs/coding-agent/read-expression-into-sej/states.json');
const reads = states.filter((/** @type {any} */ s) => s.consumer === 'read-expression-into-sej');
const verifies = states.filter((/** @type {any} */ s) => s.consumer === 'verify-expression-projection');
const reader = await linkedReader();
const rules = evaluator.rulesOf(reader);
const sha = (/** @type {string} */ t) => 'sha256:' + createHash('sha256').update(t).digest('hex');
/** The evaluator's requests the verifier's fixtures hand it, as its ask step writes them. */
const asked = verifies.map((/** @type {any} */ s) => evaluate(verifying.stepsOf(reader).ask, { input: runStep('native-values', s.request), root: s.request }).dispatchRequest);

test('the kept states are the ones the Edit scene answers now, one for each consumer fixture that reaches a change or a verification', () => {
  assert.equal(canonical(keptStates()), canonical(states));
  assert.deepEqual(reads.map((/** @type {any} */ s) => s.id), json('fixtures/consumers/read-expression-into-sej.json').fixtures.map((/** @type {any} */ f) => f.id));
  assert.deepEqual(verifies.map((/** @type {any} */ s) => s.page.holds ? 'VERIFICATION_HOLDS' : 'VERIFICATION_FAILS'), verifies.map((/** @type {any} */ s) => s.expect));
});

test('each command\'s own steps are read by the linked reader with no hole, use only operators the kernels evaluate, and answer what their code answers', () => {
  const evaluatorSteps = loweredSteps(reader, evaluator.RULES), readSteps = loweredSteps(reader, reading.STEPS, reading.FROM), verifySteps = loweredSteps(reader, verifying.STEPS, verifying.FROM);
  for (const s of [evaluatorSteps, readSteps, verifySteps]) for (const { expression } of Object.values(s)) assert.deepEqual([...opsOf(expression)].filter((op) => !KERNEL_OPS.has(op)), []);
  for (const request of asked) {
    assert.deepEqual(evaluate(evaluatorSteps.write.expression, { input: request, root: request }), rulesCode.write(request.cases, request.carry));
    const carried = { outcomeValue: { values: [{ id: 'x', value: 1 }], carry: request.carry } };
    assert.deepEqual(evaluate(evaluatorSteps.read.expression, { input: carried, root: carried }), rulesCode.read(carried.outcomeValue));
  }
  for (const s of reads) {
    const read = runStep('read-draft', s.request);
    assert.deepEqual(evaluate(readSteps.answer.expression, { input: read, root: s.request }), readCode.answer(read, s.request.draft), s.id);
  }
  verifies.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    const native = runStep('native-values', s.request);
    assert.deepEqual(evaluate(verifySteps.ask.expression, { input: native, root: s.request }), verifyCode.ask(native.cases, native.carry), s.id);
    const envelope = { executionTarget: evaluator.ID, disposition: 'terminated', result: evaluator.answerOf(rules, asked[i]) };
    assert.deepEqual(evaluate(verifySteps.compare.expression, { input: envelope, root: s.request }), verifyCode.compare(envelope.result, s.request.runs), s.id);
  });
});

test('the language provider admits only its two programs, each the expression reader\'s and the digests\' own bytes, and reads as the page reads', () => {
  const { entry, dependency, programs } = declaration();
  assert.equal(entry.providerProfileId, PROVIDER);
  assert.equal(entry.language, 'node');
  const guard = new Script(entry.operations[0].program[0].arguments[0].value);
  for (const { program } of Object.values(programs)) assert.equal(guard.runInNewContext({ program }), program);
  assert.notEqual(guard.runInNewContext({ program: PROGRAMS['read-draft'] + ' ' }), PROGRAMS['read-draft'] + ' ');
  for (const [id, path] of Object.entries(MODULES)) {
    const text = readFileSync(new URL('../../../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
    assert.equal(dependency.artifacts.find((/** @type {any} */ a) => a.id === `${PROVIDER}-${id}.js`)?.digest, sha(text), path);
  }
  for (const s of reads) {
    const { $schema: _s, ...profile } = s.request.profile, read = runStep('read-draft', s.request), here = readExpression(s.request.draft.text, profile, s.request.circuit, s.request.draft.pointer);
    assert.deepEqual('refused' in here ? read.refused && { code: read.refused.code, from: read.refused.from, to: read.refused.to, name: read.refused.name } : read.sej,
      'refused' in here ? here.refused : here.sej, s.id);
    assert.deepEqual(read.before, nodeAt(s.request.circuit, s.request.draft.pointer), s.id);
  }
  assert.throws(() => runStep('read-draft', { ...reads[0].request, draft: { ...reads[0].request.draft, revision: 'sha256:' + '0'.repeat(64) } }), /DRAFT_STALE/);
});

test('read-expression-into-sej answers each state the change the page answers there, held to expression-change.v1', () => {
  const command = reading.commandOf(reader, reads.map((/** @type {any} */ s) => s.request)), schema = inlined(CHANGE);
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => p.name), ['read', 'answer']);
  command.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    assert.deepEqual(problems(schema, f.expected), [], reads[i].id);
    assert.equal(canonical(f.expected), canonical(reads[i].page), reads[i].id);
  });
  // Between them the fixtures read a draft unchanged, read one into an edit, and refuse it each way the consumer fixtures name.
  assert.deepEqual([...new Set(command.fixtures.map((/** @type {any} */ f) => f.expected.status))].sort(), ['changed', 'refused', 'unchanged']);
});

test('cpython-written-steps-v1 evaluates each case on the kernel\'s own terms, apart from every other, and hands back what was carried', () => {
  const command = evaluator.commandOf(reader, asked), schema = inlined(EVALUATION);
  assert.deepEqual(command.invokes, []);
  assert.equal(command.ports[0].platform, evaluator.PORT);
  assert.deepEqual(JSON.parse(gunzipSync(Buffer.from(command.ports[0].configuration.rules, 'base64')).toString('utf8')), rules);
  command.fixtures.forEach((/** @type {any} */ f) => {
    assert.deepEqual(problems(schema, f.expected), []);
    assert.deepEqual(f.expected.carry, f.input.carry);
    assert.deepEqual(f.expected.values.map((/** @type {any} */ v) => v.id), f.input.cases.map((/** @type {any} */ c) => c.id));
    for (const [k, c] of f.input.cases.entries()) assert.deepEqual(f.expected.values[k], { id: c.id, value: evaluate(c.expression, { input: c.input }) });
  });
  // A case that refuses is kept as refused between two it answers, and neither loses its value.
  const [first] = asked, ok = first.cases[0], refusing = { id: 'refusing', expression: { op: 'greater-than', left: { op: 'literal', value: 1 }, right: { op: 'literal', value: 'one' } }, input: {} };
  const answer = evaluator.answerOf(rules, { cases: [ok, refusing, ok], carry: null });
  assert.deepEqual(answer.values, [{ id: ok.id, value: evaluate(ok.expression, { input: ok.input }) }, { id: 'refusing', refused: true }, { id: ok.id, value: evaluate(ok.expression, { input: ok.input }) }]);
});

test('verify-expression-projection answers each state the verification the page answers there, held to expression-verification.v1, and never evaluates SEJ itself', () => {
  const command = verifying.commandOf(reader, rules, verifies.map((/** @type {any} */ s) => s.request)), schema = inlined(VERIFICATION);
  assert.deepEqual(command.invokes, [evaluator.ID]);
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => [p.name, p.platform]), [['native', 'sej-expression-language-v1-port.v1'], ['ask', 'sda-authority-transformation-port.v1'],
    ['evaluate', 'generic-capability-invocation.v1'], ['compare', 'sda-authority-transformation-port.v1']]);
  // The kernel's values come only through the invocation: the native step hands on no value of the SEJ's own.
  for (const s of verifies) assert.ok(!JSON.stringify(runStep('native-values', s.request).carry).includes('"sej"'), s.id);
  command.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    assert.deepEqual(problems(schema, f.expected), [], verifies[i].id);
    assert.equal(canonical(f.expected), canonical(verifies[i].page), verifies[i].id);
    // The verdict is the one the consumer fixture expects of this state.
    assert.equal(f.expected.holds, verifies[i].expect === 'VERIFICATION_HOLDS', verifies[i].id);
  });
  // Some state parts, and every first difference names two values that differ.
  const parted = command.fixtures.flatMap((/** @type {any} */ f) => f.expected.compared.filter((/** @type {any} */ c) => c.first));
  assert.ok(parted.length > 0, 'no state the scene compares parts');
  for (const c of parted) assert.notEqual(canonical(c.first.native), canonical(c.first.sej), c.first.pointer);
});
