// Adapt the published scenario read to the console layout. Unknown catalogue,
// caller, field and run facts must stay unknown. The run clock remains Explorer's.
import {layoutEngine} from './console-layout.js';
import {V,marks} from './console-design.js';
import {runExecutions,executionGraph,executedScenarios,invokingNode} from './nested-execution.js';
// Facts a published scenario read does not carry stay explicitly unavailable.
const unread={filled:'Catalogue completeness unavailable','label-newest':'Label comparison unavailable',
  'words-in-columns':'Catalogue comparison unavailable','no-caller':'Caller list unavailable',
  'callers-none':'Caller list unavailable',fields:'{n} fields shown',unobserved:'See Runs for execution evidence',
  'state-none':'DECLARATION','pop-runs':'Open Runs for execution evidence',unreached:'Outcome evidence unavailable',
  'declared-provider':'Provider / platform'};
// Before a run is open, the estate view draws the selected declaration alone.
const engine=layoutEngine({...V.words,...unread,
  'estate-head-one':'Estate · selected declaration','estate-own':'Execution circuits appear as the run reaches them.',
  'estate-trace':'Declared scenario','estate-root':'Selected capability','estate-executions':'{ops} declared operations',
  'estate-distinct-1':'Invocation count unavailable'});
// With a run open, the estate view uses the design's own words for its executions.
const runEngine=layoutEngine({...V.words,...unread});
const mark=id=>Object.hasOwn(marks,id)?id:null;
const unavailable='Unavailable';
// One scenario read draws its own circuit. An execution that ran several of its
// capability's scenarios (selected one after another) is drawn from each of
// their reads in the order it ran them: the first one's input, every
// operation of each, and the last one's outcome.
export function scenarioConsole(deck,more=[]) {
  const decks=[deck,...more];
  const nodes=new Map(decks.flatMap(d=>d.nodes ?? []).map(n=>[n.id,n]));
  const boundaryOf=d=>d.observationMap?.boundaries?.find(b=>b.scenarioId===d.scenarioId);
  const boundary=boundaryOf(deck),last=boundaryOf(decks.at(-1));
  if(!boundary || !last) throw new Error('The selected scenario has no published boundary.');
  const ports=new Map(),calls=new Map();
  for(const slide of decks.flatMap(d=>d.slides ?? [])) for(const p of slide.blueprint?.providerPorts ?? []) {
    if(!ports.has(p.operationId)) ports.set(p.operationId,new Set());
    ports.get(p.operationId).add(p.providerId);
    if(p.portNodeId) calls.set(p.operationId,p.portNodeId);
  }
  const providers=new Map(), bindings=new Map(decks.flatMap(d=>d.operationBindings ?? []).map(b=>[b.nodeId,b]));
  const operations=decks.flatMap(d=>(d.nodes ?? []).filter(n=>n.kind==='operation' &&
    (!n.scenarioId || n.scenarioId===d.scenarioId || n.scenarioIds?.includes(d.scenarioId)))
    .sort((a,b)=>(bindings.get(a.id)?.ordinal ?? a.ordinal)-(bindings.get(b.id)?.ordinal ?? b.ordinal)))
    .filter((node,i,all)=>all.findIndex(n=>n.id===node.id)===i)
    .map((node,i)=>{
      const b=bindings.get(node.id) ?? {}, candidates=ports.get(node.id);
      const key=candidates?.size===1?[...candidates][0]:null;
      const provider=nodes.get(key) ?? nodes.get('provider:'+b.providerId);
      const id=provider?.id ?? b.providerId ?? b.platformId ?? unavailable;
      if(!providers.has(id)) providers.set(id,{id,name:provider?.label ?? id,role:'platform',operations:0,
        scene:provider?.id,emblem:mark(b.providerId ?? provider?.semanticId)});
      providers.get(id).operations++;
      return {ordinal:i+1,id:node.semanticId ?? node.id,scene:node.id,name:node.label ?? node.id,
        port:b.portId ?? node.portId ?? unavailable,platform:b.platformId ?? unavailable,kind:'other',provider:id,
        emblem:providers.get(id).emblem,binding:b};
    });
  if(!operations.length) throw new Error('No operations were returned for this scenario.');
  const authority=nodes.get(operations[0].scene)?.authorityId;
  const cap={partial:true,id:deck.capabilityId,emblem:mark(deck.capabilityId),status:{},dependents:[],neighbours:{},
    authority:{id:authority ?? unavailable,version:unavailable,operations},providers:[...providers.values()],
    scenario:{event:{id:nodes.get(boundary.eventNodeId)?.label ?? deck.scenarioId,state:'Declared',scene:boundary.eventNodeId}},
    given:{contract:boundary.inputContractId,scene:boundary.inputNodeId,fields:(boundary.fields ?? []).map(f=>({
      name:f.caption ?? f.path ?? f.nodeId,type:Object.hasOwn(V.glyphs,f.type)?f.type:'any',required:f.required,scene:f.nodeId}))},
    then:{contract:last.outcomeContractId,scene:last.outcomeNodeId,statuses:[],
      variants:(last.variants ?? []).map(v=>({id:v.variantId ?? v.caption,classification:v.classification,scene:v.nodeId}))}};
  cap.then.statuses=cap.then.variants.map(v=>v.id);
  const views={},history={runs:[]};
  function drawing(look) {
    if(views[look]) return views[look];
    if(cap.then.variants.some(v=>!['success','failure'].includes(v.classification)))
      throw new Error('Outcome classifications are incomplete. Use the published execution circuit.');
    if(look==='estate') {
      const d=engine.estateView(cap,history,null,new Map([[cap.id,cap]]),()=>history,new Set([cap.id]));
      d.words=d.words.filter(w=>!d.status.some(x=>x.word===w));
      delete d.status;
      return views[look]=d;
    }
    const draw={wide:engine.wideView,blueprint:engine.blueprint,node:engine.nodeView,language:engine.language}[look];
    if(!draw) throw new Error('Unknown circuit view.');
    return views[look]=draw(cap,history,[cap.id]);
  }
  const groups={operation:operations,provider:cap.providers,field:cap.given.fields,given:[cap.given],event:[cap.scenario.event],
    outcome:[...cap.then.variants,{id:V.words.unmatched,scene:cap.then.scene}]};
  const byLevel=new Map();
  for(const [kind,items] of Object.entries(groups)) items.forEach((item,i)=>byLevel.set(kind+'-'+(i+1),item));
  // Navigation targets can summarize several shapes. Evidence belongs to the
  // precise published scene node, including the port and the outcome boundary.
  function evidenceId(node) {
    // Legends and result captions link to a level but have no testimony of their own.
    if(!node.part) return null;
    if(node.part==='then') return cap.then.scene;
    if(node.part==='call') return calls.get(operations[node.steps?.[0]-1]?.scene);
    if(node.end==='unmatched') return null;
    const q=new URLSearchParams(node.href);
    return byLevel.get(q.get('at')+'-'+(q.get('n') || 1))?.scene;
  }
  return {cap,views,drawing,groups,byLevel,evidenceId};
}

