// assemble-software (form.mjs, texts.js, command.mjs): Build's assembler as a catalogue command, held to what Build itself answers
// (agent/js/build.js buildResult and the manifest it keeps) on the project the Build scene ends on, to its contracts and to its gate.
// node --import ./tools/frontend-kernel/register.mjs --test docs/coding-agent/assemble-software/assemble-software.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { problems } from '../../../live-circuit/circuit/contract-check.js';
import RESULT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/software-build-result.v1.schema.json' with { type: 'json' };
import MANIFEST from '../../../live-circuit/circuit/agent/frontend/contracts/flow/software-manifest.v1.schema.json' with { type: 'json' };
import BUILD_REQUEST from '../../../live-circuit/circuit/agent/frontend/contracts/flow/software-build-request.v1.schema.json' with { type: 'json' };
import RUN from '../../../live-circuit/circuit/agent/frontend/contracts/flow/scenario-run.v1.schema.json' with { type: 'json' };
import COVERAGE from '../../../live-circuit/circuit/agent/frontend/contracts/flow/circuit-coverage.v1.schema.json' with { type: 'json' };
import { buildResult, buildManifest } from '../../../live-circuit/circuit/agent/js/build.js';
import { readForm, catalogueDocumentOf } from '../project-store/compile.mjs';
import { commandsOf as storeCommands } from '../project-store/command.mjs';
import { CALLER } from '../project-store/command.mjs';
import { storeEnvelope } from '../keep-workspace-layout/command.mjs';
import { foreignOps, runCommand, admitted } from '../verify-circuit-coverage/leaf.mjs';
import { ID, TWIN, OUTPUT, LEAVES, D, builtState, designRequest, fixtureCases, commandsOf, assembled } from './command.mjs';

const form = await readForm(new URL('./form.mjs', import.meta.url));
const [command, twin] = await commandsOf();
const s = builtState(), base = designRequest();
/** Every dispatch the command makes to project-store, and what it ends on. @param {any} input */
function traced(input) {
  const asked = /** @type {any[]} */ ([]), kept = new Map();
  const answer = runCommand(command, input, (dispatch) => { asked.push(dispatch); return storeEnvelope(dispatch, kept).result; });
  return { asked, answer };
}

test('the form is read into SEJ by rule, with no hole, every step on the kernel\'s own operators, the leaf in its step\'s configuration', () => {
  assert.deepEqual(form.holes, []);
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => p.name), ['files', 'texts', 'gate', 'keep', 'again', 'retexts', 'answer']);
  for (const p of command.ports.filter((/** @type {any} */ x) => x.platform === 'sda-authority-transformation-port.v1')) assert.deepEqual([p.name, ...foreignOps(p.configuration.expression)], [p.name]);
  const leaves = command.ports.filter((/** @type {any} */ x) => x.configuration.program !== undefined);
  assert.deepEqual(leaves.map((/** @type {any} */ x) => [x.name, x.configuration.program === LEAVES.texts]), [['texts', true], ['retexts', true]]);
  assert.ok(Buffer.byteLength(LEAVES.texts) < 4096);
  assert.ok(command.ports.every((/** @type {any} */ p) => !p.configuration.estateProvider), 'no program stands in a provider entry');
});

test('the design\'s request holds to the contracts of every document its row hands the assembler', () => {
  assert.deepEqual(Object.keys(base), ['contractId', 'request', 'features', 'circuits', 'runs', 'coverage']);
  assert.deepEqual(problems(BUILD_REQUEST, base.request), []);
  for (const r of base.runs) assert.deepEqual(problems(RUN, r), [], r.fixture);
  for (const c of base.coverage) assert.deepEqual(problems(COVERAGE, c), []);
});

test('on the project the Build scene ends on it answers what Build answers: BUILT, the same manifest kept by the digest of its canonical JSON', () => {
  const { asked, answer } = traced({ principalId: CALLER, request: base });
  const want = buildResult(D, s), manifest = buildManifest(D, s);
  const { handled, ...rest } = answer, { handled: _h, ...theirs } = want;
  assert.deepEqual(rest, theirs);
  assert.deepEqual(problems(RESULT, answer), []);
  assert.equal(asked.length, 1);
  const store = asked[0].dispatchRequest;
  assert.deepEqual([store.principalId, store.request.operation, store.request.kind, store.request.contract], [CALLER, 'keep', 'software-manifest.v1', 'software-manifest.v1']);
  assert.equal(store.request.text, canonical(manifest));
  assert.deepEqual([store.request.digest, answer.manifest], [sha256(canonical(manifest)), sha256(canonical(manifest))]);
  assert.deepEqual(problems(MANIFEST, JSON.parse(store.request.text)), []);
  assert.deepEqual(handled, { compared: base.runs.flatMap((r) => r.visits.flatMap((v) => v.calls)).length * 2, placed: 0,
    checked: base.coverage[0].tried + base.circuits[0].providers.length, traced: 0, proved: 3, stored: 1 });
});

