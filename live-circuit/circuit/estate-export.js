// The estate playback export: one run's estate playback with everything it is drawn from, and the tie-out that holds
// each layer against the others (contracts/estate-export.schema.json). Both clients build it from what the console
// holds, and Node verifies it again from its sources alone (verify-estate-export.mjs).
//
// The sources are the API host's: the run's records, its run read and every scenario read its executions ran. Every
// layer is derived from them by the console's own code, so the playback in the export is the one the console draws:
//   evidence      each execution the kernel's nested admissions name, the steps its testimony shows it ran, its
//                 outcome and its timing on the run clock (nested-execution.js, deck-trace.js)
//   scenarios     each scenario read's circuit blueprint: its boundary and its operations
//   capabilities  each capability's document (console-documents.js capabilityDocument, as console-scene.js draws it)
//   playback      the estate drawing of the whole run with its route, lights and statuses (console-scene.js,
//                 console-layout.js), its clock, and where a replay's run clock binds the dot at each instant a step
//                 of the run starts (console-layout.js placeOf, as maintenance.js places it)
// Every rule (RULES, and data/console.json runs tie-out for its words) is checked, and each departure is a finding.
// Nothing here reads, admits or writes: the console reads the sources before it exports.
import {C,contracts} from './console-data.js';
import {problems} from './contract-check.js';
import {newRun,observeRecord,applyRecord,capturedTimestamp} from './deck-trace.js';
import {runExecutions,executionGraph,executedScenarios,invokingNode,scopeExecution,createExecutionPrefix} from './nested-execution.js';
import {scenarioConsole,runEstate,estateDrawing,statusesOf} from './console-scene.js';
import {traceOf,runOf,placeOf,stepOf} from './console-layout.js';
import {runFromEvidence} from './console-documents.js';
import {evidenceModel,runReplayTimeline} from './run-evidence.mjs';
import {buildTraversal,traversalState} from './traversal.js';

export const FORMAT='sfx-estate-playback-export.v1';
const TOOL='live-circuit/circuit/estate-export.js';
// Two instants are the same within the coarser of the two clocks' resolution: the kernel stamps admissions to the
// millisecond, testimony to a tenth of a microsecond.
const TOLERANCE=1;
// The tie-out's rules, in the order it holds them, each with the layers it ties.
export const RULES=[
  ['export-contract',['export']],
  ['export-reproduces',['export']],
  ['evidence-run',['evidence']],
  ['evidence-timing',['evidence']],
  ['scenario-reads',['evidence','scenario']],
  ['testimony-bound',['evidence','scenario']],
  ['invocation-bound',['evidence','scenario']],
  ['outcome-declared',['evidence','scenario']],
  ['capability-contract',['capability']],
  ['capability-operations',['scenario','capability']],
  ['capability-boundary',['scenario','capability']],
  ['playback-contract',['playback']],
  ['playback-cards',['evidence','capability','playback']],
  ['playback-executions',['evidence','capability','playback']],
  ['route-order',['evidence','playback']],
  ['lights-evidence',['evidence','capability','playback']],
  ['statuses-evidence',['evidence','playback']],
  ['playback-clock',['evidence','playback']],
  ['playback-placement',['evidence','playback']]
].map(([id,layers])=>({id,layers}));

const round=v=>Math.round(v*1000)/1000;
const bare=id=>String(id ?? '').replace(/^s(?:fx|da)-api:/,'');
const boundaryOf=d=>d?.observationMap?.boundaries?.find(b=>b.scenarioId===d.scenarioId) ?? null;
const lit=values=>{ const s=String(values).split(';').at(-1).trim(); return s==='cm-lt' ? 'idle' : s.replace(/^cm-lt cm-lt-/,''); };
const said=v=>Array.isArray(v) ? v.map(said).join(', ') : v && typeof v==='object' ? ('key' in v ? (v.capability ?? v.key)+' step '+v.step : JSON.stringify(v)) : String(v);

// The scenario read as the export keeps it: each slide without its image, which its svg gives again.
function kept(read) {
  const plain=slides=>slides?.map(({imageUrl,...slide})=>slide);
  return {...read,slides:plain(read.slides) ?? [],...(read.detailSlides ? {detailSlides:plain(read.detailSlides)} : {})};
}

// The sources, as the console holds them: each record once, without the API event it was made from; each scenario
// read once, by its capability and scenario.
function sourcesOf({records,api,reads}) {
  const scenarios=new Map();
  for(const d of reads ?? []) if(d?.capabilityId && d.scenarioId && !scenarios.has(d.capabilityId+'\n'+d.scenarioId))
    scenarios.set(d.capabilityId+'\n'+d.scenarioId,{capability:d.capabilityId,scenario:d.scenarioId,namespace:d.namespaceId ?? null,snapshot:d.snapshotDigest,read:kept(d)});
  return {run:api ?? null,records:records.map(({apiEvent,...record})=>record),scenarios:[...scenarios.values()]};
}

