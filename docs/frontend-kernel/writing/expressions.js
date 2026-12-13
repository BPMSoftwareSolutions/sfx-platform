  // Reuse the revisioned expression, scope and fold machinery. These
  // specializations are confined to this one module-writing invocation.
  const baseRead = read, baseStatement = statement, types = new WeakMap();
  const baseEmit = emit;
  emit = (s, node, value) => value == null ? hole(s, node) : baseEmit(s, node, value);
  const kindOf = (s, name) => types.get(lookup(s.env, name))?.get(name);
  function skipRest(block) {
    const body = [];
    for (const [i, x] of block.body.entries()) {
      if (x.type === 'ContinueStatement' && !x.label) break;
      const branch = x.consequent;
      const only = branch?.type === 'BlockStatement' && branch.body.length === 1 ? branch.body[0] : branch;
      if (x.type === 'IfStatement' && !x.alternate && only?.type === 'ContinueStatement' && !only.label) {
        body.push({ ...x, consequent: { ...block, body: [] },
          alternate: skipRest({ ...block, body: block.body.slice(i + 1) }) });
        break;
      }
      body.push(x);
    }
    return { ...block, body };
  }
  statement = function moduleStatement(s, node) {
    if (node.type === 'ReturnStatement' && (node.argument?.type === 'NewExpression' || kindOf(s, node.argument?.name)))
      return hole(s, node);
    if (binding.loops.includes(node.type) && node.body.type === 'BlockStatement') {
      const body = skipRest(node.body);
      if (body.body.length < node.body.body.length) mark(s, node, rule, 'guard:continue');
      return baseStatement(s, { ...node, body });
    }
    const result = baseStatement(s, node);
    if (node.type === 'VariableDeclaration') {
      for (const { id, init } of node.declarations) {
        if (!id.name || init?.type !== 'NewExpression' || !Object.hasOwn(binding.collections, init.callee.name)) continue;
        const scope = s.env.vars;
        if (!types.has(scope)) types.set(scope, new Map());
        types.get(scope).set(id.name, init.callee.name);
      }
    }
    return result;
  };
  function imported(s, node, target, args) {
    // A runs step cannot be hoisted across a branch or into a fold.
    if (s.c.inline || guard(s) !== true || args.length > target.params.length || target.fallible)
      return scalar(hole(s, node));
    const fields = Object.fromEntries(target.params.map((p, i) => [p, expression(s, args[i])]));
    const name = number(s.c, 'invoke');
    s.c.steps.push({ name, runs: target.source, expression: object(fields) });
    mark(s, node, rule, 'runs:' + target.source);
    claim(s.c, name);
    return scalar(path(name + '.value'));
  }
  function replaceQuery(pairs, key, pair) {
    const as = fresh('item'), into = fresh('acc');
    const seen = path('seen', into), items = path('items', into);
    const matches = equal(path('0', as), key);
    const folded = { op: 'fold', from: pairs, as, into, initial: object({ seen: false, items: empty }),
      value: object({ seen: or(seen, matches), items: concat([items,
        choose(matches, choose(seen, empty, array([pair])), array([path('', as)]))]) }) };
    const result = fresh('result');
    return { op: 'let', bindings: { [result]: folded }, value:
      concat([path('items', result), choose(path('seen', result), empty, array([pair]))]) };
  }
  function collection(s, node, receiver, kind, method) {
    const spec = binding.collections[kind];
    if (!spec.methods.includes(method)) return scalar(hole(s, node));
    const args = node.arguments.map(x => expression(s, x)), pairs = expression(s, receiver);
    const query = spec.op === 'query-pairs', set = spec.op === 'unique';
    const key = query ? text(args[0]) : args[0], as = fresh('pair');
    const where = equal(path(set ? '' : '0', as), key);
    mark(s, node, rule, 'collection:' + method);
    switch (method) {
      case 'toString': return scalar({ op: 'query-string', value: pairs });
      case 'has': return scalar({ op: 'some', from: pairs, as, where });
      case 'get': return scalar(member({ op: 'find', from: pairs, as, where }, '1'));
      case 'values': case 'keys': return scalar(set ? pairs :
        { op: 'map', from: pairs, as, value: path(method === 'keys' ? '0' : '1', as) });
      case 'entries': return scalar(pairs);
      case 'add': case 'set': case 'append': {
        const pair = set ? key : array([key, query ? text(args[1]) : args[1]]);
        const appended = concat([pairs, array([pair])]);
        const changed = query ? (method === 'append' ? appended :
          replaceQuery(pairs, key, pair)) : { op: spec.op, value: appended };
        const val = scalar(changed);
        assign(s, receiver, val, node);
        return val;
      }
      default: return scalar(hole(s, node));
    }
  }
  read = function moduleRead(s, x) {
    if (!x) return baseRead(s, x);
    if (x.type === 'Identifier' && imports.get(x.name)?.type === 'value' && !lookup(s.env, x.name))
      return imported(s, x, imports.get(x.name), []);
    if (x.type === 'CallExpression') {
      const c = x.callee, target = imports.get(c.name);
      if (target?.type === 'function' && !lookup(s.env, c.name)) return imported(s, x, target, x.arguments);
      const kind = kindOf(s, c.object?.name);
      if (kind && !c.computed) return collection(s, x, c.object, kind, c.property.name);
    }
    if (x.type === 'NewExpression') {
      const name = x.callee.name;
      if (!Object.hasOwn(binding.collections, name) || x.arguments.length > 1 || lookup(s.env, name))
        return scalar(hole(s, x));
      const op = binding.collections[name].op;
      mark(s, x, rule, 'op:' + op);
      return scalar({ op, value: x.arguments.length ? expression(s, x.arguments[0]) : empty });
    }
    if (x.type === 'MemberExpression') {
      if (x.computed) {
        mark(s, x, rule, 'op:member-at');
        return scalar({ op: 'member-at', value: expression(s, x.object), key: expression(s, x.property) });
      }
      if (x.property.name === 'size' && kindOf(s, x.object.name))
        return scalar({ op: 'length', value: expression(s, x.object) });
    }
    if (x.type === 'ObjectExpression' && x.properties.some(p => p.type === 'SpreadElement')) {
      mark(s, x, rule, 'op:merge');
      return scalar(merge(...x.properties.map(p => p.type === 'SpreadElement'
        ? expression(s, p.argument) : object({ [keyOf(p.key)]: expression(s, p.value) }))));
    }
    if (x.type === 'AssignmentExpression' || x.type === 'UpdateExpression') {
      const target = x.left ?? x.argument;
      if (target.type !== 'Identifier' || lookup(s.env, target.name) === root.vars) return scalar(hole(s, x));
      mark(s, x, rule, 'assign:' + target.name);
    }
    return baseRead(s, x);
  };
