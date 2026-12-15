// The actual comparison circuit and examples used by API catalogue's Lifecycle.
import test from 'node:test';
import assert from 'node:assert/strict';
import source from '../api-catalogue/data/sej/compare-kernel-evidence.json' with { type: 'json' };
import { circuitDocOfSej } from './js/from-sej.js';
import { estateExamples, inspectionOf, resolveTransformations, verificationSteps, verifyFixture } from './js/inspection.js';
import { sha256 } from './js/declaration.js';
import { fixtureButton, fixtureSvg } from './js/inspect.js';
import { agentDrafts, scopeOf } from './js/fixture-drafts.js';

const [same, different] = source.examples;
const view = inspectionOf({ source });

test('an unnamed port can use only the operation on its pinned drawing at the same ordinal', () => {
  const id = source.id, name = source.steps[0].name, full = id + '.' + name;
  const identity = { capabilityId: id, estateModelId: 34, capabilityVersionPk: 8, definitionDigest: 'v8' };
  const pin = { identity, version: { id, versionPk: 9, definitionDigest: 'v9' } };
  const doc = { operations: [{ name, slot: name }], source: { authority: { id } }, given: { fields: [] },
    then: { variants: [{ id: 'RETURNED', classification: 'success' }] } };
  const shared = { capabilityId: id, model: 34 };
  const fixtures = { ...shared, contractId: 'capability-fixtures.v1', fixtures: [] };
  const op = { kind: 'invoke-port', portId: name };
  const operations = { ...shared, contractId: 'capability-operations.v1', versionPk: 8, digest: 'v8',
    scenarios: [{ id, versionPk: 9, digest: 'v9', authority: { id, operations: [op] },
      ports: [{ id: name, platform: id, configuration: {} }] }] };
  const projected = { id: full, ordinal: 1, port: name };
  const read = p => estateExamples({ doc, projectedOperations: [p] }, pin, fixtures, operations);
  assert.deepEqual(read(projected).operationIds, [full]);
  for (const patch of [{ ordinal: 2 }, { id: name }, { port: id }])
    assert.ok(read({ ...projected, ...patch }).notice);
  assert.ok(read(undefined).notice);
  op.operationId = full;
  assert.deepEqual(read(undefined).operationIds, [full]);
});

test('only matching published operation pins and intact transformation definitions supply missing rules', async () => {
  const capabilityId = source.id, namespaceId = 'sidefx:capabilities', id = source.steps[0].name;
  const identity = { capabilityId, namespaceId, estateModelId: 34, capabilityVersionPk: 8, definitionDigest: 'v8' };
  const address = { namespace: 'sidefx:capability:' + capabilityId, kind: 'TRANSFORMATION', id };
  const expression = source.steps.find(s => s.expression).expression;
  const declaration = { address, semantics: { id, expression } };
  const digest = sha256(JSON.stringify(declaration));
  const rule = { ...address, contractId: 'agent-declaration.v1', declaration, digest };
  const port = { id, platform: 'sda-authority-transformation-port.v1', configuration: {
    transformationAuthorityRef: 'semantic-transformation.authority.json', transformationId: id,
  } };
  const operations = { capabilityId, versionPk: 8, digest: 'v8', scenarios: [{ id: capabilityId, versionPk: 9,
    authority: { operations: [{ operationId: id, portId: id }] }, ports: [port, port] }] };
  const row = { capability_id: capabilityId, scenario_id: capabilityId, scenario_version_pk: 9,
    operation_id: id, port_id: id, platform_capability_id: port.platform, transformation_id: id, transformation_definition_digest: digest.slice(7) };
  const details = { ...identity, contractId: 'capability-details.v1', estateModelPk: 34, status: 'READ', sets: { operation_architecture: [row] } };
  let reads = 0;
  const resolve = async (d = details, r = rule) => {
    const resolved = await resolveTransformations(identity, operations, async path => {
      if (path.startsWith('/workspace/ontology/declarations/')) return d;
      assert.equal(path, '/workspace/declarations/' + digest);
      reads++;
      return r;
    });
    return resolved.scenarios[0].ports[0].configuration.expression;
  };
  assert.deepEqual(await resolve(), expression);
  assert.equal(reads, 1);
  assert.equal(port.configuration.expression, undefined);
  assert.equal(await resolve({ ...details, capabilityVersionPk: 7 }), undefined);
  assert.equal(await resolve(details, { ...rule, declaration: { ...declaration, changed: true } }), undefined);
  assert.equal(await resolve(details, { ...rule, namespace: namespaceId }), undefined);
});