// Every layer, from the sources alone.
export function derive(sources) {
  const runs=[];
  for(const r of sources.records) observeRecord(runs,r,Date.parse(r.receivedAt ?? '') || 0);
  const id=sources.run?.runId;
  const run=(id && runs.find(r=>bare(r.id)===bare(id) || bare(r.startRecord.runId)===bare(id))) ?? runs[0] ?? null;
  const decks=new Map(sources.scenarios.map(s=>[s.capability+'\n'+s.scenario,s.read]));
  // A capability's read with no scenario named is its root scenario's, as the API host answers it.
  const deckOf=(c,s)=>s ? decks.get(c+'\n'+s) : sources.scenarios.find(x=>x.capability===c && x.read.scenarioId===x.read.rootScenarioId)?.read;
  const read=(c,s)=>{ const d=deckOf(c,s); return d ? {state:'ready',deck:d} : {state:'error',error:'unread'}; };
  const consoles=new Map();
  const consoleOf=ds=>{ const k=ds.map(d=>d.capabilityId+'/'+d.scenarioId).join('|'); if(!consoles.has(k)) consoles.set(k,scenarioConsole(ds[0],ds.slice(1))); return consoles.get(k); };
  const evidence=evidenceOf(run,sources.run,deckOf,consoleOf);
  const scenarios=sources.scenarios.map(s=>blueprintOf(s.read));
  const plan=run ? runEstate(run,{read,consoleOf}) : null;
  const capabilities=plan ? [...plan.chips.values()].filter(c=>c.state==='ready').map(chip=>({capability:chip.capability,scenarios:chip.decks.map(d=>d.scenarioId),
    document:chip.scene.cap,operations:chip.scene.cap.authority.operations.map(o=>chip.scene.scenes.get('operation-'+o.ordinal) ?? '')})) : [];
  let playback=null;
  try { playback=playbackOf(run,sources.run,plan,evidence,deckOf,read,consoleOf); } catch { playback=null; }
  return JSON.parse(JSON.stringify({evidence,scenarios,capabilities,playback}));
}

// The run clock: from the run's admission, where the run read publishes it, else the observer's start, to its
// completion, else the observer's end (run-evidence.mjs onRunClock).
function clockOf(run,api) {
  const observedStart=capturedTimestamp(run?.startedAt),end=run?.events.findLast(e=>e.record.kind==='run-end')?.record.payload?.at;
  const observedEnd=capturedTimestamp(end ?? run?.events.at(-1)?.record.receivedAt);
  const state=api && bare(api.runId)===bare(run?.id) ? api : null;
  const admission=capturedTimestamp(state?.admittedAt),completion=capturedTimestamp(state?.completedAt);
  const admitted=Number.isFinite(admission) && admission<=observedStart,completed=Number.isFinite(completion) && completion>=observedEnd;
  const start=admitted ? admission : observedStart,stop=completed ? completion : observedEnd;
  return {start,startedAt:admitted ? state.admittedAt : run?.startedAt ?? '',length:round(stop-start),scope:admitted && completed ? 'whole-run' : 'partial-run'};
}

