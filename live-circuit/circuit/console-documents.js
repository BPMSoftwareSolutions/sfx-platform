// The console's documents, adapted from the API host's published reads: the capability under
// contracts/capability.schema.json, its runs under runs.schema.json, its change set under
// work.schema.json, the catalogue under catalogue.schema.json, the run strip under player.schema.json and the run
// list under run-list.schema.json. Each is held to its contract here, at the boundary, and a document that departs
// is refused with every departure said. A fact no read carries is a value: the member is null and
// unread names it with its reason, or a status says the reason as its value (data/console.json unread).
import {C,contracts,marks} from './console-data.js';
import {problems} from './contract-check.js';
import {scenarioReads} from './sej/js/inspect.js';
import {declaredWith} from './sej/js/published.js';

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

// The SEJ engine, the catalogue and a run's own evidence all supply circuit documents.
// Keep the source's identifiers. A missing field is never an invented declaration.
export function circuitScene(c,{scenarioId,inputNodeId,eventNodeId,outcomeNodeId,ids,inspect}) {
  const variants=c.then.variants.map(v=>({nodeId:v.id,variantId:v.id,classification:v.classification}));
  const boundary={scenarioId,inputNodeId,inputContractId:c.given.contract,eventNodeId,outcomeNodeId,
    outcomeContractId:c.then.contract,variants,fields:c.given.fields.map(f=>({nodeId:f.name,caption:f.name}))};
  const nodes=c.operations.map((op,i)=>({id:ids[i],kind:'operation',label:op.name,
    ordinal:i+1,authorityId:c.source.authority.id,scenarioId}));
  if(!nodes.length || new Set(ids).size!==nodes.length || ids.some(id=>!id)) throw new Error('CIRCUIT_OPERATIONS_UNREAD');
  const operationBindings=c.operations.map((op,i)=>({nodeId:ids[i],ordinal:i+1,portId:op.slot,
    platformId:c.slots.find(s=>s.id===op.slot)?.platform ?? null,providerId:op.provider,
    ...(op.kind==='invoke-scenario' ? {targetScenarioId:op.calls} : {calls:op.calls,kind:op.kind})}));
  for(const [kind,id] of [['input',inputNodeId],['event',eventNodeId],['outcome',outcomeNodeId]]) if(id) nodes.push({kind,id});
  nodes.push(...variants.map(v=>({kind:'variant',id:v.nodeId})),
    ...c.providers.map(p=>({kind:'provider',id:'provider:'+p.id,label:p.name})));
  return {capabilityId:c.id,namespaceId:c.namespace,scenarioId,readAt:c.source.read,definition:c.source.definition,
    nodes,operationBindings,observationMap:{boundaries:[boundary]},inspect};
}

