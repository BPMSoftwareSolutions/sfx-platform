// Explorer is the capability console. The circuit is the map and every part of
// it opens one level beneath it, in the lens. Published reads fill the levels:
// the scenario read draws the circuit, the details read fills the declaration
// sections and records, and run evidence lights the drawing and fills Runs.
// Panels with their own controllers live in the dock and are shown in the lens
// at the level they belong to. The run strip over every console, the Runs level
// and the estate home's runs are the console's pages (run-surfaces.js), drawn
// again from fresh documents whenever what they show changes. Opening a level
// reads; it never admits a run.
import {block,redraw} from './console-blocks.js';
import {theme as shellTheme} from './shell.js';
import {mountCamera} from './console-camera.js';
import {createConsole} from './console-view.js';
import {recordedRoot} from './console-sources.js';
import {scenarioConsole,estateDrawing,runEstate,statusesOf,timingOf,estateTiming} from './console-scene.js';
import {components,traceOf,runOf as runStates,executionsOf,placeOf,routeLength,stepOf as reached} from './console-layout.js';
import {runFromEvidence,runsDocument,workDocument,catalogueDocument,runReport,playerDocument,executionsOf as executionsRead} from './console-documents.js';
import {createRunList,drawStrip,drawRuns,drawEstate,actOn,evidenceExport,download} from './run-surfaces.js';
import {liveRow,ended} from './estate-runs.mjs';
import {runLink} from './run-evidence.mjs';
import {estateExport} from './estate-export.js';
import {capturedTimestamp} from './deck-trace.js';
import {marks,V,C,pages,contracts} from './console-data.js';
import {problems} from './contract-check.js';
import {evidenceModel} from './run-evidence.mjs';
import {buildTraversal,traversalState} from './traversal.js';
import { el } from './dom.js';
import { executionGraph, invokingNode, createExecutionPrefix, runExecutions, scopeExecution } from './nested-execution.js';
import { OBJECTIVE_CAPABILITY } from './objective-run.js';
import { nodeRows, nodeStatus, rowLabel, sceneKey, selectionForScene } from './explorer-model.mjs';
import { circuitParts, readTrail, stage, draftScope, sectionsFor, catalogueMatches } from './maintenance-model.mjs';
// Keep short-lived JSON copies for a retained run opened by URL. Both live views use one mounted observer.
import XK from './experience/data/kinds.json' with { type: 'json' };
import { keepReads } from './workspace-reads.js';
keepReads(XK.reads.keep);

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

