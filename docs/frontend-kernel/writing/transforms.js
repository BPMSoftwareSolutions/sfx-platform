  const transforms = binding.transforms;
  const iterationRead = read, iterationInvoke = invoke;
  const privatePatterns = new Map(), recursiveLists = new Map(), localDefinitions = new Map();
  // Only immutable, stateless tests. A second reference could observe a
  // RegExp object instead of the predicate and must stay untranslated.
  if (transforms) for (const decl of syntax.body) {
    if (decl.type !== 'VariableDeclaration' || decl.kind !== 'const') continue;
    for (const { id, init } of decl.declarations) {
      if (!init?.regex || init.regex.flags !== 'i' || !/^[a-zA-Z]+(?:\|[a-zA-Z]+)*$/.test(init.regex.pattern)) continue;
      const allowed = new Set([id]);
      let safe = true;
      visit(syntax, x => {
        if (methodOf(x) === 'test' && x.callee.object.name === id.name && x.arguments.length === 1)
          allowed.add(x.callee.object);
        if (x.type === 'Identifier' && x.name === id.name && !allowed.has(x)) safe = false;
      });
      if (safe) privatePatterns.set(init, init.regex.pattern.replace(/[a-zA-Z]/g, c => '[' + c.toLowerCase() + c.toUpperCase() + ']'));
    }
  }
  if (transforms) visit(syntax, decl => {
    if (decl.type !== 'VariableDeclarator' || decl.id.type !== 'Identifier' ||
        decl.init?.type !== 'ArrowFunctionExpression' || decl.init.params.length !== 1 ||
        decl.init.params[0].type !== 'Identifier') return;
    const name = decl.id.name, calls = new Set();
    let safe = true;
    visit(decl.init, x => {
      if (methodOf(x) === 'map' && x.arguments.length === 1 && x.arguments[0].name === name) calls.add(x.arguments[0]);
      if (x.type === 'Identifier' && x.name === name && !calls.has(x)) safe = false;
    });
    if (safe && calls.size) recursiveLists.set(decl.init, name);
  });
  function inspectTransform(x, inspect) {
    if (!transforms || x.type !== 'CallExpression' || x.arguments.length !== 1 || x.arguments[0].type === 'SpreadElement') return false;
    if (methodOf(x) === 'test') {
      const pattern = privatePatterns.get(definitions.get(x.callee.object.name));
      if (!pattern) return false;
      captures.set(x, { mode: 'test', source: pattern });
    } else if (dotted(x.callee) !== 'Math.round') return false;
    inspect(x.arguments[0]);
    return true;
  }
  // A named transformation starts with a fresh input. Give it just the
  // closed-over values used by the callback and its current list item.
  const building = new Set();
  invoke = function invokeList(s, f, args, owner) {
    const name = recursiveLists.get(f.node);
    if (!name) return iterationInvoke(s, f, args, owner);
    const id = 'transform-' + f.node.start, op = transforms.invoke;
    const fields = Object.create(null);
    if (!building.has(f.node)) {
      const env = scope(root), found = new Set(), assigned = new Set();
      visit(f.node.body, x => {
        if (x.type === 'Identifier') found.add(x.name);
        if (x.type === 'AssignmentExpression') assigned.add(x.left.name ?? x.left.object?.name);
        if (x.type === 'UpdateExpression') assigned.add(x.argument.name);
        if (['add', 'set', 'append', 'push'].includes(methodOf(x))) assigned.add(x.callee.object.name);
      });
      for (const key of found) {
        if (key === name || key === f.node.params[0].name) continue;
        const outer = lookup(f.env, key);
        if (!outer || outer === root.vars) continue;
        const v = outer.get(key);
        if (!Object.hasOwn(v, 'expr') || assigned.has(key) || key === '__proto__') return scalar(hole(s, f.node));
        fields[key] = v.expr;
        env.vars.set(key, scalar(path('context.' + key)));
        if (types.get(outer)?.has(key)) {
          if (!types.has(env.vars)) types.set(env.vars, new Map());
          types.get(env.vars).set(key, types.get(outer).get(key));
        }
      }
      if (!localDefinitions.has(id)) {
        building.add(f.node);
        const sub = inner(s), self = closure(f.node, env, name);
        env.vars.set(name, self);
        const value = iterationInvoke(sub, self, [scalar(path('item'))]);
        building.delete(f.node);
        if (sub.c.throws.length || sub.c.raises.length) return scalar(hole(s, f.node));
        localDefinitions.set(id, { id, expression: wrap(sub, emit(sub, f.node, value)) });
      }
    }
    if (!args.length) return scalar(hole(s, f.node));
    const context = building.has(f.node) ? path('context') : object(fields);
    mark(s, f.node, rule, 'op:' + op);
    return scalar({ op, target: id, value: object({ context, item: emit(s, f.node, args[0]) }) });
  };
  // A map callback that writes a surrounding local needs an ordered fold.
  // Each iteration carries both the answers so far and the changed locals.
  function statefulMap(s, x, callbackNode) {
    let mutates = false;
    visit(callbackNode.body, part => {
      if (part.type === 'AssignmentExpression' || part.type === 'UpdateExpression') mutates = true;
    });
    if (!mutates) return;
    const from = expression(s, x.callee.object), as = fresh('item'), into = fresh('into');
    const args = [path('', as), path('', as + 'Index'), from].map(v => scalar(v));
    const run = sub => invoke(sub, read(sub, callbackNode), args);
    const { carry } = inspect(s, run, true);
    if (carry.some(c => c.map === root.vars || c.seq || c.map === s.c.heap)) return scalar(hole(s, x));
    const initial = accumulator(s, x, carry, into), body = inner(s), list = fresh('answers');
    const answer = emit(body, x, run(body));
    if (body.c.throws.length || body.c.raises.length) return scalar(hole(s, x));
    const next = nextFields(body, x, carry);
    initial[list] = empty;
    next[list] = concat([path(list, into), array([answer])]);
    const fold = { op: transforms.collect, as, into, from, initial: object(initial), value: wrap(body, object(next)) };
    mark(s, x, rule, 'op:' + fold.op);
    const ref = keep(s, 'collect', choose(guard(s), fold, fold.initial));
    install(carry, ref);
    return scalar(ref(list));
  }
  read = function transformRead(s, x) {
    if (!transforms || x?.type !== 'CallExpression') return iterationRead(s, x);
    const [arg] = x.arguments;
    if (dotted(x.callee) === 'Math.round') {
      if (lookup(s.env, 'Math')) return scalar(hole(s, x));
      const id = fresh('fraction'), value = path('', id), rounded = fresh('rounded'), result = path('', rounded);
      // fixed rounds an exact negative half away from zero. Math.round
      // chooses the greater integer at the tie.
      const tie = and({ op: 'greater-than', left: 0, right: value },
        equal({ op: 'fraction-subtract', left: value, right: result }, 0.5));
      mark(s, x, rule, 'op:' + transforms.round.op);
      return scalar({ op: 'let', bindings: { [id]: expression(s, arg),
        [rounded]: { op: 'to-number', value: { ...transforms.round, value } } },
        value: choose(tie, { op: 'fraction-add', left: result, right: 1 }, result) });
    }
    if (methodOf(x) === 'map' && x.arguments.length === 1 && fn(arg) && arg.params.length <= 3) {
      const fold = statefulMap(s, x, arg);
      if (fold) return fold;
    }
    return iterationRead(s, x);
  };
