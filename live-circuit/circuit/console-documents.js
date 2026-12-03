// The console's documents, adapted from the API host's published reads: the capability under
// contracts/capability.schema.json, its runs under runs.schema.json, its change set under
// work.schema.json and the catalogue under catalogue.schema.json. Each is held to its contract here, at the boundary, and a document that departs
// is refused with every departure said. A fact no read carries is a value: the member is null and
// unread names it with its reason, or a status says the reason as its value (data/console.json unread).
import {C,contracts,marks} from './console-data.js';
import {problems} from './contract-check.js';

const held=(name,doc)=>{
  const found=problems(contracts.get('contracts/'+name+'.schema.json'),doc);
  if(found.length) throw new Error('The '+name+' document departs from its contract: '+found.slice(0,8).join('; '));
  return doc;
};
const mark=id=>id && Object.hasOwn(marks,id) ? id : null;
const sha=hex=>typeof hex==='string' && /^[0-9a-f]{64}$/.test(hex) ? 'sha256:'+hex : null;
const kindOf=platform=>Object.entries(C.platforms).find(([,p])=>p.binds?.includes(platform))?.[0] ?? 'other';
const rowsOf=(details,set)=>(details?.sets?.[set] ?? []).filter(r=>r.row_state==null || r.row_state==='ROW');
const boundaryOf=deck=>deck.observationMap?.boundaries?.find(b=>b.scenarioId===deck.scenarioId);

