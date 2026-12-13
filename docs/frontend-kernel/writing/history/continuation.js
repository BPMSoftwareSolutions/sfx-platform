// The reader turns each await into a continuation with its own event. The
// fields of a suspended call come back on the event. Shared variables are
// read again at delivery, so the source's stale-response guards still apply.
{
  const previous = globalThis.lower;
  globalThis.lower = function pageEntry(input) {
    const { syntax, mapping, file, revision: n } = input;
    const r = mapping.writes.boundary.continuation;
    const top = syntax.body, last = top.at(-1)?.expression;
    if (!(n >= r.since) || last?.type !== 'AwaitExpression' || !last.argument.callee?.name)
      return previous(input);
    const fail = x => { throw Error('Unsupported '+x?.type+' line '+x?.loc?.start.line); };
    const id = file.split('/').pop().replace(/\.js$/,'');
    const defs=new Map(), shared=new Set(), globals=new Map(), imports=new Set();
    const app={ state:{}, views:[], ports:{} }, sources={}, trace={};
    const join=items=>({op:'join',value:array(items),separator:''}), array=items=>({op:'array',items});
    const obj=fields=>({op:'object',fields}), path=(path,from='input')=>({op:'path',path,from});
    const test=(when,yes,no)=>({op:'if',when,then:yes,else:no});
    const type=value=>({op:'type',value}), eq=(left,right)=>({op:'equals',left,right});
    const get=(value,path)=>({op:'lookup',value,path});
    const not=v=>test(v,false,true), and=(a,b)=>test(a,b,false);
    const prop=x=>x?.computed?undefined:x?.property?.name;
    const callee=x=>x?.callee?.name??(x?.callee?.object?.name+'.'+prop(x?.callee));
    const field=(x,i=0)=>x?.arguments?.[i];
    const asBody=x=>x.type==='BlockStatement'?x.body:[x];
    const env=()=>new Map([...globals,...Array.from(shared,k=>[k,path('state.'+k)])]);
    let active, count=0;
    function mark(x,rule=x.type) {
      active.trace.push({by:['Identifier','Literal'].includes(x.type)?'plain':'rule',rule,form:x.type,n,line:x.loc.start.line,at:active.port});
    }
    function scenario(port,build) {
      const last=active, source=id+'-'+port;
      active={port,steps:[],trace:[],guard:true,state:{}};
      app.ports[port]={says:port,source,given:obj({state:path('','state'),event:path('','event')}),commit:'',answer:'state'};
      build();
      const {steps,state}=active;
      steps.push({name:'answer',expression:obj({state:obj(state)})});
      sources[source]={id:source,intent:'Handle '+port+' in '+id+'.',given:[{name:'state',type:'object'},{name:'event',type:'object'}],
        steps,outcomes:[{id:'DONE',classification:'success',when:true}]};
      trace[source]=active.trace;active=last;
    }
    function emit(provider,fields) {
      const name=provider+(active.steps.length+1);
      active.steps.push({name,provider,expression:obj(fields),...(active.guard===true?{}:{when:test(active.guard,true,false)})});
      return path(name);
    }
    function write(name,value,scope) {
      if(!shared.has(name))return scope.set(name,value);
      const old=active.state[name]??path('state.'+name);
      active.state[name]=active.guard===true?value:test(active.guard,value,old);
      scope.set(name,active.state[name]);
    }
    function expr(x,scope) {
      if(!x)fail(x);
      mark(x,r.operators[x.operator]??x.type);
      const read=y=>expr(y,scope);
      switch(x.type){
        case 'Identifier': if(!scope.has(x.name))fail(x);return scope.get(x.name)?.url??scope.get(x.name);
        case 'Literal': if(x.regex||x.bigint)fail(x);return x.value;
        case 'ChainExpression': return read(x.expression);
        case 'TemplateLiteral': return join(x.quasis.flatMap((q,i)=>[q.value.cooked,...(x.expressions[i]?[read(x.expressions[i])]:[])]));
        case 'ObjectExpression': return obj(Object.fromEntries(x.properties.map(p=>[p.key.name,read(p.value)])));
        case 'ArrayExpression': return array(x.elements.map(read));
        case 'UnaryExpression': if(x.operator==='typeof')return type(read(x.argument));if(x.operator==='!')return not(condition(x.argument,scope));fail(x);break;
        case 'LogicalExpression':case 'BinaryExpression': {
          const a=read(x.left),b=read(x.right);
          switch(r.operators[x.operator]){
            case 'same':return eq(a,b);
            case 'different':return not(eq(a,b));
            case 'both':return and(a,b);
            case 'either':return test(a,a,b);
            case 'default':return test(eq(type(a),'null'),b,a);
            default:fail(x);
          }
          break;
        }
        case 'ConditionalExpression':return test(read(x.test),read(x.consequent),read(x.alternate));
        case 'UpdateExpression': {
          if(!x.prefix||x.operator!=='++'||!shared.has(x.argument.name))fail(x);
          const v={op:'add',left:read(x.argument),right:1};write(x.argument.name,v,scope);return v;
        }
        case 'MemberExpression': {
          if(x.object.name==='location'&&prop(x)==='pathname')return get(emit('address',{read:true}),prop(x));
          const a=read(x.object);
          if(!prop(x))fail(x);
          return get(a,prop(x));
        }
        case 'NewExpression':if(callee(x)==='URLSearchParams')return {query:read(field(x))};fail(x);break;
        case 'CallExpression':{
          const key=callee(x),a=field(x);
          if(key==='document.getElementById')return {element:obj({id:read(a)})};
          if(key==='document.createElement')return {view:{tag:read(a),attrs:{}}};
          if(key==='Array.isArray')return eq(type(read(a)),'array');
          if(key==='String')return {op:'to-text',value:read(a)};
          if(prop(x.callee)==='replace'&&a.regex&&!a.regex.flags)return {op:'replace',pattern:a.regex.pattern,value:read(x.callee.object),with:read(field(x,1))};
          if(key===r.filter&&imports.has(key))return {url:read(a)};
          if(defs.has(key)) {
            const fn=defs.get(key),inner=env();
            fn.params.forEach((p,i)=>inner.set(p.name,field(x,i)?read(field(x,i)):null));
            return block(fn.body.body,inner,true);
          }
          if(prop(x.callee)==='flatMap'){
            const name='item'+(++count),inner=new Map(scope);
            inner.set(a.params[0].name,path('',name));
            const list=block(a.body.body,inner,true);
            return {op:'flat-map',from:read(x.callee.object),as:name,value:list};
          }
          fail(x);break;
        }
        default:fail(x);
      }
    }
    const render=v=>v?.view?obj({tag:v.view.tag,attrs:obj(v.view.attrs),...(v.view.text!==undefined?{text:v.view.text}:{})}):v;
    function condition(x,scope){
      const v=expr(x,scope);
      if(v?.element)return get(emit('embody',{action:'exists',target:v.element}),'value');
      if(v?.url)return v.url;
      return v;
    }
    function nodeAssignment(x,scope) {
      const member=x.left, attr=prop(member);
      if(x.operator!=='=')fail(x);
      const value=expr(x.right,scope);
      if(member.name)return write(member.name,value,scope);
      const data=prop(member.object)==='dataset';
      const v=expr(data?member.object.object:member.object,scope);
      if(!v.view)fail(x);
      if(attr==='textContent')v.view.text=value;
      else if(data){
        const name='data-'+attr;
        v.view.attrs[name]=test(active.guard,value,null);
      }else if(attr==='className')v.view.attrs.class=value;
      else if(attr==='href'&&scope.get(x.right.name)?.url)v.view.attrs.href=value;
      else fail(x);
    }
    function split(x,kind,fields,scope,rest,receive) {
      const port='after-'+kind+'-'+(++count), keep={},inner=env();
      for(const [k,v] of scope)if(!globals.has(k)&&!shared.has(k)&&!v?.query&&!v?.runtime&&v!==undefined){
        // Only re-enter with the locals the remainder still needs.
        function mentions(node) {
          if(!node||typeof node!=='object')return false;
          if(node.type==='Identifier')return node.name===k;
          return Object.keys(node).some(key=>key!=='loc'&&mentions(node[key]));
        }
        if(mentions(rest)){keep[k]=v;inner.set(k,path('event.local.'+k));}
      }
      emit(kind,{...fields,reply:port,local:obj(keep)});
      scenario(port,()=>{mark(x,'resume');receive(inner);block(rest,inner)});
    }
    function block(stmts,scope,pure=false){
      for(const [i,s] of stmts.entries()){
        const rest=stmts.slice(i+1),read=x=>expr(x,scope);
        mark(s);
        if(s.type==='ReturnStatement'){
          if(!pure){if(s.argument)fail(s);active.guard=false;return;}
          if(s.argument?.type==='ArrayExpression')return array(s.argument.elements.map(x=>render(read(x))));
          return render(read(s.argument));
        }
        if(s.type==='VariableDeclaration'){
          for(const d of s.declarations) {
            if(d.id.type!=='Identifier')fail(d);
            const x=d.init;
            if(x?.type==='AwaitExpression'&&callee(x.argument)===r.runtime&&imports.has(r.runtime)){
              const args=field(x.argument).properties, fields=Object.fromEntries(args.map(p=>[p.key.name,read(p.value)]));
              scope.set(d.id.name,{runtime:{target:fields.root.element,document:fields.document}});
            }else scope.set(d.id.name,x?read(x):undefined);
          }
          continue;
        }
        if(s.type==='IfStatement'){
          const old=active.guard,c=condition(s.test,scope);
          if(s.consequent.type==='ReturnStatement'&&pure) {
            if(s.alternate)fail(s);
            return test(c,block([s.consequent],new Map(scope),true),block(rest,new Map(scope),true));
          }
          active.guard=and(old,c);
          block(asBody(s.consequent),new Map(scope),pure);
          const stop=active.guard===false;
          if(s.alternate){
            active.guard=and(old,not(c));block(asBody(s.alternate),new Map(scope),pure);
          }
          active.guard=stop?and(old,not(c)):old;
          continue;
        }
        if(s.type==='TryStatement') {
          const assign=s.block.body[0]?.expression,call=assign?.right?.argument;
          if(s.block.body.length!==1||!assign.left.name||callee(call)!==r.read||!imports.has(r.read)||s.finalizer)fail(s);
          const arg=field(call),operation=arg.quasis[0].value.cooked.replace(/\?$/,'');
          if(operation!==r.operation||arg.expressions.length!==1||arg.quasis[1].value.cooked!=='')fail(s);
          const query=read(arg.expressions[0]).query;
          if(!query)fail(s);
          return split(s,'exchange',{operation,path:query},scope,[s.handler.body,...rest],inner=>{
            inner.set(assign.left.name,path('event.response'));
          });
        }
        if(s.type==='BlockStatement'){
          const old=active.guard;
          active.guard=and(old,not(path('event.response.status')));
          block(s.body,new Map(scope));active.guard=and(old,not(not(path('event.response.status'))));
          continue;
        }
        if(s.type!=='ExpressionStatement')fail(s);
        const x=s.expression;
        if(x.type==='AssignmentExpression'){nodeAssignment(x,scope);continue;}
        if(x.type==='AwaitExpression'&&prop(x.argument.callee)===r.render){
          const runtime=read(x.argument.callee.object).runtime;
          if(!runtime||x.argument.arguments.length)fail(s);
          return split(x,'embody',{action:'render',target:runtime.target,value:runtime.document},scope,rest,()=>{});
        }
        if(x.type!=='CallExpression')fail(x);
        const name=prop(x.callee);
        if(name==='set'){
          const q=read(x.callee.object),key=read(field(x));
          if(!q.query||typeof key!=='string')fail(x);
          q.query=test(active.guard,{op:'merge',values:[q.query,obj({[key]:read(field(x,1))})]},q.query);
        }else if(['replaceChildren','prepend'].includes(name)){
          const target=read(x.callee.object).element;
          const values=x.arguments;
          const value=values[0]?.type==='SpreadElement'?read(values[0].argument):array(values.map(a=>render(read(a))));
          emit('embody',{action:name,target,value});
        }else if(defs.has(callee(x))){
          const f=defs.get(callee(x)),inner=env(),old=active.guard;
          f.params.forEach((p,i)=>inner.set(p.name,read(field(x,i))));
          block(f.body.body,inner);active.guard=old;
        }else fail(x);
      }
    }
    const start=last.argument.callee.name;
    scenario('start',()=>{
      for(const item of top.slice(0,-1)){
        mark(item);
        if(item.type==='ImportDeclaration'){
          for(const s of item.specifiers){
            if(s.local.name!==s.imported?.name||r.imports[s.local.name]!==item.source.value)fail(item);
            imports.add(s.local.name);
          }
        }else if(item.type==='FunctionDeclaration')defs.set(item.id.name,item);
        else if(item.type==='VariableDeclaration'){
          for(const d of item.declarations){
            const value=expr(d.init,globals);
            if(item.kind==='const')globals.set(d.id.name,value);
            else {app.state[d.id.name]=value;shared.add(d.id.name);}
          }
        }else if(item.type==='ExpressionStatement'){
          const x=item.expression,key=callee(x);
          if(key==='window.addEventListener'&&field(x,1)?.body?.body?.[0]?.expression?.argument?.callee?.name===start){
            emit('embody',{action:'listen',target:obj({window:true}),name:expr(field(x),globals),port:start});
          }else if(key===r.mount&&imports.has(key)&&x.arguments.length===0)emit('embody',{action:'mount',target:obj({window:true}),name:key});
          else fail(item);
        }else fail(item);
      }
      if(!defs.has(start)||defs.get(start).params.length)fail(last);
      app.ports.start.raises='raises';
    });
    sources[id+'-start'].steps.at(-1).expression.fields.raises=array([obj({port:start})]);
    scenario(start,()=>block(defs.get(start).body.body,env()));
    return {n,app,original:{kind:'script',call:'start',async:true,out:{}},sources,trace,holes:[]};
  };
}