// API commands live in the active catalogue, outside the estate's scenario reader.
// Project only the declared root and its bindings from activeRead's verified documents.
// No slides, evidence or execution policy are implied by a declaration.
export function commandScene(active,{capabilityId,namespaceId,scenarioId}) {
  const entry=active.originals.get(capabilityId);
  if(!entry) throw new Error('CAPABILITY_NOT_FOUND');
  const {document:doc,fixtures}=entry,c=active.circuits[capabilityId];
  if(namespaceId && namespaceId!==doc.namespaceId) throw new Error('CAPABILITY_NAMESPACE_MISMATCH');
  if(scenarioId && scenarioId!==doc.rootScenarioId) throw new Error('SCENARIO_NOT_FOUND');
  const graph=doc.graphSource,root=graph.scenarios.find(s=>s.scenarioId===doc.rootScenarioId);
  const authority=graph.executionAuthorities.find(a=>a.id===root.event.executionAuthorityId);
  const ids=authority.operations.map(op=>op.operationId);
  if(!ids.length || new Set(ids).size!==ids.length || !c.then.variants.length ||
    ![root.input.inputId,c.event.id,root.outcome.outcomeId,...ids,...c.then.variants.map(v=>v.id)]
      .every(id=>typeof id==='string' && id)) throw new Error('HOST_CATALOG_INCOMPLETE');
  return {...circuitScene(c,{scenarioId:root.scenarioId,inputNodeId:root.input.inputId,eventNodeId:c.event.id,
    outcomeNodeId:root.outcome.outcomeId,ids,inspect:()=>({doc:c,cases:fixtures,wire:true,...declaredWith(graph)})}),generation:active.manifest.generation};
}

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
    const target=route?.literal_target ?? b.calls ?? null;
    // An operation is served by the capability its request names, else the provider its port binds, else its platform.
    const id=target ?? providerNode?.id.replace(/^provider:/,'') ?? b.providerId ?? b.platformId ?? null;
    const usesPlatformId=target==null && !providerNode && b.providerId==null && b.platformId!=null;
    if(id && !providers.has(id)) {
      providers.set(id,{p:{id,role:target ? 'capability' : 'platform',operations:0,emblem:mark(target ?? b.providerId ?? providerNode?.semanticId ?? id),
        ...(usesPlatformId ? {usesPlatformId:true} : {}),
        declared:Boolean(providerNode || providerRows.has(id)),name:target ? null : providerNode?.label ?? providerRows.get(id)?.provider_label ?? null},scene:providerNode?.id ?? null});
    }
    if(id) {
      const p=providers.get(id).p;
      // A shared chip must never hide a separate provider reference under the same ID.
      if(!usesPlatformId) delete p.usesPlatformId;
      p.operations++;
    }
    scenes.set('operation-'+(i+1),node.id);
    return {ordinal:i+1,id:node.semanticId ?? node.id,name:node.label ?? node.id,port:b.portId ?? node.portId ?? null,platform:b.platformId ?? null,
      kind:b.kind ?? kindOf(b.platformId),provider:id,calls:target,dispatch:route?.target_state==='RUNTIME_DATA' ? route.capability_id_path ?? null : null,
      emblem:id ? providers.get(id).p.emblem : null,digest:sha(b.portDigest),namespace:null,config:null,language:null,
      // The scenario it runs (invoke-scenario), as the scenario read publishes it: kept, never dropped.
      ...(b.targetScenarioId ? {targetScenarioId:b.targetScenarioId} : {})};
  });
  for(const k of ['namespace','config','language']) not('/authority/operations/'+k,'unpublished');
  // An operation the scenario read publishes no binding for: its port, platform, provider and digest are not read. One that runs a scenario
  // has none of them: it runs on no port.
  operations.forEach((o,i)=>{ if(!o.targetScenarioId) for(const k of ['port','platform','provider','digest']) if(o[k]===null) not('/authority/operations/'+i+'/'+k,'unpublished'); });
  if(!D) for(const k of ['calls','dispatch']) if(k!=='calls' || !operations.some(o=>o.calls)) not('/authority/operations/'+k,'details-unavailable');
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
  if(boundary.inputNodeId) scenes.set('given-1',boundary.inputNodeId);
  if(boundary.eventNodeId) scenes.set('event-1',boundary.eventNodeId);
  (boundary.fields ?? []).forEach((f,i)=>scenes.set('field-'+(i+1),f.nodeId));
  const variants=(end.variants ?? []).map((v,i)=>{
    scenes.set('outcome-'+(i+1),v.nodeId);
    const row=variantRows.get(v.variantId);
    return {id:v.variantId ?? v.caption,terminal:row ? Boolean(row.terminal) : null,classification:v.classification ?? row?.classification ?? null};
  });
  if(end.outcomeNodeId) scenes.set('outcome-'+(variants.length+1),end.outcomeNodeId);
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
    calls:D || named.length ? named : not('/calls','details-unavailable'),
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
  const identity=deck.identity,version=deck.scenarios?.find(s=>s.id===deck.scenarioId && s.owned);
  if(decks.length===1 && version && identity?.capabilityId===document.id && identity.namespaceId===document.namespace)
    scenarioReads.set(document,{identity,version});
  return {document:held('capability',document),scenes,calls};
}

