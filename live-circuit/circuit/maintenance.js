// Explorer is the capability console. The circuit is the map and every part of
// it opens one level beneath it, in the lens. Published reads fill the levels:
// the scenario read draws the circuit, the details read fills the declaration
// sections and records, and run evidence lights the drawing and fills Runs.
// Panels with their own controllers live in the dock and are shown in the lens
// at the level they belong to. Opening a level reads; it never admits a run.
import {block} from './console-blocks.js';
import {createConsole} from './console-view.js';
import {scenarioConsole,sceneLevels,estateDrawing,runEstate} from './console-scene.js';
import {marks,V} from './console-design.js';
import { el } from './dom.js';
import { milliseconds } from './run-evidence.mjs';
import { executionGraph, nestedInvocations, invokingNode, scopeExecution, createExecutionPrefix } from './nested-execution.js';
import { buildTraversal, traversalState } from './traversal.js';
import { replayTimeline } from './deck-trace.js';
import { OBJECTIVE_CAPABILITY } from './objective-run.js';
import { nodeRows, nodeStatus, rowLabel, sceneKey, selectionForScene } from './explorer-model.mjs';
import { circuitParts, readTrail, stage, draftScope, operationActions, sectionsFor, lightOf, catalogueMatches } from './maintenance-model.mjs';

