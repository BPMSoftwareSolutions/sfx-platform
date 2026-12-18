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
import { id, path, retained, indexForm, expectedList } from './catalogue-index.mjs';

const active = activeRead(retained(), '');
const form = indexForm(active);
const { circuit, record } = draftOf({ ...A, active, liveCatalogue: true }, form);
const doc = documentOf(circuit);
const bindings = doc.graphSource.interfaceAuthority.portBindings;
const direct = ['serve-http-request', 'serve-api-request', id];

test('the two list views render every ID and the route lens with no declarations or receipts', () => {
  const index = catalogueIndex(expectedList(active));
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
    assert.ok(publishing.includes(`data-t="pc:${c.id}"`), c.id);
  }
  assert.ok(render(step(S, { sel: 'command:read-active-host-catalog' }, D)).includes('GET /host-catalog/active'));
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
  const execute = ({ principalId = 'operator', invocationChain = direct, manifest = active.manifest } = {}) => {
    const root = { principalId }, requested = [];
    let input = root;
    for (const binding of bindings) {
      const c = binding.configuration;
      if (c.expression) { input = run(c.expression, { input, root }); continue; }
      let answer;
      if (c.resultPath === 'result') answer = { hostCatalog: { operatorPrincipalId: 'operator' } };
      else if (c.resultPath === 'facts') answer = { invocationChain };
      else if (c.operation === 'read-pointer') answer = { catalogDigest: active.catalogDigest };
      else if (c.operation === 'read-documents') {
        requested.push(...input[c.argumentsPath].digests);
        answer = requested.map(digest => ({ digest, document: manifest }));
      } else assert.fail('unexpected provider');
      input = { ...input, [c.resultPath]: answer };
    }
    return { answer: input, requested };
  };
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