// Each execution as its evidence says it.
function evidenceOf(run,api,deckOf,consoleOf) {
  const clock=clockOf(run,api),on=v=>Number.isFinite(v) ? round(v-clock.start) : null;
  const all=run && !run.ambiguous ? runExecutions(run) : [];
  const returns=new Map();
  for(const {record} of run?.events ?? []) { const p=record.payload; if(p?.observationType==='execution-outcome-returned.v1' && p.rootExecutionId && !returns.has(p.rootExecutionId)) returns.set(p.rootExecutionId,p); }
  const byKey=new Map(),cellSpans=new Map();
  for(const t of run?.cells.values() ?? []) if(t.cellExecutionId) cellSpans.set(t.cellExecutionId,{from:on(capturedTimestamp(t.startedAt)),to:on(capturedTimestamp(t.completedAt))});
  const executions=all.map(x=>{
    const graph=executionGraph(run,x.capability,x.key ?? undefined),fact=x.invocation;
    const base=deckOf(x.capability,fact?.scenarioId ?? null);
    const ran=base ? executedScenarios(graph,base) : [];
    const scenarios=base ? (ran.length ? [...new Set([base.scenarioId,...ran])] : [base.scenarioId]) : fact?.scenarioId ? [fact.scenarioId] : [];
    const ds=scenarios.map(s=>deckOf(x.capability,s));
    const scene=ds.length && ds.every(Boolean) ? safely(()=>consoleOf(ds)) : null;
    const stepOfNode=new Map(scene ? scene.cap.authority.operations.map(o=>[scene.scenes.get('operation-'+o.ordinal),o.ordinal]) : []);
    // Each testimony ties to the node its own cell's address binds, else its nearest bound parent cell's.
    const bound=new Map();
    for(const d of ds.filter(Boolean)) for(const b of d.observationMap?.bindings ?? []) bound.set(b.semanticAddress+'\n'+b.altitude,b.nodeId);
    const cells=new Map((graph?.cells ?? []).map(c=>[c.cellId,c]));
    const testimony={own:0,parent:0,unbound:0,unplanned:0},spans=new Map();
    const owned=graph ? scopeExecution(run,graph).cells.values() : [];
    for(const t of owned) {
      let cell=cells.get(t.cellId);
      if(!cell || cell.semanticAddress!==t.semanticAddress || cell.altitude!==t.cellAltitude) { testimony.unplanned++; continue; }
      const seen=new Set();let hops=0;
      while(cell && !bound.has(cell.semanticAddress+'\n'+cell.altitude) && !seen.has(cell.cellId)) { seen.add(cell.cellId); cell=cells.get(cell.parentCellId); hops++; }
      if(!cell) { testimony.unbound++; continue; }
      testimony[hops ? 'parent' : 'own']++;
      const step=stepOfNode.get(bound.get(cell.semanticAddress+'\n'+cell.altitude));
      if(!step) continue;
      const from=on(capturedTimestamp(t.startedAt ?? t.observedAt)),to=on(capturedTimestamp(t.completedAt ?? t.observedAt));
      const z=spans.get(step) ?? {step,node:stepOfNode.size ? [...stepOfNode].find(([,s])=>s===step)[0] : '',from,to,failed:false};
      z.from=Math.min(z.from,from);z.to=Math.max(z.to,to);
      z.failed||=Boolean(t.disposition && t.disposition!=='completed');
      spans.set(step,z);
    }
    const parent=x.parent!=null ? byKey.get(x.parent) : null;
    let step=null;
    if(fact && parent) {
      const pg=executionGraph(run,parent.capability,parent.key ?? undefined),pds=parent.scenarios.map(s=>deckOf(parent.capability,s)).filter(Boolean);
      const pscene=pds.length===parent.scenarios.length && pds.length ? safely(()=>consoleOf(pds)) : null;
      const node=pds.map(d=>invokingNode(d,pg,fact)).find(Boolean);
      step=pscene && node ? pscene.cap.authority.operations.find(o=>pscene.scenes.get('operation-'+o.ordinal)===node)?.ordinal ?? null : null;
    }
    const r=returns.get(x.key);
    const item={key:x.key,capability:x.capability,parent:x.parent,depth:x.depth,
      invocation:fact ? {scenario:fact.scenarioId ?? null,namespace:fact.namespaceId ?? null,cell:fact.invokingCellId,cellExecution:fact.invokingCellExecutionId,
        at:on(capturedTimestamp(fact.observedAt)),step,span:cellSpans.get(fact.invokingCellExecutionId) ?? null} : null,
      admitted:on(x.admittedAt),returned:on(x.returnedAt),phase:x.phase,
      outcome:r ? {variant:r.outcomeVariant ?? null,contract:r.outcomeContractId ?? null,disposition:r.disposition ?? null} : null,
      scenarios,steps:[...spans.values()].sort((a,b)=>a.step-b.step),testimony};
    byKey.set(x.key,item);
    return item;
  });
  return {run:{id:String(run?.id ?? ''),started:String(run?.startedAt ?? ''),ended:Boolean(run?.ended),held:Boolean(run?.ambiguous),
      exit:Number.isInteger(run?.exitCode) ? run.exitCode : null,graphs:run?.graphs?.size ?? 0},
    clock:{start:clock.startedAt,length:clock.length,scope:clock.scope},executions};
}
function safely(f) { try { return f(); } catch { return null; } }

// One scenario read's circuit blueprint: its boundary and its operation nodes in the order its bindings run them.
function blueprintOf(d) {
  const b=boundaryOf(d),bindings=new Map((d.operationBindings ?? []).map(x=>[x.nodeId,x]));
  const operations=(d.nodes ?? []).filter(n=>n.kind==='operation' && (!n.scenarioId || n.scenarioId===d.scenarioId || n.scenarioIds?.includes(d.scenarioId)))
    .sort((a,c)=>(bindings.get(a.id)?.ordinal ?? a.ordinal)-(bindings.get(c.id)?.ordinal ?? c.ordinal)).map(n=>({node:n.id,label:n.label ?? n.id}));
  return {capability:d.capabilityId,scenario:d.scenarioId,namespace:d.namespaceId ?? null,snapshot:d.snapshotDigest,input:b?.inputContractId ?? null,output:b?.outcomeContractId ?? null,
    variants:(b?.variants ?? []).map(v=>v.variantId ?? v.caption),operations};
}

