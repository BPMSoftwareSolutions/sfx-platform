// Resolve a circuit only from a read that identifies it. The estate scene, a
// catalogue document and a verified SEJ source all enter the same console.
import { circuitScene, commandScene } from './console-documents.js';
import { C } from './console-data.js';
import { runCircuitSource } from './api-catalogue/js/run-circuit-of.js';
import { eventRunId } from './observe-panel.js';
import { capturedTimestamp } from './deck-trace.js';
import { retainedRows } from './estate-runs.mjs';

const requireMatch = (match, code = 'CIRCUIT_SELECTION_MISMATCH') => {
  if (!match) throw new Error(code);
};
const matches = (selection, namespace, scenario) => {
  requireMatch(!selection.namespaceId || namespace === selection.namespaceId, 'CAPABILITY_NAMESPACE_MISMATCH');
  requireMatch(!selection.scenarioId || scenario === selection.scenarioId, 'SCENARIO_NOT_FOUND');
};

// A run carries the circuit it actually used. An event belonging to another
// run, or a missing page, cannot be evidence for this selection.
export function recordedCircuit(events, runId, selection, at = new Date().toISOString()) {
  const admission = events[0], exit = events.at(-1);
  requireMatch(admission?.kind === 'run.admitted' && events.every((e,i) =>
    e.cursor === i+1 && eventRunId(e) === runId), 'RUN_EVIDENCE_MISMATCH');
  const subject = admission.payload?.capability;
  requireMatch(subject?.subject && subject.namespace);
  const entry = { capability: subject.subject, key: 'execution:graph:' + subject.subject };
  const sources = new Map();
  function scene(capabilityId, child) {
    const key = child || entry.key;
    const invoked = child && events.find(e => e.kind === 'nested-capability-invocation.v1' &&
      e.payload?.rootExecutionId === child)?.payload;
    requireMatch(child ? invoked?.capabilityId === capabilityId : entry.capability === capabilityId);
    if (sources.has(key)) return sources.get(key);
    const source = runCircuitSource(capabilityId, events, { runId, at, rootExecutionId:key, platforms:C.platforms });
    requireMatch(source, 'RUN_CIRCUIT_UNREAD');
    const { circuit:c, cellIds, testimony } = source;
    requireMatch(c.namespace === (child ? invoked.namespaceId : subject.namespace));
    const authority = exit.kind === 'run.exited' && exit.payload?.authorities?.find(a=>a.capabilityId===capabilityId);
    const first = testimony[0]?.payload.semanticAddress?.split('/');
    const scenarioId = invoked?.scenarioId || authority?.scenarioId ||
      (first?.[0] === capabilityId && first[1] === 'scenario' ? first[2] : null);
    requireMatch(scenarioId, 'RUN_SCENARIO_UNREAD');
    const deck = circuitScene(c, { scenarioId, inputNodeId:c.given.contract, outcomeNodeId:c.then.contract,
      ids:cellIds, inspect:()=>({doc:c}) });
    const returned = events.find(e=>e.kind==='execution-outcome-returned.v1' && e.payload?.rootExecutionId===key)?.payload;
    const start = capturedTimestamp(events.find(e=>e.kind==='run.started')?.at);
    const duration = exit.kind === 'run.exited' ? capturedTimestamp(exit.at)-start : null;
    const operations = testimony.flatMap(({payload:fact})=>{
      const from=capturedTimestamp(fact.startedAt)-start, to=capturedTimestamp(fact.completedAt)-start;
      const op=c.operations[cellIds.indexOf(fact.cellId)];
      return op && Number.isFinite(from) && to>=from ? [{nodeId:fact.cellId,label:op.name,from,to}] : [];
    });
    const state = exit.kind==='run.exited' ? exit.payload.state : 'running';
    const model = {runId,capabilityId,namespaceId:c.namespace,state,exitCode:exit.kind==='run.exited' ? exit.payload.exitCode : null,
      operations,providers:[],duration:Number.isFinite(duration) ? duration : null,receipts:events.length};
    deck.recorded = {runId,entry,key,scene,model,outcome:returned?.outcomeVariant,source:c.source.file};
    sources.set(key,deck);
    return deck;
  }
  const deck = scene(selection.capabilityId, selection.child);
  matches(selection,deck.namespaceId,deck.scenarioId);
  return deck;
}

