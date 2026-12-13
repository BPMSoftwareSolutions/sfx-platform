  const projections = binding.projections;
  const scanRead = read, scanBind = bind, scanStatement = statement;
  const scanFinish = finish;
  // Only a direct path to a positional argument can preserve its identity.
  // Carry the selected index through the same branches as the value. An
  // equal freshly constructed object never counts as the caller's object.
  finish = function finishProjection(s, port, answer, inputs, intent) {
    const entry = construct.find(c => c.port === port);
    if (entry?.type === 'function') {
      function argument(value) {
        if (value?.op === 'if') return choose(value.when, argument(value.then), argument(value.else));
        if (value?.op !== 'path' || value.from) return null;
        const i = inputs.indexOf(value.path);
        return i < 0 ? null : i;
      }
      const returned = argument(answer.fields.value);
      if (returned !== null) {
        entry.returnArgument = true;
        answer = object({ ...answer.fields, argument: returned });
        mark(s, syntax, rule, 'return:argument');
      }
    }
    return scanFinish(s, port, answer, inputs, intent);
  };
  const restNames = new WeakMap(), orderedKeys = new WeakMap();
  // Use the client's own default collation for a direct property comparison.
  // A numeric primary key sorts last, preserving the order within ties.
  function keyOrder(x) {
    const [f] = x.arguments;
    if (x.arguments.length !== 1 || !fn(f) || f.params.length !== 2 || f.params.some(p => !p.name)) return;
    const [a, b] = f.params.map(p => p.name);
    const chain = f.body.operator === '||', order = chain ? f.body.right : f.body;
    if (methodOf(order) !== 'localeCompare' || order.arguments.length !== 1) return;
    const left = order.callee.object, right = order.arguments[0];
    const pair = (p, q) => p.type === 'MemberExpression' && !p.computed && q.type === 'MemberExpression' &&
      !q.computed && p.property.name === q.property.name && p.object.name === a && q.object.name === b;
    if (!pair(left, right)) return;
    const keys = [{ name: left.property.name, text: true }];
    if (chain) {
      const diff = f.body.left;
      if (diff.operator !== '-' || !pair(diff.left, diff.right) && !pair(diff.right, diff.left)) return;
      keys.push({ name: diff.left.property.name, reverse: diff.left.object.name === b });
    }
    return keys;
  }
  function projectionsInspect(x, inspect) {
    if (!projections) return false;
    if (x.type === 'ObjectPattern' && x.properties.at(-1)?.type === 'RestElement') {
      const keys = x.properties.slice(0, -1), rest = x.properties.at(-1).argument;
      if (!rest.name || keys.some(p => p.type !== 'Property' || p.computed || !p.value.name)) return false;
      restNames.set(x, { keys, rest });
      return true;
    }
    if (x.type !== 'CallExpression') return false;
    if (methodOf(x) === 'endsWith' && x.arguments.length === 1 && typeof x.arguments[0].value === 'string') {
      inspect(x.callee.object);
      return true;
    }
    if (methodOf(x) !== 'sort') return false;
    const keys = keyOrder(x);
    if (!keys) return false;
    orderedKeys.set(x, keys);
    inspect(x.callee.object);
    return true;
  }
  bind = function projectionBind(s, env, p, v) {
    if (!restNames.has(p)) return scanBind(s, env, p, v);
    const { keys, rest } = restNames.get(p);
    const input = keep(s, 'record', choose(guard(s), emit(s, p, v), object({})))();
    for (const prop of keys) bind(s, env, prop.value, scalar({ op:'member-at', value: input, key:keyOf(prop.key) }));
    const as = fresh('entry'), from = { op: projections.keys, value:input };
    const where = not({ op:'includes', in:literal(keys.map(prop => keyOf(prop.key))), value:path('key',as) });
    mark(s, p, rule, 'op:' + records.entries);
    bind(s, env, rest, scalar({ op:records.entries, value:{op:'filter', as, from, where} }));
  };
  function projectedOrder(s, x) {
    let from = expression(s, x.callee.object);
    for (const {name, text, reverse} of orderedKeys.get(x)) {
      const as = fresh('row');
      from = text ? { op: projections.collation, value: from, key: name } :
        { op: projections.sort, as, from, by: path(name, as), ...(reverse ? { descending:true } : {}) };
      mark(s, x, rule, 'op:' + from.op);
    }
    return scalar(from);
  }
  statement = function projectionStatement(s, x) {
    if (x.type === 'ExpressionStatement' && orderedKeys.has(x.expression)) {
      const target = x.expression.callee.object;
      if (target.name && lists.get(lookup(s.env, target.name))?.has(target.name)) {
        assignLocal(s, target, projectedOrder(s, x.expression).expr, x.expression);
        return;
      }
    }
    return scanStatement(s, x);
  };
  read = function projectionRead(s, x) {
    if (x?.type !== 'CallExpression') return scanRead(s, x);
    if (orderedKeys.has(x)) {
      if (!['ArrayExpression', 'CallExpression'].includes(x.callee.object.type)) return scalar(hole(s, x));
      return projectedOrder(s, x);
    }
    if (methodOf(x) === 'endsWith' && x.arguments.length === 1 && typeof x.arguments[0].value === 'string') {
      const value = expression(s, x.callee.object), suffix = x.arguments[0].value;
      mark(s, x, rule, 'op:slice');
      return scalar(!suffix || equal({ op:'slice', value, from: -suffix.length }, suffix));
    }
    return scanRead(s, x);
  };
