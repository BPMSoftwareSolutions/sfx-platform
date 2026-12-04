import {pages,C} from './console-data.js';
import {mountSprite,scopeFor,workspaceBlock,drawCatalogue} from './console-blocks.js';

// One persistent SVG per displayed drawing. Opening a level changes focus and
// the lens without restarting the run, the chip reveal or the camera animation.
// after(bar), where given, draws more of the bar after the toolbar each time the toolbar is drawn.
export function createConsole({bar,map,lens,navigate,linkFor,after}) {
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
  function rewrite(...hosts) {
    if(linkFor) for(const host of hosts) for(const a of host.querySelectorAll('a[href]')) {
      const route=a.dataset.route ?? a.getAttribute('href');
      if(route.startsWith('/') || route.startsWith('#')) continue;
      a.dataset.route=route;
      a.setAttribute('href',linkFor(new URL(route,base(host))));
    }
  }
  function show(input) {
    listing=false;
    const s=scopeFor(input), drawing=input.circuit.views[input.look];
    const [toolbar,circuit,...levels]=pages.capability.blocks;
    bar.replaceChildren();lens.replaceChildren();
    for(const b of [...pages.capability.top,toolbar]) workspaceBlock(bar,b,s);
    after?.(bar);
    if(!drawing) {
      previous=null;nodes=[];hits=[];map.replaceChildren();rewrite(bar);
      return nodes;
    }
    if(previous!==drawing || !map.firstChild) {
      map.replaceChildren();
      workspaceBlock(map,circuit,s);
      nodes=[...map.querySelectorAll('.cm-nodes > .cm-n')];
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
