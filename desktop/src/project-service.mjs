// A fixed desktop adapter over existing capability invocation. It does not
// execute SQL, select an alternate writer, or turn runtime success into closure.
import { randomUUID, createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { platformRoot } from './paths.mjs';
const problem = (code,status=422,detail) => Object.assign(new Error(code),{status,detail});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// The project model both apps' Projects reads (live-circuit/circuit/places).
export async function createProjectService({getConnection,request=fetch,now=()=>Date.now(),pollMs=350,waitMs=120000}) {
  const { projection, projectFields, taskFields, scopedBasis, stable, freeze, validateSchema } = await import(pathToFileURL(path.join(platformRoot(), 'live-circuit/circuit/places/project-model.mjs')).href);
  const hash = value => 'sha256:'+createHash('sha256').update(stable(value)).digest('hex');
  const jobs=new Map(),snapshots=new Map(),reviews=new Map(),attempts=new Map();
  const scope=c=>hash({endpoint:c.endpoint,token:c.token});
  const trim=map=>{while(map.size>80) {const first=[...map].find(([,v])=>v.state!=='working'); if(!first)break;map.delete(first[0]);}};
  const remote=async(c,route,body,key)=>{
    const response=await request(c.endpoint+route,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(35000),desktopEpoch:c.epoch,headers:{authorization:`Bearer ${c.token}`,cookie:`__Host-sfx-session=${c.token}`,
      ...(body?{origin:new URL(c.endpoint).origin,'content-type':'application/json','idempotency-key':key}: {})},...(body?{body:JSON.stringify(body)}:{})});
    let value;try {value=await response.json();}catch{throw problem('PROJECT_UPSTREAM_NON_JSON',502);}
    if(!response.ok) throw problem('PROJECT_UPSTREAM_REFUSAL',response.status,{upstreamStatus:response.status,error:value.error || value});
    return value;
  };
  const invoke=async(c,job,capability,input,key=randomUUID())=>{
    const record={capability,idempotencyKey:key,state:'admitting'};job.runs.push(record);
    let admission;
    try {admission=await remote(c,'/workspace/runs',{object:'capability',operation:'observe',subject:capability,input},key);}
    catch(e){record.state='admission-uncertain';throw e;}
    if(!uuid.test(admission.runId || '')) throw problem('PROJECT_ADMISSION_ID_MISSING',502);
    Object.assign(record,{runId:admission.runId,state:admission.state});
    const until=now()+waitMs;
    while(now()<until) {
      const run=await remote(c,'/workspace/runs/'+record.runId); record.state=run.state;
      if(['completed','failed'].includes(run.state)) {
        record.exitCode=run.exitCode;
        const output=run.output?.available ? await remote(c,'/workspace/runs/'+record.runId+'/output') : null;
        if(run.state!=='completed' || run.exitCode!==0 || output===null) throw problem('PROJECT_CAPABILITY_FAILED',502,{runId:record.runId,run,output});
        return {runId:record.runId,run,output};
      }
      await new Promise(r=>setTimeout(r,pollMs));
    }
    record.state='outcome-unknown';throw problem('PROJECT_RUN_WAIT_ENDED',504,{runId:record.runId,detail:'Execution may continue. Inspect this owning run before retrying.'});
  };
  const authority=async(c,job)=>{
    const r=await invoke(c,job,'read-harness-authoring-state',{changeKind:'project-tracking',includeDefinitions:true});
    const a=r.output,k=a.kinds?.find(k=>k.changeKind==='project-tracking');
    const schema=k?.contracts?.find(x=>x.contractId==='project-tracking-change.v1')?.schema;
    if(a.contractId!=='harness-authoring-state.v1' || a.status!=='READ' || !a.authorityContentDigest || k?.admission?.lifecycle!=='ADMITTED' || !schema || k.operation?.operation?.name!=='model.install_project_tracking_change') throw problem('PROJECT_WRITER_AUTHORITY_UNAVAILABLE',409);
    return {runId:r.runId,digest:a.authorityContentDigest,definitionPk:a.authorityDefinitionPk,schema,
      writer:'model.apply_project_document',adapter:k.operation.operation.name,changeKind:k.changeKind,transaction:k.operation.scope,
      concurrency:'Fresh desktop read comparison; the declared payload has no atomic expected-version guard.',actorAuthority:'Authenticated user invocation; task/project role labels are not execution credentials. Approval authorization is not exposed by this contract.'};
  };
  const read=async(c,job,projectId)=>{
    const result=await invoke(c,job,'read-project-tracker',{...(projectId?{projectId}:{}),includeTasks:true,limit:100});
    projection(result.output);
    if(projectId && (!Array.isArray(result.output.projects)||!Array.isArray(result.output.tasks)||result.output.projects.some(p=>p.task_count!=null&&p.task_count!==result.output.tasks.filter(t=>t.project_id===p.project_id).length)))throw problem('PROJECT_SCOPED_READ_INCOMPLETE',409);
    return result;
  };
  const snapshot=async(c,job)=>{
    const [reading,catalogResult,writer] = await Promise.all([read(c,job),remote(c,'/workspace/circuits'),authority(c,job).catch(e=>({unavailable:e.message,detail:e.detail}))]);
    const view=projection(reading.output);
    const value=freeze({id:randomUUID(),document:reading.output,view,authority:writer,catalog:catalogResult.capabilities || [],
      source:{kind:'live',reader:'read-project-tracker',runId:reading.runId,readAt:new Date(now()).toISOString(),endpoint:c.endpoint,projectionDigest:hash(reading.output),basisMeaning:'Digest of the returned inspection content, not an estate revision or atomic version token.'}});
    snapshots.set(value.id,{value,scope:scope(c),at:now()});trim(snapshots);return value;
  };
  const getSnapshot=(id,c)=>{const entry=snapshots.get(id);if(!entry || entry.scope!==scope(c) || now()-entry.at>30*60000) throw problem('PROJECT_BASIS_EXPIRED',409);return entry.value;};
  const enqueue=(c,kind,fn)=>{
    const job={id:randomUUID(),kind,state:'working',runs:[],startedAt:new Date(now()).toISOString(),scope:scope(c)};jobs.set(job.id,job);trim(jobs);
    void Promise.resolve().then(()=>fn(job)).then(result=>Object.assign(job,{state:'completed',result}),e=>Object.assign(job,{state:'failed',error:e.message,status:e.status||502,detail:e.detail}));
    return {status:202,body:{jobId:job.id,state:job.state}};
  };
  const patch=(values,map,base,entity,diff)=>{
    if(!values || typeof values!=='object' || Array.isArray(values)) throw problem('PROJECT_TYPED_FIELDS_REQUIRED');
    const result={};
    for(const [key,value] of Object.entries(values)) {
      if(!Object.hasOwn(map,key) || ['projectId','projectTaskId'].includes(key)) throw problem('PROJECT_FIELD_NOT_EDITABLE',422,{field:key});
      if(typeof value!=='string' || !value.trim()) throw problem('PROJECT_CLEAR_UNSUPPORTED',422,{field:key,detail:'The current upsert writer does not define field removal.'});
      if((base?.[map[key]]??null)!==value) {result[key]=value;diff.push({entity,kind:map===projectFields?'project':'task',field:key,before:base?.[map[key]]??null,after:value});}
    }
    return result;
  };
  const prepare=(c,body)=>{
    const base=getSnapshot(body.snapshotId,c);
    if(!base.view.complete) throw problem('PROJECT_BASIS_PARTIAL',409);
    if(base.authority.unavailable) throw problem('PROJECT_WRITER_AUTHORITY_UNAVAILABLE',409);
    if(!['project.create','project.update','task.create','task.update'].includes(body.intent)) throw problem('PROJECT_INTENT_UNSUPPORTED');
    if(typeof body.projectId!=='string' || !body.projectId.trim()) throw problem('PROJECT_ID_REQUIRED');
    const original=base.view.projects.find(p=>p.project_id===body.projectId),creating=body.intent==='project.create';
    if(creating ? !!original : !original) throw problem(creating?'PROJECT_ALREADY_EXISTS':'PROJECT_NOT_IN_BASIS',409);
    const diff=[];
    const project={projectId:body.projectId,...patch(body.projectChanges || {},projectFields,original,body.projectId,diff)};
    if(project.status && !['ACTIVE','BLOCKED','COMPLETED','RETIRED'].includes(project.status)) throw problem('PROJECT_STATUS_INVALID');
    if(project.capabilityId && !base.catalog.some(x=>x.capabilityId===project.capabilityId)) throw problem('PROJECT_CAPABILITY_UNRESOLVED');
    if(creating && !project.displayName) throw problem('PROJECT_DISPLAY_NAME_REQUIRED');
    if(body.tasks!==undefined && !Array.isArray(body.tasks))throw problem('TASK_LIST_REQUIRED');
    const seen=new Set();
    const tasks=(body.tasks || []).map(t=>{
      if(typeof t.projectTaskId!=='string' || !t.projectTaskId || seen.has(t.projectTaskId)) throw problem('TASK_ID_INVALID');seen.add(t.projectTaskId);
      const current=base.view.tasks.find(x=>x.project_task_id===t.projectTaskId);
      if(current && current.project_id!==body.projectId) throw problem('TASK_PROJECT_MISMATCH',409);
      if((creating || body.intent==='task.create') && current) throw problem('TASK_ALREADY_EXISTS',409);
      if(body.intent==='task.update' && !current) throw problem('TASK_NOT_IN_BASIS',409);
      const changes=patch(t.changes,taskFields,current,t.projectTaskId,diff);
      if(changes.status && !['OPEN','IN_PROGRESS','BLOCKED','DONE'].includes(changes.status)) throw problem('TASK_STATUS_INVALID');
      if(changes.completionDisposition && !['SATISFIED','DEFERRED','BLOCKED','NEEDS_CORRECTION','SUPERSEDED'].includes(changes.completionDisposition)) throw problem('TASK_DISPOSITION_INVALID');
      // The installed writer accepts evidence text but has no evaluation resolver.
      // Preserve existing DONE rows; do not add an unverified closure workflow.
      if(changes.status==='DONE' && current?.project_task_status!=='DONE') throw problem('TASK_CLOSURE_EVALUATION_AUTHORITY_UNAVAILABLE',409,{detail:'The writer cannot independently validate an evaluation receipt. A green run cannot close this task.'});
      if(changes.completionDisposition==='DEFERRED' && !(changes.md || current?.project_task_md)) throw problem('TASK_DEFERRAL_REASON_REQUIRED');
      if(!current && !changes.description) throw problem('TASK_DESCRIPTION_REQUIRED');
      return {projectTaskId:t.projectTaskId,...changes};
    });
    if(body.intent.startsWith('task.') && (tasks.length!==1 || Object.keys(project).length!==1)) throw problem('TASK_INTENT_SCOPE_INVALID');
    if(!creating && !diff.length) throw problem('PROJECT_NO_CHANGES');
    if(project.status==='COMPLETED') {
      const open=base.view.tasks.filter(t=>t.project_id===body.projectId && t.project_task_status!=='DONE');
      if(creating || open.some(t=>!['DEFERRED','SUPERSEDED'].includes(t.completion_disposition) || t.deferral_unattributed!==false)) throw problem('PROJECT_COMPLETION_SCOPE_UNRESOLVED',409);
      if(!(project.completionEvidenceRef || original?.completion_evidence_ref)) throw problem('PROJECT_COMPLETION_EVIDENCE_REQUIRED');
    }
    const payload={contractId:'project-tracking-change.v1',project,tasks,verificationCapabilityId:'read-project-tracker',preflight:{input:{projectId:body.projectId,includeTasks:true},expected:{disposition:'terminated'}},route:{resolvedDisposition:'terminated'}};
    const errors=validateSchema(payload,base.authority.schema);if(errors.length)throw problem('PROJECT_DECLARED_CONTRACT_INVALID',422,errors);
    const review=freeze({id:randomUUID(),intent:body.intent,projectId:body.projectId,snapshotId:base.id,baseDigest:hash(scopedBasis(base.document,body.projectId)),authorityDigest:base.authority.digest,
      diff,payload,envelope:{contractId:'declared-change.v1',changeKind:'project-tracking',payload},concurrency:base.authority.concurrency,actorAuthority:base.authority.actorAuthority,
      validation:'Matched the currently read payload schema. Runtime admission and actor authorization remain authoritative.',createdAt:new Date(now()).toISOString()});
    reviews.set(review.id,{value:review,scope:scope(c),state:'prepared',at:now()});trim(reviews);return review;
  };
  const receiptIn=output=>{
    const found=[];const walk=v=>{if(!v || typeof v!=='object')return;if(v.contractId==='declared-change-receipt.v1')found.push(v);else Object.values(v).forEach(walk);};walk(output);
    if(found.length!==1 || found[0].changeKind!=='project-tracking')throw problem('PROJECT_WRITE_RECEIPT_UNAVAILABLE',502,{output});return found[0];
  };
  const submit=(c,body)=>{
    const entry=reviews.get(body.reviewId);
    if(!entry || entry.scope!==scope(c) || now()-entry.at>15*60000) throw problem('PROJECT_REVIEW_EXPIRED',409);
    if(entry.jobId) return {status:202,body:{jobId:entry.jobId,state:entry.state}};
    if(body.acceptWriterLimitations!==true) throw problem('PROJECT_WRITER_LIMITATIONS_NOT_ACKNOWLEDGED');
    const review=entry.value;
    const operation=enqueue(c,'project-write',async job=>{
      entry.state='checking';
      const [fresh,writer]=await Promise.all([read(c,job,review.projectId),authority(c,job)]);
      if(hash(scopedBasis(fresh.output,review.projectId))!==review.baseDigest) throw problem('PROJECT_STALE_BASIS',409,{reviewId:review.id,detail:'The project changed after review. Refresh and review the draft again.'});
      if(writer.digest!==review.authorityDigest)throw problem('PROJECT_AUTHORITY_CHANGED',409);
      entry.state='submitted';
      const written=await invoke(c,job,'apply-declared-change',review.envelope,review.id);
      const receipt=receiptIn(written.output);job.receipt=receipt;job.writeRunId=written.runId;
      if(receipt.mode!=='install' || receipt.disposition!=='COMMITTED' || !receipt.authorityDigest || !receipt.parametersDigest) throw problem('PROJECT_WRITE_NOT_COMMITTED',409,{receipt});
      const after=await read(c,job,review.projectId),mismatches=[];
      for(const change of review.diff) {
        const isProject=change.kind==='project',map=isProject?projectFields:taskFields;
        const row=isProject?after.output.projects?.find(p=>p.project_id===review.projectId):after.output.tasks?.find(t=>t.project_task_id===change.entity && t.project_id===review.projectId);
        if(!row || row[map[change.field]]!==change.after)mismatches.push({...change,observed:row?.[map[change.field]]??null});
      }
      if(!after.output.projects?.some(p=>p.project_id===review.projectId)) mismatches.push({entity:review.projectId,observed:'missing'});
      if(mismatches.length)throw problem('PROJECT_READBACK_MISMATCH',409,{receipt,writeRunId:written.runId,readbackRunId:after.runId,mismatches});
      entry.state='verified';return {disposition:'COMMITTED_AND_READ_BACK',review,receipt,writeRunId:written.runId,readbackRunId:after.runId,readback:after.output};
    });entry.jobId=operation.body.jobId;return operation;
  };
  return {async handle(method,url,body) {
    if(!url.pathname.startsWith('/api/desktop/projects'))return null;
    const c=getConnection();
    if(method==='POST' && url.pathname==='/api/desktop/projects/read') {
      if (c.sessionApi === 'declared') throw problem('PROJECT_READ_NOT_DECLARED', 501);
      return enqueue(c,'project-read',job=>snapshot(c,job));
    }
    if(method==='GET' && /^\/api\/desktop\/projects\/jobs\/[a-f0-9-]+$/.test(url.pathname)) {
      const job=jobs.get(url.pathname.split('/').at(-1));if(!job || job.scope!==scope(c))throw problem('PROJECT_JOB_NOT_FOUND',404);
      const {scope:_,...publicJob}=job;return {status:200,body:publicJob};
    }
    if(method==='POST' && url.pathname==='/api/desktop/projects/review') return {status:200,body:prepare(c,body)};
    if(method==='POST' && url.pathname==='/api/desktop/projects/submit') return submit(c,body);
    if(method==='POST' && url.pathname==='/api/desktop/projects/resolve-run') {
      if(!uuid.test(body.runRef || '')) return {status:200,body:{resolved:false,runRef:body.runRef,reason:'The current API exposes run UUID reads, but no read-only resolver for this reference. No run was started.'}};
      const run=await remote(c,'/workspace/runs/'+encodeURIComponent(body.runRef));
      if(!run.capability?.subject) throw problem('PROJECT_RUN_CAPABILITY_UNAVAILABLE',409);
      return {status:200,body:{resolved:true,run}};
    }
    if(method==='POST' && url.pathname==='/api/desktop/projects/attempt') {
      const base=getSnapshot(body.snapshotId,c),task=base.view.tasks.find(t=>t.project_task_id===body.taskId);
      if(!task || !String(task.capability_ref || '').split(';').map(x=>x.trim()).includes(body.capabilityId))throw problem('TASK_CAPABILITY_NOT_DECLARED');
      const catalog=await remote(c,'/workspace/circuits');if(!catalog.capabilities?.some(x=>x.capabilityId===body.capabilityId))throw problem('TASK_CAPABILITY_UNRESOLVED');
      if(!body.idempotencyKey || typeof body.idempotencyKey!=='string')throw problem('TASK_ADMISSION_KEY_REQUIRED');
      const payload={object:'capability',operation:'observe',subject:body.capabilityId,input:body.input};
      const key=scope(c)+':'+body.idempotencyKey,existing=attempts.get(key),fingerprint=hash(payload);
      if(existing && existing.fingerprint!==fingerprint)throw problem('TASK_ADMISSION_KEY_CONFLICT',409);
      if(existing?.uncertain)throw problem('TASK_ADMISSION_OUTCOME_UNKNOWN',409,{idempotencyKey:body.idempotencyKey,detail:'Inspect the original admission; this desktop will not submit it again.'});
      if(!existing){
        const entry={fingerprint,state:'working'};
        entry.promise=remote(c,'/workspace/runs',payload,body.idempotencyKey).then(run=>{entry.state='completed';return run;},e=>{entry.state='failed';entry.uncertain=true;throw e;});
        attempts.set(key,entry);trim(attempts);
      }
      const run=await attempts.get(key).promise;
      if(!uuid.test(run.runId || ''))throw problem('PROJECT_ADMISSION_ID_MISSING',502);
      return {status:202,body:{run,taskId:task.project_task_id,relationship:'desktop-session attempt; not persisted as task evidence',taskStatusChanged:false}};
    }
    throw problem('PROJECT_OPERATION_UNAVAILABLE',404);
  }};
}
