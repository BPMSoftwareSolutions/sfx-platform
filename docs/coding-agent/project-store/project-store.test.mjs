// project-store, read from its form by rule and run as the kernel runs a command's ports (compile.mjs runPorts). What its SEJ answers is
// held to what the form's own JavaScript answers on the same values, and each fixture of its twin ends in the success it is for.
// node --import ./tools/frontend-kernel/register.mjs --test docs/coding-agent/project-store/project-store.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { commandsOf, fixtureCases, identityAnswer, envelopeOf, CALLER, ID, TWIN } from './command.mjs';
import { runPorts, catalogueDocumentOf } from './compile.mjs';
import { prepare, answer } from './form.mjs';

const [command, twin] = await commandsOf();
const hex = (/** @type {string} */ t) => createHash('sha256').update(Buffer.from(t, 'utf8')).digest('hex');
/** The form's own JavaScript, run as the command runs: prepare, identity's answer, answer. @param {any} input @param {any} kept */
const original = (input, kept) => answer(input, envelopeOf(identityAnswer(prepare(input).dispatchRequest.input, kept)));
/** The command's SEJ on the same values, identity answering as its procedures do. @param {any} input @param {any} kept */
const lowered = (input, kept) => runPorts(command, input, (d) => {
  assert.deepEqual([d.executionTarget, d.dispatchRequest.dataSource, d.dispatchRequest.resultColumn], ['sql-database-reader', 'sfx-identity-database', 'value']);
  return envelopeOf(identityAnswer(d.dispatchRequest.input, kept)).result;
});

test('the form is read into SEJ by rule, each own step one transformation port, and its store the generic invocation', () => {
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => [p.name, p.platform]), [
    ['prepare', 'sda-authority-transformation-port.v1'], ['store', 'generic-capability-invocation.v1'], ['answer', 'sda-authority-transformation-port.v1']]);
  assert.deepEqual(twin.ports.map((/** @type {any} */ p) => p.name), ['prepare', 'store', 'answer']);
  // The twin is the command but its store: the same steps, by value.
  assert.deepEqual([twin.ports[0], twin.ports[2]], [command.ports[0], command.ports[2]]);
  assert.equal(twin.ports[1].platform, 'sda-embodiment-plan-port.v1');
  assert.deepEqual(command.invokes, []);
});

test('the statement is a procedure the draft declares, with the caller and the request bound as @input and nothing interpolated', () => {
  const { cases } = fixtureCases();
  for (const c of cases) {
    const d = runPorts({ ports: [command.ports[0]] }, c.input).dispatchRequest;
    assert.equal(d.statement, c.input.request.operation === 'read' ? 'EXEC evidence.read_project_document @input = @input;' : 'EXEC evidence.keep_project_document @input = @input;');
    assert.deepEqual(d.input, { principalId: CALLER, request: c.input.request });
  }
});

test('its SEJ answers what its JavaScript answers, for every outcome identity can give', () => {
  const { kept, cases } = fixtureCases();
  const [keepNew, keepKept, readKept] = cases.map((c) => c.input);
  const other = { ...keepNew, request: { ...keepNew.request, digest: 'sha256:' + hex(keepNew.request.text + ' ') } };
  const absent = { ...readKept, request: { ...readKept.request, digest: keepNew.request.digest } };
  const conflict = { ...keepKept, request: { ...keepKept.request, contract: 'feature-spec' } };
  const invalid = { principalId: CALLER, request: null };
  const rows = [keepNew, keepKept, readKept, other, absent, conflict, invalid];
  for (const input of rows) assert.deepEqual(lowered(input, kept), original(input, kept), JSON.stringify(input.request).slice(0, 120));
  assert.deepEqual(rows.map((x) => lowered(x, kept).status), ['KEPT', 'REUSED', 'FOUND', 'REFUSED', 'REFUSED', 'REFUSED', 'REFUSED']);
  assert.deepEqual(rows.slice(3).map((x) => lowered(x, kept).code), ['PROJECT_DOCUMENT_DIGEST_MISMATCH', 'PROJECT_DOCUMENT_ABSENT', 'PROJECT_DOCUMENT_CONFLICT', 'PROJECT_DOCUMENT_INVALID']);
});

test('nothing is answered kept or found unless the digest identity read back is the one asked for', () => {
  const { kept, cases } = fixtureCases();
  for (const c of cases) {
    const page = identityAnswer(c.input, kept);
    for (const changed of [{ read: 'sha256:' + hex('other') }, { digest: 'sha256:' + hex('other') }, { project: 'another' }]) {
      const got = runPorts(command, c.input, () => envelopeOf({ ...page, ...changed }).result);
      assert.deepEqual([got.status, got.code], ['REFUSED', 'PROJECT_DOCUMENT_DIGEST_MISMATCH'], c.id + ' ' + JSON.stringify(changed));
      assert.deepEqual(got, original(c.input, kept) && answer(c.input, envelopeOf({ ...page, ...changed })));
    }
    // No answer at all is the store being unavailable, never a pass.
    assert.equal(runPorts(command, c.input, () => null).code, 'PROJECT_STORE_UNAVAILABLE');
  }
});

test('each fixture of the twin runs with only identity\'s answer mocked and ends in its success: kept, reused, read back', () => {
  const { cases } = fixtureCases();
  assert.deepEqual(twin.fixtures.map((/** @type {any} */ f) => f.expected.status), ['KEPT', 'REUSED', 'FOUND']);
  twin.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    assert.deepEqual(runPorts(twin, f.input), f.expected);
    assert.deepEqual(f.input, cases[i].input);
    const asked = f.input.request;
    assert.equal(f.expected.digest, asked.digest);
    assert.equal(f.expected.at, `projects/${asked.project}/${asked.kind}/${asked.digest.slice(7)}.json`);
    if (asked.operation === 'read') assert.equal('sha256:' + hex(f.expected.text), asked.digest);
    else assert.equal(f.expected.bytes, Buffer.byteLength(asked.text, 'utf8'));
  });
});

test('both declarations compile as the API catalogue\'s page composes them', () => {
  for (const c of [command, twin]) {
    const { document, digest } = catalogueDocumentOf(c);
    assert.equal(document.capabilityId, c.id);
    assert.match(digest, /^sha256:[0-9a-f]{64}$/);
  }
  assert.deepEqual([command.id, twin.id], [ID, TWIN]);
});
