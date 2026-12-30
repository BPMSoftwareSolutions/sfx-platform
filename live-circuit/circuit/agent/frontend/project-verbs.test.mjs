import test from 'node:test';
import assert from 'node:assert/strict';
import { declaredWorkspaceResponse } from '../../../../clients/api/workspace.mjs';
import { bindingOf, runProjectVerb, projectVerbOf, assembleBinding } from '../js/project-verbs.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { transformBinding, transformInput } from '../js/project-verbs.js';
import { buildRequest, assembleRequest } from '../js/build.js';
import { bundle } from './resolution-design.mjs';
import { beatsOf, seek } from '../js/resolution-view.js';
import { contracts } from '../js/data.js';
import { problems, inlined } from '../../contract-check.js';
import { observeProvider, traceOf, stepTrace, providerHistory, recordedRun, recordedProposal, providerPanel } from '../js/transform-debug.js';
import { CHECKPOINT, checkpointOf, continueTransform, retainedCall, restoreAdmission, saveCheckpoint, partialAnswer } from '../js/transform-checkpoint.js';
import { foldEdits } from '../js/ide.js';

const project = '12345678-0000-4567-bbbb-123456789abc', revision = sha256('source'), runId = '11111111-1111-4111-8111-111111111111';
const requests = {
  build: { contractId: 'software-build-request.v1', project, interface: 'ui', features: [revision] },
  transform: { contractId: 'repository-transformation-request.v1', repository: 'org/repo', revision: 'f'.repeat(40) },
  verify: { contractId: 'scenario-verification-request.v1', revision, scenarios: revision, working: revision },
  publish: { contractId: 'scenario-publication-request.v1', revision, verification: revision,
    authorization: { pattern: revision, by: 'operator', at: '2026-12-25T09:00:00.000Z' } },
  execute: { contractId: 'scenario-run-request.v1', circuit: revision, mode: 'project', input: {}, inputRevision: revision },
  debug: { contractId: 'scenario-debug-request.v1', revision, circuit: revision,
    evidence: { kind: 'fixture', id: 'case', input: {}, answers: {}, expected: 'READY', observed: { outcome: null, effects: [] } } }
};

test('recover-transform checks the original documents, including the request identity in both serialized inputs', () => {
  const binding = {candidate:revision,inputContract:'request.v1'};
  const payload = id => ({ reading:JSON.stringify({request:{project,requestId:id}}), evidence:JSON.stringify({request:{project,requestId:id}}) });
  const evidence = {events:[{payload:{outcomeShape:{payload:runId}}}],
    admission:sha256(JSON.stringify({contractId:binding.inputContract,payload:payload(runId)}))};
  assert.deepEqual(restoreAdmission(evidence,binding,payload(crypto.randomUUID())).payload,payload(runId));
  assert.throws(() => restoreAdmission(evidence,binding,{...payload(runId),repository:'elsewhere'}),/admission/);
});

test('resume-transform acknowledges content before moving the pointer and keeps Assembly and the last readable revision', async () => {
  const D = { project:{id:project},snapshot:{files:{'assembly.json':'unchanged'}} };
  const keep = async edits => { D.snapshot.files = foldEdits(D.snapshot.files,edits); };
  const doc = { scope:{project},run:runId,stages:[],calls:[],next:'bind' };
  await saveCheckpoint(D,doc,keep);
  const before = D.checkpoint;
  const fresh = () => checkpointOf(structuredClone(D),D.snapshot.files[CHECKPOINT]);
  assert.deepEqual(fresh(),before);
  const next = {...doc,next:'resolve'};
  await assert.rejects(saveCheckpoint(D,next,async () => {}),/readback/);
  await assert.rejects(saveCheckpoint(D,next,async edits => {
    if (edits[0].file === CHECKPOINT) throw Error('interrupted');
    await keep(edits);
  }),/interrupted/);
  assert.deepEqual(fresh(),before);
  await saveCheckpoint(D,next,keep);
  assert.equal(fresh().previous,before.digest);
  assert.equal(fresh().next,'resolve');
  assert.equal(D.snapshot.files['assembly.json'],'unchanged');
  assert.match(checkpointOf(D,'{}').error,/corrupt/);
  await assert.rejects(saveCheckpoint({...D,checkpoint:before},doc,keep),/reload/);
});

test('resume-transform requires the exact child and a confirmed return before another call', () => {
  const call = {provider:'child',scenario:'first'};
  const rows = [{type:'Call',operation:'observe',parent:'parent',root:'child-1',namespace:'sidefx:capabilities',name:'child',scenario:'first'},
    {type:'Step',root:'child-1',cursor:1}];
  const evidence = {live:{trace:{rows}},events:[{payload:{outcomeShape:{payload:{status:'DERIVED'}}}}]};
  assert.throws(() => retainedCall(evidence,'parent','observe',call),/Reconcile/);
  rows.push({type:'Return',root:'child-1',cursor:2,operation:'DERIVED'});
  assert.equal(retainedCall(evidence,'parent','observe',call).answer.status,'DERIVED');
  assert.throws(() => retainedCall(evidence,'parent','observe',{...call,scenario:'elsewhere'}),/Reconcile/);
  evidence.events[0].payload.outcomeShape = {};
  assert.throws(() => retainedCall(evidence,'parent','observe',call),/Missing verified result/);
});

