import {projectFields,taskFields} from '../../live-circuit/circuit/places/project-model.mjs';
export function fixture() {
  const projects=[['objective-agent-full-reliance','Objective-agent full reliance','ACTIVE'],['no-silent-failure-law','No-silent-failure law','ACTIVE'],['equity-v2-catalog','Equity v2 catalog readiness','COMPLETED']].map(([project_id,project_display_name,project_status])=>({project_id,project_display_name,project_status,project_assigned_actor:'Example semantic role',goal:'Verify project workflows',modified_date:'2026-10-13T12:00:00',completion_reconciled:true}));
  const taskIds=[['oa-u1','oa-u8','oa-u2','oa-u3','oa-u4','oa-u5','oa-u6','oa-u7','oa-adopted','oa-tracker-loop-proven'],['nsf-n1','nsf-n2','nsf-n3','nsf-n4','nsf-n5','nsf-n6','nsf-n7','nsf-n8','nsf-dim33'],['ev2-providers','ev2-catalog','ev2-identity','ev2-guidance']];
  const states=[['DONE','IN_PROGRESS','IN_PROGRESS','OPEN','OPEN','OPEN','IN_PROGRESS','OPEN','DONE','DONE'],['IN_PROGRESS','BLOCKED','BLOCKED','OPEN','DONE','BLOCKED','OPEN','DONE','OPEN'],['DONE','DONE','DONE','OPEN']];
  const tasks=taskIds.flatMap((ids,i)=>ids.map((id,j)=>({project_id:projects[i].project_id,project_task_id:id,project_task_description:'Fixture task '+id,project_task_status:states[i][j],required_outcome:'An observable fixture result',capability_ref:'read-project-tracker',modified_date:'2026-10-13T12:00:00'})));
  tasks.find(t=>t.project_task_id==='oa-u8').dependency_refs='nsf-n6;nsf-n2';
  tasks.find(t=>t.project_task_id==='oa-u2').capability_ref='UNRESOLVED: example writer';
  Object.assign(tasks.at(-1),{completion_disposition:'DEFERRED',deferral_unattributed:false,project_task_md:'Fixture sponsor deferred this task with a recorded reason.'});
  tasks.find(t=>t.project_task_id==='oa-tracker-loop-proven').execution_evidence_ref=JSON.stringify({contractId:'task-execution-evidence.v1',runRef:'idempotency-key:fixture',disposition:'RETURNED',resultState:'childStatus NO_MATCH',trackerWriteReceipt:{authorityDigest:'sha256:fixture',parametersDigest:'sha256:fixture'}});
  projects.forEach(p=>p.task_count=tasks.filter(t=>t.project_id===p.project_id).length);
  return {contractId:'project-tracker-result.v1',status:'READ',projects,tasks,summary:{projects:3,tasks:23}};
}
export function authorityFixture() {
  const shape=fields=>({type:'object',additionalProperties:false,properties:Object.fromEntries(Object.keys(fields).map(k=>[k,{type:'string',maxLength:4000}])),required:[Object.keys(fields)[0]]});
  return {contractId:'harness-authoring-state.v1',status:'READ',authorityContentDigest:'sha256:fixture-authority',authorityDefinitionPk:123,kinds:[{changeKind:'project-tracking',admission:{lifecycle:'ADMITTED'},operation:{operation:{name:'model.install_project_tracking_change'},scope:{transaction:'required',isolation:'serializable'}},contracts:[{contractId:'project-tracking-change.v1',schema:{type:'object',additionalProperties:false,required:['contractId','project','verificationCapabilityId','preflight','route'],properties:{contractId:{const:'project-tracking-change.v1'},project:shape(projectFields),tasks:{type:'array',items:shape(taskFields)},verificationCapabilityId:{const:'read-project-tracker'},preflight:{type:'object'},route:{type:'object'}}}}]}]};
}
