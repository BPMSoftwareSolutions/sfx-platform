import {pages,C,V} from './console-data.js';
import {mountSprite,scopeFor,workspaceBlock,drawCatalogue,slotsOf,redraw} from './console-blocks.js';
import {KERNELS,kernelOfProvider} from './sej/js/kernels.js';
import {circuitOf} from './workbench/js/circuit-of.js';
import {mountFixtures,scenarioReads} from './sej/js/inspect.js';
import {OBJECTIVE_CAPABILITY,OBJECTIVE_NAMESPACE} from './objective-run.js';

// Only the scenarios actually mounted on this drawing may receive drafts.
// The shared engine resolves their examples on demand, never on a redraw.
export function fixtureContext(doc) {
  const pin=scenarioReads.get(doc);
  return {doc:{...circuitOf(doc),id:doc.scenario.id,given:doc.given},pin,
    projectedOperations:doc.authority?.operations,
    supportsCapture:doc.id===OBJECTIVE_CAPABILITY && doc.namespace===OBJECTIVE_NAMESPACE};
}

// A fixture record identifies a saved example. Playback and its cursor stay in Explorer.
export function maintenanceLink(doc, recordId) {
  const q=new URLSearchParams({open:doc.id,view:'fixtures'});
  if(doc.namespace) q.set('namespace',doc.namespace);
  if(doc.scenario?.id) q.set('scenario',doc.scenario.id);
  if(recordId) q.set('fixture',recordId);
  return '/circuit/maintenance?'+q;
}

// Keep fixture selection and results in the same stage as the circuit.
function fixtureControls(map, targets, drawing, childRun) {
  const tools=document.createElement('div'), controls=document.createElement('div');
  const maintain=document.createElement('a');
  maintain.className='sej-fixtures';
  maintain.textContent=C.words.maintenance;
  tools.className='cm-fixtures';
  let controller,select;
  const boards=targets.map(t=>t.context).filter(c=>c?.pin);
  const estate=drawing.fixtureBoards && boards.length ? {
    runId:drawing.fixtureBoards.runId,executions:drawing.executions,boards,
    boardFor:(capability,scenario)=>targets.find(t=>t.doc.id===capability && t.doc.scenario.id===scenario)?.board,
    choose:context=>{
      const index=targets.findIndex(t=>t.context===context);
      if(index<0 || !select) return;
      select.selectedIndex=index;
      choose(index);
    },
    counts:count=>{
      if(!select) return;
      targets.forEach(({doc,context},i)=>{
        const n=context?.pin && count(context);
        select.options[i].text=doc.scenario.id+(n ? ' · '+n : '');
      });
    },
  } : null;
  function choose(index) {
    controller?.abort();
    controller=new AbortController();
    const {doc,board,resolve,context}=targets[index], id=doc.scenario.id;
    const onFixture=draft=>{ maintain.href=maintenanceLink(doc,draft?.recordId); };
    maintain.hidden=!!resolve;
    onFixture();
    const read=resolve ?? (()=>({...context,estate:context.pin ? estate : null,childRun:context.pin && !estate ? childRun : null,onFixture}));
    const {signal}=controller;
    void mountFixtures(controls,{id,resolve:read},board,signal).finally(()=>{
      // The picker may wrap after its asynchronous reads, moving the map
      // before the next ResizeObserver delivery.
      if(!signal.aborted) map.dispatchEvent(new Event('fixture-layout'));
    });
  }
  if(targets.length>1) {
    select=document.createElement('select');
    select.setAttribute('aria-label',V.views.wide.label);
    for(const {doc} of targets) select.add(new Option(doc.scenario.id));
    select.onchange=()=>choose(select.selectedIndex);
    tools.append(select);
  }
  tools.append(maintain,controls);
  map.before(tools);
  choose(0);
  return ()=>{ controller.abort(); tools.remove(); };
}