test('resume-transform stops recovery at the first missing value and continues the declared rule without dispatching the parent', async () => {
  const step = { name:'scenario.derive',expression:{op:'path',path:'items'} };
  const next = { name:'scenario.bind',expression:{op:'length',value:{op:'path',path:''}} };
  const session = { doc:{stages:[],calls:[],run:runId},agent:{steps:[{bound:{result:'count'}}]},at:0,carrier:{},
    plan:{steps:[step,next]},root:{items:[1,2]},parent:'parent',evidence:{live:{trace:{rows:[
      {root:'parent',operation:step.name,type:'Step',status:'completed',cursor:1}]}},events:[{payload:{outcomeShape:{payload:[1,2]}}}]} };
  const saves = [], io = {save:async d => saves.push(structuredClone(d))};
  await continueTransform(structuredClone(session),{},io);
  assert.equal(saves.length,1);
  assert.equal(saves[0].next,'scenario.bind');
  const result = await continueTransform(structuredClone(session),saves[0],{...io,execute:true});
  assert.equal(result.output.count,2);
  assert.equal(saves.at(-1).next,null);
  assert.equal(saves.at(-1).stages.length,2);
  const changed = structuredClone(session);
  changed.root.items.pop();
  await assert.rejects(continueTransform(changed,saves[0],{...io,execute:true}),/dependency/);
});

test('resume-admitted-call keeps the child run before output and reconciles it after interruption without a second call', async () => {
  const namespace = 'sidefx:capabilities', request = { count:7 };
  const step = {name:'plan.resolve',provider:'generic-capability-invocation.v1',
    bound:{names:'provider',scenario:'scenario',space:'namespace',request:'request',result:'result'}};
  const session = doc => ({doc:{...structuredClone(doc),stages:[]},root:{provider:'resolve',namespace,scenario:'resolve',request},
    agent:{steps:[{bound:{result:'proposal'}}]},carrier:{},at:0,parent:'parent',plan:{steps:[step]},
    evidence:{live:{trace:{rows:[]}},events:[]}});
  const ops = {contractId:'capability-operations.v1',capabilityId:'resolve',digest:'e'.repeat(64),
    scenarios:[{id:'resolve',authority:{state:'RESOLVED',operations:[]},
      inputs:[{state:'RESOLVED',schema:{type:'object'},contract:'resolve-request.v1'}]}]};
  const capability = {subject:'resolve',namespace,inputDigest:sha256(JSON.stringify(request))};
  const row = {runId,capabilityId:'resolve',namespaceId:namespace,status:'READ',captureStatus:'complete',traceComplete:true,
    latestCursor:3,run:{runId,capability,partial:false,state:'completed'},output:{status:'BOUND'}};
  const events = [['run.admitted',{capability}],['observation',{cellId:'cell:mechanic:resolve.answer',rootExecutionId:'child',disposition:'completed'}],
    ['run.exited',{state:'completed'}]].map(([kind,payload],i) => ({kind,payload,cursor:i+1,eventId:'urn:sfx-api:run-event:'+runId+':'+(i+1)}));
  let latest, calls = 0;
  const io = {execute:true, save:async d => { latest=structuredClone(d); },
    read:async path => path.endsWith('/operations') ? ops : path.startsWith('/workspace/retained-runs/') ? row : {runId,events},
    invoke:async (admission,name,admitted) => {
      assert.equal(latest.pending.operation,name);
      assert.equal(latest.pending.run,null);
      assert.deepEqual(admission.input,request);
      calls++;
      await admitted(runId);
      throw Error('disconnected');
    }};
  const prior = {run:'previous',calls:[]};
  await assert.rejects(continueTransform(session(prior),prior,io),/disconnected/);
  assert.equal(latest.pending.run,runId);
  const output = row.output;
  row.output = null;
  await assert.rejects(continueTransform(session(latest),latest,io),/Unverified result/);
  row.output = output;
  const resumed = await continueTransform(session(latest),latest,io);
  assert.deepEqual(resumed.output.proposal.result,output);
  assert.equal(latest.calls[0].run,runId);
  assert.equal(latest.pending,null);
  assert.equal(calls,1);
});

