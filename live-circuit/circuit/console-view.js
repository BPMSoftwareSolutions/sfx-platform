import {pages,C,V} from './console-data.js';
import {mountSprite,scopeFor,workspaceBlock,drawCatalogue,slotsOf,redraw} from './console-blocks.js';
import {circuitOf} from './workbench/js/circuit-of.js';
import {inspectButton,inspectSvg} from './sej/js/inspect.js';

const inspection=(cap,id=cap.scenario.id,resolve,board)=>({id:`console:${cap.id}:${id}`,name:id,board,
  resolve:resolve ?? (()=>({doc:{...circuitOf(cap),id,given:cap.given}}))});

// One persistent SVG per displayed drawing. Opening a level changes focus and
// the lens without restarting the run, the chip reveal or the camera animation.
// The bar holds the toolbar alone. The page's own steps (its top: the capability, then each level opened beneath it,
// or the catalogue) go to trail(steps), where given, as {href, label, glyph}: the shell's trail draws them once, after
// Explorer and its view. The page's home crumb is Explorer itself, and is left to the shell.
export function createConsole({bar,map,lens,navigate,linkFor,trail}) {
  mountSprite();
  let previous, nodes=[], hits=[], listing=false;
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
    redraw(bar,host=>{
      workspaceBlock(host,toolbar,s);
      if(capability && !drawing?.cardDocuments) host.querySelector('.cm-tools')?.insertAdjacentHTML('beforeend',inspectButton(inspection(capability,capability.scenario.id,inspect,()=>map.querySelector('svg.cm-circuit'))));
    });
    trail?.(stepsOf(pages.capability.top,s,'capability'));
    if(!drawing) {
      previous=null;nodes=[];hits=[];map.replaceChildren();rewrite(bar);
      return nodes;
    }
    if(previous!==drawing || !map.firstChild) {
      map.replaceChildren();
      workspaceBlock(map,circuit,s);
      const svg=map.querySelector('svg.cm-circuit');
      for(const {card,x,y,w} of drawing.chips ?? []) {
        const doc=drawing.cardDocuments?.get(card);
        if(doc) svg?.insertAdjacentHTML('beforeend',inspectSvg(inspection(doc,doc.id),x+w-106,y-V.views.estate.chip.sub-6));
      }
      nodes=[...map.querySelectorAll('.cm-nodes > .cm-n')];
      if(inspect) nodes.forEach((node,i)=>{
        const part=drawing.nodes[i],q=new URLSearchParams(part.href),at=q.get('at'),n=Number(q.get('n') ?? 1)-1;
        const name=at==='operation' ? capability.authority.operations[n]?.name : at==='outcome' ? capability.then.variants[n]?.id : null;
        if(name) node.setAttribute('data-sej-part',(at==='operation'?'operation:':'variant:')+name);
        else if(part.part) node.setAttribute('data-sej-part',part.part);
      });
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
