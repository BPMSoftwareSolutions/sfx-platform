// Resolve a circuit only from a read that identifies it. The estate scene, a
// catalogue document and a verified SEJ source all enter the same console.
import { capabilityDocument, circuitScene, commandScene } from './console-documents.js';
import { scenarioReads } from './sej/js/inspect.js';
import { C } from './console-data.js';
import { runCircuitSource } from './api-catalogue/js/run-circuit-of.js';
import { apiRecord, eventRunId } from './observe-panel.js';
import { applyRecord, capturedTimestamp, newRun } from './deck-trace.js';
import { retainedRows } from './estate-runs.mjs';
import { workspaceUrl } from './workspace-url.mjs';

const requireMatch = (match, code = 'CIRCUIT_SELECTION_MISMATCH') => {
  if (!match) throw new Error(code);
};
const matches = (selection, namespace, scenario) => {
  requireMatch(!selection.namespaceId || namespace === selection.namespaceId, 'CAPABILITY_NAMESPACE_MISMATCH');
  requireMatch(!selection.scenarioId || scenario === selection.scenarioId, 'SCENARIO_NOT_FOUND');
};

// A publisher may run several independent fixture graphs with the same ID.
// Only a nested invocation connects a graph to the selected execution. Keep
// the observer's duplicate-graph check on that tree, without borrowing a
// fixture's graph or treating it as a second capture of the selected one.
function invocationTree(events, entry) {
  const start = events.find(e => e.kind === 'run.started');
  requireMatch(start, 'RUN_START_UNREAD');
  const run = newRun(apiRecord(start)), children = new Map(), repeated = new Set(), seen = new Set(), missing = new Set();
  for (const {kind, payload} of events) if (kind === 'nested-capability-invocation.v1') {
    if (seen.has(payload.rootExecutionId)) repeated.add(payload.rootExecutionId);
    seen.add(payload.rootExecutionId);
  }
  for (const event of events) {
    const fact = event.payload;
    if (event.kind === 'nested-capability-invocation.v1' &&
        (fact.parentRootExecutionId === entry.key || children.has(fact.parentRootExecutionId))) {
      requireMatch(fact.rootExecutionId && fact.rootExecutionId !== entry.key, 'RUN_INVOCATION_MISMATCH');
      if (repeated.has(fact.rootExecutionId)) { missing.add(fact.capabilityId); continue; }
      children.set(fact.rootExecutionId, fact);
    }
    if (event.kind === 'run.exited' || fact?.rootExecutionId === entry.key || children.has(fact?.rootExecutionId))
      applyRecord(run, apiRecord(event), capturedTimestamp(event.at));
  }
  requireMatch(!run.ambiguous, 'RUN_INVOCATION_MISMATCH');
  return { run, children, missing };
}

