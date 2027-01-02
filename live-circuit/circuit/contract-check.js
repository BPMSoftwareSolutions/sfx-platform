// Holds a document to its contract (JSON Schema 2020-12), in the browser and in
// Node alike, with no dependency. It reads the contract as data and knows only the
// keywords the console's contracts use; a contract that uses any other keyword is
// refused, never passed unchecked. Lengths count characters as JSON Schema does
// (code points), and patterns are Unicode expressions.
//   problems(schema, value) → ['$.authority.operations[0].kind: not one of statement, invocation, …', …]
//   unknown(schema) → ['#/properties/x/format', …], every keyword this check would refuse, and every format it doesn't know
//   inlined(schema, contracts) → the contract with each contract it names by $id drawn in under its own $defs, so problems() holds a
//     document to it; contracts: those it may name. A contract that names none is returned as it is.
const ANNOTATIONS=new Set(['$schema','$id','$comment','title','description','default','examples','deprecated','readOnly','writeOnly']);
const KEYWORDS=new Set(['type','enum','const','$ref','$defs','required','properties','patternProperties','additionalProperties',
  'propertyNames','prefixItems','minProperties','maxProperties','dependentRequired','items','contains','minContains','maxContains','minItems','maxItems','uniqueItems','minLength','maxLength','pattern',
  'minimum','maximum','exclusiveMinimum','exclusiveMaximum','oneOf','anyOf','allOf','not','if','then','else','format']);
// The formats this check holds a string to, each asserted, never only annotated; a contract naming any other format is refused.
// date-time is RFC 3339's: a full date, a time with seconds, and Z or an offset, each field in its range.
const DATE_TIME=/^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:[Zz]|[+-](\d{2}):(\d{2}))$/;
const FORMATS={
  'date-time':v=>{
    const m=DATE_TIME.exec(v); if(!m) return false;
    const [y,mo,d,h,mi,s,oh=0,om=0]=m.slice(1).map(x=>x===undefined?0:Number(x));
    const days=[31,y%4===0&&(y%100!==0||y%400===0)?29:28,31,30,31,30,31,31,30,31,30,31][mo-1];
    return mo>=1 && mo<=12 && d>=1 && d<=days && h<=23 && mi<=59 && s<=60 && oh<=23 && om<=59;
  },
  // A pattern a document carries, as the page compiles it: read line by line.
  regex:v=>{ try { new RegExp(v,'m'); return true; } catch { return false; } },
};
const patterns=new Map();
const regex=p=>{ if(!patterns.has(p)) patterns.set(p,new RegExp(p,'u')); return patterns.get(p); };
const kindOf=v=>v===null?'null':Array.isArray(v)?'array':typeof v;
export function equal(a,b) {
  if(a===b) return true;
  if(kindOf(a)!==kindOf(b) || typeof a!=='object' || a===null) return false;
  if(Array.isArray(a)) return a.length===b.length && a.every((v,i)=>equal(v,b[i]));
  const ka=Object.keys(a),kb=Object.keys(b);
  return ka.length===kb.length && ka.every(k=>Object.hasOwn(b,k) && equal(a[k],b[k]));
}
function isType(v,t) {
  if(t==='integer') return Number.isInteger(v);
  if(t==='number') return typeof v==='number' && Number.isFinite(v);
  return kindOf(v)===t;
}
const said=v=>JSON.stringify(v)?.slice(0,60);
function pointer(root,ref) {
  if(!ref.startsWith('#')) throw new Error('A contract may refer only within itself: '+ref);
  return ref.slice(1).split('/').filter(Boolean).map(k=>k.replaceAll('~1','/').replaceAll('~0','~'))
    .reduce((s,k)=>{ if(s==null || !Object.hasOwn(s,k)) throw new Error('No '+ref+' in the contract'); return s[k]; },root);
}

// Within one holding, each form is held to each part of the document at each place once: a part that several
// forms of a oneOf or anyOf reach (a nested part both an element and a group describe) says what it said before
// again, rather than being held again. What is found, and its order, is what holding it again would find.
// Only a form with a name can be reached twice, so only those are remembered.
let seen=null;
export function problems(schema,value) {
  const found=[],was=seen;
  seen=new Map();
  try { check(schema,value,'$',schema,found); } finally { seen=was; }
  return found;
}
function check(s,v,at,root,out) {
  if(v===null || typeof v!=='object' || s===null || typeof s!=='object') return hold(s,v,at,root,out);
  let bySchema=seen.get(s);
  if(!bySchema) seen.set(s,bySchema=new Map());
  // A part nearly always stands at one place, so its places are a short list, not a map that reads every place's whole path.
  let places=bySchema.get(v);
  if(!places) bySchema.set(v,places=[]);
  let place=places.find(p=>p.at===at);
  if(!place) { place={at,held:[]}; hold(s,v,at,root,place.held); places.push(place); }
  if(place.held.length) out.push(...place.held);
}
export const holds=(schema,value)=>problems(schema,value).length===0;
const MAPS=new Set(['properties','patternProperties','$defs']),LISTS=new Set(['allOf','anyOf','oneOf','prefixItems']),
  ONE=new Set(['additionalProperties','propertyNames','items','contains','not','if','then','else']);