// The estate playback of the whole run, as the console draws it, and where its replay binds the dot.
function playbackOf(run,api,plan,evidence,deckOf,read,consoleOf) {
  if(!run || !plan?.kept.length || plan.notes.length || plan.hidden) return null;
  const rootCap=plan.kept[0].capability,rootDeck=deckOf(rootCap,null);
  if(!rootDeck) return null;
  const scene=consoleOf([rootDeck]),runId=bare(api?.runId ?? run.id);
  const declsOf=p=>new Map(p.kept.map(x=>[x.capability,p.chips.get(x.capability).scene]));
  // The run the console opens on the root's scenario: one that returned while its run goes on is drawn returned.
  const rootGraph=executionGraph(run,rootCap),scoped=scopeExecution(run,rootGraph);
  const model=evidenceModel(rootDeck,scoped,api ?? null);
  let opened=runFromEvidence(scene.cap,scene.scenes,model,'/workspace/runs/'+runId);
  if(opened.state==='running' && model.terminal) opened=runFromEvidence(scene.cap,scene.scenes,model,'/workspace/runs/'+runId,{scoped:true});
  if(opened.state==='running') opened.steps=Math.max(1,...(evidence.executions[0]?.steps ?? []).map(s=>s.step));
  const draw=(p,ended)=>{
    const d=estateDrawing(scene,{run:{id:runId,state:ended ? 'completed' : 'running'},ms:p.ms,executions:p.kept},declsOf(p));
    const t=traceOf('estate',d,opened,runOf(scene.cap,opened),scene.cap.authority.operations.length,d.executions);
    d.trace=t?.trace ?? null;d.lights=t?.lights ?? [];
    return d;
  };
  const d=draw(plan,run.ended);
  const byHit=new Map(d.nodes.map(n=>[n.hit,n]));
  const name=n=>String(n.label).replace(/^[0-9]+ · /,'');
  const cards=[...d.cards].map(([card,capability])=>({card,capability,operations:d.nodes.filter(n=>n.card===card && n.part==='operation')
    .sort((a,b)=>(a.steps?.[0] ?? 0)-(b.steps?.[0] ?? 0)).map(name)}));
  const lights=d.lights.map(l=>{ const n=byHit.get(l.hit); return {node:n?.id ?? '',card:n?.card ?? null,part:n?.part ?? null,step:n?.steps?.length===1 ? n.steps[0] : null,final:lit(l.values)}; });
  const status=statusesOf(d,plan.kept),statuses=d.statuses.map(s=>({capability:s.capability,kind:s.kind,on:Boolean(status.find(w=>w.name===s.name)?.on)}));
  const calls=d.anchors.filter(a=>a.part==='port-out' && a.to).map(a=>({from:a.card,to:a.to}));
  // A replay: the root's scenario on its replay clock (circuit-runtime.js), the estate drawn from the run's
  // records up to the clock (maintenance.js runSource), and the dot placed by the root's step under way.
  const timeline=runReplayTimeline(rootDeck,scoped,api ?? null),traversal=buildTraversal(rootDeck,scoped,timeline);
  const prefixOf=createExecutionPrefix(run),drawn=new Map();
  const instants=[...new Set(evidence.executions.flatMap(x=>x.steps.map(s=>round((s.from+s.to)/2))))].sort((a,b)=>a-b);
  const replayed=newRun(scoped.startRecord),frames=timeline.frames.slice().sort((a,b)=>a.at-b.at);
  let next=0;
  const placement=instants.map(at=>{
    // The replay clock and the run clock start at the same instant (run-evidence.mjs onRunClock, clockOf).
    const position=at+clockStart(evidence)-timeline.start;
    while(next<frames.length && frames[next].at<=position) for(const r of frames[next++].records) applyRecord(replayed,r);
    const t=traversalState(traversal,{position,run:replayed});
    const src=prefixOf(timeline.start+position),p=runEstate(src,{read,consoleOf});
    const key=p.kept.map(x=>x.key).join('\n')+(src.ended ? '\nended' : '');
    if(!drawn.has(key)) drawn.set(key,p.kept.length && !p.notes.length ? draw(p,src.ended) : null);
    const shown=drawn.get(key);
    if(!shown?.trace) return {at,bound:'start'};
    const f=placeOf(shown.trace,{key:shown.executions?.[0]?.key ?? 'root',step:stepOf(t,scene.scenes),running:opened.state==='running',replaying:true,terminal:Boolean(t.terminal)});
    return {at,bound:boundOf(shown.trace,f)};
  });
  const {cards:_,...drawing}=d;
  return {look:'estate',cards,executions:d.executions.map(x=>({key:x.key,capability:x.capability,parent:x.parent,by:x.by,
      operations:x.operations.map(o=>({id:o.id,role:o.role,...(o.calls ? {calls:o.calls} : {})}))})),
    clock:{length:round(timeline.duration),timed:plan.ms==null ? null : round(plan.ms)},
    route:d.trace ? {seconds:d.trace.seconds,end:d.trace.marks.end,marks:d.trace.marks.steps} : {seconds:0,end:0,marks:[]},
    lights,statuses,calls,placement,drawing};
}
// The run clock's start in epoch milliseconds, as the evidence layer gives it.
const clockStart=e=>capturedTimestamp(e.clock.start);
// The mark a place on the drawing's clock binds the dot for: the route's end, a step's mark, or its start.
function boundOf(trace,f) {
  if(f>=1 || f>=trace.marks.end) return 'end';
  const marks=trace.marks.steps;
  const exact=marks.find(m=>m.t===f);
  if(exact) return {key:exact.key,step:exact.step};
  const before=marks.filter(m=>m.t<=f).at(-1);
  return before ? {key:before.key,step:before.step} : 'start';
}

