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
function data(x,s) {
  if(Array.isArray(x)) return x.map(v=>data(v,s));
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
  return Object.fromEntries(members(x).map(([k,v])=>[k,data(v,s)]));
}
const enabled=(p,s)=>(!p.when || present(resolve(p.when,s))) && (!p.unless || !present(resolve(p.unless,s)));
function glyph(name,size) {
  const icon=document.createElementNS(svg,'svg'),use=document.createElementNS(svg,'use');
  icon.setAttribute('class','wb-i '+(size==='sm'?'wb-i-sm':''));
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
        if(attr==='href' && !/^(?:#|\?|catalogue(?:\?|$)|capability\?|\/circuit\/)/.test(v)) continue;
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
  const spec=blocks[id];
  if(!spec) throw new Error('Unknown console block '+id);
  parts(host,spec.parts,slots);
}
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
