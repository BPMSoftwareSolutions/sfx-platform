// Host replay transport control only; release evidence authority is estate-evidence.mjs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function durableSnapshot(origin, runId, cookie, { write = () => {} } = {}) {
  const base = origin + '/api/circuit/v1/runs/' + encodeURIComponent(runId);
  const reads = [], retained = {};
  const get = async suffix => {
    const response = await fetch(base + suffix, { headers: { cookie }, redirect: 'error', signal: AbortSignal.timeout(90000) });
    reads.push({ suffix, status: response.status }); write('retention-reads.json', { runId, reads });
    assert.equal(response.status, 200, 'Retained run read: ' + suffix); return response;
  };
  const json = async suffix => {
    const value = await (await get(suffix)).json(); retained[suffix || 'state'] = value;
    write('retention.json', { runId, ...retained }); return value;
  };
  const all = async jobs => {
    const settled = await Promise.allSettled(jobs);
    const failed = settled.find(result => result.status === 'rejected');
    if (failed) throw failed.reason;
    return settled.map(result => result.value);
  };
  let run;
  const deadline = Date.now() + 90000;
  do {
    run = await json('');
    if (run.persistence === 'complete') break;
    await new Promise(resolve => setTimeout(resolve, 1000));
  } while (Date.now() < deadline);
  assert.equal(run.persistence, 'complete', 'Release requires a complete SQL capture before restarting');
  const [graph, output, stream] = await all([
    json('/graph'), json('/output'), get('/events/stream').then(r => r.text()).then(stream => { write('retention-stream.json', { runId, stream }); return stream; })
  ]);
  const events = []; let end;
  for (const block of stream.replaceAll('\r\n', '\n').split('\n\n')) {
    const kind = block.match(/^event: (.+)$/m)?.[1];
    const data = block.match(/^data: (.+)$/m)?.[1];
    if (!data) continue;
    const value = JSON.parse(data);
    if (kind === 'end') end = value; else events.push(value);
  }
  assert(events.length > 0); assert.equal(end?.cursor, events.length); assert.equal(end.runId, runId);
  for (const [i, event] of events.entries()) {
    assert.equal(event.cursor, i + 1);
    assert.equal(event.eventId, `urn:sda-api:run-event:${runId}:${i + 1}`);
  }
  const graphs = await all(run.graphs.map(async entry => {
    const projection = await json('/graph?rootExecutionId=' + encodeURIComponent(entry.rootExecutionId));
    assert.equal(projection.rootExecutionId, entry.rootExecutionId);
    assert.equal(projection.graphId, entry.graphId);
    assert.equal(projection.canonicalGraphDigest, entry.canonicalGraphDigest);
    return { rootExecutionId: entry.rootExecutionId, graphId: entry.graphId,
      canonicalGraphDigest: entry.canonicalGraphDigest, projectionSha256: digest(projection) };
  }));
  return { runId, state: run.state, persistence: run.persistence, trust: run.trust, outcome: output.disposition,
    events: events.length, eventsSha256: digest(events), graphSha256: digest(graph), graphs, outputSha256: digest(output) };
}
