// Published catalogue commands exercise short flows and partial final pages
// that the larger estate playback circuits do not cover.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { activeRead } from './api-catalogue/js/publication.js';
import { commandScene } from './console-documents.js';
import { scenarioConsole } from './console-scene.js';
import { V } from './console-data.js';
import { circuitOf } from './workbench/js/circuit-of.js';
import { estateExamples, inspectionOf, verifyFixture } from './sej/js/inspection.js';
import { scenarioReads } from './sej/js/inspect.js';

const read = file => JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/evidence/' + file, import.meta.url))));
const active = activeRead(read('2026-12-11/fixture-twins/active-55.json.gz'), new Date().toISOString());
const scene = capabilityId => commandScene(active, { capabilityId });

test('the blueprint contains its heading, lane controls and every page caption, even for one operation', () => {
  let single = 0, partial = 0;
  for (const { id } of active.commands) {
    const board = scenarioConsole(scene(id));
    const count = board.cap.authority.operations.length;
    if (count === 1) single++;
    if (count > V.page && count % V.page) partial++;
    const d = board.drawing('wide');
    const box = name => d.nodes.find(n => n.id === name).shapes[0];
    const heading = box('boundary');
    assert.ok(heading.x + heading.w < box('legend-given').x, id + ' heading overlaps legend');
    const [, lane] = d.frames.filter(f => f.class.includes('cm-f-lane'));
    const inside = (x, w, what) => assert.ok(lane.x < x && x + w < lane.x + lane.w, id + ' protruding ' + what);
    const pages = Math.ceil(count / V.page);
    for (const name of ['event', 'authority', 'open-circuit', ...Array.from({ length: pages }, (_, i) => 'page-' + (i + 1))]) {
      const { x, w } = box(name);
      inside(x, w, name);
    }
    const instructions = d.words.filter(w => w.text === V.words.returns);
    assert.equal(instructions.length, pages);
    for (const w of instructions) {
      const width = w.text.length * V.advance * w.size;
      inside(w.x - width / 2, width, w.text);
    }
    assert.ok(box('authority').y + box('authority').h < box('op-1').y);
    const event = d.nodes.find(n => n.id === 'event');
    assert.equal(event.words[0].text, event.label, id);
  }
  assert.ok(single && partial);
});

test('only the selected reader’s typed 404 can establish that its capability is missing', async () => {
  // Retained details response for the catalogue command, 13 December.
  const refusal = {
    contractId: 'capability-details.v1', capabilityId: 'read-code-into-circuit', estateModelPk: 34, status: 'NOT_FOUND',
    readingDefinitionSha256: '8d5cc9fa1e0197428386d8725b7960a764d25bec34ccd78b59dac9249e74768d', readAt: '2026-12-13T22:40:05.5566937Z'
  };
  const read = async (id, status, body) => {
    const url = new URL('https://client.invalid/workspace/circuits/' + id + '/details');
    const response = await declaredWorkspaceResponse(url, 'GET', async () => Response.json(body, { status }), {});
    return [response.status, (await response.json()).error];
  };
  assert.deepEqual(await read(refusal.capabilityId, 404, refusal), [404, 'CAPABILITY_NOT_FOUND']);
  assert.deepEqual(await read('arrange-agent-conversation', 404, refusal), [502, 'CIRCUIT_SELECTION_MISMATCH']);
  assert.deepEqual(await read(refusal.capabilityId, 403, refusal), [403, 'CIRCUIT_READER_UNAVAILABLE']);
  assert.deepEqual(await read(refusal.capabilityId, 404, null), [404, 'CIRCUIT_READER_UNAVAILABLE']);
});

test('Explorer verifies only successful wire responses, even when every fixture reaches RETURNED', () => {
  const capabilityId = 'arrange-agent-conversation';
  const view = inspectionOf(scene(capabilityId).inspect());
  const rows = view.examples.map(f => verifyFixture(view, f));
  assert.deepEqual(rows.map(r => r.run.result.status), ['KEPT', 'KEPT', 'REFUSED', 'REFUSED', 'KEPT']);
  assert.ok(rows.every(r => r.run.outcome === 'RETURNED'));
  assert.deepEqual(rows.map(r => r.state), ['success', 'success', 'failed', 'failed', 'success']);
  const reader = inspectionOf(scene('read-code-into-circuit').inspect());
  const stopped = verifyFixture(reader, reader.examples[0]);
  assert.equal(stopped.state, 'failed');
  assert.equal(stopped.run.caught.step, 'measure');
  assert.equal(stopped.run.caught.side, 'unmocked');
  assert.throws(() => commandScene(active, { capabilityId, scenarioId: reader.doc.id }), /SCENARIO_NOT_FOUND/);
  assert.throws(() => commandScene(active, { capabilityId, namespaceId: reader.doc.id }), /CAPABILITY_NAMESPACE_MISMATCH/);
});

test('an estate circuit never borrows another declaration’s examples or executable steps', () => {
  const { answers } = read('2026-12-12/estate-reads/reads.json.gz');
  const get = contract => answers.find(a => a.body?.contractId === contract)?.body;
  const deck = get('live-scenario-circuit.v1');
  const doc = circuitOf(scenarioConsole(deck).cap);
  const pin = scenarioReads.get(doc.source);
  assert.equal(pin.identity.capabilityId, deck.capabilityId);
  const foreign = answers.find(a => a.body?.fixtures?.length).body;
  assert.notEqual(foreign.capabilityId, deck.capabilityId);
  const other = inspectionOf(scene('arrange-agent-conversation').inspect()).source;
  const readback = estateExamples({ doc, world: { [doc.id]: other } }, pin, foreign, get('capability-operations.v1'));
  assert.ok(readback.notice);
  const view = inspectionOf(readback);
  assert.deepEqual(view.examples, []);
  assert.ok(!view.source);
});