export function unknown(schema,at='#') {
  if(typeof schema==='boolean') return [];
  return Object.entries(schema).flatMap(([k,v])=>
    !KEYWORDS.has(k) && !ANNOTATIONS.has(k) || k==='format' && !Object.hasOwn(FORMATS,v) ? [at+'/'+k]
    : MAPS.has(k) ? Object.entries(v).flatMap(([n,s])=>unknown(s,at+'/'+k+'/'+n))
    : LISTS.has(k) ? v.flatMap((s,i)=>unknown(s,at+'/'+k+'/'+i))
    : ONE.has(k) ? unknown(v,at+'/'+k) : []);
}

// A reference to another contract is drawn in once, under $defs as ext-<n>, its own definitions as ext-<n>.<name>; the references inside
// it are drawn in the same way. A reference to a contract not among those given is refused.
export function inlined(schema,contracts=[]) {
  const byId=new Map([...contracts].filter(c=>c && typeof c.$id==='string').map(c=>[c.$id,c])),defs={},alias=new Map();
  const walk=(n,f)=>Array.isArray(n)?n.map(x=>walk(x,f)):!n || typeof n!=='object'?n
    :Object.fromEntries(Object.entries(n).map(([k,v])=>[k,k==='$ref' && typeof v==='string'?f(v):walk(v,f)]));
  const outer=r=>{
    if(r.startsWith('#')) return r;
    const [id,frag='']=r.split('#'),a=pull(id);
    return '#/$defs/'+a+(frag.startsWith('/$defs/')?'.'+frag.slice(7):frag);
  };
  const pull=id=>{
    if(alias.has(id)) return alias.get(id);
    const ext=byId.get(id);
    if(!ext) throw new Error('No contract '+id+' to refer to');
    const a='ext-'+alias.size,{$defs:inner={},$id:_i,$schema:_s,...copy}=ext;
    alias.set(id,a);
    const local=n=>walk(n,r=>r.startsWith('#/$defs/')?'#/$defs/'+a+'.'+r.slice(8):r==='#'?'#/$defs/'+a:outer(r));
    for(const [k,v] of Object.entries(inner)) defs[a+'.'+k]=local(v);
    defs[a]=local(copy);
    return a;
  };
  const out=walk(schema,outer);
  return alias.size?{...out,$defs:{...(out.$defs ?? {}),...defs}}:schema;
}

