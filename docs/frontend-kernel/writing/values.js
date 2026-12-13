  // What JavaScript does with a value whose kind the code does not show: what
  // counts as true, what + does, where an optional chain stops and what a
  // missing key finds. A kind is taken from the form alone, never guessed.
  // A writing at an earlier revision has none of this, and is written as it was.
  const valuesRule = binding.values ?? { answers: {}, predicates: [], callbacks: [], changes: [] }, valuesRead = read;
  const known = { boolean: 'boolean', number: 'number', string: 'text' };
  const answers = new Map(Object.entries(valuesRule.answers).flatMap(([kind, names]) => names.map(name => [name, kind])));
  const initial = new Map(), tested = new WeakSet(), read23 = new WeakSet();
  visit(syntax, x => {
    if (x.type === 'VariableDeclaration') for (const d of x.declarations)
      if (d.id.name) initial.set(d.id.name, initial.has(d.id.name) || x.kind !== 'const' ? null : d.init);
    for (const p of x.params ?? []) for (const name of names(p)) initial.set(name, null);
    if (['IfStatement', 'ConditionalExpression', 'WhileStatement', 'DoWhileStatement', 'ForStatement'].includes(x.type) && x.test) tested.add(x.test);
    if (x.type === 'UnaryExpression' && x.operator === '!') tested.add(x.argument);
    if (x.type === 'CallExpression' && valuesRule.predicates.includes(x.callee.property?.name) && fn(x.arguments[0]) &&
        x.arguments[0].body.type !== 'BlockStatement') tested.add(x.arguments[0].body);
  });
  visit(syntax, x => {
    // Only whether a side is true matters where the whole is only tested.
    if (tested.has(x) && x.type === 'LogicalExpression' && x.operator !== '??') { tested.add(x.left); tested.add(x.right); }
  });
  // A callback answers its call. One that also changes a value declared outside
  // it is doing a second thing the call's answer cannot carry: it stays code.
  const rootOf = x => x?.type === 'MemberExpression' ? rootOf(x.object) : x?.type === 'Identifier' ? x.name : null;
  const escaping = new WeakSet();
  visit(syntax, x => {
    if (x.type !== 'CallExpression' || x.callee.type !== 'MemberExpression' || !valuesRule.callbacks.includes(x.callee.property.name)) return;
    for (const f of x.arguments.filter(fn)) {
      const inside = new Set(f.params.flatMap(names)), changed = new Set();
      visit(f.body, y => {
        if (y.type === 'VariableDeclarator') for (const name of names(y.id)) inside.add(name);
        if (fn(y)) for (const name of y.params.flatMap(names)) inside.add(name);
        const target = y.type === 'AssignmentExpression' ? y.left : y.type === 'UpdateExpression' || y.type === 'UnaryExpression' && y.operator === 'delete' ? y.argument
          : y.type === 'CallExpression' && y.callee.type === 'MemberExpression' && valuesRule.changes.includes(y.callee.property.name) ? y.callee.object : null;
        if (rootOf(target)) changed.add(rootOf(target));
      });
      if ([...changed].some(name => !inside.has(name))) escaping.add(x);
    }
  });
  const alike = (a, b) => a && a === b ? a : undefined;
  function kindOfValue(x, depth = 0) {
    if (!x || depth > 12) return undefined;
    const of = n => kindOfValue(n, depth + 1);
    switch (x.type) {
      case 'Literal': return x.regex ? undefined : known[typeof x.value];
      case 'TemplateLiteral': return 'text';
      case 'ArrayExpression': return 'list';
      case 'ObjectExpression': return 'record';
      case 'ChainExpression': return x.expression.type === 'CallExpression' || x.expression.optional ? undefined : of(x.expression);
      case 'Identifier': return initial.get(x.name) ? of(initial.get(x.name)) : undefined;
      case 'UnaryExpression': return { '!': 'boolean', typeof: 'text', '-': 'number', '+': 'number', '~': 'number' }[x.operator];
      case 'MemberExpression': return !x.computed && x.property.name === 'length' && !x.optional ? 'number' : undefined;
      case 'BinaryExpression':
        if (['===', '!==', '==', '!=', '<', '>', '<=', '>=', 'in', 'instanceof'].includes(x.operator)) return 'boolean';
        if (x.operator !== '+') return 'number';
        return [of(x.left), of(x.right)].includes('text') ? 'text' : alike(of(x.left), of(x.right)) === 'number' ? 'number' : undefined;
      case 'LogicalExpression': return alike(of(x.left), of(x.right));
      case 'ConditionalExpression': return alike(of(x.consequent), of(x.alternate));
      case 'CallExpression': return x.callee.type === 'MemberExpression' && x.callee.object.type !== 'Identifier' && !x.callee.computed
        ? answers.get('.' + x.callee.property.name) : answers.get(dotted(x.callee)) ?? (x.callee.computed ? undefined : answers.get('.' + x.callee.property?.name));
    }
  }
  function truthOf(expr) {
    if (typeof expr === 'boolean' || expr?.op === 'type' || inverted(expr)) return expr;
    const name = fresh('value'), value = path('', name);
    return { op: 'let', bindings: { [name]: expr }, value: choose(or(is(value, 'array'), is(value, 'object')), true, value) };
  }
  // A place in the data: reading it twice does nothing twice.
  const placed = x => x?.type === 'Identifier' || x?.type === 'ThisExpression' || x?.type === 'MemberExpression' && placed(x.object) && (!x.computed || x.property.type === 'Literal' || placed(x.property));
  // Each base an optional link stands on, the nearest the start first, where what follows is more than a path.
  function stops(x) {
    const out = [];
    let beyond = false;
    for (let at = x; at;) {
      const base = at.type === 'CallExpression' ? at.callee : at.type === 'MemberExpression' ? at.object : null;
      if (!base) break;
      if (at.type === 'CallExpression' || at.computed || at.property.name === 'length') beyond = true;
      if (at.optional && beyond) { if (!placed(base)) return null; out.unshift(base); }
      at = base;
    }
    return out;
  }
  function valuesInspect() { return false; }
  if (binding.values) read = function readValue(s, x) {
    const again = node => { read23.add(node); try { return read(s, node); } finally { read23.delete(node); } };
    if (escaping.has(x)) return scalar(hole(s, x));
    if (!x || read23.has(x)) { if (x) read23.delete(x); return valuesRead(s, x); }
    if (tested.has(x) && !kindOfValue(x) && !(x.type === 'LogicalExpression' && x.operator !== '??')) {
      const v = again(x);
      if (['list', 'record', 'sequence'].includes(v.kind)) return scalar(true);
      if (!Object.hasOwn(v, 'expr')) return v;
      mark(s, x, rule, 'value:truth');
      return scalar(truthOf(v.expr));
    }
    if (tested.has(x) && ['list', 'record'].includes(kindOfValue(x))) { mark(s, x, rule, 'value:truth'); return scalar(true); }
    if (x.type === 'LogicalExpression' && x.operator !== '??' && !tested.has(x) && !kindOfValue(x.left)) {
      const left = read(s, x.left);
      if (Object.hasOwn(left, 'expr')) {
        const name = fresh('value'), value = path('', name), right = expression(s, x.right);
        const truth = choose(or(is(value, 'array'), is(value, 'object')), true, value);
        mark(s, x, rule, 'value:' + x.operator);
        return scalar({ op: 'let', bindings: { [name]: left.expr }, value: x.operator === '&&' ? choose(truth, right, value) : choose(truth, value, right) });
      }
    }
    if (x.type === 'BinaryExpression' && x.operator === '+') {
      const a = kindOfValue(x.left), b = kindOfValue(x.right), words = (kind, value) => kind === 'text' ? value : stringOf(value);
      if (a === 'text' || b === 'text') {
        // Each piece once, in order: a longer sentence is one list of them.
        const pieces = [], add = node => { if (node.type === 'BinaryExpression' && node.operator === '+' && kindOfValue(node) === 'text') { add(node.left); add(node.right); } else pieces.push(node); };
        add(x);
        mark(s, x, rule, 'value:join');
        return scalar({ op: 'join', separator: '', value: array(pieces.map(p => words(kindOfValue(p), expression(s, p)))) });
      }
      if (a !== 'number' || b !== 'number') {
        const l = fresh('left'), r = fresh('right'), left = path('', l), right = path('', r);
        const text = (kind, value) => kind === 'number' ? false : is(value, 'string');
        const bindings = { [l]: expression(s, x.left), [r]: expression(s, x.right) };
        mark(s, x, rule, 'value:plus');
        return scalar({ op: 'let', bindings, value: choose(or(text(a, left), text(b, right)),
          { op: 'join', separator: '', value: array([stringOf(left), stringOf(right)]) }, { op: 'fraction-add', left, right }) });
      }
    }
    if (x.type === 'ChainExpression') {
      const bases = stops(x.expression);
      if (bases?.length) {
        const value = again(x);
        if (Object.hasOwn(value, 'expr')) {
          mark(s, x, rule, 'value:stop');
          return scalar(bases.reduceRight((inner, base) => choose(is(expression(s, base), 'null'), null, inner), value.expr));
        }
        return value;
      }
    }
    if (x.type === 'MemberExpression' && x.computed && placed(x.property) && !kindOfValue(x.property)) {
      const value = again(x);
      if (Object.hasOwn(value, 'expr') && value.expr?.op === 'member-at') {
        mark(s, x, rule, 'value:key');
        return scalar(choose(is(expression(s, x.property), 'null'), null, value.expr));
      }
      return value;
    }
    return valuesRead(s, x);
  };
