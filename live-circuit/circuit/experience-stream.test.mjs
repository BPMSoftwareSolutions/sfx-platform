import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { RUNS } from './experience-kept.mjs';
import { streamBindings } from './experience-data.js';
import { timelineOf } from './experience-timeline.js';
import { experienceExport, playbackOf, verifyExport } from './experience-export.js';

// Deliver successive prefixes of the retained AVGO stream. No terminal record,
// root output, or future cell is available to the reader.
test('the objective and financial charts appear on their own publishing events', async () => {
  const { sources } = JSON.parse(await readFile(new URL('export.json', RUNS[0].kept), 'utf8'));
  const root = sources.run.capability.subject;
  const input = streamBindings.capabilities[root].find(b => b.shape === 'inputShape');
  const finance = Object.values(streamBindings.capabilities).flat().find(b => b.figures);
  const response = streamBindings.projections[finance.child][finance.cell].find(p => p.member);
  const indexOf = (cap, cell, shape) => sources.records.findIndex(({ payload: p }) =>
    p.cellId === `cell:${p.cellAltitude}:${cap}.${cell}` && p[shape]?.payload != null);
  const read = count => {
    const built = timelineOf(sources.records.slice(0, count));
    assert.equal(built.run.ended, false);
    const { stage, values } = playbackOf({ built, circuits: sources.circuits, observing: true, running: true, elapsed: built.timeline.ms });
    return Object.fromEntries(stage.values.filter(v => Object.hasOwn(values.values, v.id)).map(v => [v.label, values.values[v.id]]));
  };
  const first = indexOf(root, input.cell, input.shape);
  const objective = Object.keys(input.fields)[0];
  assert.ok(first > 0);
  assert.equal(read(first)[objective], undefined);
  assert.equal(read(first + 1)[objective], sources.output.value.objective);

  const published = indexOf(finance.child, response.cell, 'outcomeShape');
  assert.ok(published > first);
  assert.equal(read(published)[finance.figures.chart], undefined);
  const values = read(published + 1);
  assert.ok(values[finance.figures.chart].chart.marks.length > 0);
  const raw = sources.records[published].payload.outcomeShape.payload;
  const rows = values[finance.figures.table].blocks[0].table.rows;
  for (const { cells } of rows) {
    const path = finance.figures.items[cells[0].runs[0].t].split('/').slice(2);
    assert.equal(cells[1].runs[0].t, String(path.reduce((v, key) => v[key], raw)));
  }
  assert.equal(values[objective], sources.output.value.objective);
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