// The capability one or more scenario reads draw: the first read's input, every operation of each in
// the order they ran, and the last one's outcome; and what the details read adds, where it answered.
//   → { document, scenes: Map<component key, published scene node id>, calls: Map<operation ordinal, port node id> }
export function capabilityDocument(decks,details=null) {
  const [deck]=decks,last=decks.at(-1),D=details?.sets ? details : null;
  const boundary=boundaryOf(deck),end=boundaryOf(last);
  if(!boundary || !end) throw new Error('The selected scenario has no published boundary.');
  const unread={},scenes=new Map(),calls=new Map();
  const not=(at,reason)=>{ unread[at]=reason; return null; };
  const fromDetails=(at,value)=>D ? value : not(at,'details-unavailable');
  const nodes=new Map(decks.flatMap(d=>d.nodes ?? []).map(n=>[n.id,n]));
  const ports=new Map();
  for(const slide of decks.flatMap(d=>d.slides ?? [])) for(const p of slide.blueprint?.providerPorts ?? []) {
    if(!ports.has(p.operationId)) ports.set(p.operationId,new Set());
    ports.get(p.operationId).add(p.providerId);
    if(p.portNodeId) calls.set(p.operationId,p.portNodeId);
  }
  const bindings=new Map(decks.flatMap(d=>d.operationBindings ?? []).map(b=>[b.nodeId,b]));
  const dispatch=new Map(rowsOf(D,'request_named_dispatch').filter(r=>r.operation_id).map(r=>[r.port_id+'@'+r.ordinal,r]));
  const providerRows=new Map(rowsOf(D,'providers').map(r=>[r.provider_id,r]));
  const providers=new Map();
  const opNodes=decks.flatMap(d=>(d.nodes ?? []).filter(n=>n.kind==='operation' &&
    (!n.scenarioId || n.scenarioId===d.scenarioId || n.scenarioIds?.includes(d.scenarioId)))
    .sort((a,b)=>(bindings.get(a.id)?.ordinal ?? a.ordinal)-(bindings.get(b.id)?.ordinal ?? b.ordinal)))
    .filter((node,i,all)=>all.findIndex(n=>n.id===node.id)===i);
  if(!opNodes.length) throw new Error('No operations were returned for this scenario.');
  const operations=opNodes.map((node,i)=>{
    const b=bindings.get(node.id) ?? {},candidates=ports.get(node.id);
    const providerNode=nodes.get(candidates?.size===1 ? [...candidates][0] : null) ?? nodes.get('provider:'+b.providerId);
    const route=D && node.scenarioId===deck.scenarioId ? dispatch.get(b.portId+'@'+(b.ordinal-1)) : null;
    const target=route?.literal_target ?? null;
    // An operation is served by the capability its request names, else the provider its port binds, else its platform.
    const id=target ?? providerNode?.id.replace(/^provider:/,'') ?? b.providerId ?? b.platformId ?? null;
    if(id && !providers.has(id)) {
      providers.set(id,{p:{id,role:target ? 'capability' : 'platform',operations:0,emblem:mark(target ?? b.providerId ?? providerNode?.semanticId ?? id),
        declared:Boolean(providerNode || providerRows.has(id)),name:target ? null : providerNode?.label ?? providerRows.get(id)?.provider_label ?? null},scene:providerNode?.id ?? null});
    }
    if(id) providers.get(id).p.operations++;
    scenes.set('operation-'+(i+1),node.id);
    return {ordinal:i+1,id:node.semanticId ?? node.id,name:node.label ?? node.id,port:b.portId ?? node.portId ?? null,platform:b.platformId ?? null,
      kind:kindOf(b.platformId),provider:id,calls:target,dispatch:route?.target_state==='RUNTIME_DATA' ? route.capability_id_path ?? null : null,
      emblem:id ? providers.get(id).p.emblem : null,digest:sha(b.portDigest),namespace:null,config:null,language:null};
  });
  for(const k of ['namespace','config','language']) not('/authority/operations/'+k,'unpublished');
  // An operation the scenario read publishes no binding for: its port, platform, provider and digest are not read.
  operations.forEach((o,i)=>{ for(const k of ['port','platform','provider','digest']) if(o[k]===null) not('/authority/operations/'+i+'/'+k,'unpublished'); });
  if(!D) for(const k of ['calls','dispatch']) not('/authority/operations/'+k,'details-unavailable');
  [...providers.values()].forEach(({scene},i)=>{ if(scene) scenes.set('provider-'+(i+1),scene); });
  const intent=Object.fromEntries(rowsOf(D,'capability_intent').filter(r=>r.scope==='CAPABILITY').map(r=>[r.field,r.value ?? null]));
  const variantRows=new Map(rowsOf(D,'capability_intent').filter(r=>r.scope==='ROOT_SCENARIO' && r.field==='variant').map(r=>[r.value,r]));
  const [summary]=rowsOf(D,'capability_summary'),[scenarioRow]=rowsOf(D,'scenarios').filter(r=>r.scenario_id===deck.scenarioId);
  const [eventRow]=rowsOf(D,'scenario_events').filter(r=>r.scenario_id===deck.scenarioId);
  const contractOf=role=>rowsOf(D,'contracts').find(r=>r.contract_role===role && r.scenario_id===deck.scenarioId)?.contract_id;
  const [coverage]=rowsOf(D,'execution_graph_coverage').filter(r=>r.scenario_id===deck.scenarioId);
  const columns={actor:intent.actor ?? null,intent:intent.intent ?? null,outcome:intent.outcome ?? null,experience:intent.experience_id ?? null};
  const steps=scenarioRow ? [['Given',scenarioRow.given],['When',scenarioRow.when],['Then',scenarioRow.then]].filter(([,t])=>t).map(([keyword,text])=>({keyword,text})) : null;
  const eventNode=nodes.get(boundary.eventNodeId);
  scenes.set('given-1',boundary.inputNodeId);scenes.set('event-1',boundary.eventNodeId);
  (boundary.fields ?? []).forEach((f,i)=>scenes.set('field-'+(i+1),f.nodeId));
  const variants=(end.variants ?? []).map((v,i)=>{
    scenes.set('outcome-'+(i+1),v.nodeId);
    const row=variantRows.get(v.variantId);
    return {id:v.variantId ?? v.caption,terminal:row ? Boolean(row.terminal) : null,classification:v.classification ?? row?.classification ?? null};
  });
  scenes.set('outcome-'+(variants.length+1),end.outcomeNodeId);
  if(variants.some(v=>v.terminal===null)) not('/then/variants/terminal',D ? 'unpublished' : 'details-unavailable');
  const named=[...new Set(operations.map(o=>o.calls).filter(Boolean))];
  const document={
    $schema:'contracts/capability.schema.json',id:deck.capabilityId,
    read:{at:D?.readAt ?? deck.readAt,model:fromDetails('/read/model',D?.estateModelPk ?? null),tool:'live-circuit/circuit/console-documents.js'},
    namespace:deck.namespaceId,family:not('/family','unpublished'),siblings:not('/siblings','unpublished'),
    name:fromDetails('/name',summary?.selected_name ?? summary?.declared_label ?? null),emblem:mark(deck.capabilityId),
    catalogue:not('/catalogue','unpublished'),definition:not('/definition','unpublished'),document:not('/document','unpublished'),
    words:D ? {actor:not('/words/actor','unpublished'),intent:not('/words/intent','unpublished'),outcome:not('/words/outcome','unpublished'),
      experience:intent.experience_id ? {id:intent.experience_id,actor:intent.experience_actor ?? null,promise:intent.experience_promise ?? null} : null,
      columns,feature:{path:not('/words/feature/path','unpublished'),digest:not('/words/feature/digest','unpublished'),digestOf:'feature file'}} : not('/words','details-unavailable'),
    scenario:{id:deck.scenarioId,namespace:deck.namespaceId ?? null,name:fromDetails('/scenario/name',scenarioRow?.scenario_name ?? null),
      digest:not('/scenario/digest','unpublished'),steps:D ? steps : not('/scenario/steps','details-unavailable'),tags:not('/scenario/tags','unpublished'),
      versions:fromDetails('/scenario/versions',summary?.scenario_versions ?? null),
      event:eventRow ? {id:eventRow.event_id,responsibility:eventRow.responsibility ?? null,state:eventRow.authority_reference_state ?? null}
        : eventNode ? {id:eventNode.label ?? eventNode.id,responsibility:not('/scenario/event/responsibility','details-unavailable'),state:not('/scenario/event/state','details-unavailable')} : null},
    contracts:{input:contractOf('INPUT') ?? boundary.inputContractId ?? null,output:contractOf('OUTCOME') ?? end.outcomeContractId ?? null,
      cli:fromDetails('/contracts/cli',intent.cli_input_contract ?? null)},
    authority:{id:eventRow?.execution_authority_id ?? nodes.get(opNodes[0].id)?.authorityId ?? null,version:not('/authority/version','unpublished'),
      digest:D ? sha(coverage?.authority_digest) : not('/authority/digest','details-unavailable'),operations},
    versions:not('/versions','unpublished'),label:not('/label','unpublished'),
    providers:[...providers.values()].map(({p})=>p),
    calls:D ? named : not('/calls','details-unavailable'),
    dispatches:D ? operations.filter(o=>o.dispatch).length : not('/dispatches','details-unavailable'),
    dependents:not('/dependents','unpublished'),media:not('/media','unpublished'),checks:not('/checks','unpublished'),
    status:{tooling:'unpublished',debt:'unpublished',inquiries:['unpublished','unpublished','unpublished'],
      words:!D ? 'details-unavailable' : Object.values(columns).some(Boolean) ? 'in-columns' : 'unpublished',
      label:'unpublished',silent:'unpublished',skill:'unpublished',filled:not('/status/filled','unpublished'),of:not('/status/of','unpublished')},
    values:not('/values','unpublished'),
    counts:{holding:null,checks:null,operations:operations.length,versions:null,providers:providers.size,callers:null,family:null,unfilled:null},
    given:{contract:boundary.inputContractId ?? contractOf('INPUT') ?? null,fields:(boundary.fields ?? []).map(f=>({name:f.caption ?? f.path ?? f.nodeId,type:null,required:null}))},
    then:{contract:end.outcomeContractId ?? contractOf('OUTCOME') ?? null,variants,statuses:not('/then/statuses','unpublished')},
    neighbours:not('/neighbours','unpublished'),unread};
  for(const k of ['holding','checks','versions','callers','family','unfilled']) not('/counts/'+k,'unpublished');
  if(boundary.fields?.length) for(const k of ['type','required']) not('/given/fields/'+k,'contract-unread');
  return {document:held('capability',document),scenes,calls};
}

