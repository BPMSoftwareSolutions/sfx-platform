  // Revision 41. A digest the one SEJ engine takes is read onto the kernel's own operators. A call of canonical(x) imported
  // from the engine's sej/js/declaration.js writes json-canonical, and sha256(t) writes "sha256:" joined to the sha256
  // operator, which answers the digest's hex; sha256(t).slice(7) is that operator alone. Only the names the revision lists, only from the module it names and only
  // where nothing in the file declares the same name; such an import is then no effect of the module, and a call with
  // anything but one plain argument is still a hole. And an object whose members a list names, Object.fromEntries over a map to
  // [key, value] pairs, is the kernel's object-from-entries.
  const engine = binding.engine, engineRead = read, engineCalls = new Map();
  if (engine) {
    const declared = new Set();
    const declare = p => {
      if (!p) return;
      if (p.type === 'Identifier') declared.add(p.name);
      else if (p.type === 'AssignmentPattern') declare(p.left);
      else if (p.type === 'RestElement') declare(p.argument);
      else if (p.type === 'ArrayPattern') p.elements.forEach(declare);
      else if (p.type === 'ObjectPattern') p.properties.forEach(q => declare(q.type === 'RestElement' ? q.argument : q.value));
    };
    visit(syntax, x => {
      if (x.type === 'VariableDeclarator') declare(x.id);
      if (x.type === 'FunctionDeclaration' || x.type === 'ClassDeclaration') declare(x.id);
      if (fn(x)) x.params.forEach(declare);
      if (x.type === 'CatchClause') declare(x.param);
    });
    for (const item of syntax.body) {
      if (item.type !== 'ImportDeclaration' || !engine.modules.some(m => String(item.source.value).endsWith('/' + m))) continue;
      for (const spec of item.specifiers) {
        const name = spec.type === 'ImportSpecifier' ? spec.imported.name ?? spec.imported.value : null;
        if (name && Object.hasOwn(engine.calls, name) && !declared.has(spec.local.name)) engineCalls.set(spec.local.name, { spec, ...engine.calls[name] });
      }
    }
    if (engineCalls.size) {
      const held = new Set([...engineCalls.values()].map(c => c.spec)), push = effects.push;
      effects.push = (...items) => push.apply(effects, items.filter(x => !held.has(x)));
    }
  }
  const engineCall = x => x?.type === 'CallExpression' && x.callee.type === 'Identifier' && engineCalls.has(x.callee.name) &&
    x.arguments.length === 1 && x.arguments[0].type !== 'SpreadElement';
  // The prefix sliced off again, sha256(t).slice(7), is the operator alone: the hex it answers.
  const engineBare = x => x?.type === 'CallExpression' && x.callee.type === 'MemberExpression' && !x.callee.computed && !x.callee.optional &&
    x.callee.property.type === 'Identifier' && x.callee.property.name === 'slice' && engineCall(x.callee.object) &&
    typeof engineCalls.get(x.callee.object.callee.name).prefix === 'string' && x.arguments.length === 1 &&
    x.arguments[0].type === 'Literal' && x.arguments[0].value === engineCalls.get(x.callee.object.callee.name).prefix.length;
  // An object whose members a list names, Object.fromEntries(xs.map((x) => [key, value])), is the kernel's object-from-entries over
  // { key, value } for each: the key as written, which the operator refuses unless it is text (where JavaScript would coerce it).
  const enginePairs = x => !!engine?.pairs && x?.type === 'CallExpression' && x.callee.type === 'MemberExpression' && !x.callee.computed &&
    x.callee.object.type === 'Identifier' && x.callee.object.name === 'Object' && x.callee.property.name === 'fromEntries' && x.arguments.length === 1 &&
    (a => a.type === 'CallExpression' && a.callee.type === 'MemberExpression' && !a.callee.computed && !a.callee.optional && a.callee.property.name === 'map' &&
      a.arguments.length === 1 && fn(a.arguments[0]) && a.arguments[0].params.length === 1 && a.arguments[0].body.type === 'ArrayExpression' &&
      a.arguments[0].body.elements.length === 2 && a.arguments[0].body.elements.every(e => e && e.type !== 'SpreadElement'))(x.arguments[0]);
  const enginePairMap = a => {
    const arrow = a.arguments[0], [key, value] = arrow.body.elements;
    const member = (name, v) => ({ type: 'Property', start: v.start, end: v.end, loc: v.loc, kind: 'init', method: false, shorthand: false, computed: false,
      key: { type: 'Identifier', name, start: v.start, end: v.start, loc: v.loc }, value: v });
    const body = { type: 'ObjectExpression', start: arrow.body.start, end: arrow.body.end, loc: arrow.body.loc, properties: [member('key', key), member('value', value)] };
    return { ...a, arguments: [{ ...arrow, body, expression: true }] };
  };
  function engineInspect(x, inspect) {
    if (enginePairs(x)) { inspect(enginePairMap(x.arguments[0])); return true; }
    if (engineBare(x)) { inspect(x.callee.object.arguments[0]); return true; }
    if (!engineCall(x)) return false;
    inspect(x.arguments[0]);
    return true;
  }
  read = function engineCallRead(s, x) {
    if (enginePairs(x) && !lookup(s.env, 'Object')) {
      mark(s, x, rule, 'op:object-from-entries');
      return scalar({ op: 'object-from-entries', value: expression(s, enginePairMap(x.arguments[0])) });
    }
    if (engineBare(x) && !lookup(s.env, x.callee.object.callee.name)) {
      const call = engineCalls.get(x.callee.object.callee.name);
      mark(s, x, rule, 'op:' + call.op);
      return scalar({ op: call.op, value: expression(s, x.callee.object.arguments[0]) });
    }
    if (!engineCall(x) || lookup(s.env, x.callee.name)) return engineRead(s, x);
    const call = engineCalls.get(x.callee.name), written = { op: call.op, value: expression(s, x.arguments[0]) };
    mark(s, x, rule, 'op:' + call.op);
    return scalar(call.prefix ? { op: 'join', separator: '', value: array([call.prefix, written]) } : written);
  };
