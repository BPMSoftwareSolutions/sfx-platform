import {projection,projectFields,taskFields,statuses,evidence,dependencies,dependents,findings,resolveCapabilities} from './project-model.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const box=(...children)=>{const n=el('div');n.append(...children.filter(Boolean));return n;};
const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const tag=(value)=>el('span',value ?? 'Not established','pm-tag '+String(value||'').toLowerCase());
const text=value=>value===null||value===undefined||value===''?'Not supplied':typeof value==='object'?JSON.stringify(value,null,2):String(value);
const field=(label,value)=>{const n=el('div',undefined,'pm-field');n.append(el('dt',label),el('dd',text(value)));return n;};
const panel=(title,...children)=>{const n=el('section',undefined,'panel');if(title)n.append(el('h2',title));n.append(...children.filter(Boolean));return n;};
const raw=(title,value)=>{const d=el('details');d.append(el('summary',title),el('pre',text(value)));return d;};
const labels={projectId:'Project ID',displayName:'Project name',capabilityId:'Project capability',planMd:'Plan / context',status:'Workflow status',projectSponsor:'Human sponsor',assignedActor:'Assigned actor',actorRole:'Actor role',goal:'Goal',benefit:'Benefit',agentUserStory:'Actor user story',acceptanceCriteria:'Acceptance criteria',completionEvidenceRef:'Completion evidence reference',projectTaskId:'Task ID',description:'Description',md:'Context / decision and attribution',requiredOutcome:'Required outcome',capabilityRef:'Capability reference(s)',dependencyRefs:'Declared dependency task IDs',executionEvidenceRef:'Execution evidence reference',completionDisposition:'Completion disposition'};
// The Projects workspace, the same in both apps. carrier(method, value) opens and saves the person's files as the app
// does (importProjects, exportDraft); service(route, body) → { status, value } answers the project routes (/read, /jobs/{id},
// /review, /submit, /resolve-run, /attempt) as the app answers them.
export function createProjects({root,carrier,service,openCircuit,projectReadAvailable = () => true,screen = 'portfolio'}) {
  const s={snapshot:null,screen,projectId:null,taskId:null,mode:'board',search:'',filter:'ALL',started:false,busy:false,error:null,jobs:[],attempts:[],attemptDrafts:{},draft:null,review:null,receipt:null,generation:0,needsRead:false};
  const view=()=>s.snapshot?.view;
  const currentProject=()=>view()?.projects.find(p=>p.project_id===s.projectId);
  const currentTask=()=>view()?.tasks.find(t=>t.project_task_id===s.taskId);
  const native=async(...args)=>{const generation=s.generation;const result=await carrier(...args);if(generation!==s.generation)throw new Error('PROJECT_SESSION_CHANGED');return result;};
  const api=async(route,body)=>{const generation=s.generation;const {status,value:v}=await service(route,body);if(generation!==s.generation)throw new Error('PROJECT_SESSION_CHANGED');if(status===401)throw new Error('Sign in to access this workspace. Open Workspace to sign in or select your service.');if(status===403)throw new Error('Workspace access denied. Contact your workspace administrator for project permissions.');if(status<200||status>299)throw Object.assign(new Error(v?.error || 'PROJECT_SERVICE_FAILED'),{detail:v?.detail});return v;};
  const act=async fn=>{const generation=s.generation;s.error=null;try{await fn();}catch(e){if(generation===s.generation)s.error={message:e.message,detail:e.detail};}if(generation===s.generation)render();};
  const go=(screen,projectId=s.projectId,taskId=null)=>{s.screen=screen;s.projectId=projectId;s.taskId=taskId;s.error=null;render();};
  const projectLink=p=>button(p.project_display_name || p.project_id,()=>go('project',p.project_id),'pm-link');
  const taskLink=t=>button(t.project_task_id,()=>go('task',t.project_id,t.project_task_id),'pm-link');
  const openRun=async ref=>{
    const resolved=await api('/resolve-run',{runRef:ref});
    if(!resolved.resolved)throw Object.assign(new Error('RUN_REFERENCE_NOT_RESOLVED'),{detail:resolved.reason});
    openCircuit({capability:resolved.run.capability.subject,run:resolved.run.runId,label:currentTask()?.project_task_id || 'Project evidence'});
  };
  async function job(admitted) {
    const generation=s.generation;
    for(;;) {
      const j=await api('/jobs/'+admitted.jobId);if(generation!==s.generation)throw new Error('PROJECT_SESSION_CHANGED');
      const i=s.jobs.findIndex(x=>x.id===j.id);if(i<0)s.jobs.unshift(j);else s.jobs[i]=j;
      updateOperation();
      if(j.state==='completed')return j.result;
      if(j.state==='failed')throw Object.assign(new Error(j.error),{detail:j.detail});
      await new Promise(r=>setTimeout(r,400));
    }
  }
  function updateOperation() {
    const area=root.querySelector('#pm-operation');if(!area)return;area.replaceChildren();
    const j=s.jobs[0];if(!j || s.needsRead)return;
    area.append(el('span',`${j.kind} · ${j.state}`));
    for(const run of j.runs.filter(r=>r.runId)) area.append(button(`${run.capability} · ${run.state}`,()=>act(()=>openRun(run.runId)),'pm-link'));
  }
  async function refresh() {
    if (!projectReadAvailable()) throw new Error('This API has not published the project tracker read.');
    if(s.busy)return;const generation=s.generation;s.busy=true;render();
    try{const snapshot=await job(await api('/read',{}));if(generation===s.generation){s.snapshot=snapshot;s.snapshot.view=projection(snapshot.document);s.needsRead=false;}}
    finally{if(generation===s.generation)s.busy=false;}
  }
  function header(title,subtitle,actions=[]) {
    const n=el('div',undefined,'pm-pagebar');const left=box(el('span','ESTATE PROJECTS','eyebrow'),el('h1',title),el('p',subtitle));
    const a=el('div',undefined,'pm-actions');a.append(...actions);n.append(left,a);return n;
  }
  function sourceBar() {
    if(!s.snapshot)return el('p','Connect to read the estate, or open a supplied tracker snapshot.');
    const src=s.snapshot.source;return box(el('p',`${src.kind==='live'?'Live estate read':'Imported snapshot · imported'} · ${new Date(src.readAt || src.importedAt).toLocaleString()}${src.name?' · '+src.name:''}`,'pm-source'),raw('Read provenance',{...src,coverage:view().gaps,sourceSummary:view().sourceSummary}));
  }
  function metrics(tasks,projects) {
    const n=el('div',undefined,'pm-metrics');for(const [label,value] of [['Projects',projects],['Tasks',tasks.length],['Marked done',tasks.filter(t=>t.project_task_status==='DONE').length],['Blocked',tasks.filter(t=>t.project_task_status==='BLOCKED').length]]) {const c=el('div',undefined,'pm-metric');c.append(el('strong',String(value)),el('span',label));n.append(c);}return n;
  }
  function distribution(tasks) {
    const bar=el('div',undefined,'pm-distribution'),legend=el('div',undefined,'pm-legend');
    for(const status of statuses){const count=tasks.filter(t=>t.project_task_status===status).length;const segment=el('span',undefined,status.toLowerCase());segment.style.flexGrow=count;segment.title=`${status}: ${count}`;bar.append(segment);legend.append(el('span',`${status.replaceAll('_',' ')} ${count}`,status.toLowerCase()));}
    return panel('Task status distribution',bar,legend,el('p','Progress counts recorded workflow status. Runtime outcomes, acceptance and approvals are separate.'));
  }
  function projectTable(projects) {
    const table=el('table',undefined,'pm-table');const head=el('tr');for(const h of ['Project','Tasks done','Recorded status','Scope / evidence'])head.append(el('th',h));table.append(head);
    for(const p of projects){const ts=view().tasks.filter(t=>t.project_id===p.project_id),tr=el('tr'),name=el('td'),state=el('td');name.append(projectLink(p),el('small',p.project_id));state.append(tag(p.project_status));tr.append(name,el('td',`${ts.filter(t=>t.project_task_status==='DONE').length} / ${ts.length}`),state,el('td',`${ts.filter(t=>t.completion_disposition==='DEFERRED').length} deferred · ${ts.filter(t=>t.execution_evidence_ref).length} evidence references`));table.append(tr);}return table;
  }
  function portfolio() {
    const p=view().projects.filter(p=>(p.project_display_name+' '+p.project_id).toLowerCase().includes(s.search.toLowerCase()));
    const aside=panel('Needs attention',el('p','Findings are derived from the selected projection. They are not persisted issue records.'));
    for(const project of p.filter(p=>p.project_status==='COMPLETED')) {const deferred=view().tasks.filter(t=>t.project_id===project.project_id && t.completion_disposition==='DEFERRED');aside.append(panel('Completion scope',projectLink(project),el('p',`${deferred.length} deferred task(s). Review disposition, attribution and available approval evidence.`),button('Review completion',()=>go('completion',project.project_id),'pm-link')));}
    aside.append(panel('Approval evidence',el('p','Unavailable dates mean this reading does not establish approval history.'),button('Open findings',()=>go('issues'),'pm-link')));
    const content=box(header('Projects','Intent, work and evidence in the same workspace.',[button('+ New project',()=>editProject(null),'primary')]),metrics(view().tasks,view().projects.length),distribution(view().tasks),panel('',projectTable(p)),sourceBar());
    const grid=el('div',undefined,'pm-overview');grid.append(content,aside);return grid;
  }
  function tabs(project) {const n=el('div',undefined,'pm-tabs');for(const [id,label] of [['project','Overview'],['tasks','Tasks & blockers'],['plan','Plan'],['completion','Completion review'],['project-evidence','Evidence']]) {const b=button(label,()=>go(id,project.project_id));if(s.screen===id)b.classList.add('active');n.append(b);}return n;}
  function projectPage() {
    const p=currentProject();if(!p)return el('p','This project is outside the current projection.');const tasks=view().tasks.filter(t=>t.project_id===p.project_id);
    const top=header(p.project_display_name || p.project_id,p.project_id,[tag(p.project_status),button('Edit project',()=>editProject(p))]);
    if(s.screen==='tasks')return box(top,tabs(p),taskBoard(tasks));
    if(s.screen==='plan')return box(top,tabs(p),panel('Recorded plan',el('pre',text(p.project_plan_md))),panel('Intent and acceptance',field('Actor user story',p.agent_user_story),field('Acceptance criteria',p.acceptance_criteria)));
    if(s.screen==='completion')return box(top,tabs(p),completion(p,tasks));
    if(s.screen==='project-evidence')return box(top,tabs(p),panel('Project completion evidence',el('p',text(p.completion_evidence_ref)),el('p','Document and commit references establish provenance. They do not independently establish task runtime acceptance.')), ...tasks.filter(t=>t.execution_evidence_ref).map(t=>panel(t.project_task_id,taskLink(t),raw('Recorded evidence',evidence(t.execution_evidence_ref).value))));
    return box(top,tabs(p),metrics(tasks,1),panel('Goal',el('p',text(p.goal)),field('Benefit',p.benefit)),boxColumns(panel('Responsibility',field('Human sponsor',p.project_sponsor),field('Project assigned actor',p.project_assigned_actor),field('Semantic actor role',p.actor_role),field('Created by',p.created_by)),panel('Readiness',field('Acceptance criteria',p.acceptance_criteria),field('Plan approval date',p.project_plan_approval_date),field('Completion approval date',p.project_completion_approval_date),el('p','A semantic actor role does not require a separate deployed agent.'))),distribution(tasks),sourceBar());
  }
  function boxColumns(...children){const n=el('div',undefined,'pm-columns');n.append(...children);return n;}
  function taskBoard(tasks) {
    const controls=el('div',undefined,'pm-actions');controls.append(button('Board',()=>{s.mode='board';render();}),button('List',()=>{s.mode='list';render();}));
    if(currentProject())controls.append(button('+ Add task',()=>editTask(null),'primary'));
    const filter=el('select');filter.setAttribute('aria-label','Filter task status');for(const v of ['ALL',...statuses])filter.append(new Option(v,v));filter.value=s.filter;filter.onchange=()=>{s.filter=filter.value;render();};controls.append(filter);
    tasks=tasks.filter(t=>(s.filter==='ALL'||t.project_task_status===s.filter)&&(t.project_task_id+' '+t.project_task_description+' '+(t.task_assigned_actor||'')).toLowerCase().includes(s.search.toLowerCase()));
    if(s.mode==='list') {const table=el('table',undefined,'pm-table');for(const t of tasks){const row=el('tr'),name=el('td'),st=el('td');name.append(taskLink(t),el('p',t.project_task_description));st.append(tag(t.project_task_status),tag(t.completion_disposition));row.append(name,st,el('td',text(t.task_assigned_actor)),el('td',String(dependencies(t,view()).length)+' dependencies'));table.append(row);}return box(controls,table);}
    const board=el('div',undefined,'pm-board');for(const status of statuses){const ts=tasks.filter(t=>t.project_task_status===status),column=el('section',undefined,'pm-lane');column.append(el('h3',status.replaceAll('_',' ')+' '+ts.length));for(const t of ts){const card=el('article',undefined,'pm-task-card');card.append(taskLink(t),button(t.project_task_description || t.project_task_id,()=>go('task',t.project_id,t.project_task_id),'pm-card-title'),tag(t.completion_disposition),el('small',t.task_assigned_actor?`Assigned: ${t.task_assigned_actor}`:t.effective_actor?`Effective role: ${t.effective_actor} (reader)`:'Task actor not supplied'));if(t.dependency_refs)card.append(el('small',dependencies(t,view()).length+' declared dependencies'));column.append(card);}board.append(column);}return box(controls,board);
  }
  function completion(p,tasks) {
    const open=tasks.filter(t=>t.project_task_status!=='DONE');
    return box(panel('Recorded completion',tag(p.project_status),field('Reader completion reconciliation',p.completion_reconciled),field('Completion evidence reference',p.completion_evidence_ref),field('Plan approval date',p.project_plan_approval_date),field('Completion approval date',p.project_completion_approval_date),el('p','Workflow state, scope disposition, runtime result, acceptance evaluation and owner approval remain distinct.')),panel('Open scope',...open.map(t=>panel('',taskLink(t),tag(t.project_task_status),tag(t.completion_disposition),field('Deferral unattributed (reader)',t.deferral_unattributed),field('Recorded scope decision / context',t.project_task_md),raw('Supporting evidence',evidence(t.execution_evidence_ref).value)))),button('Review project changes',()=>editProject(p)),el('p','Owner approval commands and independent evaluation-receipt verification are unavailable in the current desktop authority contract. Approval dates are read-only.'));
  }
  function taskPage() {
    const t=currentTask(),p=currentProject();if(!t)return el('p','Task not available in this projection.');
    const deps=dependencies(t,view()),impact=dependents(t,view()),ev=evidence(t.execution_evidence_ref),resolved=resolveCapabilities(t,s.snapshot.catalog || []);
    const authorityPanel=panel('Execution readiness',...resolved.map(r=>box(field('Declared reference',r.ref),r.capability?button('Inspect '+r.ref,()=>openCircuit({capability:r.ref,label:t.project_task_id})):el('p','Unresolved as an executable capability in the current catalog.','warning'))),field('Assigned task actor',t.task_assigned_actor),field('Effective actor from reader',t.effective_actor),field('Project role',p?.project_assigned_actor),el('p','Responsibility is separate from the authenticated execution identity.'));
    const contract=panel('Task execution contract',field('Required outcome',t.required_outcome),field('Completion disposition',t.completion_disposition),field('Project acceptance criteria',p?.acceptance_criteria),field('Independent task evaluation',null));
    const relationships=panel('Dependencies and impact',...deps.map(d=>box(tag('DECLARED'),d.task?taskLink(d.task):el('p',d.id+' · unavailable in this projection'),d.task?tag(d.task.project_task_status):null)),...impact.map(x=>box(el('span','Required by '),taskLink(x))));
    if(!deps.length && !impact.length)relationships.append(el('p','No declared task dependency references were supplied.'));
    const attempt=panel('Attempts and live circuits',el('p','Opening a retained run does not submit another run. A task-linked attempt does not automatically update task status or evidence.'));
    if(ev.kind==='execution' && ev.value.runRef)attempt.append(field('Recorded run reference',ev.value.runRef),button('Resolve recorded run',()=>act(()=>openRun(ev.value.runRef))));
    for(const a of s.attempts.filter(a=>a.taskId===t.project_task_id))attempt.append(button(`Open ${a.run.runId}`,()=>act(()=>openRun(a.run.runId))),tag(a.relationship));
    const runnable=resolved.filter(r=>r.capability);if(runnable.length && s.snapshot.source.kind==='live') {
      const d=s.attemptDrafts[t.project_task_id] ||= {input:'{}',capability:runnable[0].ref,key:crypto.randomUUID()};
      const form=el('form'),select=el('select'),input=el('textarea');select.setAttribute('aria-label','Task capability');runnable.forEach(r=>select.append(new Option(r.ref,r.ref)));select.value=d.capability;input.setAttribute('aria-label','Task invocation JSON');input.value=d.input;
      input.oninput=()=>d.input=input.value;select.onchange=()=>d.capability=select.value;
      const submit=el('button','Run task attempt','primary');submit.type='submit';form.append(el('label','Declared capability'),select,el('label','Input JSON (validated by the owning capability)'),input,submit);
      form.onsubmit=e=>{e.preventDefault();submit.disabled=true;void act(async()=>{try{const parsed=JSON.parse(d.input),fingerprint=JSON.stringify([d.capability,parsed]);if(d.fingerprint && d.fingerprint!==fingerprint)d.key=crypto.randomUUID();d.fingerprint=fingerprint;const generation=s.generation;const result=await api('/attempt',{snapshotId:s.snapshot.id,taskId:t.project_task_id,capabilityId:d.capability,input:parsed,idempotencyKey:d.key});if(generation!==s.generation)return;s.attempts.unshift(result);openCircuit({capability:d.capability,run:result.run.runId,label:t.project_task_id});d.key=crypto.randomUUID();d.fingerprint=null;}finally{submit.disabled=false;}});};attempt.append(form);
    } else attempt.append(el('p','Run is unavailable until a declared reference resolves to a current capability and a live source is selected.'));
    return box(header(t.project_task_id,t.project_task_description,[tag(t.project_task_status),button('Edit task',()=>editTask(t))]),button('← '+(p?.project_display_name || t.project_id),()=>go('tasks',t.project_id),'pm-link'),boxColumns(contract,authorityPanel),relationships,panel('Recorded context',el('pre',text(t.project_task_md))),attempt,panel('Evidence inspection',tag(ev.kind),raw('Exact recorded evidence',ev.value),ev.kind==='execution'?box(field('Recorded runtime disposition',ev.value.disposition),field('Recorded result and limits',ev.value.resultState),field('Executed by',ev.value.executedBy),field('Evaluation reference',ev.value.evaluationRef),raw('Tracker write receipt references',ev.value.trackerWriteReceipt)):null),raw('Exact source task row',t));
  }
  function issuesPage(){
    const fs=findings(view()).filter(f=>!s.search || (f.title+' '+f.task.project_task_id+' '+f.detail).toLowerCase().includes(s.search.toLowerCase()));
    const selected=fs.find(f=>f.id===s.findingId);
    if(selected)return box(header(selected.title,'Derived finding · '+selected.task.project_task_id),button('← Findings',()=>{s.findingId=null;render();},'pm-link'),panel('Source and impact',el('p',selected.detail),taskLink(selected.task),field('Persistence',selected.persistence),...dependents(selected.task,view()).map(t=>box(el('span','Declared dependent: '),taskLink(t)))),panel('Available evidence',raw('Task evidence',evidence(selected.task.execution_evidence_ref).value),el('pre',text(selected.task.project_task_md))),button('Review source task change',()=>{s.projectId=selected.task.project_id;editTask(selected.task);}),el('p','Issue creation, assignment and disposition need an issue authority. Editing the source task uses the existing project-tracking writer.'));
    return box(header('Issues & findings','Derived from task state, references and evidence. No persisted issue count is asserted.'),...fs.map(f=>panel('',button(f.title,()=>{s.findingId=f.id;render();},'pm-link'),taskLink(f.task),el('p',f.detail),tag('DERIVED'))));
  }
  function inputField(form,key,value,update,{identity=false,task=false}={}) {
    const label=el('label',labels[key] || key);let input;
    const choices=key==='status'?(task?statuses:['ACTIVE','BLOCKED','COMPLETED','RETIRED']):key==='completionDisposition'?['','SATISFIED','DEFERRED','BLOCKED','NEEDS_CORRECTION','SUPERSEDED']:null;
    if(choices){input=el('select');choices.forEach(v=>input.append(new Option(v||'Not supplied',v)));}
    else input=el(['planMd','goal','benefit','agentUserStory','acceptanceCriteria','completionEvidenceRef','description','md','requiredOutcome','executionEvidenceRef','dependencyRefs'].includes(key)?'textarea':'input');
    input.value=value??'';input.name=key;input.setAttribute('aria-label',labels[key] || key);input.dataset.pmField=key;input.readOnly=identity;input.oninput=()=>update(input.value);label.append(input);form.append(label);return input;
  }
  function editProject(p) {
    s.draft={intent:p?'project.update':'project.create',snapshotId:s.snapshot?.id,basis:s.snapshot?.document,projectId:p?.project_id || '',projectChanges:Object.fromEntries(Object.entries(projectFields).filter(([k])=>k!=='projectId').map(([k,v])=>[k,p?.[v]??''])),tasks:[]};
    s.screen='edit-project';render();
  }
  function editTask(t) {
    s.taskId=t?.project_task_id || null;s.draft={intent:t?'task.update':'task.create',snapshotId:s.snapshot?.id,basis:s.snapshot?.document,projectId:s.projectId,projectChanges:{},tasks:[{projectTaskId:t?.project_task_id || '',changes:Object.fromEntries(Object.entries(taskFields).filter(([k])=>k!=='projectTaskId').map(([k,v])=>[k,t?.[v]??'']))}]};
    s.screen='edit-task';render();
  }
  function draftCommand() {
    const d=structuredClone(s.draft);
    // Untouched absent fields are omitted; clearing an existing value is sent so
    // the writer adapter can explicitly refuse an unsupported clear.
    const p=d.basis?.projects.find(p=>p.project_id===d.projectId);
    for(const [k,v] of Object.entries(d.projectChanges))if(v===(p?.[projectFields[k]]??''))delete d.projectChanges[k];
    for(const t of d.tasks){const original=d.basis?.tasks.find(x=>x.project_task_id===t.projectTaskId);for(const [k,v] of Object.entries(t.changes))if(v===(original?.[taskFields[k]]??''))delete t.changes[k];}
    delete d.basis;
    return d;
  }
  function rebaseDraft(){
    const command=draftCommand(),d=s.draft,p=view().projects.find(p=>p.project_id===d.projectId);
    if(!d.intent.startsWith('task.'))d.projectChanges={...Object.fromEntries(Object.entries(projectFields).filter(([k])=>k!=='projectId').map(([k,v])=>[k,p?.[v]??''])),...command.projectChanges};
    d.tasks=command.tasks.map(t=>{const current=view().tasks.find(x=>x.project_task_id===t.projectTaskId);return {...t,changes:{...Object.fromEntries(Object.entries(taskFields).filter(([k])=>k!=='projectTaskId').map(([k,v])=>[k,current?.[v]??''])),...t.changes}};});
    d.snapshotId=s.snapshot.id;d.basis=s.snapshot.document;s.review=null;render();
  }
  function editor() {
    const d=s.draft,task=s.screen==='edit-task',form=el('form',undefined,'pm-edit-form');
    if(!task) {
      inputField(form,'projectId',d.projectId,v=>d.projectId=v,{identity:d.intent!=='project.create'});
      for(const key of Object.keys(projectFields).filter(k=>k!=='projectId'))inputField(form,key,d.projectChanges[key],v=>d.projectChanges[key]=v);
      if(d.intent==='project.create') {
        form.append(el('h2','Initial tasks'));
        d.tasks.forEach((t,i)=>{const p=panel('Task '+(i+1));inputField(p,'projectTaskId',t.projectTaskId,v=>t.projectTaskId=v);for(const key of ['description','requiredOutcome','capabilityRef','assignedActor'])inputField(p,key,t.changes[key],v=>t.changes[key]=v,{task:true});p.append(button('Remove initial task',()=>{d.tasks.splice(i,1);render();}));form.append(p);});
        form.append(button('+ Initial task',()=>{d.tasks.push({projectTaskId:'',changes:{status:'OPEN'}});render();}));
      }
    }else{const t=d.tasks[0];inputField(form,'projectTaskId',t.projectTaskId,v=>t.projectTaskId=v,{identity:d.intent!=='task.create'});for(const key of Object.keys(taskFields).filter(k=>k!=='projectTaskId'))inputField(form,key,t.changes[key],v=>t.changes[key]=v,{task:true});}
    const submit=el('button','Review changes','primary');submit.type='submit';submit.disabled=s.snapshot?.source.kind!=='live'||!!s.snapshot?.authority?.unavailable;
    form.append(submit,button('Export draft…',()=>act(()=>native('exportDraft',{contract:'sidefx.project-change-draft.v1',authority:'local-unadmitted',command:draftCommand(),source:s.snapshot?.source}))),el('p','Approval dates and creation identity are read-only. Task DONE requires evaluation authority that the current write contract does not expose.'));
    form.onsubmit=e=>{e.preventDefault();void act(async()=>{s.review=await api('/review',draftCommand());s.screen='review';});};
    return box(header(task?'Edit task':d.intent==='project.create'?'New project':'Edit project','Changes remain a draft until reviewed, submitted and read back.'),s.snapshot?.source.kind!=='live'?el('p','Read the live estate before preparing a governed write. This imported draft remains exportable.','warning'):d.snapshotId!==s.snapshot.id?panel('A newer reading is available',el('p','Keep your edited fields and compare them with the current reading before reviewing again.'),button('Rebase draft on current reading',rebaseDraft)):null,form);
  }
  function reviewPage() {
    const r=s.review;if(!r)return box(header('Changes & receipts','Review a project or task edit to prepare a typed command.'),...s.jobs.map(j=>panel(j.kind+' · '+j.state,raw('Command observation',j))));
    const changes=panel('Proposed changes');for(const d of r.diff){const row=el('div',undefined,'diff');row.append(el('strong',`${d.entity} · ${labels[d.field] || d.field}`),el('del',text(d.before)),el('ins',d.after));changes.append(row);}
    const approval=el('label'),check=el('input');check.type='checkbox';check.id='pm-accept-limits';approval.append(check,document.createTextNode(' I understand the fresh-read check is not an atomic expected-version guard.'));
    const apply=button('Submit reviewed change',()=>act(async()=>{s.busy=true;apply.disabled=true;try{s.receipt=await job(await api('/submit',{reviewId:r.id,acceptWriterLimitations:check.checked}));s.screen='receipt';}finally{s.busy=false;}}),'primary');apply.disabled=true;check.onchange=()=>apply.disabled=!check.checked;
    return box(header('Review semantic change',`${r.intent} · ${r.projectId}`),changes,panel('Basis and authority',field('Inspection basis digest',r.baseDigest),field('Declared writer authority digest',r.authorityDigest),field('Contract validation',r.validation),field('Concurrency guarantee',r.concurrency),field('Actor authority',r.actorAuthority),el('p','Submission uses apply-declared-change → project-tracking → model.apply_project_document. A COMMITTED receipt and matching semantic readback are both required.')),approval,apply,button('Back to draft',()=>{s.screen=s.draft.intent.startsWith('task.')?'edit-task':'edit-project';render();}),raw('Exact declared command',r.envelope));
  }
  function receiptPage(){return box(header('Command receipt and readback',s.receipt?.disposition || 'No receipt available'),raw('Command evidence',s.receipt),button('Export receipt…',()=>act(()=>native('exportDraft',{contract:'sidefx.project-command-receipt.v1',...s.receipt}))),button('Refresh live projects',()=>act(async()=>{await refresh();s.screen='portfolio';}),'primary'));}
  function render() {
    root.replaceChildren();
    const nav=el('nav',undefined,'pm-nav');nav.setAttribute('aria-label','Project navigation');nav.append(el('h2','Projects'),el('p','Work, scope and evidence'));
    for(const [id,label] of [['portfolio','▦  Portfolio'],['all-tasks','☷  All tasks'],['issues','⚠  Issues & findings'],['review','◇  Changes & receipts'],['snapshot','▤  Snapshot']]) {const b=button(label,()=>go(id,null));if(s.screen===id)b.classList.add('active');nav.append(b);}
    if(view() && !s.needsRead) {nav.append(el('h3','PROJECTS'));for(const p of view().projects)nav.append(projectLink(p));}
    const main=el('div',undefined,'pm-main'),tools=el('div',undefined,'pm-toolbar'),search=el('input');search.placeholder='Search projects, tasks and findings';search.setAttribute('aria-label','Search projects');search.value=s.search;search.onchange=()=>{s.search=search.value;render();};
    const refreshButton=button(s.busy?'Reading…':'Refresh live',()=>act(refresh));refreshButton.disabled=s.busy;
    const importButton=button('Open snapshot…',()=>act(async()=>{const snap=await native('importProjects');if(snap){s.snapshot=snap;s.needsRead=false;s.screen='portfolio';}}));importButton.disabled=s.busy;
    tools.append(search,refreshButton,importButton);
    const operation=el('div',undefined,'pm-operation');operation.id='pm-operation';main.append(tools,operation);
    if(s.error)main.append(panel(s.error.message,el('pre',text(s.error.detail)),el('p','The draft and recorded run references remain available. No automatic submission retry was made.')));
    if(!s.needsRead && view()?.gaps.length)main.append(panel('Partial projection',...view().gaps.map(x=>el('p',x,'warning'))));
    if(s.needsRead)main.append(header('Reopen your projects','Refresh live projects to recheck workspace access.'),panel('Your local draft is retained',el('p','Refresh the live reading before reopening protected project data. Rebase and review your changes before submitting; nothing is retried automatically.')));
    else if(!view())main.append(header('Projects','Read the connected tracker or open the latest supplied export.'),panel('Shared project authority',el('p','Projects, tasks and declared dependencies come from read-project-tracker. Edits use the registered project-tracking writer.')));
    else if(s.screen==='portfolio')main.append(portfolio());
    else if(['project','tasks','plan','completion','project-evidence'].includes(s.screen))main.append(projectPage());
    else if(s.screen==='all-tasks')main.append(header('All tasks','Recorded task actors are preserved; no ownership is inferred from the current user.'),taskBoard(view().tasks));
    else if(s.screen==='task')main.append(taskPage());
    else if(s.screen==='issues')main.append(issuesPage());
    else if(s.screen.startsWith('edit-'))main.append(editor());
    else if(s.screen==='review')main.append(reviewPage());
    else if(s.screen==='receipt')main.append(receiptPage());
    else if(s.screen==='snapshot')main.append(header('Project snapshot','An inspection export is evidence, not write authority.'),sourceBar(),projectTable(view().projects),raw('Current writer disclosure',s.snapshot.authority),button('Export snapshot…',()=>act(()=>native('exportDraft',{contract:'sidefx.project-snapshot.v1',document:s.snapshot.document,source:s.snapshot.source}))),raw('Exact tracker document',s.snapshot.document));
    root.append(nav,main);updateOperation();
  }
  render();return {onShow(){if(!s.started){s.started=true;void act(refresh);}},
    suspend(){s.generation++;s.needsRead=s.snapshot?.source.kind==='live';s.busy=false;s.review=null;if(s.screen==='review')s.screen=s.draft?.intent.startsWith('task.')?'edit-task':'edit-project';s.error=s.snapshot?{message:'Session paused',detail:'Your local draft is retained. Refresh live projects and review changes again before submitting. Check any recorded run before retrying.'}:null;render();},
    reset(){s.generation++;Object.assign(s,{snapshot:null,started:false,review:null,draft:null,receipt:null,jobs:[],attempts:[],attemptDrafts:{},error:null,busy:false,screen:'portfolio',projectId:null,taskId:null,search:'',filter:'ALL',mode:'board',needsRead:false});render();}};
}
