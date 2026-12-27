// The capability console's scene: the adapter's capability document (console-documents.js) drawn by
// the console's engine in each look, with the published scene node each drawn part stands for. Facts
// no read carries stay unread in the document; the run clock remains Explorer's.
import {wideView,blueprint,nodeView,language,estateView} from './console-layout.js';
import {capabilityDocument} from './console-documents.js';
import {runExecutions,executionGraph,executedScenarios,invokingNode,scopeExecution} from './nested-execution.js';
import {evidenceModel} from './run-evidence.mjs';
const draws={wide:(cap,runs)=>wideView(cap,runs),blueprint:(cap,runs)=>blueprint(cap,runs),node:(cap,runs)=>nodeView(cap,runs,[cap.id]),language:(cap,runs)=>language(cap,runs),
  estate:(cap,runs)=>estateView(cap,runs,null,new Map([[cap.id,cap]]),()=>runs,new Set([cap.id]))};
// One scenario read draws its own circuit. An execution that ran several of its
// capability's scenarios (selected one after another) is drawn from each of
// their reads in the order it ran them: the first one's input, every
// operation of each, and the last one's outcome. The details read, where it
// answered, adds what the scenario read does not carry.
//   drawing(look, runs) → the look drawn with the console's runs document (contracts/runs.schema.json)
export function scenarioConsole(deck,more=[],details=null) {
  const {document:cap,scenes,calls}=capabilityDocument([deck,...more],details);
  const views=new Map(),none={$schema:'contracts/runs.schema.json',capability:cap.id,runs:[],selections:null,unread:{}};
  function drawing(look,runs=none) {
    const draw=draws[look];
    if(!draw) throw new Error('Unknown circuit view.');
    const key=look+'|'+JSON.stringify(runs.runs[0] ?? null);
    if(!views.has(key)) { if(views.size>40) views.clear(); views.set(key,draw(cap,runs)); }
    return views.get(key);
  }
  const byLevel=new Map([...scenes].map(([key,scene])=>[key,{scene}]));
  // Navigation targets can summarize several shapes. Evidence belongs to the
  // precise published scene node, including the port and the outcome boundary.
  function evidenceId(node) {
    // Legends and result captions link to a level but have no testimony of their own.
    if(!node.part) return null;
    if(node.part==='then') return scenes.get('outcome-'+(cap.then.variants.length+1));
    if(node.part==='call') return calls.get(scenes.get('operation-'+node.steps?.[0]));
    if(node.end==='unmatched') return null;
    const q=new URLSearchParams(node.href);
    return scenes.get(q.get('at')+'-'+(q.get('n') || 1)) ?? null;
  }
  // A chip can span several scenarios. Keep each read's own boundaries and
  // revision for fixtures, even though the drawing joins their operations.
  const boards=more.length ? [deck,...more].map(d=>capabilityDocument([d]).document) : [cap];
  return {cap,scenes,drawing,byLevel,evidenceId,inspect:deck.inspect,boards};
}

