// The Edit scene's four backend commands and the evaluator they hand SEJ to, held to what the page answers on the same states:
//   project-sej-expression         docs/coding-agent/project-sej-expression/
//   read-expression-into-sej       docs/coding-agent/read-expression-into-sej/
//   verify-expression-projection   docs/coding-agent/verify-expression-projection/
//   apply-circuit-edit             docs/coding-agent/apply-circuit-edit/
//   cpython-written-steps-v1       docs/coding-agent/cpython-written-steps-v1/
// Each command is a circuit. Its leaves are the parts the kernel's operators can't express, each one call into the platform's expression
// reader on the one declared dependency the platform's rule leaves run on (docs/coding-agent/sej-expression-language-v1/language.mjs); every
// other step is read by the linked reader from code and lowered by rule. Every request holds exactly the members the owner settled on
// 2026-12-23. Every fixture is a state the consumer fixtures name (states.json); where a command reads what no member names (the circuit,
// the draft's text), the fixture holds what project-store would hand it beside the request (`stored`), as a fixture mocks a read.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/expression-commands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { gunzipSync } from 'node:zlib';
import { linkedReader } from '../writing/linked.mjs';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { fill } from '../../../live-circuit/circuit/sej/js/model.js';
import { readExpression, nodeAt } from '../../../live-circuit/circuit/sej/js/expression.js';
import { problems, inlined } from '../../../live-circuit/circuit/contract-check.js';
import { loweredSteps, opsOf, KERNEL_OPS } from './lowered-steps.mjs';
import * as rulesCode from '../../../docs/coding-agent/cpython-written-steps-v1/rules.js';
import * as readCode from '../../../docs/coding-agent/read-expression-into-sej/steps.js';
import * as readHold from '../../../docs/coding-agent/read-expression-into-sej/hold.js';
import * as verifyCode from '../../../docs/coding-agent/verify-expression-projection/steps.js';
import * as verifyHold from '../../../docs/coding-agent/verify-expression-projection/hold.js';
import * as projectCode from '../../../docs/coding-agent/project-sej-expression/steps.js';
import * as applyCode from '../../../docs/coding-agent/apply-circuit-edit/steps.js';
import * as evaluator from '../../../docs/coding-agent/cpython-written-steps-v1/form.mjs';
import * as projecting from '../../../docs/coding-agent/project-sej-expression/form.mjs';
import * as reading from '../../../docs/coding-agent/read-expression-into-sej/form.mjs';
import * as verifying from '../../../docs/coding-agent/verify-expression-projection/form.mjs';
import * as applying from '../../../docs/coding-agent/apply-circuit-edit/form.mjs';
import { declaration, runStep, programs, servedProfiles, MODULES, PROVIDER, ADMITTED_ELSEWHERE } from '../../../docs/coding-agent/sej-expression-language-v1/language.mjs';
import { D, keptStates } from '../../../docs/coding-agent/read-expression-into-sej/scene.mjs';
import CHANGE from '../../../live-circuit/circuit/agent/frontend/contracts/flow/expression-change.v1.schema.json' with { type: 'json' };
import VERIFICATION from '../../../live-circuit/circuit/agent/frontend/contracts/flow/expression-verification.v1.schema.json' with { type: 'json' };
import RESULT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/circuit-language-edit-result.v1.schema.json' with { type: 'json' };
import EVALUATION from '../../../docs/coding-agent/cpython-written-steps-v1/sej-evaluation.v1.schema.json' with { type: 'json' };

const json = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const { states } = json('../../../docs/coding-agent/read-expression-into-sej/states.json');
const of = (/** @type {string} */ consumer) => states.filter((/** @type {any} */ s) => s.consumer === consumer);
const reads = of('read-expression-into-sej'), verifies = of('verify-expression-projection'), projects = of('project-sej-expression'), applies = of('apply-circuit-edit');
const reader = await linkedReader();
const rules = evaluator.rulesOf(reader);
const W = D.language.words;
/** The members each request contract settles, the owner's decision of 2026-12-23. */
const MEMBERS = { [reading.ID]: ['contractId', 'draft', 'projection'], [verifying.ID]: ['change', 'contractId', 'projection', 'runs'], [applying.ID]: ['change', 'contractId', 'decision', 'request', 'verification'] };
const profileOf = (/** @type {string} */ digest) => servedProfiles().find((p) => p.digest === digest)?.profile;
/** The evaluator's requests the verifier's fixtures hand it, as its ask step writes them. */
const asked = verifies.map((/** @type {any} */ s) => verifying.askOf(verifying.stepsOf(reader), s.request, s.stored).dispatchRequest);
const FORMS = { [reading.ID]: reading, [verifying.ID]: verifying, [projecting.ID]: projecting, [applying.ID]: applying };
/** What the page's result holds that the applier's four documents don't: where each document is kept and what the edit handled. */
const decidable = (/** @type {any} */ r) => { const { documents: _d, handled: _h, ...rest } = r; return rest; };