// The scenario read carries fewer facts than a complete console declaration.
// Project only those facts into the same trail, sibling controls and vitals.
export function sceneLevels({cap,groups},count) {
  const levels={}, ops=groups.operation;
  const to=(at,n=1)=>'at='+at+'&n='+n;
  function add(at,n,title,sub,parent,emblem,glyph=V.kinds[at]?.glyph ?? 'info') {
    const list=levels[at+'-'+(n-1)];
    const item={title,sub,glyph,emblem,tone:'quiet',facts:[],actions:[],
      trail:[...(parent?.trail ?? []),{label:title,glyph,to:to(at,n)}]};
    if(list) { list.next=to(at,n);item.prev=to(at,n-1); }
    levels[at+'-'+n]=item;
    if(parent) parent.facts.push({label:V.kinds[at]?.label ?? at,value:title,about:sub,glyph,mark:emblem,tone:'quiet',to:to(at,n)});
    return item;
  }
  const root=add('circuit',1,cap.id,V.views.wide.about,null,cap.emblem);
  const boundary=add('boundary',1,cap.id,'Declaration',root,cap.emblem);
  boundary.actions.push({glyph:'rows',text:'Declaration sections',to:to('sections')});
  const given=add('given',1,cap.given.contract || 'Given',groups.field.length+' published fields',root);
  groups.field.forEach((f,i)=>add('field',i+1,f.name,f.required==null?'Requirement unavailable':f.required?'Required':'Optional',given));
  add('event',1,cap.scenario.event.id,'Declared event',root);
  const authority=add('authority',1,cap.authority.id,ops.length+' operations',root);
  const providers=groups.provider.map((p,i)=>add('provider',i+1,p.name,p.operations+' operations',root,p.emblem));
  let page;
  ops.forEach((op,i)=>{
    if(i%V.page===0) page=add('page',1+i/V.page,'Operations '+(i+1)+'–'+Math.min(i+V.page,ops.length),cap.id,authority);
    // As the design draws an operation: by the glyph of its kind.
    const level=add('operation',i+1,op.name,op.port,page,op.emblem,V.glyphs[op.kind] ?? op.kind);
    const j=groups.provider.findIndex(p=>p.id===op.provider);
    providers[j].facts.push(page.facts.at(-1));
    level.facts.push({label:'Provider',value:providers[j].title,about:op.platform,glyph:providers[j].glyph,tone:'quiet',to:to('provider',j+1)});
  });
  groups.outcome.forEach((v,i)=>add('outcome',i+1,v.id,v.classification ?? cap.then.contract,root));
  add('observe',1,'Runs','Inspect the selected scenario in run history.',root);
  add('change',1,'Change set','Proposals in this open workspace',root).count=count;
  // The picture already links to each part. Keep the opening lens short.
  root.facts=root.facts.filter(f=>['at=boundary&n=1','at=observe&n=1','at=change&n=1'].includes(f.to));
  root.facts.at(-1).value=String(count);
  return levels;
}

