import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { evaluate } from '../../live-circuit/circuit/sej/js/sej.js';
import '../../live-circuit/circuit/sej/js/operators.js';
import { A } from '../../live-circuit/circuit/api-catalogue/js/data.js';
import { draftOf } from '../../live-circuit/circuit/api-catalogue/js/lens.js';
import { checkedDocument, documentOf, operationOf } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { activeRead, catalogueIndex, withActive } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { initial, step, view } from '../../live-circuit/circuit/api-catalogue/js/app.js';
import { catalogueOf } from '../../live-circuit/circuit/api-catalogue/js/catalogue-of.js';
import { engineeringParts } from '../../live-circuit/circuit/api-catalogue/js/engineering-of.js';
import { storeOf } from '../../live-circuit/circuit/api-catalogue/js/publishing-of.js';
import { SEJ } from '../../live-circuit/circuit/api-catalogue/js/data.js';
import { W } from '../../live-circuit/circuit/workbench/js/data.js';
import { id, path, retained, indexForm, expectedList, listingSteps, expectedSummary, queryInput } from './catalogue-index.mjs';
import { checkList } from './catalogue-open.mjs';
import { loadRevision } from '../../live-circuit/circuit/api-catalogue/js/lens.js';
import { publicationOf, publicationRequest, queryInputOf } from '../../live-circuit/circuit/api-catalogue/js/publication.js';

const active = activeRead(retained(), '');
const form = indexForm(active);
const { circuit, record } = draftOf({ ...A, active, liveCatalogue: true }, form);
const doc = documentOf(circuit);
const bindings = doc.graphSource.interfaceAuthority.portBindings;
const direct = ['serve-http-request', 'serve-api-request', id];

for (const projection of [expectedList, expectedSummary]) test(projection.name + ' renders every ID and the route lens with no declarations or receipts', () => {
  const index = catalogueIndex(projection(active));
  const catalogue = withActive(catalogueOf(A.catalogue, []), index);
  const { store } = storeOf(index, [], [], { drafts: [], carried: [] }, new Date().toISOString());
  const D = { ...A, liveCatalogue: true, index, active: null, store, catalogue, circuits: {}, estate: [], engine: { ...W, ...SEJ }, ...engineeringParts(A) };
  const S = initial(D, { framed: true });
  const render = state => {
    const html = view(state, D);
    assert.doesNotMatch(html.match(/undefined|NaN|\[object Object\]/)?.[0] ?? '', /.+/);
    return html;
  };
  const list = render(S), publishing = render(step(S, { pub: 'view' }, D));
  assert.equal(index.originals, undefined);
  for (const c of active.commands) {
    assert.ok(list.includes(`data-t="command:${c.id}"`), c.id);
    assert.ok(list.includes(`data-t="browse:${c.id}"`), c.id);
    assert.ok(publishing.includes(`data-t="pc:${c.id}"`), c.id);
  }
  const lens = render(step(S, { sel: 'command:read-active-host-catalog' }, D));
  assert.ok(lens.includes('GET /host-catalog/active'));
  assert.ok(lens.includes('Revise its steps'));
  assert.ok(list.includes('data-command-list'));
  assert.ok(list.includes('Find by name or route'));
  assert.ok(list.includes('GET /host-catalog/active'));
});

test('the list refuses an empty or mixed projection, duplicate entries and dangling routes', () => {
  const list = expectedList(active);
  for (const changed of [{ capabilities: [] }, { documents: [] }, { capabilities: [...list.capabilities, list.capabilities[0]] },
    { capabilities: [{ ...list.capabilities[0], fixtures: [] }] }, { operations: [{ ...list.operations[0], capabilityId: 'absent' }] }]) {
    assert.throws(() => catalogueIndex({ ...list, ...changed }), /HOST_CATALOG_INCOMPLETE/);
  }
});

test('the catalogue editor produces one operator query with no caller-controlled inputs', () => {
  checkedDocument(doc, record.document.digest, id);
  const op = operationOf(record, null, circuit.authored.routeInput);
  assert.equal(op.path, path);
  assert.equal(op.method, 'GET');
  assert.deepEqual(op.input, { principalId: '$caller.principalId' });
  assert.deepEqual(op.callers, ['user']);
  assert.equal(bindings.length, 8);
  assert.equal(bindings.filter(b => b.configuration.operation === 'read-documents').length, 1);
});