// A form's own words are read once: whether this check knows them all, and what each reference in it names.
const known=new WeakSet(),named=new WeakMap();
function target(root,ref) {
  let refs=named.get(root);
  if(!refs) named.set(root,refs=new Map());
  if(!refs.has(ref)) refs.set(ref,pointer(root,ref));
  return refs.get(ref);
}
function hold(s,v,at,root,out) {
  if(s===true) return;
  if(s===false) { out.push(at+': nothing is allowed here'); return; }
  if(!known.has(s)) {
    for(const k of Object.keys(s)) if(!KEYWORDS.has(k) && !ANNOTATIONS.has(k)) throw new Error('The contract uses '+k+', which this check does not know ('+at+')');
    known.add(s);
  }
  if(s.$ref) check(target(root,s.$ref),v,at,root,out);
  if(s.type!==undefined && ![s.type].flat().some(t=>isType(v,t))) { out.push(at+': a '+kindOf(v)+', where '+[s.type].flat().join(' or ')+' is required'); return; }
  if(s.enum && !s.enum.some(e=>equal(e,v))) out.push(at+': '+said(v)+' is not one of '+s.enum.map(said).join(', '));
  if(Object.hasOwn(s,'const') && !equal(s.const,v)) out.push(at+': '+said(v)+' where '+said(s.const)+' is required');
  if(typeof v==='string') {
    const n=[...v].length;
    if(s.minLength!=null && n<s.minLength) out.push(at+': shorter than '+s.minLength);
    if(s.maxLength!=null && n>s.maxLength) out.push(at+': longer than '+s.maxLength);
    if(s.pattern!=null && !regex(s.pattern).test(v)) out.push(at+': '+said(v)+' does not match '+s.pattern);
  }
  if(s.format!==undefined) {
    if(!Object.hasOwn(FORMATS,s.format)) throw new Error('The contract names the format '+s.format+', which this check does not know ('+at+')');
    if(typeof v==='string' && !FORMATS[s.format](v)) out.push(at+': '+said(v)+' is not a '+s.format);
  }
  if(typeof v==='number') {
    if(s.minimum!=null && v<s.minimum) out.push(at+': below '+s.minimum);
    if(s.maximum!=null && v>s.maximum) out.push(at+': above '+s.maximum);
    if(s.exclusiveMinimum!=null && v<=s.exclusiveMinimum) out.push(at+': not above '+s.exclusiveMinimum);
    if(s.exclusiveMaximum!=null && v>=s.exclusiveMaximum) out.push(at+': not below '+s.exclusiveMaximum);
  }
  if(Array.isArray(v)) {
    if(s.minItems!=null && v.length<s.minItems) out.push(at+': fewer than '+s.minItems+' items');
    if(s.maxItems!=null && v.length>s.maxItems) out.push(at+': more than '+s.maxItems+' items');
    if(s.uniqueItems && v.some((x,i)=>v.findIndex(y=>equal(x,y))!==i)) out.push(at+': items repeat');
    // prefixItems holds each leading item to its own form; items holds the rest.
    (s.prefixItems ?? []).forEach((p,i)=>{ if(i<v.length) hold(p,v[i],at+'['+i+']',root,out); });
    if(s.items!==undefined) v.forEach((x,i)=>{ if(i>=(s.prefixItems?.length ?? 0)) hold(s.items,x,at+'['+i+']',root,out); });
    // contains asks for at least minContains items (one, unless it says otherwise) that hold its form, and at most maxContains.
    if(s.contains!==undefined) {
      const n=v.filter((x,i)=>{ const o=[]; hold(s.contains,x,at+'['+i+']',root,o); return !o.length; }).length,least=s.minContains ?? 1;
      if(n<least) out.push(at+': '+(n ? 'only '+n+' of its items hold' : 'no item holds')+' the form it must contain'+(least>1 ? ', where '+least+' are required' : ''));
      if(s.maxContains!=null && n>s.maxContains) out.push(at+': '+n+' items hold the form it contains, where at most '+s.maxContains+' may');
    }
  }
  if(kindOf(v)==='object') {
    const keys=Object.keys(v);
    for(const k of s.required ?? []) if(!Object.hasOwn(v,k)) out.push(at+': '+k+' is missing');
    for(const [k,needs] of Object.entries(s.dependentRequired ?? {})) if(Object.hasOwn(v,k)) for(const n of needs) if(!Object.hasOwn(v,n)) out.push(at+': '+n+' is missing, where '+k+' is given');
    if(s.minProperties!=null && keys.length<s.minProperties) out.push(at+': fewer than '+s.minProperties+' members');
    if(s.maxProperties!=null && keys.length>s.maxProperties) out.push(at+': more than '+s.maxProperties+' members');
    for(const k of keys) {
      const where=at+'.'+k;
      if(s.propertyNames!==undefined) hold(s.propertyNames,k,where+' (its name)',root,out);
      let matched=false;
      if(s.properties && Object.hasOwn(s.properties,k)) { matched=true; hold(s.properties[k],v[k],where,root,out); }
      for(const [p,ps] of Object.entries(s.patternProperties ?? {})) if(regex(p).test(k)) { matched=true; hold(ps,v[k],where,root,out); }
      if(!matched && s.additionalProperties!==undefined) {
        if(s.additionalProperties===false) out.push(where+': not a member this contract allows');
        else hold(s.additionalProperties,v[k],where,root,out);
      }
    }
  }
  const passes=x=>{ const o=[]; hold(x,v,at,root,o); return o; };
  if(s.allOf) for(const x of s.allOf) hold(x,v,at,root,out);
  if(s.anyOf) { const each=s.anyOf.map(passes); if(each.every(o=>o.length)) out.push(at+': matches none of its '+each.length+' forms ('+each.map(o=>o[0]).join('; ')+')'); }
  if(s.oneOf) {
    const each=s.oneOf.map(passes),ok=each.filter(o=>!o.length).length;
    if(ok!==1) out.push(at+': matches '+ok+' of its '+each.length+' forms, where exactly one is required'+(ok ? '' : ' ('+each.map(o=>o[0]).join('; ')+')'));
  }
  if(s.not!==undefined && !passes(s.not).length) out.push(at+': matches a form the contract excludes');
  if(s.if!==undefined) {
    if(!passes(s.if).length) { if(s.then!==undefined) hold(s.then,v,at,root,out); }
    else if(s.else!==undefined) hold(s.else,v,at,root,out);
  }
}
