import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { RUNS } from './experience-kept.mjs';
import { streamBindings } from './experience-data.js';
import { keptOutcome, timelineOf } from './experience-timeline.js';
import { experienceExport, playbackOf, verifyExport } from './experience-export.js';
import { readEndedRun } from './live-watch.js';
import { readCircuit } from './experience-derive.js';
import { handoffPath } from './experience-stage.js';

// Outcome fields and card bounds from the published reads and playback of Kroger run
// 06fd341d-f528-4489-aa0c-c68561da1bc7. The earlier retained declaration only knew RETURNED.
test('a late return checks the disputed scenario once and keeps both published classifications', async () => {
  const old = JSON.parse(await readFile(new URL('bodies/026.json', RUNS[0].kept), 'utf8'));
  const scenarioId = old.scenarioId, selection = { capability: scenarioId, scenario: scenarioId };
  const variants = [{ variantId: 'NOT_SCRAPED', classification: 'failure' }, { variantId: 'SCRAPED', classification: 'success' }];
  const current = { scenarioId, observationMap: { boundaries: [{ scenarioId, variants }] } };
  const checks = new Map(), refreshed = [], early = [];
  const read = async (path, refresh) => {
    if (path.includes('/details')) return null;
    if (!refresh) return old;
    refreshed.push(path);
    return current;
  };
  const observe = ids => readCircuit(read, selection, null, r => early.push(r), { variants: ids, checks });
  const initial = await observe([]);
  assert.equal(refreshed.length, 0);
  const [a, b] = await Promise.all([observe(['SCRAPED']), observe(['SCRAPED', 'NOT_SCRAPED'])]);
  assert.deepEqual(refreshed, [initial.scenarios[0].path]);
  for (const r of [a, b, early.at(-1)]) assert.deepEqual(r.scenarios[0].body.observationMap.boundaries[0].variants, variants);
  assert.deepEqual(initial.scenarios[0].body.observationMap.boundaries[0].variants.map(v => v.variantId), ['RETURNED']);
  const stillMissing = await readCircuit(async () => old, selection, null, null, { variants: ['SCRAPED'] });
  assert.deepEqual(stillMissing.scenarios, initial.scenarios);
});

test('the handoff to the last Kroger card passes outside the report from y=1246 through y=8984', () => {
  const path = y => handoffPath(660, 334, 658, y, 1600, 40, 56);
  assert.equal(path(658), 'M660 334V658');
  assert.equal(path(9040), 'M660 334V630H20V9012H660V9040');
});

// Deliver successive prefixes of the retained AVGO stream. No terminal record,
// root output, or future cell is available to the reader.
test('the objective and financial charts appear on their own publishing events', async () => {
  const { sources } = JSON.parse(await readFile(new URL('export.json', RUNS[0].kept), 'utf8'));
  const root = sources.run.capability.subject;
  const input = streamBindings.capabilities[root].find(b => b.shape === 'inputShape');
  const finance = Object.values(streamBindings.capabilities).flat().find(b => b.figures);
  const exchange = streamBindings.projections[finance.child][finance.cell].find(p => p.child);
  const indexOf = (cap, cell, shape) => sources.records.findIndex(({ payload: p }) =>
    p.cellId === `cell:${p.cellAltitude}:${cap}.${cell}` && p[shape]?.payload != null);
  const read = count => {
    const built = timelineOf(sources.records.slice(0, count));
    assert.equal(built.run.ended, false);
    const { stage, values } = playbackOf({ built, circuits: sources.circuits, observing: true, running: true, elapsed: built.timeline.ms, livePanels: true });
    for (const frame of stage.frames.filter(f => f.class === 'cx-panel')) {
      assert.ok(stage.values.some(v => Object.hasOwn(values.values, v.id) && v.x >= frame.x && v.x < frame.x + frame.w &&
        v.y >= frame.y && v.y < frame.y + frame.h), 'Every live panel contains a published value');
    }
    return Object.fromEntries(stage.values.filter(v => Object.hasOwn(values.values, v.id)).map(v => [v.label, values.values[v.id]]));
  };
  const first = indexOf(root, input.cell, input.shape);
  const objective = Object.keys(input.fields)[0];
  assert.ok(first > 0);
  assert.equal(read(first)[objective], undefined);
  assert.equal(read(first + 1)[objective], sources.output.value.objective);

  // Earlier model calls used the same exchange operation. Only a body from
  // the exchange nested under this report's financial-data call can fill it.
  const full = timelineOf(sources.records), xs = full.timeline.executions;
  const service = xs.find(x => x.capability === finance.child && x.by === finance.by);
  const child = xs.find(x => x.parent === service.key && x.capability === exchange.child && x.by === exchange.by);
  const published = sources.records.findIndex(({ payload: p }) => p.rootExecutionId === full.roots.get(child.key) &&
    p.cellId === `cell:${p.cellAltitude}:${exchange.child}.${exchange.cell}` && p.outcomeShape?.payload);
  assert.ok(published > first);
  assert.equal(read(published)[finance.figures.chart], undefined);
  const values = read(published + 1);
  assert.ok(values[finance.figures.chart].chart.marks.length > 0);
  const raw = JSON.parse(sources.records[published].payload.outcomeShape.payload[exchange.json]);
  const kept = { capability: exchange.child, by: exchange.by, cell: exchange.cell };
  assert.equal(keptOutcome(full, kept), null, 'Several turns used the same exchange');
  assert.ok(keptOutcome(full, { ...kept, owner: service.key }) === sources.records[published].payload.outcomeShape.payload,
    'Replay resolves the exact exchange in the finance branch');
  const rows = values[finance.figures.table].blocks[0].table.rows;
  for (const { cells } of rows) {
    const path = finance.figures.items[cells[0].runs[0].t].split('/').slice(2);
    assert.equal(cells[1].runs[0].t, String(path.reduce((v, key) => v[key], raw)));
  }
  assert.equal(values[objective], sources.output.value.objective);
  // Later source calls can return with timing alone. Keep displaying earlier
  // values and never allocate an empty chart while the final output is pending.
  assert.ok(read(sources.records.findIndex(r => r.kind === 'run-end'))[finance.figures.chart].chart.marks.length);
});

