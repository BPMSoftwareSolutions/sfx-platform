  const walks = binding.walks, linkedRead = read, linkedStatement = statement;
  const traversals = new WeakSet(), positions = new WeakMap();
  // A cycle guard tests the same key it records at the start of each
  // round. The collection must be a local set and only grow in the body.
  function cycleGuard(loop) {
    const { left, right, operator } = loop.test;
    if (operator !== '&&' || !left.name || right.operator !== '!' || methodOf(right.argument) !== 'has') return false;
    const has = right.argument, seen = has.callee.object.name, id = has.arguments[0];
    const record = loop.body.body?.[0]?.expression;
    if (!seen || has.arguments.length !== 1 || !id || !id.object || id.computed || id.object.name !== left.name ||
        !record || methodOf(record) !== 'add' || record.callee.object.name !== seen || record.arguments.length !== 1) return false;
    const key = record.arguments[0];
    if (key.computed || key.object?.name !== left.name || key.property?.name !== id.property.name) return false;
    const step = loop.body.body.at(-1)?.expression;
    if (step?.operator !== '=' || step.left.name !== left.name) return false;
    let valid = true;
    visit(loop.body, x => {
      if (x.type === 'Identifier' && x.name === seen && x !== record.callee.object) valid = false;
      if (x.type === 'AssignmentExpression' && x.left.name === left.name && x !== step) valid = false;
      if (x.type === 'UpdateExpression' && x.argument.name === left.name) valid = false;
    });
    return valid;
  }
  function walksInspect(x, inspect) {
    if (x.type === 'WhileStatement' && cycleGuard(x)) {
      traversals.add(x);
      inspect(x.test);
      inspect(x.body);
      return true;
    }
    if (methodOf(x) !== 'at' || x.arguments.length !== 1) return false;
    const arg = x.arguments[0], n = arg.operator === '-' ? -arg.argument.value : arg.value;
    if (!Number.isSafeInteger(n)) return false;
    positions.set(x, n);
    inspect(x.callee.object);
    return true;
  }

  // Turn an unlabelled exit into a local boolean and guard the remaining
  // statements. Each loop owns its flag. Inner loops and functions have
  // their own control flow and are never rewritten as outer exits.
  function withExit(node, kind, flag) {
    if (node.type === kind && !node.label) {
      const no = { ...node, type:'Literal', value:false, raw:'false' };
      return { ...node, type:'ExpressionStatement', expression:{
        ...node, type:'AssignmentExpression', operator:'=', left:flag, right:no } };
    }
    if (node.type === 'IfStatement') {
      const consequent = withExit(node.consequent, kind, flag);
      const alternate = node.alternate && withExit(node.alternate, kind, flag);
      return node.consequent === consequent && node.alternate === alternate ? node : { ...node, consequent, alternate };
    }
    if (node.type !== 'BlockStatement') return node;
    const body = [];
    for (const [i, item] of node.body.entries()) {
      const branch = withExit(item, kind, flag);
      body.push(branch);
      if (branch === item) continue;
      if (i + 1 < node.body.length) {
        const tail = withExit({ ...node, body:node.body.slice(i + 1) }, kind, flag);
        body.push({ ...item, type:'IfStatement', test:flag, consequent:tail, alternate:null });
      }
      return { ...node, body };
    }
    return node;
  }
  // For maps used only as lookup tables, build an immutable index once.
  // Prefix primitive keys by type so 1, "1" and null remain distinct.
  const lookups = new WeakSet(), indexes = new WeakMap();
  visit(syntax, x => {
    if (x.type !== 'VariableDeclarator' || !x.id.name || x.init?.type !== 'NewExpression' ||
        x.init.callee.name !== 'Map' || x.init.arguments.length !== 1) return;
    const allowed = new Set([x.id]);
    let safe = true;
    visit(syntax, node => {
      if (node.type === 'MemberExpression' && !node.computed) allowed.add(node.property);
      if (node.type === 'Property' && !node.computed && !node.shorthand) allowed.add(node.key);
      if (['get', 'has'].includes(methodOf(node)) && node.callee.object.name === x.id.name && node.arguments.length === 1)
        allowed.add(node.callee.object);
      if (node.type === 'Identifier' && node.name === x.id.name && !allowed.has(node)) safe = false;
    });
    if (safe) lookups.add(x);
  });
  const lookupKey = value => ({ op:'join', separator:':', value:array([{ op:'type', value }, text(value)]) });
  const setValues = new WeakMap();
  statement = function walkStatement(s, x) {
    // A predicate following a return can depend on a guarded local. It
    // must never inspect the absent value on the inactive branch.
    if (x.type === 'IfStatement' && guard(s) !== true) {
      const active = guard(s), value = expression(s, x.test);
      const cond = test(s, choose(active, value, false));
      mark(s, x, ruleFor(x), 'when');
      statement({ ...s, pc:cond }, x.consequent);
      if (x.alternate) statement({ ...s, pc:test(s, and(active, not(cond))) }, x.alternate);
      return;
    }
    const walk = traversals.has(x);
    if (walk || x.type === 'ForOfStatement' && x.body.type === 'BlockStatement') {
      const flag = { type:'Identifier', name:fresh('running'), loc:x.loc, start:x.start };
      const body = withExit(x.body, walk ? 'BreakStatement' : 'ContinueStatement', flag);
      if (walk) {
        if (kindOf(s, x.test.right.argument.callee.object.name) !== 'Set') return hole(s, x);
        const env = scope(s.env);
        env.vars.set(flag.name, scalar(true));
        const test = { ...x.test, left:flag, right:x.test };
        const first = { ...flag, name:fresh('first') }, current = x.test.left.name;
        env.vars.set(first.name, scalar(true));
        const advance = { ...flag, type:'ExpressionStatement', expression:{
          ...flag, type:'AssignmentExpression', operator:'=', left:first,
          right:{ ...flag, type:'Literal', raw:'false', value:false } } };
        const origin = lookup(env, current);
        if (!origin) return hole(s, x);
        const cursor = { current, origin, before:origin.get(current), first };
        mark(s, x, rule, 'op:' + walks.walk);
        return linkedStatement({ ...s, env, cursor }, { ...x, body:{...body, body:[...body.body, advance]}, test });
      }
      if (body !== x.body) {
        const init = { ...flag, type:'Literal', value:true, raw:'true' };
        const decl = { type:'VariableDeclaration', kind:'let', declarations:[{ id:flag, init }], loc:x.loc };
        mark(s, x, rule, 'guard:continue');
        return linkedStatement(s, { ...x, body:{ ...body, body:[decl, ...body.body] } });
      }
    }
    const result = linkedStatement(s, x);
    if (x.type === 'VariableDeclaration') for (const d of x.declarations) {
      if (!lookups.has(d) || kindOf(s, d.id.name) !== 'Map') continue;
      const as = fresh('pair'), from = expression(s, d.id);
      const value = object({ key:lookupKey(path('0',as)), value:path('',as) });
      const table = { op:records.entries, value:{ op:'map', from, as, value } };
      const ref = keep(s, 'index', choose(guard(s), table, null))();
      if (!indexes.has(s.env.vars)) indexes.set(s.env.vars, new Map());
      indexes.get(s.env.vars).set(d.id.name, ref);
      mark(s, d, rule, 'op:' + records.entries);
    }
    if (x.type === 'VariableDeclaration') for (const { id, init } of x.declarations) {
      if (!id.name || !init) continue;
      const call = init.operator === '??' ? init.left : init;
      if (methodOf(call) !== 'get' || kindOf(s, call.callee.object.name) !== 'Map') continue;
      const map = lookup(s.env, call.callee.object.name);
      if (init.operator === '??' && init.right.type === 'NewExpression' && init.right.callee.name === 'Set') {
        if (!setValues.has(map)) setValues.set(map, new Set());
        setValues.get(map).add(call.callee.object.name);
      } else if (call !== init || !setValues.get(map)?.has(call.callee.object.name)) continue;
      if (!types.has(s.env.vars)) types.set(s.env.vars, new Map());
      types.get(s.env.vars).set(id.name, 'Set');
    }
    return result;
  };
  read = function walkRead(s, x) {
    if (x?.type === 'CallExpression' && ['get','has'].includes(methodOf(x))) {
      const name = x.callee.object.name, table = indexes.get(lookup(s.env, name))?.get(name);
      if (table) {
        const key = lookupKey(expression(s, x.arguments[0]));
        const pair = { op:walks.at, value:table, key };
        mark(s, x, rule, 'op:' + walks.at);
        return scalar(methodOf(x) === 'get' ? member(pair, '1') : not(is(pair, 'null')));
      }
    }
    if (x?.type === 'BinaryExpression' && x.operator === '+' &&
        x.left.type === 'MemberExpression' && x.right.type === 'MemberExpression') {
      const a = fresh('left'), b = fresh('right'), left = path('', a), right = path('', b);
      const bindings = { [a]:expression(s, x.left), [b]:expression(s, x.right) };
      const join = { op:'join', separator:'', value:array([stringOf(left), stringOf(right)]) };
      mark(s, x, rule, 'op:join');
      return scalar({ op:'let', bindings, value:choose(or(is(left,'string'), is(right,'string')),
        join, { op:'fraction-add', left, right }) });
    }
    // On a key-guarded walk the initial record cannot be visited again.
    // A saved direct alias can equal the current item only on round one.
    if (s.cursor && x?.type === 'BinaryExpression' && ['===','!=='].includes(x.operator)) {
      const { current, origin, before, first } = s.cursor;
      const saved = x.left.name === current ? x.right.name : x.right.name === current ? x.left.name : null;
      if (saved && saved !== current && lookup(s.env, current) === origin &&
          lookup(s.env, saved)?.get(saved) === before) {
        const initial = expression(s, first);
        mark(s, x, rule, 'walk:initial');
        return scalar(x.operator === '===' ? initial : not(initial));
      }
    }
    if (!positions.has(x)) return linkedRead(s, x);
    const i = positions.get(x), id = fresh('list'), value = path('', id);
    const key = i >= 0 ? i : { op:'add', left:{ op:'length', value }, right:i };
    mark(s, x, rule, 'op:' + walks.at);
    return scalar({ op:'let', bindings:{ [id]:expression(s, x.callee.object) },
      value:{ op:walks.at, value, key } });
  };