// ---- The tie-out ----

// Every rule held across the layers, each finding said in the console's words.
export function tieOut(layers,sources,{exportProblems=[],reproduce=[]}={}) {
  const findings=[],counts=new Map(RULES.map(r=>[r.id,0]));
  const W=C.runs['tie-out'].rules;
  const find=(rule,f)=>{
    // Each {value} filled; a [segment] is said only where the finding holds every value it names.
    const held=k=>f[k]!==undefined && f[k]!==null;
    const text=W[rule].found.replace(/\[([^[\]]*)\]/g,(_,inner)=>[...inner.matchAll(/\{([a-z]+)\}/g)].every(([,k])=>held(k)) ? inner : '')
      .replace(/\{([a-z]+)\}/g,(_,k)=>held(k) ? said(f[k]) : '');
    findings.push({rule,said:text,...Object.fromEntries(Object.entries(f).filter(([,v])=>v!==undefined))});
  };
  const check=(rule,n=1)=>counts.set(rule,counts.get(rule)+n);
  // A contract's problems, each its own finding: where (its JSON path) and what is wrong there.
  const departs=(rule,f,ps)=>{ for(const p of ps) { const i=p.indexOf(': '); find(rule,{...f,node:i<0 ? '$' : p.slice(0,i),found:i<0 ? p : p.slice(i+2)}); } };
  const {evidence,scenarios,capabilities,playback}=layers,X=evidence.executions;
  const capOf=c=>capabilities.find(x=>x.capability===c);
  const blueprint=(c,s)=>scenarios.find(b=>b.capability===c && b.scenario===s);
  const name=x=>x.capability;

  // The export itself.
  check('export-contract');
  departs('export-contract',{},exportProblems);
  check('export-reproduces');
  for(const layer of reproduce) find('export-reproduces',{node:layer});

  // The evidence: one whole run, every execution captured and returned.
  check('evidence-run',4+X.length);
  if(!evidence.run.ended) find('evidence-run',{node:'ended',expected:true,found:false});
  if(evidence.run.held) find('evidence-run',{node:'held',expected:false,found:true});
  if(sources.run?.runId && bare(sources.run.runId)!==bare(evidence.run.id)) find('evidence-run',{node:'id',expected:sources.run.runId,found:evidence.run.id});
  if(evidence.run.graphs!==X.length) find('evidence-run',{node:'graphs',expected:X.length,found:evidence.run.graphs});
  if(evidence.run.ended) for(const x of X) if(x.returned==null) find('evidence-run',{node:'returned',execution:x.key,capability:name(x),expected:'returned',found:x.phase});

  // Timing: each execution within the run clock, its steps within its admission and return, each child within the
  // operation that invoked it.
  const T=TOLERANCE,length=evidence.clock.length;
  for(const x of X) {
    const from=x.admitted ?? 0,to=x.returned ?? length;
    check('evidence-timing',2+x.steps.length+(x.invocation ? 2 : 0));
    if(x.admitted!=null && x.returned!=null && x.returned<x.admitted-T) find('evidence-timing',{node:'returned',execution:x.key,capability:name(x),expected:'after '+x.admitted,found:x.returned});
    if(from<-T || to>length+T) find('evidence-timing',{node:'clock',execution:x.key,capability:name(x),expected:[0,length],found:[from,to]});
    for(const s of x.steps) if(s.from<from-T || s.to>to+T) find('evidence-timing',{node:'step',execution:x.key,capability:name(x),step:s.step,expected:[from,to],found:[s.from,s.to]});
    const span=x.invocation?.span;
    if(span) {
      if(x.admitted!=null && x.admitted<span.from-T) find('evidence-timing',{node:'admitted',execution:x.key,capability:name(x),expected:'from '+span.from,found:x.admitted});
      if(x.returned!=null && x.returned>span.to+T) find('evidence-timing',{node:'returned',execution:x.key,capability:name(x),expected:'by '+span.to,found:x.returned});
    }
  }

  // Evidence and scenarios.
  for(const x of X) {
    check('scenario-reads',Math.max(1,x.scenarios.length));
    if(!x.scenarios.length) find('scenario-reads',{execution:x.key,capability:name(x),scenario:x.invocation?.scenario ?? '',found:'no read'});
    for(const s of x.scenarios) {
      const b=blueprint(x.capability,s),src=sources.scenarios.find(r=>r.capability===x.capability && r.scenario===s);
      if(!b || !src) { find('scenario-reads',{execution:x.key,capability:name(x),scenario:s,found:'no read'}); continue; }
      if(x.invocation?.namespace && b.namespace!==x.invocation.namespace) find('scenario-reads',{execution:x.key,capability:name(x),scenario:s,expected:x.invocation.namespace,found:b.namespace});
      if(src.read.observationMap?.snapshotDigest!==src.snapshot) find('scenario-reads',{execution:x.key,capability:name(x),scenario:s,expected:src.snapshot,found:src.read.observationMap?.snapshotDigest ?? null});
    }
    const t=x.testimony;
    check('testimony-bound',t.own+t.parent+t.unbound+t.unplanned);
    if(t.unplanned) find('testimony-bound',{node:'unplanned',execution:x.key,capability:name(x),expected:0,found:t.unplanned});
    if(t.unbound) find('testimony-bound',{node:'unbound',execution:x.key,capability:name(x),expected:0,found:t.unbound});
    if(x.invocation) {
      check('invocation-bound');
      if(!x.invocation.step) find('invocation-bound',{execution:x.key,capability:name(x),node:x.invocation.cell,found:null});
    }
    if(x.outcome) {
      check('outcome-declared');
      const last=blueprint(x.capability,x.scenarios.at(-1));
      if(last && !last.variants.includes(x.outcome.variant)) find('outcome-declared',{execution:x.key,capability:name(x),scenario:last.scenario,expected:last.variants,found:x.outcome.variant});
      else if(last && x.outcome.contract && last.output && x.outcome.contract!==last.output)
        find('outcome-declared',{execution:x.key,capability:name(x),scenario:last.scenario,node:'contract',expected:last.output,found:x.outcome.contract});
    }
  }

  // Scenarios and capabilities.
  const capabilityContract=contracts.get('contracts/capability.schema.json');
  for(const c of capabilities) {
    check('capability-contract');
    const p=problems(capabilityContract,c.document);
    departs('capability-contract',{capability:c.capability},p);
    const reads=c.scenarios.map(s=>blueprint(c.capability,s));
    if(reads.some(r=>!r)) { find('capability-operations',{capability:c.capability,found:'no read'}); continue; }
    const expected=reads.flatMap(r=>r.operations).filter((o,i,all)=>all.findIndex(z=>z.node===o.node)===i);
    const ops=c.document.authority?.operations ?? [];
    check('capability-operations',Math.max(expected.length,ops.length));
    for(let i=0;i<Math.max(expected.length,ops.length);i++) {
      const e=expected[i],o=ops[i];
      if(!e || !o || c.operations[i]!==e.node || o.name!==e.label) find('capability-operations',{capability:c.capability,step:i+1,expected:e?.label ?? null,found:o?.name ?? null});
    }
    check('capability-boundary',3);
    const [first,last]=[reads[0],reads.at(-1)];
    if((c.document.given?.contract ?? null)!==first.input) find('capability-boundary',{capability:c.capability,node:'input',expected:first.input,found:c.document.given?.contract ?? null});
    if((c.document.then?.contract ?? null)!==last.output) find('capability-boundary',{capability:c.capability,node:'output',expected:last.output,found:c.document.then?.contract ?? null});
    const variants=(c.document.then?.variants ?? []).map(v=>v.id);
    if(variants.join('\n')!==last.variants.join('\n')) find('capability-boundary',{capability:c.capability,node:'variants',expected:last.variants,found:variants});
  }

  // The playback.
  check('playback-contract');
  if(!playback) {
    find('playback-contract',{node:'$',found:'not drawn'});
    for(const id of ['playback-cards','playback-executions','route-order','lights-evidence','statuses-evidence','playback-clock','playback-placement']) check(id,0);
  } else {
    const drawingContract=contracts.get('contracts/circuit.schema.json'),asDrawing={...drawingContract,...drawingContract.$defs.drawing};
    const p=problems(asDrawing,playback.drawing);
    departs('playback-contract',{},p);
    if(!playback.drawing.trace || !playback.route.marks.length) find('playback-contract',{node:'$.trace',found:'no route'});

    // One card per capability, in the order the run first reached it, each drawing its capability's operations.
    const order=[...new Set(X.map(name))];
    check('playback-cards',Math.max(order.length,playback.cards.length));
    for(let i=0;i<Math.max(order.length,playback.cards.length);i++) {
      const card=playback.cards[i],c=order[i];
      if(!card || card.capability!==c) { find('playback-cards',{card:card?.card ?? 'card-'+(i+1),expected:c ?? null,found:card?.capability ?? null}); continue; }
      const names=(capOf(c)?.document.authority.operations ?? []).map(o=>o.name);
      if(card.operations.join('\n')!==names.join('\n')) find('playback-cards',{card:card.card,capability:c,node:'operations',expected:names,found:card.operations});
    }

    // The playback's executions are the evidence's, each with its capability's operations, each call from the
    // operation that made it.
    const pe=new Map(playback.executions.map(x=>[x.key,x]));
    check('playback-executions',X.length);
    for(const [i,x] of X.entries()) {
      const p=pe.get(x.key);
      if(!p) { find('playback-executions',{execution:x.key,capability:name(x),found:'not drawn'}); continue; }
      if(playback.executions[i]?.key!==x.key || p.capability!==x.capability || p.parent!==x.parent) find('playback-executions',{execution:x.key,capability:name(x),node:'order',expected:[i,x.capability,x.parent],found:[playback.executions.indexOf(p),p.capability,p.parent]});
      const names=(capOf(x.capability)?.document.authority.operations ?? []).map(o=>o.name);
      if(p.operations.map(o=>o.id).join('\n')!==names.join('\n')) find('playback-executions',{execution:x.key,capability:name(x),node:'operations',expected:names,found:p.operations.map(o=>o.id)});
      if(x.parent!=null && x.invocation?.step) {
        const host=pe.get(x.parent),op=host?.operations[x.invocation.step-1],parent=X.find(z=>z.key===x.parent);
        const by=(capOf(parent?.capability)?.document.authority.operations ?? [])[x.invocation.step-1]?.name;
        if(!op?.calls?.includes(x.key) || p.by!==by) find('playback-executions',{execution:x.key,capability:name(x),node:'call',step:x.invocation.step,expected:by ?? null,found:p.by});
      }
    }

    // The route takes each step once, in the order the steps ran.
    const marks=playback.route.marks,markOf=(k,s)=>marks.filter(m=>m.key===k && m.step===s);
    for(let i=1;i<marks.length;i++) if(marks[i].t<marks[i-1].t) find('route-order',{node:'marks',execution:marks[i].key,step:marks[i].step,expected:'at or after '+marks[i-1].t,found:marks[i].t});
    const ran=X.flatMap(x=>x.steps.map(s=>({x,s}))).sort((a,b)=>a.s.from-b.s.from || X.indexOf(a.x)-X.indexOf(b.x));
    check('route-order',ran.length);
    let latest=null;
    for(const {x,s} of ran) {
      const m=markOf(x.key,s.step);
      if(m.length!==1) { find('route-order',{execution:x.key,capability:name(x),step:s.step,expected:1,found:m.length}); continue; }
      if(m[0].t<0 || m[0].t>playback.route.end) find('route-order',{execution:x.key,capability:name(x),step:s.step,expected:[0,playback.route.end],found:m[0].t});
      if(latest && m[0].t<latest.t) find('route-order',{execution:x.key,capability:name(x),step:s.step,expected:'after '+latest.capability+' step '+latest.step,found:m[0].t});
      if(!latest || m[0].t>=latest.t) latest={t:m[0].t,capability:name(x),step:s.step};
    }

    // At the run's end each operation is lit as its executions ran it.
    const capOfCard=new Map(playback.cards.map(c=>[c.card,c.capability]));
    const ops=playback.lights.filter(l=>l.part==='operation' && l.step);
    for(const card of playback.cards) {
      const runsOf=X.filter(x=>x.capability===card.capability);
      for(let s=1;s<=card.operations.length;s++) {
        check('lights-evidence');
        const light=ops.find(l=>l.card===card.card && l.step===s);
        const steps=runsOf.map(x=>x.steps.find(z=>z.step===s));
        const failed=steps.some(z=>z?.failed),all=steps.every(Boolean);
        const expected=failed ? 'failed' : all ? 'done' : 'not done';
        const at={card:card.card,capability:capOfCard.get(card.card),step:s,expected};
        if(!light) { find('lights-evidence',{...at,found:'unlit'}); continue; }
        if(failed ? light.final!=='failed' : all ? light.final!=='done' : light.final==='done' || light.final==='failed')
          find('lights-evidence',{...at,found:light.final,execution:runsOf.find((x,i)=>!steps[i])?.key});
      }
    }

    // Each chip says the phase its capability's latest execution reached.
    for(const c of order) {
      const latestRun=X.filter(x=>x.capability===c).at(-1),words=playback.statuses.filter(s=>s.capability===c);
      check('statuses-evidence');
      const on=words.filter(w=>w.on).map(w=>w.kind);
      if(on.length!==1 || on[0]!==latestRun.phase) find('statuses-evidence',{capability:c,execution:latestRun.key,expected:latestRun.phase,found:on});
    }

    // The playback's clock is the run's.
    check('playback-clock',2);
    if(Math.abs(playback.clock.length-evidence.clock.length)>T) find('playback-clock',{node:'length',expected:evidence.clock.length,found:playback.clock.length});
    const admitted=X.map(x=>x.admitted).filter(v=>v!=null),back=X.map(x=>x.returned);
    const timed=admitted.length && back.every(v=>v!=null) && evidence.run.ended ? round(Math.max(...back)-Math.min(...admitted)) : null;
    if((timed==null) !== (playback.clock.timed==null) || (timed!=null && Math.abs(timed-playback.clock.timed)>T)) find('playback-clock',{node:'timed',expected:timed,found:playback.clock.timed});

    // A replay binds the dot for a step under way at each instant a step runs.
    check('playback-placement',playback.placement.length);
    for(const {at,bound} of playback.placement) {
      const under=X.flatMap(x=>x.steps.filter(s=>s.from-T<=at && at<=s.to+T).map(s=>({key:x.key,capability:x.capability,step:s.step,depth:x.depth})))
        .sort((a,b)=>b.depth-a.depth);
      if(typeof bound==='object' && under.some(u=>u.key===bound.key && u.step===bound.step)) continue;
      const deepest=under[0];
      find('playback-placement',{at,execution:deepest?.key,capability:deepest?.capability,step:deepest?.step,expected:under.map(({key,capability,step})=>({key,capability,step})),
        found:typeof bound==='object' ? {key:bound.key,capability:X.find(x=>x.key===bound.key)?.capability ?? bound.key,step:bound.step} : bound});
    }
  }

  const rules=RULES.map(r=>({id:r.id,layers:r.layers,checked:counts.get(r.id),findings:findings.filter(f=>f.rule===r.id).length}));
  return {tiedOut:findings.length===0,rules,findings};
}