// What the open run's estate draws. Every execution comes from the run's
// nested admissions; a capability's chip is drawn once the published reads of
// every scenario its executions ran are in, and an execution once the
// operation that invoked it is found in its invoker's drawn blueprint.
//   read(capabilityId, scenarioId|null, invocation) → {state:'ready',deck} | {state:'loading'} | {state:'error',error}
//   consoleOf(decks) → scenarioConsole(decks[0], decks.slice(1)), kept by the caller
//   notes: [{ capability, kind: unavailable (with error) | reading | unplaced (with host) }], each what keeps an execution undrawn
export function runEstate(run,{read,consoleOf,recorded}) {
  if(recorded) run=recorded.run;
  const all=runExecutions(run,recorded?.entry),chips=new Map();
  for(const x of all) {
    if(!chips.has(x.capability)) chips.set(x.capability,{capability:x.capability,executions:[]});
    chips.get(x.capability).executions.push(x);
  }
  for(const chip of chips.values()) {
    const fact=chip.executions[0].invocation;
    if(recorded) {
      try {
        const deck=recorded.scene(chip.capability,fact?.rootExecutionId);
        Object.assign(chip,{state:'ready',decks:[deck],scene:consoleOf([deck])});
      } catch(e) { Object.assign(chip,{state:'error',error:e.message}); }
      continue;
    }
    const base=read(chip.capability,fact?.scenarioId ?? null,fact);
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
  for(const capability of recorded?.missing ?? [])
    notes.push({capability,kind:'unavailable',error:'RUN_INVOCATION_MISMATCH'});
  for(const x of all) {
    const chip=chips.get(x.capability),parent=x.parent ? by.get(x.parent) : null;
    if(x.parent && !parent) continue;
    if(chip.state!=='ready') { notes.push(chip.state==='error' ? {capability:x.capability,kind:'unavailable',error:chip.error} : {capability:x.capability,kind:'reading'}); continue; }
    let at=-1;
    if(parent) {
      const host=chips.get(parent.capability),graph=executionGraph(run,parent.capability,parent.key ?? undefined);
      const node=host.decks.map(d=>invokingNode(d,graph,x.invocation)).find(Boolean);
      at=node ? host.scene.cap.authority.operations.findIndex(o=>host.scene.scenes.get('operation-'+o.ordinal)===node) : -1;
      if(at<0) { notes.push({capability:x.capability,kind:'unplaced',host:parent.capability}); continue; }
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

// When each step of a run ran on the run clock, for the marks its route carries (the circuit contract's trace marks),
// as the console's evidence model times it (run-evidence.mjs): by `${key} ${step}`, root for the execution the view is
// drawn for; and when that run returned. Null where no run clock times the run (a run still going).
const ms=v=>Math.round(v*1000)/1000;
const stepsOf=scenes=>new Map([...scenes].filter(([k])=>/^operation-[0-9]+$/.test(k)).map(([k,id])=>[id,Number(k.slice(10))]));
function spanInto(spans,key,step,i) {
  const k=key+' '+step,z=spans.get(k);
  spans.set(k,z ? {from:Math.min(z.from,ms(i.from)),to:Math.max(z.to,ms(i.to))} : {from:ms(i.from),to:ms(i.to)});
}
//   One capability's view: model, evidenceModel(deck, run, api) of the execution it is drawn for; scenes, its document's.
//   Its route returns where that scenario returned.
export function timingOf(scenes,model) {
  const t=model?.timeline;
  if(!Number.isFinite(t?.start)) return null;
  const step=stepsOf(scenes),spans=new Map();
  for(const i of model.operations) { const s=step.get(i.nodeId); if(s && Number.isFinite(i.from) && Number.isFinite(i.to)) spanInto(spans,'root',s,i); }
  return {spans,returned:Number.isFinite(t.window?.to) ? ms(t.window.to) : null};
}
//   The estate: each execution the plan keeps (runEstate), timed on each scenario its chip reads, over the whole run (its
//   records to its end, whatever prefix the estate draws); its route returns where the run's first execution returned.
export function estateTiming(run,plan,api=null) {
  // The run clock ends with the run (run-evidence.mjs onRunClock): a run still going times nothing yet.
  if(!run?.ended) return null;
  const spans=new Map();let start=null;
  plan.kept.forEach((x,i)=>{
    const chip=plan.chips.get(x.capability);
    if(chip?.state!=='ready') return;
    const scoped=scopeExecution(run,executionGraph(run,x.capability,x.key ?? undefined)),step=stepsOf(chip.scene.scenes);
    for(const d of chip.decks) {
      let model=null;
      try { model=evidenceModel(d,scoped,api); } catch { model=null; }
      if(!Number.isFinite(model?.timeline?.start)) continue;
      start??=model.timeline.start;
      for(const o of model.operations) { const s=step.get(o.nodeId); if(s && Number.isFinite(o.from) && Number.isFinite(o.to)) spanInto(spans,i===0 ? 'root' : x.key,s,o); }
    }
  });
  if(start==null) return null;
  const back=plan.kept[0]?.returnedAt;
  return {spans,returned:Number.isFinite(back) ? ms(back-start) : null};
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
  // A chip represents the latest invocation reached on this clock. Its own
  // receipt is independent of the outer run's state and of earlier calls.
  const latest=new Map(model.executions.map(x=>[x.capability,x]));
  const d=estateView(root.cap,runs,{executions:X,ms:model.ms ?? null},decls,
    id=>({runs:[],short:runs.runs[0].short,execution:latest.get(id)}),new Set(decls.keys()));
  // One status word per chip: what that capability's latest execution has reached. All three are drawn, each named
  // by its chip and kind (cm-st-card-2-pending), and statusesOf says which one each chip shows: an execution moving
  // on to its next phase shows another word and redraws nothing.
  const cards=new Map(X.map(x=>x.capability).filter((c,i,a)=>a.indexOf(c)===i).map((c,i)=>['card-'+(i+1),c]));
  const statuses=d.status.map(s=>({capability:cards.get(s.card),kind:s.kind,name:'cm-st-'+s.card+'-'+s.kind}));
  d.status.forEach((s,i)=>{ s.word.class+=' cm-st '+statuses[i].name; });
  // Which capability each card is (the playback export reads it), kept with the drawing, not drawn: the circuit contract
  // allows no member beyond what is drawn.
  Object.defineProperty(d,'cards',{value:cards});
  Object.defineProperty(d,'inspectors',{value:new Map([...scenes].map(([id,s])=>[id,s.inspect]))});
  Object.defineProperty(d,'fixtureBoards',{value:{runId:model.run.id,byChip:new Map([...scenes].map(([id,s])=>[id,s.boards]))}});
  delete d.status;
  // The executions the dot's route goes through (traceOf), kept with the drawing.
  Object.defineProperty(d,'executions',{value:X});
  Object.defineProperty(d,'statuses',{value:statuses});
  return d;
}

// Which status word each chip of an estate drawing shows: the one its capability's latest execution has reached.
//   executions: [{ capability, phase }], in the order the run admitted them → [{ name, on }]
export function statusesOf(d,executions) {
  const phase=new Map(executions.map(x=>[x.capability,x.phase]));
  return (d?.statuses ?? []).map(s=>({name:s.name,on:s.kind===(phase.get(s.capability) ?? 'received')}));
}
