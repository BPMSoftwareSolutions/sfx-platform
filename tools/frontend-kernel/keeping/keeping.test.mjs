// Kept conversions: the two route commands' steps, run by the SEJ engine around what the C# providers answer, and the providers'
// programs held to what they may reach and answer. The programs themselves were run by the kernel's C# declared-provider runner against a
// stub of the metadata server and Cloud Storage (docs/frontend-kernel/README.md, "Kept conversions"); the answers below are theirs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { providerOf, stepOf, PROVIDERS, BUCKET, METADATA, STORAGE } from './objects.mjs';
import { KEEP, READ, MOST } from './commands.mjs';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';

const PRINCIPAL = '00000000-0000-0000-0000-000000000000';
const content = gzipSync(Buffer.from(JSON.stringify({ path: 'sej/js/model.js', sources: { x: {} }, order: ['x'] }))).toString('base64');

/** A command run whole, the provider answering as given: its prepare, then its answer, the root being what the route binds. */
function run(command, root, provided) {
  const [prepare, step, answer] = command.ports, scope = (input) => ({ input, root });
  const request = evaluate(prepare.configuration.expression, scope(root));
  return { request, step, answer: evaluate(answer.configuration.expression, scope(provided(request))) };
}
const refusal = (f) => { try { f(); } catch (e) { return /** @type {any} */ (e).code ?? /** @type {any} */ (e).message; } return null; };

test('a conversion is kept under the caller and its file, and answered kept only when Cloud Storage took it', () => {
  const root = { principalId: PRINCIPAL, request: { path: 'sej/js/model.js', content } };
  const kept = run(KEEP, root, () => ({ status: 200 }));
  const name = `conversions/${PRINCIPAL}/sej/js/model.js.json.gz`;
  assert.deepEqual(kept.request, { name, content, contentType: 'application/gzip' });
  assert.deepEqual(kept.step, stepOf('sej-object-put-v1', 'keep'));
  assert.deepEqual(kept.answer, { contractId: 'sej-conversion-kept.v1', path: 'sej/js/model.js', name });
  assert.deepEqual(run(KEEP, root, () => ({ status: 403 })).answer, { code: 'SEJ_CONVERSION_NOT_KEPT', message: 'SEJ_CONVERSION_NOT_KEPT', status: 403 });
});

test('a file\'s kept conversion is read back whole, none is none, and anything else is unavailable', () => {
  const root = { principalId: PRINCIPAL, path: 'sej/js/model.js' };
  const read = run(READ, root, () => ({ status: 200, content }));
  assert.deepEqual(read.request, { name: `conversions/${PRINCIPAL}/sej/js/model.js.json.gz` });
  assert.deepEqual(read.answer, { contractId: 'sej-conversion.v1', path: 'sej/js/model.js', kept: { content } });
  // What Cloud Storage answers a name that holds nothing is its own error document, and none of it is answered.
  assert.deepEqual(run(READ, root, () => ({ status: 404, content: 'PEVycm9yPjxDb2RlPk5vU3VjaEtleTwvQ29kZT48L0Vycm9yPg==' })).answer,
    { contractId: 'sej-conversion.v1', path: 'sej/js/model.js', kept: null });
  assert.deepEqual(run(READ, root, () => ({ status: 403, content: '' })).answer, { code: 'SEJ_CONVERSION_UNAVAILABLE', message: 'SEJ_CONVERSION_UNAVAILABLE', status: 403 });
});

test('no caller, a path that leaves its folder and content too large are refused before anything is asked', () => {
  const asked = () => { throw Error('ASKED'); };
  const keep = (principalId, path, c = content) => refusal(() => run(KEEP, { principalId, request: { path, content: c } }, asked));
  const read = (principalId, path) => refusal(() => run(READ, { principalId, path }, asked));
  for (const f of [keep, read]) {
    assert.equal(f(undefined, 'a.js'), 'SEJ_CONVERSION_CALLER_REQUIRED');
    assert.equal(f('not-a-principal', 'a.js'), 'SEJ_CONVERSION_CALLER_REQUIRED');
    for (const path of [undefined, '', '..', '../other/a.js', 'a/../b.js', 'a/./b.js', './a.js', '/a.js', 'a//b.js', 'a.js/', 'a b.js', 'a?.js', 'a%2F.js', 'x'.repeat(401)])
      assert.equal(f(PRINCIPAL, path), 'SEJ_CONVERSION_PATH_INVALID', String(path));
    assert.equal(f(PRINCIPAL, 'x'.repeat(400)), 'ASKED');
    assert.equal(f(PRINCIPAL, 'live-circuit/circuit/console-data.js'), 'ASKED');
  }
  assert.equal(keep(PRINCIPAL, 'a.js', 42), 'SEJ_CONVERSION_CONTENT_INVALID');
  assert.equal(keep(PRINCIPAL, 'a.js', 'A'.repeat(MOST + 1)), 'SEJ_CONVERSION_TOO_LARGE');
});

test('each program reaches only the metadata server and the bucket, and answers only the status and the bytes', () => {
  for (const id of Object.keys(PROVIDERS)) {
    const { entry, dependency } = providerOf(id), [operation] = entry.operations;
    assert.equal(entry.language, 'csharp', 'every route runs in C#');
    assert.deepEqual(dependency.operations[0].programs.csharp, operation.program);
    assert.ok(JSON.stringify(entry).length < 8 * 1024);
    const scope = new Set(operation.parameters.map((p) => p.name));
    for (const s of operation.program) {
      // Every address is a literal of the program: the metadata server's, or the storage's followed by the bucket and a name.
      if (/\.(GetStringAsync|GetAsync|PutAsync)$/.test(s.invocation)) {
        const [address] = s.arguments;
        if (address.op === 'literal') assert.equal(address.value, METADATA);
        else assert.deepEqual(address.value.items.slice(0, 2), [{ op: 'literal', value: STORAGE }, { op: 'path', from: 'scope', path: 'bucket' }]);
      }
      if (s.invocation === 'value.Add') assert.ok(['status', 'content'].includes(s.arguments[0].value));
      for (const a of s.arguments ?? []) if (a.op === 'path' && a.path === 'token') assert.equal(s.invocation, 'new System.Net.Http.Headers.AuthenticationHeaderValue, System.Net.Http');
      if (s.bind) scope.add(s.bind);
    }
    assert.ok(scope.has(operation.result.from));
  }
  assert.equal(providerOf('sej-object-put-v1').entry.effectClassification, 'effect');
  assert.equal(providerOf('sej-object-get-v1').entry.effectClassification, 'observation');
  assert.deepEqual(stepOf('sej-object-get-v1', 'read').configuration, { providerId: 'sej-object-get-v1', bucket: BUCKET });
});

test('both are routes of the caller, the same path written and read', () => {
  assert.deepEqual([KEEP.route, READ.route], [{ method: 'POST', path: '/sej-conversions', callers: ['user'] }, { method: 'GET', path: '/sej-conversions', callers: ['user'] }]);
  for (const c of [KEEP, READ]) assert.equal(c.routeInput.principalId, '$caller.principalId');
});