// Run the generated declaration's transformations. Only the four data providers
// are substituted. Also exercise the Node kernel evaluator when given by path.
const evaluators = [['shared SEJ', evaluate]];
if (process.env.SFX_NODE_EVALUATOR) evaluators.push(['Node kernel', (await import(pathToFileURL(resolve(process.env.SFX_NODE_EVALUATOR)))).evaluateExpression]);
for (const [name, run] of evaluators) {
  const execute = ({ principalId = 'operator', invocationChain = direct, manifest = active.manifest, view, revised = false } = {}) => {
    const root = { principalId, view }, requested = [];
    let input = root;
    for (const binding of revised ? listingSteps(active) : bindings) {
      const c = binding.configuration;
      if (c.expression) { input = run(c.expression, { input, root }); continue; }
      let answer;
      if (c.resultPath === 'result') answer = { hostCatalog: { operatorPrincipalId: 'operator' } };
      else if (c.resultPath === 'facts') answer = { invocationChain };
      else if (binding.name === 'interface') {
        const { revision, capabilities } = expectedSummary(active);
        input = { ...input, catalog: { revision, capabilities, operations: manifest.operations } };
        continue;
      }
      else if (c.operation === 'read-pointer') answer = { catalogDigest: active.catalogDigest };
      else if (c.operation === 'read-documents') {
        requested.push(...input[c.argumentsPath].digests);
        answer = requested.map(digest => ({ digest, document: manifest }));
      } else assert.fail('unexpected provider');
      input = { ...input, [c.resultPath]: answer };
    }
    return { answer: input, requested };
  };
  test(name + ' serves the selected list without retrieving the manifest and retains digest mode', () => {
    assert.deepEqual(execute({ revised: true, view: 'list' }), { requested: [], answer: expectedSummary(active) });
    assert.deepEqual(execute({ revised: true }), execute());
    for (const input of [{ principalId: 'other' }, { invocationChain: ['invoke', id] }]) {
      assert.deepEqual(execute({ ...input, revised: true, view: 'list' }), execute(input));
    }
  });
  test(name + ' lists every retained entry and route using only the manifest digest', () => {
    const { requested, answer } = execute();
    assert.deepEqual(requested, [active.catalogDigest]);
    assert.equal(answer.capabilities.length, 61);
    assert.deepEqual(answer, expectedList(active));
    assert.ok(Buffer.byteLength(JSON.stringify(answer)) < 2048 * answer.capabilities.length);
  });
  test(name + ' protects the manifest even if an internal invocation supplies the operator identity', () => {
    for (const input of [{ principalId: 'other' }, { invocationChain: ['invoke', id] }]) {
      const { answer, requested } = execute(input);
      assert.deepEqual(requested, []);
      assert.deepEqual(answer, { code: 'HOST_CATALOG_OPERATOR_REQUIRED', message: 'HOST_CATALOG_OPERATOR_REQUIRED' });
    }
    for (const manifest of [null, { ...active.manifest, operations: null }]) {
      assert.equal(execute({ manifest }).answer.code, 'HOST_CATALOG_INCOMPLETE');
    }
  });
}

test('the edit is one incremental revision, preserving the principal and making the new query binding visible', () => {
  const op = operationOf(record, null, circuit.authored.routeInput);
  const basis = { ...active, manifest: { ...active.manifest, operations: [...active.manifest.operations, op] },
    originals: new Map([...active.originals, [id, { document: doc, fixtures: [] }]]), commands: [...active.commands, record] };
  const D = { ...A, liveCatalogue: true, active: basis, catalogue: withActive(catalogueOf(A.catalogue, []), basis), circuits: {},
    estate: [], engine: { ...W, ...SEJ }, ...engineeringParts(A) };
  let S = initial(D, { framed: true });
  S = step(step(S, { sel: 'command:' + id }, D), { act: 'steps' }, D);
  const file = { basis: active.catalogDigest, command: id, steps: listingSteps(active), query: 'view' };
  assert.throws(() => queryInputOf(basis, id, 'principalId'), /INVALID/);
  S = loadRevision(S, D, file);
  assert.equal(S.form.query, 'view');
  assert.ok(view(S, D).includes('$query.view'));
  S = step(S, { commit: true }, D);
  assert.deepEqual(S.changes.map(c => c.field), ['steps', 'query']);
  const full = publicationOf(S, D);
  const receipt = { runId: 'publisher', contractId: 'host-catalog-receipt.v1', operation: 'publish', status: 'PUBLISHED',
    previousCatalogDigest: basis.manifest.previousCatalogDigest, candidateDigest: basis.catalogDigest, failures: [], publicationContracts: ['host-catalog-change.v1'] };
  const request = publicationRequest(full, basis, S.changes, { runId: receipt.runId, output: receipt });
  assert.equal(request.action, 'revise');
  assert.deepEqual(request.routes, [{ ...op, input: queryInput }]);
});

test('opening must draw the complete list within both measured budgets, without any full reads', () => {
  const index = catalogueIndex(expectedList(active)), drawn = index.commands.map(c => c.id);
  const pass = { index, drawn, ms: 5000, readMs: 1000, bytes: 2048 * drawn.length, reads: 1, blocked: 0, errors: 0, full: 0 };
  checkList(pass);
  for (const miss of [{ drawn: drawn.slice(1) }, { ms: 5001 }, { readMs: 1001 }, { bytes: pass.bytes + 1 }, { full: 1 }, { reads: 2 }, { errors: 1 }, { blocked: 1 }]) {
    assert.throws(() => checkList({ ...pass, ...miss }));
  }
});
