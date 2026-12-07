// A run whose events mark each captured graph is read with its graph read. The API host answers that read with every graph the run
// captured, each under its own root ({ status, runId, graphs: [{ rootExecutionId, projection }] }), as it answered for run 8de5b103 of
// generate-executive-financial-report on 2026-12-07 (docs/maintenance/evidence/2026-12-07/run-8de5b103, kept through the client's own
// workspace adapter). Each marker takes its own root's graph, so the run is laid out whole, and one read serves every marker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { graphsRead, inlineGraph } from './observe-panel.js';
import { recordsOf, timelineOf } from './experience-timeline.js';
import { runRead } from './workbench/js/reads.js';

const kept = new URL('../../docs/maintenance/evidence/2026-12-07/run-8de5b103/', import.meta.url);
const read = async file => JSON.parse(gunzipSync(await readFile(new URL(file, kept))).toString('utf8'));
const [run, events, graph] = await Promise.all(['run.json.gz', 'events.json.gz', 'graph.json.gz'].map(read));
const RUN = '8de5b103-bd97-46fc-b56c-3bb135f72943';
const markers = events.body.events.filter(e => e.kind === 'graph.captured' && !inlineGraph(e)).map(e => e.payload.rootExecutionId);

test('a graph read answers every graph the run captured, each under its own root', () => {
  const graphs = graphsRead(graph.body);
  assert.equal(markers.length, 28);
  assert.equal(graphs.size, 28);
  for (const root of markers) {
    const g = graphs.get(root);
    assert(inlineGraph({ payload: g }), root);
    assert.equal(g.rootExecutionId, root);
  }
});

test('a graph read that answers with the one graph is that graph, under its root', () => {
  const [entry] = graph.body.graphs;
  assert.deepEqual([...graphsRead(entry.projection)], [[entry.projection.rootExecutionId, entry.projection]]);
  assert.equal(graphsRead({ status: 'READ', graphs: [] }).size, 0);
  assert.equal(graphsRead(null).size, 0);
});

test('the run is laid out whole from its events and the graphs, every execution placed', () => {
  const built = timelineOf(recordsOf(events.body.events, graphsRead(graph.body)));
  assert(!built.refused);
  assert.equal(built.timeline.executions.length, 28);
  assert.equal(built.timeline.executions[0].capability, 'generate-executive-financial-report');
});

test('Maintenance reads such a run with one graph read', async () => {
  const asked = [];
  const answer = async path => {
    asked.push(path);
    if (path === `/workspace/runs/${RUN}`) return run.body;
    if (path === `/workspace/runs/${RUN}/events?after=0`) return events.body;
    if (path.startsWith(`/workspace/runs/${RUN}/graph?`)) return graph.body;
    throw Object.assign(new Error(path), { status: 404 });
  };
  const { built } = await runRead(answer, RUN);
  assert(!built.refused);
  assert.equal(built.timeline.executions.length, 28);
  assert.equal(asked.filter(p => p.includes('/graph')).length, 1);
});