test('a returned partial proposal reopens at the evidence boundary with no duplicate provider calls', async () => {
  const scope = {project,repository:'org/repo',commit:'a'.repeat(40),sourceRevision:revision};
  const request = {project,revision,sej:{sources:[{steps:[1,2]}]}};
  const input = {contractId:'agent-request.v1',payload:{reading:JSON.stringify({request}),evidence:'{}'}};
  const checkpoint = {partial:true,coverage:{steps:2,claimed:0,unassigned:2},remaining:[{steps:2}]};
  const output = {status:'UNTRANSFORMED',code:'SCENARIO_EVIDENCE_REQUIRED',output:{...scope,inputRevision:revision,revision,checkpoint}};
  const rows = [
    {parent:'p',operation:'plan.account',type:'Call',root:'child',name:'account',scenario:'account',namespace:'sidefx:capabilities',cursor:1},
    {root:'child',type:'Return',operation:'UNASSIGNED',cursor:2},
    {root:'p',type:'Step',operation:'plan.account',status:'completed',cursor:3},
    {root:'p',type:'Return',operation:'PROPOSED',cursor:4}
  ];
  const session = {doc:{scope,run:runId,plan:revision},evidence:{output,live:{trace:{rows}},events:[{},{},{payload:{result:'received'}}]},
    parent:'p',payload:input,plan:{digest:revision,steps:[{name:'plan.account',provider:'generic-capability-invocation.v1'}]}};
  let saved;
  const ops = {contractId:'capability-operations.v1',capabilityId:'account',digest:'d'.repeat(64),
    scenarios:[{id:'account',authority:{state:'RESOLVED',operations:[]}}]};
  const io = {read:async () => ops,save:async doc => {saved=structuredClone(doc);},invoke:()=>assert.fail('duplicate admission')};
  assert.equal(await continueTransform(structuredClone(session),{},io),null);
  assert.equal(saved.stages[0].outcome,'UNASSIGNED');
  const opened = await continueTransform(structuredClone(session),saved,{...io,execute:true,save:()=>assert.fail('repeated save')});
  assert.deepEqual(opened.output,output);
  // resume-transform: missing evidence names the operation it blocks, never the read's code alone.
  await assert.rejects(partialAnswer(session,saved,{...io,read:async () => { throw Error('CAPABILITY_NOT_FOUND'); }}),
    /^Error: Declaration unavailable · plan\.account · account · CAPABILITY_NOT_FOUND$/);
  ops.digest = 'a'.repeat(64);
  await assert.rejects(partialAnswer(session,saved,io),/dependencies changed/);
  checkpoint.coverage.unassigned = 0;
  await assert.rejects(partialAnswer(session,saved,io),/coverage/);
});

test('bind-transform-provider keeps unrelated roles and rejects changed or ambiguous declarations', async () => {
  const { D:base, port, scenario, b } = fixture('transform');
  const prior = fixture('verify').file;
  const D = { ...base, providerText:JSON.stringify(prior) };
  D.project.from = { commit:'a'.repeat(40) };
  scenario.id = 'root';
  scenario.inputs[0].schema.properties = {contractId:{type:'string'},payload:{type:'object'}};
  const pin = { capabilityId:b.provider, rootScenarioId:'root', namespaceId:'sidefx:capabilities', definitionDigest:'sha256:'+b.definitionDigest };
  const {providerText, binding} = transformBinding(D,pin,port);
  assert.deepEqual(binding,b);
  assert.deepEqual(JSON.parse(providerText).verbs.verify,prior.verbs.verify);
  assert.throws(()=>transformBinding(D,pin,{...port,digest:'0'.repeat(64)}),/MISMATCH/);
  scenario.outcomes.push(scenario.outcomes[0]);
  assert.throws(()=>transformBinding(D,pin,port),/MISMATCH/);
  await assert.rejects(transformInput(D,{...binding,candidate:revision},requests.transform,{}),/STALE_PROJECT_DOCUMENT/);
});

test('step-live-provider follows actual nesting and holds its cursor while new events arrive', () => {
  const live = {provider:'parent',trace:traceOf()}, t=live.trace;
  let cursor = 0;
  const hit = (root,op) => observeProvider(live,{cursor:++cursor,kind:'observation',payload:{rootExecutionId:root,cellId:'cell:mechanic:'+op}});
  const enter = (parent,root) => observeProvider(live,{cursor:++cursor,kind:'nested-capability-invocation.v1',payload:{
    rootExecutionId:root,parentRootExecutionId:parent,capabilityId:'child',kind:'admission',invokingCellId:'cell:mechanic:parent.ask'}});
  hit('r','parent.prepare');
  stepTrace(t,'into');
  assert.equal(t.wait,'into');
  enter('r','a'); hit('a','child.prepare'); hit('a','child.prepare:expression'); enter('a','b'); hit('b','child.result'); hit('a','child.answer'); hit('r','parent.ask');
  assert.equal(t.index,1);
  stepTrace(t,'into'); assert.deepEqual(t.rows[t.index].stack,['parent','child','child']);
  stepTrace(t,'out'); assert.equal(t.rows[t.index].operation,'child.answer');
  stepTrace(t,'out'); assert.equal(t.rows[t.index].operation,'parent.ask');
  stepTrace(t,'start'); stepTrace(t,'over'); assert.equal(t.index,6);
  assert.equal(t.rows.length,7);
});