// A run carries the circuit it actually used. An event belonging to another
// run, or a missing page, cannot be evidence for this selection.
export function recordedCircuit(events, runId, selection, at = new Date().toISOString()) {
  const admission = events[0], exit = events.at(-1);
  requireMatch(runId && admission?.kind === 'run.admitted' && events.every((e,i) =>
    e?.cursor === i+1 && eventRunId(e) === runId && (e.kind !== 'run.exited' || e === exit)), 'RUN_EVIDENCE_MISMATCH');
  const subject = admission.payload?.capability;
  requireMatch(subject?.subject && subject.namespace);
  const entry = { capability: subject.subject, key: 'execution:graph:' + subject.subject };
  const { run, children, missing } = invocationTree(events, entry);
  const start = capturedTimestamp(run.startedAt);
  const duration = run.ended ? capturedTimestamp(exit.at)-start : null;
  const sources = new Map();
  function scene(capabilityId, child) {
    const key = child || entry.key;
    const invoked = children.get(child);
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
    const returned = events.find(e=>e.kind==='execution-outcome-returned.v1' && e.payload?.rootExecutionId===key)?.payload;
    // The board owns this execution, even when several chips share a run.
    // Only its identifiers can be used in a fixture request.
    const recorded = {runId, scenarioId, nested:Boolean(child), outcome:returned?.outcomeVariant, inputDigest:subject.inputDigest};
    if (!child && capabilityId === 'publish-host-capabilities' && c.namespace === 'sidefx:capabilities') {
      recorded.requestOf = async (receipt, read) => {
        const { publicationInput } = await import('./api-catalogue/js/publication.js');
        return publicationInput(receipt, runId, read);
      };
    }
    let declared = null;
    const deck = circuitScene(c, { scenarioId, inputNodeId:c.given.contract, outcomeNodeId:c.then.contract,
      ids:cellIds, inspect:()=>declared ? {...declared,recorded} : {doc:c,recorded,declare:async (read,signal,note)=>{
        declared = await declarationOf(read,signal,c,{capabilityId,namespaceId:c.namespace,scenarioId},note);
        return declared && {...declared,recorded};
      }} });
    const operations = testimony.flatMap(({payload:fact})=>{
      const from=capturedTimestamp(fact.startedAt)-start, to=capturedTimestamp(fact.completedAt)-start;
      const op=c.operations[cellIds.indexOf(fact.cellId)];
      return op && Number.isFinite(from) && Number.isFinite(to) && to>=from ? [{nodeId:fact.cellId,label:op.name,from,to}] : [];
    });
    const state = exit.kind==='run.exited' ? exit.payload.state : 'running';
    const model = {runId,capabilityId,namespaceId:c.namespace,state,exitCode:exit.kind==='run.exited' ? exit.payload.exitCode : null,
      operations,providers:[],duration:Number.isFinite(duration) ? duration : null,receipts:events.length};
    deck.recorded = {runId,entry,key,scene,model,run,missing,outcome:returned?.outcomeVariant,source:c.source.file};
    sources.set(key,deck);
    return deck;
  }
  const deck = scene(selection.capabilityId, selection.child);
  matches(selection,deck.namespaceId,deck.scenarioId);
  return deck;
}

// The steps a run's circuit took are its declaration's. Nothing reads that to draw a run: it is read when a fixture is asked for, and it
// is used only where it declares the same steps in the same order. Each read is said to note as it answers, for the board to show:
//   { read: 'catalogue' | 'estate', said: 'same' | 'other' | 'none' | 'unowned' | 'failed', id, n, code?, ms }
// @returns the board's context, or null where none matches
let declaredNow;
export async function declarationOf(read, signal, c, {capabilityId, namespaceId, scenarioId}, note = () => {}) {
  const same = doc => doc?.operations.length === c.operations.length && doc.operations.every((op,i)=>op.name === c.operations[i].name);
  const said = (where, began, what, more = {}) => note({read:where, said:what, id:capabilityId, n:c.operations.length, ms:Date.now()-began, ...more});
  const failure = error => ({code:error?.code ?? (error?.status ? 'HTTP_'+error.status : String(error?.message ?? 'UNREADABLE'))});
  // The API catalogue's commands, read once for the page.
  let began = Date.now();
  const { ACTIVE, activeRead } = await import('./api-catalogue/js/publication.js');
  declaredNow ??= read(ACTIVE).then(answer=>activeRead(answer,new Date().toISOString())).catch(error=>{ declaredNow=undefined; throw error; });
  const active = await declaredNow.catch(error=>{ said('catalogue', began, 'failed', failure(error)); return null; });
  if (active?.originals.has(capabilityId)) {
    const declared = commandScene(active,{capabilityId,namespaceId,scenarioId}).inspect();
    said('catalogue', began, same(declared.doc) ? 'same' : 'other');
    return same(declared.doc) ? declared : null;
  }
  if (active) said('catalogue', began, 'none');
  // The estate's: its scenario read, made into the board Explorer draws of it, with that board's published fixtures and operations.
  began = Date.now();
  const q = new URLSearchParams({capabilityId, ...(namespaceId ? {namespaceId} : {}), ...(scenarioId ? {scenarioId} : {})});
  const deck = await read(workspaceUrl('/workspace/circuits/{capabilityId}/scenario',q)).catch(error=>{
    said('estate', began, error?.status === 404 ? 'none' : 'failed', failure(error));
    return null;
  });
  if (!deck) return null;
  let document;
  try { ({document} = capabilityDocument([deck])); } catch (error) { said('estate', began, 'failed', failure(error)); return null; }
  const pin = scenarioReads.get(document);
  if (!pin || deck.identity?.capabilityId !== capabilityId || (scenarioId && pin.version.id !== scenarioId)) { said('estate', began, 'unowned'); return null; }
  const { circuitOf } = await import('./workbench/js/circuit-of.js');
  const { readExamples } = await import('./sej/js/inspection.js');
  const declared = await readExamples({doc:{...circuitOf(document),id:document.scenario.id,given:document.given}},pin,signal);
  const holds = !!declared.source && same(declared.doc);
  said('estate', began, !declared.source ? 'failed' : holds ? 'same' : 'other', declared.source ? {} : {code:declared.notice ?? 'UNREAD'});
  return holds ? declared : null;
}