// One run as the console holds it, from its evidence model (run-evidence.mjs): each operation timed by
// the scene node that ran it, the declared variant it returned, and where it stopped if it ended
// without returning a success. A run still going is running; its route is its declared one so far.
export function runFromEvidence(cap,scenes,e,source) {
  const names=new Map(cap.authority.operations.map(o=>[scenes.get('operation-'+o.ordinal),o.name]));
  const ran=(e.operations ?? []).filter(i=>names.has(i.nodeId) && Number.isFinite(i.to-i.from)).sort((a,b)=>a.to-b.to);
  const t=e.terminal,outcome=t?.kind==='variant' ? t.variantId : null;
  const ended=Boolean(t) || ['ended','completed','failed','exited'].includes(e.state);
  const state=!ended ? 'running' : t?.kind==='variant' && t.classification==='success' ? 'completed' : 'failed';
  const last=ran.at(-1);
  return {id:String(e.runId),state,how:outcome ?? t?.code ?? e.state,source,
    ...(Number.isFinite(e.duration) ? {seconds:Math.max(0,Math.round(e.duration))/1000} : {}),
    operations:Object.fromEntries(ran.map(i=>[names.get(i.nodeId),Math.max(0,Math.round(i.to-i.from))])),
    ...(outcome ? {outcome} : {}),
    ...(state==='failed' && last ? {failure:{operation:names.get(last.nodeId),code:t?.variantId ?? t?.code ?? String(e.exitCode ?? e.state),words:t?.detail ?? outcome ?? e.state}} : {})};
}