test('a refused Transform stays UNTRANSFORMED without a result envelope and cannot be applied', async () => {
  const x = fixture('transform'), read = x.io.call;
  let outputs = 0;
  x.io.call = async (path,init) => {
    if (!path.endsWith('/output')) return read(path,init);
    outputs++;
    return {status:200,body:{status:'UNTRANSFORMED',code:null}};
  };
  await assert.rejects(x.run(),/UNTRANSFORMED/);
  assert.equal(outputs,1);
});

test('first failure uses the earliest observed operation code and never copies arbitrary provider messages', () => {
  const live = {provider:'parent',trace:traceOf()};
  for (const [cursor,message] of [[1,'PROPOSAL_REQUEST_INVALID'],[2,'private text']])
    observeProvider(live,{cursor,kind:'observation',payload:{rootExecutionId:'a',cellId:'cell:mechanic:parent.read', disposition:'failed',outcomeShape:{payload:{message}}}});
  assert.equal(live.failed.reason,'PROPOSAL_REQUEST_INVALID');
  assert.equal(live.failed.index,0);
  assert.ok(!JSON.stringify(live.trace.rows).includes('private text'));
});

test('debug-prior-run opens only scoped, contiguous evidence and selects a failed step inside a completed run', async () => {
  const scope = { capabilityId:'parent',namespaceId:'sidefx:capabilities' };
  const capability = { subject:'parent',namespace:scope.namespaceId,inputDigest:revision };
  const row = { ...scope,runId,status:'READ',captureStatus:'complete',traceComplete:true,latestCursor:4,
    run:{ runId,capability,state:'completed',partial:false },output:{status:'UNTRANSFORMED'} };
  const event = (cursor,kind,payload) => ({ cursor,kind,payload,eventId:`urn:sfx-api:run-event:${runId}:${cursor}` });
  const events = [event(1,'run.admitted',{capability}),event(2,'nested-capability-invocation.v1',
    { kind:'admission',rootExecutionId:'child-run',parentRootExecutionId:'root',capabilityId:'child',namespaceId:scope.namespaceId }),
    event(3,'observation',{rootExecutionId:'child-run',cellId:'cell:mechanic:child.derive',disposition:'failed',
      inputShape:{payload:{secret:'omit this'}},outcomeShape:{payload:{message:'PROPOSAL_REQUEST_INVALID'}}}),
    event(4,'run.exited',{state:'completed'})];
  const paths = [];
  const read = async path => {
    paths.push(path);
    if (path.startsWith('/workspace/retained-runs?')) return {contractId:'retained-run-list.v1',status:'READ',runs:[row,{...row,namespaceId:'elsewhere'}]};
    if (path === '/workspace/retained-runs/'+runId) return row;
    assert.match(path,/^\/workspace\/runs\/[^/]+\/events\?after=(0|2)$/);
    const first = path.endsWith('=0');
    return {runId,events:first ? events.slice(0,2) : events.slice(2),hasMore:first,nextCursor:first?2:4,latestCursor:4};
  };
  assert.equal((await providerHistory(scope,read)).length,1);
  const {live} = await recordedRun(scope,runId,read);
  assert.equal(paths.length,4);
  assert.equal(live.trace.index,1);
  assert.equal(live.trace.ended,true);
  assert.equal(live.phase,'completed · UNTRANSFORMED');
  assert.deepEqual(live.trace.rows[1].stack,['parent','child']);
  const html = providerPanel({verbRun:live},String);
  assert.match(html,/PROPOSAL_REQUEST_INVALID/);
  assert.match(html,/Repair provider/);
  assert.doesNotMatch(html,/omit this/);
  await assert.rejects(recordedRun({...scope,capabilityId:'other'},runId,read),/does not belong/);
  await assert.rejects(recordedRun(scope,'../invalid',read),/identifier/);
  row.run.state = events[3].payload.state = 'failed';
  assert.equal((await recordedRun(scope,runId,read)).live.failed.index,1);
  events[0].payload.capability = {...capability,inputDigest:sha256('another input')};
  await assert.rejects(recordedRun(scope,runId,read),/does not match/);
  events[2].cursor++;
  await assert.rejects(recordedRun(scope,runId,read));
  row.traceComplete = false;
  await assert.rejects(recordedRun(scope,runId,read),/incomplete/);
});

