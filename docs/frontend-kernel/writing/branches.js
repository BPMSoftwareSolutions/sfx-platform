  const branches = binding.branches;
  const transformRead = read, transformStatement = statement;
  const shortCalls = new Set();
  if (branches) {
    visit(syntax, x => {
      if (x.type !== 'VariableDeclarator' || !fn(x.init) || !x.id.name) return;
      visit(x.init.body, child => {
        if (child.type === 'AssignmentExpression' || child.type === 'UpdateExpression' ||
            child.operator === 'delete' || ['add', 'set', 'push', 'append'].includes(methodOf(child))) shortCalls.add(x.id.name);
      });
    });
    for (const decl of syntax.body) {
      if (decl.type !== 'VariableDeclaration' || decl.kind !== 'const') continue;
      for (const { id, init } of decl.declarations) {
        if (init?.regex?.flags !== '' || !/^\^?(?:[A-Za-z0-9:_-]|\\[./])+\$?$/.test(init.regex.pattern)) continue;
        const allowed = new Set([id]);
        let safe = true;
        visit(syntax, x => {
          if (methodOf(x) === 'test' && x.callee.object.name === id.name && x.arguments.length === 1)
            allowed.add(x.callee.object);
          if (x.type === 'Identifier' && x.name === id.name && !allowed.has(x)) safe = false;
        });
        if (safe) privatePatterns.set(init, init.regex.pattern);
      }
    }
  }
  function returnsParse(x) {
    if (!branches || x.type !== 'TryStatement' || x.finalizer || x.handler?.body.body.length !== 1) return false;
    const [fallback] = x.handler.body.body, [start, end] = x.block.body;
    return fallback.type === 'ReturnStatement' && constant(fallback.argument) && x.block.body.length === 2 &&
      start.type === 'VariableDeclaration' && start.declarations.length === 1 &&
      isParse(start.declarations[0].init) && end.type === 'ReturnStatement' && end.argument;
  }
  function inspectBranch(x, inspect) {
    if (!returnsParse(x)) return false;
    inspect(x.block);
    inspect(x.handler.body);
    return true;
  }
  function firstProjection(s, x) {
    const [d, branch] = x.body.body;
    if (x.body.body.length !== 2 || d.type !== 'VariableDeclaration' || d.declarations.length !== 1 ||
        x.left.type !== 'VariableDeclaration' || x.left.declarations.length !== 1) return false;
    const local = d.declarations[0];
    if (!local.id.name || branch.type !== 'IfStatement' || branch.alternate ||
        branch.test.name !== local.id.name || branch.consequent.type !== 'ReturnStatement' ||
        branch.consequent.argument?.name !== local.id.name) return false;
    let safe = true;
    visit(local.init, n => {
      if (['AssignmentExpression', 'UpdateExpression', 'CallExpression', 'NewExpression'].includes(n.type) ||
          n.operator === 'delete') safe = false;
    });
    if (!safe) return false;
    const as = fresh('row'), match = fresh('match'), sub = inner(s);
    sub.env = scope(s.env);
    bind(sub, sub.env, x.left.declarations[0].id, scalar(path('', as)));
    const mapped = { op: branches.map, from: expression(s, x.right), as, value: wrap(sub, expression(sub, local.init)) };
    mark(s, x, rule, 'op:' + branches.find);
    const value = keep(s, 'found', choose(guard(s), { op: branches.find, from: mapped, as: match, where: path('', match) }, null))();
    const key = fresh('found'), env = scope(s.env);
    env.vars.set(key, scalar(value));
    statement({ ...s, env, pc: and(s.pc, value) }, { ...branch.consequent, argument: { ...branch.test, name: key } });
    return true;
  }
  statement = function branchStatement(s, x) {
    if (!branches) return transformStatement(s, x);
    if (x.type === 'ForOfStatement' && x.body.type === 'BlockStatement' && firstProjection(s, x)) return;
    if (!returnsParse(x)) return transformStatement(s, x);
    const call = x.block.body[0].declarations[0].init;
    mark(s, call, rule, 'op:' + records.guarded);
    const result = keep(s, 'parsed', choose(guard(s), { op: records.guarded, value: expression(s, call.arguments[0]) }, null))();
    const success = equal(member(result, 'disposition'), 'PARSED');
    decoded.set(call, member(result, 'value'));
    statement({ ...s, pc: and(s.pc, success) }, x.block);
    decoded.delete(call);
    statement({ ...s, pc: and(s.pc, not(success)) }, x.handler.body);
  };
  function hasEffect(x) {
    let effect = false;
    visit(x, n => {
      if (n.type === 'CallExpression' && shortCalls.has(n.callee.name) ||
          n.type === 'AssignmentExpression' || n.type === 'UpdateExpression' || n.operator === 'delete') effect = true;
    });
    return effect;
  }
  // Keep successive guarded writes as steps. Duplicating each earlier
  // conditional expression into both arms would double the tree per write.
  function storeRecord(s, target) {
    const map = lookup(s.env, target.name);
    write(map, target.name, scalar(keep(s, 'record', map.get(target.name).expr)()));
  }
  read = function branchRead(s, x) {
    if (!x || !branches) return transformRead(s, x);
    if (x.type === 'ConditionalExpression' && (hasEffect(x.consequent) || hasEffect(x.alternate))) {
      const when = test(s, expression(s, x.test));
      const yes = expression({ ...s, pc: and(s.pc, when) }, x.consequent);
      const no = expression({ ...s, pc: and(s.pc, not(when)) }, x.alternate);
      mark(s, x, rule, 'op:if');
      return scalar(choose(when, yes, no));
    }
    if (x.type === 'LogicalExpression' && hasEffect(x.right)) {
      const left = test(s, expression(s, x.left));
      const take = x.operator === '??' ? is(left, 'null') : x.operator === '&&' ? left : not(left);
      const right = expression({ ...s, pc: and(s.pc, take) }, x.right);
      mark(s, x, rule, 'op:if');
      return scalar(choose(take, right, left));
    }
    if (x.type === 'UnaryExpression' && x.operator === 'delete') {
      const { object: target, computed, property } = x.argument;
      if (target?.type !== 'Identifier' || localType(s, target.name) !== 'record') return scalar(hole(s, x));
      const key = computed ? stringOf(expression(s, property)) : property.name;
      const as = fresh('entry'), from = { op: branches.entries, value: expression(s, target) };
      const kept = { op: 'filter', as, from, where: not(equal(path('key', as), key)) };
      mark(s, x, rule, 'op:' + records.entries);
      assign(s, target, scalar({ op: records.entries, value: kept }), x);
      storeRecord(s, target);
      return scalar(true);
    }
    const value = transformRead(s, x);
    if (x.type === 'AssignmentExpression' && x.left.type === 'MemberExpression' &&
        localType(s, x.left.object.name) === 'record') storeRecord(s, x.left.object);
    return value;
  };