// One run as the console holds it, from its evidence model (run-evidence.mjs): each operation timed by
// the scene node that ran it, the declared variant it returned, and where it stopped if it ended
// without returning a success. A run still going is running; its route is its declared one so far. A run ends
// when the run ends, not when its scenario returns (a looping capability returns and goes on); the execution
// of a capability it reached (scoped) ends when that execution's scenario returns.
export function runFromEvidence(cap,scenes,e,source,{scoped=false}={}) {
  const names=new Map(cap.authority.operations.map(o=>[scenes.get('operation-'+o.ordinal),o.name]));
  const ran=(e.operations ?? []).filter(i=>names.has(i.nodeId) && Number.isFinite(i.to-i.from)).sort((a,b)=>a.to-b.to);
  const t=e.terminal,outcome=t?.kind==='variant' ? t.variantId : null;
  const ended=(e.state!=null && e.state!=='running') || (scoped && Boolean(t));
  // A replay can be held independently of the stored run's disposition.
  // Child scenarios have their own returns and never inherit the outer exit.
  const recorded=!scoped && (e.state==='completed' || e.state==='failed') ? e.state : null;
  const state=recorded ?? (!ended ? 'running' : t?.kind==='variant' && t.classification==='success' ? 'completed' : 'failed');
  const last=ran.at(-1);
  return {id:String(e.runId),state,how:outcome ?? t?.code ?? e.state,source,
    ...(Number.isFinite(e.duration) ? {seconds:Math.max(0,Math.round(e.duration))/1000} : {}),
    operations:Object.fromEntries(ran.map(i=>[names.get(i.nodeId),Math.max(0,Math.round(i.to-i.from))])),
    ...(outcome ? {outcome} : {}),
    ...(state==='failed' && last ? {failure:{operation:names.get(last.nodeId),code:t?.variantId ?? t?.code ?? String(e.exitCode ?? e.state),words:t?.detail ?? outcome ?? e.state}} : {})};
}

// What the console reports of the run it holds (a run's report in the runs document), from its evidence
// model (run-evidence.mjs evidenceModel), its records and the API host's run and output reads. A fact no
// read carries is null; the report keeps each one's reason apart, for runsDocument to name by its pointer.
//   model: evidenceModel(deck, run, api); run: the run's records; api: the run read, or null; output: the
//   output read, undefined until one answers; scenes: the capability document's scene map; rejected: how many
//   edge testimonies name no declared edge (deck-trace.js joinFlow)
export function runReport(model,{run,api=null,output,scenes=new Map(),rejected=0}) {
  const unread={},not=(k,reason)=>{ unread[k]=reason; return null; },why=api ? 'unpublished' : 'unanswered';
  const levels=new Map([...scenes].map(([key,id])=>[id,key]));
  const level=id=>{ const [,at,n]=/^([a-z]+)-([0-9]+)$/.exec(levels.get(id) ?? '') ?? []; return at ? 'at='+at+'&n='+n : null; };
  const tenth=v=>Math.round(Math.max(0,v)*10)/10,w=model.timeline?.window,length=model.duration;
  const across=v=>Number.isFinite(length) && length>0 ? Math.round(Math.min(1000,Math.max(0,v/length*1000))*10)/10 : 0;
  const span=(kind,s,label,at)=>({kind,...(label ? {label:String(label).slice(0,200)} : {}),from:tenth(s.from),to:tenth(s.to),ms:tenth(s.to-s.from),
    x:across(s.from),w:Math.min(1000-across(s.from),across(Math.max(0,s.to)-Math.max(0,s.from))),...(at ? {at} : {})});
  const providers=new Set(model.providers.map(p=>p.operationId));
  const spans=[...(model.timing?.phases ?? []).map(s=>span('phase',s,s.label)),
    ...model.operations.map(s=>span(providers.has(s.nodeId) ? 'provider' : 'operation',s,s.label,level(s.nodeId))),
    ...(model.timing?.gaps ?? []).map(s=>span('gap',s))].filter(s=>Number.isFinite(s.from) && Number.isFinite(s.to)).slice(0,2000);
  const summary=typeof output?.summary==='string' && output.summary.trim() ? output.summary.slice(0,20000) : null;
  // A run still going has no replay clock yet; only an ended run's replay is held.
  const stopped=Boolean(model.held) && model.state!=='running';
  const report={scope:w?.scope==='whole-run' ? 'whole-run' : 'captured',
    admitted:w?.admitted || !w ? api?.admittedAt ?? not('admitted',why) : not('admitted',why),
    ended:w?.completed || !w ? api?.completedAt ?? not('ended',why) : not('ended',why),
    exit:Number.isInteger(model.exitCode) ? model.exitCode : not('exit',why),
    kept:api?.persistence ?? api?.evidencePersistence ?? not('kept',why),
    trust:not('trust','unpublished'),asked:not('asked','unpublished'),
    answered:output===undefined ? not('answered','unanswered') : JSON.stringify(output,null,2).slice(0,200000),
    summary:summary ?? not('summary',output===undefined ? 'unanswered' : 'unpublished'),
    calls:model.providers.slice(0,400).map(c=>({provider:String(c.label),operation:String(c.operation),
      ms:Number.isFinite(c.duration) ? tenth(c.duration) : null,exchange:Number.isFinite(c.exchangeDuration) ? tenth(c.exchangeDuration) : null,exchanged:Number.isFinite(c.exchangeDuration) ? 'timed' : 'untimed',
      outcome:c.outcomeVariant ?? c.disposition ?? null,to:level(c.nodeId) ?? 'at=observe'})),
    spans,
    testimony:{records:model.receipts ?? 0,cells:run?.cells?.size ?? 0,edges:run?.edges?.size ?? 0,rejected,other:run?.other?.length ?? 0,findings:model.findings?.length ?? 0},
    notes:[w && !w.admitted && 'admission-unread',w && !w.completed && 'completion-unread',model.partial && 'capture-incomplete',stopped && 'held'].filter(Boolean),
    ...(stopped ? {held:String(model.held).slice(0,600)} : {})};
  Object.defineProperty(report,'unread',{value:unread});
  return report;
}