test('rerun-repair · a run that kept only its input digest is given that input from what its first operation read', async () => {
  // Run 36edf498: the estate returns probeInput null. The value stands at the first operation's reading, and only the admitted digest admits it.
  const scope = { capabilityId:'parent',namespaceId:'sidefx:capabilities' }, given = { request:{ project:'mp3-editor' } };
  const capability = { subject:'parent',namespace:scope.namespaceId,probeInput:null,inputDigest:sha256(JSON.stringify(given)) };
  const row = { ...scope,runId,status:'READ',captureStatus:'complete',traceComplete:true,latestCursor:4,
    run:{ runId,capability,state:'failed',partial:false },output:null };
  const event = (cursor,kind,payload) => ({ cursor,kind,payload,eventId:`urn:sfx-api:run-event:${runId}:${cursor}` });
  const opened = async first => {
    const events = [event(1,'run.admitted',{capability}),
      event(2,'observation',{rootExecutionId:'root',cellId:'cell:mechanic:parent.derive:expression.when.left',inputShape:{payload:first}}),
      event(3,'observation',{rootExecutionId:'root',cellId:'cell:mechanic:parent.derive',disposition:'failed',outcomeShape:{payload:{message:'PROPOSAL_REQUEST_INVALID'}}}),
      event(4,'run.exited',{state:'failed'})];
    return recordedRun(scope,runId,async path => path.startsWith('/workspace/retained-runs/') ? row : {runId,events,hasMore:false,nextCursor:4,latestCursor:4});
  };
  assert.deepEqual((await opened(given)).input,given);
  assert.equal((await opened({...given,extra:1})).input,null,'a value the admission does not name is never used');
});

test('a recovered proposal requires both the verified root admission and the selected operation input', () => {
  const request = { requestId:runId,project,revision }, binding = { candidate:revision,inputContract:'request.v1' };
  const payload = req => ({ reading:JSON.stringify({request:req}), evidence:JSON.stringify({request:req}) });
  const inputDigest = sha256(JSON.stringify({contractId:binding.inputContract,payload:payload(request)}));
  const digest = sha256(JSON.stringify({request}));
  const events = [{payload:{capability:{inputDigest}}},{payload:{outcomeShape:{payload:runId}}},
    {payload:{inputShape:{payloadRef:{digest}}}}];
  const recover = req => recordedProposal(events,{cursor:3},binding,payload(req));
  assert.deepEqual(recover({...request,requestId:'new'}),{request});
  assert.equal(recover({...request,project:'other'}),null);
  events[2].payload.inputShape.payloadRef.digest = revision;
  assert.equal(recover(request),null);
});

test('debug-prior-run · recorded input is the whole request the operation was given, read from the parts inside it', () => {
  // A finished rule's own testimony carries its answer in both places. What it was given stays on the parts inside it, and its provider
  // takes the evidence plan beside the request. The request's ID is recorded after the call (run 7ace4796, transform-propose-project-scenarios.derive).
  const request = { requestId:runId,project,revision }, binding = { candidate:revision,inputContract:'request.v1' }, operation = 'child.derive', root = 'root-2';
  const payload = req => ({ reading:JSON.stringify({request:req}), evidence:JSON.stringify({request:req,admitted:false}) });
  const given = { request, evidence:payload(request).evidence }, answer = {payloadRef:{digest:sha256('its answer')}};
  const part = { cellId:'cell:mechanic:' + operation + ':expression.value', rootExecutionId:root, inputShape:{payloadRef:{digest:sha256(JSON.stringify(given))}} };
  const events = [{payload:{capability:{inputDigest:sha256(JSON.stringify({contractId:binding.inputContract,payload:payload(request)}))}}},
    {payload:part}, {payload:{...part,inputShape:{payloadRef:{digest:sha256(JSON.stringify({request}))}}}},
    {payload:{cellId:'cell:mechanic:' + operation,rootExecutionId:root,inputShape:answer,outcomeShape:answer}}, {payload:{outcomeShape:{payload:runId}}}];
  const recover = (req,row = {}) => recordedProposal(events,{cursor:4,root,operation,...row},binding,payload(req));
  assert.deepEqual(recover({...request,requestId:'new'}),given);
  assert.equal(recover(request,{operation:'child.other'}),null,'another operation is never verified by this one');
  assert.equal(recover(request,{root:'root-3'}),null,'nor another call of it');
  assert.equal(recover({...request,project:'other'}),null);
});

function fixture(verb, provider = 'alternate-' + verb, answer = null) {
  const b = { provider, definitionDigest: 'd'.repeat(64), inputContract: provider + '-request.v1', resultContract: provider + '-result.v1' };
  const file = { contractId: 'project-providers.v1', project, sourceRevision: revision, verbs: { [verb]: b } };
  const D = { project: { id: project, revisions: [{ id: revision }] }, answered: { world: { digest: revision } },
    verification: revision, get providerText() { return JSON.stringify(file); } };
  const input = { contract: b.inputContract, state: 'RESOLVED', schema: { type: 'object', required: ['contractId','payload'] } };
  const scenario = { authority: { state: 'RESOLVED' }, inputs: [input], outcomes: [{ contract: b.resultContract, terminal: true }] };
  const port = { contractId: 'capability-operations.v1', capabilityId: provider, digest: b.definitionDigest, scenarios: [scenario] };
  const calls = [];
  const io = { current: () => true, call: async (path, options) => {
    if (path === '/workspace/circuits/' + provider + '/operations') return { status: 200, body: port };
    if (path === '/workspace/runs') {
      calls.push(JSON.parse(options.body));
      return { status: 202, body: { runId } };
    }
    assert.equal(path, '/workspace/runs/' + runId + '/output');
    return { status: 200, body: { contractId: b.resultContract, output: answer ?? { contractId: 'repository-transformation-result.v1',
      project, repository: 'org/repo', commit: 'f'.repeat(40), status: 'TRANSFORMED' } } };
  }, stream: async (path, on) => on('run.exited', { payload: { state: 'completed' } }) };
  return { b, D, file, port, scenario, calls, io, run: () => runProjectVerb(D, verb, requests[verb], io) };
}