test('the kept states are the ones the Edit scene answers now, each request holding exactly the members its contract settles', () => {
  assert.equal(canonical(keptStates()), canonical(states));
  for (const [consumer, kept] of [[reading.ID, reads], [verifying.ID, verifies], [projecting.ID, projects], [applying.ID, applies]]) {
    const ids = json(`fixtures/consumers/${consumer}.json`).fixtures.map((/** @type {any} */ f) => f.id);
    assert.ok(kept.length > 0 && kept.every((/** @type {any} */ s) => ids.includes(s.id)), consumer);
    for (const s of kept) if (MEMBERS[consumer]) {
      assert.deepEqual(Object.keys(s.request).sort(), MEMBERS[consumer], s.id);
      assert.equal(s.request.contractId, `${consumer}-request.v1`, s.id);
    }
  }
  for (const s of verifies) assert.ok(s.request.runs.length > 0 && s.request.runs.every((/** @type {any} */ r) => r.contractId === 'scenario-run.v1'), s.id);
  assert.deepEqual(verifies.map((/** @type {any} */ s) => s.page.holds ? 'VERIFICATION_HOLDS' : 'VERIFICATION_FAILS'), verifies.map((/** @type {any} */ s) => s.expect));
});

test('the one leaf dependency admits only its leaves, each by its digest, holds none in its entry, and pins the reader and the profiles', () => {
  const { entry, dependency, programs: admitted } = declaration(), P = programs();
  assert.equal(entry.providerProfileId, PROVIDER);
  assert.equal(entry.language, 'node');
  assert.deepEqual(Object.keys(admitted).sort(), ['native-values', 'project-circuit', 'read-draft', 'short-digests']);
  const guard = new Script(entry.operations[0].program[0].arguments[0].value);
  for (const { program } of Object.values(admitted)) assert.equal(guard.runInNewContext({ program }), program);
  assert.notEqual(guard.runInNewContext({ program: P['read-draft'] + ' ' }), P['read-draft'] + ' ');
  // The program travels in the step's configuration: the entry every run reads holds the guard alone.
  assert.ok(!JSON.stringify(entry).includes('reader.readExpression') && !JSON.stringify(entry).includes('PROFILES'));
  for (const a of ADMITTED_ELSEWHERE) assert.ok(dependency.artifacts.some((/** @type {any} */ x) => x.digest === a.digest), a.id);
  for (const [id, path] of Object.entries(MODULES)) {
    const text = readFileSync(new URL('../../../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
    assert.equal(dependency.artifacts.find((/** @type {any} */ a) => a.id === `${PROVIDER}-${id}.js`)?.digest, sha256(text), path);
  }
  // Every leaf that reads expressions pins every profile Project code serves, by the digest the page names it by.
  assert.deepEqual(servedProfiles().map((p) => [p.id, p.digest]), Object.entries(D.language.profiles).map(([id, p]) => [id, /** @type {any} */ (p).digest]));
  for (const leaf of ['read-draft', 'native-values', 'project-circuit']) for (const { digest } of servedProfiles()) assert.ok(P[leaf].includes(digest), `${leaf} ${digest}`);
  assert.ok(!P['short-digests'].includes('readExpression') && P['short-digests'].length < 1000);
});

test('the read leaf reads each draft as the page\'s reader does, by the profile the draft names, and reads nothing it isn\'t handed', () => {
  for (const s of reads) {
    const { request, stored } = s, read = runStep('read-draft', { ...request, ...stored }), profile = profileOf(request.draft.profile);
    const here = readExpression(request.draft.text, profile, stored.circuit, request.draft.pointer);
    assert.deepEqual('refused' in here ? read.read.refused && { code: read.read.refused.code, from: read.read.refused.from, to: read.read.refused.to, name: read.read.refused.name } : read.read.sej,
      'refused' in here ? { code: here.refused.code, from: here.refused.from, to: here.refused.to, name: here.refused.name } : here.sej, s.id);
    assert.deepEqual(read.before, nodeAt(stored.circuit, request.draft.pointer) ?? null, s.id);
    assert.deepEqual(runStep('read-draft', request).unread, ['circuit'], s.id);
  }
});

test('each command\'s own steps are read by the linked reader with no hole, use only operators the kernels evaluate, and answer what their code answers', () => {
  const evaluatorSteps = loweredSteps(reader, evaluator.RULES);
  for (const { expression } of Object.values(evaluatorSteps)) assert.deepEqual([...opsOf(expression)].filter((op) => !KERNEL_OPS.has(op)), []);
  for (const [id, form] of Object.entries(FORMS)) {
    const { holes, ...steps } = form.stepsOf(reader);
    assert.deepEqual(holes.map((/** @type {any} */ h) => `${h.step}:${h.line} ${h.text}`), [], id);
    for (const [name, expression] of Object.entries(steps)) {
      assert.ok(expression, `${id} ${name} isn't lowered`);
      assert.deepEqual([...opsOf(expression)].filter((op) => !KERNEL_OPS.has(op)), [], `${id} ${name}`);
    }
  }
  for (const request of asked) {
    assert.deepEqual(evaluate(evaluatorSteps.write.expression, { input: request, root: request }), rulesCode.write(request.cases, request.carry));
    const carried = { outcomeValue: { values: [{ id: 'x', value: 1 }], carry: request.carry } };
    assert.deepEqual(evaluate(evaluatorSteps.read.expression, { input: carried, root: carried }), rulesCode.read(carried.outcomeValue));
  }
  const rs = reading.stepsOf(reader), vs = verifying.stepsOf(reader), ps = projecting.stepsOf(reader), as = applying.stepsOf(reader);
  for (const s of reads) for (const handed of [{ ...s.request, ...s.stored }, s.request]) {
    const r = s.request, read = runStep('read-draft', handed), held = evaluate(rs.hold, { input: read, root: r });
    assert.deepEqual(held, readHold.hold(read, r.draft, r.projection), s.id);
    assert.deepEqual(evaluate(rs.answer, { input: held, root: r }), readCode.answer(held, r.draft, r.projection), s.id);
  }
  verifies.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    const r = s.request, native = runStep('native-values', { ...r, ...s.stored }), held = evaluate(vs.hold, { input: native, root: r });
    assert.deepEqual(held, verifyHold.hold(native, r.projection, r.change), s.id);
    assert.deepEqual(evaluate(vs.ask, { input: held, root: r }), verifyCode.ask(held, r.change), s.id);
    const envelope = { executionTarget: evaluator.ID, disposition: 'terminated', result: evaluator.answerOf(rules, asked[i]) };
    assert.deepEqual(evaluate(vs.compare, { input: envelope, root: r }), verifyCode.compare(envelope.result, r.runs), s.id);
  });
  for (const s of projects) {
    const took = evaluate(ps.take, { input: s.request, root: s.request }), written = runStep('project-circuit', took);
    assert.deepEqual(took, projectCode.take(s.request), s.id);
    assert.deepEqual(evaluate(ps.compose, { input: written, root: s.request }), projectCode.compose(written), s.id);
  }
  for (const s of applies) {
    const r = s.request, short = runStep('short-digests', r);
    assert.deepEqual(evaluate(as.decide, { input: short, root: r }), applyCode.decide(short, r.request, r.change, r.verification, r.decision), s.id);
  }
});

