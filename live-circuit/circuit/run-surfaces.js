// The run surfaces, drawn from the console's pages: the run strip over every console (pages/run-strip.json),
// a capability's Runs level (pages/runs.json) and the estate home's runs across the estate (pages/estate.json).
// Each page is drawn again from fresh documents when what it shows changes (console-blocks.js redraw), and acts
// on the data attributes its blocks carry. Nothing here chooses a word: every word, glyph and tone is the
// console's data (data/console.json).
import {drawPage,redraw} from './console-blocks.js';
import {runListDocument} from './console-documents.js';
import {mergeRuns,retainedRows,executed} from './estate-runs.mjs';

// The API host's code for a refused read, where it gives one.
const codeOf=(response,body)=>{
  const c=body?.error?.code ?? body?.error;
  return typeof c==='string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(c) ? c : 'HTTP_'+response.status;
};

// Runs across the estate: every run the live channel has carried since this page subscribed, of any capability
// and from any client, and the caller's runs the identity database retains, newest first, 50 at a time through
// the API host. The retained runs are read when a Runs level or the estate home opens, or when the reader asks,
// never on a timer. A capability's Runs level reads only its own, unless the reader chose every capability.
//   liveRuns(): the live channel's rows (estate-runs.mjs liveRow); changed(): what the list holds changed
export function createRunList({liveRuns,changed}) {
  let kept={state:'reading',rows:[],before:null,count:null},serial=0,version=0,opening=null,cache={key:null,doc:null,rows:[]};
  const scope={capability:null,all:false};
  const touch=()=>{ version++; changed(); };
  async function load({capability=scope.capability,all=scope.all,before=null}={}) {
    const mine=++serial,only=capability && !all ? capability : null,rows=before ? kept.rows : [];
    Object.assign(scope,{capability,all});
    kept={state:'reading',rows,before:null,count:before ? rows.length : null};
    touch();
    const query=new URLSearchParams({limit:'50',...(only ? {capabilityId:only} : {}),...(before ? {before} : {})});
    let next;
    try {
      const response=await fetch('/workspace/retained-runs?'+query);
      const body=await response.json().catch(()=>null);
      if(mine!==serial) return;
      const read=response.ok ? retainedRows(body) : null;
      next=read ? {state:'read',rows:[...rows,...read],before:typeof body.before==='string' ? body.before : null}
        : {state:'unavailable',rows,before,reason:response.status===401 ? 'sign-in' : response.ok ? 'unexpected' : 'refused',
          ...(response.ok || response.status===401 ? {} : {code:codeOf(response,body)})};
    } catch {
      if(mine!==serial) return;
      next={state:'unavailable',rows,before,reason:'connection'};
    }
    kept={...next,count:next.rows.length || (next.state==='read' ? 0 : null)};
    touch();
  }
  // The list document for a capability's Runs level, or the estate home's (capability null, with the run its circuit
  // follows, so the other runs still running are listed apart), and the rows it lists, for opening one. Built again
  // only when the list, the live channel's rows or the run followed change.
  function document(capability,zone,following) {
    const live=liveRuns(),all=!capability || scope.all;
    // A live row names its capability once the run's first graph arrives, where its start did not name it.
    const key=[version,capability,all,zone,following,live.length,live.map(r=>[r.runId,r.state,r.capabilityId ?? '',r.capabilities?.length ?? 0].join(' ')).join()].join('|');
    if(cache.key===key) return cache;
    const rows=mergeRuns(live,kept.rows).filter(row=>all || executed(row,capability));
    const retained={state:kept.state,count:kept.count,more:Boolean(kept.before),...(kept.reason ? {reason:kept.reason} : {}),...(kept.code ? {code:kept.code} : {})};
    cache={key,rows,doc:runListDocument({rows,retained,capability,all,opening,zone,...(capability ? {} : {following:following ?? null})})};
    return cache;
  }
  return {load,document,scope,
    // What became of the run the reader named by its ID: { state, id, code? }, or null.
    opening(next) { opening=next; touch(); },
    // The live channel carried a run's start or end.
    touch,
    earlier:()=>kept.before ? load({before:kept.before}) : undefined};
}

// The pages, each drawn again over its documents. A page's links are routed as the console's own (rewrite).
export const drawStrip=(host,scope)=>redraw(host,next=>drawPage(next,'run-strip',scope));
export const drawRuns=(host,scope,rewrite)=>redraw(host,next=>{ drawPage(next,'runs',scope); rewrite?.(next); });
export const drawEstate=(host,scope,rewrite)=>redraw(host,next=>{ drawPage(next,'estate',scope); rewrite?.(next); });