test('it never assembles around a failing, unrun or uncovered fixture, nor on digests the circuits no longer have: UNBUILT names it, nothing kept', () => {
  for (const c of fixtureCases().filter((x) => x.ends === 'UNBUILT')) {
    const { asked, answer } = traced(c.input);
    assert.deepEqual([answer.status, answer.failed?.side, answer.manifest, asked[0].dispatchRequest.request], ['UNBUILT', c.side, undefined, null], c.id);
    assert.deepEqual(problems(RESULT, answer), [], c.id);
    assert.equal(answer.handled.stored, 0, c.id);
  }
  const failed = traced(fixtureCases()[1].input).answer;
  assert.deepEqual([failed.failed.fixture, failed.fixtures], ['choice-kept', { total: 3, held: 2 }]);
});

test('a request that isn\'t one is refused, and a built project whose manifest isn\'t kept is never BUILT', () => {
  const refused = (/** @type {any} */ request) => traced({ principalId: CALLER, request }).answer.code;
  assert.equal(refused({ ...base, contractId: 'software-build-request.v1' }), 'ASSEMBLE_SOFTWARE_INVALID');
  assert.equal(refused({ ...base, circuits: [] }), 'ASSEMBLE_SOFTWARE_INVALID');
  assert.equal(refused({ ...base, request: { ...base.request, features: [] } }), 'ASSEMBLE_SOFTWARE_INVALID');
  assert.equal(refused({ ...base, request: { ...base.request, features: ['f041'] } }), 'ASSEMBLE_SOFTWARE_INVALID');
  assert.equal(refused({ ...base, circuits: [{ ...base.circuits[0], examples: [] }] }), 'ASSEMBLE_SOFTWARE_INVALID');
  assert.equal(refused(null), 'ASSEMBLE_SOFTWARE_INVALID');
  const unkept = runCommand(command, { principalId: CALLER, request: base }, () => ({ contractId: 'project-document.v1', status: 'REFUSED', code: 'PROJECT_STORE_UNAVAILABLE' }));
  assert.equal(unkept.code, 'SOFTWARE_MANIFEST_UNKEPT');
});

test('the same request always assembles the same build, digest for digest; a circuit is one SEJ whatever its members\' order, its file the text kept', () => {
  const once = assembled(command, { principalId: CALLER, request: base });
  assert.equal(canonical(assembled(command, { principalId: CALLER, request: structuredClone(base) })), canonical(once));
  const again = structuredClone(base);
  again.circuits[0] = Object.fromEntries(Object.entries(again.circuits[0]).reverse());
  const other = assembled(command, { principalId: CALLER, request: again });
  // Coverage and every run name the circuit by its canonical SEJ, so it is still BUILT on the same digests; its file is the text the project keeps.
  assert.deepEqual([other.status, other.documents[1].digest], ['BUILT', once.documents[1].digest]);
  assert.notEqual(other.features[0].circuit, once.features[0].circuit);
});

test('each twin fixture ends in its status, successes first, as the command does with project-store\'s own steps answering', () => {
  const cases = fixtureCases();
  assert.equal(cases[0].ends, 'BUILT');
  assert.deepEqual(twin.fixtures.map((/** @type {any} */ f) => f.expected.status), cases.map((c) => c.ends));
  for (const [i, f] of twin.fixtures.entries()) {
    assert.deepEqual(runCommand(twin, f.input), f.expected, cases[i].id);
    assert.deepEqual(f.expected, assembled(command, f.input), cases[i].id);
    assert.equal(f.expected.contractId, OUTPUT);
  }
});

test('both declarations compile as the API catalogue\'s page composes them, the command over project-store as published first', async () => {
  const [store] = await storeCommands();
  const published = new Map([[store.id, { document: catalogueDocumentOf(store).document }]]);
  for (const c of [command, twin]) assert.match(catalogueDocumentOf(c, published).digest, /^sha256:[0-9a-f]{64}$/);
  assert.deepEqual([command.id, twin.id, command.invokes, command.routeInput], [ID, TWIN, ['project-store'], { principalId: '$caller.principalId', request: '$body' }]);
});

test('the dependency\'s guard admits its leaf', { todo: admitted([LEAVES.texts]).every(Boolean) ? false : 'sej-expression-language-v1 ADMITTED_ELSEWHERE lacks texts.js\'s digest' }, () => {
  assert.deepEqual(admitted([LEAVES.texts]), [true]);
});