test('every refusal the commands word is worded as the editor words it', () => {
  const draft = { contractId: 'expression-draft.v1', revision: 'sha256:' + '1'.repeat(64), circuit: 'place-order', pointer: '/outcomes/OVER_LIMIT/when', profile: 'sha256:' + '2'.repeat(64) };
  for (const code of Object.keys(W.codes)) {
    const held = { unread: [], held: true, draft: 'sha256:' + '3'.repeat(64), same: false, before: null, read: { refused: { code, from: 0, to: 3, name: 'abs' } } };
    assert.equal(readCode.answer(held, draft, { language: 'Java' }).refused.says, fill(W.codes[code], { name: 'abs', language: 'Java' }), code);
  }
  const R0 = 'sha256:' + 'a'.repeat(64), R1 = 'sha256:' + 'b'.repeat(64), P = 'sha256:' + 'c'.repeat(64), pointer = '/outcomes/OVER_LIMIT/when';
  const request = { contractId: 'circuit-language-edit-request.v1', revision: R1, circuit: 'place-order', pointer, profile: P };
  const change = { contractId: 'expression-change.v1', revision: R1, circuit: 'place-order', pointer, profile: P, draft: 'sha256:' + 'd'.repeat(64), status: 'changed', before: null,
    after: { op: 'literal', value: true }, edit: { source: 'place-order', change: pointer, to: { op: 'literal', value: true } } };
  const verification = (/** @type {string} */ revision, /** @type {boolean} */ failed, /** @type {boolean} */ parted) => ({ contractId: 'expression-verification.v1', revision, circuit: 'place-order', pointer, profile: P,
    change: sha256(canonical(change)), fixtures: [{ label: 'Pens past the limit', expect: 'OVER_LIMIT', reached: failed ? null : 'OVER_LIMIT', holds: !failed }],
    compared: [{ fixture: 'Pens past the limit', native: 1, sej: parted ? 2 : 1, agree: !parted, ...(parted ? { first: { pointer: pointer + '/right', native: 1, sej: 2 } } : {}) }], holds: !failed && !parted });
  const decided = (/** @type {any} */ v) => applying.runOf(applying.stepsOf(reader), { contractId: 'apply-circuit-edit-request.v1', request, change, verification: v,
    decision: { contractId: 'edit-decision.v1', revision: R1, circuit: 'place-order', pointer, change: sha256(canonical(change)), verification: sha256(canonical(v)), decision: 'accept' } });
  assert.equal(decided(verification(R0, false, false)).refused.says, fill(W.stale, { verified: R0.slice(7, 17), current: R1.slice(7, 17) }));
  assert.equal(decided(verification(R1, true, true)).refused.says, fill(W.failed, { fixture: 'Pens past the limit', pointer: pointer + '/right' }));
  assert.equal(decided(verification(R1, true, false)).refused.says, fill(W.failedFixture, { fixture: 'Pens past the limit' }));
  assert.equal(decided(verification(R1, false, true)).refused.says, fill(W.disagree, { pointer: pointer + '/right', fixture: 'Pens past the limit' }));
  assert.equal(decided(verification(R1, false, false)).code, 'REVISION_UNREAD');
});