// The runs one capability's console lists, from what the run strip and the run lists hold:
//   runs: [{ id, state: completed|failed|not-fulfilled|running, how, source, seconds?, failure? }]
export function runsDocument(capability,runs) {
  return held('runs',{$schema:'contracts/runs.schema.json',capability,runs:runs.map(r=>({...r,short:String(r.id).slice(0,8)})),selections:null});
}

// The change set: the open page's own proposals, each at the component it changes. What no read carries
// (the lifecycle, retiring, the declaring statements) is null.
//   edits: [{ at, field, glyph, before, after, because }]
export function workDocument(capability,edits,about) {
  return held('work',{$schema:'contracts/work.schema.json',capability,stages:null,proposals:[],retire:null,
    change:{about,edits,statements:null,checks:[],state:'proposed'}});
}

// The catalogue as the console holds it, from the API host's catalogue read (/workspace/circuits): one
// row per capability it lists, grouped by the first word of the id, the largest group first. The read
// carries none of the health counts, queues or per-row maintenance facts: each is null, named unread.
// Until the read answers (items null), what it carries is unanswered too.
//   items: [{ capabilityId, namespaceId?, title?, description? }] | null; consoles: ids opened here, newest first
export function catalogueDocument(items,{at,consoles=[]}) {
  const unread={},not=(at,reason='unpublished')=>{ unread[at]=reason; return null; },rows={};
  for(const c of items ?? []) if(c?.capabilityId && !Object.hasOwn(rows,c.capabilityId))
    rows[c.capabilityId]={debt:null,inquiries:null,versions:null,console:true,...(c.namespaceId ? {namespace:String(c.namespaceId)} : {}),
      ...(c.title ? {title:String(c.title)} : {}),...(c.description ? {about:String(c.description)} : {})};
  const ids=Object.keys(rows),by=new Map();
  if(ids.length) for(const k of ['debt','inquiries','versions']) not('/rows/'+k);
  for(const id of ids) { const g=id.split(/[-_.]/)[0].slice(0,60) || id.slice(0,60); if(!by.has(g)) by.set(g,[]); by.get(g).push(id); }
  const groups=[...by].map(([id,members])=>({id,size:members.length,tooling:null,attention:null,ids:members}))
    .sort((a,b)=>b.size-a.size || a.id.localeCompare(b.id));
  if(groups.length) for(const k of ['tooling','attention']) not('/groups/'+k);
  const health=Object.fromEntries(contracts.get('contracts/catalogue.schema.json').properties.health.required
    .map(k=>[k,k!=='declared' ? not('/health/'+k) : items ? ids.length : not('/health/declared','unanswered')]));
  return held('catalogue',{$schema:'contracts/catalogue.schema.json',read:{at,tool:'live-circuit/circuit/console-documents.js'},health,
    consoles:consoles.filter(id=>Object.hasOwn(rows,id)).slice(0,12),rows,facets:not('/facets'),groups,unread});
}