// The runs one capability's console lists, from what the run strip and the run lists hold:
//   runs: [{ id, state: completed|failed|not-fulfilled|running, how, source, seconds?, failure?, report? }]
// Each report's unread facts are named by their pointer here.
export function runsDocument(capability,runs) {
  const unread={};
  runs.forEach((r,i)=>{ for(const [k,why] of Object.entries(r.report?.unread ?? {})) unread['/runs/'+i+'/report/'+k]=why; });
  return held('runs',{$schema:'contracts/runs.schema.json',capability,runs:runs.map(r=>({...r,short:String(r.id).slice(0,8)})),selections:null,unread});
}

// The run strip (contracts/player.schema.json): how the console follows runs, the run it holds, where its
// clock stands on that run's steps, and what each control can do now, with why where it cannot. Built from
// the client's own state; it reads nothing.
//   s: { mode: live|replay|paused|ended, run: { id, capability, namespace, state, source, pinned } | null,
//        clock: { at, length, paused, steps: [{ n, label, from, state, to }] } | null (milliseconds), speed, rates: the flow
//        policy’s replayRates ({ name: multiple }), policy: whether the open capability declares a flow policy,
//        preparing: whether a replay is reading its circuits before its clock starts,
//        capability: the open one or null, signedIn, held, estate: whether the run's records hold a complete execution
//        graph to draw its estate from, observer: { connection, seen },
//        objective: { text, voice, status }, scenarios: [{ id, label, selected }] }
// In the estate home, with no capability open, Replay opens an ended run on the capability it executed; the
// clock plays only on a capability.
const plain=v=>typeof v==='string' && /^[A-Za-z0-9._:-]+$/.test(v) ? v : null;
export function playerDocument(s) {
  const r=s.run,c=s.clock,length=c ? Math.max(0,c.length) : 0,home=!s.capability;
  const across=v=>length>0 ? Math.round(Math.min(1,Math.max(0,v/length))*10000)/10 : 0;
  const run=r ? {id:String(r.id),short:String(r.id).slice(0,8),capability:r.capability ?? null,state:r.state,source:r.source,pinned:Boolean(r.pinned),
    ...(plain(r.id) ? {to:'/circuit/explorer?run='+r.id+(plain(r.capability) ? '&capability='+r.capability : '')+(plain(r.namespace) ? '&namespace='+r.namespace : '')+'&at=observe'} : {})} : null;
  const blocked={},records=!run ? 'no-run' : !c ? 'no-records' : null;
  const going=run?.state==='running' && s.mode==='live' ? 'running' : null;
  if(s.file) blocked.start='file-source'; else if(home) blocked.start='no-capability'; else if(!s.signedIn) blocked.start='signed-out';
  // With no run held, Replay asks the live channel for the newest run of the open capability it keeps.
  const replay=!run ? (home || s.observer?.connection!=='open' ? 'no-run' : !s.policy ? 'no-policy' : null)
    : s.held ? 'held' : going ?? (home ? null : !s.policy ? 'no-policy' : records);
  if(replay) blocked.replay=replay;
  if(!(s.mode==='replay' && !s.preparing) && s.mode!=='paused') blocked.pause='not-playing';
  const step=records ?? (home || s.mode==='live' || s.mode==='ended' || c.at>=length ? 'at-end' : s.preparing ? 'not-playing' : null);
  if(step) blocked.step=step;
  const seek=records ?? (home ? 'no-capability' : going ?? (!s.policy ? 'no-policy' : null));
  if(seek) blocked.seek=seek;
  // Speed picks among the replay rates the open capability's flow policy declares.
  const rated=Object.values(s.rates ?? {}).some(v=>Number.isFinite(v) && v>0);
  const speed=home ? 'no-capability' : !s.policy ? 'no-policy' : !rated ? 'no-rates' : null;
  if(speed) blocked.speed=speed;
  if(s.mode==='live' && !run?.pinned) blocked.live='following';
  // The estate playback exports once the run has ended, from the execution graph its records capture.
  const exporting=!run ? 'no-run' : run.state==='running' ? 'ends-first' : !s.estate ? 'no-estate' : null;
  if(exporting) blocked.export=exporting;
  return held('player',{$schema:'contracts/player.schema.json',mode:s.mode,run,
    clock:c ? {at:Math.round(Math.max(0,c.at)/100)/10,length:Math.round(length/100)/10,x:across(c.at),paused:Boolean(c.paused),
      marks:c.steps.slice(0,400).map(m=>({n:m.n,label:String(m.label).slice(0,200),state:m.state,x:across(m.from),to:m.to}))} : null,
    speed:s.speed ?? null,speeds:Object.entries(s.rates ?? {}).filter(([,v])=>Number.isFinite(v) && v>0).slice(0,12).map(([name,value])=>({name:String(name).slice(0,40),value,selected:value===s.speed})),blocked,observer:s.observer,objective:s.objective,scenarios:(s.scenarios ?? []).slice(0,40)});
}

