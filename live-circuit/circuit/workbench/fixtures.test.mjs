import test from 'node:test';
import assert from 'node:assert/strict';
import { RUNS, keptReads } from '../experience-kept.mjs';
import { capabilityDocument } from '../console-documents.js';
import { maintenanceLink } from '../console-view.js';
import { revisionOf } from '../sej/js/fixture-records.js';
import { initial, step, view } from './js/app.js';
import { W } from './js/data.js';
import { circuitOf } from './js/circuit-of.js';
import { directCircuit, publishedBoard, fixtureDrawing, traceBoard } from './js/fixtures.js';

const read = await keptReads(RUNS[0]);
const { subject, namespace } = (await read('/workspace/runs/' + RUNS[0].id)).capability;
const path = '/workspace/circuits/' + subject + '/scenario';
const deck = await read(path), finish = await read(path + '?scenarioId=' + subject + '-finish');
const child = await read('/workspace/circuits/generate-executive-financial-report/scenario?' +
  new URLSearchParams({ namespaceId: namespace, scenarioId: 'generate-executive-financial-report' }));

test('Explorer hands off the selected scenario and saved record without its run or player', () => {
  for (const d of [deck, finish, child]) {
    const doc = capabilityDocument([d]).document, record = revisionOf(publishedBoard(d));
    const { pathname, searchParams: query } = new URL(maintenanceLink(doc, record), 'https://example.invalid');
    assert.deepEqual([...query.keys()].sort(), ['fixture', 'namespace', 'open', 'scenario', 'view']);
    assert.equal(query.get('view'), 'fixtures');
    assert.equal(query.get('fixture'), record);
    assert.deepEqual(directCircuit(pathname, query), { capability: d.capabilityId, namespace, scenario: d.scenarioId });
    query.set('run', RUNS[0].id);
    assert.equal(directCircuit(pathname, query), null);
  }
});

test('Maintenance opens fixture controls with no run, history lights, or automatic verification', () => {
  const c = circuitOf(capabilityDocument([deck]).document);
  const D = { ...W, circuits: { [c.id]: c }, models: { providers: [], roles: [] }, run: null, graphs: {} };
  const S = step(initial(D, { framed: true }), { open: c.id, panel: 'fixtures' }, D);
  assert.equal(S.history.estate, null);
  assert.deepEqual(S.last, {});
  assert.equal(S.run, null);
  const html = view(S, D);
  assert.match(html, /wb-fixture-tools/);
  assert.doesNotMatch(html, /data-sej-(light|trace)|w-lit|si-trace/);
  const back = view(step(S, { go: 'circuit' }, D), D);
  assert.match(back, /view:fixtures/);
  assert.doesNotMatch(back, /wb-fixture-tools/);
});

test('each nested call and the terminal scenario light their own published parts', () => {
  const boards = [deck, finish, child].map(d => publishedBoard(d));
  assert.throws(() => publishedBoard(deck, { capability: subject, scenario: finish.scenarioId, namespace }));
  for (const b of boards) {
    const target = traceBoard(boards[0], boards, b.pin.identity.capabilityId, b.pin.version.id);
    assert.equal(target, b);
    const html = fixtureDrawing(target, W);
    for (const o of b.doc.operations) assert.ok(html.includes('data-sej-part="operation:' + o.name + '"'));
    for (const v of b.doc.then.variants) assert.ok(html.includes('data-sej-part="variant:' + v.id + '"'));
    assert.doesNotMatch(html, /data-sej-(trace|light)|w-lit|data-cmd/);
  }
  assert.equal(traceBoard(boards[0], [boards[1]], child.capabilityId, child.scenarioId), null);
  assert.equal(traceBoard(boards[0], [boards[2], boards[2]], child.capabilityId, child.scenarioId), null);
});