// Keep fixture lights on this drawing, including each estate chip. The node
// and language looks group operations under the provider that serves them.
function traceParts(svg,drawing,cap) {
  if(!svg || !drawing || !cap) return;
  // A circuit drawn from a run carries its steps by their cells: each part is keyed by the step's own name, as a fixture names it.
  const keys=new Map(),ops=circuitOf(cap).operations.map(o=>({...o,name:String(o.name).replace(/^cell:mechanic:/,'').replace(cap.id+'.','')}));
  const individual=drawing.nodes.some(n=>n.part==='operation');
  svg.querySelectorAll(':scope > .cm-nodes > .cm-n').forEach((node,i)=>{
    const part=drawing.nodes[i];
    if(!part?.part) return;
    // The physical link is a path between these two rendered parts. Keep the
    // provider's declared identity distinct from the key of this occurrence.
    if(part.part==='kernel') {
      const id=drawing.kernels?.is.get(part.id);
      if(id) node.setAttribute('data-sej-kernel',id);
    }
    if(part.part==='provider') {
      const id=drawing.kernels?.of.get(part.id);
      const resolution=kernelOfProvider(KERNELS,id,null);
      node.setAttribute('data-sej-provider',id ?? '');
      if(resolution) node.setAttribute('data-through',resolution.through);
    }
    const q=new URLSearchParams(part.href),n=Number(q.get('n') ?? 1)-1;
    let key=part.part;
    if((part.part==='operation' || part.part==='call') && ops[n]) key=part.part+':'+ops[n].name;
    else if(part.part==='field' && cap.given.fields[n]) key='field:'+cap.given.fields[n].name;
    else if(part.part==='outcome' && cap.then.variants[n]) key='variant:'+cap.then.variants[n].id;
    // A provider can appear on several pages. Bind its own operations and wire.
    else if(part.part==='kernel') key='kernel:'+part.id;
    else if(part.part==='provider') {
      key='provider:'+part.id;
      if(part.steps?.length) node.setAttribute(individual?'data-sej-provides':'data-sej-operations',JSON.stringify(part.steps.map(j=>ops[j-1]?.name).filter(Boolean)));
    }
    node.setAttribute('data-sej-part',key);
    keys.set(part.id,key);
  });
  svg.querySelectorAll(':scope > .cm-wires > path').forEach((path,i)=>{
    const w=drawing.wires[i];
    if(!keys.has(w?.from) || !keys.has(w?.to)) return;
    path.setAttribute('data-from',keys.get(w.from));
    path.setAttribute('data-to',keys.get(w.to));
  });
}

