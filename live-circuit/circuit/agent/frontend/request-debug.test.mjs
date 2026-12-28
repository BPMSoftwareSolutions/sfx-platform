import test from 'node:test';
import assert from 'node:assert/strict';
import { W, contracts, holds } from '../js/data.js';
import { projectHandler } from '../js/run-project.js';
import { reportSource, reportMode } from '../js/report-page.js';
import { evidenceText, inspectAction, inspectFilter, inspectionControls, inspectionPanel, invocationAtChip, invocationDrawing, nextInvocation } from '../js/request-debug.js';
import { observeProvider, recordedRun, traceOf } from '../js/transform-debug.js';

const contract = W.projectBehavior;
test('each provider serves exactly the scenarios that require it, and each port resolves once', () => {
  const scenarios = Object.entries({...contract['run-project.v1'],...contract['executive-report-page-request.v1']});
  assert.equal(scenarios.length,32);
  const consumers = contract.consumers.map(c => c.id);
  assert.deepEqual(new Set(consumers),new Set(scenarios.flatMap(([,s]) => s.providers)));
  assert.equal(new Set(consumers).size,consumers.length);
  for (const c of contract.consumers) {
    assert.deepEqual(c.serves,scenarios.filter(([,s]) => s.providers.includes(c.id)).map(([id]) => id),c.id);
  }
  const buttons = Object.values(contract.interface.inspector).flat();
  assert.equal(new Set(buttons.map(b => b.action)).size,buttons.length);
  for (const b of [...buttons,contract.interface.report.fixtureRun,...Object.values(contract.interface.report.sources)])
    assert.equal(projectHandler(b),b.handler,b.action || b.scenario);
});

test('report-replay and report-live cannot exchange handlers, bypass a consumer or resolve a missing port', () => {
  assert.equal(reportSource(reportMode('run')).handler,'report-page.js#replayReport');
  assert.equal(reportSource(reportMode('run-live')).handler,'page-provider.js#runRequest');
  assert.equal(reportSource('other'),null);
  const broken = structuredClone(contract);
  broken.interface.report.sources.fixtures.handler = 'page-provider.js#runRequest';
  assert.ok(holds(contracts,'report',broken).length);
  assert.equal(reportSource('fixtures',broken),null);
  broken.consumers = broken.consumers.filter(c => c.id !== 'run-stream');
  assert.equal(reportSource('live',broken),null);
});

function trace() {
  const step = (cursor,rootExecutionId,name,disposition) => ({cursor,kind:'observation',payload:{
    rootExecutionId, cellId:'cell:mechanic:'+name, testimonyType:'cell-execution-testimony.v1',cellAltitude:'mechanic',disposition
  }});
  const evidence = [
    {cursor:1,kind:'execution-graph-captured.v1',payload:{rootExecutionId:'root'}},
    step(2,'root','ask','succeeded'),
    {cursor:3,kind:'nested-capability-invocation.v1',payload:{kind:'admission',parentRootExecutionId:'root',rootExecutionId:'child',capabilityId:'lookup'}},
    step(4,'child','value:expression:first','succeeded'),step(5,'child','value','failed')
  ];
  const live = {provider:'request',trace:traceOf(),evidence};
  inspectAction(live,'open');
  return live;
}

