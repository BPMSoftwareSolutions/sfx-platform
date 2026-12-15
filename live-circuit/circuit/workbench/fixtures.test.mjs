import test from 'node:test';
import assert from 'node:assert/strict';
import { RUNS, keptReads } from '../experience-kept.mjs';
import { capabilityDocument } from '../console-documents.js';
import { maintenanceLink } from '../console-view.js';
import { revisionOf } from '../sej/js/fixture-records.js';
import { providerRoute, traceFrames } from '../sej/js/fixture-trace.js';
import { layoutCircuit } from './js/layout.js';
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

test('both the caller and its children follow only bound provider and kernel links', () => {
  for (const d of [deck, child, finish]) {
    const board = publishedBoard(d), svg = fixtureDrawing(board, W);
    const { wires, parts } = layoutCircuit(board.doc, [], W.look.layout, { edit: false, kernels: W.kernels });
    const bindings = [...svg.matchAll(/data-sej-provides="([^"]+)" data-sej-part="(provider:[^"]+)"/g)]
      .map(([, names, id]) => ({ names: JSON.parse(names.replaceAll('&quot;', '"')), id }));
    for (const op of board.doc.operations) {
      const bound = bindings.filter(b => b.names.includes(op.name)).map(b => b.id);
      assert.ok(bound.length);
      assert.ok(bound.every(k => [op.provider, op.calls].some(id => k === 'provider:' + id)));
      const route = providerRoute(op.name, wires, bound, false);
      const edges = wires.filter(w => route.has(w.from) && route.has(w.to));
      assert.ok(edges.some(w => w.from === 'operation:' + op.name && w.to === 'slot:' + op.slot));
      for (const provider of bound) {
        assert.ok(edges.some(w => w.from === 'slot:' + op.slot && w.to === provider && w.kind === 'call'));
        assert.ok(edges.some(w => w.from === provider && w.to.startsWith('kernel:') && w.kind === 'kernel'));
      }
      assert.ok(!parts.some(p => p.kind === 'provider' && !bound.includes(p.t) && route.has(p.t)));
      assert.deepEqual([...providerRoute(op.name, wires, bound, true)], ['operation:' + op.name]);
    }
  }
});

test('a caller stays open through child operations and receives the return before the next visit', () => {
  const parent = publishedBoard(deck).doc.operations[0].name;
  const steps = [{ path: [parent] }, ...publishedBoard(child).doc.operations.map(o => ({ path: [parent, o.name] }))];
  const result = { state: 'failed', run: { caught: { step: parent } } };
  function* replay() { yield* steps; yield steps[0]; return result; }
  const playback = traceFrames(replay());
  const frames = [];
  let next = playback.next();
  while (!next.done) { frames.push(next.value); next = playback.next(); }
  assert.equal(next.value, result);
  assert.deepEqual(frames.filter(f => !f.returning).map(f => f.step), [...steps, steps[0]]);
  assert.deepEqual(frames.filter(f => f.returning).map(f => f.step), [...steps.slice(1), steps[0], steps[0]]);
  assert.equal(frames.at(-1).failed, true);
  assert.equal(frames.at(-3).failed, false);
});