// ---- The export ----

const contract=()=>contracts.get('contracts/estate-export.schema.json');
const sameJson=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// The export of one run's estate playback, tied out.
//   records: the run's records as the console holds them (deck-trace.js), its start first; api: the API host's run
//   read, or null; reads: every scenario read its executions ran, as the console received them; at: when
export function estateExport({records,api=null,reads,at}) {
  const sources=sourcesOf({records,api,reads});
  const layers=derive(sources);
  const root=layers.evidence.executions[0];
  const doc={$schema:'contracts/estate-export.schema.json',format:FORMAT,exported:{at,tool:TOOL},
    run:{id:bare(api?.runId ?? layers.evidence.run.id),capability:root?.capability ?? null,
      namespace:sources.scenarios.find(s=>s.capability===root?.capability)?.namespace ?? null,
      state:api?.state ?? (layers.evidence.run.ended ? 'ended' : 'running'),records:sources.records.length,executions:layers.evidence.executions.length},
    sources,layers,tieOut:tieOut(layers,sources)};
  const p=problems(contract(),doc);
  if(p.length) doc.tieOut=tieOut(layers,sources,{exportProblems:p});
  return doc;
}

// An export verified from its sources alone: held to its contract, every layer derived again and compared, and
// the tie-out held again over the layers it carries.
//   → { reproduces, recorded: whether the tie-out it carries is the one found again, tieOut }
export function verifyExport(doc) {
  const exportProblems=problems(contract(),doc);
  let again=null;
  try { again=derive(doc.sources); } catch { again=null; }
  const reproduce=['evidence','scenarios','capabilities','playback'].filter(k=>!again || !sameJson(again[k],doc.layers?.[k]))
    .map(k=>k==='scenarios' ? 'scenario' : k==='capabilities' ? 'capability' : k);
  let result;
  try { result=tieOut(doc.layers,doc.sources,{exportProblems,reproduce}); }
  catch(e) { result={tiedOut:false,rules:RULES.map(r=>({id:r.id,layers:r.layers,checked:0,findings:0})),findings:[{rule:'export-contract',said:String(e.message),found:String(e.message)}]}; }
  return {reproduces:reproduce.length===0,recorded:sameJson(result,doc.tieOut),tieOut:result};
}