// Beside the reads and the selection, the console is given: objective, the objective composer's controller
// (objective-run.js); openRun(row, options) and openRecordedRun(id), which open a run on the capability it
// executed; changeScenario(id); scenarios(), the open capability's scenarios for the strip's choice; signedIn(),
// whether the reader may run a capability; trail(steps), given the console's own steps (the capability, then each
// level opened beneath it) for the shell's trail; channel({label, tone, glyph}), the live channel as the strip
// says it, for the shell's status bar; and agent(), the repair agent's Agent in the toolbar as the console's dock gives it
// (console-dock.js: its name, how many findings stand, and what it does), or null while the dock is not loaded.
export function createMaintenance({state,runtime,scenario,sync,openCapability,openChild,readScene,readRecording,objective,openRun,openRecordedRun,changeScenario,scenarios=()=>[],signedIn=()=>true,trail:toTrail=()=>{},channel=()=>{},agent=()=>null}) {
  const bar=$('cm-bar'),lens=$('cm-lens'),map=$('cm-map'),dock=$('cm-dock'),surface=$('region-console') ?? map.parentElement;
  const drafts=new Map(),pending=new Map(),recent=[];
  // The person's camera over a look that holds one, and full screen in every look, its controls drawn from the camera
  // block beside the circuit.
  const camera=mountCamera({map,host:$('cm-camera'),stage:$('cm-stage'),foot:$('status'),draw:(host,slots)=>redraw(host,n=>block(n,'camera',slots))});
  let look,trail,source,scene,error,model,lastFrame,ready=false,catalogueQuery='',dot={key:'',now:0,to:0,pace:1,said:'',raf:0,last:0,d:'',len:0,moving:0},seekUntil=0,opened=null,routeError=null,runsOpened=null,evidenceKey='',queued=false;
  // The drawing on the map, and for the estate look the run it draws.
  let shown=null,est={sig:null,key:'',kept:[],notes:[],chips:new Map()},estateShown='',phasesShown='',prefix=null;
  const scenes=new Map();
  const later=()=>{ if(queued) return; queued=true; queueMicrotask(()=>{ queued=false; render(); }); };
  // With no capability selected the console is the estate home: the estate
  // look of the newest run anywhere in the estate, or the run the reader picked.
  const home=()=>!state.capability && !state.doc;
  const looking=()=>home() ? 'estate' : look;
  // The lens says what the open run says; it is rebuilt when that run starts or ends, not on every receipt.
  const recording=()=>source?.recorded && source.recorded.runId===runtime.runIdOf(runtime.owningRun()) ? source.recorded : null;
  const evidence=()=>recording()?.model ?? runtime.evidence?.();
  const evidenceOf=()=>{const e=evidence();return e?[e.runId,e.state,e.duration!=null,e.terminal?.kind ?? ''].join('|'):'';};
  const current=()=>trail.at(-1) ?? [];
  const panelOf=name=>dock.querySelector(`[data-panel="${name}"]`) ?? lens.querySelector(`[data-panel="${name}"]`);
  const show=(...names)=>{for(const name of names) lens.append(panelOf(name));};
  const park=()=>{for(const node of lens.querySelectorAll(':scope > [data-panel]')) dock.append(node);};
  // The scene is the adapter's capability document, rebuilt when the scenario read or the details read
  // it adds to changes.
  let sourceDetails=null;
  function prepare() {
    const deck=runtime.state.deck ?? state.command,details=state.document?.capabilityId===deck?.capabilityId ? state.document : null;
    if(source===deck && sourceDetails===details && model) return;
    source=deck;sourceDetails=details;model=circuitParts(deck);scene=null;error=null;ready=false;dot.key='';
    if(deck) try { scene=scenarioConsole(deck,[],details); } catch(e) { error=e.message; }
    // A command declaration has no estate playback evidence.
    if(deck && deck===runtime.state.deck) {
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
  // The console's own steps go to the shell's trail, which draws them once after Explorer and its view; the switch
  // between Live circuit and Experience is the shell's too.
  function navigate(url) {
    // A part opened from the canvas on the screen opens its level beneath the circuit: the canvas returns to the
    // console first, so the level is seen. A link that opens a circuit keeps the screen.
    const beneath=url.pathname.endsWith('/catalogue') || level(url.searchParams)[1]!=='circuit';
    if(beneath && camera.full()) return void camera.windowed().then(()=>opens(url));
    return opens(url);
  }
  // A child opened from the run report still belongs to the parent's run.
  // Resolve the selected execution at review time, including after replay.
  function childRun() {
    const child=runtime.state.childRoot;
    if(!child) return null;
    const owning=runtime.state.playback?.allSource ?? runtime.owningRun();
    return {child,runId:runtime.state.apiId ?? runtime.runIdOf(owning),executions:runExecutions(owning)};
  }
  const view=createConsole({bar,map,lens,linkFor,trail:toTrail,navigate,childRun});
  function opens(url) {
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
  }
  // The design's light and dark themes: the shell's one theme, chosen in its bar and kept by the app.
  function theme(next) {
    for(const host of [surface,...surface.querySelectorAll('.console-surface')]) host.dataset.theme=next;
  }
  shellTheme.follow(theme);

  // The run strip over every console, the estate home's included, mounted in its landmark before any read; and
  // the Runs level's and the estate home's pages, each a host the lens shows at its level and the dock keeps
  // between. Each is drawn again from fresh documents when what it shows changes, and acts on its data attributes.
  const strip=document.querySelector('[data-slot="run-strip"]'),zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const runsPage=el('section',{class:'cm-run-page','data-panel':'runs-page'}),estatePage=el('section',{class:'cm-run-page','data-panel':'estate-page'});
  dock.append(runsPage,estatePage);
  const list=createRunList({liveRuns:()=>runtime.liveRuns(),changed:()=>surfaces()});
  let stripKey=null,stripDoc=null,stripSteps=new Map(),shownParts=[],said=null,saidTimer=0;
  // What the strip shows, from the client's own state: how the console follows runs, the run it holds, that run's
  // clock and steps, the live channel, the objective and the capability's scenarios.
  function stripInput() {
    const rs=runtime.state,playback=rs.playback,clock=playback?.clock,model=evidence();
    const owning=runtime.owningRun?.() ?? null,src=playback?.source ?? runtime.latestRun?.() ?? null;
    const policy=rs.deck?.observationMap?.flowPolicy ?? null,cap=state.capability || null;
    const doc=src && cap && scene ? runsNow().runs[0] : null;
    const row=src ? liveRow(owning ?? src) : null;
    const run=src ? {id:rs.apiId ?? runtime.runIdOf(owning ?? src) ?? src.id,capability:cap ?? row?.capabilityId ?? null,namespace:cap ? state.namespace : row?.namespaceId ?? null,
      state:!src.ended ? 'running' : doc?.state && doc.state!=='running' ? doc.state : 'ended',source:rs.apiOwned ? 'retained' : 'live',pinned:Boolean(rs.pinned)} : null;
    // The clock is the run's own, from its first record to its last, until its evidence times it (once it has ended,
    // on a capability); a run still going shows the run so far. It plays only on a capability.
    const last=src?.events?.at(-1)?.record,whole=capturedTimestamp(last?.payload?.at ?? last?.receivedAt)-capturedTimestamp(src?.startedAt);
    const length=playback ? playback.timeline.duration : cap ? model?.timeline?.duration ?? model?.duration ?? whole : whole;
    const at=playback ? clock.position : length;
    const failed=doc?.state==='failed' ? doc.failure?.operation : null;
    const steps=cap && scene && model ? scene.cap.authority.operations.map(o=>{
      const i=model.operations.find(x=>x.nodeId===scene.scenes.get('operation-'+o.ordinal));
      if(!i || !Number.isFinite(i.from)) return null;
      const state=Number.isFinite(i.to) && i.to<=at ? (o.name===failed ? 'failed' : 'done') : i.from<=at ? 'current' : 'pending';
      return {n:o.ordinal,label:o.name,from:i.from,state,to:'at=operation&n='+o.ordinal};
    }).filter(Boolean) : [];
    const connection=rs.apiOwned || /^connected/.test(rs.connection) || /^invalid/.test(rs.connection) ? 'open'
      : rs.connection==='reconnecting' ? 'closed' : rs.connection==='connecting' ? 'connecting' : 'unavailable';
    return {mode:!playback ? 'live' : playback.preparing ? 'replay' : clock.done ? 'ended' : clock.paused ? 'paused' : 'replay',run,
      clock:src && Number.isFinite(length) ? {at:Math.min(Math.max(0,at),length),length,paused:Boolean(playback && !playback.preparing && !clock.done && clock.paused),steps} : null,
      speed:cap ? rs.rate : null,rates:cap ? policy?.replayRates ?? {} : {},policy:Boolean(policy),preparing:Boolean(playback?.preparing),
      capability:cap,file:Boolean(state.doc),signedIn:signedIn(),held:Boolean(model?.held && src?.ended),estate:Boolean(!state.command && owning?.graph && !owning.ambiguous),
      observer:{connection,seen:rs.apiOwned ? Number(Boolean(rs.apiRun)) : runtime.liveRuns().length,lag:lagOf(runtime.lag?.())},
      objective:objective.state(),scenarios:cap ? scenarios() : []};
  }
  // How far behind the live channel delivers, as the strip and the status line say it: the newest record's delay from
  // the API host receiving it to this page, in the console's words, and when it arrived (player observer lag).
  function lagOf(l) {
    if(!l || !Number.isFinite(l.seconds)) return null;
    const n=Math.round(l.seconds),W=C.runs.lag,h=Math.floor(n/3600),m=Math.floor(n/60)%60,sec=n%60;
    const span=(n<60 ? W.spans.seconds : n<3600 ? W.spans.minutes : W.spans.hours).replace('{h}',h).replace('{m}',n<3600 ? Math.floor(n/60) : m).replace('{s}',sec);
    const time=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(l.at);
    return {seconds:n,state:n>W.late ? 'behind' : 'current',span,time};
  }
  function lagSaid() {
    const l=lagOf(runtime.lag?.());
    return l ? {state:l.state,text:C.runs.lag[l.state].label.replace('{span}',l.span).replace('{time}',l.time),about:C.runs.lag[l.state].about} : null;
  }
  // A strip or page that cannot be drawn says so where it stands; the circuit and the run clock go on.
  function surfaces() {
    try {
      const input=stripInput(),key=JSON.stringify(input,(k,v)=>(k==='at' || k==='length') && typeof v==='number' ? Math.round(v/100) : v);
      // The live channel as the strip says it, for the shell's status bar.
      const o=C.runs.observer[input.observer.connection];
      if(o) channel({label:o.label.replace('{n}',String(input.observer.seen)),tone:o.tone,glyph:o.glyph});
      if(key!==stripKey) {
        stripKey=key;stripDoc=null;
        stripDoc=playerDocument(input);
        stripSteps=new Map((input.clock?.steps ?? []).map(s=>[s.n,s]));
        if(strip) drawStrip(strip,{player:stripDoc,inputs:{cap:state.capability,look:looking()}});
      }
    } catch(e) { strip?.replaceChildren(line(say('strip-unavailable',{error:e.message}),'cm-note warning')); }
    try { drawPages(); }
    catch(e) { for(const host of [runsPage,estatePage]) if(host.parentElement===lens) host.replaceChildren(line(say('page-unavailable',{error:e.message}),'cm-note warning')); shownParts=[]; }
  }
  // The Runs level's page and the estate home's, while the lens shows them.
  function drawPages() {
    const inputs={cap:state.capability,look:looking()};
    if(runsPage.parentElement===lens && scene) {
      const runs=runsNow(),{doc:listDoc}=list.document(state.capability || null,zone),parts=[runs,listDoc,stripDoc,said,inputs.cap,inputs.look];
      if(parts.some((p,i)=>p!==shownParts[i])) { shownParts=parts; drawRuns(runsPage,{runs,run:runs.runs[0] ?? null,player:stripDoc,list:listDoc,said,inputs},view.rewrite); }
    }
    else if(estatePage.parentElement===lens) {
      const {doc:listDoc}=list.document(null,zone,runtime.following?.() ?? null),parts=[listDoc,inputs.look];
      if(parts.some((p,i)=>p!==shownParts[i])) { shownParts=parts; drawEstate(estatePage,{list:listDoc,inputs},view.rewrite); }
    }
  }
  const openHeld=()=>{
    const src=runtime.latestRun?.(),owning=runtime.owningRun?.() ?? src,row=src ? liveRow(owning) : null;
    if(!home()) return go([['level','observe','1']]);
    if(row?.capabilityId) openChild({capabilityId:row.capabilityId,namespaceId:row.namespaceId ?? undefined,rootExecutionId:null,runId:row.runId,at:'observe',n:'1'});
  };
  actOn(strip ?? document.createElement('div'),{
    strip:name=>({run:runForm,replay:()=>runtime.replayLatest(),pause:()=>runtime.togglePause(),step:()=>runtime.step(),live:()=>runtime.live(),
      })[name]?.(),
    input:(name,v)=>name==='scenario' ? changeScenario?.(v) : name==='speed' ? runtime.speed(Number(v)) : name==='seek' ? (seeking(),runtime.seekFraction(Number(v)/1000)) : undefined,
    // A step's mark puts the clock where the step began, where the clock can seek, and opens the step's level.
    mark:n=>{ const s=stripSteps.get(n); if(s && !stripDoc?.blocked.seek) { seeking(); runtime.seek(s.from); } go([['level','operation',String(n)]]); },
    held:openHeld,
    typed:text=>{ objective.typed(text); surfaces(); },
    objective:()=>objective.submit(),
    mic:e=>objective.mic(e)
  });
  // What an action on the run did, said beside its actions ({kind, …}: console.json words run-said-<kind>); said for
  // a while, or until the next is said.
  function tell(next,{lasts=true}={}) {
    said=next;clearTimeout(saidTimer);
    if(lasts) saidTimer=setTimeout(()=>{ said=null; drawPages(); },next.kind.startsWith('export') ? 12000 : 4000);
    drawPages();
  }
  // The ended run's estate playback, exported with every source it is drawn from and tied out (estate-export.js):
  // the run's records, the API host's run read and every scenario read its executions ran, each read as the estate
  // look reads it. Its findings are the point of it, so it downloads whether or not it ties out.
  async function exportEstate() {
    const owning=runtime.owningRun?.() ?? null;
    if(!owning?.ended) return;
    tell({kind:'exporting'},{lasts:false});
    try {
      const reads=await estateReads(owning);
      // Say so before the tie-out takes the thread.
      await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));
      const doc=estateExport({records:[owning.startRecord,...owning.events.map(e=>e.record)],api:runtime.snapshot()?.api ?? null,reads,at:new Date().toISOString()});
      download('estate-playback-'+String(doc.run.id ?? 'run').slice(0,8)+'.json',JSON.stringify(doc,null,2));
      const t=doc.tieOut,rules=t.rules.length;
      tell(t.tiedOut ? {kind:'exported',rules} : {kind:'exported-findings',n:t.findings.length,r:new Set(t.findings.map(f=>f.rule)).size,rules});
    } catch(e) { tell({kind:'export-failed',why:e.message}); }
  }
  // Every scenario read the run's estate draws from, once each is in: a base read can name more executed scenarios.
  async function estateReads(run) {
    for(;;) {
      const pending=new Set(),used=new Set();
      runEstate(run,{consoleOf,read:(...args)=>{ const entry=read(...args); used.add(entry); if(entry.state==='loading') pending.add(entry.pending); return entry; }});
      if(!pending.size) return [...new Set([...used].filter(e=>e.state==='ready').map(e=>e.deck))];
      await Promise.all(pending);
    }
  }
  const listRows=()=>list.document(state.capability || null,zone).rows;
  actOn(lens,{
    run(name) {
      if(name==='replay') return runtime.replayLatest();
      if(name==='download') {
        const snapshot=runtime.snapshot();
        const capture=recording() ? {...snapshot,run:runtime.owningRun(),deck:source} : snapshot;
        return download('run-evidence.json',JSON.stringify(evidenceExport({snapshot:capture,model:evidence(),testimony:runtime.testimony()}),null,2));
      }
      if(name==='copy') {
        const snap=runtime.snapshot(),m=evidence();
        Promise.resolve().then(()=>navigator.clipboard.writeText(runLink({...m,childRoot:snap?.childRoot},location.href))).then(()=>tell({kind:'copied'}),()=>tell({kind:'uncopied'}));
      }
      if(name==='export') return exportEstate();
    },
    list(name,v) {
      if(name==='again') return list.load();
      if(name==='earlier') return list.earlier();
      if(name==='all') return list.load({capability:state.capability || null,all:Boolean(v)});
      if(name==='open') return openRecordedRun?.(v);
    },
    row(id,source) {
      const rows=listRows(),row=rows.find(r=>r.runId===id && (r.source==='live')===(source==='live')) ?? rows.find(r=>r.runId===id);
      if(row) openRun?.(row,{replay:ended(row)});
    },
    // A link to another console of the same run: an execution in it, opened in place.
    route(url) {
      const q=url.searchParams,cap=q.get('capability');
      if(cap) openChild({capabilityId:cap,namespaceId:q.get('namespace') ?? undefined,rootExecutionId:q.get('child'),runId:q.get('run'),at:q.get('at') ?? undefined,n:q.get('n') ?? undefined});
    }
  });

  // The run's route and lights are the design's: each view's trace in data, walked by traceOf on the
  // drawing shown and lit by lightsOf, drawn by the circuit block as the dot, the route behind it and
  // each part's light. The run clock only places the dot on that route, at the step the evidence says
  // is under way: live, the step the run has reached; in replay, the step at the clock's position.
  function frame(deck,traversal,{run,playback}={}) {
    lastFrame={deck,traversal,run,playback};
    surfaces();
    // The estate home draws nothing until the run reaches its first graph:
    // keep following the run so its circuits appear as it reaches them.
    // In the estate home the run's route grows as its root execution reaches another step, and ends with it.
    if(home()) { const now=estateNow(); if(estateKey(now)!==estateShown || homeKey(now)!==homeShown) later(); else if(phasesOf(now)!==phasesShown) statuses(now); }
    if(!ready || source!==(deck ?? state.command)) return;
    // The run clock starts before the first graph. The declaration drawn
    // there has no cards. Keep following the prefix even in that state so
    // the first graph, later admissions and backward seeks can redraw it.
    const now=looking()==='estate' ? estateNow() : null;
    if(now && estateKey(now)!==estateShown) later();
    else if(now && phasesOf(now)!==phasesShown) statuses(now);
    if(evidenceOf()!==evidenceKey) later();
    // A run still going draws its route again each time it reaches another step.
    if(!home() && !source?.recorded && opened?.state==='running' && Math.max(1,stepOf(traversal))!==opened.steps) later();
    place();
  }
  // The step of the open capability's run a traversal has reached: its furthest operation under way or passed.
  function stepOf(t) { return scene ? reached(t,scene.scenes) : 0; }
  // Where the run clock places the dot on the drawing's clock: a run still going, where its route ends; an ended run,
  // followed live or replayed to its end, whole; a replay, where its run clock binds the dot by the route's marks alone
  // (console-layout.js markAt): the deepest step under way, timed as the evidence times it. The dot travels there along the
  // route at its view's speed, lighting each part as it passes and leaving the route behind it lit, then waits; a
  // place further than the view's catch-up time at that speed is reached within it. A seek, or a place behind the
  // dot, places it at once. A run, look or capability newly drawn starts the dot where its route starts, or, for a run
  // already ended and not replayed, shows it whole. The route of a run still going grows as the run goes on: drawn
  // again, the dot stands where it stood, the same distance along the route, and travels on from there to where the
  // run has reached. Its clock is not carried over, because the dot's clock does not measure the same distance in
  // every drawing (a route its view's speed covers within a second is drawn over a second, console-layout.js traceOf).
  function seeking() { seekUntil=performance.now()+400; }
  function place() {
    const svg=map.querySelector('svg.cm-circuit'),trace=shown?.trace;
    if(!svg || !trace?.marks) return;
    const playback=runtime.state.playback,replaying=Boolean(playback && !playback.clock.done);
    const running=opened?.state==='running';
    const at=placeOf(trace,{running,replaying,ms:replaying ? playback.clock.position : 0});
    const to=Math.min(at,0.9999)*trace.seconds,id=[looking(),state.capability,runtime.state.childRoot ?? '',opened?.id ?? '',playback?.id ?? ''].join('|');
    const len=routeLength(trace.d),moving=trace.marks.end*trace.seconds;
    if(id!==dot.key) { dot.key=id;dot.now=running || replaying ? 0 : to;dot.to=to; }
    else if(trace.d!==dot.d && dot.len>0 && dot.moving>0 && len>0 && moving>0) {
      dot.now=Math.min(1,dot.now/dot.moving)*Math.min(dot.len,len)/len*moving;
      dot.to=-1;
    }
    Object.assign(dot,{d:trace.d,len,moving});
    if(to!==dot.to || to<dot.now) {
      if(to<dot.now || performance.now()<seekUntil) dot.now=to;
      dot.to=to;
      dot.pace=Math.max(replaying ? playback.clock.rate || 1 : 1,(to-dot.now)/V.views[looking()].trace.catch);
    }
    dot.said=[trace.d.length,trace.seconds,at].join('|');
    clockAt(svg);
    if(dot.now<dot.to && !dot.raf) { dot.last=0;dot.raf=requestAnimationFrame(travel); }
  }
  function travel(time) {
    dot.raf=0;
    const dt=dot.last ? Math.min(0.1,(time-dot.last)/1000) : 0;
    dot.last=time;dot.now=Math.min(dot.to,dot.now+dt*dot.pace);
    const svg=map.querySelector('svg.cm-circuit');
    if(svg) clockAt(svg);
    if(dot.now<dot.to) dot.raf=requestAnimationFrame(travel);
  }
  // Every clock in the drawing stands at the dot's moment: a nested svg (an estate chip's blueprint) keeps a clock of its
  // own, so nothing plays apart from the run clock. The drawing names where the dot was placed once it stands there.
  function clockAt(svg) {
    const still=dot.now>=dot.to;
    if(svg.animationsPaused?.() && Math.abs((svg.getCurrentTime?.() ?? -1)-dot.now)<1e-6 && (still ? svg.dataset.placed===dot.said : !('placed' in svg.dataset))) return;
    for(const clock of [svg,...svg.querySelectorAll('svg')]) { clock.pauseAnimations?.(); clock.setCurrentTime?.(dot.now); }
    if(still) svg.dataset.placed=dot.said; else delete svg.dataset.placed;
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
    if(decks[0]?.recorded) {
      const deck=decks[0];
      if(deck===source && scene) return scene;
      return deck.recorded.console ??= scenarioConsole(deck);
    }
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
  // Read the retained events once when the followed run ends without a
  // root graph. The live channel continues to own which run is in view.
  const recordings=new WeakMap();
  function homeRecording(src) {
    if(!home() || !src || !readRecording) return null;
    if(recordings.has(src)) return recordings.get(src);
    const selection=recordedRoot(src);
    if(!selection) return null;
    const entry={};
    if(src.ended) {
      recordings.set(src,entry);
      entry.pending=readRecording(selection).then(deck=>{entry.recorded=deck.recorded;})
        .catch(e=>{entry.error=e.message;}).finally(later);
    }
    return entry;
  }
  function estateNow() {
    const {source:src,playback}=runSource();
    const followed=homeRecording(src),recorded=state.command?.recorded ?? followed?.recorded;
    const sig=[src?.id,src?.events.length,src?.ended,playback?.id ?? '',state.capability,recorded?.runId,followed?.error,...[...scenes].map(([c,e])=>c+':'+e.state)].join('|');
    if(est.sig===sig) return est;
    const plan=src && ((!state.command && !followed) || recorded?.runId===runtime.runIdOf(src)) ? runEstate(src,{read,consoleOf,recorded}) : {all:[],chips:new Map(),kept:[],notes:[],hidden:0,ms:null};
    const key=JSON.stringify([state.capability,src?.id,plan.ms,src?.ended,plan.kept.map(x=>[x.key,x.capability,x.parent,x.by,x.phase,x.outcome,[...x.calls]])]);
    let drawing=est.key===key ? est.drawing : null,error=est.key===key ? est.error : null;
    // In the estate home the run's own chip is the root of its drawing.
    const root=scene ?? plan.chips.get(plan.kept[0]?.capability)?.scene;
    if(est.key!==key && plan.kept.length && root) try {
      const decls=new Map(plan.kept.map(x=>[x.capability,plan.chips.get(x.capability).scene]));
      const result=recorded?.model.state ?? runtime.evidence?.()?.state;
      drawing=estateDrawing(root,{run:{id:runtime.state.apiId ?? runtime.runIdOf(src) ?? src.id,state:!src.ended ? 'running' : result==='failed' ? 'failed' : 'completed'},ms:plan.ms,executions:plan.kept},decls);
    } catch(e) { drawing=null; error=e.message; }
    est={...plan,sig,runId:src?.id,key,drawing,error:followed?.error ?? error,source:src,playback,recorded};
    return est;
  }
  // What the estate drawing leaves out, said in the lens beneath it.
  function estateNotes() {
    if(departs) lens.append(line(say('circuit-contract-departs',{problems:departs}),'cm-note warning'));
    else if(routeError) lens.append(line(say('circuit-route-unavailable',{error:routeError}),'cm-note warning'));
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

  // The circuits the console has read, as capability documents: the repair agent's dock's world (console-dock.js). The open
  // capability's, and with a run open each capability the run executed, made from its published scenario reads as the estate
  // look makes its chips. With ask, a read not yet made is asked for (a read only: it never admits a run) and pending holds those
  // on their way; without, only what is read already. Each is worked out again only when the run, its reads or the scene change.
  const made=[{sig:null},{sig:null}];
  function circuits(ask=false) {
    prepare();
    const src=runtime.state.playback?.allSource ?? runtime.owningRun?.() ?? null,m=made[ask?1:0];
    const followed=homeRecording(src),recorded=state.command?.recorded ?? followed?.recorded;
    const sig=[src?.id,src?.events.length,src?.ended,recorded?.runId,followed?.error,...[...scenes].map(([k,e])=>k+':'+e.state)].join('|');
    if(m.sig===sig && m.scene===scene) return m.out;
    const docs=new Map(),pending=new Set();
    if(scene) docs.set(scene.cap.id,scene.cap);
    if(followed?.pending && !recorded && !followed.error) pending.add(followed.pending);
    if(src && ((!state.command && !followed) || recorded?.runId===runtime.runIdOf(src))) {
      const plan=runEstate(src,{consoleOf,recorded,read:(capabilityId,scenarioId,fact)=>{
        if(!ask && !scenes.has(sceneKey(capabilityId,scenarioId))) return {state:'loading'};
        const entry=read(capabilityId,scenarioId,fact);
        if(entry.state==='loading' && entry.pending) pending.add(entry.pending);
        return entry;
      }});
      for(const chip of plan.chips.values()) if(chip.state==='ready' && !docs.has(chip.capability)) docs.set(chip.capability,chip.scene.cap);
    }
    const documents=[...docs.values()],was=m.out?.documents;
    // The same circuits keep the same list, so the dock is not worked out again for nothing.
    const same=was && was.length===documents.length && was.every((d,i)=>d===documents[i]);
    made[ask?1:0]={sig,scene,out:{documents:same ? was : documents,pending:[...pending]}};
    return made[ask?1:0].out;
  }
  // The capability the page stands on, or null on the catalogue and the estate home.
  const subject=()=>home() || current()[0]==='catalogue' ? null : state.capability || null;

  // Run this capability: its input contract opens at the Given level, or in
  // its own step when no circuit is available, with the first field focused.
  function runForm() {
    if(!state.capability || state.doc) return;
    prepare();
    go(ready && scene?.byLevel?.has('given-1') ? [['level','given','1']] : [['run']],false);
    const fields=[...($('payload-fields')?.querySelectorAll('input,select,textarea') ?? [])];
    const first=fields.find(n => !n.disabled && !n.readOnly && n.type!=='hidden') ?? $('payload') ?? lens;
    first.focus({preventScroll:true});
    first.scrollIntoView({block:'center'});
  }

  function remember(cap) {
    if(!cap) return;
    const i=recent.findIndex(c=>c.capabilityId===cap);
    const item=i>=0 ? recent.splice(i,1)[0] : {capabilityId:cap,namespaceId:state.namespace,doc:state.doc};
    recent.unshift(item);recent.length=Math.min(recent.length,5);
  }

  // The console's runs and change set documents: the open run as its evidence says it, and the page's
  // own proposals, each at the component it changes. Both are held to their contracts as they are built.
  const clip=(v,n)=>{ const s=value(v); return s.length<=n ? s : s.slice(0,n-1)+'…'; };
  function documentsOf(changes) {
    const id=scene.cap.id,runs=drawnRuns();
    opened=runs.runs[0] ?? null;
    try {
      const edits=[...changes.values()].map(c=>{
        const lv=c.trail?.findLast?.(s=>s[0]==='level');
        return {at:lv ? lv[1]+'-'+lv[2] : 'circuit-1',field:clip(c.label,80),glyph:'pencil',before:clip(c.before,2000),after:clip(c.after,2000),because:clip(c.label,2000)};
      });
      return {runs,work:workDocument(id,edits,C.words['change-note'])};
    } catch(e) {
      error=e.message;
      return {runs,work:workDocument(id,[],C.words['change-note'])};
    }
  }
  // The open run as its evidence says it, with its report and the executions in it, as the runs document holds
  // it. Built again only when the run's evidence model, the run it belongs to or the step a running run reached
  // changes. A report that cannot be built leaves the run without one, and says why at its Runs level.
  let runsCache={},reportError=null;
  function recordedRun({runId,model,outcome,source}) {
    return {id:runId,state:model.state,how:outcome ?? model.state,source,
      ...(outcome ? {outcome} : {}),
      ...(model.state==='running' ? {steps:model.operations.length} : {}),
      ...(Number.isFinite(model.duration) ? {seconds:model.duration/1000} : {}),
      operations:Object.fromEntries(model.operations.map(o=>[o.label,Math.round(o.to-o.from)]))};
  }
  function runsNow() {
    const rs=runtime.state,owning=runtime.owningRun?.() ?? null;
    const recorded=recording();
    const model=recorded?.model ?? runtime.evidence?.();
    const scoped=Boolean(rs.childRoot),running=model && model.state==='running' && !(scoped && model.terminal);
    const key=[scene?.cap.id,rs.apiId ?? '',rs.childRoot ?? '',rs.replayError ?? '',owning?.events.length ?? 0,rs.output!==undefined,running ? Math.max(1,stepOf(lastFrame?.traversal)) : 0].join('|');
    if(runsCache.model===model && runsCache.scene===scene && runsCache.key===key) return runsCache.doc;
    const id=scene.cap.id;
    let run=null,doc=null;
    reportError=null;
    if(recorded) run=recordedRun(recorded);
    else if(model) try {
      run=runFromEvidence(scene.cap,scene.scenes,model,rs.apiId ? '/workspace/runs/'+rs.apiId : 'observer',{scoped});
      if(run.state==='running') run.steps=Math.max(1,stepOf(lastFrame?.traversal));
    } catch(e) { error=e.message; run=null; }
    if(run) try {
      const snap=runtime.snapshot(),report=runReport(model,{run:recorded ? owning : snap.run,api:snap.api,output:snap.output,scenes:scene.scenes,
        rejected:runtime.testimony?.().evidence?.rejectedEdges?.length ?? 0});
      if(rs.replayError && !report.notes.includes('held')) { report.notes.push('held'); report.held=String(rs.replayError).slice(0,600); }
      const executions=executionsNow(owning);
      doc=runsDocument(id,[{...run,report,...(executions ? {executions} : {})}]);
    } catch(e) { reportError=e.message; }
    if(!doc) try { doc=runsDocument(id,run ? [run] : []); } catch(e) { error=e.message; doc=runsDocument(id,[]); }
    // The circuit draws the open scenario: one that returned while its run goes on (a looping capability returns and
    // carries on in its other scenarios) is drawn returned, its route through to the outcome it returned. The strip
    // and the Runs level keep the run's own state.
    let drawing=doc;
    if(run?.state==='running' && model?.terminal) try { drawing=runsDocument(id,[runFromEvidence(scene.cap,scene.scenes,model,run.source,{scoped:true})]); } catch { drawing=doc; }
    runsCache={model,scene,key,doc,drawing};
    return doc;
  }
  function drawnRuns() { runsNow(); return runsCache.drawing ?? runsCache.doc; }
  // The executions in the open run where it reached another capability, each opening its own console scoped to
  // its execution in the same run; a child's tile names the operation that invoked it, where the circuit shows it.
  function executionsNow(owning) {
    if(!owning) return null;
    const all=runExecutions(source?.recorded?.run ?? owning,source?.recorded?.entry);
    if(all.length<2) return null;
    const rs=runtime.state,runId=rs.apiId ?? runtime.runIdOf(owning),graph=executionGraph(owning,state.capability,rs.childRoot ?? undefined),by=new Map();
    if(graph || source?.recorded) for(const x of all) if(x.parent===(source?.recorded?.key ?? graph.rootExecutionId)) {
      const at=invokingNode(source,graph,x.invocation),label=at ? source.nodes.find(n=>n.id===at)?.label : null;
      if(label) by.set(x.key,label);
    }
    const namespaceOf=x=>x.invocation?.namespaceId ?? (x.capability===state.capability ? state.namespace : state.catalog.find(c=>c.capabilityId===x.capability)?.namespaceId) ?? null;
    const to=x=>{
      const q=new URLSearchParams({capability:x.capability});
      const ns=namespaceOf(x);
      if(ns) q.set('namespace',ns);
      q.set('run',runId);
      if(x.parent!=null && x.key) q.set('child',x.key);
      return '/circuit/explorer?'+q;
    };
    return executionsRead(all,{run:owning,runId,to,by});
  }
  // When each step of the run ran on the run clock, for the marks the route carries (the circuit contract's trace marks):
  // the estate's executions over the whole run, whatever prefix a replay draws; another look's, the open capability's
  // evidence model. Kept until the run, or a scenario read it needs, changes.
  let timed={key:'',timing:null};
  function timingFor(estate) {
    if(source?.recorded || (estate && est.recorded)) return null;
    if(!estate) return timingOf(scene.scenes,runtime.evidence?.());
    const owning=runtime.owningRun?.(),key=[owning?.id,owning?.events.length,owning?.ended,...[...scenes].map(([c,e])=>c+':'+e.state)].join('|');
    if(timed.key!==key) timed={key,timing:owning ? estateTiming(owning,runEstate(owning,{read,consoleOf}),runtime.snapshot?.()?.api ?? null) : null};
    return timed.timing;
  }
  // The estate home's run, as a capability's console holds its open run: the run the home follows, read through its root
  // capability's own root scenario (the root chip's first read) and the run's records, as the runs document holds a run
  // (runFromEvidence), with the step a run still going has reached. Its route is laid and lit as on that capability's
  // console. Built again only when the run's records, or the read it is read through, change.
  let homed={key:'',run:null,drawing:null,cap:null,error:null},homeShown='';
  const homeKey=now=>{ const h=homeRun(now); return h.drawing ? [h.drawing.id,h.drawing.state,h.drawing.steps ?? '',h.drawing.seconds ?? ''].join('|') : ''; };
  function homeRun(now) {
    const src=now?.source,x=now?.kept?.[0],chip=x ? now.chips.get(x.capability) : null;
    if(!src || chip?.state!=='ready') return homed.key ? homed={key:'',run:null,drawing:null,cap:null,error:null} : homed;
    const deck=chip.decks[0],key=[src.id,src.events.length,src.ended,deck.capabilityId,deck.scenarioId,deck.snapshotDigest].join('|');
    if(homed.key===key) return homed;
    const own=consoleOf([deck]);
    if(deck.recorded) {
      const run=recordedRun(deck.recorded);
      return homed={key,run,drawing:runsDocument(own.cap.id,[run]).runs[0],cap:own.cap,error:null};
    }
    const scoped=scopeExecution(src,executionGraph(src,own.cap.id));
    let run=null,drawing=null,error=null;
    try {
      const e=evidenceModel(deck,scoped,null);
      if(e) {
        run=runFromEvidence(own.cap,own.scenes,e,'observer');
        if(run.state==='running') run.steps=Math.max(1,reached(traversalState(buildTraversal(deck,scoped),{run:scoped}),own.scenes));
        // A root that returned while its run goes on (a looping capability) is drawn returned, as on its console.
        drawing=run.state==='running' && e.terminal ? runFromEvidence(own.cap,own.scenes,e,'observer',{scoped:true}) : run;
        drawing=runsDocument(own.cap.id,[drawing]).runs[0];
      }
    } catch(e) { run=null;drawing=null;error=e.message; }
    return homed={key,run,drawing,cap:own.cap,error};
  }
  // Every drawing shown is held to the circuit contract (contracts/circuit.schema.json $defs/drawing) when it, its run or
  // its route changes: one that draws a run carries that run's route and lights. A departure is said, never passed.
  const drawingContract=(c=>({...c,...c.$defs.drawing}))(contracts.get('contracts/circuit.schema.json'));
  const heldDrawings=new WeakMap();
  let departs=null;
  function hold(drawing) {
    if(!drawing) { departs=null; return; }
    const key=[drawing.run?.id,drawing.run?.state,drawing.trace?.d?.length,drawing.trace?.seconds,drawing.lights?.length].join('|');
    if(heldDrawings.get(drawing)?.key!==key) heldDrawings.set(drawing,{key,found:problems(drawingContract,drawing)});
    const found=heldDrawings.get(drawing).found;
    departs=found.length ? found.slice(0,4).join('; ') : null;
  }
  // The open run's route and lights on the drawing shown, from the view's trace in data.
  function traced(lk,drawing) {
    const cap=scene?.cap ?? homed.cap;
    if(!opened || !drawing || !cap) return drawing;
    if(opened.state!=='running' && evidence()?.held) {
      drawing.trace=null; drawing.lights=[];
      return drawing;
    }
    try {
      const estate=lk==='estate' && Boolean(drawing.executions);
      const executions=estate ? drawing.executions : executionsOf(cap,null);
      const t=traceOf(lk,drawing,opened,runStates(cap,opened),cap.authority.operations.length,executions,timingFor(estate));
      drawing.trace=t?.trace ?? null;drawing.lights=t?.lights ?? [];
    } catch(e) { drawing.trace=null;drawing.lights=[];routeError=e.message; }
    return drawing;
  }

  function render() {
    prepare();
    const active=document.activeElement,range=active && 'selectionStart' in active ? [active.selectionStart,active.selectionEnd] : null;
    park();
    const deck=source,doc=state.document,ws=state.ws,sc=scenario();
    const key=draftScope(state,deck,sc),changes=doc ? drafts.get(key) ?? new Map() : new Map();
    const step=trail.findLast(s=>s[0]==='level') ?? ['level','circuit','1'];
    const [,at,num]=step,n=Number(num),evidence=runtime.evidence?.();
    routeError=null;
    const docs=scene ? documentsOf(changes) : null,levels=scene ? components(scene.cap,docs.runs,docs.work) : {};
    evidenceKey=evidenceOf();
    const lk=looking(),now=(scene || home()) && lk==='estate' ? estateNow() : null,drawn=now?.drawing ?? null;
    estateShown=now ? estateKey(now) : '';
    if(scene) {
      levels['circuit-1'].sub=now && !drawn
        ? say(now.source ? 'circuit-declaration-until' : 'circuit-open-run')
        : V.views[look].about;
    }
    if(home()) {
      levels['circuit-1']=estateHead(now);
      // The home's open run is the run it follows, as its root capability's console would hold it.
      const h=homeRun(now);
      opened=h.drawing;homeShown=homeKey(now);
      if(h.error) routeError=h.error;
    }
    else if(!scene) opened=null;
    const entry=levels[at+'-'+n];
    ready=false;
    const cap=scene?.cap.id ?? state.capability;
    remember(cap);
    const choices=recent.map(c=>({id:c.capabilityId,label:c.capabilityId}));
    const capabilities=Object.fromEntries(choices.map(({id})=>[id,{emblem:Object.hasOwn(marks,id)?id:null}]));
    const input={cap,look:lk,at,n,capabilities,choices,app:estate};
    // The repair agent's Agent in the toolbar, with how many findings stand, once the console's dock is loaded.
    const a=agent(),agentDock=a ? {agent:a} : undefined;
    shown=null;
    if(scene) try {
      // In the estate look, until the run's circuits are available at this position, the declaration stands alone.
      shown=lk==='estate' && now && !drawn ? scene.drawing(look) : traced(lk,drawn ?? scene.drawing(look,docs.runs));
      view.show({...input,circuit:{views:{[lk]:shown},components:levels,dock:agentDock}},scene.cap,deck?.inspect);
      if(drawn) statuses(now);
      ready=true;
    } catch(e) { error=e.message; shown=null; }
    else if(home() && drawn) try {
      shown=traced(lk,drawn);
      view.show({...input,circuit:{views:{estate:shown},components:levels,dock:agentDock}});
      statuses(now);
      ready=true;
    } catch(e) { shown=null; now.error=e.message; }
    if(!ready) {
      view.show({...input,circuit:{views:{},components:home() ? levels : {'change-1':{count:changes.size}},dock:agentDock}});
      const said=home() ? homeState(now) : error || state.sceneError && say('circuit-unavailable',{error:state.sceneError}) || runtime.state.message ||
        say(cap ? 'circuit-reading' : 'circuit-choose');
      map.replaceChildren(el('div',{class:'cm-empty',id:'empty'},[line(said)]));
    }
    hold(ready ? shown : null);
    if(lastFrame) frame(lastFrame.deck,lastFrame.deck===deck?lastFrame.traversal:null,{run:lastFrame.run,playback:lastFrame.playback});
    // The camera holds for the circuit drawn: a look, capability, child and, in the estate, run newly drawn opens fitted.
    camera.show(V.views[lk],[lk,state.capability ?? '',runtime.state.childRoot ?? '',lk==='estate' && now?.source ? runtime.runIdOf(now.source) ?? now.runId ?? '' : ''].join('|'));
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
    surfaces();
  }

  // The estate home's lens: which run is drawn, and every run across the
  // estate beneath it, live and retained, each opening on its capability.
  function estateHead(now) {
    const src=now?.source,row=src ? runtime.liveRuns().find(r=>r.runId===runtime.runIdOf(src)) : null;
    return {title:say('home-title'),glyph:'signal',tone:'quiet',facts:[],actions:[],trail:[],
      sub:row ? say(runtime.state.pinned ? 'home-run-selected' : src.ended ? 'home-run-last' : 'home-run-following',{id:row.runId,capability:row.capabilityId ?? say('home-capability-unnamed'),state:say(src.ended ? 'home-run-ended' : 'home-run-running')})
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
    show('estate-page');
    shownParts=[];drawPages();
    const opened=state.capability+'|'+state.namespace;
    if(runsOpened!==opened) { runsOpened=opened; list.load({capability:null,all:true}); }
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
        if(at==='given' && !state.doc) show('observe');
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
    if (type === 'run') return state.doc ? missing() : show('observe');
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
    const owning=runtime.owningRun?.();
    if(runtime.state.childRoot && owning && !executionGraph(owning,state.capability,runtime.state.childRoot)) lens.append(line(say('child-graph-unavailable'),'cm-note warning'));
    runsNow();
    if(reportError) lens.append(line(say('run-report-unavailable',{error:reportError}),'cm-note warning'));
    show('runs-page');
    shownParts=[];drawPages();
    const opened=state.capability+'|'+state.namespace;
    if(runsOpened!==opened) { runsOpened=opened; list.load({capability:state.capability,all:false}); }
  }

  function sectionsEntry(ws) {
    if(state.command) return lens.append(line(say(state.command.recorded ? 'circuit-run-details' : 'circuit-source-details')));
    lens.append(grid(say('declaration'),tile(say('declaration-sections'),state.detailsError ?? (ws ? say('sections-count',{n:ws.nodes.size}) : say('reading')),()=>go([['sections']]),'rows')));
  }

  function sections(type,id,ws,sc) {
    if(state.command) return sectionsEntry(ws);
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

  surfaces();
  return { render,frame,prepareReplay,write,restore,surfaces,theme,lagSaid,circuits,subject,
    // What became of the run the reader named by its ID, said in the run list: { state, id, code? } or null.
    opening:next=>list.opening(next),
    // The live channel carried a run's start or end.
    runsChanged:()=>list.touch(),reset:(at,n='1',next) => { trail = at ? [['level',at,String(n)]] : []; runsOpened=null; if(looks.includes(next)) look=next; },component,selected,
    open:at => go([['level',at,'1']]),run:runForm,
    // One of the console's own steps, opened from the shell's trail as the console opens its links: in place.
    follow:route => navigate(new URL(route,'https://console.invalid/capability')) };
}
