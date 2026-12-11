// Browser implementation of the workspace part grammar used by the console.
// Only packaged block definitions select tags and attributes. Read values are text.
import {blocks,marks,sprite,C,pages,V} from './console-data.js';
const svg = 'http://www.w3.org/2000/svg';
const present = v => v !== undefined && v !== null && v !== false && v !== '';
const members = v => Object.entries(v ?? {});
const child = (s,p,k,v,i,length) => ({...s,[p.as ?? 'item']:v,key:k,index:i,n:i+1,first:i===0,last:i===length-1});
// A segment may name a key that holds slashes (an unread pointer), escaped as JSON Pointer does: ~1 for /, ~0 for ~.
const lookup = (s,path) => path.split('/').reduce((v,k) => {
  k=k.replace(/\?$/,'').replace(/~1/g,'/').replace(/~0/g,'~');
  return v != null && Object.hasOwn(v,k) ? v[k] : undefined;
},s);

// Nested references are parsed from the template only. A value cannot introduce another expression.
export function resolve(expr,s) {
  if (typeof expr !== 'string') return expr;
  let i=0;
  function expand() {
    let out='';
    while(i<expr.length && expr[i]!=='}') {
      if(expr.startsWith('{@',i)) { i+=2; const key=expand(); i++; out+=lookup(s,key) ?? ''; }
      else out+=expr[i++];
    }
    return out;
  }
  const result=expand();
  return expr.startsWith('@') ? lookup(s,result.slice(1)) : result;
}
// A record of a list that carries when or unless is kept only while it holds, as a block instance is drawn.
const conditional=v=>v && typeof v==='object' && !Array.isArray(v) && !v.block && !v.each && !v.fill && ('when' in v || 'unless' in v);
function data(x,s) {
  if(Array.isArray(x)) return x.filter(v=>!conditional(v) || enabled(v,s)).map(v=>{
    if(!conditional(v)) return data(v,s);
    const {when,unless,...record}=v; return data(record,s);
  });
  if(!x || typeof x!=='object') return resolve(x,s);
  if(x.block) return {instance:x,scope:s};
  if(x.each) {
    const entries=members(resolve(x.each,s));
    return entries.flatMap(([k,v],i)=>data(x.fields ?? x.blocks,child(s,x,k,v,i,entries.length)));
  }
  if(x.fill) {
    const args=data(x.with,s);
    return String(resolve(x.fill,s) ?? '').replace(/\{([^}]+)\}/g,(_,k)=>args[k] ?? '');
  }
  // Words with values they may not be (a text treatment's except): when they are one, there are no words.
  if('text' in x && Array.isArray(x.except)) { const v=data(x.text,s); return x.except.some(e=>String(e)===String(v)) ? undefined : v; }
  return Object.fromEntries(members(x).map(([k,v])=>[k,data(v,s)]));
}
const enabled=(p,s)=>(!p.when || present(resolve(p.when,s))) && (!p.unless || !present(resolve(p.unless,s)));
// Another page's own blocks, glyph sizes and screen addresses while it draws (links: the relative addresses its links may
// take): the capability experience's (experience/registry.json).
// The console's own drawing never sets one, so it draws exactly as it does without.
let scope=null;
export function withBlocks(set,draw) { const was=scope; scope=set; try { return draw(); } finally { scope=was; } }
function glyph(name,size) {
  const icon=document.createElementNS(svg,'svg'),use=document.createElementNS(svg,'use');
  icon.setAttribute('class','wb-i '+(scope?.sizes ? scope.sizes[size ?? 'md'] ?? '' : size==='sm'?'wb-i-sm':''));
  icon.setAttribute('aria-hidden','true'); use.setAttribute('href','#i-'+name); icon.append(use); return icon;
}
export function mountSprite() {
  if(document.getElementById('console-symbols')) return;
  const root=new DOMParser().parseFromString(sprite,'image/svg+xml').documentElement;
  // The original inline sprite inherits the HTML SVG namespace.
  const parsed=root.namespaceURI===svg ? root : new DOMParser().parseFromString(sprite.replace('<svg ','<svg xmlns="'+svg+'" '),'image/svg+xml').documentElement;
  parsed.id='console-symbols';document.body.prepend(document.importNode(parsed,true));
}
function parts(host,list,s,ns=false) {
  for(const p of list ?? []) {
    if(!enabled(p,s)) continue;
    if(p.each) {
      const entries=members(resolve(p.each,s)), {each,when,unless,...part}=p;
      entries.forEach(([k,v],i)=>parts(host,[part],child(s,p,k,v,i,entries.length),ns));
      continue;
    }
    if(p.icon) {host.append(glyph(resolve(p.icon,s),p.size));continue;}
    if(p.mark) {
      const src=marks[resolve(p.mark,s)];
      if(!src) {host.append(glyph('cube'));continue;}
      const img=document.createElement('img');img.className='ws-mark';img.alt='';img.src=src;host.append(img);continue;
    }
    let node=host;
    const vector=ns || p.tag==='svg';
    if(p.tag) {
      node=vector?document.createElementNS(svg,p.tag):document.createElement(p.tag);
      const cls=[p.class].flat().map(x=>resolve(x,s)).filter(Boolean).join(' ');
      if(cls) node.setAttribute('class',cls);
      for(const [attr,expr] of members(p.attrs)) {
        const v=resolve(expr,s);
        // An attribute whose value is empty is left out: a flag such as open stands only where its value says so.
        if(v==null || v===false || v==='') continue;
        if(attr==='href' && !/^(?:#|\?|catalogue(?:\?|$)|capability\?|\/circuit\/)/.test(v) && !scope?.links?.test(v)) continue;
        node.setAttribute(attr,v===true?'':String(v));
      }
      host.append(node);
    }
    if(p.text!==undefined) node.append(String(resolve(p.text,s) ?? ''));
    if(p.slot) for(const entry of resolve(p.slot,s) ?? []) {
      if(entry.instance) workspaceBlock(node,entry.instance,entry.scope);
      else node.append(String(entry));
    }
    parts(node,p.children,s,vector && p.tag!=='foreignObject');
  }
}
export function block(host,id,slots) {
  const spec=scope?.blocks?.[id] ?? blocks[id];
  if(!spec) throw new Error('Unknown console block '+id);
  parts(host,spec.parts,slots);
}
// The slots a block instance gives its block over a scope, as workspaceBlock draws them: for a page's steps elsewhere.
export function slotsOf(instance,s) { const {block:id,...fields}=instance; return data(fields,s); }
export function workspaceBlock(host,instance,s) {
  if(!enabled(instance,s)) return;
  const {block:id,...fields}=instance, slots=data(fields,s);
  if(id==='editor') {
    const box=document.createElement('pre');box.className='console-code';
    box.setAttribute('aria-label',slots.label ?? slots.language);box.textContent=slots.text;host.append(box);return;
  }
  if(id==='figure') {
    const note=document.createElement('p');note.textContent='Flow figure unavailable in this workspace.';host.append(note);return;
  }
  block(host,id,slots);
}
// One of the console's pages drawn over its scope, block by block.
export function drawPage(host,id,scope) {
  const spec=pages[id];
  if(!spec) throw new Error('Unknown console page '+id);
  for(const b of [...(spec.top ?? []),...spec.blocks]) workspaceBlock(host,b,{...scope,console:C});
}
// Draw a host again from a fresh drawing, patched onto the nodes already there: a node that stays the same
// is kept, so focus, a caret, a pressed pointer and what is typed in a field the drawing does not set stay as
// they were. A field the drawing sets (a value, a checked box, a selected option) follows it unless it is focused.
export function redraw(host,draw) {
  const next=host.cloneNode(false);
  draw(next);
  patchChildren(host,next);
}
// A splitter's handle (sej/js/splitter.js) is the page's, not the drawing's: a redraw never removes, reuses or moves it.
const isHandle=n=>n.nodeType===1 && n.classList.contains('split-handle');
function patchChildren(a,b) {
  const was=[...a.childNodes].filter(n=>!isHandle(n)),now=[...b.childNodes];
  now.forEach((y,i)=>{
    const x=was[i];
    if(!x) a.append(y);
    else if(x.nodeType!==y.nodeType || x.nodeName!==y.nodeName || x.namespaceURI!==y.namespaceURI) a.replaceChild(y,x);
    else patch(x,y);
  });
  for(const x of was.slice(now.length)) x.remove();
}
function patch(x,y) {
  if(x.nodeType!==1) { if(x.nodeValue!==y.nodeValue) x.nodeValue=y.nodeValue; return; }
  for(const {name} of [...x.attributes]) if(!y.hasAttribute(name)) x.removeAttribute(name);
  for(const {name,value} of y.attributes) if(x.getAttribute(name)!==value) x.setAttribute(name,value);
  patchChildren(x,y);
  const tag=x.localName,still=x===x.ownerDocument.activeElement;
  if(tag==='input' && (x.type==='checkbox' || x.type==='radio')) x.checked=y.hasAttribute('checked');
  else if(tag==='input' && y.hasAttribute('value') && !still && x.value!==y.getAttribute('value')) x.value=y.getAttribute('value');
  else if(tag==='textarea' && !still && x.value!==y.textContent) x.value=y.textContent;
  else if(tag==='select' && !still) { const i=[...y.options].findIndex(o=>o.hasAttribute('selected')); if(i>=0 && x.selectedIndex!==i) x.selectedIndex=i; }
}
export function scopeFor({cap,look,at='circuit',n=1,circuit,capabilities,choices,app='/circuit/explorer?look=estate'}) {
  const inputs={cap,look,at,n},control={};
  for(const key of ['look','cap']) {
    const spec=pages.capability.inputs[key],options=key==='cap'?choices:spec.options;
    control[key]={name:key,label:spec.label,options:options.map(o=>({...o,selected:o.id===inputs[key]}))};
  }
  return {inputs,control,capabilities,app,console:C,'circuit-views':V,circuits:{[cap]:circuit}};
}
// The catalogue page over its document: the queue and page picked, the words typed in its filter, and
// the groups those words leave (shown: { size, groups }, the document's groups narrowed by the page).
export function drawCatalogue(host,catalogue,{facet,page,filter,shown}) {
  const spec=pages.catalogue,options=spec.inputs.facet.options;
  const s={catalogue,shown,console:C,app:'/circuit/explorer?look=estate',inputs:{facet,page,filter},math:{at:page-1},
    control:{facet:{name:'facet',label:spec.inputs.facet.label,options:options.map(o=>({...o,selected:o.id===facet}))}}};
  for(const b of [...spec.top,...spec.blocks]) workspaceBlock(host,b,s);
}
