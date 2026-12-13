  const selectors = binding.selectors, walkRead = read, walkStatement = statement;
  const parameterCalls = new WeakSet(), comparators = new WeakMap();
  // Only a closure supplied by the caller inside this writing can be
  // invoked. An argument of the top-level port is still ordinary data.
  visit(syntax, x => {
    if (!fn(x)) return;
    const params = new Set(x.params.filter(p => p.type === 'Identifier').map(p => p.name));
    visit(x.body, node => {
      if (node.type === 'CallExpression' && params.has(node.callee.name)) parameterCalls.add(node);
    });
  });
  function collation(f) {
    if (!fn(f) || f.params.length !== 2 || !f.params.every(p => p.type === 'Identifier')) return;
    const tail = f.body.operator === '||' ? f.body.right : f.body;
    const compare = tail.type === 'CallExpression' && definitions.get(tail.callee.name);
    if (compare && (!fn(compare) || compare.params.length !== 2 ||
        !compare.params.every(p => p.type === 'Identifier'))) return;
    const op = compare ? compare.body : tail;
    if (methodOf(op) !== 'localeCompare' || op.arguments.length !== 1) return;
    const [a, b] = f.params.map(p => p.name);
    if (compare && (tail.arguments.length !== 2 || tail.arguments[0].name !== a || tail.arguments[1].name !== b)) return;
    const [p, q] = (compare ?? f).params;
    const field = (expr, param) => {
      if (expr.callee?.name !== 'String' || expr.arguments.length !== 1) return;
      const arg = expr.arguments[0];
      return !arg.computed && arg.object?.name === param?.name && arg.property?.name;
    };
    const key = field(op.callee.object, p);
    if (!key || field(op.arguments[0], q) !== key) return;
    let primary;
    if (tail !== f.body) {
      const { operator, left, right } = f.body.left;
      if (operator !== '-' || left.computed || right.computed || !left.property?.name ||
          left.property.name !== right.property?.name || ![a,b].includes(left.object.name) ||
          ![a,b].includes(right.object.name) || left.object.name === right.object.name) return;
      primary = { name:left.property.name, descending:left.object.name === b };
    }
    return { key, primary, comparator: compare ? tail.callee.name : null };
  }
  function selectorsInspect(x, inspect) {
    if (x.type !== 'CallExpression' || x.arguments.some(arg => arg.type === 'SpreadElement')) return false;
    if (parameterCalls.has(x)) {
      x.arguments.forEach(inspect);
      return true;
    }
    if (methodOf(x) !== 'sort' || x.arguments.length > 1) return false;
    const [arg] = x.arguments;
    const compare = arg && (fn(arg) ? arg : definitions.get(arg.name));
    const order = arg ? collation(compare) : {};
    if (!order) return false;
    comparators.set(x, { ...order, named:arg?.name });
    inspect(x.callee.object);
    return true;
  }
  statement = function selectStatement(s, x) {
    if (x.type === 'ForOfStatement' && x.body.type === 'BlockStatement' &&
        x.body.body.at(-1)?.type === 'IfStatement' && earlyReturn(s, x)) return;
    return walkStatement(s, x);
  };
  read = function selectRead(s, x) {
    if (x?.type !== 'CallExpression') return walkRead(s, x);
    if (parameterCalls.has(x) && !['fn', ...(n >= 27 ? ['out'] : [])].includes(lookup(s.env, x.callee.name)?.get(x.callee.name)?.kind))
      return scalar(hole(s, x));
    const [arg] = x.arguments;
    if (comparators.has(x)) {
      if (!['ArrayExpression','CallExpression'].includes(x.callee.object.type) || lookup(s.env, 'String'))
        return scalar(hole(s, x));
      const { key, primary, named, comparator } = comparators.get(x);
      if ([named, comparator].some(name => name && lookup(s.env, name) !== root.vars)) return scalar(hole(s, x));
      const from = expression(s, x.callee.object), as = fresh('row');
      if (!key) {
        mark(s, x, rule, 'op:' + selectors.order);
        return scalar({ op:selectors.order, as, from, by:stringOf(path('', as)) });
      }
      const value = object({ key:stringOf(path(key, as)), row:path('', as) });
      const ordered = { op:selectors.locale, key:'key', value:{ op:'map', as, from, value } };
      const rows = { op:'map', from:ordered, as, value:path('row', as) };
      mark(s, x, rule, 'op:' + selectors.locale);
      return scalar(!primary ? rows : { op:selectors.order, as, from:rows,
        by:path(primary.name, as), descending:primary.descending });
    }
    if (methodOf(x) === 'filter' && x.arguments.length === 1 && fn(arg) && arg.params.length === 3) {
      const id = fresh('rows'), from = path('',id), as = fresh('row');
      const where = callback(s, arg, [path('',as), path('',as + 'Index'), from]);
      mark(s, x, rule, 'op:' + selectors.filter);
      return scalar({ op:'let', bindings:{ [id]:expression(s, x.callee.object) },
        value:{ op:selectors.filter, from, as, where } });
    }
    return walkRead(s, x);
  };