// The selected stream already holds the original API events. Reuse those
// when complete. A live channel joined mid-run needs the retained read.
export function observedCircuit(run,selection) {
  if (!run?.ended || !run.admission || eventRunId(run.admission) !== selection.runId) return null;
  const events = [run.admission,run.startRecord.apiEvent,...run.events.map(e=>e.record.apiEvent)];
  if (!events.every((event,i)=>event?.cursor === i+1) || events.at(-1)?.kind!=='run.exited') return null;
  return recordedCircuit(events,selection.runId,selection);
}

// A channel can carry a nested graph before it carries the parent's
// testimony. Never show that graph as the capability the channel admitted.
export function recordedRoot(run) {
  const {runId,subject} = run?.startRecord?.api ?? {};
  const capabilityId = subject?.capabilityId;
  if (!runId || !capabilityId || run.graph?.graphId === 'graph:'+capabilityId) return null;
  const key = 'execution:graph:'+capabilityId;
  if (!run.graph && ![...run.cells.values()].some(c=>c.rootExecutionId===key)) return null;
  return {runId,capabilityId,namespaceId:subject.namespaceId};
}

export async function readRecordedCircuit(read, selection) {
  const id = selection.runId;
  requireMatch(typeof id==='string' && /^[a-zA-Z0-9-]+$/.test(id), 'RUN_ID_INVALID');
  const events = [];
  for (;;) {
    const page = await read('/workspace/runs/'+id+'/events?after='+events.length);
    requireMatch(page?.runId===id && Array.isArray(page.events), 'RUN_EVIDENCE_MISMATCH');
    for (const event of page.events) events.push(event);
    requireMatch(page.hasMore || page.latestCursor == null || page.latestCursor === events.length, 'RUN_EVIDENCE_MISMATCH');
    if (!page.hasMore) break;
    requireMatch(page.events.length && page.nextCursor===events.length, 'RUN_EVIDENCE_MISMATCH');
  }
  return recordedCircuit(events,id,selection);
}

// A direct link with no run can open the active command, or the latest
// completed run of that exact subject. A pinned selection never takes either.
export async function resolveCircuit(read, selection, observed) {
  if (selection.runId) return observedCircuit(observed,selection) ?? readRecordedCircuit(read,selection);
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
  const spec = JSON.parse(await text('/circuit/kernel/data/kernel.json'));
  const hosts = new Map(spec.hosts.map(({id,request,answer})=>[id,{id,request,answer}]));
  const world = Object.fromEntries(loaded.order.map(key=>{
    const src = loaded.sources[key];
    const providers = [...new Set(src.steps.map(s=>s.provider).filter(Boolean))].map(p=>hosts.get(p) ?? {id:p});
    return [key,{...src,providers}];
  }));
  const source = world[id], examples = loaded.fixtures.filter(f=>f.source===id);
  const c = circuitDocOfSej(source,{namespace:'sidefx:frontend',file:loaded.path,read:new Date().toISOString()});
  return {...circuitScene(c,{scenarioId:id,inputNodeId:c.given.contract,eventNodeId:c.event.id,outcomeNodeId:c.then.contract,
    ids:c.operations.map(o=>o.name),inspect:()=>({doc:c,source,world,kernel:spec.kernel.id,
      examples:examples.length ? examples : source.examples})}),file:loaded.path,sources:loaded.order};
}