// The executions in one run as the page holds its records (nested-execution.js runExecutions): the run's own
// first, then each capability a nested invocation reached, in the order the run admitted them, each with where
// the console opens it. Only a run that reached another capability has them; otherwise null.
//   all: runExecutions(run); run: its records; runId: the API host's; to(x): the console's address of an
//   execution in this run, or null; by: Map<execution key, the invoking operation's name>; at: when it was read
export function executionsOf(all,{run,runId,to=()=>null,by=new Map(),at=new Date().toISOString()}) {
  if(all.length<2 || typeof runId!=='string' || !/^[0-9a-f-]{8,36}$/.test(runId)) return null;
  const keys=new Map(all.map((x,i)=>[x.key,i ? String(i) : 'root']));
  const time=v=>{ const m=typeof v==='string' ? /^(.*?)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)$/.exec(v) : null; return m ? Date.parse(m[1]+m[3])+Number('0.'+(m[2] ?? '0'))*1000 : NaN; };
  const start=time(run?.startedAt),last=run?.events?.at(-1)?.record,end=time(last?.payload?.at ?? last?.receivedAt);
  const from=t=>Number.isFinite(start) && Number.isFinite(t) ? Math.max(0,Math.round(t-start)) : null;
  return {read:{runId,at:at.replace(/\.\d+Z$/,'Z'),by:'live-circuit/circuit/maintenance.js',through:'the run’s records as this page holds them',events:run?.events?.length ?? 0},
    ms:Number.isFinite(start) && Number.isFinite(end) ? Math.max(0,Math.round(end-start)) : null,
    executions:all.slice(0,200).map(x=>{ const link=to(x),name=by.get(x.key);
      return {key:keys.get(x.key),capability:String(x.capability).slice(0,200),parent:x.parent==null ? null : keys.get(x.parent) ?? 'root',depth:x.depth,
        ...(name ? {by:String(name).slice(0,200)} : {}),admitted:from(x.admittedAt),returned:from(x.returnedAt),
        ...(typeof link==='string' && link.length<=4096 && /^\/circuit\/explorer\?[A-Za-z0-9._:=&%-]+$/.test(link) ? {to:link} : {}),operations:[]}; })};
}