test('Verify delivers both case dispositions only for the requested project documents', async () => {
  for (const holds of [true, false]) {
    const answer = { ...requests.verify, contractId: 'scenario-verification.v1', status: holds ? 'VERIFIED' : 'UNVERIFIED',
      cases: [{ scenario: 'restore', case: 'empty', kernel: 'node', expected: 'READY', observed: holds ? 'READY' : null,
        holds, input: {}, answers: {}, effects: [] }], rules: [], handoffs: [],
      handled: { compared: 0, placed: 0, checked: 0, traced: 0, proved: Number(holds), stored: 0 } };
    const x = fixture('verify', 'independent-check', answer);
    assert.deepEqual((await x.run()).output, answer);
    assert.equal(x.calls.length, 1);
    for (const key of ['working', 'scenarios', 'revision']) {
      const stale = fixture('verify', 'independent-check', { ...answer, [key]: sha256('other') });
      await assert.rejects(stale.run(), /WRONG_PROVIDER_RESULT/);
    }
  }
});

test('all six roles resolve the selected estate input at the press and reject an unrelated result', async () => {
  assert.equal(projectVerbOf('build:assemble'), 'build');
  assert.equal(projectVerbOf('build:run-fixtures'), null);
  assert.equal(projectVerbOf('ide:open:project.json'), null);
  for (const verb of Object.keys(requests)) {
    assert.equal(projectVerbOf(verb), verb);
    assert.throws(() => bindingOf({}, verb), /PROVIDER_NOT_BOUND/);
    const x = fixture(verb);
    assert.equal(bindingOf(x.D, verb).provider, x.b.provider);
    assert.equal(x.calls.length, 0);
    if (verb === 'transform') assert.equal((await x.run()).runId, runId);
    else await assert.rejects(x.run(), /INVALID_PROJECT_CONTRACT/);
    assert.deepEqual(x.calls, [{ subject: x.b.provider, namespace: 'sidefx:capabilities', object: 'capability', operation: 'observe',
      input: { contractId: x.b.inputContract, payload: requests[verb] } }]);
  }
  const other = fixture('transform', 'independent-repository-reader');
  await other.run();
  assert.equal(other.calls[0].subject, 'independent-repository-reader');
});

test('no admission on a stale, ambiguous, incompatible or missing declaration, a foreign document or navigation', async () => {
  for (const breakIt of [
    x => { delete x.file.verbs.transform; }, x => { x.b.route = '/other'; },
    x => { x.file.project = 'different'; }, x => { x.file.sourceRevision = sha256('changed'); },
    x => { x.port.capabilityId = 'other'; }, x => { x.port.digest = 'c'.repeat(64); },
    x => { x.scenario.authority.state = 'MISSING'; }, x => { x.scenario.inputs.push(x.scenario.inputs[0]); },
    x => { x.scenario.outcomes[0].terminal = false; }, x => { x.scenario.inputs[0].schema.required.push('extra'); },
    x => { x.b.documents = { reading: { project: 'other' } }; }
  ]) {
    const x = fixture('transform');
    breakIt(x);
    await assert.rejects(x.run());
    assert.deepEqual(x.calls, []);
  }
  const x = fixture('transform');
  x.io.current = () => false;
  assert.equal(await x.run(), null);
  assert.deepEqual(x.calls, []);
});

/** The design's Build scene at its end: the built project, and the enriched request its press would send. */
function designAssemble() {
  const dd = bundle();
  const building = /** @type {string} */ (Object.keys(dd.scenes).find((id) => dd.scenes[id].start?.build));
  const s = seek(dd, building, beatsOf(dd.scenes[building]).length);
  s.build = { ...s.build, project };
  const request = buildRequest(dd, s);
  return { payload: assembleRequest(dd, s, request) };
}

test('assemble-request carries every Build document inline and holds to its contract', () => {
  const { payload } = designAssemble();
  assert.equal(payload.contractId, 'assemble-software-request.v1');
  const schema = contracts.get('frontend/contracts/flow/assemble-software-request.v1.schema.json');
  assert.deepEqual(problems(inlined(schema, contracts.values()), payload), []);
  assert.ok(payload.runs.length >= 1 && payload.coverage.length >= 1 && payload.circuits.length === 1);
  assert.ok(payload.runs.every((r) => r.mode === 'fixture' && payload.runs[0].circuit === r.circuit));
  // The assembler composes the manifest itself: each circuit travels whole, its ports and fixtures with it.
  assert.ok(payload.circuits.every((c) => Array.isArray(c.providers) && Array.isArray(c.examples) && c.examples.length >= 1));
});

