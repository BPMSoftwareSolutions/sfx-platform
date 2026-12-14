// The console reads the publisher that ran, including when the first graph
// captured by the run belongs to its child. All inputs are retained reads or
// registered documents of the build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileCircuit, recordedCircuit, recordedRoot, resolveCircuit } from './console-sources.js';
import { estateDrawing, runEstate, scenarioConsole } from './console-scene.js';
import { recordsOf, runOf } from './experience-timeline.js';
import { CIRCUIT_FILES } from './web-assets.mjs';
import { ACTIVE, publicationInput, published } from './api-catalogue/js/publication.js';
import { readEvidence } from './sej/js/fixture-agent.js';
import { scopeOf } from './sej/js/fixture-drafts.js';
import { inspectionOf, verifyFixture } from './sej/js/inspection.js';

const kept = path => JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/evidence/' + path, import.meta.url))));
const page = kept('2026-12-07/api-catalogue-host/publisher-events.json.gz');
const { events, runId } = page;
const capabilityId = 'publish-host-capabilities', namespaceId = 'sidefx:capabilities';
const selected = {capabilityId,namespaceId,runId};
const child = events.find(e => e.kind === 'nested-capability-invocation.v1').payload;
const active = kept('2026-12-11/fixture-twins/active-55.json.gz');
function consoleOf([deck]) {
  const scene = scenarioConsole(deck);
  for (const look of ['wide','blueprint','node','language','estate'])
    assert.ok(scene.drawing(look).nodes.length, look);
  return scene;
}

test('a selected run uses only that run, across event pages and without a root graph', async () => {
  const paths = [];
  const deck = await resolveCircuit(async path => {
    paths.push(path);
    return paths.length === 1 ? {...page,events:events.slice(0,40),nextCursor:40,hasMore:true}
      : {...page,events:events.slice(40)};
  }, selected);
  assert.deepEqual(paths, [0,40].map(n => '/workspace/runs/'+runId+'/events?after='+n));
  const {recorded} = deck;
  assert.equal(recorded.run.graph.graphId, 'graph:read-api-host-configuration');
  assert.equal(recorded.outcome, 'ACTIVATED');
  assert.equal(recorded.model.operations.length, 20);
  const parent = consoleOf([deck]);
  assert.equal(parent.cap.id, capabilityId);
  assert.equal(parent.cap.authority.operations.length, 20);
  assert.equal(parent.cap.authority.operations.find(o=>o.name==='settings').calls,child.capabilityId);
  const plan = runEstate(recorded.run,{recorded,consoleOf,read:()=>assert.fail('an estate read would change the selection')});
  assert.deepEqual(plan.notes, []);
  assert.deepEqual(plan.kept.map(x=>[x.capability,x.by]), [[capabilityId,null],[child.capabilityId,'settings']]);
  const decls = new Map(plan.kept.map(x=>[x.capability,plan.chips.get(x.capability).scene]));
  const drawing = estateDrawing(parent,{run:{id:runId,state:'completed'},ms:plan.ms,executions:plan.kept},decls);
  assert.ok(drawing.nodes.length);
  const root = drawing.inspectors.get(capabilityId)(), nested = drawing.inspectors.get(child.capabilityId)();
  const scope = scopeOf(inspectionOf(root),root), inner = scopeOf(inspectionOf(nested),nested);
  assert.equal(scope.recorded.runId,runId);
  assert.equal(scope.recorded.outcome,'ACTIVATED');
  assert.equal(scope.recorded.inputDigest,events[0].payload.capability.inputDigest);
  assert.equal(inner.nested,true);
  assert.equal(inner.capability,child.capabilityId);
  assert.equal(inner.recorded.requestOf,undefined);
  await assert.rejects(readEvidence(inspectionOf(nested), inner, runId, () => assert.fail('must not read the parent')), /nested/);
  // A run says what it did, not how: its steps are its declaration's, read only when a fixture is asked for. The publisher has none here.
  assert.ok(!inspectionOf(root).source);
  const asked = [], signal = new AbortController().signal;
  await assert.rejects(root.declare(async path => {
    asked.push(path);
    if (path === ACTIVE) return active;
    throw new Error('CAPABILITY_NOT_FOUND');
  },signal), /CAPABILITY_NOT_FOUND/);
  assert.equal(asked[0],ACTIVE);
  assert.match(asked[1],/^\/workspace\/circuits\/publish-host-capabilities\/scenario\?/);
  assert.ok(!inspectionOf(drawing.inspectors.get(capabilityId)()).source);
  const invoked = recordedCircuit(events,runId,{capabilityId:child.capabilityId,child:child.rootExecutionId});
  assert.equal(invoked.recorded.key,child.rootExecutionId);
  assert.equal(invoked.operationBindings.length,1);
});

