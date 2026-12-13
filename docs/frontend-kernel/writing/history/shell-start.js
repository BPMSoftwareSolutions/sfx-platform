// Read a shell entry from the parser, keeping imported data on the input
// side of the provider boundary. The helper addressOf is lowered from the
// imported declaration, too. A callback is a port, never source text.
{
 const before=globalThis.lower;
 globalThis.lower=function shellEntry(input){
  const {syntax,mapping,revision:n,file}=input, r=mapping.writes.boundary.shellStart;
  const top=syntax.body;
  if(!(n>=r.since)||!top.some(s=>s.declarations?.some(d=>d.init?.callee?.name===r.mount)))return before(input);
  const fail=x=>{throw Error('Unsupported '+x?.type+' line '+x?.loc?.start.line)};
  const id=file.split('/').pop().replace(/\.js$/,'');
  const app={state:{},views:[],ports:{}},sources={},trace={},defs=new Map(),imports=new Map();
  const array=items=>({op:'array',items}),obj=fields=>({op:'object',fields}),path=(path,from='input')=>({op:'path',path,from});
  const get=(value,path)=>({op:'lookup',value,path}),eq=(left,right)=>({op:'equals',left,right});
  const when=(when,yes,no)=>({op:'if',when,then:yes,else:no}),not=x=>when(x,false,true);
  const and=(a,b)=>a===true?b:when(a,b,false);
  const prop=x=>x?.computed?undefined:x?.property?.name;
  const method=x=>x.callee?.object?.name+'.'+prop(x.callee);
  const text=(...items)=>({op:'join',value:array(items),separator:''});
  const key=p=>p.key?.name??p.key?.value;
  let active,serial=0;
  const mark=(x,rule=x.type)=>active.trace.push({n,rule,form:x.type,by:['Literal','Identifier'].includes(x.type)?'plain':'rule',line:x.loc.start.line,at:active.port});
  function scenario(port,build){
   const last=active,source=id+'-'+port;
   active={port,guard:true,trace:[],steps:[],state:{}};
   app.ports[port]={says:port,source,given:obj({event:path('','event'),state:path('','state')}),answer:'state',commit:''};
   build();
   const {steps,state}=active;
   steps.push({name:'answer',expression:obj({state:obj(state)})});
   trace[source]=active.trace;
   sources[source]={id:source,intent:'Handle '+port+' for '+id+'.',given:[{name:'event',type:'object'},{name:'state',type:'object'}],
     steps,outcomes:[{id:'DONE',classification:'success',when:true}]};
   active=last;
  }
  function step(fields,provider){
   const name=(provider??'value')+(active.steps.length+1);
   active.steps.push({name,expression:fields,...(provider?{provider,...(active.guard===true?{}:{when:when(active.guard,true,false)})}:{})});
   return path(name);
  }
  const embody=(action,value)=>get(step(obj({action,target:obj({window:true}),value}),'embody'),'value');
  function guarded(test,f){
   const old=active.guard;
   active.guard=and(old,test);f();active.guard=old;
  }
  const propValue=(v,name)=>v?.op==='path'&&typeof name==='string'?path(v.path?v.path+'.'+name:name,v.from):get(v,name);
  function bind(p,v,ctx){
   if(p.type==='AssignmentPattern')return bind(p.left,v,ctx);
   if(p.type==='ObjectPattern'){for(const field of p.properties)bind(field.value,propValue(v,key(field)),ctx);return}
   if(p.type!=='Identifier')fail(p);
   ctx.set(p.name,v);
  }
  function expr(x,ctx){
   if(!x)fail(x);
   mark(x,r.operators[x.operator]??x.type);
   const read=a=>expr(a,ctx);
   switch(x.type){
    case 'Identifier':if(!ctx.has(x.name))fail(x);return ctx.get(x.name);
    case 'Literal':if(x.regex||x.bigint)fail(x);return x.value;
    case 'ChainExpression':return read(x.expression);
    case 'ObjectExpression':return obj(Object.fromEntries(x.properties.map(p=>[key(p),read(p.value)])));
    case 'ArrayExpression':{
      if(!x.elements.some(e=>e.type==='SpreadElement'))return array(x.elements.map(read));
      return {op:'flat-map',from:array(x.elements.map(e=>e.type==='SpreadElement'?read(e.argument):array([read(e)]))),as:'group',value:path('','group')};
    }
    case 'MemberExpression':{
      const k=prop(x);
      if(x.object.name==='location'&&k==='pathname')return get(step(obj({read:true}),'address'),k);
      if(x.object.type==='NewExpression'&&x.object.callee.name==='URL'&&k==='pathname'){
        const v=x.object.arguments[0];if(!ctx.has('url:'+v.name))fail(x);
        return get(ctx.get('url:'+v.name),'pathname');
      }
      return propValue(read(x.object),x.computed?read(x.property):k);
    }
    case 'LogicalExpression':case 'BinaryExpression':{
      const a=read(x.left),b=read(x.right);
      switch(r.operators[x.operator]){
        case 'both':return and(a,b);
        case 'either':return when(a,a,b);
        case 'join':return text(a,b);
        case 'default':return when(eq({op:'type',value:a},'null'),b,a);
        case 'eq':return eq(a,b);
        case 'ne':return not(eq(a,b));
        default:fail(x);
      }
      break;
    }
    case 'UnaryExpression':if(x.operator==='!')return not(read(x.argument));fail(x);break;
    case 'ConditionalExpression':{
      const condition=read(x.test);let yes,no;
      guarded(condition,()=>yes=read(x.consequent));guarded(not(condition),()=>no=read(x.alternate));
      return when(condition,yes,no);
    }
    case 'NewExpression':{
      if(x.callee.name!=='Map')fail(x);
      const map=read(x.arguments[0]);
      if(map.op!=='map'||map.value.op!=='array')fail(x);
      const [key,value]=map.value.items;
      return {op:'object-from-entries',value:{...map,value:obj({key,value})}};
    }
    case 'CallExpression':{
      const c=x.callee,fn=defs.get(c.name),args=x.arguments,k=prop(c);
      if(method(x)==='JSON.stringify')return {op:'json-text',indent:0,value:read(args[0])};
      if(fn){
        if(fn.params.length!==args.length||fn.body.type==='BlockStatement')fail(x);
        const inner=new Map(ctx);
        fn.params.forEach((p,i)=>bind(p,read(args[i]),inner));
        return expr(fn.body,inner);
      }
      if(['find','some','map'].includes(k)){
        const from=read(c.object),inner=new Map(ctx),as='item'+(++serial),callback=args[0];
        if(callback.type!=='ArrowFunctionExpression'||callback.params.length!==1)fail(x);
        bind(callback.params[0],path('',as),inner);
        const result={op:k,from,as,[k==='map'?'value':'where']:expr(callback.body,inner)};
        return k==='map'?result:when(from,result,k==='some'?false:null);
      }
      if(k==='get')return get(read(c.object),read(args[0]));
      if(k==='replace'){
        const [a,b]=args;
        return {op:'replace',value:read(c.object),...(a.regex?{pattern:a.regex.pattern}:{find:read(a)}),with:read(b)};
      }
      if(k==='toLocaleString'&&c.object.callee?.name==='Date')return embody('locale-time',read(c.object.arguments[0]));
      fail(x);break;
    }
    default:fail(x);
   }
  }
  const events=new Map(),global=new Map(),shared=new Set();
  function assign(name,value,ctx){
   const current=active.state[name]??ctx.get(name);
   const v=active.guard===true?value:when(active.guard,value,current);
   const stored=step(v?.op?v:{op:'literal',value:v});
   ctx.set(name,stored);
   if(shared.has(name))active.state[name]=stored;
  }
  function block(list,ctx){
   const old=active.guard;
   for(const s of list){
    const read=x=>expr(x,ctx);mark(s);
    if(s.type==='VariableDeclaration'){
     for(const d of s.declarations){
      if(d.init.type==='ArrowFunctionExpression')defs.set(d.id.name,d.init);
      else bind(d.id,read(d.init),ctx);
     }
     continue;
    }
    if(s.type==='IfStatement'){
     if(s.alternate)fail(s);
     const condition=read(s.test);
     if(s.consequent.type==='ReturnStatement'&&!s.consequent.argument){active.guard=and(active.guard,not(condition));continue;}
     guarded(condition,()=>block(s.consequent.type==='BlockStatement'?s.consequent.body:[s.consequent],ctx));continue;
    }
    const x=s.expression;
    if(x?.type==='AssignmentExpression'){
     if(x.operator!=='=')fail(x);
     if(x.left.name)assign(x.left.name,read(x.right),ctx);
     else {
       const name=x.left.object.name;
       assign(name,{op:'merge',values:[ctx.get(name),obj({[prop(x.left)]:read(x.right)})]},ctx);
     }
     continue;
    }
    if(x?.type!=='CallExpression')fail(s);
    const name=x.callee.name,a=x.arguments;
    if(defs.has(name)){
      const fn=defs.get(name),inner=new Map(ctx);
      fn.params.forEach((p,i)=>bind(p,read(a[i]),inner));
      block(fn.body.body,inner);
      for(const k of shared)if(inner.has(k))ctx.set(k,inner.get(k));
    }else if(method(x)==='Object.assign'){
      const target=a[0].name;
      assign(target,{op:'merge',values:a.map(read)},ctx);
    }else if(method(x)==='location.assign')step(obj({assign:read(a[0])}),'address');
    else if(method(x)==='location.reload')step(obj({reload:true}),'address');
    else if(name==='withBlocks'){
      const links=a[0].properties.find(p=>key(p)==='links')?.value?.regex,redraw=a[1]?.body,call=redraw?.arguments?.[1]?.body;
      if(!links||links.flags||redraw?.callee?.name!=='redraw'||call?.callee?.name!=='block')fail(x);
      embody('redraw',obj({links:links.pattern,block:read(call.arguments[1]),slots:read(call.arguments[2])}));
    }else fail(x);
   }
   active.guard=old;
  }
  function callbacks(value,ctx){
    const options={},ports={};
    for(const p of value.properties){
      const k=key(p),fn=p.value.type==='Identifier'?defs.get(p.value.name):p.value;
      if(fn?.type==='ArrowFunctionExpression'){events.set(k,fn);ports[k]='callback';}
      else options[k]=expr(p.value,ctx);
    }
    return {options:obj(options),ports:obj(ports)};
  }
  scenario('start',()=>{
    const ctx=global;
    const importsData=embody('shell-data',true);
    let shell,element,mounted=false,initial,tag,cls;
    for(const s of top){
      mark(s);
      if(s.type==='ImportDeclaration'){
        if(!r.modules.includes(s.source.value))fail(s);
        for(const p of s.specifiers){
          const name=p.local.name,member=p.imported.name;
          imports.set(name,member);
          if(member===r.address){
            const helpers=globalThis.acorn.parse(r.helpers,mapping.parser.options);
            const fn=helpers.body.find(d=>d.declaration?.declarations?.[0]?.id.name===member)?.declaration.declarations[0].init;
            if(!fn)fail(p);
            defs.set(name,fn);
          }
          if(['navigation','client','shells'].includes(member))ctx.set(name,get(importsData,member));
        }
        continue;
      }
      if(s.type==='FunctionDeclaration'){defs.set(s.id.name,s);continue}
      if(s.type==='VariableDeclaration'){
        for(const d of s.declarations){
          const k=d.id.name,x=d.init;
          if(!k||!x)fail(d);
          if(x.type==='ArrowFunctionExpression'){defs.set(k,x);continue}
          if(x.callee?.name===r.mount){
            shell=k;initial=callbacks(x.arguments[0],ctx);
          }else if(x.callee?.name===r.return){
            const call=x.arguments[0];
            if(prop(call.callee)!=='get'||call.callee.object.callee?.name!=='URLSearchParams')fail(x);
            const addr=step(obj({returnKey:expr(call.arguments[0],ctx)}),'address');
            ctx.set('url:'+k,addr);ctx.set(k,get(addr,'href'));
          }else {
            const v=expr(x,ctx);
            ctx.set(k,step(v?.op?v:{op:'literal',value:v}));
            if(s.kind==='let')shared.add(k);
          }
        }
        continue;
      }
      const x=s.expression;
      if(x?.type==='AssignmentExpression'&&x.right.callee&&method(x.right)==='document.createElement'){
        element=x.left.name;tag=expr(x.right.arguments[0],ctx);
      }else if(x?.type==='AssignmentExpression'&&prop(x.left)==='className'&&x.left.object.name===element){
        cls=expr(x.right,ctx);
      }else if(x?.type==='CallExpression'&&prop(x.callee)==='append'&&prop(x.callee.object)==='page'&&x.callee.object.object.name===shell&&x.arguments[0].name===element){
        initial.child=obj({tag,attrs:obj({class:cls})});ctx.set(element,true);mounted=true;
      }else if(x?.type==='CallExpression'&&x.callee.object?.name===shell&&prop(x.callee)==='signIn'){
        initial.invoke='signIn';
      }else if(mounted&&x?.type==='CallExpression'&&defs.has(x.callee.name)){
        // A synchronous changed() during mount is queued until its target
        // exists. It performs this initial draw using the last supplied state.
        if(!events.has('changed')||x.arguments.length!==1)fail(x);
      }else fail(s);
    }
    if(!initial||!events.size)fail(syntax);
    embody('shell',obj(initial));
    for(const [name,value] of ctx)if(!name.includes(':'))active.state[name]=value;
  });
  scenario('callback',()=>{
   for(const [event,fn] of events){
    mark(fn,'callback');
    const ctx=new Map([...global.keys()].map(k=>[k,path('state.'+k)]));
    fn.params.forEach(p=>bind(p,path('event.value'),ctx));
    guarded(eq(path('event.kind'),event),()=>{
      if(fn.body.type==='BlockStatement')block(fn.body.body,ctx);
      else block([{type:'ExpressionStatement',loc:fn.body.loc,expression:fn.body}],ctx);
    });
   }
  });
  return {n,sources,app,trace,holes:[],original:{kind:'script',async:true,call:'start',out:{}}};
 };
}