test('bind-estate-ports: assembly preserves the revision and absent contracts of a versioned platform port', () => {
  const payload = structuredClone(designAssemble().payload);
  const schema = inlined(contracts.get('frontend/contracts/flow/assemble-software-request.v1.schema.json'),contracts.values());
  const port = { id:'sfx-estate-data-source-port.v1', namespace:'sidefx:platform-capabilities',
    definitionDigest:'12a910e3c308d212854189b720087c0266ff75b2d7a82ce055dee1c35d935bed',
    request:{ type:'object' }, answer:{ type:'object' }, inputContract:null, resultContract:null };
  const kernel = { ...payload.candidate.kernels[0], provider:port.id };
  payload.candidate.kernels.push(kernel);
  payload.circuits[0].providers.push(port);
  assert.deepEqual(problems(schema,payload),[]);
  for (const provider of ['.v1','bad/path','a.v','a.v1.v2','a.1','a.V1']) {
    kernel.provider = provider;
    assert.ok(problems(schema,payload).some(x => x.includes('.provider:')),provider);
  }
  kernel.provider = port.id;
  for (const key of ['namespace','inputContract','resultContract','definitionDigest','request','answer']) {
    const copy = { ...port };
    delete copy[key];
    payload.circuits[0].providers[0] = copy;
    assert.ok(problems(schema,payload).length,key);
  }
  for (const change of [{namespace:'sidefx:capabilities'}, {inputContract:'request.v1'}, {resultContract:'answer.v1'}]) {
    payload.circuits[0].providers[0] = { ...port, ...change };
    assert.ok(problems(schema,payload).length);
  }
});

function buildFixture(answer, binding = {}) {
  const b = { provider: 'assemble-software', definitionDigest: 'd'.repeat(64),
    inputContract: 'assemble-software-request.v1', resultContract: 'software-build-result.v1', ...binding };
  const file = { contractId: 'project-providers.v1', project, sourceRevision: revision, verbs: { build: b } };
  const D = { project: { id: project, revisions: [{ id: revision }] }, answered: { world: { digest: revision } },
    get providerText() { return JSON.stringify(file); } };
  const input = { contract: b.inputContract, state: 'RESOLVED', schema: { type: 'object', required: ['contractId', 'payload'] } };
  const scenario = { authority: { state: 'RESOLVED' }, inputs: [input], outcomes: [{ contract: b.resultContract, terminal: true }] };
  const port = { contractId: 'capability-operations.v1', capabilityId: b.provider, digest: b.definitionDigest, scenarios: [scenario] };
  const calls = [];
  const io = { current: () => true, stream: async (path, on) => on('run.exited', { payload: { state: 'completed' } }),
    call: async (path, options) => {
      if (path === '/workspace/circuits/' + b.provider + '/operations') return { status: 200, body: port };
      if (path === '/workspace/runs') { calls.push(JSON.parse(options.body)); return { status: 202, body: { runId } }; }
      assert.equal(path, '/workspace/runs/' + runId + '/output');
      return { status: 200, body: { contractId: b.resultContract, output: answer } };
    } };
  return { b, D, calls, io };
}

test('build sends the enriched assemble request as the admission input and accepts only a faithful BUILT result', async () => {
  const { payload } = designAssemble();
  const manifest = sha256(canonical(payload.candidate)), count = payload.runs.length;
  const built = { contractId: 'software-build-result.v1', status: 'BUILT', project, interface: payload.request.interface,
    manifest,
    features: payload.request.features.map((digest, i) => ({ feature: payload.features[i].id, digest, circuit: payload.candidate.entry.circuit, fixtures: count, held: count })),
    fixtures: { total: count, held: count }, handled: { compared: 0, placed: 0, checked: 1, traced: 0, proved: count, stored: 1 },
    documents: [{ contract: 'software-manifest.v1', digest: manifest, at: `projects/${project}/software-manifest.v1/${manifest.slice(7)}.json` }] };
  const x = buildFixture(built);
  x.io.assembleRequest = () => payload;
  const run = await runProjectVerb(x.D, 'build', payload.request, x.io);
  assert.equal(run.runId, runId);
  assert.deepEqual(x.calls, [{ subject: 'assemble-software', namespace: 'sidefx:capabilities', object: 'capability', operation: 'observe',
    input: { contractId: 'assemble-software-request.v1', payload } }]);
  for (const spoil of [
    (r) => ({ ...r, features: [{ ...r.features[0], held: 0 }] }),
    (r) => ({ ...r, manifest: sha256('different manifest') }),
    (r) => ({ ...r, fixtures: { ...r.fixtures, held: count - 1 } }),
    (r) => ({ ...r, features: [{ ...r.features[0], circuit: sha256('different circuit') }] }),
    (r) => ({ ...r, features: [{ ...r.features[0], digest: sha256('another feature') }] }),
    (r) => { const { manifest: _m, ...rest } = r; return { ...rest, status: 'UNBUILT', failed: { feature: 'feature-0', fixture: 'case', step: 'step', side: 'outcome' } }; }
  ]) {
    const bad = buildFixture(spoil(built));
    bad.io.assembleRequest = () => payload;
    await assert.rejects(runProjectVerb(bad.D, 'build', payload.request, bad.io), /WRONG_BUILD_RESULT|UNBUILT/);
    assert.equal(bad.calls.length, 1);
  }
  // A binding reviewed for the slim contract never receives the enriched request.
  const stale = buildFixture(built, { inputContract: 'software-build-request.v1' });
  stale.io.assembleRequest = () => payload;
  await assert.rejects(runProjectVerb(stale.D, 'build', requests.build, stale.io), /PROVIDER_CONTRACT_MISMATCH/);
  assert.deepEqual(stale.calls, []);
  // An enrichment that drops a required document never reaches admission.
  const gap = buildFixture(built);
  gap.io.assembleRequest = () => ({ ...payload, runs: [] });
  await assert.rejects(runProjectVerb(gap.D, 'build', requests.build, gap.io), /INVALID_PROJECT_CONTRACT/);
  assert.deepEqual(gap.calls, []);
});