// One persistent SVG per displayed drawing. Opening a level changes focus and
// the lens without restarting the run, the chip reveal or the camera animation.
// The bar holds the toolbar alone. The page's own steps (its top: the capability, then each level opened beneath it,
// or the catalogue) go to trail(steps), where given, as {href, label, glyph}: the shell's trail draws them once, after
// Explorer and its view. The page's home crumb is Explorer itself, and is left to the shell.
export function createConsole({bar,map,lens,navigate,linkFor,trail,childRun}) {
  mountSprite();
  let previous, nodes=[], hits=[], listing=false, clearFixtures=()=>{};
  // The catalogue's own links (its queues and pages) are read against the catalogue it lists.
  const base=host=>'https://console.invalid/'+(listing && host===lens ? 'catalogue' : 'capability');
  for(const host of [bar,map,lens]) {
    host.classList.add('console-surface');
    host.addEventListener('click',event=>{
      const a=event.target.closest('a[href]');
      if(!a || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const href=a.dataset.route ?? a.getAttribute('href');
      if(!href || href.startsWith('#') || href.startsWith('/')) return;
      event.preventDefault();navigate(new URL(href,base(host)));
    });
  }
  // A page's top as steps: a trail's steps after its home links, or a crumbs block's own title; each step's link read
  // against the page it stands on and given its console address.
  function stepsOf(top,s,page) {
    const at=href=>linkFor && href && !href.startsWith('/') && !href.startsWith('#') ? linkFor(new URL(href,'https://console.invalid/'+page)) : href;
    return (top ?? []).flatMap(b=>{
      const v=slotsOf(b,s);
      if(b.block==='trail') return (v.steps ?? []).map(x=>({href:at(x.href),route:x.href,label:x.label,glyph:x.glyph}));
      if(b.block==='crumbs') return [{href:'',label:v.title,glyph:v.glyph}];
      return [];
    }).filter(x=>x.label);
  }
  function rewrite(...hosts) {
    if(linkFor) for(const host of hosts) for(const a of host.querySelectorAll('a[href]')) {
      const route=a.dataset.route ?? a.getAttribute('href');
      if(route.startsWith('/') || route.startsWith('#')) continue;
      a.dataset.route=route;
      a.setAttribute('href',linkFor(new URL(route,base(host))));
    }
  }
  function show(input, capability, inspect) {
    listing=false;
    const s=scopeFor(input), drawing=input.circuit.views[input.look];
    const [toolbar,circuit,...levels]=pages.capability.blocks;
    lens.replaceChildren();
    redraw(bar,host=>workspaceBlock(host,toolbar,s));
    trail?.(stepsOf(pages.capability.top,s,'capability'));
    if(!drawing) {
      clearFixtures();
      previous=null;nodes=[];hits=[];map.replaceChildren();rewrite(bar);
      return nodes;
    }
    if(previous!==drawing || !map.firstChild) {
      clearFixtures();
      map.replaceChildren();
      workspaceBlock(map,circuit,s);
      const targets=[];
      const svg=map.querySelector('svg.cm-circuit');
      const chips=map.querySelectorAll('svg.cm-chip-view');
      for(const [i,{card,blueprint}] of (drawing.chips ?? []).entries()) {
        const doc=drawing.cardDocuments?.get(card);
        if(!doc) continue;
        const own=drawing.inspectors?.get(doc.id) ?? (doc===capability ? inspect : undefined);
        traceParts(chips[i],blueprint,doc);
        if(chips[i]) for(const part of drawing.fixtureBoards?.byChip.get(doc.id) ?? [doc])
          targets.push({doc:part,board:chips[i],resolve:own,context:own ? null : fixtureContext(part)});
      }
      nodes=[...map.querySelectorAll('.cm-nodes > .cm-n')];
      if(!drawing.cardDocuments && capability && svg) {
        traceParts(svg,drawing,capability);
        targets.push({doc:capability,board:svg,resolve:inspect,context:inspect ? null : fixtureContext(capability)});
      }
      if(targets.length) clearFixtures=fixtureControls(map,targets,drawing,childRun);
      hits=[...map.querySelectorAll('a.cm-hit')];
      previous=drawing;
    }
    const here=drawing.here?.[s.inputs.at+'-'+s.inputs.n] ?? {};
    map.querySelector('.cm-circuit')?.classList.toggle('cm-focus',Boolean(here.circuit));
    const ids=new Set(drawing.nodes.filter(n=>here[n.id]).map(n=>n.href));
    nodes.forEach((node,i)=>node.classList.toggle('cm-at',Boolean(here[drawing.nodes[i]?.id])));
    hits.forEach(a=>a.classList.toggle('cm-at',ids.has(a.dataset.route ?? a.getAttribute('href'))));
    for(const b of levels) workspaceBlock(lens,b,s);
    rewrite(bar,map,lens);
    return nodes;
  }
  // The catalogue page, in the lens beneath the toolbar and the circuit: picking a queue or a page
  // navigates; the words typed in its filter go to typed(words) as they are typed.
  function catalogue(doc,inputs,{typed}) {
    clearFixtures();
    listing=true;
    drawCatalogue(lens,doc,inputs);
    trail?.(stepsOf(pages.catalogue.top,{console:C,app:'/circuit/explorer?look=estate',inputs},'catalogue'));
    const count=doc.facets?.[inputs.facet]?.pages.length ?? 0;
    for(const [word,num] of [['page-previous',inputs.page-1],['page-next',inputs.page+1]]) {
      if(num<1 || num>count) continue;
      const a=document.createElement('a');a.href='?facet='+inputs.facet+'&page='+num;a.textContent=C.words[word];a.className='cm-btn';
      lens.querySelector('#queue')?.append(a);
    }
    for(const radio of lens.querySelectorAll('input[type=radio][name=facet]'))
      radio.onchange=()=>navigate(new URL('?facet='+radio.value,'https://console.invalid/catalogue'));
    const search=lens.querySelector('[data-search=filter]');
    if(search) search.oninput=()=>typed(search.value);
    rewrite(lens);
  }
  // A page drawn into the lens apart from show (a run page) routes its links as the console's own.
  return {show,catalogue,rewrite:host=>rewrite(host)};
}