test('a publisher request requires the matching active catalogue and every receipt write', async () => {
  const { output, runId: id } = JSON.parse(readFileSync(new URL(
    '../../docs/maintenance/evidence/2026-12-11/fixture-twins/publish-receipt-adc3c110.json',import.meta.url)));
  const read = async path => { assert.equal(path, ACTIVE); return active; };
  const input = await publicationInput(output,id,read);
  assert.ok(published(output,input,id));
  assert.equal(input.capabilities.length,active.documents.length);
  assert.deepEqual(input.operations,active.manifest.operations);
  assert.equal(await publicationInput(output,runId,read),undefined);
  assert.equal(await publicationInput({...output,writes:output.writes.slice(1)},id,read),undefined);
  assert.equal(await publicationInput({...output,generation:output.generation+1},id,read),undefined);
  assert.equal(await publicationInput(output,id,async () => ({ ...active,catalogDigest:output.previousCatalogDigest })),undefined);
});

test('the selected stream is sufficient even when unrelated fixture graphs repeat', async () => {
  const observed=runOf(recordsOf(events));
  observed.admission=events[0];
  const deck=await resolveCircuit(()=>assert.fail('re-read an already complete stream'),selected,observed);
  assert.equal(deck.recorded.runId,runId);
  assert.equal(deck.recorded.outcome,'ACTIVATED');
  const subject=events[0].payload.capability;
  observed.startRecord.api={runId,subject:{capabilityId:subject.subject,namespaceId:subject.namespace}};
  assert.deepEqual(recordedRoot(observed),selected);
  assert.equal(recordedRoot({...observed,graph:null}).capabilityId,capabilityId);
});

test('never substitute another run, capability, namespace, scenario, or repeated invocation', async () => {
  const verify = kept('2026-12-07/api-catalogue-circuits/verify-events.json.gz');
  assert.throws(()=>recordedCircuit(events,verify.runId,selected),/RUN_EVIDENCE_MISMATCH/);
  assert.throws(()=>recordedCircuit(events.slice(1),runId,selected),/RUN_EVIDENCE_MISMATCH/);
  assert.throws(()=>recordedCircuit(events,runId,{capabilityId:child.capabilityId}),/CIRCUIT_SELECTION_MISMATCH/);
  assert.throws(()=>recordedCircuit(events,runId,{...selected,namespaceId:'sidefx:frontend'}),/NAMESPACE_MISMATCH/);
  assert.throws(()=>recordedCircuit(events,runId,{...selected,scenarioId:child.scenarioId}),/SCENARIO_NOT_FOUND/);
  assert.throws(()=>recordedCircuit(events,runId,{...selected,child:child.rootExecutionId}),/CIRCUIT_SELECTION_MISMATCH/);
  await assert.rejects(resolveCircuit(async()=>({...page,events:events.slice(0,40)}),selected),/RUN_EVIDENCE_MISMATCH/);
  await assert.rejects(resolveCircuit(async()=>{throw Error('FORBIDDEN');},selected),/FORBIDDEN/);
  const {recorded} = recordedCircuit(verify.events,verify.runId,{capabilityId:'verify-capability-evolution'});
  assert.ok(recorded.missing.has('read-run-state'));
  const repeated = verify.events.find(e=>e.kind==='nested-capability-invocation.v1' && e.payload.capabilityId==='read-run-state').payload;
  assert.throws(()=>recorded.scene(repeated.capabilityId,repeated.rootExecutionId),/CIRCUIT_SELECTION_MISMATCH/);
  assert.equal(consoleOf([recorded.scene('verify-capability-evolution')]).cap.id,'verify-capability-evolution');
});

test('an unpinned catalogue command opens from the active document alone', async () => {
  const id='read-code-into-circuit';
  const deck = await resolveCircuit(async path=>{
    assert.equal(path,'/workspace/host-catalog/active');
    return active;
  },{capabilityId:id});
  assert.equal(consoleOf([deck]).cap.id,id);
  assert.equal(deck.generation,55);
});

test('a registered SEJ file opens its own verified sources through the same console', async () => {
  const text = path => CIRCUIT_FILES.get(path)?.[2]?.toString() ??
    readFileSync(new URL('..'+path,import.meta.url),'utf8');
  const doc='playback-clock', deck=await fileCircuit(doc,{},text);
  assert.equal(deck.file,doc+'.sej.json');
  assert.equal(consoleOf([deck]).cap.id,'playback-clock-load');
  const id=deck.sources.at(-1);
  assert.equal(consoleOf([await fileCircuit(doc,{capabilityId:id},text)]).cap.id,id);
  const calls=consoleOf([await fileCircuit('agent/js/parts',{capabilityId:'agent-parts-icon'},text)]);
  const view=inspectionOf(calls.inspect());
  assert.equal(view.kernel,'node-page');
  assert.deepEqual(view.examples.map(f=>f.source),['agent-parts-icon']);
  assert.equal(verifyFixture(view,view.examples[0]).state,'success');
  const enter=calls.cap.authority.operations.find(o=>o.targetScenarioId==='sej-draw-esc');
  assert.ok(enter);
  assert.equal(enter.calls,null);
  await assert.rejects(fileCircuit(doc,selected,text),/CIRCUIT_SELECTION_MISMATCH/);
  await assert.rejects(fileCircuit('../'+doc,{},text),/SEJ_DOCUMENT_NOT_FOUND/);
  await assert.rejects(fileCircuit(doc,{},path=>path.endsWith('/retirement/playback-clock.js') ? '' : text(path)),/SEJ_DOCUMENT_UNVERIFIED/);
});