test('bind-assembler accepts only the enriched request contract and the build result, keeping other roles', () => {
  const prior = fixture('verify').file;
  const D = { project: { id: project, revisions: [{ id: revision }] }, providerText: JSON.stringify(prior) };
  const input = { contract: 'assemble-software-request.v1', state: 'RESOLVED',
    schema: { type: 'object', properties: { contractId: { type: 'string' }, payload: { type: 'object' } } } };
  const scenario = { id: 'root', authority: { state: 'RESOLVED' }, inputs: [input],
    outcomes: [{ contract: 'software-build-result.v1', terminal: true }] };
  const ops = { contractId: 'capability-operations.v1', capabilityId: 'assemble-software', digest: 'e'.repeat(64), scenarios: [scenario] };
  const pin = { capabilityId: 'assemble-software', rootScenarioId: 'root', namespaceId: 'sidefx:capabilities', definitionDigest: 'sha256:' + 'e'.repeat(64) };
  const { providerText, binding } = assembleBinding(D, pin, ops);
  assert.deepEqual(binding, { provider: 'assemble-software', definitionDigest: 'e'.repeat(64),
    inputContract: 'assemble-software-request.v1', resultContract: 'software-build-result.v1' });
  assert.deepEqual(JSON.parse(providerText).verbs.verify, prior.verbs.verify);
  assert.equal(bindingOf({ ...D, providerText }, 'build').provider, 'assemble-software');
  const changed = { ...D, project:{ id:project, revisions:[{ id:'sha256:' + '9'.repeat(64) }] } };
  const stale = { ...changed, providerText:JSON.stringify({ ...prior, verbs:{ build:binding } }) };
  assert.throws(() => bindingOf(stale,'build'), /STALE_PROJECT_BINDINGS/);
  const reviewed = assembleBinding(stale,pin,ops);
  assert.deepEqual(bindingOf({ ...changed, providerText:reviewed.providerText },'build'),binding);
  assert.throws(() => bindingOf(stale,'build'), /STALE_PROJECT_BINDINGS/);
  assert.throws(() => assembleBinding({ ...changed, providerText },pin,ops), /STALE_PROJECT_BINDINGS/);
  assert.throws(() => assembleBinding({ ...stale, project:{ ...changed.project, id:'foreign' } },pin,ops), /STALE_PROJECT_BINDINGS/);
  const spoil = (s) => assert.throws(() => assembleBinding(D, pin, { ...ops, scenarios: [s] }), /MISMATCH/);
  spoil({ ...scenario, inputs: [{ ...input, contract: 'software-build-request.v1' }] });
  spoil({ ...scenario, outcomes: [{ contract: 'repository-transformation-result.v1', terminal: true }] });
  spoil({ ...scenario, outcomes: [...scenario.outcomes, scenario.outcomes[0]] });
  spoil({ ...scenario, authority: { state: 'MISSING' } });
  assert.throws(() => assembleBinding(D, pin, { ...ops, digest: '0'.repeat(64) }), /MISMATCH/);
});

test('project-store adapter permits only exact document reads and never forwards a principal or a write', async () => {
  const url = new URL('https://test.invalid/workspace/project-documents');
  const read = { operation: 'read', project, kind: 'observations', digest: revision };
  const forwarded = [];
  const post = body => declaredWorkspaceResponse(url, 'POST', route => { forwarded.push(route); return Response.json({}); }, undefined, body);
  assert.equal((await post(Buffer.from(JSON.stringify(read)))).status, 200);
  for (const f of [{ operation: 'keep' }, { principalId: 'other' }, { kind: '../x' }, { project: null }, { digest: 'bad' }])
    assert.equal((await post(JSON.stringify({ ...read, ...f }))).status, 400);
  assert.equal((await post('{"operation":"keep",' + JSON.stringify(read).slice(1))).status, 400);
  assert.deepEqual(forwarded, ['/sfx/v1/project-documents']);
});