test('project-sej-expression writes a bare sej-source in every served profile as the page writes it, and every expression reads back', (t) => {
  const command = projecting.commandOf(reader, projects.map((/** @type {any} */ s) => s.request));
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => p.name), ['take', 'project', 'compose']);
  let held = 0;
  command.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    const page = projects[i].page, mine = f.expected.projections.find((/** @type {any} */ p) => p.profile === page.profile);
    assert.deepEqual({ circuit: f.expected.circuit, profile: mine?.profile, language: mine?.language, file: mine?.file, source: mine?.source, ranges: mine?.ranges },
      { circuit: page.circuit, profile: page.profile, language: page.language, file: page.file, source: { contract: page.source.contract, digest: page.source.digest }, ranges: page.ranges }, projects[i].id);
    assert.deepEqual(f.expected.projections.map((/** @type {any} */ p) => p.profile), servedProfiles().map((p) => p.digest));
    assert.equal(canonical(projecting.runOf(projecting.stepsOf(reader), structuredClone(f.input))), canonical(f.expected), projects[i].id);
    if (f.expected.projections.every((/** @type {any} */ p) => p.readBack.held === p.readBack.expressions && p.readBack.expressions > 0)) held += 1;
  });
  t.diagnostic(`project-sej-expression: ${held} of ${command.fixtures.length} fixtures read every expression back in every profile`);
  assert.equal(held, command.fixtures.length);
});

