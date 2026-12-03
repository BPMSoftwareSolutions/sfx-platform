// Explorer is the capability console. The circuit is the map and every part of
// it opens one level beneath it, in the lens. Published reads fill the levels:
// the scenario read draws the circuit, the details read fills the declaration
// sections and records, and run evidence lights the drawing and fills Runs.
// Panels with their own controllers live in the dock and are shown in the lens
// at the level they belong to. Opening a level reads; it never admits a run.
import {block} from './console-blocks.js';
import {createConsole} from './console-view.js';
import {scenarioConsole,estateDrawing,runEstate,statusesOf} from './console-scene.js';
import {components,traceOf,runOf as runStates,executionsOf} from './console-layout.js';
import {runFromEvidence,runsDocument,workDocument,catalogueDocument} from './console-documents.js';
import {marks,V,C,pages} from './console-data.js';
import { el } from './dom.js';
import { executionGraph, nestedInvocations, invokingNode, createExecutionPrefix } from './nested-execution.js';
import { OBJECTIVE_CAPABILITY } from './objective-run.js';
import { nodeRows, nodeStatus, rowLabel, sceneKey, selectionForScene } from './explorer-model.mjs';
import { circuitParts, readTrail, stage, draftScope, sectionsFor, catalogueMatches } from './maintenance-model.mjs';

const $ = id => document.getElementById(id);
const button = (text, onclick, attrs = {}) => el('button', { type:'button', class:'cm-btn', text, onclick, ...attrs });
const line = (text, cls = 'cm-note') => el('p', { class:cls, text });
const label = item => item.label || item.id;
const words = text => String(text ?? '').toLowerCase().replaceAll('_', ' ');
// Every word the console says is in its data (data/console.json words), each {value} filled.
const say = (key, values = {}) => {
  const w = C.words[key];
  if (w === undefined) throw new Error('The console has no word ' + key + '.');
  return w.replace(/\{([a-z-]+)\}/g, (m, k) => values[k] == null ? m : String(values[k]));
};
const value = v => typeof v === 'string' ? v : JSON.stringify(v, null, 2) ?? say('value-unavailable');
// The design's vitals, for published record fields and catalogue results.
const tile=(label,value,click,glyph='pilcrow',tone='quiet')=>({label,value,click,glyph,tone,about:String(value),href:'#record'});
function grid(heading,...items) {
  const host=el('div');
  block(host,'vitals',{label:heading,heading,items});
  host.querySelectorAll('a').forEach((a,i)=>{
    a.onclick=e=>{e.preventDefault();items[i].click();};
  });
  return host;
}

// The design's Estate home: this console, in the estate look.
const estate='/circuit/explorer?look=estate';
const looks=['wide','blueprint','node','language','estate'];
const level=q=>['level',q.get('at') || 'circuit',String(Number(q.get('n')) || 1)];
// Parts that are one scene component: their level shows its declaration and evidence.
const PART_LEVELS=new Set(['given','field','event','operation','provider','outcome','authority']);

