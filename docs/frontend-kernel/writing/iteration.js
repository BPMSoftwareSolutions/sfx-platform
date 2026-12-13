  const iteration = binding.iteration;
  const recordRead = read, recordStatement = statement, recordBind = bind, recordKeep = keep;
  const locals = new WeakMap(), indexed = new WeakMap(), aliased = new WeakSet();
  // Do not turn an update into a copy when a second local sees the same object.
  if (iteration) visit(syntax, block => {
    if (block.type !== 'BlockStatement') return;
    const aliases = new Set();
    visit(block, part => {
      const source = part.type === 'VariableDeclarator' ? part.init :
        part.type === 'AssignmentExpression' ? part.right : null;
      if (source?.type === 'Identifier') aliases.add(source.name);
    });
    for (const part of block.body) if (part.type === 'VariableDeclaration')
      for (const d of part.declarations) if (aliases.has(d.id.name)) aliased.add(d);
  });
  keep = function keepLocal(s, base, value, ordinal) {
    const valid = /^[a-z][a-zA-Z0-9-]*$/.test(base);
    return recordKeep(s, !iteration || valid || s.c.inline ? base : 'local', value, ordinal);
  };
  function inspectIteration(x, inspect) {
    if (!iteration || x.type !== 'CallExpression' || x.arguments.some(a => a.type === 'SpreadElement')) return false;
    const method = methodOf(x), [arg, replacement] = x.arguments;
    if (dotted(x.callee) === 'Date.parse' && x.arguments.length === 1) {
      inspect(arg);
      return true;
    }
    if (method === 'replace' && x.arguments.length === 2 && arg.regex?.flags === '' &&
        typeof replacement.value === 'string' && !replacement.value.includes('$') &&
        /^\^[a-zA-Z0-9:_/-]*\[[a-zA-Z0-9_-]+\]\+[a-zA-Z0-9:_/-]*\$?$/.test(arg.regex.pattern)) {
      textCalls.set(x, { pattern: arg.regex.pattern, all: false });
      inspect(x.callee.object);
      inspect(replacement);
      return true;
    }
    if (method === 'forEach' && x.arguments.length === 1 && arg.type === 'ArrowFunctionExpression' &&
        !arg.async && arg.params.length <= 2 && arg.params.every(p => p.type === 'Identifier')) {
      inspect(x.callee.object);
      inspect(arg.body);
      indexed.set(x, arg);
      return true;
    }
    return false;
  }
  bind = function bindIteration(s, env, p, value) {
    if (p.type !== 'IterationParameters') return recordBind(s, env, p, value);
    const [item, position] = p.params;
    if (item) recordBind(s, env, item, value);
    if (position) recordBind(s, env, position, scalar(path('', value.expr.from + 'Index')));
  };
  function localType(s, key) {
    return locals.get(lookup(s.env, key))?.get(key);
  }
  function freshRecords(init) {
    if (!init || methodOf(init) !== 'map') return false;
    const callback = init.arguments[0];
    if (!fn(callback)) return false;
    const body = callback.body;
    if (body.type === 'ObjectExpression') return true;
    if (body.type !== 'BlockStatement' || body.body.at(-1)?.type !== 'ReturnStatement') return false;
    let fresh = true;
    visit(body, node => {
      if (fn(node)) return false;
      if (node.type === 'ReturnStatement' && node.argument?.type !== 'ObjectExpression') fresh = false;
    });
    return fresh;
  }
  // Only arrays whose elements were locally constructed can be rebuilt this
  // way. Other writes, including writes through arguments, remain holes.
  function updateElements(s, loop, item) {
    const as = fresh('row'), row = path('', as), body = inner(s);
    const env = scope(s.env);
    env.vars.set(item, scalar(row));
    locals.set(env.vars, new Map([[item, 'record']]));
    body.env = env;
    const run = sub => statement(sub, loop.body);
    const { carry } = inspect(body, run);
    if (carry.some(c => c.map !== env.vars || c.key !== item)) return hole(s, loop);
    run(body);
    if (body.frame.live !== true || body.c.raises.length || body.c.throws.length) return hole(s, loop);
    const next = { op: iteration.elements, from: expression(s, loop.right), as,
      value: wrap(body, env.vars.get(item).expr) };
    mark(s, loop, rule, 'op:' + next.op);
    assign(s, loop.right, scalar(keep(s, 'rows', choose(guard(s), next, null))()), loop);
  }
  statement = function iterationStatement(s, x) {
    if (!iteration) return recordStatement(s, x);
    if (x.type === 'ExpressionStatement' && indexed.has(x.expression)) {
      const call = x.expression, f = indexed.get(call);
      const body = f.body.type === 'BlockStatement' ? f.body : { ...x, expression: f.body };
      mark(s, call, rule, 'op:' + iteration.forEach);
      return recordStatement(s, { ...x, type: 'ForOfStatement', right: call.callee.object,
        left: { type: 'IterationParameters', params: f.params }, body });
    }
    if (x.type === 'ForOfStatement' && x.right.type === 'Identifier' && localType(s, x.right.name) === 'list') {
      const item = x.left.declarations?.[0]?.id.name;
      let writes = false;
      if (item) visit(x.body, part => {
        if (part.type === 'AssignmentExpression' && part.left.object?.name === item) writes = true;
      });
      if (writes) return updateElements(s, x, item);
    }
    const result = recordStatement(s, x);
    if (x.type === 'VariableDeclaration' && x.kind === 'const') {
      for (const d of x.declarations) {
        const { id, init } = d;
        if (!id.name || !init || aliased.has(d)) continue;
        const type = init.type === 'ObjectExpression' ? 'record' : freshRecords(init) ? 'list' : null;
        if (!type) continue;
        if (!locals.has(s.env.vars)) locals.set(s.env.vars, new Map());
        locals.get(s.env.vars).set(id.name, type);
      }
    }
    return result;
  };
  read = function iterationRead(s, x) {
    if (!iteration || !x) return recordRead(s, x);
    if (x.type === 'CallExpression' && dotted(x.callee) === 'Date.parse' && !lookup(s.env, 'Date')) {
      const template = iteration['Date.parse'];
      mark(s, x, rule, 'op:' + template.op);
      return scalar({ ...template, value: expression(s, x.arguments[0]) });
    }
    if (x.type === 'AssignmentExpression' && x.operator === '=' && x.left.type === 'MemberExpression' &&
        x.left.object.type === 'Identifier' && localType(s, x.left.object.name) === 'record') {
      const { object: target, property, computed } = x.left;
      const key = computed ? stringOf(expression(s, property)) : property.name;
      if (key === '__proto__' || property.value === '__proto__') return scalar(hole(s, x));
      const previous = expression(s, target), value = expression(s, x.right);
      const entry = computed ? { op: records.entries, value: array([object({ key, value })]) } : object({ [key]: value });
      mark(s, x, rule, 'op:' + iteration.update);
      assign(s, target, scalar({ op: iteration.update, values: [previous, entry] }), x);
      return scalar(value);
    }
    return recordRead(s, x);
  };