test('read-expression-into-sej answers each state the change the page answers there once the circuit is handed, and CIRCUIT_UNREAD on its request alone', (t) => {
  const command = reading.commandOf(reader, reads.map((/** @type {any} */ s) => ({ request: s.request, stored: s.stored }))), schema = inlined(CHANGE);
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => p.name), ['read', 'hold', 'answer']);
  assert.deepEqual(command.holes, []);
  command.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    assert.deepEqual(problems(schema, f.expected), [], reads[i].id);
    assert.equal(canonical(f.expected), canonical(reads[i].page), reads[i].id);
  });
  const alone = reading.commandOf(reader, reads.map((/** @type {any} */ s) => ({ request: s.request })));
  assert.deepEqual([...new Set(alone.fixtures.map((/** @type {any} */ f) => f.expected.code))], ['CIRCUIT_UNREAD']);
  const read = command.fixtures.filter((/** @type {any} */ f) => f.expected.status !== 'refused').length;
  t.diagnostic(`read-expression-into-sej: with the circuit handed, ${read} reads and ${command.fixtures.length - read} refusals of ${command.fixtures.length}; on the request alone, ${alone.fixtures.length} CIRCUIT_UNREAD`);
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
  const [first] = asked, ok = first.cases[0], refusing = { id: 'refusing', expression: { op: 'greater-than', left: { op: 'literal', value: 1 }, right: { op: 'literal', value: 'one' } }, input: {} };
  const answer = evaluator.answerOf(rules, { cases: [ok, refusing, ok], carry: null });
  assert.deepEqual(answer.values, [{ id: ok.id, value: evaluate(ok.expression, { input: ok.input }) }, { id: 'refusing', refused: true }, { id: ok.id, value: evaluate(ok.expression, { input: ok.input }) }]);
});

test('verify-expression-projection answers each state the verification the page answers once the draft and circuit are handed, never evaluating SEJ itself', (t) => {
  const command = verifying.commandOf(reader, rules, verifies.map((/** @type {any} */ s) => ({ request: s.request, stored: s.stored }))), schema = inlined(VERIFICATION);
  assert.deepEqual(command.invokes, [evaluator.ID]);
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => [p.name, p.platform]), [['native', 'sej-expression-language-v1-port.v1'], ['hold', 'sda-authority-transformation-port.v1'],
    ['ask', 'sda-authority-transformation-port.v1'], ['evaluate', 'generic-capability-invocation.v1'], ['compare', 'sda-authority-transformation-port.v1']]);
  assert.deepEqual(command.holes, []);
  // The kernel's values come only through the invocation: what the ask carries holds no SEJ, only the language's values.
  for (const request of asked) assert.ok(!JSON.stringify(request.carry).includes('"op"'));
  command.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    assert.deepEqual(problems(schema, f.expected), [], verifies[i].id);
    assert.equal(canonical(f.expected), canonical(verifies[i].page), verifies[i].id);
  });
  const parted = command.fixtures.flatMap((/** @type {any} */ f) => f.expected.compared.filter((/** @type {any} */ c) => c.first));
  assert.ok(parted.length > 0, 'no state the scene compares parts');
  for (const c of parted) assert.notEqual(canonical(c.first.native), canonical(c.first.sej), c.first.pointer);
  const alone = verifying.commandOf(reader, rules, verifies.map((/** @type {any} */ s) => ({ request: s.request })));
  assert.deepEqual([...new Set(alone.fixtures.map((/** @type {any} */ f) => f.expected.code))], ['DRAFT_UNREAD']);
  t.diagnostic(`verify-expression-projection: with the draft and circuit handed, ${command.fixtures.length} verifications (${command.fixtures.filter((/** @type {any} */ f) => f.expected.holds).length} hold); on the request alone, ${alone.fixtures.length} DRAFT_UNREAD`);
});

test('apply-circuit-edit decides each state as the page decides it, on every member its four documents settle, and refuses by value what they don\'t', (t) => {
  const command = applying.commandOf(reader, applies.map((/** @type {any} */ s) => s.request)), schema = inlined(RESULT);
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => p.name), ['short', 'decide']);
  assert.deepEqual(command.holes, []);
  let decided = 0;
  command.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    const page = applies[i].page;
    if (page.status === 'APPLIED') return assert.equal(f.expected.code, 'REVISION_UNREAD', applies[i].id);
    assert.equal(canonical(f.expected), canonical(decidable(page)), applies[i].id);
    assert.deepEqual(problems(schema, { ...f.expected, documents: page.documents, handled: page.handled }), [], applies[i].id);
    decided += 1;
  });
  t.diagnostic(`apply-circuit-edit: ${decided} of ${command.fixtures.length} decided as the page decides (none contract-valid alone: documents and handled are unread), ${command.fixtures.length - decided} refused by value`);
});