export function createMaintenance({state,runtime,scenario,sync,openCapability,openChild,readScene}) {
  const bar=$('cm-bar'),lens=$('cm-lens'),map=$('cm-map'),dock=$('cm-dock'),surface=$('region-console') ?? map.parentElement;
  const drafts=new Map(),pending=new Map(),recent=[];
  let look,trail,source,scene,error,model,lastFrame,ready=false,catalogueQuery='',placed='',opened=null,routeError=null,runsOpened=null,invokedKey='',evidenceKey='',queued=false;
  // The drawing on the map, and for the estate look the run it draws.
  let shown=null,est={sig:null,key:'',kept:[],notes:[],chips:new Map()},estateShown='',phasesShown='',prefix=null;
  const scenes=new Map();
  const later=()=>{ if(queued) return; queued=true; queueMicrotask(()=>{ queued=false; render(); }); };
  // With no capability selected the console is the estate home: the estate
  // look of the newest run anywhere in the estate, or the run the reader picked.
  const home=()=>!state.capability;
  const looking=()=>home() ? 'estate' : look;
  // The lens says what the open run says; it is rebuilt when that run starts or ends, not on every receipt.
  const evidenceOf=()=>{const e=runtime.evidence?.();return e?[e.runId,e.state,e.duration!=null,e.terminal?.kind ?? ''].join('|'):'';};
  const current=()=>trail.at(-1) ?? [];
  const panelOf=name=>dock.querySelector(`[data-panel="${name}"]`) ?? lens.querySelector(`[data-panel="${name}"]`);
  const show=(...names)=>{for(const name of names) lens.append(panelOf(name));};
  const park=()=>{for(const node of lens.querySelectorAll(':scope > [data-panel]')) dock.append(node);};
  // The scene is the adapter's capability document, rebuilt when the scenario read or the details read
  // it adds to changes.
  let sourceDetails=null;
  function prepare() {
    const deck=runtime.state.deck,details=state.document?.capabilityId===deck?.capabilityId ? state.document : null;
    if(source===deck && sourceDetails===details && model) return;
    source=deck;sourceDetails=details;model=circuitParts(deck);scene=null;error=null;ready=false;placed='';
    if(deck) try { scene=scenarioConsole(deck,[],details); } catch(e) { error=e.message; }
    if(deck) {
      scenes.set(sceneKey(deck.capabilityId,deck.scenarioId),{state:'ready',deck});
      if(deck.scenarioId===deck.rootScenarioId) scenes.set(sceneKey(deck.capabilityId,null),{state:'ready',deck});
    }
  }
  function component(id) {
    prepare();
    const key=id && [...(scene?.byLevel ?? [])].find(([,v])=>v.scene===id)?.[0];
    trail=key ? [['level',...key.split('-')]] : id ? [['part',id]] : [];
    go(trail);
  }
  function selected() {
    prepare();
    const step=trail.findLast(s=>['level','part','row'].includes(s[0]));
    if(step?.[0]==='level') return scene?.byLevel.get(step[1]+'-'+step[2])?.scene ?? null;
    if(step?.[0]==='part') return step[1];
    const node=state.ws?.nodes.get(step?.[1]);
    return node ? sceneKey(node,nodeRows(state.document,node,scenario()).rows[Number(step[2])]) : null;
  }
  function restore(q) {
    look=looks.includes(q.get('look'))?q.get('look'):'wide';
    trail=readTrail(q);
    if(!trail.length && q.has('at')) trail=[level(q)];
  }
  restore(new URLSearchParams(location.search));
  function write(url) {
    const q=url.searchParams,step=trail.findLast(s=>s[0]==='level');
    q.set('look',looking());q.set('at',step?.[1] ?? 'circuit');q.set('n',step?.[2] ?? '1');
    if(trail.length && (trail.length>1 || current()[0]!=='level')) q.set('trail',JSON.stringify(trail));else q.delete('trail');
  }
  function go(next,focus=true) {
    trail=next;
    const id=selected();
    if(runtime.state.detailId && runtime.state.detailId!==id) runtime.closeDetail();
    runtime.state.selectedNode=id;
    sync(true);render();runtime.render();
    if(focus) { lens.focus({preventScroll:true});lens.scrollIntoView({block:'nearest'}); }
  }
  const down=(...step)=>go([...trail,step]);
  const root=()=>go([]);
  function linkFor(url) {
    const q=url.searchParams,cap=q.get('cap') || state.capability;
    const target=new URL(location.href),p=target.searchParams;
    if(cap!==state.capability) target.search='';
    p.set('capability',cap);
    if(cap===state.capability && state.namespace) p.set('namespace',state.namespace);
    p.set('look',q.get('look') || look);
    for(const k of ['detail','pointer','trail']) p.delete(k);
    const [,at,n]=level(q);
    p.set('at',at);p.set('n',n);
    if(url.pathname.endsWith('/catalogue') || at==='sections') {
      p.set('trail',JSON.stringify([at==='sections' ? ['sections'] : ['catalogue',q.get('facet') ?? pages.catalogue.inputs.facet.default,q.get('page') ?? '1']]));
      p.set('at','circuit');
    }
    return target.pathname+target.search;
  }
  const view=createConsole({bar,map,lens,linkFor,navigate(url){
    if(url.pathname.endsWith('/catalogue')) { const q=url.searchParams; return go([['catalogue',q.get('facet') ?? pages.catalogue.inputs.facet.default,q.get('page') ?? '1']]); }
    const q=url.searchParams,next=q.get('look');
    // In the estate home every part belongs to a chip; the run's own chip names no capability in its links.
    const cap=q.get('cap') || (home() ? est.kept[0]?.capability ?? null : null);
    if(looks.includes(next)) look=next;
    if(cap && cap!==state.capability) {
      // A capability the open run executed opens on its latest execution in that run.
      const ran=est.kept.findLast(x=>x.capability===cap),runId=runtime.state.apiId ?? runtime.runIdOf(est.source);
      if(ran && runId) return openChild({capabilityId:cap,namespaceId:ran.invocation?.namespaceId,rootExecutionId:ran.parent?ran.key:null,runId,at:level(q)[1],n:level(q)[2]});
      const item=state.catalog.find(c=>c.capabilityId===cap) ?? recent.find(c=>c.capabilityId===cap);
      if(item) openCapability(item);else lens.append(line(C.words['catalogue-unlisted'],'cm-note warning'));
      return;
    }
    const step=level(q);
    if(step[1]==='sections') return down('sections');
    const same=(current()[1] ?? 'circuit')===step[1] && (current()[2] ?? '1')===step[2];
    go([step],!same && step[1]!=='circuit');
  }});
  // The design's light and dark themes, remembered for this browser.
  function theme(next) {
    for(const host of [surface,...surface.querySelectorAll('.console-surface')]) host.dataset.theme=next;
    try { localStorage.setItem('sfx.console.theme',next); } catch {}
  }
  try { theme(localStorage.getItem('sfx.console.theme')==='light'?'light':'dark'); } catch { theme('dark'); }
  $('cm-theme')?.addEventListener('click',()=>theme(surface.dataset.theme==='light'?'dark':'light'));

  // The run's route and lights are the design's: each view's trace in data, walked by traceOf on the
  // drawing shown and lit by lightsOf, drawn by the circuit block as the dot, the route behind it and
  // each part's light. The run clock only places the dot on that route, at the step the evidence says
  // is under way: live, the step the run has reached; in replay, the step at the clock's position.
  function frame(deck,traversal,{run,playback}={}) {
    lastFrame={deck,traversal,run,playback};
    // The estate home draws nothing until the run reaches its first graph:
    // keep following the run so its circuits appear as it reaches them.
    if(home()) { const now=estateNow(); if(estateKey(now)!==estateShown) later(); else if(phasesOf(now)!==phasesShown) statuses(now); }
    if(!ready || source!==deck) return;
    // The run clock starts before the first graph. The declaration drawn
    // there has no cards. Keep following the prefix even in that state so
    // the first graph, later admissions and backward seeks can redraw it.
    const now=looking()==='estate' ? estateNow() : null;
    if(now && estateKey(now)!==estateShown) later();
    else if(now && phasesOf(now)!==phasesShown) statuses(now);
    invocations(deck,run);
    if(evidenceOf()!==evidenceKey) later();
    // A run still going draws its route again each time it reaches another step.
    if(opened?.state==='running' && Math.max(1,stepOf(traversal))!==opened.steps) later();
    place(traversal);
  }
  // The step of the open capability's run a traversal has reached: its furthest operation under way or passed.
  function stepOf(t) {
    if(!t || !scene) return 0;
    let n=0;
    for(const [key,id] of scene.scenes) if(key.startsWith('operation-') && (t.current?.has(id) || t.busy?.has(id) || t.visited?.has(id) || t.phases?.has(id)))
      n=Math.max(n,Number(key.slice('operation-'.length)));
    return n;
  }
  // The dot's place on the drawing's clock: a run still going waits where its route ends; an ended run,
  // followed live or replayed to its end, stands whole; a replay stands at the step under way.
  function place(t) {
    const svg=map.querySelector('svg.cm-circuit'),trace=shown?.trace;
    if(!svg || !trace?.marks) return;
    const playback=runtime.state.playback,replaying=playback && !playback.clock.done;
    const key=shown.executions?.[0]?.key ?? 'root',s=stepOf(t);
    const at=opened?.state==='running' ? trace.marks.end
      : !replaying || t?.terminal ? 1
      : s ? trace.marks.steps.find(m=>m.key===key && m.step===s)?.t ?? 0 : 0;
    const said=[trace.d.length,trace.seconds,at].join('|');
    if(said===placed && svg.dataset.placed===said) return;
    placed=said;svg.dataset.placed=said;
    // A nested svg (an estate chip's blueprint) keeps a clock of its own: every one stands at the same moment, so nothing
    // in the drawing plays apart from the run clock.
    for(const clock of [svg,...svg.querySelectorAll('svg')]) {
      clock.pauseAnimations?.();
      clock.setCurrentTime?.(Math.min(at,0.9999)*trace.seconds);
    }
  }

  // The estate look with a run open, as the design draws it: every capability
  // the run executed is a chip holding its own blueprint, in the order the run
  // first reached it, each invocation an arrow from the operation that made it.
  // Executions come from the kernel's nested admissions in the run (replayed up
  // to the clock); each chip's blueprint from that capability's published
  // scenario read. Reading them never admits a run.
  function viewOf(deck) {
    const linear=deck.slides.some(s=>s.blueprint?.role==='scenario-linear');
    return {...deck,...(linear?{linear:true}:{}),slides:deck.slides.filter(s=>s.blueprint?.role!==(linear?'scenario-blueprint':'scenario-linear'))};
  }
  // Published scenario reads, one per capability and scenario. The open
  // capability's own read is the circuit it already shows.
  const sceneKey=(cap,scenarioId)=>cap+'\n'+(scenarioId ?? '');
  function read(capabilityId,scenarioId,fact) {
    const key=sceneKey(capabilityId,scenarioId);
    if(scenes.has(key)) return scenes.get(key);
    const entry={state:'loading'};
    scenes.set(key,entry);
    if(!readScene) return Object.assign(entry,{state:'error',error:'scenario reads are unavailable here'});
    entry.pending=readScene({capabilityId,namespaceId:fact?.namespaceId,scenarioId:scenarioId ?? undefined})
      .then(deck=>Object.assign(entry,{state:'ready',deck}))
      .catch(e=>Object.assign(entry,{state:'error',error:e.message}))
      .finally(()=>{ if(scenes.get(key)===entry) later(); });
    return entry;
  }
  // One console per chip: its executed scenarios' reads, drawn once to prove
  // the design can draw them.
  const consoles=new Map();
  function consoleOf(decks) {
    const key=decks.map(d=>d.capabilityId+'/'+d.scenarioId+'@'+d.snapshotDigest).join('|');
    if(!consoles.has(key)) {
      const s=decks.length===1 && decks[0]===source && scene ? scene : scenarioConsole(decks[0],decks.slice(1));
      s.drawing('wide');
      consoles.set(key,s);
    }
    return consoles.get(key);
  }
  // Warm only the declarations used by this retained run. A base read can
  // reveal more executed scenarios. Never draw a future admission here.
  function prepareReplay(playback) {
    if(looking()!=='estate' || runtime.state.playback!==playback) return;
    const pending=new Set();
    runEstate(playback.allSource,{consoleOf,read:(...args)=>{
      const entry=read(...args);
      if(entry.state==='loading') pending.add(entry.pending);
      return entry;
    }});
    if(pending.size) return Promise.all(pending).then(()=>prepareReplay(playback));
  }
  // Replay exposes admissions and testimony up to the owning run clock.
  function runSource() {
    const playback=runtime.state.playback;
    if(!playback?.allSource || playback.clock.done) { prefix=null; return {source:runtime.owningRun(),playback:null}; }
    if(prefix?.id!==playback.id) prefix={id:playback.id,at:createExecutionPrefix(playback.allSource)};
    return {source:prefix.at(playback.timeline.start+playback.clock.position),playback};
  }
  // Each chip's status word, shown in place: a phase moving on changes the word, not the drawing.
  const phasesOf=e=>e?.drawing ? JSON.stringify(e.kept.map(x=>[x.key,x.phase])) : '';
  function statuses(e) {
    phasesShown=phasesOf(e);
    const svg=map.querySelector('svg.cm-circuit');
    if(svg && e?.drawing) for(const w of statusesOf(e.drawing,e.kept)) svg.querySelector('.'+w.name)?.classList.toggle('cm-st-on',w.on);
  }
  const estateKey=e=>e.key+'|'+e.notes.map(n=>n.capability+':'+n.kind+':'+(n.error ?? n.host ?? '')).join(',')+'|'+(e.error ?? '');
  const why=n=>say('estate-why-'+n.kind,n);
  function estateNow() {
    const {source:src,playback}=runSource();
    const sig=[src?.id,src?.events.length,src?.ended,playback?.id ?? '',state.capability,...[...scenes].map(([c,e])=>c+':'+e.state)].join('|');
    if(est.sig===sig) return est;
    const plan=src ? runEstate(src,{read,consoleOf}) : {all:[],chips:new Map(),kept:[],notes:[],hidden:0,ms:null};
    const key=JSON.stringify([state.capability,src?.id,plan.ms,src?.ended,plan.kept.map(x=>[x.key,x.capability,x.parent,x.by,[...x.calls]])]);
    let drawing=est.key===key ? est.drawing : null,error=est.key===key ? est.error : null;
    // In the estate home the run's own chip is the root of its drawing.
    const root=scene ?? plan.chips.get(plan.kept[0]?.capability)?.scene;
    if(est.key!==key && plan.kept.length && root) try {
      const decls=new Map(plan.kept.map(x=>[x.capability,plan.chips.get(x.capability).scene]));
      drawing=estateDrawing(root,{run:{id:runtime.state.apiId ?? runtime.runIdOf(src) ?? src.id,state:src.ended?'completed':'running'},ms:plan.ms,executions:plan.kept},decls);
    } catch(e) { drawing=null; error=e.message; }
    est={...plan,sig,runId:src?.id,key,drawing,error,source:src,playback};
    return est;
  }
  // What the estate drawing leaves out, said in the lens beneath it.
  function estateNotes() {
    if(looking()!=='estate' || !est.source) return;
    if(est.error) lens.append(line(say(home() ? 'estate-drawing-unavailable' : 'estate-drawing-instead',{error:est.error}),'cm-note warning'));
    const said=new Map();
    for(const n of est.notes) { const k=n.capability+'\n'+why(n); said.set(k,{n,count:(said.get(k)?.count ?? 0)+1}); }
    for(const {n,count} of said.values()) lens.append(line(say(count>1 ? 'estate-note-many' : 'estate-note',{capability:n.capability,why:why(n),n:count}),'cm-note'+(n.kind==='unavailable'?' warning':'')));
    if(est.hidden>0) lens.append(line(say(est.hidden===1 ? 'estate-hidden-one' : 'estate-hidden',{n:est.hidden})));
    if(est.notes.some(n=>n.kind==='unavailable')) lens.append(el('div',{class:'cm-actions'},[button(say('estate-read-again'),()=>{
      for(const [k,e] of scenes) if(e.state==='error') scenes.delete(k);
      render();
    })]));
  }
  // Child capabilities the run invoked, from the kernel's retained nested
  // admissions. Each opens its own circuit, scoped to its execution in this run.
  function invocations(deck,run) {
    if(home()) return;
    const owning=runtime.owningRun(), runId=runtime.state.apiId;
    const graph=executionGraph(owning,state.capability,runtime.state.childRoot ?? undefined);
    if(runtime.state.childRoot && owning && !graph) {
      invokedKey=null;
      $('cm-invocations').replaceChildren(line(say('child-graph-unavailable'),'cm-note warning'));
      return;
    }
    const children=nestedInvocations(owning,graph?.rootExecutionId);
    let parent=null;
    for(const {record} of owning?.events ?? []) {
      const f=record.payload;
      if(f?.observationType!=='nested-capability-invocation.v1' || f.rootExecutionId!==runtime.state.childRoot) continue;
      const graphs=[owning.graph,...(owning.graphs?.values() ?? [])].filter(Boolean);
      const host=graphs.find(g=>g.rootExecutionId===f.parentRootExecutionId);
      if(host) parent={capabilityId:host.graphId.replace(/^graph:/,''),rootExecutionId:host===owning.graph?null:f.parentRootExecutionId};
      break;
    }
    const key=JSON.stringify([runId,graph?.rootExecutionId,children.map(c=>c.rootExecutionId),parent,run?.ended]);
    if(key===invokedKey) return;
    invokedKey=key;
    const host=$('cm-invocations'),items=[];
    if(parent && runId) items.push(tile(say('invoked-by'),parent.capabilityId,()=>openChild({...parent,runId}),'arrow-up','accent'));
    for(const child of children) {
      const at=invokingNode(deck,graph,child),from=at ? deck.nodes.find(n=>n.id===at)?.label ?? at : say('call-site-unmapped');
      items.push(tile(child.capabilityId,from,()=>openChild({capabilityId:child.capabilityId,rootExecutionId:child.rootExecutionId,runId}),'nest','accent'));
    }
    host.replaceChildren(...(items.length ? [grid(say('invocations'),...items)] : [line(say(!owning ? 'invocations-no-run'
      : runId ? (run?.ended ? 'invocations-none' : 'invocations-waiting') : 'invocations-open-run'))]));
  }

  // The catalogue page over the catalogue document the API host's read makes: the queue and page picked
  // in the trail, and every group narrowed to the capabilities the typed words match. Until the read
  // answers, its facts are unanswered; a failed read is said beneath the page, with a way to read again.
  function catalogue([,facet=pages.catalogue.inputs.facet.default,page='1']) {
    const read=state.catalogAt ? state.catalog : null;
    const doc=catalogueDocument(read,{at:state.catalogAt ?? new Date().toISOString(),consoles:recent.map(c=>c.capabilityId)});
    const ids=new Set(catalogueMatches(read ?? [],catalogueQuery).map(c=>c.capabilityId));
    const groups=doc.groups.map(g=>({...g,ids:g.ids.filter(id=>ids.has(id))})).filter(g=>g.ids.length);
    lens.replaceChildren();
    view.catalogue(doc,{facet,page:Math.max(1,Number(page) || 1),filter:catalogueQuery,shown:{size:ids.size,groups}},
      {typed:words=>{ catalogueQuery=words; render(); }});
    if(!read) lens.append(line(state.catalogError || C.words['catalogue-reading'],state.catalogError ? 'cm-note warning' : 'cm-note'));
    if(state.catalogRetry) lens.append(button(C.words['catalogue-retry'],state.catalogRetry));
  }

  // Run this capability: its input contract opens at the Given level, or in
  // its own step when no circuit is available, with the first field focused.
  function runForm() {
    if(!state.capability) return;
    prepare();
    go(ready && scene?.byLevel?.has('given-1') ? [['level','given','1']] : [['run']],false);
    const fields=[...($('payload-fields')?.querySelectorAll('input,select,textarea') ?? [])];
    const first=fields.find(n => !n.disabled && !n.readOnly && n.type!=='hidden') ?? $('payload') ?? lens;
    first.focus({preventScroll:true});
    first.scrollIntoView({block:'center'});
  }
  $('run-capability')?.addEventListener('click',runForm);

  function remember(cap) {
    if(!cap) return;
    const i=recent.findIndex(c=>c.capabilityId===cap);
    const item=i>=0 ? recent.splice(i,1)[0] : {capabilityId:cap,namespaceId:state.namespace};
    recent.unshift(item);recent.length=Math.min(recent.length,5);
  }

  // The console's runs and change set documents: the open run as its evidence says it, and the page's
  // own proposals, each at the component it changes. Both are held to their contracts as they are built.
  const clip=(v,n)=>{ const s=value(v); return s.length<=n ? s : s.slice(0,n-1)+'…'; };
  function documentsOf(changes,evidence) {
    const id=scene.cap.id;
    try {
      opened=evidence ? runFromEvidence(scene.cap,scene.scenes,evidence,runtime.state.apiId ? '/workspace/runs/'+runtime.state.apiId : 'observer') : null;
      if(opened?.state==='running') opened.steps=Math.max(1,stepOf(lastFrame?.traversal));
      const runs=runsDocument(id,opened ? [opened] : []);
      opened=runs.runs[0] ?? null;
      const edits=[...changes.values()].map(c=>{
        const lv=c.trail?.findLast?.(s=>s[0]==='level');
        return {at:lv ? lv[1]+'-'+lv[2] : 'circuit-1',field:clip(c.label,80),glyph:'pencil',before:clip(c.before,2000),after:clip(c.after,2000),because:clip(c.label,2000)};
      });
      return {runs,work:workDocument(id,edits,C.words['change-note'])};
    } catch(e) {
      opened=null;error=e.message;
      return {runs:runsDocument(id,[]),work:workDocument(id,[],C.words['change-note'])};
    }
  }
  // The open run's route and lights on the drawing shown, from the view's trace in data.
  function traced(lk,drawing) {
    if(!opened || !drawing) return drawing;
    try {
      const executions=lk==='estate' && drawing.executions ? drawing.executions : executionsOf(scene.cap,null);
      const t=traceOf(lk,drawing,opened,runStates(scene.cap,opened),scene.cap.authority.operations.length,executions);
      drawing.trace=t?.trace ?? null;drawing.lights=t?.lights ?? [];
    } catch(e) { drawing.trace=null;drawing.lights=[];routeError=e.message; }
    return drawing;
  }

  function render() {
    prepare();
    const runCapability=$('run-capability');
    if(runCapability) { runCapability.disabled=!state.capability; runCapability.title=state.capability ? say('run-capability-title',{capability:state.capability}) : say('run-capability-none'); }
    const active=document.activeElement,range=active && 'selectionStart' in active ? [active.selectionStart,active.selectionEnd] : null;
    park();
    const deck=source,doc=state.document,ws=state.ws,sc=scenario();
    const key=draftScope(state,deck,sc),changes=doc ? drafts.get(key) ?? new Map() : new Map();
    const step=trail.findLast(s=>s[0]==='level') ?? ['level','circuit','1'];
    const [,at,num]=step,n=Number(num),evidence=runtime.evidence?.();
    routeError=null;
    const docs=scene ? documentsOf(changes,evidence) : null,levels=scene ? components(scene.cap,docs.runs,docs.work) : {};
    evidenceKey=evidenceOf();
    const lk=looking(),now=(scene || home()) && lk==='estate' ? estateNow() : null,drawn=now?.drawing ?? null;
    estateShown=now ? estateKey(now) : '';
    if(scene) {
      levels['circuit-1'].sub=now && !drawn
        ? say(now.source ? 'circuit-declaration-until' : 'circuit-open-run')
        : V.views[look].about;
    }
    if(home()) levels['circuit-1']=estateHead(now);
    const entry=levels[at+'-'+n];
    ready=false;
    const cap=scene?.cap.id ?? state.capability;
    remember(cap);
    const choices=recent.map(c=>({id:c.capabilityId,label:c.capabilityId}));
    const capabilities=Object.fromEntries(choices.map(({id})=>[id,{emblem:Object.hasOwn(marks,id)?id:null}]));
    const input={cap,look:lk,at,n,capabilities,choices,app:estate};
    shown=null;
    if(scene) try {
      // In the estate look, until the run's circuits are available at this position, the declaration stands alone.
      shown=lk==='estate' && now && !drawn ? scene.drawing(look) : traced(lk,drawn ?? scene.drawing(look,docs.runs));
      view.show({...input,circuit:{views:{[lk]:shown},components:levels}});
      if(drawn) statuses(now);
      ready=true;
    } catch(e) { error=e.message; shown=null; }
    else if(home() && drawn) try {
      shown=drawn;
      view.show({...input,circuit:{views:{estate:shown},components:levels}});
      statuses(now);
      ready=true;
    } catch(e) { shown=null; now.error=e.message; }
    if(!ready) {
      view.show({...input,circuit:{views:{},components:home() ? levels : {'change-1':{count:changes.size}}}});
      const said=home() ? homeState(now) : error || state.sceneError && say('circuit-unavailable',{error:state.sceneError}) || runtime.state.message ||
        say(cap ? 'circuit-reading' : 'circuit-choose');
      map.replaceChildren(el('div',{class:'cm-empty',id:'empty'},[line(said)]));
    }
    invokedKey='';
    if(lastFrame) frame(lastFrame.deck,lastFrame.deck===deck?lastFrame.traversal:null,{run:lastFrame.run,playback:lastFrame.playback});
    levelBody({at,n,entry,levels,deck,doc,ws,sc,key,changes,evidence});
    if(active?.isConnected && lens.contains(active) && document.activeElement!==active) {
      active.focus({preventScroll:true});
      if(range) try { active.setSelectionRange(...range); } catch {}
    }
    // A rebuilt catalogue keeps its filter's focus and caret.
    else if(active?.hasAttribute?.('data-search') && !active.isConnected) {
      const next=lens.querySelector('[data-search='+CSS.escape(active.dataset.search)+']');
      next?.focus({preventScroll:true});
      if(next && range) try { next.setSelectionRange(...range); } catch {}
    }
  }

  // The estate home's lens: which run is drawn, and every run across the
  // estate beneath it, live and retained, each opening on its capability.
  function estateHead(now) {
    const src=now?.source,row=src ? runtime.liveRuns().find(r=>r.runId===runtime.runIdOf(src)) : null;
    return {title:say('home-title'),glyph:'signal',tone:'quiet',facts:[],actions:[],trail:[],
      sub:row ? say(runtime.state.pinned ? 'home-run-selected' : 'home-run-newest',{id:row.runId,capability:row.capabilityId ?? say('home-capability-unnamed'),state:say(src.ended ? 'home-run-ended' : 'home-run-running')})
        : say('home-about')};
  }
  function homeState(now) {
    const src=now?.source,id=runtime.runIdOf(src),cap=src ? runtime.liveRuns().find(r=>r.runId===id)?.capabilityId : null;
    if(!src) return say('home-waiting');
    if(now.error) return say('home-drawing-unavailable',{id,error:now.error});
    if(!now.all.length) return say(cap ? 'home-run-started-of' : 'home-run-started',{id,capability:cap});
    const failed=now.notes.filter(n=>n.kind==='unavailable');
    if(failed.length && !now.kept.length) return say('home-run-undrawn',{id,notes:failed.map(n=>n.capability+' · '+why(n)).join('; ')});
    return say('home-reading',{id});
  }
  function estateLevel() {
    estateNotes();
    show('run-lines','runs-history');
    lens.append(el('div',{class:'cm-actions'},[button(say('home-catalogue'),()=>go([['catalogue']]))]));
    const opened=state.capability+'|'+state.namespace;
    if(runsOpened!==opened) { runsOpened=opened; runtime.runs(); }
  }

  function levelBody({at,n,entry,levels,deck,doc,ws,sc,key,changes}) {
    let [type,id]=current();
    const missing = () => lens.append(line(say('selection-unavailable')));
    if(type==='catalogue') return catalogue(trail.at(-1));
    if(home()) return estateLevel();

    if(!type || type==='level') {
      if(at==='change') return;
      else if(!ready) {
        lens.append(grid(say('declaration'),tile(say('declaration-sections'),state.detailsError ?? (ws ? say('sections-count',{n:ws.nodes.size}) : say('reading')),()=>go([['sections']]),'rows')));
        return;
      }
      else if(!entry) { lens.replaceChildren(line(say('component-unavailable')),button(say('trail-circuit'),root));return; }
      else if(at==='circuit') return estateNotes();
      else if(at==='observe') return runsLevel();
      else if(at==='boundary') return n===1 ? sectionsEntry(ws) : undefined;
      else if(at==='page') return;
      else if(PART_LEVELS.has(at)) {
        id=selected();type='part';
        if(at==='given') show('observe');
        if(!id) return;
      } else return;
    }
    const title=([kind,k,index])=>kind==='level'?levels[k+'-'+index]?.title ?? k:
      kind==='coordinate'?ws?.coordinates.find(c=>c.id===k)?.label || k:
      kind==='section'?ws?.nodes.get(k)?.label ?? k:kind==='row'?say('trail-record',{n:Number(index)+1}):
      kind==='sections'?say('declaration-sections'):kind==='catalogue'?say('trail-catalogue'):kind==='run'?say('trail-run'):k || kind;
    if(current()[0]!=='level') {
      const crumbs=el('nav',{'aria-label':say('declaration-trail'),class:'cm-edit-nav'},[button(say('trail-circuit'),root)]);
      trail.forEach((step,i)=>crumbs.append(' › ',button(title(step),()=>go(trail.slice(0,i+1)))));
      lens.replaceChildren(crumbs);
    }
    if (type === 'run') return show('observe');
    if (type === 'sections' || type === 'coordinate') return sections(type,id,ws,sc);
    if (type === 'part') return part(id,deck,doc,ws,sc);
    if (type === 'binding') {
      const binding = deck?.operationBindings?.find(b => b.nodeId === selected());
      if (!binding || !Object.hasOwn(binding,id)) return missing();
      lens.append(el('pre',{class:'console-code',text:value(binding[id])}),line(say('binding-unchangeable')));
      return;
    }
    return record(type,id,deck,doc,ws,sc,key,changes);
  }

  function runsLevel() {
    if(state.capability===OBJECTIVE_CAPABILITY && runtime.state.apiId) show('requested');
    show('run-lines','run-report','timing','invocations','runs-history','testimony');
    const opened=state.capability+'|'+state.namespace;
    if(runsOpened!==opened) { runsOpened=opened; runtime.runs(); }
  }

  function sectionsEntry(ws) {
    lens.append(grid(say('declaration'),tile(say('declaration-sections'),state.detailsError ?? (ws ? say('sections-count',{n:ws.nodes.size}) : say('reading')),()=>go([['sections']]),'rows')));
  }

  function sections(type,id,ws,sc) {
    if (!ws) return lens.append(line(state.detailsError || say('sections-reading')));
    const coordinates = [...new Set([...ws.nodes.values()].map(n => n.coordinate ?? n.node.split('.')[0]))];
    const title=k=>ws.coordinates.find(c=>c.id===k)?.label || k;
    if (type === 'sections' && coordinates.length > 1)
      return lens.append(grid(say('declaration'),...coordinates.map(k => tile(title(k),say('sections-count',{n:sectionsFor(ws,k).length}),() => down('coordinate',k),'folder'))));
    const nodes = type === 'coordinate' ? sectionsFor(ws,id) : [...ws.nodes.values()];
    if (!nodes.length) return lens.append(line(say('selection-unavailable')));
    return lens.append(grid(type === 'coordinate' ? title(id) : say('sections'),...nodes.map(node => {
      const s = nodeStatus(ws,node,sc);
      const tone = s.refuse ? 'danger' : s.warn ? 'warn' : s.state==='POPULATED' ? 'quiet' : 'quiet';
      return tile(node.label || node.node,[words(s.state),s.count,s.refuse ? say('section-refuse',{n:s.refuse}) : null,s.warn ? say('section-warn',{n:s.warn}) : null].filter(v => v != null).join(' · '),() => down('section',node.node),'rows',tone);
    })));
  }

  function part(id,deck,doc,ws,sc) {
    const item = model.parts.get(id) ?? model.details.get(id);
    if (!item) return lens.append(line(say('selection-unavailable')));
    const match = ws && selectionForScene(doc,ws,id,sc);
    if (match) lens.append(grid(say('declared-record'),tile(ws.nodes.get(match.node).label,rowLabel(ws.nodes.get(match.node),nodeRows(doc,ws.nodes.get(match.node),sc).rows[match.row],match.row),() => down('row',match.node,String(match.row)),'pilcrow')));
    show('component-evidence','declaration');
    const host=$('declaration-detail');
    if (model.details.has(id) && runtime.state.detailId!==id && !host.childElementCount)
      host.replaceChildren(button(say('inspect-declaration'),() => runtime.openDetail(id)));
    else if (!model.details.has(id) && !host.childElementCount) host.replaceChildren(line(say('declaration-unpublished')));
  }

  function editor(target,before,caption,description,key,changes,structural = false) {
    const prior = changes.get(JSON.stringify(target)), buffer = JSON.stringify([key,target]);
    block(lens,'word-field',{name:'proposal',label:caption,glyph:'pilcrow',multiline:true,
      state:say('draft-local'),'state-tone':'quiet','kept-word':say('draft-current'),kept:value(before)});
    const input = lens.querySelector('#field-proposal');
    input.value = pending.get(buffer) ?? (prior ? value(prior.after) : structural ? '' : value(before));
    input.oninput = () => pending.set(buffer,input.value);
    const error = el('p',{role:'alert',class:'cm-note error'});
    const json = !structural && typeof before !== 'string' && before !== null;
    lens.append(line(json ? say('draft-json',{about:description}) : description),error,
      button(say('draft-stage'),() => {
        let after = input.value;
        if (structural && !after.trim()) { error.textContent = say('draft-required',{about:description}); return; }
        try { if (json) after = JSON.parse(after); }
        catch { error.textContent = say('draft-json-invalid'); return; }
        drafts.set(key,changes); pending.delete(buffer);
        stage(changes,target,before,after,trail,caption);
        go([['level','change','1']]);
      },{class:'cm-btn cm-btn-primary'}));
  }

  function record(type,id,deck,doc,ws,sc,key,changes) {
    const missing = () => lens.append(line(say('selection-unavailable')));
    const record = type === 'field' ? trail.at(-2) : current();
    const node = ws?.nodes.get(record?.[1]);
    if (!node) return missing();
    const status = nodeStatus(ws,node,sc), data = nodeRows(doc,node,sc);
    if (type === 'section') {
      if (status.state === 'READ_ON_DEMAND') return lens.append(line(say('section-on-demand',{set:node.source_result_set})));
      if (!data.read) return lens.append(line(say('section-unread',{set:node.source_result_set})));
      if (data.scopedBy) lens.append(line(say('section-scoped',{id:sc.id,by:data.scopedBy})));
      if (node.value != null) lens.append(grid(say('declared-value'),tile(node.label,value(node.value),() => {},'pilcrow')));
      for (const marker of data.markers) lens.append(line(say('section-marker',{state:words(marker.row_state),fields:Object.entries(marker).filter(([k, v]) => v != null && !['result_set', 'row_state'].includes(k)).map(([k, v]) => k+' '+value(v)).join(' · ') || say('marker-no-fields')}),'cm-note warning'));
      if (!data.rows.length) return lens.append(line(words(status.state) || say('records-none')));
      return lens.append(grid(node.label,...data.rows.map((r,i) => tile(rowLabel(node,r,i),sceneKey(node,r) || node.label,() => down('row',node.node,String(i)),'pilcrow'))));
    }
    if (!data.read || record?.[0] !== 'row') return missing();
    const row = data.rows[Number(record[2])];
    if (!row) return missing();
    if (type === 'row') {
      const key2 = sceneKey(node,row);
      if (key2 && runtime.hasComponent(key2)) lens.append(el('div',{class:'cm-actions'},[button(say('show-on-circuit'),() => component(key2))]));
      return lens.append(grid(rowLabel(node,row,Number(record[2])),...Object.keys(row).filter(k => !['result_set','row_state'].includes(k)).map(k => tile(k,value(row[k]),() => down('field',k)))));
    }
    if (type !== 'field' || !Object.hasOwn(row,id)) return missing();
    if (!deck && !state.sceneError) return lens.append(line(say('scenario-waiting')));
    editor(['field',node.node,sceneKey(node,row),record[2],id],row[id],
      [node.label,rowLabel(node,row,Number(record[2])),id].join(' / '),say('proposed-value'),key,changes);
  }

  return { render,frame,prepareReplay,write,restore,reset:(at,n='1',next) => { trail = at ? [['level',at,String(n)]] : []; runsOpened=null; if(looks.includes(next)) look=next; },component,selected,
    open:at => go([['level',at,'1']]),run:runForm };
}
