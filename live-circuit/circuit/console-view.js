import {pages} from './console-design.js';
import {mountSprite,scopeFor,workspaceBlock,drawCatalogue} from './console-blocks.js';

// One persistent SVG per displayed drawing. Opening a level changes focus and
// the lens without restarting the run, the chip reveal or the camera animation.
export function createConsole({bar,map,lens,navigate,linkFor}) {
  mountSprite();
  let previous, nodes=[], hits=[];
  for(const host of [bar,map,lens]) {
    host.classList.add('console-surface');
    host.addEventListener('click',event=>{
      const a=event.target.closest('a[href]');
      if(!a || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const href=a.dataset.route ?? a.getAttribute('href');
      if(!href || href.startsWith('#') || href.startsWith('/')) return;
      event.preventDefault();navigate(new URL(href,'https://console.invalid/capability'));
    });
  }
  function rewrite(...hosts) {
    if(linkFor) for(const host of hosts) for(const a of host.querySelectorAll('a[href]')) {
      const route=a.dataset.route ?? a.getAttribute('href');
      if(route.startsWith('/') || route.startsWith('#')) continue;
      a.dataset.route=route;
      a.setAttribute('href',linkFor(new URL(route,'https://console.invalid/capability')));
    }
  }
  function show(input) {
    const s=scopeFor(input), drawing=input.circuit.views[input.look];
    const [toolbar,circuit,...levels]=pages.capability.blocks;
    bar.replaceChildren();lens.replaceChildren();
    for(const b of [...pages.capability.top,toolbar]) workspaceBlock(bar,b,s);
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
    const circuitClasses=map.querySelector('.cm-circuit')?.classList;
    circuitClasses?.toggle('cm-focus',Boolean(here.circuit));
    // Runs opens automatically during observation. Keep its layout and
    // selected marker, but leave every circuit readable as calls arrive.
    circuitClasses?.toggle('cm-dim-others',Boolean(here.circuit) && s.inputs.at!=='observe');
    const ids=new Set(drawing.nodes.filter(n=>here[n.id]).map(n=>n.href));
    nodes.forEach((node,i)=>node.classList.toggle('cm-at',Boolean(here[drawing.nodes[i]?.id])));
    hits.forEach(a=>a.classList.toggle('cm-at',ids.has(a.dataset.route ?? a.getAttribute('href'))));
    for(const b of levels) workspaceBlock(lens,b,s);
    rewrite(bar,map,lens);
    return nodes;
  }
  function catalogue(doc,facet,page) {
    previous=null;bar.replaceChildren();map.replaceChildren();lens.replaceChildren();
    drawCatalogue(lens,doc,facet,page);
    const count=doc.facets[facet].pages.length;
    for(const [label,num] of [['Previous',page-1],['Next',page+1]]) {
      if(num<1 || num>count) continue;
      const a=document.createElement('a');a.href='?facet='+facet+'&page='+num;a.textContent=label;a.className='cm-btn';
      lens.querySelector('#queue')?.append(a);
    }
    for(const radio of lens.querySelectorAll('input[type=radio]'))
      radio.onchange=()=>navigate(new URL('?facet='+radio.value,'https://console.invalid/catalogue'));
  }
  return {show,catalogue};
}