// What the open run's estate draws. Every execution comes from the run's
// nested admissions; a capability's chip is drawn once the published reads of
// every scenario its executions ran are in, and an execution once the
// operation that invoked it is found in its invoker's drawn blueprint.
//   read(capabilityId, scenarioId|null, invocation) → {state:'ready',deck} | {state:'loading'} | {state:'error',error}
//   consoleOf(decks) → scenarioConsole(decks[0], decks.slice(1)), kept by the caller
export function runEstate(run,{read,consoleOf}) {
  const all=runExecutions(run),chips=new Map();
  for(const x of all) {
    if(!chips.has(x.capability)) chips.set(x.capability,{capability:x.capability,executions:[]});
    chips.get(x.capability).executions.push(x);
  }
  for(const chip of chips.values()) {
    const fact=chip.executions[0].invocation,base=read(chip.capability,fact?.scenarioId ?? null,fact);
    if(base?.state!=='ready') { Object.assign(chip,{state:base?.state ?? 'loading',error:base?.error}); continue; }
    const ids=[base.deck.scenarioId];
    for(const x of chip.executions)
      for(const id of executedScenarios(executionGraph(run,chip.capability,x.key ?? undefined),base.deck)) if(!ids.includes(id)) ids.push(id);
    const reads=ids.map(id=>id===base.deck.scenarioId ? base : read(chip.capability,id,fact));
    const failed=reads.find(r=>r?.state==='error');
    if(failed) { Object.assign(chip,{state:'error',error:failed.error}); continue; }
    if(reads.some(r=>r?.state!=='ready')) { chip.state='loading'; continue; }
    try { Object.assign(chip,{state:'ready',decks:reads.map(r=>r.deck),scene:consoleOf(reads.map(r=>r.deck))}); }
    catch(e) { Object.assign(chip,{state:'error',error:e.message}); }
  }
  const by=new Map(),kept=[],notes=[];
  for(const x of all) {
    const chip=chips.get(x.capability),parent=x.parent ? by.get(x.parent) : null;
    if(x.parent && !parent) continue;
    if(chip.state!=='ready') { notes.push({capability:x.capability,why:chip.state==='error' ? 'its scenario is unavailable ('+chip.error+')' : 'reading its scenario'}); continue; }
    let at=-1;
    if(parent) {
      const host=chips.get(parent.capability),graph=executionGraph(run,parent.capability,parent.key ?? undefined);
      const node=host.decks.map(d=>invokingNode(d,graph,x.invocation)).find(Boolean);
      at=node ? host.scene.cap.authority.operations.findIndex(o=>o.scene===node) : -1;
      if(at<0) { notes.push({capability:x.capability,why:'the operation that invoked it is not found in '+parent.capability+'’s published scenarios'}); continue; }
      if(!parent.calls.has(at)) parent.calls.set(at,[]);
      parent.calls.get(at).push(x.key);
    }
    const item={...x,by:parent ? chips.get(parent.capability).scene.cap.authority.operations[at].name : null,calls:new Map()};
    by.set(x.key,item);kept.push(item);
  }
  // Timed from the first call admitted to the last answer returned, once every execution has returned.
  const admitted=kept.map(x=>x.admittedAt).filter(Number.isFinite),back=kept.map(x=>x.returnedAt);
  const ms=run?.ended && admitted.length && kept.length===all.length && back.every(Number.isFinite) ? Math.max(...back)-Math.min(...admitted) : null;
  return {all,chips,kept,notes,hidden:all.length-kept.length-notes.length,ms};
}