// After the API's diagnostic shape budget is spent, a capability's return (its
// scenario cell) is the one event that still carries its outcome.
test('financial figures draw from the source return after the shape budget is spent', async () => {
  const { sources } = JSON.parse(await readFile(new URL('export.json', RUNS[0].kept), 'utf8'));
  const finance = Object.values(streamBindings.capabilities).flat().find(b => b.figures);
  const records = sources.records;
  const result = records.findIndex(({ payload: p }) => p.cellId === `cell:mechanic:${finance.child}.${finance.cell}` &&
    p.outcomeShape?.contractId === finance.contract && p.outcomeShape.payload != null);
  const scenario = records.findIndex(({ payload: p }, i) => i > result && p.cellId === `cell:scenario:${finance.child}` &&
    p.rootExecutionId === records[result].payload.rootExecutionId);
  const exchange = records.findIndex(({ payload: p }) => p.cellId?.endsWith(':http-exchange.exchange') &&
    p.rootExecutionId?.includes(finance.child));
  assert.ok(exchange > 0 && result > exchange && scenario > result);
  // Every shape from the source's exchange on is suppressed, as when the budget is spent before it returns.
  const shapes = ['inputShape', 'outcomeShape', 'requestShape', 'responseShape', 'modelResponse'];
  const spent = records.map((r, i) => i < exchange ? r : { ...r, payload: Object.fromEntries(
    Object.entries(r.payload).filter(([k]) => !shapes.includes(k))) });
  const end = records.findIndex(r => r.kind === 'run-end');
  const chartAt = (stream, count) => {
    const built = timelineOf(stream.slice(0, count));
    const { stage, values } = playbackOf({ built, circuits: sources.circuits, observing: true, running: true, elapsed: built.timeline.ms, livePanels: true });
    const v = stage.values.find(v => v.label === finance.figures.chart);
    return v && values.values[v.id];
  };
  assert.equal(chartAt(spent, end), undefined, 'Without the return nothing after the budget carries figures');
  const returned = spent.map((r, i) => i !== scenario ? r : { ...r, payload: { ...r.payload,
    outcomeShape: { contractId: finance.contract, payload: records[result].payload.outcomeShape.payload } } });
  assert.equal(chartAt(returned, scenario), undefined);
  assert.ok(chartAt(returned, scenario + 1).chart.marks.length > 0, 'The return draws the chart as it arrives');
  assert.ok(scenario + 1 < end);
});

test('a failed final output read preserves published values in the playback and its export', async () => {
  const { sources, exported } = JSON.parse(await readFile(new URL('export.json', RUNS[0].kept), 'utf8'));
  const output = { read: false, because: 'Final output unavailable' };
  const doc = await experienceExport({ ...sources, output, at: exported.at });
  const objective = doc.layers.playback.values.find(v => v.label === 'You asked');
  assert.equal(doc.layers.values.values[objective.id], sources.output.value.objective);
  assert.equal(doc.layers.values.because, output.because);
  const checked = await verifyExport(doc);
  assert.ok(checked.reproduces && checked.recorded);
  assert.deepEqual(checked.tieOut.findings.filter(f => ['values-read', 'export-contract'].includes(f.rule)), []);
});

test('the estate subscription displays the final output even while its summary read is pending', async () => {
  const { sources } = JSON.parse(await readFile(new URL('export.json', RUNS[0].kept), 'utf8'));
  let resolve;
  const promise = new Promise(ok => { resolve = ok; }), updates = [], reads = [];
  const done = readEndedRun(sources.run.runId, async path => {
    reads.push(path);
    return path.endsWith('/output') ? sources.output.value : promise;
  }, part => updates.push(part));
  await new Promise(setImmediate);
  assert.deepEqual(updates, [{ output: sources.output.value }]);
  resolve(sources.run); await done;
  assert.deepEqual(updates[1], { run: sources.run });
  assert.deepEqual(reads, ['/workspace/runs/' + sources.run.runId, '/workspace/runs/' + sources.run.runId + '/output']);
});
