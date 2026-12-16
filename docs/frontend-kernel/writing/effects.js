// These are compiler operations inside a single measured port. Names for
// resources are supplied by the catalogue, never by the draft or a lesson.
function effect(x,name,...items) {
  if (!qualified || !spec.effects.includes(name)) missing(x);
  return send(x,'effect',{name,args:array(items.map(item=>object({item})))});
}
function inlineCallback(part,node) {
  if (!qualified || node.async || node.generator) return false;
  let found=false;
  visit(part,y=>{
    if (y.type==='CallExpression' && y.callee.type==='MemberExpression' && !y.callee.computed &&
        spec.grammar.synchronous.includes(y.callee.property.name) && y.arguments[0]===node) found=true;
  });
  return found;
}
function defineClass(x) {
  if (!qualified || x.superClass || !classes.has(x.id.name) || f!==owner) missing(x);
  const items=[];
  for (const method of x.body.body) {
    if (method.computed || method.static || method.key?.type!=='Identifier' ||
        !spec.grammar.methods.includes(method.kind)) missing(method);
    const key=method.kind==='constructor' ? '' : validKey(method,method.key.name);
    items.push(key,local({...method.value,receiver:true},x.id.name+'-'+(key || 'initialize')));
  }
  return assignName(x.id,effect(x,'define-class',x.id.name,...items),true);
}
function constant(name) {
  if (!name) return;
  const rows=owner.body.body.filter(y=>y.type==='VariableDeclaration' && y.kind==='const')
    .flatMap(y=>y.declarations).filter(y=>y.id.name===name);
  if (rows.length===1) return rows[0].init;
}
function scopedCall(x,c,simple,construct) {
  const [root,op]=simple.split('.'), args=x.arguments;
  if (frame.has(root) || shared.has(root) || imports.has(root) || top.has(root)) return;
  if (dotted(c)==='Uint8Array.prototype.set.call' && args.length===2)
    return effect(x,'copy',valueOf(args[0]),valueOf(args[1]));
  if (simple==='Reflect.get' && args.length===2) return effect(x,'reflect',valueOf(args[0]),valueOf(args[1]));
  if (construct && ['WebAssembly.Module','WebAssembly.Instance'].includes(simple) ||
      !construct && ['WebAssembly.instantiateStreaming','WebAssembly.instantiate'].includes(simple))
    return effect(x,'binary',op,...args.map(arg=>valueOf(arg)));
  if (construct) return;
  if (['console.warn','console.error'].includes(simple))
    return effect(x,'diagnostic',op,...args.map(arg=>valueOf(arg)));
  if (simple==='document.execCommand') {
    if (!args.length || args.length>3 || args[0].type==='Literal' && !spec.grammar.edits.includes(args[0].value)) missing(x);
    return effect(x,'edit',...args.map(arg=>valueOf(arg)));
  }
  const k=args[0], init=constant(k?.name) ?? k;
  if (root==='caches' && ['open','delete'].includes(op) && args.length===1 && init?.value===spec.scope.cache)
    return effect(x,'cache',op,valueOf(k));
  if (!['localStorage','sessionStorage'].includes(root) || !spec.grammar.storage.includes(op) ||
      args.length!==(op==='setItem'?2:1)) return;
  const key=k.type==='CallExpression' ? constant(k.callee.name)?.body : init;
  if (spec.scope[root].includes(key?.value) || root==='localStorage' && key?.type==='TemplateLiteral' &&
      spec.scope.prefixes.includes(key.quasis[0].value.cooked))
    return effect(x,'preference',root,op,...args.map(arg=>valueOf(arg)));
}
function scopedValue(x) {
  if (x.type==='ThisExpression') {
    if (f.receiver) return effect(x,'receiver');
    if (f.type==='FunctionDeclaration' && f.body.body.some(y=>y.type==='TryStatement' &&
        y.block.body.some(z=>z.argument?.callee?.property?.name==='apply' && z.argument.arguments[0]===x))) return absent;
    missing(x);
  }
  if (x.type==='YieldExpression') {
    if (!f.generator) missing(x);
    return effect(x,x.delegate?'delegate':'yield',valueOf(x.argument));
  }
  if (x.type==='UnaryExpression' && x.operator==='typeof' && dotted(x.argument)==='caches')
    return effect(x,'cache','typeof');
  if (x.type==='MemberExpression') {
    const path=dotted(x);
    if (path==='NodeFilter.SHOW_TEXT') return effect(x,'show-text');
    if (path==='Symbol.dispose') return effect(x,'dispose','available');
    if (path==='WebAssembly.instantiateStreaming') return effect(x,'binary','available');
  }
  if (x.type==='BinaryExpression') {
    const {left,right,operator}=x;
    if (operator==='===' && [left,right].every(y=>y.type==='MemberExpression' && !y.computed && y.property.name==='constructor'))
      return effect(x,'same-type',valueOf(left.object),valueOf(right.object));
    if (operator==='===' && dotted(right)==='Object.prototype' && dotted(left.callee)==='Object.getPrototypeOf' && left.arguments.length===1)
      return effect(x,'plain',valueOf(left.arguments[0]));
    if (operator==='instanceof' && ['WebAssembly.Instance','WebAssembly.Module'].includes(dotted(right)))
      return effect(x,'binary','is-'+right.property.name,valueOf(left));
  }
  if (x.type==='ObjectExpression' && x.properties.some(y=>!y.computed && y.key?.name==='__proto__')) {
    const [first,...rest]=x.properties;
    if (first.key?.name!=='__proto__' || first.value?.type!=='Literal' || first.value.value!==null ||
        rest.some(p=>p.kind!=='init' || p.computed)) missing(x);
    return effect(x,'dictionary',valueOf({...x,properties:rest}));
  }
  if (x.type==='AssignmentExpression' && x.operator==='=' && x.left.computed &&
      dotted(x.left.property)==='Symbol.dispose' && x.left.object?.property?.name==='prototype' &&
      classes.has(x.left.object.object?.name) && dotted(x.right.object)===dotted(x.left.object) && !x.right.computed)
    return effect(x,'dispose','alias',readName(x.left.object.object),validKey(x,x.right.property.name));
}
function isolated(x,receiver) {
  const {path,verify,prefix}=spec.scope.frame, {left,right,operator}=x.right;
  const target=right?.object?.name;
  if (operator!=='+' || left?.value!==prefix || !target || right.computed || right.property.name!=='html' ||
      !f.body.body?.some(s=>{
        const y=s.expression, call=y?.right?.argument, link=imports.get(call?.callee?.name);
        return s.end<x.start && y?.operator==='=' && y.left.name===target && y.right.type==='AwaitExpression' &&
          link?.name===verify && link.path===path && call.arguments[0]?.name===target;
      })) missing(x);
  return effect(x,'frame',receiver,valueOf(right.object));
}
function rendered(x) {
  const value=x.right, name=x.left.object.name;
  if (value.type==='TemplateLiteral' && value.expressions.length && value.expressions.every(y=>y.callee?.property?.name==='replace')) return true;
  if (value.type==='CallExpression' && (imports.has(dotted(value.callee)) ||
      f.params.some(p=>p.name && p.name===value.callee.name))) return true;
  if (value.type!=='Identifier' || !name) return false;
  let accepted=false;
  visit(f.body,y=>{
    if (y.type!=='VariableDeclarator' || y.end>x.start) return;
    if (y.id.name===name && dotted(y.init?.callee)==='document.createElement' && y.init.arguments[0]?.value==='template' ||
        y.id.name===value.name && y.init?.type==='ConditionalExpression' && imports.has(dotted(y.init.alternate.callee))) accepted=true;
  });
  return accepted;
}