export async function readRecordedCircuit(read, selection) {
  const id = selection.runId;
  requireMatch(typeof id==='string' && /^[a-zA-Z0-9-]+$/.test(id), 'RUN_ID_INVALID');
  const events = [];
  for (;;) {
    const page = await read('/workspace/runs/'+id+'/events?after='+events.length);
    requireMatch(page?.runId===id && Array.isArray(page.events), 'RUN_EVIDENCE_MISMATCH');
    events.push(...page.events);
    if (!page.hasMore) break;
    requireMatch(page.events.length && page.nextCursor===events.length, 'RUN_EVIDENCE_MISMATCH');
  }
  return recordedCircuit(events,id,selection);
}

// A direct link with no run can open the active command, or the latest
// completed run of that exact subject. A pinned selection never takes either.
export async function resolveCircuit(read, selection) {
  if (selection.runId) return readRecordedCircuit(read,selection);
  requireMatch(!selection.child);
  const { ACTIVE, activeRead } = await import('./api-catalogue/js/publication.js');
  const active = activeRead(await read(ACTIVE),new Date().toISOString());
  if (active.originals.has(selection.capabilityId)) return commandScene(active,selection);
  const q = new URLSearchParams({capabilityId:selection.capabilityId,limit:'50'});
  const runs = retainedRows(await read('/workspace/retained-runs?'+q));
  const row = runs?.find(r=>r.state==='completed' && r.capabilityId===selection.capabilityId &&
    (!selection.namespaceId || r.namespaceId===selection.namespaceId));
  requireMatch(row,'CAPABILITY_NOT_FOUND');
  return readRecordedCircuit(read,{...selection,runId:row.runId});
}

// A document can expose several sources. Select only one of the build's
// registered sources, after the same checks as the document's own screen.
export async function fileCircuit(doc, selection, text) {
  const index = JSON.parse(await text('/circuit/kernel/documents.json'));
  const file = index.documents.find(d=>d.file===doc+'.js')?.file;
  requireMatch(file,'SEJ_DOCUMENT_NOT_FOUND');
  const [{ loadedOf },{ contractOf },{ sha256 },{ circuitDocOfSej },body,code,schema] = await Promise.all([
    import('./kernel/js/loads.js'),import('./kernel/js/contract.js'),import('./sej/js/declaration.js'),
    import('./sej/js/from-sej.js'),text('/circuit/'+doc+'.sej.json'),text('/circuit/retirement/'+file),text('/circuit/.sej.schema.json')
  ]);
  const loaded = loadedOf({text:body,code,contract:contractOf(JSON.parse(schema)),schema:sha256(schema)});
  requireMatch(loaded.file===file && loaded.loads.every(check=>check.holds),'SEJ_DOCUMENT_UNVERIFIED');
  const id = selection.capabilityId || loaded.order[0];
  requireMatch(loaded.order.includes(id) && !selection.runId && !selection.child);
  matches(selection,'sidefx:frontend',id);
  const source = loaded.sources[id];
  const c = circuitDocOfSej(source,{namespace:'sidefx:frontend',file:loaded.path,read:new Date().toISOString()});
  return {...circuitScene(c,{scenarioId:id,inputNodeId:c.given.contract,eventNodeId:c.event.id,outcomeNodeId:c.then.contract,
    ids:c.operations.map(o=>o.name),inspect:()=>({doc:c,source,world:loaded.sources})}),file:loaded.path,sources:loaded.order};
}
