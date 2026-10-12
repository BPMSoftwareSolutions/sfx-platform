// Verification-only composition of two checked-in captures. The combined run,
// nested identities and shifted child times are synthetic; never sent to SDA.
import { readFile } from 'node:fs/promises';
import { newRun, applyRecord, capturedTimestamp, replayTimeline } from './deck-trace.js';

async function capture(directory) {
  const base = new URL(`../../docs/${directory}/`, import.meta.url);
  const deck = JSON.parse(await readFile(new URL('scene.json', base), 'utf8'));
  const records = (await readFile(new URL('capture.sse', base), 'utf8')).split(/\r?\n/)
    .filter(line => line.startsWith('data:')).map(line => JSON.parse(line.slice(5)));
  const runs = []; let run;
  for (const record of records) {
    if (record.kind === 'run-start') { run = newRun(record); runs.push(run); }
    else if (run) applyRecord(run, record);
  }
  return { deck, run: runs.findLast(item => item.graph?.graphId === `graph:${deck.capabilityId}`) };
}

export async function nestedFixture({ deep = false } = {}) {
  const parent = await capture('replay-timing-fidelity'), child = await capture('ui-landing-acceptance');
  const timeline = replayTimeline(parent.deck, parent.run), childTimeline = replayTimeline(child.deck, child.run);
  const root = 'fixture:parent', records = structuredClone(parent.run.events.map(event => event.record));
  for (const record of records) {
    if (record.payload?.testimonyType === 'cell-execution-testimony.v1' || record.payload?.observationType === 'execution-graph-captured.v1') record.payload.rootExecutionId = root;
    if (record.payload?.testimonyType === 'edge-execution-testimony.v1') delete record.payload.rootExecutionId;
  }
  const binding = parent.deck.observationMap.bindings.find(item => item.nodeId === parent.deck.operationBindings.find(item => item.providerId === 'ScenarioKernel.NodePlatform').nodeId);
  const invoking = parent.run.graph.cells.find(cell => cell.semanticAddress === binding.semanticAddress && cell.altitude === binding.altitude);
  const children = [];
  let sequence = 0;
  const recordAt = (at, payload) => ({ kind: 'observation', observationKey: `fixture:child:${++sequence}`, receivedAt: new Date(at).toISOString(), payload });
  for (const index of [1, 2]) {
    const admitted = timeline.start + timeline.duration * (index === 1 ? .15 : .55), childRoot = `fixture:child:${index}`;
    const admission = { observationType: 'nested-capability-invocation.v1', rootExecutionId: childRoot,
      parentRootExecutionId: root, capabilityId: child.deck.capabilityId, namespaceId: child.deck.namespaceId, scenarioId: child.deck.scenarioId,
      invokingCellId: invoking.cellId, invokingCellExecutionId: `fixture:invoke:${index}`, observedAt: new Date(admitted).toISOString() };
    const graph = { ...structuredClone(child.run.graph), rootExecutionId: childRoot };
    records.push(recordAt(admitted, admission), recordAt(admitted + 1, graph));
    const scale = timeline.duration * .15 / childTimeline.duration;
    const transform = value => new Date(admitted + 10 + (capturedTimestamp(value) - childTimeline.start) * scale).toISOString();
    for (const { record } of child.run.events) if (record.payload?.testimonyType) {
      const fact = structuredClone(record.payload);
      if (fact.testimonyType === 'cell-execution-testimony.v1') fact.rootExecutionId = childRoot;
      else delete fact.rootExecutionId;
      for (const key of ['cellExecutionId', 'sourceCellExecutionId', 'parentCellExecutionId']) if (fact[key]) fact[key] = `${childRoot}:${fact[key]}`;
      for (const key of ['startedAt', 'completedAt', 'observedAt']) if (fact[key]) fact[key] = transform(fact[key]);
      records.push(recordAt(capturedTimestamp(fact.completedAt ?? fact.observedAt), fact));
    }
    children.push({ ...admission, admitted, returned: admitted + 10 + timeline.duration * .15 });
  }
  let grandchild;
  if (deep) {
    const first = children[0], grandRoot = 'fixture:grandchild';
    const invokingCell = child.run.graph.cells.find(cell => child.deck.observationMap.bindings.some(binding =>
      binding.semanticAddress === cell.semanticAddress && binding.altitude === cell.altitude));
    grandchild = { ...first, rootExecutionId: grandRoot, parentRootExecutionId: first.rootExecutionId,
      invokingCellId: invokingCell.cellId, invokingCellExecutionId: 'fixture:grandchild:invoke',
      admitted: first.admitted + 20, observedAt: new Date(first.admitted + 20).toISOString() };
    records.push(recordAt(grandchild.admitted, grandchild), recordAt(grandchild.admitted + 1,
      { ...structuredClone(child.run.graph), rootExecutionId: grandRoot }));
    const scaleTime = value => new Date(grandchild.admitted + 10 + (capturedTimestamp(value) - childTimeline.start) * timeline.duration * .05 / childTimeline.duration).toISOString();
    for (const { record } of child.run.events) if (record.payload?.testimonyType) {
      const fact = structuredClone(record.payload);
      if (fact.testimonyType === 'cell-execution-testimony.v1') fact.rootExecutionId = grandRoot;
      else delete fact.rootExecutionId;
      for (const key of ['cellExecutionId', 'sourceCellExecutionId', 'parentCellExecutionId']) if (fact[key]) fact[key] = `${grandRoot}:${fact[key]}`;
      for (const key of ['startedAt', 'completedAt', 'observedAt']) if (fact[key]) fact[key] = scaleTime(fact[key]);
      records.push(recordAt(capturedTimestamp(fact.completedAt ?? fact.observedAt), fact));
    }
  }
  const at = record => capturedTimestamp(record.payload?.completedAt ?? record.payload?.observedAt ?? record.payload?.at ?? record.receivedAt);
  records.sort((a, b) => at(a) - at(b));
  const start = { ...structuredClone(parent.run.startRecord), runId: 'fixture:nested-run' };
  const run = newRun(start);
  for (const record of records) applyRecord(run, record);
  return { parent: parent.deck, child: child.deck, run, records, start, children, grandchild, timeline };
}
