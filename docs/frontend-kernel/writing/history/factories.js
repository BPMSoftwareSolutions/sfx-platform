// Multiple exported synchronous DOM factories. The view is a value; identity,
// callbacks and the actual DOM stay at the boundary.
{
 const earlier=globalThis.lower;
 globalThis.lower=function factories(input){
  const {mapping,syntax,revision:n,file}=input,r=mapping.writes.boundary.factories;
  const top=syntax.body, exported=top.filter(s=>s.type==='ExportNamedDeclaration').map(s=>s.declaration);
  if(!(n>=r.since)||exported.length<2||!exported.every(s=>s?.type==='FunctionDeclaration'&&!s.async&&!s.generator)
    ||!top.some(s=>s.type==='ImportDeclaration'&&s.source.value===r.import))return earlier(input);
  const id=file.split('/').pop().replace(/\.js$/,'');
  const defs=new Map(),globals=new Map(),app={state:{},views:[],ports:{}},sources={},trace={},out={},construct=[];
  const fail=x=>{throw Error('Unsupported '+x?.type+' line '+x?.loc?.start.line)};
  const credit=(x,rule=x.type)=>credits.push({by:x.type==='Literal'||x.type==='Identifier'?'plain':'rule',form:x.type,rule,n,at:port,line:x.loc.start.line});
  const prop=x=>x?.computed?undefined:x?.property?.name;
  const obj=fields=>({op:'object',fields}),array=items=>({op:'array',items});
  const path=(path,from='input')=>({op:'path',path,from});
  const kebab=x=>x.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase();
  let port,credits,params,steps,root,loop;
  function host(action,value){
    const name='embody'+(steps.length+1);
    steps.push({name,provider:'embody',expression:obj({action,target:obj({window:true}),value})});
    return path(name+'.value');
  }
  function useArg(x,mode){
    const param=params.find(p=>p.name===x.name);
    if(!param||param.mode!== 'value'&&param.mode!==mode)fail(x);
    param.mode=mode;return params.indexOf(param);
  }
  function node(tag,attrs={},children=[]){
    const {text,...rest}=attrs;
    return {tag,attrs:rest,children,...(text!==undefined?{text}:{})};
  }
  function value(v){
    if(Array.isArray(v))return array(v.map(value));
    if(v?.tag)return obj({tag:v.tag,attrs:obj(v.attrs),...(v.text!==undefined?{text:v.text}:{}),
      ...(v.slot?{slot:v.slot}:{}),children:value(v.children)});
    return v;
  }
  function invoke(fn,args){
    if(fn.params.length!==args.length)fail(fn);
    const inner=new Map(globals);
    fn.params.forEach((p,i)=>inner.set(p.name,args[i]));
    return fn.body.type==='BlockStatement'?body(fn.body.body,inner):expr(fn.body,inner);
  }
  function expr(x,scope){
    const read=y=>expr(y,scope);
    if(!x)fail(x);
    credit(x);
    switch(x.type){
      case 'Identifier':if(!scope.has(x.name))fail(x);return scope.get(x.name);
      case 'Literal':if(x.regex||x.bigint)fail(x);return x.value;
      case 'BinaryExpression':if(x.operator!=='+')fail(x);return {op:'join',value:array([read(x.left),read(x.right)]),separator:''};
      case 'MemberExpression':{
        if(prop(x.object)!=='dataset'||!prop(x))fail(x);
        const arg=useArg(x.object.object,'region');
        return host('dataset',obj({arg,key:prop(x)}));
      }
      case 'ArrayExpression':return x.elements.flatMap(el=>el.type==='SpreadElement'?read(el.argument):[read(el)]);
      case 'NewExpression':if(x.callee.name!=='Map'||x.arguments.length)fail(x);return {map:true};
      case 'ObjectExpression':{
        const entries=x.properties.map(p=>{
          if(p.computed||p.kind!=='init')fail(p);
          const name=p.key.name??p.key.value,v=p.value;
          if(v.type!=='ArrowFunctionExpression')return [name,read(v)];
          if(v.params.length||v.body.type!=='ArrayExpression')fail(p);
          credit(v,'slot');
          const nodes=read(v.body);
          return [name,obj({retain:v.body.elements.every(e=>e.type==='Identifier'),nodes:value(nodes)})];
        });
        return Object.fromEntries(entries);
      }
      case 'CallExpression':{
        const c=x.callee,args=x.arguments;
        if(c.name===r.element)return node(...args.map(read));
        if(c.object?.name==='document'&&prop(c)==='createElementNS'){
          if(read(args[0])!==r.svg)fail(x);return node(read(args[1]));
        }
        if(defs.has(c.name))return invoke(defs.get(c.name),args.map(read));
        if(loop&&loop.callback===c.name&&!args.length)return {slot:loop.key};
        fail(x);break;
      }
      default:fail(x);
    }
  }
  function body(stmts,scope){
    for(const s of stmts){
      const read=x=>expr(x,scope);credit(s);
      if(s.kind==='const'){for(const d of s.declarations){
        if(d.id.type!=='Identifier')fail(d);
        const v=read(d.init);
        if(v?.children?.slot){v.slot=v.children.slot;v.children=[]}
        scope.set(d.id.name,v);
      }continue;}
      if(s.type==='ForOfStatement'){
        const call=s.right, pair=s.left.declarations?.[0]?.id;
        if(pair?.type!=='ArrayPattern'||pair.elements.length!==2||call.callee?.object?.name!=='Object'||prop(call.callee)!=='entries')fail(s);
        const [key,fn]=pair.elements,slots=useArg(call.arguments[0],'slots'),inner=new Map(scope);
        const keys=host('slot-names',obj({arg:slots}));
        loop={key:path('','key'),callback:fn.name,slots,keys};
        inner.set(key.name,loop.key);body(s.body.body,inner);
        if(!loop.map||!loop.parent||loop.host!==loop.item)fail(s);
        loop.parent.children={op:'map',as:'key',from:keys,value:value(loop.item)};
        Object.assign(loop.map,{slots,pane:loop.parent});loop=null;continue;
      }
      if(s.type==='ExpressionStatement'){
        const call=s.expression,c=call.callee,args=call.arguments;
        if(prop(c)==='replaceChildren'){root={arg:useArg(c.object,'region'),node:read(args[0])};continue}
        const base=read(c.object);
        if(prop(c)==='setAttribute'&&base.tag)base.attrs[read(args[0])]=read(args[1]);
        else if(prop(c)==='append'&&base.tag){
          if(loop){loop.parent=base;loop.item=read(args[0]);}
          else base.children.push(...args.map(read));
        }else if(prop(c)==='set'&&loop&&base.map&&read(args[0])===loop.key){loop.map=base;loop.host=read(args[1]);}
        else fail(s);
        continue;
      }
      if(s.type==='ReturnStatement')return read(s.argument);
      fail(s);
    }
  }
  for(const s of top){
    const d=s.declaration??s;
    if(d.type==='FunctionDeclaration')defs.set(d.id.name,d);
    else if(d.kind==='const')for(const a of d.declarations){
      if(a.init.type==='ArrowFunctionExpression')defs.set(a.id.name,a.init);
      else if(a.init.type==='Literal')globals.set(a.id.name,a.init.value);
      else fail(a);
    }else if(s.type!=='ImportDeclaration')fail(s);
  }
  for(const fn of exported){
    const name=fn.id.name;port=kebab(name);credits=[];steps=[];root=null;loop=null;
    params=fn.params.map(p=>({name:p.name,mode:'value'}));
    credit(fn,'exported-function');
    const v=invoke(fn,params.map(p=>path('event.'+p.name)));
    if(v.map){
      if(!root||v.pane!==root.node)fail(fn);
      host('deliver',obj({kind:'mount',root:root.arg,slots:v.slots,pane:value(v.pane)}));
    }else if(v.tag)host('deliver',obj({kind:'element',node:value(v)}));
    else host('deliver',obj({kind:'factories',entries:obj(v)}));
    const source=id+'-'+port;
    trace[source]=credits;
    out[name]=port;construct.push({port,params});
    app.ports[port]={says:name,source,given:obj({event:path('','event')}),commit:'',answer:'state'};
    sources[source]={id:source,intent:'Construct '+name+' for its caller.',given:[{name:'event',type:'object'}],
      steps:[...steps,{name:'answer',expression:obj({state:obj({})})}],outcomes:[{id:'DONE',classification:'success',when:true}]};
  }
  return {n,sources,app,trace,holes:[],original:{kind:'library',out,construct,call:Object.keys(out)[0]}};
 };
}
