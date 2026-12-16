// Keep the old declaration reproducible. Only splice in operations when
// their portable grammar and their concrete scope have both been bound.
export async function repairController(amend, fragment) {
  const before=(anchor,code)=>amend(anchor,code+'\n'+anchor);
  before('  const bindings = [];',`  const qualified = module && n >= 39 && spec.scope && spec.grammar;
  const classes = new Set();`);
  before("    } else if (item.type === 'ImportDeclaration' && item.specifiers.length) {",`    } else if (qualified && item.type==='ImportDeclaration' && !item.specifiers.length) {
      const target=request.tree(request.path,item.source.value);
      if (!target?.syntax || !target.digest || !spec.effects.includes('deferred')) return;
      bindings.push({path:target.path,digest:target.digest,local:'side:'+target.path,sideEffect:true});`);
  before("    if (item.type === 'FunctionDeclaration') definitions.set",`    if (qualified && item.type === 'ClassDeclaration') {
      classes.add(item.id.name);
      shared.add(item.id.name);
    }`);
  before("      if (d?.type === 'FunctionDeclaration') exported.push",
    "      if (qualified && d?.type === 'ClassDeclaration') exported.push([d.id.name,d.id.name,d]);");
  amend('if (f.generator || !module', 'if (f.generator && (!qualified || f.async) || !module');
  before('    function local(x, label) {',await fragment('effects.js'));
  amend('controller: { bindings, entries, shared:', 'controller: { ...(qualified ? {probes:spec.probes} : {}), bindings, entries, shared:');
  amend('    function local(x, label) {',`    function local(x, label) {
      // An inline rejection handler only builds the reason. Its caller
      // must still observe the rejection after the cleanup or formatting.
      const body=x.body?.body;
      if (qualified && Array.isArray(body) && !x.async && !x.generator && !x.loop &&
          ['ArrowFunctionExpression','FunctionExpression'].includes(x.type) &&
          body.at(-1)?.type==='ThrowStatement' && body.slice(0,-1).every(y=>y.type==='ExpressionStatement')) {
        const last=body.at(-1);
        const build={...x,body:{...x.body,body:[...body.slice(0,-1),{...last,type:'ReturnStatement'}]}};
        return effect(x,'reject-with',local(build,(label || 'callback')+'-reason'));
      }`);
  before("      if (name === 'undefined') return absent;",`      if (qualified && f.type==='FunctionExpression' && f.id?.name===name && !frame.has(name)) return effect(x,'self');
      if (qualified && name==='arguments' && f.type==='FunctionExpression' && !frame.has(name)) return effect(x,'parameters');`);
  before('      if (newObject && !imports.has(simple)',`      if (qualified && !chain && !x.optional) {
        const result = scopedCall(x,c,simple,newObject);
        if (result) return result;
      }`);
  before('      if (fn(x)) return local(x, hint);',`      if (qualified) {
        const result = scopedValue(x);
        if (result) return result;
      }`);
  before("          if (module && typeof name === 'string' && (spec.unsafe ?? []).includes(name)) missing(x);",`          if (qualified && typeof name==='string') {
            if (name==='srcdoc') return isolated(x,receiver);
            if (name==='innerHTML' && mount?.write!==x && rendered(x)) return effect(x,'markup',receiver,valueOf(x.right));
            if (dotted(left)==='globalThis.fetch' && x.right.type==='ArrowFunctionExpression' && x.right.async &&
                syntax.body.some(s=>s.declarations?.some(d=>d.init?.value===spec.scope.cache)))
              return effect(x,'wrap-fetch',valueOf(x.right));
          }`);
  before("        case 'BlockStatement': block(x.body); break;",`        case 'ClassDeclaration': return defineClass(x);
        case 'BlockStatement':
          if (qualified && f===owner && x.body.some(child=>child.type==='FunctionDeclaration')) {
            if (!spec.effects.includes('scope')) missing(x);
            const scoped={...x,type:'ArrowFunctionExpression',async:reachOf(x).waits,params:[],body:x};
            const call={...x,type:'CallExpression',callee:scoped,arguments:[]};
            return valueOf(scoped.async ? {...x,type:'AwaitExpression',argument:call} : call);
          }
          block(x.body); break;`);
  // Remove the original case after inserting both scoped forms.
  amend('          block(x.body); break;\n        case \'BlockStatement\': block(x.body); break;', '          block(x.body); break;');
  amend("if (fn(node)) visit(node, leaf => { if (leaf.type === 'Identifier' && counters.has(leaf.name))",
    "if (fn(node) && !inlineCallback(part,node)) visit(node, leaf => { if (leaf.type === 'Identifier' && counters.has(leaf.name))");
  amend("params, loop: true, loc: x.loc,", "params, loop: true, generator: !!f.generator && reachOf(x).yields, loc: x.loc,");
  before("        if (y.type === 'ReturnStatement') found.returns = true;", "        if (y.type === 'YieldExpression') found.yields = true;");
  before("      ...(f.params.at(-1)?.type === 'RestElement' ? { rest: true } : {}) };", "      ...(f.generator ? {generator:true} : {}), ...(f.receiver ? {receiver:true} : {}),");
}

// A reference in a conditional arm is deferred until the arm runs. Do
// not treat a callback handed to an arbitrary method as a guard. For an
// eager registry allow only a measured, hoisted function, never a const.
export function guardCycles(code) {
  return code.replace('  const index =',`  const spec=shared.mapping.writes.rules.find(r=>r.id==='module-bindings').revisions.at(-1).sej.$module.controller;
  const enabled=revision>=39 && spec.effects?.includes('deferred');
  const index =`)
    .replace('const scan = (x, parent) => {','const scan = (x, parent, guard=false) => {')
    .replace('scan(entry, parent)','scan(entry, parent, guard)')
    .replace('refs.add(x.name);',`(!guard || !deferred) && refs.add(x.name);`)
    .replace('scan(y, x);',`scan(y, x, guard || enabled && spec.grammar.deferred.includes(x.type) &&
          (k==='consequent' || k==='alternate' || k==='right'));`)
    .replace('      scan(body);','')
    .replace('      for (const ref of refs) if ((!deferred && aliases.has(ref)) || follows(at, ref)) { blocked = true; break; }',`      scan(body);
      for (const ref of refs) {
        if (!deferred && aliases.has(ref)) {
          const [to,remote]=aliases.get(ref), target=inspect(to);
          if (enabled && body?.type==='ObjectExpression' &&
              body.properties.every(p=>p.type==='Property' && !p.computed && p.value.type==='Identifier') &&
              target.bodies.get(target.surface.get(remote))?.type==='FunctionDeclaration') continue;
          blocked=true;
          break;
        }
        if (follows(at,ref)) { blocked=true; break; }
      }`);
}
