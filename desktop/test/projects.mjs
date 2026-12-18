import assert from 'node:assert/strict';
import {createProjectService} from '../src/project-service.mjs';
import {projection,scopedBasis,evidence,dependencies,dependents,resolveCapabilities,validateSchema,parseTrackerTsv,importedSnapshot,projectFields,taskFields} from '../../live-circuit/circuit/places/project-model.mjs';
import {fixture,authorityFixture} from './project-fixture.mjs';
const standalone = await createProjectService({ getConnection: () => ({ sessionApi: 'declared' }),
  request: () => assert.fail('Project inspection started a remote request') });
await assert.rejects(standalone.handle('POST', new URL('http://desktop/api/desktop/projects/read'), {}),
  error => error.status === 501 && error.message === 'PROJECT_READ_NOT_DECLARED');
let document=fixture(),authority=authorityFixture(),token='fixture-token',writes=0,admissions=0,rolledBack=false,readbackMismatch=false,failRead=false;
const runs=new Map();
const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
const request=async(url,init)=>{
  assert.equal(init.headers.authorization,'Bearer '+token);
  const route=new URL(url).pathname;
  if(route.endsWith('/circuits'))return response({capabilities:[{capabilityId:'read-project-tracker'},{capabilityId:'apply-declared-change'}]});
  if(init.method==='POST') {
    admissions++;
    const {subject,input}=JSON.parse(init.body);const id=crypto.randomUUID();let output;
    if(subject==='read-project-tracker'){if(failRead)return response({error:'READER_OFFLINE'},503);output=structuredClone(document);if(input.projectId){output.projects=output.projects.filter(p=>p.project_id===input.projectId);output.tasks=output.tasks.filter(t=>t.project_id===input.projectId);output.status=output.projects.length?'READ':'NO_MATCH';}}
    else if(subject==='read-harness-authoring-state')output=structuredClone(authority);
    else if(subject==='apply-declared-change') {
      writes++;const p=input.payload;
      if(!rolledBack&&!readbackMismatch) {
        let project=document.projects.find(x=>x.project_id===p.project.projectId);if(!project){project={project_id:p.project.projectId};document.projects.push(project);document.summary.projects++;}
        for(const [k,v] of Object.entries(p.project))project[projectFields[k]]=v;
        for(const t of p.tasks){let task=document.tasks.find(x=>x.project_task_id===t.projectTaskId);if(!task){task={project_id:p.project.projectId};document.tasks.push(task);document.summary.tasks++;}for(const [k,v] of Object.entries(t))task[taskFields[k]]=v;}
        project.task_count=document.tasks.filter(t=>t.project_id===project.project_id).length;
      }
      output={contractId:'declared-change-receipt.v1',changeKind:'project-tracking',mode:'install',disposition:rolledBack?'ROLLED_BACK':'COMMITTED',authorityDigest:authority.authorityContentDigest,parametersDigest:'sha256:fixture-parameters'};
    }else throw new Error('Unexpected capability '+subject);
    runs.set(id,{subject,output});return response({runId:id,state:'executing'});
  }
  const id=route.split('/')[3],r=runs.get(id);if(!r)return response({error:'RUN_NOT_FOUND'},404);
  if(route.endsWith('/output'))return response(r.output);
  return response({runId:id,state:'completed',exitCode:0,capability:{subject:r.subject},output:{available:true}});
};
const service=await createProjectService({getConnection:()=>({endpoint:'https://fixture.invalid',token}),request,pollMs:0});
const call=(route,body)=>service.handle(body===undefined?'GET':'POST',new URL('/api/desktop/projects'+route,'http://127.0.0.1'),body);
async function finish(admitted){for(let i=0;i<100;i++){const j=(await call('/jobs/'+admitted.body.jobId)).body;if(j.state!=='working')return j;await new Promise(r=>setTimeout(r,0));}throw new Error('Fixture operation did not terminate');}
async function read(){const j=await finish(await call('/read',{}));assert.equal(j.state,'completed',JSON.stringify(j));return j.result;}
let snapshot=await read();assert.equal(snapshot.view.projects.length,3);assert.equal(snapshot.view.tasks.length,23);assert.deepEqual(snapshot.view.counts,{OPEN:8,IN_PROGRESS:4,BLOCKED:3,DONE:8,UNKNOWN:0});
const dependent=snapshot.view.tasks.find(t=>t.project_task_id==='oa-u8');assert.equal(dependencies(dependent,snapshot.view).length,2);assert.equal(dependents(snapshot.view.tasks.find(t=>t.project_task_id==='nsf-n6'),snapshot.view)[0].project_task_id,'oa-u8');
assert.equal(evidence(snapshot.view.tasks.find(t=>t.project_task_id==='oa-tracker-loop-proven').execution_evidence_ref).value.resultState,'childStatus NO_MATCH');
assert.equal(resolveCapabilities({capability_ref:'read-project-tracker;read-project-tracker (prose);UNRESOLVED: writer'},snapshot.catalog).filter(x=>x.capability).length,1);
assert.equal(snapshot.view.tasks[0].task_assigned_actor,undefined,'Task actor is not copied from the project');
const imported={...fixture(),tasks:null};assert.equal(projection(imported).complete,false);
assert.throws(()=>projection({...fixture(),tasks:[fixture().tasks[0],fixture().tasks[0]]}),/IDENTITY_INVALID/);
assert(validateSchema({value:3},{type:'object',properties:{value:{type:'string'}}}).length);
assert(validateSchema({}, {type:'object',allOf:[]}).some(x=>x.includes('unsupported')));
const headers=['project_pk','project_id','project_display_name','capability_pk','project_plan_md','project_status','created_date','modified_date','project_sponsor','goal','benefit','agent_user_story','project_plan_approval_date','project_completion_approval_date','created_by','assigned_actor','actor_role','acceptance_criteria','completion_evidence_ref','project_task_pk','project_task_id','project_task_description','project_pk','project_task_md','project_task_status','completed_date','created_date','modified_date','required_outcome','capability_ref','dependency_refs','execution_evidence_ref','completion_disposition','assigned_actor'];
const row=Array(34).fill('NULL');Object.assign(row,{0:'1',1:'p',2:'Project',5:'ACTIVE',15:'Project actor',19:'7',20:'t',21:'Task',22:'1',23:'"quoted\ncontext"',24:'OPEN',28:'Result',32:'DEFERRED'});
const parsed=parseTrackerTsv(headers.join('\t')+'\n'+row.join('\t'));assert.equal(parsed.projects[0].project_assigned_actor,'Project actor');assert.equal(parsed.tasks[0].task_assigned_actor,null);assert.equal(parsed.tasks[0].project_task_md,'quoted\ncontext');assert.equal(parsed.tasks[0].completion_disposition,'DEFERRED');
// A supplied snapshot, the same in both apps: the tracker's TSV, or a Projects snapshot export with its provenance, opened
// for inspection with no write authority.
const opened=await importedSnapshot('\uFEFF'+headers.join('\t')+'\n'+row.join('\t'),'tracker.tsv');
assert.deepEqual([opened.source.kind,opened.source.name,opened.authority.unavailable,opened.view.projects.length],['imported','tracker.tsv','IMPORTED_SNAPSHOT_HAS_NO_WRITE_AUTHORITY',1]);
const reopened=await importedSnapshot(JSON.stringify({contract:'sidefx.project-snapshot.v1',document:opened.document,source:opened.source}),'snapshot.json');
assert.deepEqual([reopened.document,reopened.source.suppliedProvenance.name,reopened.source.projectionDigest],[opened.document,'tracker.tsv',opened.source.projectionDigest]);
const command=(snap,changes)=>({snapshotId:snap.id,intent:'task.update',projectId:'objective-agent-full-reliance',tasks:[{projectTaskId:'oa-u4',changes}]});
let review=(await call('/review',command(snapshot,{description:'A reviewed fixture change'}))).body;
document.tasks.find(t=>t.project_task_id==='oa-u4').modified_date='later';
let completed=await finish(await call('/submit',{reviewId:review.id,acceptWriterLimitations:true}));assert.equal(completed.error,'PROJECT_STALE_BASIS');assert.equal(writes,0);
snapshot=await read();review=(await call('/review',command(snapshot,{description:'A reviewed fixture change'}))).body;
const submitted=await call('/submit',{reviewId:review.id,acceptWriterLimitations:true});completed=await finish(submitted);assert.equal(completed.result?.disposition,'COMMITTED_AND_READ_BACK',JSON.stringify(completed));assert.equal(writes,1);
assert.equal((await call('/submit',{reviewId:review.id,acceptWriterLimitations:true})).body.jobId,submitted.body.jobId);assert.equal(writes,1,'No repeated command admission');
assert.equal(document.tasks.find(t=>t.project_task_id==='oa-u4').project_task_status,'OPEN');
const attemptBody={snapshotId:snapshot.id,taskId:'oa-u4',capabilityId:'read-project-tracker',input:{includeTasks:true},idempotencyKey:'fixture-attempt'};
const firstAttempt=await call('/attempt',attemptBody),runCount=runs.size;
assert.equal((await call('/attempt',attemptBody)).body.run.runId,firstAttempt.body.run.runId);
assert.equal(runs.size,runCount,'Repeated attempt key reuses the admission');
await assert.rejects(()=>call('/attempt',{...attemptBody,input:{includeTasks:false}}),/KEY_CONFLICT/);
await assert.rejects(()=>call('/review',command(snapshot,{status:'DONE'})),/CLOSURE_EVALUATION_AUTHORITY_UNAVAILABLE/);
await assert.rejects(()=>call('/review',command(snapshot,{description:''})),/CLEAR_UNSUPPORTED/);
await assert.rejects(()=>call('/review',{snapshotId:snapshot.id,intent:'project.update',projectId:'objective-agent-full-reliance',projectChanges:{completionApprovalDate:'2026-10-13'}}),/FIELD_NOT_EDITABLE/);
const before=runs.size;const unresolved=await call('/resolve-run',{runRef:'idempotency-key:fixture'});assert.equal(unresolved.body.resolved,false);assert.equal(runs.size,before,'Never submit to resolve an idempotency reference');
snapshot=await read();review=(await call('/review',command(snapshot,{description:'Conflict by changed authority'}))).body;authority.authorityContentDigest='sha256:changed';completed=await finish(await call('/submit',{reviewId:review.id,acceptWriterLimitations:true}));assert.equal(completed.error,'PROJECT_AUTHORITY_CHANGED');assert.equal(writes,1);
snapshot=await read();review=(await call('/review',command(snapshot,{description:'Rolled back fixture'}))).body;rolledBack=true;completed=await finish(await call('/submit',{reviewId:review.id,acceptWriterLimitations:true}));assert.equal(completed.error,'PROJECT_WRITE_NOT_COMMITTED');rolledBack=false;
snapshot=await read();review=(await call('/review',command(snapshot,{description:'Mismatched readback fixture'}))).body;readbackMismatch=true;completed=await finish(await call('/submit',{reviewId:review.id,acceptWriterLimitations:true}));assert.equal(completed.error,'PROJECT_READBACK_MISMATCH');assert.equal(completed.receipt.disposition,'COMMITTED');readbackMismatch=false;
token='other-user';await assert.rejects(()=>call('/review',command(snapshot,{description:'Foreign session'})),/BASIS_EXPIRED/);
snapshot=await read();failRead=true;
const uncertainAttempt={...attemptBody,snapshotId:snapshot.id,idempotencyKey:'uncertain-attempt'};
await assert.rejects(()=>call('/attempt',uncertainAttempt),/UPSTREAM_REFUSAL/);
const admissionCount=admissions;
await assert.rejects(()=>call('/attempt',uncertainAttempt),/OUTCOME_UNKNOWN/);
assert.equal(admissions,admissionCount,'An uncertain task admission must not be retried');
failRead=true;completed=await finish(await call('/read',{}));assert.equal(completed.state,'failed');assert.equal(completed.error,'PROJECT_UPSTREAM_REFUSAL');
console.log({result:'PASS',checks:['computed totals','duplicate TSV headers','null task actors','declared dependency impact','evidence limits','exact capability resolution','partial and duplicate data','typed schema refusal','stale basis','changed authority','commit receipt and readback','no retry','unavailable closure and approval authority','unresolved run without admission','session isolation','reader failure']});
