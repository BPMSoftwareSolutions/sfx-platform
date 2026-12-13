import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { activeRead } from '../../../live-circuit/circuit/api-catalogue/js/publication.js';
import { stepsOf, revisedOf } from '../../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { readingSteps } from '../reader.mjs';
import { buildParserDeclaration } from '../parser/declaration.mjs';
import { identityOf, providerPlan } from '../parser/binding.mjs';
import { selectedAuthorityDigest, selectionSql, storageRecords } from '../authority/selection.mjs';
import { foundation } from '../mapping.mjs';
import { activeWritings } from '../compose.mjs';

const read = path => readFileSync(new URL('../../../docs/' + path, import.meta.url));
const report = JSON.parse(read('frontend-kernel/parser/local-qualification.json'));
const active = activeRead(JSON.parse(gunzipSync(read('maintenance/evidence/2026-12-10/api-catalogue-fixtures/active-39.json.gz'))), '');
const command = active.originals.get('read-code-into-circuit').document;
const prior = stepsOf(command);
const statements = { measure: 'measure', dependency: 'dependency', mapping: 'mapping' };

test('the revised reader leaves original requests and every invocation untouched', () => {
  const next = readingSteps(prior, statements);
  const document = revisedOf(command, next);
  assert.deepEqual(stepsOf(document), next);
  for (const [i, step] of prior.entries()) {
    if (i % 2) assert.deepEqual(next[i], step);
    else {
      const expression = next[i].configuration.expression;
      assert.deepEqual(expression.else, step.configuration.expression);
      assert.equal(evaluate(expression.when, { root: {} }), false);
      assert.equal(evaluate(expression.when, { root: { frontend: true } }), false);
    }
  }
  assert.throws(() => readingSteps(next, statements), /already/);
  assert.throws(() => readingSteps(prior.slice(1), statements), /changed/);
});

test('frontend requests forward only measured input, the selected rules and the model share', () => {
  const next = readingSteps(prior, statements);
  const root = { file: { name: 'test.js' }, frontend: { includeSource: false }, source: 'ignored', mapping: 'ignored' };
  const run = (i, result) => evaluate(next[i].configuration.expression, { root, input: { result } });
  assert.deepEqual(run(0).dispatchRequest.input, root.file);
  for (const [i, status] of [[2, 'MEASURED'], [4, 'VERIFIED']]) {
    for (const value of [{ status }, JSON.stringify({ status })]) {
      const request = run(i, { value });
      assert.equal(request.executionTarget, 'sql-database-reader');
      assert.deepEqual(request.dispatchRequest.input, { status });
    }
  }
  const checked = { status: 'READY', mapping: { selected: true }, source: 'measured' };
  const target = run(6, { value: checked });
  assert.equal(target.executionTarget, 'parse-frontend-syntax');
  assert.deepEqual(target.dispatchRequest, { request: { ...checked, frontend: root.frontend } });
  assert.deepEqual(run(8, { status: 'REFUSED' }), { status: 'REFUSED' });
});

test('the local provider record pins each module, mapping and complete request and answer', () => {
  for (const [name, file] of Object.entries({ detect: 'reading/detect.js', lower: 'writing/lower.js', answer: 'parser/answer.js' })) {
    const source = read('frontend-kernel/' + file).toString('utf8').replaceAll('\r\n', '\n');
    assert.equal('sha256:' + createHash('sha256').update(source).digest('hex'), report.modules[name]);
  }
  assert.equal(report.authority, selectedAuthorityDigest());
  assert.equal(report.observations.length, foundation.fixtures.length);
  for (const [i, row] of report.observations.entries()) {
    const { input, observation } = foundation.fixtures[i];
    assert.equal(row.inputDigest, observation.inputDigest);
    assert.equal(row.answerDigest, observation.expectedDigest);
    assert.equal(row.file, input.file);
    assert.equal(row.revision, input.revision);
  }
  assert.equal(report.sortedMappings, 25);
  assert.equal(report.sourceReadbacks, 20);
  assert.throws(() => activeWritings(report), /HOST_CATALOG_INCOMPLETE/);
});

test('a readable inspection does not by itself establish a provider', () => {
  const id = 'parser', row = { provider_id: id, provider_state: 'ABSENT' };
  const inspection = { status: 'READ', providerId: id, identityResultSet: 'provider_identity',
    resultSets: [{ name: 'provider_identity', rows: [row] }] };
  assert.equal(identityOf(inspection, id).state, 'ABSENT');
  assert.throws(() => identityOf(inspection, 'other'));
  row.provider_state = 'DECLARED';
  assert.throws(() => identityOf(inspection, id), /identity/);
});

test('a binding requires current, matching dependency and provider selections in order', () => {
  const id = 'test-parser', program = { name: 'test' };
  const operation = { operationId: 'read', meaning: 'Read syntax' };
  const parser = {
    entry: { providerProfileId: id, language: 'node', module: 'node:vm', export: 'Script',
      effectClassification: 'pure', operations: [{ ...operation, program }] },
    dependency: { dependencyId: id, meaning: 'Read a file', operations: [{ ...operation, programs: { node: program } }] },
  };
  const selection = (address, semantics, hex) => ({
    contractId: 'agent-declaration.v1', ...address, revision: 1, revisions: 1, current: true,
    digest: 'sha256:' + hex.repeat(64), declaration: { address, semantics },
  });
  const first = providerPlan(parser);
  assert.equal(first.provider, undefined);
  const dependency = selection(first.dependency.address, parser.dependency, 'a');
  const second = providerPlan(parser, dependency);
  assert.equal(second.provider.dependency.definitionDigest, dependency.digest);
  assert.equal(second.binding, undefined);
  const provider = selection({ kind: 'PROVIDER', namespace: 'sidefx:providers', id }, second.provider, 'b');
  const { binding } = providerPlan(parser, dependency, provider);
  assert.equal(binding.entry.sourceProviderDefinitionDigest, provider.digest);
  assert.equal(binding.overlay.providerProfileDigest, second.provider.profile.profileDigest);
  assert.equal(binding.overlay.mechanicId, first.port.id);
  for (const invalid of [{ current: 'false' }, { revision: undefined, revisions: undefined },
    { revision: 0, revisions: 0 }, { revisions: 2 }, { contractId: 'other' }]) {
    assert.throws(() => providerPlan(parser, { ...dependency, ...invalid }), /DEPENDENCY selection/);
    assert.throws(() => providerPlan(parser, dependency, { ...provider, ...invalid }), /PROVIDER selection/);
  }
  assert.throws(() => providerPlan(parser, { ...dependency, digest: 'sha256:' + 'c'.repeat(64) }, provider),
    /Selected provider differs/);
});

test('artifact preparation rejects missing or altered input before producing a program', async () => {
  assert.throws(() => storageRecords({}), /Supply exactly/);
  const fetchImpl = async () => ({ ok: true, arrayBuffer: async () => new Uint8Array(135632) });
  await assert.rejects(() => buildParserDeclaration({ fetchImpl }), /Expected values/);
  const selection = selectionSql();
  assert.ok(selection.includes(foundation.addition.basis.digest));
  assert.ok(selection.includes(selectedAuthorityDigest()));
  assert.match(selection, /WHEN @basisActive = 0 THEN 0/);
  assert.doesNotMatch(selection, /\b(UPDATE|DELETE|EXEC)\b/i);
});
