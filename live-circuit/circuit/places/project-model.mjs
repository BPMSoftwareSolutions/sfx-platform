// Inspection projection of the existing project-tracker-result.v1 contract.
// Raw rows remain attached. No status, actor, approval or run is manufactured.
export const projectFields = {
  projectId: 'project_id', displayName: 'project_display_name', capabilityId: 'capability_id', planMd: 'project_plan_md',
  status: 'project_status', projectSponsor: 'project_sponsor', assignedActor: 'project_assigned_actor', actorRole: 'actor_role',
  goal: 'goal', benefit: 'benefit', agentUserStory: 'agent_user_story', acceptanceCriteria: 'acceptance_criteria',
  completionEvidenceRef: 'completion_evidence_ref'
};
export const taskFields = { projectTaskId: 'project_task_id', description: 'project_task_description', md: 'project_task_md',
  status: 'project_task_status', requiredOutcome: 'required_outcome', capabilityRef: 'capability_ref', dependencyRefs: 'dependency_refs',
  executionEvidenceRef: 'execution_evidence_ref', completionDisposition: 'completion_disposition', assignedActor: 'task_assigned_actor' };
export const statuses = ['OPEN', 'IN_PROGRESS', 'BLOCKED', 'DONE'];
export function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k)+':'+stable(value[k])).join(',') + '}';
  return JSON.stringify(value);
}
export async function digest(value) { return 'sha256:' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stable(value))))].map(x => x.toString(16).padStart(2,'0')).join(''); }
export function freeze(value) { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
export function projection(document) {
  if (document?.contractId !== 'project-tracker-result.v1' || !['READ','NO_MATCH'].includes(document.status)) throw new Error('PROJECT_READER_CONTRACT_MISMATCH');
  if ((document.projects != null && !Array.isArray(document.projects)) || (document.tasks != null && !Array.isArray(document.tasks))) throw new Error('PROJECT_ROWS_INVALID');
  const projects = structuredClone(document.projects || []), tasks = structuredClone(document.tasks || []), gaps = [];
  const unique = (rows,key) => { const ids=new Set(); for(const row of rows) { if(typeof row[key] !== 'string' || !row[key] || ids.has(row[key])) throw new Error('PROJECT_IDENTITY_INVALID'); ids.add(row[key]); } return ids; };
  const ids = unique(projects,'project_id'); unique(tasks,'project_task_id');
  if (document.projects == null) gaps.push('Project rows were not supplied.');
  if (document.tasks == null) gaps.push('Task rows were not supplied.');
  if (tasks.some(t => !ids.has(t.project_id))) gaps.push('Some tasks refer to projects outside this projection.');
  if (Number.isInteger(document.summary?.projects) && document.summary.projects !== projects.length) gaps.push('The returned project rows do not cover the whole-tracker count.');
  if (Number.isInteger(document.summary?.tasks) && document.summary.tasks !== tasks.length) gaps.push('The returned task rows do not cover the whole-tracker count.');
  for (const p of projects) if (p.task_count != null && p.task_count !== tasks.filter(t=>t.project_id===p.project_id).length) gaps.push('Task coverage is incomplete for '+p.project_id+'.');
  const counts = Object.fromEntries(statuses.map(s => [s,tasks.filter(t=>t.project_task_status===s).length]));
  counts.UNKNOWN = tasks.length - Object.values(counts).reduce((a,b)=>a+b,0);
  return freeze({ projects,tasks,gaps,complete:gaps.length===0,counts,sourceSummary:structuredClone(document.summary || {}) });
}
export function scopedBasis(document,projectId) { return { project: (document.projects || []).find(p=>p.project_id===projectId) || null, tasks:(document.tasks || []).filter(t=>t.project_id===projectId).sort((a,b)=>a.project_task_id.localeCompare(b.project_task_id)) }; }
export function refs(value) { return typeof value === 'string' ? value.split(';').map(x=>x.trim()).filter(Boolean) : []; }
export function evidence(value) {
  if (!value) return {kind:'unavailable',value:null};
  try { const v=JSON.parse(value); return {kind:v?.contractId==='task-execution-evidence.v1'?'execution':'structured-reference',value:v}; }
  catch { return {kind:'narrative-reference',value}; }
}
export function resolveCapabilities(task,catalog) { return refs(task.capability_ref).map(ref=>({ref,capability:catalog.find(c=>c.capabilityId===ref) || null})); }
export function dependencies(task,view) { return refs(task.dependency_refs).map(id=>({id,task:view.tasks.find(t=>t.project_task_id===id) || null,relationship:'declared'})); }
export function dependents(task,view) { return view.tasks.filter(t=>refs(t.dependency_refs).includes(task.project_task_id)); }
export function findings(view) {
  const found=[];
  const add=(type,title,task,detail)=>found.push({id:`derived:${type}:${task.project_task_id}`,type,title,task,detail,persistence:'derived finding; no persisted issue identity'});
  for(const t of view.tasks) {
    if(t.project_task_status==='BLOCKED') add('blocker','Recorded blocker',t,t.required_outcome || t.project_task_description);
    if(!t.capability_ref || refs(t.capability_ref).some(r=>r.startsWith('UNRESOLVED'))) add('authority','Execution authority needs resolution',t,t.capability_ref || 'No capability reference supplied.');
    for(const d of dependencies(t,view)) if(!d.task) add('dependency-'+d.id,'Dependency unavailable',t,d.id+' is outside this projection.');
    if(t.project_task_status==='DONE' && !t.execution_evidence_ref) add('evidence','Completion evidence unavailable',t,'DONE is recorded; execution evidence was not supplied.');
    if(t.completion_disposition==='DEFERRED' && t.deferral_unattributed!==false) add('deferral','Deferral attribution needs review',t,'DEFERRED remains recorded. Scope authorization is not established by this projection.');
  }
  return found;
}
// A deliberately bounded JSON Schema evaluator. Unsupported validation keywords
// refuse instead of silently accepting a future authority contract.
export function validateSchema(value,schema,at='$') {
  if(!schema || typeof schema!=='object' || Array.isArray(schema)) return [`${at}: schema unavailable`];
  const supported=new Set(['type','properties','required','additionalProperties','items','minItems','maxItems','minLength','maxLength','minimum','maximum','const','enum','description','title','$schema','$id']);
  const errors=Object.keys(schema).filter(k=>!supported.has(k)).map(k=>`${at}: unsupported schema keyword ${k}`);
  const type=Array.isArray(value)?'array':value===null?'null':typeof value;
  if(schema.type && !(Array.isArray(schema.type)?schema.type:[schema.type]).some(t=>t===type || t==='integer'&&Number.isSafeInteger(value))) errors.push(`${at}: expected ${schema.type}`);
  if('const' in schema && stable(value)!==stable(schema.const)) errors.push(`${at}: constant mismatch`);
  if(schema.enum && !schema.enum.some(v=>stable(v)===stable(value))) errors.push(`${at}: value outside declared vocabulary`);
  if(typeof value==='string') for(const [key,fail] of [['minLength',value.length<schema.minLength],['maxLength',value.length>schema.maxLength]]) if(fail) errors.push(`${at}: ${key}`);
  if(typeof value==='number' && (!Number.isFinite(value) || value<schema.minimum || value>schema.maximum)) errors.push(`${at}: numeric bound`);
  if(Array.isArray(value)) { if(value.length<schema.minItems || value.length>schema.maxItems) errors.push(`${at}: item count`); if(schema.items) value.forEach((v,i)=>errors.push(...validateSchema(v,schema.items,`${at}[${i}]`))); }
  if(value && type==='object') {
    for(const k of schema.required || []) if(!(k in value)) errors.push(`${at}.${k}: required`);
    for(const [k,v] of Object.entries(value)) {
      if(['__proto__','constructor','prototype'].includes(k)) errors.push(`${at}: unsafe property`);
      else if(schema.properties?.[k]) errors.push(...validateSchema(v,schema.properties[k],`${at}.${k}`));
      else if(schema.additionalProperties===false) errors.push(`${at}.${k}: undeclared field`);
    }
  }
  return errors;
}
export function parseTrackerTsv(text) {
  // Positional parsing preserves duplicate SQL headers and quoted tab/newline cells.
  const rows=[]; let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++) { const c=text[i]; if(c==='"' && (!cell || quoted)) { if(quoted && text[i+1]==='"') {cell+='"';i++;} else quoted=!quoted; }
    else if(!quoted && (c==='\t'||c==='\n')) {row.push(cell.replace(/\r$/,''));cell='';if(c==='\n'){rows.push(row);row=[];}}
    else cell+=c;
  }
  if(quoted) throw new Error('TRACKER_EXPORT_UNTERMINATED_QUOTE');
  if(cell || row.length) {row.push(cell.replace(/\r$/,''));rows.push(row);}
  const header=rows.shift();
  const required={0:'project_pk',1:'project_id',15:'assigned_actor',19:'project_task_pk',20:'project_task_id',22:'project_pk',28:'required_outcome',33:'assigned_actor'};
  if(header?.length!==34 || Object.entries(required).some(([i,k])=>header[i].replace(/^\uFEFF/,'')!==k)) throw new Error('TRACKER_EXPORT_COLUMNS_UNSUPPORTED');
  const projects=new Map(),tasks=[];
  for(const r of rows.filter(r=>r.some(Boolean))) {
    if(r.length!==34) throw new Error('TRACKER_EXPORT_ROW_WIDTH');
    const val=i=>r[i]==='NULL'?null:r[i];
    const p=Object.fromEntries(header.slice(0,19).map((k,i)=>[i===15?'project_assigned_actor':k,val(i)]));
    if(projects.has(p.project_id) && stable(projects.get(p.project_id))!==stable(p)) throw new Error('TRACKER_EXPORT_PROJECT_CONFLICT');
    projects.set(p.project_id,p);
    if(val(19)!==null) { if(val(22)!==val(0)) throw new Error('TRACKER_EXPORT_PROJECT_LINK_MISMATCH');
      tasks.push({project_id:p.project_id,...Object.fromEntries(header.slice(19).map((k,i)=>[i+19===33?'task_assigned_actor':k,val(i+19)]))}); }
  }
  const document={contractId:'project-tracker-result.v1',status:projects.size?'READ':'NO_MATCH',projects:[...projects.values()],tasks,summary:{projects:projects.size,tasks:tasks.length}};
  projection(document); return document;
}
// A tracker snapshot the person supplies (a Projects snapshot export, the tracker's JSON or its TSV export): evidence to
// inspect, which grants no write authority.
export const snapshotLimit = 2 * 1024 * 1024;
export async function importedSnapshot(text, name) {
  text = text.replace(/^\uFEFF/, ''); let document, suppliedProvenance;
  if (text.trimStart().startsWith('{')) { const data = JSON.parse(text); document = data.contract === 'sidefx.project-snapshot.v1' ? data.document : data; if (data.contract === 'sidefx.project-snapshot.v1') suppliedProvenance = data.source; }
  else document = parseTrackerTsv(text);
  const view = projection(document);
  return { document, view, catalog: [], authority: { unavailable: 'IMPORTED_SNAPSHOT_HAS_NO_WRITE_AUTHORITY' }, source: { kind: 'imported', name, importedAt: new Date().toISOString(), suppliedProvenance,
    projectionDigest: await digest(document), basisMeaning: 'User-supplied snapshot and provenance; no live authority or actor inheritance is inferred.' } };
}