const $ = id => document.getElementById(id);
const button = (text, onclick, attrs = {}) => el('button', { type:'button', class:'cm-btn', text, onclick, ...attrs });
const line = (text, cls = 'cm-note') => el('p', { class:cls, text });
const label = item => item.label || item.id;
const words = text => String(text ?? '').toLowerCase().replaceAll('_', ' ');
const value = v => typeof v === 'string' ? v : JSON.stringify(v, null, 2) ?? 'Unavailable';
const svgNS = 'http://www.w3.org/2000/svg';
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
  let look,trail,source,scene,error,model,lastFrame,ready=false,catalogueQuery='',catalogueStart=0,live={drawing:null,shapes:[]},runsOpened=null,invokedKey='',evidenceKey='',queued=false;
  // The drawing on the map, and for the estate look the run it draws.
  let shown=null,est={sig:null,key:'',kept:[],notes:[],chips:new Map()},estateShown='',prefix=null;
  const scenes=new Map(),executionViews=new Map();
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
  function prepare() {
    const deck=runtime.state.deck;
    if(source===deck && model) return;
    source=deck;model=circuitParts(deck);scene=null;error=null;ready=false;live={drawing:null,shapes:[]};
    if(deck) try { scene=scenarioConsole(deck); } catch(e) { error=e.message; }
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
      p.set('trail',JSON.stringify([[at==='sections'?'sections':'catalogue']]));
      p.set('at','circuit');
    }
    return target.pathname+target.search;
  }
  const view=createConsole({bar,map,lens,linkFor,navigate(url){
    if(url.pathname.endsWith('/catalogue')) return go([['catalogue']]);
    const q=url.searchParams,next=q.get('look');
    // In the estate home every part belongs to a chip; the run's own chip names no capability in its links.
    const cap=q.get('cap') || (home() ? est.kept[0]?.capability ?? null : null);
    if(looks.includes(next)) look=next;
    if(cap && cap!==state.capability) {
      // A capability the open run executed opens on its latest execution in that run.
      const ran=est.kept.findLast(x=>x.capability===cap),runId=runtime.state.apiId ?? runtime.runIdOf(est.source);
      if(ran && runId) return openChild({capabilityId:cap,namespaceId:ran.invocation?.namespaceId,rootExecutionId:ran.parent?ran.key:null,runId,at:level(q)[1],n:level(q)[2]});
      const item=state.catalog.find(c=>c.capabilityId===cap) ?? recent.find(c=>c.capabilityId===cap);
      if(item) openCapability(item);else lens.append(line('Capability unavailable in this catalogue.','cm-note warning'));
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

  // Live and replayed evidence lights the drawing with the design's lights:
  // current, busy, done, failed, the input and its fields, the defect and the
  // parts passed through. Only nodes mapped to a published scene part light.
  function frame(deck,traversal,{run,playback}={}) {
    lastFrame={deck,traversal,run,playback};
    // The estate home draws nothing until the run reaches its first graph:
    // keep following the run so its circuits appear as it reaches them.
    if(home()) { const now=estateNow(); if(estateKey(now)!==estateShown) later(); }
    if(!ready || source!==deck) return;
    const svg=map.querySelector('svg.cm-circuit');
    if(!svg || !shown) return;
    // The run clock starts before the first graph. The declaration drawn
    // there has no cards. Keep following the prefix even in that state so
    // the first graph, later admissions and backward seeks can redraw it.
    const now=looking()==='estate' ? estateNow() : null;
    if(now && estateKey(now)!==estateShown) later();
    const drawing=shown,chips=drawing.cards;
    if(live.drawing!==drawing || !live.layer?.isConnected || live.layer.ownerSVGElement!==svg) {
      for(const stale of svg.querySelectorAll(':scope > g.cm-live')) stale.remove();
      const layer=document.createElementNS(svgNS,'g');
      layer.setAttribute('class','cm-lights cm-live');layer.setAttribute('aria-hidden','true');
      const shapes=[],kinds=new Map();
      const kindOf=(cap,id)=>{
        if(!kinds.has(cap)) kinds.set(cap,new Map((cap ? est.chips.get(cap)?.decks ?? [] : [deck]).flatMap(d=>d.nodes ?? []).map(n=>[n.id,n.kind])));
        return kinds.get(cap).get(id) ?? '';
      };
      drawing.nodes.forEach(node=>{
        // In the run's estate each chip's parts are evidence of that chip's capability.
        if(chips && !node.stand) return;
        const cap=chips?.get(node.card) ?? null,owner=cap ? est.chips.get(cap)?.scene : scene;
        const id=owner?.evidenceId(node),hit=node.hit;
        if(!id || !hit) return;
        const shape=document.createElementNS(svgNS,hit.w!=null?'rect':hit.r!=null?'circle':'polygon');
        const attrs=hit.w!=null?{x:hit.x,y:hit.y,width:hit.w,height:hit.h,rx:hit.rx ?? 12}:hit.r!=null?{cx:hit.cx,cy:hit.cy,r:hit.r}:{points:hit.points};
        for(const [k,v] of Object.entries(attrs)) shape.setAttribute(k,v);
        shape.setAttribute('class','cm-lt');shape.dataset.nodeId=id;shape.dataset.kind=kindOf(cap,id);
        if(cap) shape.dataset.capability=cap;
        layer.append(shape);shapes.push([shape,id,cap]);
      });
      svg.insertBefore(layer,svg.querySelector(':scope > .cm-hits'));
      live={drawing,layer,shapes};
    }
    // Each chip shows its capability's latest execution in the run, each of
    // its scenarios lit from that scenario's own read. The console's own
    // execution keeps the traversal Explorer is following for its open read.
    const views=new Map();
    if(chips && now) {
      const child=runtime.state.childRoot;
      const own=x=>child ? x.key===child : x.parent===null && x.capability===state.capability;
      for(const x of new Map(now.kept.map(x=>[x.capability,x])).values()) {
        const byNode=new Map(),decks=now.chips.get(x.capability)?.decks ?? [];
        decks.forEach((d,i)=>{
          const t=own(x) && d.scenarioId===deck.scenarioId ? traversal : executionView(x,d,now);
          for(const id of partsOf(d)) if(!byNode.has(id)) byNode.set(id,t);
          if(i===0) byNode.set('',t);
        });
        views.set(x.capability,byNode);
      }
    }
    // Each light carries the traversal it shows, so acceptance evidence reads
    // the same current, busy and phase facts the console paints.
    for(const [shape,id,cap] of live.shapes) {
      const chip=cap ? views.get(cap) : null,t=chip ? chip.get(id) ?? chip.get('') : traversal,lit=t ? lightOf(t,id) : null;
      shape.setAttribute('class',lit?'cm-lt cm-lt-'+lit:'cm-lt');
      shape.dataset.phase=t?.phases?.get(id)?.phase ?? '';
      shape.dataset.current=String(!!t?.current?.has(id));
      shape.dataset.busy=String(!!t?.busy?.has(id));
    }
    invocations(deck,run);
    if(evidenceOf()!==evidenceKey) later();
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
  const estateKey=e=>e.key+'|'+e.notes.map(n=>n.capability+':'+n.why).join(',')+'|'+(e.error ?? '');
  function estateNow() {
    const {source:src,playback}=runSource();
    const sig=[src?.id,src?.events.length,src?.ended,playback?.id ?? '',state.capability,...[...scenes].map(([c,e])=>c+':'+e.state)].join('|');
    if(est.sig===sig) return est;
    if(est.runId!==src?.id) executionViews.clear();
    const plan=src ? runEstate(src,{read,consoleOf}) : {all:[],chips:new Map(),kept:[],notes:[],hidden:0,ms:null};
    const key=JSON.stringify([state.capability,src?.id,plan.ms,src?.ended,plan.kept.map(x=>[x.key,x.capability,x.parent,x.by,x.phase,[...x.calls]])]);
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
  // Every scene part one scenario read publishes: its nodes, its observation
  // bindings and its boundary's input, fields, event, outcome and variants.
  const parts=new WeakMap();
  function partsOf(deck) {
    if(!parts.has(deck)) {
      const ids=new Set((deck.nodes ?? []).map(n=>n.id));
      for(const b of deck.observationMap?.bindings ?? []) ids.add(b.nodeId);
      for(const b of deck.observationMap?.boundaries ?? []) if(b.scenarioId===deck.scenarioId) {
        for(const id of [b.inputNodeId,b.eventNodeId,b.outcomeNodeId,...(b.fields ?? []).map(f=>f.nodeId),...(b.variants ?? []).map(v=>v.nodeId)]) if(id) ids.add(id);
      }
      parts.set(deck,ids);
    }
    return parts.get(deck);
  }
  // One execution's own traversal of one of its scenarios in the run, as its
  // nested circuit computes it, up to the replay clock when replaying.
  function executionView(x,deck,{source:src,playback}) {
    if(!src) return null;
    try {
      const view=viewOf(deck),scoped=scopeExecution(src,executionGraph(src,x.capability,x.key ?? undefined));
      const id=(x.key ?? '')+'\n'+deck.scenarioId,sig=playback ? 'replay:'+playback.id : 'live:'+scoped.events.length+':'+scoped.ended;
      let c=executionViews.get(id);
      if(c?.sig!==sig || c.deck!==deck) {
        const full=playback ? scopeExecution(playback.allSource,executionGraph(playback.allSource,x.capability,x.key ?? undefined)) : scoped;
        const timeline=playback ? replayTimeline(view,full) : null;
        c={sig,deck,timeline,model:buildTraversal(view,full,timeline)};
        executionViews.set(id,c);
      }
      return traversalState(c.model,{run:scoped,...(playback ? {position:playback.timeline.start+playback.clock.position-c.timeline.start} : {})});
    } catch { return null; }
  }
  // What the estate drawing leaves out, said in the lens beneath it.
  function estateNotes() {
    if(looking()!=='estate' || !est.source) return;
    if(est.error) lens.append(line('The run’s estate drawing is unavailable ('+est.error+').'+(home() ? '' : ' This capability’s declaration is drawn instead.'),'cm-note warning'));
    const said=new Map();
    for(const n of est.notes) said.set(n.capability+' · '+n.why,(said.get(n.capability+' · '+n.why) ?? 0)+1);
    for(const [text,n] of said) lens.append(line('Not drawn yet: '+text+(n>1?' ('+n+' executions)':'')+'.','cm-note'+(text.includes('unavailable')?' warning':'')));
    if(est.hidden>0) lens.append(line(est.hidden+' further execution'+(est.hidden===1?'':'s')+' it invoked will be drawn with '+(est.hidden===1?'its invoker':'their invokers')+'.'));
    if(est.notes.some(n=>n.why.includes('unavailable'))) lens.append(el('div',{class:'cm-actions'},[button('Read unavailable scenarios again',()=>{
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
      $('cm-invocations').replaceChildren(line('The selected child execution graph is unavailable. Its evidence is held.','cm-note warning'));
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
    if(parent && runId) items.push(tile('Invoked by',parent.capabilityId,()=>openChild({...parent,runId}),'arrow-up','accent'));
    for(const child of children) {
      const at=invokingNode(deck,graph,child),from=at ? deck.nodes.find(n=>n.id===at)?.label ?? at : 'call site unmapped';
      items.push(tile(child.capabilityId,from,()=>openChild({capabilityId:child.capabilityId,rootExecutionId:child.rootExecutionId,runId}),'nest','accent'));
    }
    host.replaceChildren(...(items.length ? [grid('Invocations',...items)] : [line(!owning ? 'No run is selected.'
      : runId ? (run?.ended ? 'This run invoked no other capability from this circuit.' : 'No nested invocation observed yet.')
      : 'Open a run by its ID to follow the capabilities it invokes.')]));
  }

  function catalogue() {
    const search = el('input',{type:'search',class:'cm-input',placeholder:'Filter by any words in a capability’s name or namespace','aria-label':'Filter catalogue','data-catalogue-search':''});
    const list = el('div'), count = line('');
    search.value = catalogueQuery;
    function render() {
      const matches = catalogueMatches(state.catalog,catalogueQuery);
      if (catalogueStart >= matches.length) catalogueStart = 0;
      count.textContent = state.catalog.length ? matches.length + ' of ' + state.catalog.length + ' capabilities · catalogue health is not in this read'
        : state.catalogError || 'Reading the capability catalogue…';
      list.replaceChildren(grid('Capabilities',...matches.slice(catalogueStart,catalogueStart+40).map(c => tile(c.capabilityId,c.namespaceId ?? '',() => openCapability(c),'cube'))));
      const pages=el('div',{class:'cm-actions'});
      if (catalogueStart) pages.append(button('Previous',() => { catalogueStart -= 40; render(); }));
      if (catalogueStart+40 < matches.length) pages.append(button('Next',() => { catalogueStart += 40; render(); }));
      list.append(pages);
    }
    search.oninput = () => { catalogueQuery = search.value; catalogueStart = 0; render(); };
    block(lens,'page-head',{glyph:'catalog',title:'The capability catalogue',kicker:'Estate',
      lede:'Open a capability onto its scenario circuit and run it from its input, or start from an objective in the run strip above.'});
    render(); lens.append(search,count,list);
    if(state.catalogRetry) lens.append(button('Retry the catalogue',state.catalogRetry));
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

  // Platform facts the design's levels show: the last run on the circuit and
  // Runs, each operation's time in it, and the declaration's read identity.
  function enrich(levels,evidence) {
    const runs=levels['observe-1'],root=levels['circuit-1'];
    if(runs) {
      const said=evidence ? [evidence.terminal?.kind==='variant'?evidence.terminal.variantId:evidence.state,(runtime.state.childRoot?'whole run ':'')+milliseconds(evidence.duration)].join(' · ') : null;
      runs.sub=said ? 'Run '+evidence.runId+' · '+said : 'Open a run, replay the latest, or run it from its input contract.';
      const fact=root?.facts.find(f=>f.to==='at=observe&n=1');
      if(fact) Object.assign(fact,{value:said ?? 'No run open',tone:evidence?.terminal?.classification==='failure' || evidence?.state==='failed'?'danger':evidence?'good':'quiet'});
    }
    for(const [k,item] of Object.entries(levels)) {
      if(!k.startsWith('operation-') || !evidence) continue;
      const op=scene.byLevel.get(k),span=evidence.operations.find(i=>i.nodeId===op?.scene);
      if(span) item.facts.push({label:'Last run',value:milliseconds(span.to-span.from),glyph:'stopwatch',tone:'good',to:'at=observe&n=1'});
    }
    const d=state.document,boundary=levels['boundary-1'];
    if(boundary && d) boundary.sub=[d.namespaceId,d.capabilityVersionPk!=null && 'version '+d.capabilityVersionPk,'estate model '+d.estateModelPk].filter(Boolean).join(' · ');
  }

  function render() {
    prepare();
    const runCapability=$('run-capability');
    if(runCapability) { runCapability.disabled=!state.capability; runCapability.title=state.capability ? 'Open '+state.capability+'’s input and run it' : 'Open a capability from the catalogue first'; }
    const active=document.activeElement,range=active && 'selectionStart' in active ? [active.selectionStart,active.selectionEnd] : null;
    park();
    const deck=source,doc=state.document,ws=state.ws,sc=scenario();
    const key=draftScope(state,deck,sc),changes=doc ? drafts.get(key) ?? new Map() : new Map();
    const step=trail.findLast(s=>s[0]==='level') ?? ['level','circuit','1'];
    const [,at,num]=step,n=Number(num),levels=scene ? sceneLevels(scene,changes.size) : {};
    const evidence=runtime.evidence?.();
    evidenceKey=evidenceOf();
    const lk=looking(),now=(scene || home()) && lk==='estate' ? estateNow() : null,drawn=now?.drawing ?? null;
    estateShown=now ? estateKey(now) : '';
    if(scene) {
      levels['circuit-1'].sub=now && !drawn
        ? now.source ? 'Showing the declaration until the run’s circuits are available at this position.'
          : 'Open or start a run to draw every capability it executes.'
        : V.views[look].about;
      enrich(levels,evidence);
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
      shown=drawn ?? scene.drawing(look);
      view.show({...input,circuit:{views:{...scene.views,[look]:shown},components:levels}});
      ready=true;
    } catch(e) { error=e.message; shown=null; }
    else if(home() && drawn) try {
      shown=drawn;
      view.show({...input,circuit:{views:{estate:shown},components:levels}});
      ready=true;
    } catch(e) { shown=null; now.error=e.message; }
    if(!ready) {
      view.show({...input,circuit:{views:{},components:home() ? levels : {'change-1':{count:changes.size}}}});
      const said=home() ? homeState(now) : error || state.sceneError && 'Circuit unavailable ('+state.sceneError+').' || runtime.state.message ||
        (cap?'Reading the circuit…':'Choose a capability from the catalogue.');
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
    else if(active?.hasAttribute?.('data-catalogue-search') && !active.isConnected) {
      const next=lens.querySelector('[data-catalogue-search]');
      next?.focus({preventScroll:true});
      if(next && range) try { next.setSelectionRange(...range); } catch {}
    }
  }

  // The estate home's lens: which run is drawn, and every run across the
  // estate beneath it, live and retained, each opening on its capability.
  function estateHead(now) {
    const src=now?.source,row=src ? runtime.liveRuns().find(r=>r.runId===runtime.runIdOf(src)) : null;
    return {title:'The estate',glyph:'signal',tone:'quiet',facts:[],actions:[],trail:[],
      sub:row ? (runtime.state.pinned ? 'Selected run ' : 'Newest run ')+row.runId+' · '+(row.capabilityId ?? 'capability not named')+' · '+(src.ended ? 'ended' : 'running')
        : 'Every run the API host publishes appears here as it starts, whatever capability it executes.'};
  }
  function homeState(now) {
    const src=now?.source,id=runtime.runIdOf(src),cap=src ? runtime.liveRuns().find(r=>r.runId===id)?.capabilityId : null;
    if(!src) return 'Waiting for the next run anywhere in the estate. Each run appears here as it starts, whatever capability it executes.';
    if(now.error) return 'The estate drawing of run '+id+' is unavailable ('+now.error+').';
    if(!now.all.length) return 'Run '+id+(cap ? ' of '+cap : '')+' has started. Its circuits are drawn as it reaches them.';
    const failed=now.notes.filter(n=>n.why.includes('unavailable'));
    if(failed.length && !now.kept.length) return 'Run '+id+' is not drawn yet: '+failed.map(n=>n.capability+' · '+n.why).join('; ')+'.';
    return 'Reading the circuits run '+id+' executed…';
  }
  function estateLevel() {
    estateNotes();
    show('run-lines','runs-history');
    lens.append(el('div',{class:'cm-actions'},[button('Open the capability catalogue',()=>go([['catalogue']]))]));
    const opened=state.capability+'|'+state.namespace;
    if(runsOpened!==opened) { runsOpened=opened; runtime.runs(); }
  }

  function levelBody({at,entry,levels,deck,doc,ws,sc,key,changes}) {
    let [type,id]=current();
    const missing = () => lens.append(line('This selection is unavailable in the current read.'));
    if(home() && type!=='catalogue') return estateLevel();

    if(!type || type==='level') {
      if(at==='change') type='changes';
      else if(!ready) {
        lens.append(grid('Declaration',tile('Declaration sections',state.detailsError ?? (ws?ws.nodes.size+' sections':'Reading…'),()=>go([['sections']]),'rows')));
        return;
      }
      else if(!entry) { lens.replaceChildren(line('This component is unavailable in the selected revision.'),button('Circuit',root));return; }
      else if(at==='circuit') return estateNotes();
      else if(at==='observe') return runsLevel();
      else if(at==='boundary') return boundaryLevel(ws,doc);
      else if(at==='page') return;
      else if(PART_LEVELS.has(at)) {
        id=selected();type='part';
        if(at==='given') show('observe');
        if(!id) return;
      } else return;
    }
    const title=([kind,k,index])=>kind==='level'?levels[k+'-'+index]?.title ?? k:
      kind==='coordinate'?ws?.coordinates.find(c=>c.id===k)?.label || k:
      kind==='section'?ws?.nodes.get(k)?.label ?? k:kind==='row'?'Record '+(Number(index)+1):
      kind==='action'?operationActions[k]?.[0] ?? k:kind==='sections'?'Declaration sections':kind==='catalogue'?'Catalogue':kind==='run'?'Run this capability':k || kind;
    if(current()[0]!=='level') {
      const crumbs=el('nav',{'aria-label':'Declaration trail',class:'cm-edit-nav'},[button('Circuit',root)]);
      trail.forEach((step,i)=>crumbs.append(' › ',button(title(step),()=>go(trail.slice(0,i+1)))));
      lens.replaceChildren(crumbs);
    }
    if (type === 'catalogue') return catalogue();
    if (type === 'run') return show('observe');
    if (type === 'changes') return changeSet(doc,changes);
    if (type === 'sections' || type === 'coordinate') return sections(type,id,ws,sc);
    if (type === 'part') return part(id,deck,doc,ws,sc);
    if (type === 'action') return action(id,doc,key,changes);
    if (type === 'binding') {
      const binding = deck?.operationBindings?.find(b => b.nodeId === selected());
      if (!binding || !Object.hasOwn(binding,id)) return missing();
      lens.append(el('pre',{class:'console-code',text:value(binding[id])}),line('Changing a binding requires a published authoring operation.'));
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

  function boundaryLevel(ws,doc) {
    if(state.detailsError) return lens.append(line('The capability details read failed ('+state.detailsError+'). The circuit is read separately; Runs and Observe remain available.','cm-note error'));
    if(!doc || !ws) return lens.append(line('Reading the declaration sections…'));
    lens.append(grid('Read',
      tile('Namespace',doc.namespaceId ?? 'Not returned',()=>go([['sections']]),'domain'),
      tile('Capability version',doc.capabilityVersionPk ?? 'Not returned',()=>go([['sections']]),'revision'),
      tile('Estate model',doc.estateModelPk ?? 'Not returned',()=>go([['sections']]),'database'),
      tile('Reading',String(doc.readingDefinitionSha256 ?? '').slice(0,12) || 'Not returned',()=>go([['sections']]),'digest'),
      tile('Read at',doc.readAt ? new Date(doc.readAt).toLocaleString() : 'Not returned',()=>go([['sections']]),'clock')));
    if(ws.policy?.state!=='RESOLVED') lens.append(line('Navigation policy '+words(ws.policy?.state ?? 'not returned')+'.','cm-note error'));
    if(ws.coverage.length) lens.append(line(ws.coverage.length+' navigation coverage violation'+(ws.coverage.length===1?'':'s')+': '+ws.coverage.map(c=>c.check_key).join(', ')+'.','cm-note error'));
  }

  function changeSet(doc,changes) {
    if (!doc) return lens.append(line(state.detailsError || 'Declaration details unavailable.'));
    lens.append(line('Proposals stay in this open page and confer no write authority. Reloading clears them. The workspace API publishes no declaration writer, so the change set cannot be declared yet.'));
    if (!changes.size) lens.append(line('No proposed changes for this selection.'));
    for (const [k,c] of changes) lens.append(el('article',{class:'cm-edit'},[
      button(c.label,() => go(c.trail)),el('pre',{class:'console-code',text:'Before  ' + value(c.before) + '\nAfter   ' + value(c.after)}),
      button('Remove proposal',() => { changes.delete(k); render(); })]));
    lens.append(button('Declare unavailable',null,{disabled:''}));
  }

  function sections(type,id,ws,sc) {
    if (!ws) return lens.append(line(state.detailsError || 'Reading the declaration sections…'));
    const coordinates = [...new Set([...ws.nodes.values()].map(n => n.coordinate ?? n.node.split('.')[0]))];
    const title=k=>ws.coordinates.find(c=>c.id===k)?.label || k;
    if (type === 'sections' && coordinates.length > 1)
      return lens.append(grid('Declaration',...coordinates.map(k => tile(title(k),sectionsFor(ws,k).length + ' sections',() => down('coordinate',k),'folder'))));
    const nodes = type === 'coordinate' ? sectionsFor(ws,id) : [...ws.nodes.values()];
    if (!nodes.length) return lens.append(line('This selection is unavailable in the current read.'));
    return lens.append(grid(type === 'coordinate' ? title(id) : 'Sections',...nodes.map(node => {
      const s = nodeStatus(ws,node,sc);
      const tone = s.refuse ? 'danger' : s.warn ? 'warn' : s.state==='POPULATED' ? 'quiet' : 'quiet';
      return tile(node.label || node.node,[words(s.state),s.count,s.refuse ? 'refuse ' + s.refuse : null,s.warn ? 'warn ' + s.warn : null].filter(v => v != null).join(' · '),() => down('section',node.node),'rows',tone);
    })));
  }

  function part(id,deck,doc,ws,sc) {
    const item = model.parts.get(id) ?? model.details.get(id);
    if (!item) return lens.append(line('This selection is unavailable in the current read.'));
    const binding = deck.operationBindings?.find(b => b.nodeId === id);
    if (binding) lens.append(grid('Binding',...Object.entries(binding).filter(([k]) => !['nodeId','ordinal'].includes(k))
      .map(([k,v]) => tile(k,value(v),() => down('binding',k),'binding'))));
    const match = ws && selectionForScene(doc,ws,id,sc);
    if (match) lens.append(grid('Declared record',tile(ws.nodes.get(match.node).label,rowLabel(ws.nodes.get(match.node),nodeRows(doc,ws.nodes.get(match.node),sc).rows[match.row],match.row),() => down('row',match.node,String(match.row)),'pilcrow')));
    if (item.kind === 'operation' && doc) {
      const actions = el('div',{class:'cm-actions','aria-label':'Propose a change'});
      for (const [action,[name]] of Object.entries(operationActions))
        actions.append(button(name,() => down('action',action)));
      lens.append(actions);
    }
    show('component-evidence','declaration');
    const host=$('declaration-detail');
    if (model.details.has(id) && runtime.state.detailId!==id && !host.childElementCount)
      host.replaceChildren(button('Inspect declaration',() => runtime.openDetail(id)));
    else if (!model.details.has(id) && !host.childElementCount) host.replaceChildren(line('No declaration detail is published for this component.'));
  }

  function editor(target,before,caption,description,key,changes,structural = false) {
    const prior = changes.get(JSON.stringify(target)), buffer = JSON.stringify([key,target]);
    block(lens,'word-field',{name:'proposal',label:caption,glyph:'pilcrow',multiline:true,
      state:'Local draft','state-tone':'quiet','kept-word':'Current value',kept:value(before)});
    const input = lens.querySelector('#field-proposal');
    input.value = pending.get(buffer) ?? (prior ? value(prior.after) : structural ? '' : value(before));
    input.oninput = () => pending.set(buffer,input.value);
    const error = el('p',{role:'alert',class:'cm-note error'});
    const json = !structural && typeof before !== 'string' && before !== null;
    lens.append(line(description + (json ? ' · JSON' : '')),error,
      button('Stage change',() => {
        let after = input.value;
        if (structural && !after.trim()) { error.textContent = description + ' required.'; return; }
        try { if (json) after = JSON.parse(after); }
        catch { error.textContent = 'Enter a valid JSON value.'; return; }
        drafts.set(key,changes); pending.delete(buffer);
        stage(changes,target,before,after,trail,caption);
        go([['level','change','1']]);
      },{class:'cm-btn cm-btn-primary'}));
  }

  function action(id,doc,key,changes) {
    const item = model.parts.get(selected());
    if (!doc || item?.kind !== 'operation' || !Object.hasOwn(operationActions,id)) return lens.append(line('This selection is unavailable in the current read.'));
    const [name,description] = operationActions[id];
    const providers = model.related(item.id).filter(p => p.kind === 'provider').map(p => p.id);
    editor(['operation proposal',item.id,id],id === 'rebind' ? (providers.length ? providers : 'Provider mapping unavailable') : item.id,label(item) + ' / ' + name,description,key,changes,true);
  }

  function record(type,id,deck,doc,ws,sc,key,changes) {
    const missing = () => lens.append(line('This selection is unavailable in the current read.'));
    const record = type === 'field' ? trail.at(-2) : current();
    const node = ws?.nodes.get(record?.[1]);
    if (!node) return missing();
    const status = nodeStatus(ws,node,sc), data = nodeRows(doc,node,sc);
    if (type === 'section') {
      if (status.state === 'READ_ON_DEMAND') return lens.append(line('Read on demand: '+node.source_result_set+' is not part of the capability reading.'));
      if (!data.read) return lens.append(line('Not read: the reading returned no '+node.source_result_set+' set.'));
      if (data.scopedBy) lens.append(line('Records of scenario '+sc.id+' (by '+data.scopedBy+').'));
      if (node.value != null) lens.append(grid('Declared value',tile(node.label,value(node.value),() => {},'pilcrow')));
      for (const marker of data.markers) lens.append(line(words(marker.row_state)+' marker: '+(Object.entries(marker).filter(([k, v]) => v != null && !['result_set', 'row_state'].includes(k)).map(([k, v]) => k+' '+value(v)).join(' · ') || 'no fields'),'cm-note warning'));
      if (!data.rows.length) return lens.append(line(words(status.state) || 'No records returned.'));
      return lens.append(grid(node.label,...data.rows.map((r,i) => tile(rowLabel(node,r,i),sceneKey(node,r) || node.label,() => down('row',node.node,String(i)),'pilcrow'))));
    }
    if (!data.read || record?.[0] !== 'row') return missing();
    const row = data.rows[Number(record[2])];
    if (!row) return missing();
    if (type === 'row') {
      const key2 = sceneKey(node,row);
      if (key2 && runtime.hasComponent(key2)) lens.append(el('div',{class:'cm-actions'},[button('Show on the circuit',() => component(key2))]));
      return lens.append(grid(rowLabel(node,row,Number(record[2])),...Object.keys(row).filter(k => !['result_set','row_state'].includes(k)).map(k => tile(k,value(row[k]),() => down('field',k)))));
    }
    if (type !== 'field' || !Object.hasOwn(row,id)) return missing();
    if (!deck && !state.sceneError) return lens.append(line('Waiting for the scenario revision…'));
    editor(['field',node.node,sceneKey(node,row),record[2],id],row[id],
      [node.label,rowLabel(node,row,Number(record[2])),id].join(' / '),'Proposed value',key,changes);
  }

  return { render,frame,prepareReplay,write,restore,reset:(at,n='1',next) => { trail = at ? [['level',at,String(n)]] : []; runsOpened=null; if(looks.includes(next)) look=next; },component,selected,
    open:at => go([['level',at,'1']]),run:runForm };
}
