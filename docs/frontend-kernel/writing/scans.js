  const scans = binding.scans, branchRead = read, branchStatement = statement, branchInvoke = invoke;
  const textLocals = new WeakMap(), matched = new WeakMap();
  const lists = new WeakMap(), links = new WeakMap(), owners = new WeakMap();
  const spans = new WeakMap();
  // In a character scanner, combine consecutive default appends when
  // every branch either checks a literal delimiter or appends the same
  // character and continues. Positions remain UTF-16 offsets.
  function scanSpan(loop) {
    const pos = loop.update?.argument, limit = loop.test?.right;
    if (loop.update?.operator !== '++' || !pos?.name || loop.test?.operator !== '<' ||
        loop.test.left.name !== pos.name || limit.property?.name !== 'length' || !limit.object?.name) return;
    const parts = [...loop.body.body], last = parts.pop()?.expression;
    if (last?.operator !== '+=' || !last.left.name) return;
    const indexed = x => x?.computed && x.object.name === limit.object.name && x.property.name === pos.name;
    let name;
    if (parts[0]?.type === 'VariableDeclaration') {
      const decl = parts.shift();
      if (decl.kind !== 'const' || decl.declarations.length !== 1 || !indexed(decl.declarations[0].init)) return;
      name = decl.declarations[0].id.name;
    }
    const current = x => name ? x?.name === name : indexed(x);
    if (!current(last.right)) return;
    const chars = new Set();
    function delimiter(test) {
      if (test.operator === '||') return delimiter(test.left) && delimiter(test.right);
      if (test.operator === '&&') return delimiter(test.left);
      if (test.operator !== '===' || !current(test.left) || typeof test.right.value !== 'string' ||
          test.right.value.length !== 1 || test.right.value.charCodeAt(0) > 127) return false;
      chars.add('\\u' + test.right.value.charCodeAt(0).toString(16).padStart(4, '0'));
      return true;
    }
    for (const part of parts) {
      if (part.type !== 'IfStatement' || part.alternate) return;
      if (delimiter(part.test)) continue;
      const body = part.consequent.body;
      if (part.test.type !== 'Identifier' || part.test.name === name || body?.length !== 2 ||
          body[1].type !== 'ContinueStatement' || body[0].expression?.operator !== '+=' ||
          body[0].expression.left.name !== last.left.name || !current(body[0].expression.right)) return;
    }
    if (chars.size) spans.set(last, { pos, input: limit.object, pattern: '^[^' + [...chars].join('') + ']+' });
  }
  // A local object appended inside a wrapper remains live. Track the
  // insertion index so later appends to its children update that element.
  if (scans) visit(syntax, x => {
    if (x.type !== 'IfStatement' || x.test.operator !== '!' || x.consequent.body?.length !== 2) return;
    const [a, b] = x.consequent.body.map(stmt => stmt.expression);
    const c = x.alternate?.expression, key = x.test.argument.name;
    if (!key || a?.operator !== '=' || a.left.name !== key || a.right.type !== 'ObjectExpression' ||
        !b || methodOf(b) !== 'push' || b.arguments.length !== 1 || !b.callee.object.name ||
        !c || methodOf(c) !== 'push' || c.callee.object.computed || c.callee.object.object?.name !== key) return;
    const [p] = b.arguments[0].properties ?? [];
    if (!p?.shorthand || p.value.name !== key || b.arguments[0].properties.length !== 1) return;
    const field = c.callee.object.property.name;
    if (!a.right.properties.some(p => p.key?.name === field && p.value.type === 'ArrayExpression')) return;
    const ref = { key, field, obj: a.left, array: b.callee.object };
    links.set(b, ref);
    links.set(c, ref);
  });
  function assignLocal(s, target, value, node) {
    assign(s, target, scalar(value), node);
    storeRecord(s, target);
  }
  function append(s, x) {
    const receiver = x.callee.object, link = links.get(x);
    if (receiver.name && lists.get(lookup(s.env, receiver.name))?.has(receiver.name)) {
      const before = expression(s, receiver);
      const items = listOf(s, x, children(s, x.arguments));
      if (link) {
        const slot = owners.get(lookup(s.env, link.key))?.get(link.key);
        if (!slot) return scalar(hole(s, x));
        assignLocal(s, slot, { op: 'length', value: before }, x);
      }
      mark(s, x, rule, 'op:push');
      assignLocal(s, receiver, concat([before, items]), x);
      return scalar(null);
    }
    if (link && receiver.type === 'MemberExpression') {
      const { key, obj, field, array: target } = link;
      const slot = owners.get(lookup(s.env, key))?.get(key);
      if (!slot || !lists.get(lookup(s.env, target.name))?.has(target.name)) return scalar(hole(s, x));
      const next = concat([expression(s, receiver), listOf(s, x, children(s, x.arguments))]);
      assignLocal(s, obj, merge(expression(s, obj), object({ [field]: next })), x);
      const as = fresh('row'), from = expression(s, target);
      const at = equal(path('', as + 'Index'), expression(s, slot));
      const value = choose(at, object({ [key]: expression(s, obj) }), path('', as));
      mark(s, x, rule, 'op:map');
      assignLocal(s, target, { op: 'map', as, from, value }, x);
      return scalar(null);
    }
  }
  function earlyReturn(s, x) {
    if (x.left.type !== 'VariableDeclaration') return false;
    let found = false, effects = false;
    visit(x.body, part => {
      if (fn(part)) return false;
      if (part.type === 'ReturnStatement') found = true;
      if (['AssignmentExpression', 'UpdateExpression', 'ThrowStatement'].includes(part.type) ||
          ['push', 'set', 'add'].includes(methodOf(part))) effects = true;
    });
    if (!found || effects) return false;
    const as = fresh('item'), into = fresh('answer'), sub = inner(s);
    sub.env = scope(s.env);
    bind(sub, sub.env, x.left.declarations[0].id, scalar(path('', as)));
    statement(sub, x.body);
    if (!sub.frame.answer || sub.c.throws.length || sub.c.raises.length) return false;
    const done = path('done', into), initial = object({ done:false, value:null });
    const next = object({ done: not(sub.frame.live), value: emit(sub, x, sub.frame.answer) });
    const fold = { op:'fold', as, into, from:expression(s, x.right), initial, value:choose(done,path('', into),wrap(sub,next)) };
    mark(s, x, rule, 'op:fold');
    const answer = keep(s, 'answer', choose(guard(s), fold, initial)), current = s.frame;
    current.answer = scalar(choose(answer('done'), answer('value'), current.answer?.expr ?? null));
    current.live = and(current.live, not(answer('done')));
    return true;
  }
  // A forward scan advances an integer offset until the indexed character
  // differs. Other while loops still require a termination rule.
  const boundedOffsets = new WeakSet();
  if (scans) visit(syntax, x => {
    if (x.type !== 'ForStatement' || x.body.type !== 'BlockStatement' ||
        x.test?.operator !== '<' || x.test.right.property?.name !== 'length' || !x.test.left.name) return;
    const pos = x.test.left.name, input = x.test.right.object.name, symbols = new Set();
    for (const part of x.body.body) {
      if (part.type === 'VariableDeclaration' && part.kind === 'const')
        for (const d of part.declarations) if (d.init?.computed && d.init.object?.name === input &&
            d.init.property?.name === pos) symbols.add(d.id.name);
      visit(part, node => {
        if (node.type !== 'WhileStatement' || !forwardScan(node)) return;
        const { left, right } = node.test;
        if (left.object.name === input && left.property.operator === '+' && left.property.left.name === pos &&
            symbols.has(right.name)) boundedOffsets.add(node);
      });
    }
  });
  function forwardScan(x) {
    const test = x.test, step = x.body?.expression;
    if (test?.operator !== '===' || !test.left.computed || test.left.type !== 'MemberExpression' ||
        test.left.object.type !== 'Identifier' || step?.operator !== '++' || step.argument.type !== 'Identifier') return false;
    const index = test.left.property;
    return (index.name === step.argument.name || index.operator === '+' && index.right.name === step.argument.name) &&
      (test.right.type === 'Identifier' || typeof test.right.value === 'string');
  }
  function scansInspect(x, inspect) {
    if (!scans) return false;
    if (x.type === 'WhileStatement' && (boundedOffsets.has(x) || forwardScan(x) && typeof x.test.right.value === 'string')) {
      inspect(x.test);
      inspect(x.body);
      return true;
    }
    if (x.type !== 'CallExpression') return false;
    const method = methodOf(x), [arg, value] = x.arguments;
    if (method === 'push' && x.arguments.length === 1 && arg.type === 'SpreadElement') {
      inspect(x.callee.object);
      inspect(arg.argument);
      return true;
    }
    if (method === 'replace' && arg?.regex?.flags === '' && typeof value?.value === 'string' &&
        !value.value.includes('$') && /^(?:\^\\[|.*+?]|\\[|.*+?]\$)$/.test(arg.regex.pattern)) {
      textCalls.set(x, { pattern: arg.regex.pattern, all: false });
      inspect(x.callee.object);
      return true;
    }
    if (method === 'exec' && x.arguments.length === 1 && x.callee.object.regex?.flags === '') {
      const source = x.callee.object.regex.pattern;
      if (!source.startsWith('^') || /\\[1-9]|[^\x20-\x7e]|\(\?(?!:)/.test(source)) return false;
      // JavaScript's dot, without u, works in code units. Admit it only
      // as the final complete line capture, where no index is observed.
      if (source.replace(/\(\.\*\)\$$/, '').replace(/\[[^\]]+\]/g, '').includes('.')) return false;
      const groups = source.replace(/\\.|\[[^\]]+\]/g, '').match(/\((?!\?:)/g)?.length ?? 0;
      matched.set(x, { source, groups });
      inspect(arg);
      return true;
    }
    if (method === 'split' && arg?.regex?.pattern === '\\r?\\n' && !arg.regex.flags && x.arguments.length === 1 ||
        method === 'trimEnd' && !x.arguments.length) {
      inspect(x.callee.object);
      return true;
    }
    if (['findIndex', 'repeat'].includes(method) && arg && x.arguments.length === 1 && arg.type !== 'SpreadElement') {
      inspect(x.callee.object);
      inspect(arg);
      return true;
    }
    return false;
  }
  function continuing(block) {
    const body = [];
    for (const [i, x] of block.body.entries()) {
      const branch = x.consequent;
      if (x.type === 'IfStatement' && !x.alternate && branch.type === 'BlockStatement' &&
          branch.body.at(-1)?.type === 'ContinueStatement' && !branch.body.at(-1).label) {
        body.push({ ...x, consequent: continuing({ ...branch, body: branch.body.slice(0, -1) }),
          alternate: continuing({ ...block, body: block.body.slice(i + 1) }) });
        break;
      }
      body.push(x);
    }
    return skipRest({ ...block, body });
  }
  statement = function scanStatement(s, x) {
    if (!scans) return branchStatement(s, x);
    if (x.type === 'ForOfStatement' && x.body.type === 'IfStatement' && earlyReturn(s, x)) return;
    if (x.type === 'ExpressionStatement' && methodOf(x.expression) === 'push' && append(s, x.expression)) return;
    if (x.type === 'ForStatement' && x.body.type === 'BlockStatement') scanSpan(x);
    if (binding.loops.includes(x.type) && x.body.type === 'BlockStatement')
      return branchStatement(s, { ...x, body: continuing(x.body) });
    const result = branchStatement(s, x);
    if (x.type === 'VariableDeclaration') for (const { id, init } of x.declarations) {
      if (id.name && init?.type === 'ArrayExpression' && init.elements.length === 0) {
        if (!lists.has(s.env.vars)) lists.set(s.env.vars, new Set());
        lists.get(s.env.vars).add(id.name);
        write(s.env.vars, id.name, scalar(empty));
      }
      if (id.name && x.kind === 'let' && init?.type === 'Literal' && init.value === null) {
        const slot = { ...id, name: fresh('slot') };
        if (!owners.has(s.env.vars)) owners.set(s.env.vars, new Map());
        owners.get(s.env.vars).set(id.name, slot);
        write(s.env.vars, slot.name, scalar(null));
      }
      if (id.name && typeof init?.value === 'string') {
        if (!textLocals.has(s.env.vars)) textLocals.set(s.env.vars, new Set());
        textLocals.get(s.env.vars).add(id.name);
      }
    }
    return result;
  };
  // A module-level list transform has no local captures. Compile it once
  // when called repeatedly inside other expressions and loops.
  const compiling = new Set();
  invoke = function scanInvoke(s, f, args, owner) {
    if (!scans || f.env !== root || owner || !f.node.id || f.node.params.some(p => p.type !== 'Identifier') ||
        !f.node.body.body?.some(x => binding.loops.includes(x.type)) ||
        (n >= 27 && args.some(a => a && !Object.hasOwn(a, 'expr')))) return branchInvoke(s, f, args, owner);
    const id = 'iterate-' + f.node.start;
    if (compiling.has(id)) return scalar(hole(s, f.node));
    if (!localDefinitions.has(id)) {
      compiling.add(id);
      const sub = inner(s);
      const result = branchInvoke(sub, f, f.node.params.map(p => scalar(path(p.name))));
      compiling.delete(id);
      if (sub.c.throws.length || sub.c.raises.length) return scalar(hole(s, f.node));
      localDefinitions.set(id, { id, expression: wrap(sub, emit(sub, f.node, result)) });
    }
    const fields = index(f.node.params, p => p.name, (p, i) => emit(s, p, args[i] ?? scalar(null)));
    mark(s, f.node, rule, 'op:call');
    return scalar({ op: 'call', target: id, value: object(fields) });
  };
  read = function scanRead(s, x) {
    if (!scans || !x) return branchRead(s, x);
    if (x.type === 'AssignmentExpression' && x.operator === '=' && x.right.type === 'ArrayExpression' &&
        lists.get(lookup(s.env, x.left.name))?.has(x.left.name)) {
      const value = expression(s, x.right);
      assignLocal(s, x.left, value, x);
      return scalar(value);
    }
    const make = value => { mark(s, x, rule, 'op:' + value.op); return scalar(value); };
    if (x.type === 'BinaryExpression' && x.operator === 'in' && typeof x.left.value === 'string') {
      const as = fresh('entry');
      return make({ op: 'some', from: { op: 'entries', value: expression(s, x.right) }, as, where: equal(path('key', as), x.left.value) });
    }
    if (x.type === 'AssignmentExpression' && x.operator === '+=' &&
        textLocals.get(lookup(s.env, x.left.name))?.has(x.left.name)) {
      let suffix = expression(s, x.right);
      if (spans.has(x)) {
        const { pos, input, pattern } = spans.get(x), at = expression(s, pos);
        const rest = { op:'slice', value: expression(s, input), from: at };
        const span = member({ op:scans.exec, pattern, value:rest }, '0.match');
        const chunk = keep(s, 'chunk', choose(guard(s), span, null))();
        suffix = choose(chunk, chunk, suffix);
        const size = { op:'length', value:suffix };
        assignLocal(s, pos, { op:'add', left: at, right: { op:'subtract', left:size, right:1 } }, x);
      }
      const value = make({ op: 'join', value: array([expression(s, x.left), suffix]), separator: '' });
      assign(s, x.left, value, x);
      storeRecord(s, x.left);
      return value;
    }
    if (x.type !== 'CallExpression') return branchRead(s, x);
    const method = methodOf(x), [arg] = x.arguments;
    if (matched.has(x)) {
      const { source, groups } = matched.get(x), id = fresh('match'), first = path('0', id);
      const all = { op: scans.exec, value: expression(s, arg), pattern: source };
      const values = [path('0.match', id), ...Array.from({length: groups}, (_, i) => path('0.groups.' + i, id))];
      return make({ op: 'let', bindings: { [id]: all }, value: choose(first, array(values), null) });
    }
    if (method === 'trimEnd' && !x.arguments.length) return make({ ...scans.trimEnd, value: expression(s, x.callee.object) });
    if (method === 'split' && arg?.regex?.pattern === '\\r?\\n') {
      const as = fresh('line'), from = expression(s, x.callee.object);
      return make({ op:'map', as, value:path('groups.0', as), from: { op: scans.exec, pattern: '\\n([^\\n]*)',
        value: { op:'join', separator:'', value: array(['\n', { op: 'replace', value: from, pattern: '\\r\\n', with: '\n', all: true }]) } } });
    }
    if (method === 'repeat' && arg && x.arguments.length === 1) {
      const as = fresh('repeat'), value = path('text', as), count = path('count', as);
      const repeated = { op: scans.repeat, as, initial: object({ text: '', count: expression(s, arg) }),
        while: { op:'greater-than', left: count, right: 0 },
        value: object({ text: { op:'join', value: array([value, expression(s, x.callee.object)]), separator: '' },
          count: { op:'subtract', left: count, right: 1 } }) };
      return make(member(repeated, 'text'));
    }
    if (method === 'findIndex' && fn(arg) && arg.params.length <= 2) {
      const as = fresh('item'), i = path('', as + 'Index'), id = fresh('found');
      const matches = { op:'map', from: expression(s, x.callee.object), as,
        value: choose(callback(s, arg, [path('', as), i]), i, null) };
      const found = { op: scans.findIndex, from: matches, as, where: not(is(path('', as), 'null')) };
      return make({ op:'let', bindings: { [id]:found }, value: choose(is(path('', id), 'null'), -1, path('', id)) });
    }
    return branchRead(s, x);
  };
