  const records = binding.records;
  const priorRead = read, priorStatement = statement;
  const parsing = new WeakMap(), decoded = new WeakMap(), textCalls = new WeakMap();
  const privateSets = new Map();
  // Read-only module sets are constant membership tests. Any other use of
  // the set, including export, mutation or aliasing, leaves the initializer.
  if (records) for (const item of syntax.body) {
    if (item.type !== 'VariableDeclaration' || item.kind !== 'const') continue;
    for (const { id, init } of item.declarations) {
      if (id.type !== 'Identifier' || init?.type !== 'NewExpression' || init.callee.name !== 'Set' ||
          init.arguments.length !== 1 || init.arguments[0].type !== 'ArrayExpression' ||
          !init.arguments[0].elements.every(e => e?.type === 'Literal' && constant(e))) continue;
      const allowed = new Set([id]);
      let safe = true;
      visit(syntax, x => {
        if (methodOf(x) === 'has' && x.callee.object.name === id.name && x.arguments.length === 1)
          allowed.add(x.callee.object);
        if (x.type === 'Identifier' && x.name === id.name && !allowed.has(x)) safe = false;
      });
      if (safe) privateSets.set(init, init.arguments[0].elements.map(e => e.value));
    }
  }
  function asciiTest(x) {
    const re = x.callee.object?.regex;
    if (re?.flags !== 'i' || !/^[a-zA-Z0-9:^$()[\]{}?,.-]+$/.test(re.pattern)) return;
    // Expand only ASCII letters and ranges. Folding the input itself
    // could admit non-ASCII characters that JavaScript's non-u mode rejects.
    let inside = false;
    return re.pattern.replace(/\[|\]|[a-z]-[a-z]|[A-Z]-[A-Z]|[a-zA-Z]/g, token => {
      if (token === '[' || token === ']') { inside = token === '['; return token; }
      const both = token.toLowerCase() + token.toUpperCase();
      return inside ? both : '[' + both + ']';
    });
  }
  const isParse = x => x?.type === 'CallExpression' && dotted(x.callee) === 'JSON.parse' &&
    x.arguments.length === 1 && x.arguments[0].type !== 'SpreadElement';
  function guardedParse(x) {
    if (!x.handler || x.handler.body.body.length || x.finalizer) return;
    const [first] = x.block.body;
    const value = first?.type === 'VariableDeclaration' ? first.declarations[0].init : first?.expression;
    if (isParse(value)) return value;
    if (value && methodOf(value) === 'set' && isParse(value.arguments[1]) &&
        value.callee.object.type === 'Identifier' && dotted(value.arguments[0])) return value.arguments[1];
  }
  function substitution(x) {
    if (x.arguments.length !== 2) return;
    const [search, replacement] = x.arguments;
    if (fn(replacement) || replacement.type === 'SpreadElement') return;
    if (typeof replacement.value === 'string' && replacement.value.includes('$')) return;
    if (typeof search.value === 'string') return { find: search.value };
    if (!search.regex || typeof replacement.value !== 'string') return;
    const { pattern, flags } = search.regex;
    // Single character substitutions and simple runs of literal ASCII
    // characters or classes have the same meaning under Unicode matching.
    if (!patternRules.flags.includes(flags) ||
        !/^\^?(?:[a-zA-Z0-9:=_~\/&<>"'-]+|\[\^?[a-zA-Z0-9_-]+\])\+?\$?$/.test(pattern)) return;
    return { pattern, all: flags.includes('g') };
  }
  function inspectRecord(x, inspect) {
    if (!records) return false;
    if (x.type === 'TryStatement') {
      const call = guardedParse(x);
      if (!call) return false;
      parsing.set(x, call);
      inspect(x.block);
      return true;
    }
    if (x.type !== 'CallExpression' || x.arguments.some(a => a.type === 'SpreadElement')) return false;
    const name = dotted(x.callee), method = methodOf(x);
    if (method === 'test' && x.arguments.length === 1) {
      const pattern = asciiTest(x);
      if (pattern) {
        captures.set(x, { mode: 'test', source: pattern });
        inspect(x.arguments[0]);
        return true;
      }
    }
    if (x.arguments.length === 1 && ['JSON.parse', 'Object.fromEntries', 'Number.isInteger'].includes(name)) {
      inspect(x.arguments[0]);
      return true;
    }
    if (method === 'replace') {
      const spec = substitution(x);
      if (!spec) return false;
      textCalls.set(x, spec);
      inspect(x.callee.object);
      inspect(x.arguments[1]);
      return true;
    }
    if (!Object.hasOwn(records.methods, method)) return false;
    inspect(x.callee.object);
    x.arguments.forEach(inspect);
    return true;
  }
  statement = function recordStatement(s, x) {
    const call = parsing.get(x);
    if (!call) return priorStatement(s, x);
    const result = keep(s, 'parsed', choose(guard(s), {
      op: records.guarded, value: expression(s, call.arguments[0]),
    }, null), true);
    mark(s, call, rule, 'op:' + records.guarded);
    decoded.set(call, result('value'));
    statement({ ...s, pc: and(s.pc, equal(result('disposition'), 'PARSED')) }, x.block);
    decoded.delete(call);
  };
  function order(s, x, from, as, op) {
    const [compare] = x.arguments;
    if (x.arguments.length !== 1 || !fn(compare) || compare.params.length !== 2 ||
        compare.params.some(p => p.type !== 'Identifier') || compare.body.type === 'BlockStatement' ||
        !['ArrayExpression', 'CallExpression'].includes(x.callee.object.type)) return hole(s, x);
    let safe = true;
    visit(compare.body, part => {
      if (['UpdateExpression', 'AssignmentExpression', 'NewExpression'].includes(part.type) ||
          part.type === 'CallExpression' && part.callee.name !== 'Number') safe = false;
    });
    if (!safe) return hole(s, x);
    // Lower comparison keys once per element. Stable passes run in reverse
    // priority order, preserving the earlier order within each equal group.
    const other = fresh('other');
    const diff = callback(s, compare, [path('', as), path('', other)]);
    function paired(a, b) {
      let found = false, mixed = false;
      const key = JSON.stringify(a, (k, v) => {
        if (k !== 'from') return v;
        if (v === as) { found = true; return other; }
        if (v === other) mixed = true;
        return v;
      });
      return found && !mixed && key === JSON.stringify(b);
    }
    function sorted(test) {
      if (test?.op === 'fraction-subtract') {
        if (paired(test.left, test.right)) return { op, from, as, by: test.left };
        if (paired(test.right, test.left)) return { op, from, as, by: test.right, descending: true };
      }
      if (test?.op !== 'if') return;
      if (same(test.when, test.then)) {
        const primary = sorted(test.then), secondary = sorted(test.else);
        if (primary && secondary) return { ...primary, from: secondary };
      }
      const group = test.when, priority = test.else;
      if (group.op === 'equals' && paired(group.left, group.right) && priority?.op === 'if' &&
          priority.when.op === 'structural-equals' && same(priority.when.left, group.left) &&
          typeof priority.when.right === 'string' && priority.then?.op === 'subtract' &&
          priority.then.left === 0 && priority.then.right === 1 && priority.else === 1) {
        const secondary = sorted(test.then);
        if (secondary) return { op, from: secondary, as, by: choose(priority.when, 0, 1) };
      }
    }
    return sorted(diff) ?? hole(s, x);
  }
  read = function recordRead(s, x) {
    if (!records || x?.type !== 'CallExpression') return priorRead(s, x);
    const method = methodOf(x), name = dotted(x.callee), [arg, second] = x.arguments;
    const make = value => {
      mark(s, x, rule, 'op:' + value.op);
      return scalar(value);
    };
    if (decoded.has(x)) return scalar(decoded.get(x));
    if (x.callee.object?.type === 'NewExpression' && x.callee.object.callee.name === 'Map' &&
        ['values', 'keys', 'entries'].includes(method) && x.arguments.length === 0)
      return collection(s, x, x.callee.object, 'Map', method);
    if (method === 'has' && !lookup(s.env, x.callee.object.name)) {
      const values = privateSets.get(definitions.get(x.callee.object.name));
      if (values) return make({ op: 'includes', in: literal(values), value: expression(s, arg) });
    }
    if (isParse(x)) return make({ op: records.parse, value: expression(s, arg) });
    if (name === 'Number.isInteger' && x.arguments.length === 1) {
      const id = fresh('number'), value = path('', id);
      return make({ op: 'let', bindings: { [id]: expression(s, arg) }, value:
        and(is(value, 'number'), equal(value, { op: 'to-number', value: { op: 'fixed', value, digits: 0 } })) });
    }
    if (name === 'Object.fromEntries' && x.arguments.length === 1) {
      const as = fresh('pair');
      return make({ op: records.entries, value: { op: 'map', as,
        from: { op: 'map-pairs', value: expression(s, arg) },
        value: object({ key: stringOf(path('0', as)), value: path('1', as) }) } });
    }
    if (method === 'filter' && arg?.name === 'Boolean' && x.arguments.length === 1 && !lookup(s.env, arg.name)) {
      const as = fresh('item'), item = path('', as);
      return make({ op: 'filter', as, from: expression(s, x.callee.object),
        where: or(is(item, 'array'), or(is(item, 'object'), item)) });
    }
    if (!Object.hasOwn(records.methods, method) || method === 'replace' && !textCalls.has(x)) return priorRead(s, x);
    const op = records.methods[method], from = expression(s, x.callee.object);
    if (method === 'replace') return make({ op, ...textCalls.get(x), value: from, with: expression(s, second) });
    const as = fresh('element'), item = path('', as), position = path('', as + 'Index');
    if (method === 'split' && x.arguments.length === 1 && typeof arg.value === 'string' &&
        /^[., \/|:-]$/.test(arg.value)) {
      const delimiter = arg.value, prefix = ['.', '|'].includes(delimiter) ? '\\' + delimiter : delimiter;
      return make({ op: 'map', as, value: path('groups.0', as), from: { op, pattern: prefix + '([^' + delimiter + ']*)',
        value: { op: 'join', value: array([delimiter, from]), separator: '' } } });
    }
    if (method === 'sort') {
      const result = order(s, x, from, as, op);
      return result ? make(result) : scalar(null);
    }
    if (method === 'reduce' && x.arguments.length === 2 && fn(arg) && arg.params.length <= 3) {
      const into = fresh('acc');
      return make({ op, from, as, into, initial: expression(s, second),
        value: callback(s, arg, [path('', into), item, position]) });
    }
    if ((method === 'map' || method === 'flatMap') && x.arguments.length === 1 &&
        (fn(arg) || arg?.type === 'Identifier') && (arg.params?.length ?? 0) <= 3)
      return make({ op, as, from, value: callback(s, arg, [item, position, from]) });
    return scalar(hole(s, x));
  };
