  // A literal pattern can be translated without executing the client. The
  // shared matcher uses Unicode global mode and returns {match, groups}.
  const patternRules = binding.patterns;
  const beforePatterns = read, beforeBind = bind;
  const methodOf = x => x.type === 'CallExpression' && !x.callee.computed ? x.callee.property?.name : undefined;
  const localClosures = new Set();
  visit(syntax, x => {
    if (x.type === 'VariableDeclarator' && fn(x.init)) localClosures.add(x.id.name);
    if (x.type === 'FunctionDeclaration') localClosures.add(x.id?.name);
  });
  const captures = new WeakMap();
  function inspectPattern(x, inspect) {
    const method = methodOf(x);
    const mode = Object.hasOwn(patternRules.methods, method) && patternRules.methods[method];
    if (!mode) return false;
    const pattern = mode === 'test' ? x.callee.object : x.arguments[0];
    if (!pattern?.regex) return false;
    const { flags, pattern: source } = pattern.regex;
    if (!patternRules.flags.includes(flags) || x.arguments.length !== (mode === 'replace' ? 2 : 1)) return false;
    if (mode !== 'test' && !flags.includes('g')) return false;
    // Reject back references, lookaround, and patterns with a different
    // meaning in Unicode mode. Require a consuming term for tokenization.
    let count = 0, group = 0, inside = false, consumes = false;
    for (let i = 0; i < source.length; i++) {
      const c = source[i];
      if (c === '\\') {
        const escaped = source[++i];
        if (!escaped || /[0-9a-zA-Z]/.test(escaped) && !'dDsSwWnrtfv'.includes(escaped)) return false;
        if (!inside && !group && !'?*{'.includes(source[i + 1] ?? ' ')) consumes = true;
      } else if (inside) {
        if (c === ']') inside = false;
      } else if (c === '[') inside = true;
      else if (c === '(') {
        if (source[i + 1] === '?') return false;
        count++;
        group++;
      } else if (c === ')') group--;
      else if (c === '{') {
        const quantifier = /^\{[0-9]+(?:,[0-9]*)?\}/.exec(source.slice(i));
        if (!quantifier) return false;
        i += quantifier[0].length - 1;
      } else if (c === '|' || c === '}' || c === '.' && !flags.includes('u')) return false;
      else if (!group && !'^$*+?{}'.includes(c) && !'?*{'.includes(source[i + 1] ?? ' ')) consumes = true;
    }
    const replacement = x.arguments[1];
    if (mode === 'replace' && (!consumes || !fn(replacement) || replacement.async || replacement.generator ||
        replacement.params.length > count + 1 || replacement.params.some(p => p.type !== 'Identifier'))) return false;
    if (replacement) {
      let pure = true;
      visit(replacement, child => {
        if (['AssignmentExpression', 'UpdateExpression', 'ThrowStatement', 'NewExpression'].includes(child.type) ||
            ['push', 'set', 'add', 'append'].includes(methodOf(child))) pure = false;
      });
      if (!pure) return false;
    }
    captures.set(x, { mode, source, count });
    inspect(mode === 'test' ? x.arguments[0] : x.callee.object);
    if (replacement) inspect(replacement);
    return true;
  }
  bind = function bindPattern(s, env, p, value) {
    if (p.type !== 'ArrayPattern') return beforeBind(s, env, p, value);
    p.elements.forEach((item, i) => {
      if (item) bind(s, env, item, scalar(member(emit(s, p, value), String(i))));
    });
  };
  function callback(s, node, args) {
    const sub = inner(s), f = read(sub, node);
    if (f.kind !== 'fn') return hole(s, node);
    const result = invoke(sub, f, args.map(arg => scalar(arg)));
    if (sub.c.throws.length || sub.c.raises.length) return hole(s, node);
    return wrap(sub, emit(sub, node, result));
  }
  const stringOf = value => ({ op: 'call', target: patternRules.text, value });
  function patternValue(s, node, { mode, source, count }) {
    const value = expression(s, mode === 'test' ? node.arguments[0] : node.callee.object);
    const matches = (pattern, input) => ({ op: patternRules.matcher, pattern, value: input });
    mark(s, node, rule, 'pattern:' + mode);
    if (mode === 'test') return scalar({ op: 'greater-than', left: {
      op: 'length', value: matches(source, stringOf(value)) }, right: 0 });
    const as = fresh('match');
    const fields = [path('match', as), ...Array.from({ length: count }, (_, i) => path('groups.' + i, as))];
    if (mode === 'list') return scalar({ op: 'map', as, from: matches(source, value), value: array(fields) });
    // The last group distinguishes untouched text from a match. Join a
    // single pass over the original, so replacement text is never rescanned.
    const id = fresh('text'), input = path('', id);
    const substituted = callback(s, node.arguments[1], fields);
    const tokens = matches('(?:' + source + ')|([\\s\\S])', input);
    const mapped = { op: 'map', as, from: tokens, value:
      choose(is(path('groups.' + count, as), 'null'), stringOf(substituted), path('match', as)) };
    const has = { op: 'greater-than', left: { op: 'length', value: matches(source, input) }, right: 0 };
    return scalar({ op: 'let', bindings: { [id]: value },
      value: choose(has, { op: 'join', value: mapped, separator: '' }, input) });
  }
  read = function readPattern(s, x) {
    if (!x) return beforePatterns(s, x);
    if (captures.has(x)) return patternValue(s, x, captures.get(x));
    // With a primitive literal on one side, structural comparison cannot
    // confuse identity with equality. The other operand may be a record.
    if (x.type === 'BinaryExpression' && ['===', '!=='].includes(x.operator) &&
        [x.left, x.right].some(side => side.type === 'Literal' && side.value !== null && constant(side))) {
      const comparison = { op: patternRules.literalEquality,
        left: expression(s, x.left), right: expression(s, x.right) };
      mark(s, x, rule, 'op:' + comparison.op);
      return scalar(x.operator === '===' ? comparison : not(comparison));
    }
    if (x.type === 'TemplateLiteral') {
      const items = [];
      x.quasis.forEach((part, i) => {
        items.push(part.value.cooked);
        const next = x.expressions[i];
        if (!next) return;
        const kind = kindOf(s, next.name), value = expression(s, next);
        if (kind && !patternRules.interpolation[kind]) return hole(s, next);
        items.push(kind ? { op: patternRules.interpolation[kind], value } : stringOf(value));
      });
      mark(s, x, rule, 'op:join');
      return scalar({ op: 'join', value: array(items), separator: '' });
    }
    const method = methodOf(x);
    if (Object.hasOwn(patternRules.predicates, method) && x.arguments.length === 1 &&
        fn(x.arguments[0]) && x.arguments[0].params.length <= 2) {
      const from = expression(s, x.callee.object), as = fresh('element');
      const where = callback(s, x.arguments[0], [path('', as), path('', as + 'Index')]);
      const op = patternRules.predicates[method];
      mark(s, x, rule, 'op:' + op);
      return scalar({ op, from, as, where });
    }
    return beforePatterns(s, x);
  };