test('watch-invocation follows the exact chip, crosses calls, holds for SEJ and catches up in place', () => {
  const live = { ...trace(), request:true, pending:true, trace:traceOf() };
  for (const e of live.evidence) observeProvider(live,e);
  const push = e => { live.evidence.push(e); observeProvider(live,e); };
  const html = () => inspectionPanel({},live,'request-trace:0',String);
  const at = () => live.trace.inspect;
  assert.equal(invocationAtChip(live,'lookup','foreign'),null);
  const click = invocationAtChip(live,'lookup','child');
  assert.equal(click,'watch-3');
  inspectAction(live,click);
  assert.deepEqual([at().root,at().cursor,at().following],['child',5,true]);
  assert.match(html(),/Invocation circuit/);
  const frame = inspectionPanel({},live,'request-trace:0',String,contract,'<button data-t="cam:fit">Fit</button>');
  assert.match(frame,/si-circuit lens[\s\S]+cam:fit[\s\S]+sr-canvas" data-drawing="child"/);
  live.individual = { root:'child',svg:'<svg id="first-call"></svg>' };
  assert.match(html(),/first-call/);
  push({cursor:6,kind:'execution-outcome-returned.v1',payload:{rootExecutionId:'child',outcomeVariant:'DONE'}});
  push({...live.evidence[1],cursor:7});
  assert.deepEqual([at().root,at().cursor],['root',7]);
  assert.doesNotMatch(html(),/first-call/);
  push({...live.evidence[2],cursor:8,payload:{...live.evidence[2].payload,rootExecutionId:'second'}});
  assert.deepEqual([at().root,at().cursor],['second',undefined]);
  assert.equal(invocationAtChip(live,'lookup','child'),'watch-3');
  assert.equal(invocationAtChip(live,'lookup','second'),'watch-8');
  push({...live.evidence[4],cursor:9,payload:{...live.evidence[4].payload,rootExecutionId:'second'}});
  assert.equal(at().cursor,9);
  inspectAction(live,'event-9');
  push({...live.evidence[1],cursor:10});
  assert.deepEqual([at().root,at().cursor,at().following],['second',9,false]);
  assert.match(html(),/Follow live/);
  inspectAction(live,'follow-call');
  assert.deepEqual([at().root,at().cursor],['root',10]);
  inspectAction(live,'hold-call');
  assert.equal(at().following,false);
  const altered = structuredClone(contract);
  altered['run-project.v1']['watch-invocation'].implementation = [];
  assert.equal(invocationDrawing(live,altered),null);
  assert.equal(invocationAtChip(live,'lookup','child',altered),null);
  inspectAction(live,'overview');
  assert.equal(at(),null);
});

test('watch-invocation gives every transition in a single delivery its own frame, even at exit', () => {
  const live = {...trace(),request:true,pending:true,trace:{...traceOf(),frames:[]}};
  const burst = live.evidence;
  live.evidence = burst.slice(0,2);
  for (const e of live.evidence) observeProvider(live,e);
  inspectAction(live,'watch-1');
  for (const e of [...burst.slice(2),{...burst[1],cursor:6},
    {...burst[2],cursor:7,payload:{...burst[2].payload,rootExecutionId:'second'}},
    {...burst[1],cursor:8},{cursor:9,kind:'run.exited'}]) {
    live.evidence.push(e);
    observeProvider(live,e);
  }
  live.pending = false;
  const shown = [];
  while (nextInvocation(live.trace)) {
    const {root,cursor} = invocationDrawing(live);
    shown.push([root,cursor]);
  }
  assert.deepEqual(shown,[['child',5],['root',6],['second',7],['root',9]]);
  live.trace.frames.push({root:'child',through:5});
  inspectAction(live,'hold-call');
  assert.equal(nextInvocation(live.trace),false);
  assert.equal(live.trace.inspect.root,'root');
});

test('inspect-expressions uses the contract for labels, visibility, guard evaluation and dispatch', () => {
  const live = trace(), edited = structuredClone(contract);
  const html = () => inspectionPanel({},live,'trace',String,edited);
  const button = action => inspectionControls({},live,edited).controls.find(c => c.action === action);
  const fault = edited.interface.inspector.navigation.find(b => b.action === 'fault');
  assert.equal(button('fault').enabled,true);
  fault.label = 'Find failed step';
  fault.requires.push('caller');
  assert.match(html(),/inspect-fault" disabled>Find failed step/);
  assert.equal(button('fault').enabled,false);
  inspectAction(live,'call-3');
  assert.equal(button('fault').enabled,true);
  edited['run-project.v1'][fault.scenario].implementation = ['request-debug.js#inspectFilter'];
  assert.equal(button('fault'),undefined);
  assert.doesNotMatch(html(),/inspect-fault"/);
  assert.equal(button('debug').enabled,false);
});

test('inspect-expressions narrows to one visit, searches by cursor and finds the first failure across children', () => {
  const live = trace(), at = () => live.trace.inspect;
  inspectAction(live,'fault');
  assert.deepEqual([at().root,at().cursor],['child',5]);
  inspectAction(live,'previous');
  assert.equal(at().cursor,4);
  inspectAction(live,'next');
  assert.equal(at().cursor,5);
  inspectFilter(live,'filter','expressions');
  assert.equal(at().cursor,4);
  inspectFilter(live,'query','missing');
  assert.match(inspectionPanel({},live,'trace',String),/No matching observations/);
  inspectAction(live,'clear');
  inspectFilter(live,'query','5');
  assert.equal(at().cursor,5);
  inspectAction(live,'parent');
  assert.equal(at().root,'root');
  inspectAction(live,'back');
  assert.equal(at().query,'5');
  inspectAction(live,'forward');
  assert.equal(at().root,'root');
});

test('inspect-expressions withholds text, credentials and referenced payloads', () => {
  const safe = evidenceText({payload:{status:'OK',token:123456,body:'private body',headers:{value:'private'}}});
  assert.doesNotMatch(safe,/123456|private/);
  const ref = evidenceText({payloadRef:{digest:'sha256:abc',byteLength:42},payload:'hidden text'});
  assert.match(ref,/Digest only .*42 bytes/);
  assert.doesNotMatch(ref,/hidden/);
  assert.equal(evidenceText(null),'Unavailable');
});

test('reopen-request refuses an incomplete trace before reading any events', async () => {
  const id = '47acf817-a698-445a-af1c-21ec42108ed4';
  const scope = {capabilityId:'request',namespaceId:'estate'};
  const row = {status:'READ',runId:id,...scope,run:{runId:id,capability:{subject:'request',namespace:'estate'}},traceComplete:false};
  let reads = 0;
  await assert.rejects(recordedRun(scope,id,async () => { reads++; return row; },true),/incomplete/);
  assert.equal(reads,1);
});