test('an SEJ board accepts its own result shape and still needs independent provider data', () => {
  const context = { doc: circuitDocOfSej(source) };
  const board = inspectionOf(context), scope = scopeOf(board, context);
  const expect = { outcome: same.expect.outcome, response: verifyFixture(view, same).run.result };
  const proposal = answers => ({ scenario: scope.scenario, fixtures: [{ given: same.given, answers, expect }] });
  const [draft] = agentDrafts(board, scope, proposal(same.answers));
  assert.equal(verifyFixture(board, draft).state, 'success');
  const [incomplete] = agentDrafts(board, scope, proposal({}));
  assert.equal(verifyFixture(board, incomplete).run.caught.side, 'unmocked');
  assert.equal(verifyFixture(board, { ...draft, intermediate: true }).state, 'scenarioMatch');
});

test('the visible execution suspends at real calls and stops before anything after a failed call', () => {
  for (const example of [same, different]) {
    const execution = verificationSteps(view, example);
    for (const [i, step] of source.steps.entries()) {
      const next = execution.next();
      assert.equal(next.done, false);
      assert.deepEqual(next.value, { index: i, path: [step.name], provider: step.provider });
    }
    assert.deepEqual(execution.next(), { done: true, value: verifyFixture(view, example) });
  }
  const absent = verificationSteps(view, { ...same, answers: {} });
  assert.deepEqual(absent.next().value.path, [source.steps[0].name]);
  const stopped = absent.next();
  assert.equal(stopped.done, true);
  assert.equal(stopped.value.state, 'failed');
  assert.equal(stopped.value.run.caught.side, 'unmocked');
  assert.equal(stopped.value.run.outcome, null);
  assert.equal(stopped.value.run.steps.length, 1);
});

test('a correct variant with the wrong wire response cannot verify', () => {
  const answer = verifyFixture(view, same).run.result;
  const differentAnswer = verifyFixture(view, different).run.result;
  assert.notDeepEqual(answer, differentAnswer);
  const check = response => verifyFixture(view, { ...same, expect: { ...same.expect, response } });
  assert.equal(check(answer).state, 'success');
  assert.equal(check(differentAnswer).state, 'failed');
});

test('a board retains its own writing, even with another revision of the same ID in view', () => {
  const doc = circuitDocOfSej(source);
  const shadow = { ...source, examples: [different] };
  const world = { [source.id]: shadow };
  const left = inspectionOf({ doc, world });
  const right = inspectionOf({ doc: circuitDocOfSej(shadow), world });
  assert.equal(left.source, source);
  assert.equal(right.source, shadow);
  assert.equal(left.examples.length, 2);
  assert.deepEqual(right.examples, [different]);
  assert.equal(JSON.stringify(doc).includes(same.label), false);
});

test('even matching expectations cannot prove a result absent from the displayed board', () => {
  const doc = circuitDocOfSej(source);
  doc.then.variants = doc.then.variants.filter(end => end.id !== same.expect.outcome);
  const result = verifyFixture(inspectionOf({ doc }), same);
  assert.equal(result.run.holds, true);
  assert.equal(result.state, 'failed');
  assert.ok(result.reason);
});

test('the panel and the miniature do not read inputs or execute a fixture while drawing', () => {
  const target = { id: source.id, resolve: () => assert.fail('premature resolution') };
  for (const markup of [fixtureButton(target), fixtureSvg(target, 0, 0)]) {
    assert.match(markup, /aria-label="Fixtures compare-kernel-evidence"/);
    assert.ok(!markup.includes(same.label));
  }
  const outline = inspectionOf({ doc: structuredClone(circuitDocOfSej(source)) });
  assert.deepEqual(outline.examples, []);
  assert.equal(verifyFixture(outline, same).state, 'notRun');
});

test('only a declared success verifies, even when a failure matches its expectation', () => {
  const a = verifyFixture(view, same), b = verifyFixture(view, different);
  assert.equal(a.state, 'success');
  assert.equal(a.run.kernel, 'node');
  assert.equal(a.run.steps[0].resolution.kernel, 'node');
  assert.equal(b.state, 'failure');
  assert.equal(b.run.holds, true);
  assert.equal(verifyFixture(view, { ...same, expect: different.expect }).state, 'failed');
  assert.equal(verifyFixture(view, { ...same, answers: {} }).run.caught.side, 'unmocked');
});

test('no kernel, no expectation, or only a reference is explicitly unrun', () => {
  for (const result of [
    verifyFixture({ ...view, kernels: { kernels: [] } }, same),
    verifyFixture({ ...view, kernel: 'unavailable' }, same),
    verifyFixture(view, { ...same, expect: null }),
    verifyFixture(view, { ...same, given: { $retainedInput: source.id } })
  ]) {
    assert.equal(result.state, 'notRun');
    assert.equal(result.run, null);
    assert.ok(result.reason);
  }
});