// Runs across the estate (contracts/run-list.schema.json): the rows estate-runs.mjs merges from the live
// channel and the caller's retained runs, newest first, by the day each started in the reader's time zone.
//   rows: mergeRuns(live, retained), the live ones every run the channel has carried that the list holds; retained: { state:
//   reading|read|unavailable, count, more, reason?, code? }; capability: the Runs level's, or null on the
//   estate home; all: whether a Runs level lists every capability's runs; opening: the run the reader named by its
//   ID, { state: reading|unnamed|refused, id, code? } or null; zone: the reader's IANA time zone
const OPENS=new Set(['completed','failed','ended','returned']);
//   following: on the estate home, the run its circuit draws (circuit-runtime.js following); the other runs still running
//   are listed apart, newest first, each to be followed instead. Elsewhere undefined, and no runs are listed apart.
export function runListDocument({rows,retained,capability=null,all=!capability,opening=null,zone,following}) {
  const unread={},days=new Map(),running=[],home=following!==undefined;
  const part=(t,o)=>Number.isFinite(t) ? new Intl.DateTimeFormat('en-CA',{timeZone:zone,hourCycle:'h23',...o}).format(t) : null;
  for(const row of rows) {
    const at=Date.parse(row.startedAt ?? row.seenAt ?? ''),day=part(at,{year:'numeric',month:'2-digit',day:'2-digit'});
    const state=row.joined || row.state==='running' ? 'running' : ['completed','failed','ended'].includes(row.state) ? row.state
      : row.state==='returned' ? 'completed' : row.state==='not completed' || !row.endedAt ? 'not-completed' : 'ended';
    const open=OPENS.has(row.state) ? 'replay' : row.source!=='live' ? 'open' : !capability && row.held ? 'show' : 'follow';
    if(row.capabilityId==null) unread['/days/runs/capability']='unpublished';
    if(!Number.isFinite(at)) unread['/days/runs/started']=unread['/days/runs/time']='unpublished';
    if(!plain(row.runId)) continue;
    const item={id:row.runId,short:row.runId.slice(0,8),capability:row.capabilityId ?? null,started:row.startedAt ?? row.seenAt ?? null,
      time:part(at,{hour:'2-digit',minute:'2-digit',second:'2-digit'}),state,exit:Number.isInteger(row.exitCode) ? row.exitCode : null,
      capture:row.captureStatus==='complete' || row.captureStatus==='incomplete' ? row.captureStatus : null,
      ...(row.capabilities?.length>1 ? {capabilities:row.capabilities.length} : {}),source:row.source==='live' ? 'live' : 'retained',joined:Boolean(row.joined),open,
      href:'/circuit/explorer?run='+row.runId+(plain(row.capabilityId) ? '&capability='+row.capabilityId : '')+(plain(row.namespaceId) ? '&namespace='+row.namespaceId : '')};
    if(!days.has(day)) days.set(day,[]);
    days.get(day).push(item);
    if(home && row.source==='live' && state==='running' && !row.joined && row.runId!==following && running.length<50) running.push(item);
  }
  return held('run-list',{$schema:'contracts/run-list.schema.json',scope:{capability,all:Boolean(all)},live:{count:rows.filter(r=>r.source==='live').length},retained,
    days:[...days].slice(0,400).map(([day,runs])=>({day,runs})),
    opening:opening ? {state:opening.state,id:String(opening.id).slice(0,80),...(opening.code ? {code:opening.code} : {})} : null,unread,
    running:home ? {following:following ? String(following).slice(0,80) : null,runs:running} : null});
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