// The last run across the estate, as the design draws it: every capability the
// run executed is a chip holding its own scenario blueprint, in the order the
// run first reached it, with each observed invocation drawn from the provider
// that made it into the Given of the capability it reached. Executions and
// calls come only from the kernel's retained nested admissions; each chip's
// blueprint comes from that capability's published scenario read.
//   model: { run:{id,state}, ms, executions:[{key,capability,parent,depth,by,calls:Map<opIndex,childKey[]>,phase}] }
//   scenes: Map<capabilityId, scenarioConsole(...)>, the root's included
export function estateDrawing(root,model,scenes) {
  const decls=new Map([...scenes].map(([id,s])=>[id,s.cap]));
  const X=model.executions.map(x=>({key:x.key,capability:x.capability,parent:x.parent,depth:x.depth,by:x.by,admitted:null,returned:null,
    operations:decls.get(x.capability).authority.operations.map((o,i)=>x.calls.has(i)
      ? {id:o.name,role:'call',calls:x.calls.get(i)} : {id:o.name,role:'step'})}));
  const runs={runs:[{id:model.run.id,short:String(model.run.id).slice(0,8),state:model.run.state}]};
  const d=runEngine.estateView(root.cap,runs,{executions:X,ms:model.ms ?? null},decls,()=>({runs:[]}),new Set(decls.keys()));
  // One status word per chip: what that capability's latest execution has reached.
  const phase=new Map(model.executions.map(x=>[x.capability,x.phase]));
  const cards=new Map(X.map(x=>x.capability).filter((c,i,a)=>a.indexOf(c)===i).map((c,i)=>['card-'+(i+1),c]));
  const shown=new Set(d.status.filter(s=>s.kind===(phase.get(cards.get(s.card)) ?? 'received')).map(s=>s.word));
  d.words=d.words.filter(w=>!d.status.some(s=>s.word===w) || shown.has(w));
  d.cards=cards;
  delete d.status;
  return d;
}