// Every action the run surfaces carry, by the data attributes their blocks set, handled where each page is
// mounted. A link opened with a modifier key (a new tab or window) is left to the browser.
//   on: { strip(name), input(name, value), mark(n, event), held(href), typed(text), objective(), mic(event),
//         list(name, value), row(id, source), run(name, button), route(url) }
export function actOn(host,on) {
  const plain=e=>!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);
  host.addEventListener('click',e=>{
    const t=e.target;
    const capture=t.closest('[data-objective-capture]');
    if(capture) return on.capture?.(capture.getAttribute('aria-pressed')!=='true');
    const act=t.closest('[data-strip-act]');
    if(act && !act.disabled) return on.strip?.(act.dataset.stripAct);
    const run=t.closest('[data-run-act]');
    if(run && !run.disabled) return on.run?.(run.dataset.runAct,run);
    const list=t.closest('[data-run-list-act]');
    if(list) return on.list?.(list.dataset.runListAct);
    const mark=t.closest('a[data-strip-step]');
    if(mark && plain(e)) { e.preventDefault(); return on.mark?.(Number(mark.dataset.stripStep)); }
    const row=t.closest('a[data-run-id]');
    if(row && plain(e)) { e.preventDefault(); return on.row?.(row.dataset.runId,row.dataset.runSource); }
    const chip=t.closest('a.cm-strip-chip[href]');
    if(chip && plain(e)) { e.preventDefault(); return on.held?.(chip.getAttribute('href')); }
    const link=t.closest('a[href^="/circuit/explorer?"]');
    if(link && plain(e) && !e.defaultPrevented && on.route) { e.preventDefault(); return on.route(new URL(link.getAttribute('href'),location.href)); }
  });
  host.addEventListener('change',e=>{
    const input=e.target.closest('[data-strip-input]');
    if(input && input.dataset.stripInput!=='seek') return on.input?.(input.dataset.stripInput,input.value);
    const box=e.target.closest('[data-run-list-input]');
    if(box) return on.list?.(box.dataset.runListInput,box.checked);
  });
  host.addEventListener('input',e=>{
    const seek=e.target.closest('[data-strip-input=seek]');
    if(seek) return on.input?.('seek',seek.value);
    const text=e.target.closest('[data-objective-input]');
    if(text) return on.typed?.(text.value);
  });
  host.addEventListener('keydown',e=>{
    if(e.key==='Enter' && !e.shiftKey && e.target.closest('[data-objective-input]')) { e.preventDefault(); on.objective?.(); }
  });
  host.addEventListener('submit',e=>{
    if(e.target.closest('[data-objective]')) { e.preventDefault(); return on.objective?.(); }
    const open=e.target.closest('[data-run-list-open]');
    if(open) { e.preventDefault(); const id=open.elements.run?.value.trim(); open.reset(); if(id) on.list?.('open',id); }
  });
  for(const type of ['pointerdown','pointerup','pointercancel','pointerleave','click'])
    host.addEventListener(type,e=>{ if(e.target.closest?.('[data-objective-act=dictate]')) on.mic?.(e); },type==='pointerleave');
}

// Download evidence: the records the page holds for the run, with what they do not establish and every list
// of testimony the Runs level counts: each cell and edge testimony, the unmatched and rejected testimony, the
// boundary, mapping, navigation and loading findings, the operation bindings, the run's timing, the records
// outside the circuit's animation and the replay clock's arithmetic.
//   snapshot: run-context.js snapshot(); model: its evidence model; testimony: circuit-runtime.js testimony()
export function evidenceExport({snapshot,model,testimony}) {
  const {deck,run,api,output,childRoot}=snapshot,e=testimony?.evidence,playback=testimony?.playback,map=deck?.observationMap;
  const timeline=playback?.timeline ?? model?.timeline ?? null,clock=playback?.clock;
  return {format:'sfx-run-evidence-export.v1',basis:'Browser capture; no ledger disposition',
    run:api ?? {runId:run.id},childRoot:childRoot ?? undefined,output,sceneDigest:deck?.snapshotDigest,
    limitations:['Input not retained','Provider bodies not captured','No trust disposition evaluated',...(model?.held ? [model.held] : [])],
    testimony:{cells:[...run.cells.values()],edges:[...run.edges.values()],unmatched:e?.unmatched ?? null,rejectedEdges:e?.rejectedEdges ?? null,
      unaddressed:e?.unaddressed ?? null,other:run.other,boundaryFindings:e?.boundaryFindings ?? null},
    declaration:{operationBindings:deck?.operationBindings ?? [],loadingFindings:deck?.findings ?? [],mappingFindings:deck?.mappingFindings ?? [],
      navigationFindings:deck?.navigation?.findings ?? [],
      observationMap:map ? {declarationStatus:map.declarationStatus,mappedNodes:map.mappedNodes,declaredNodes:map.declaredNodes,
        executionGenerationStatus:map.executionGenerationStatus ?? null,verificationScope:map.verificationScope ?? null} : null},
    timing:timeline ? {window:timeline.window ?? null,duration:timeline.duration,coverage:timeline.coverage ?? null,invocation:timeline.invocation ?? null,
      outsideRecords:timeline.outsideRecords ?? null} : null,
    replay:clock ? {position:clock.position,rate:clock.rate,wallElapsed:clock.wallElapsed,stepped:Boolean(clock.stepped)} : null,
    records:[run.startRecord,...run.events.map(x=>x.record)]};
}
export function download(name,body,type='application/json') {
  const url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
