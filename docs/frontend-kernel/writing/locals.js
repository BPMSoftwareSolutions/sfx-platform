  // Local expressions do not make ports. They cannot close over any name
  // in the module, an enclosing controller or an imported implementation.
  const localRules = n >= 29 ? binding.locals : null, priorLocalRead = read;
  const localRule = key => localRules.rules.find(r => r.id === key);
  function fieldRoot(x) {
    if (x.type === 'ChainExpression') return fieldRoot(x.expression);
    if (x.type === 'MemberExpression' && !x.computed && x.property.type === 'Identifier') return fieldRoot(x.object);
    return x.type === 'Identifier' ? x.name : null;
  }
  // A fold sees every item, so accept only a field test without calls,
  // mutations, captured state, index, this argument or other effects.
  function lastMatch(x) {
    if (!localRules || x?.type !== 'CallExpression' || x.optional || x.callee.type !== 'MemberExpression' ||
        x.callee.computed || x.callee.optional || x.callee.property.name !== localRules.last.method ||
        !fieldRoot(x.callee.object) || x.arguments.length !== 1) return false;
    const [f] = x.arguments;
    if (f.type !== 'ArrowFunctionExpression' || f.async || f.params.length !== 1 || !f.params[0].name) return false;
    const test = f.body;
    return test.type === 'BinaryExpression' && test.operator === '===' && test.right.type === 'Literal' &&
      typeof test.right.value === 'string' && fieldRoot(test.left) === f.params[0].name;
  }
  function localsInspect(x, inspect) {
    if (!lastMatch(x)) return false;
    inspect(x.callee.object);
    return true;
  }
  read = function readLast(s, x) {
    if (!lastMatch(x)) return priorLocalRead(s, x);
    const from = expression(s, x.callee.object), as = fresh('item'), into = fresh('last');
    const item = path('', as), match = callback(s, x.arguments[0], [item]);
    mark(s, x, localRule('last-match'), 'op:' + localRules.last.op);
    return scalar({ op: localRules.last.op, from, as, into, initial: null, value: choose(match, item, path('', into)) });
  };

  function inspectLocals() {
    if (!localRules || !request.path || request.project || request.linkOnly || request.checkInitialization ||
        !holes.length || Object.keys(sources).length || !exposed.size) return;
    const exported = new Set([...exposed.values()].map(ref => typeof ref === 'string' ? definitions.get(ref) : ref));
    const local = localRule('local-function');
    visit(syntax, decl => {
      if (decl.type !== 'VariableDeclaration' || decl.kind !== 'const') return;
      for (const { id, init: f } of decl.declarations) {
        if (!id.name || exported.has(f) || f?.type !== 'ArrowFunctionExpression' || f.async ||
            !f.params.every(p => p.type === 'Identifier' && p.name !== '__proto__')) continue;
        const inputs = f.params.map(p => p.name);
        const properties = new Set();
        let closed = true;
        visit(f.body, x => {
          if (!closed) return false;
          if (lastMatch(x)) { closed = inputs.includes(fieldRoot(x.callee.object)); return false; }
          if (x.type === 'MemberExpression') {
            if (x.computed || x.property.type !== 'Identifier') closed = false;
            else properties.add(x.property);
            return;
          }
          if (x.type === 'Identifier') closed = inputs.includes(x.name) || properties.has(x);
          else if (x.type === 'Literal') closed = constant(x);
          else if (x.type === 'UnaryExpression') closed = x.operator === '-' && x.argument.type === 'Literal' && Number.isFinite(x.argument.value);
          else if (!localRules.expressions.includes(x.type)) closed = false;
        });
        if (!closed) continue;
        let port = 'local-' + kebab(id.name).replace(/[^a-z0-9-]/g, '-');
        while (used.has(port)) port += '-next';
        used.add(port);
        const s = begin(port), count = holes.length;
        mark(s, f, local, 'function');
        const result = invoke(s, closure(f, scope()), inputs.map(key => scalar(path(key))));
        const value = emit(s, f, result);
        if (holes.length !== count || s.c.steps.length || s.c.throws.length || s.c.raises.length) {
          holes.length = count;
          continue;
        }
        const key = finish(s, port, object({ value }), inputs, local.says.replace('{name}', () => id.name));
        for (const form of trace[key]) if (form.by === 'read') form.by = 'plain';
        inspected[key] = { name: id.name, line: decl.loc.start.line, end: decl.loc.end.line };
      }
    });
  }
