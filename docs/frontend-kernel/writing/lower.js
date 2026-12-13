// Catalogue dependency. Input is the selected mapping and the parser's ESTree.
// All names, references and mutation histories belong to one invocation.
globalThis.lower = function lower({ syntax, source, mapping, revision, model = {}, file }) {
  const { rules, revisions, boundary } = mapping.writes;
  const n = revision ?? revisions.at(-1).n;
  if (!revisions.some(row => row.n === n)) throw Error('Unknown writing revision');
  const moduleId = file.split('/').pop().replace(/\.[^.]+$/, '');
  const enabled = rules.filter(r => (r.since ?? 1) <= n).map(r => {
    const edit = r.revisions?.findLast(change => change.n <= n);
    return { ...r, sej: edit?.sej ?? r.sej, n: edit?.n ?? r.since ?? 1 };
  });
  const entries = Object.entries, record = Object.fromEntries;
  const index = (list, key, value) => record(list.map((item, i) => [key(item, i), value(item, i)]));
  const identity = x => x;
  const kebab = name => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const upper = text => String(text).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const lowerFirst = name => name.charAt(0).toLowerCase() + name.slice(1);
  const fn = node => ['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression'].includes(node?.type);
  const keyOf = node => node.name ?? String(node.value);
  const param = (p, i) => p.name ?? p.left?.name ?? 'arg' + i;
  const names = p => p?.properties ? p.properties.flatMap(prop => names(prop.value ?? prop))
    : p?.elements ? p.elements.flatMap(names) : p?.left || p?.argument ? names(p.left ?? p.argument) : p?.name ? [p.name] : [];
  function visit(node, apply) {
    if (!node?.type || apply(node) === false) return;
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(child => visit(child, apply));
      else if (value?.type) visit(value, apply);
    }
  }
  function dotted(node) {
    if (node?.type === 'ThisExpression') return 'this';
    if (node?.type === 'Identifier') return node.name;
    if (node?.type !== 'MemberExpression' || node.computed) return '';
    const prefix = dotted(node.object);
    return prefix && prefix + '.' + node.property.name;
  }
  function ruleFor(node, receiver) {
    const c = node.callee;
    return enabled.find(r => {
      if (!r.node.includes(node.type)) return false;
      if (r.operator && !r.operator.includes(node.operator)) return false;
      if (r.property && (node.computed || !r.property.includes(node.property?.name))) return false;
      if (r.prefix !== undefined && node.prefix !== r.prefix) return false;
      if (r.computed !== undefined && !!node.computed !== r.computed) return false;
      if (r.index && (node.property?.type !== 'Literal' || !r.index.includes(typeof node.property.value))) return false;
      if (r.new && !r.new.includes(c?.name)) return false;
      if (r.first && !r.first.includes(node.arguments?.[0]?.type)) return false;
      if (r.args !== undefined && node.arguments?.length !== r.args) return false;
      if (r.nothing && node[r.nothing]?.raw !== 'null' && node[r.nothing]?.name !== 'undefined') return false;
      if (r.callee && !r.callee.some(name => name.startsWith('.')
        ? !c?.computed && c?.property?.name === name.slice(1) && c.object.type !== 'ThisExpression'
        : dotted(c) === name)) return false;
      return !r.on || !receiver || receiver().kind === r.on;
    });
  }

  // Expressions are kept separate from bindings that only exist during lowering.
  const scalar = (expr, kind = 'scalar') => ({ expr, kind });
  const path = (path, from) => from ? { op: 'path', from, path } : { op: 'path', path };
  const object = fields => ({ op: 'object', fields });
  const array = items => ({ op: 'array', items });
  const literal = value => value && typeof value === 'object' ? { op: 'literal', value } : value;
  const empty = literal([]);
  const merge = (...values) => ({ op: 'merge', values });
  const equal = (left, right) => ({ op: 'equals', left, right });
  const is = (value, type) => equal({ op: 'type', value }, type);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const choose = (when, yes, no) => when === true ? yes : when === false ? no
    : same(yes, no) ? yes : { op: 'if', when, then: yes, else: no };
  const inverted = x => x?.op === 'if' && x.then === false && x.else === true;
  const not = x => inverted(x) ? x.when : choose(x, false, true);
  const and = (a, b) => b === true || same(a, b) ? a : choose(a, b, false);
  const or = (a, b) => b === false ? a : choose(a, true, b);
  const simple = e => typeof e === 'boolean' || e?.op === 'path';
  const concat = items => ({ op: 'flat-map', from: array(items), as: '$part', value: path('', '$part') });
  const text = e => typeof e === 'string' || e?.op === 'format' ? e : { op: 'to-text', value: e };
  const viewRule = { of: 'draws', id: 'boundary.view', n: 1 };
  const sources = Object.create(null), trace = Object.create(null), ports = Object.create(null), named = new Map();
  const holes = [], seen = new Set(), called = new Set(), persistent = new Set(), recursive = new Set();
  const methods = new Map(), getters = new Map(), elements = new Map(), labels = new Map();
  let uid = 0, state, serial = 0;
  const fresh = (stem = '') => '$' + stem + ++uid;
  function member(expr, key) {
    if (expr?.op === 'path') return path([expr.path, key].filter(Boolean).join('.'), expr.from);
    const id = fresh();
    return { op: 'let', bindings: { [id]: expr }, value: path(key, id) };
  }
  const born = new Map(), changes = [];
  function scope(parent) {
    const vars = new Map();
    born.set(vars, ++serial);
    return { vars, parent };
  }
  const root = scope();
  function lookup(env, key) {
    while (env && !env.vars.has(key)) env = env.parent;
    return env?.vars;
  }
  function write(map, key, value) {
    changes.push({ map, key, old: map.get(key) });
    map.set(key, value);
  }
  function restore(length) {
    while (changes.length > length) {
      const { map, key, old } = changes.pop();
      if (old === undefined) map.delete(key);
      else map.set(key, old);
    }
  }
  const frame = (start = true, owner) => ({ live: true, start, owner, answer: null });
  function start(port, callbacks = new Map()) {
    return { env: scope(root), pc: true, frame: frame(), c: {
      id: moduleId + '-' + port, steps: [], forms: [], counts: new Map(), throws: [], thrown: false,
      raises: [], loops: 0, heap: new Map(), fields: new Map(), callbacks,
    } };
  }
  const inner = s => ({ ...s, pc: true, frame: frame(), c: {
    ...s.c, steps: [], raises: [], throws: [], thrown: false, inline: true,
  } });
  function hole(s, node) {
    const id = s.c.id + '#' + node.start;
    if (!seen.has(id)) holes.push({ source: s.c.id, line: node.loc.start.line, node: node.type,
      text: source.slice(node.start, node.end).split('\n')[0].trim().slice(0, 96) });
    seen.add(id);
    return null;
  }
  const mark = (s, node, r, form) => s.c.forms.push({
    form, by: r && r.of !== 'read' ? 'rule' : 'read', of: r?.of ?? null, rule: r?.id ?? null,
    n: r?.n ?? null, line: node.loc.start.line,
  });
  // The catalogue may canonicalize JSON. Evaluate operands in their semantic
  // order so this cannot reorder child effects, form credits or fresh names.
  const operandOrder = ['op', 'bindings', 'when', 'then', 'else', 'left', 'right',
    'in', 'from', 'as', 'where', 'template', 'values', 'value', 'to', 'port', 'after'];
  function operands(template) {
    const order = template.op === 'slice' ? ['op', 'value', 'from', 'to'] : operandOrder;
    return entries(template).sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
  }
  function credit(s, node, r, template = r?.sej) {
    if (!template || typeof template !== 'object') return;
    if (template.op) mark(s, node, r, 'op:' + template.op);
    for (const [, nested] of operands(template)) credit(s, node, r, nested);
  }
  function claim(c, name, from = 0) {
    for (const form of c.forms.slice(from)) form.at ??= name;
  }
  function number(c, base) {
    const next = (c.counts.get(base) ?? 0) + 1;
    c.counts.set(base, next);
    return base + '-' + next;
  }
  function keep({ c }, base, expression, ordinal) {
    const name = c.inline ? fresh(base) : ordinal ? base + '-' + ordinal : number(c, base);
    c.steps.push({ name, expression });
    if (!c.inline) claim(c, name);
    return (key = '') => c.inline ? path(key, name) : path(key ? name + '.' + key : name);
  }
  const wrap = ({ c }, value) => c.steps.length
    ? { op: 'let', bindings: index(c.steps, x => x.name, x => x.expression), value } : value;
  const guard = s => and(and(s.pc, s.frame.live), not(s.c.thrown));
  const test = (s, x) => simple(x) || (inverted(x) && simple(x.when)) ? x : keep(s, 'when', x)();
  const part = (value, when = true) => ({ value, when });
  const segment = spread => ({ spread });
  const sequence = parts => ({ kind: 'sequence', parts });
  function listOf(s, node, parts) {
    const plain = parts.every(p => p.when === true);
    if (plain) return array(parts.map(p => emit(s, node, p.value)));
    return concat(parts.map(p => p.spread ?? choose(p.when, array([emit(s, node, p.value)]), empty)));
  }
  const raised = (s, node) => listOf(s, node, s.c.raises.map(r => r.list ? segment(r.list)
    : part(scalar(object({ port: r.port, with: r.with })), r.when)));
  function emit(s, node, v) {
    if (Object.hasOwn(v, 'expr')) return v.expr;
    if (v.kind === 'el') return render(s, node, v.id);
    if (v.kind === 'sequence') return listOf(s, node, v.parts);
    if (v.kind === 'list') return emit(s, node, s.c.heap.get(v.id + '.items'));
    if (v.kind === 'record') return object(record([...v.fields].map(([k, x]) => [k, emit(s, node, x)])));
    return hole(s, node);
  }
  const expression = (s, node) => emit(s, node, read(s, node));

  // Evaluate a referenced child once, even when a template uses it several times.
  function expand(s, node, r, receiver, base) {
    const t = r.sej, memo = new Map();
    const select = key => key.split('.').reduce((x, k) => x?.[k], node);
    const once = (id, make) => {
      if (!memo.has(id)) memo.set(id, make());
      return memo.get(id);
    };
    const alias = key => once('arg:' + key, () => fresh());
    function fill(spec) {
      if (!spec || typeof spec !== 'object') return spec;
      if (Array.isArray(spec)) return spec.map(fill);
      if ('$' in spec) return once('value:' + spec.$, () => {
        const value = spec.$ === 'object' && base ? base
          : spec.$ === 'callee.object' && receiver ? receiver() : read(s, select(spec.$));
        return emit(s, node, value);
      });
      if ('$value' in spec) return literal(select(spec.$value));
      if ('$fresh' in spec) return once('fresh:' + spec.$fresh, () => fresh(spec.$fresh));
      if ('$as' in spec) return alias(spec.$as);
      if ('$body' in spec) {
        const f = select(spec.$body), env = scope(s.env), id = alias(spec.$body);
        if (!fn(f) || f.body.type === 'BlockStatement') return hole(s, node);
        f.params.forEach((p, i) => names(p).forEach(key => env.vars.set(key, scalar(path('', i ? id + 'Index' : id)))));
        return expression({ ...s, env }, f.body);
      }
      if ('$port' in spec) {
        const callback = read(s, select(spec.$port)).node;
        const body = callback?.body, call = body?.body?.length === 1 ? body.body[0].expression : body;
        const name = call?.callee?.property?.name;
        return call?.callee?.object?.type === 'ThisExpression' && methods.has(name) ? name : hole(s, node);
      }
      if ('$fields' in spec) return record(select(spec.$fields).map(p =>
        p.type === 'Property' && !p.computed ? [keyOf(p.key), expression(s, p.value)] : [fresh(), hole(s, p)]));
      if ('$items' in spec) return select(spec.$items).map(x => expression(s, x));
      if ('$quasis' in spec) return node.quasis.map((q, i) => (i ? '{' + (i - 1) + '}' : '') + q.value.cooked).join('');
      if ('$values' in spec) return index(node.expressions, (_, i) => i, x => expression(s, x));
      return record(operands(spec).map(([key, value]) => [key, fill(value)]));
    }
    if (t.provider) {
      if (s.c.inline) return scalar(hole(s, node));
      const name = number(s.c, r.id), when = guard(s);
      s.c.steps.push({ name, provider: t.provider, ...(when === true ? {} : { when }), expression: fill(t.request) });
      mark(s, node, r, 'provider:' + t.provider);
      claim(s.c, name);
      return scalar(path(t.answer ? name + '.' + t.answer : name));
    }
    if (t.$assign) {
      const target = select(t.$assign.to), from = select(t.$assign.from);
      if (target.type !== 'ThisExpression' || from.type !== 'ObjectExpression') return scalar(hole(s, node));
      for (const p of from.properties) {
        if (!p.key || p.computed) { hole(s, p); continue; }
        assign(s, { type: 'MemberExpression', object: target, property: p.key }, read(s, p.value), p);
      }
      mark(s, node, r, 'op:merge');
      return scalar(null);
    }
    if (t.$member) {
      const value = expression(s, select(t.$member.object));
      mark(s, node, r, 'op:path');
      return scalar(member(value, String(select(t.$member.key))));
    }
    if (t.$list || t.$element) return create(s, node, r, select);
    if (t.$append || t.$replace || t.$push) {
      const target = receiver(), key = target.id + (t.$push ? '.items' : '.kids');
      const when = guard(s), parts = children(s, select((t.$push ?? t.$append ?? t.$replace).items));
      const old = s.c.heap.get(key).parts;
      const added = parts.map(p => p.when === undefined ? segment(choose(when, p.spread, empty)) : part(p.value, when));
      const replace = () => when === true ? parts : [segment(choose(when, listOf(s, node, parts), listOf(s, node, old)))];
      write(s.c.heap, key, sequence(t.$replace ? replace() : old.concat(added)));
      mark(s, node, r, t.$push ? 'op:push' : t.$replace ? 'draw:replace' : 'draw:append');
      return scalar(null);
    }
    if (t.$listen) {
      const event = select(t.$listen.event);
      if (event?.type !== 'Literal') return scalar(hole(s, node));
      listen(s, node, r, receiver().id, event.value, read(s, select(t.$listen.fn)));
      return scalar(null);
    }
    if (t.$prevent) {
      if (s.c.listener) s.c.listener.prevent = true;
      mark(s, node, r, 'draw:prevent');
      return scalar(null);
    }
    const result = fill(t);
    credit(s, node, r);
    return scalar(result, r.gives);
  }

  const closure = (node, env, name) => ({ kind: 'fn', node, env, name });
  const output = port => ({ kind: 'out', port });
  const selfField = key => scalar(path(state + '.' + key));
  function read(s, node) {
    if (!node) return scalar(null);
    const { c, env } = s;
    if (fn(node)) return closure(node, env);
    switch (node.type) {
      case 'Identifier':
        if (node.name === 'undefined') return scalar(null);
        return lookup(env, node.name)?.get(node.name) ?? scalar(hole(s, node));
      case 'ThisExpression': return { kind: 'self' };
      case 'ChainExpression': case 'ParenthesizedExpression': return read(s, node.expression);
      case 'MemberExpression': {
        const r = ruleFor(node);
        if (node.computed) return r ? expand(s, node, r) : scalar(hole(s, node));
        const base = read(s, node.object), key = node.property.name;
        if (base.kind === 'self') {
          if (getters.has(key)) return invoke(s, closure(getters.get(key), root), []);
          if (c.fields.has(key)) return c.fields.get(key);
          if (c.callbacks.has(key)) return c.callbacks.get(key);
          if (methods.has(key)) return { ...closure(methods.get(key), root), method: key };
          return selfField(key);
        }
        if (base.kind === 'record') return base.fields.get(key) ?? scalar(null);
        if (base.kind === 'el' && Object.hasOwn(boundary.view.reflects, key)) {
          if (c.listener?.id !== base.id) return c.heap.get(base.id + '.prop.' + key) ?? scalar(null);
          c.listener.reads.add(key);
          return scalar(path('read.' + key, c.listener.entry));
        }
        if (r) return expand(s, node, r, null, base);
        if (!Object.hasOwn(base, 'expr')) return scalar(hole(s, node));
        mark(s, node, null, 'op:path');
        return scalar(member(base.expr, key));
      }
      case 'CallExpression': {
        let base;
        const receiver = () => base ??= read(s, node.callee.object);
        const rule = ruleFor(node, receiver);
        if (rule) return expand(s, node, rule, receiver);
        const target = read(s, node.callee), args = node.arguments.map(arg => read(s, arg));
        if (target.kind === 'out') {
          c.raises.push({ port: target.port, when: guard(s), with: args.length ? emit(s, node, args[0]) : null });
          mark(s, node, enabled.find(r => r.raise), 'out:' + target.port);
          return scalar(null);
        }
        if (target.kind !== 'fn') return scalar(hole(s, node));
        if (target.method) return callMethod(s, target, args);
        if (persistent.has(target.name)) return makeInstance(s, node, target, args);
        return invoke(s, target, args);
      }
      case 'AssignmentExpression': {
        const value = read(s, node.operator === '=' ? node.right
          : { ...node, type: 'BinaryExpression', operator: node.operator.slice(0, -1) });
        assign(s, node.left, value, node);
        return value;
      }
      case 'UpdateExpression': {
        const old = read(s, node.argument), r = ruleFor(node);
        if (!r) return scalar(hole(s, node));
        const value = expand(s, node, r);
        assign(s, node.argument, value, node);
        return node.prefix ? value : old;
      }
      case 'ObjectExpression': {
        if (node.properties.some(p => fn(p.value)) || node.properties.every(p => p.shorthand)) {
          const fields = new Map(node.properties.map(p => [keyOf(p.key), read(s, p.value)]));
          if ([...fields.values()].some(v => !Object.hasOwn(v, 'expr'))) return { kind: 'record', fields };
        }
      }
    }
    const r = ruleFor(node);
    return r ? expand(s, node, r) : scalar(hole(s, node));
  }

  function assign(s, target, value, node) {
    const when = guard(s), c = s.c;
    if (target.type === 'Identifier') {
      const map = lookup(s.env, target.name), prior = map?.get(target.name);
      if (!map) return hole(s, node);
      const guarded = when !== true && Object.hasOwn(prior, 'expr');
      return write(map, target.name, guarded ? scalar(choose(when, emit(s, node, value), prior.expr)) : value);
    }
    if (target.type !== 'MemberExpression' || target.computed) return hole(s, node);
    const prop = target.property.name;
    if (target.object.type === 'ThisExpression') {
      if (['out', 'fn'].includes(value.kind)) return write(c.callbacks, prop, value);
      const old = c.fields.get(prop) ?? selfField(prop);
      if (when !== true) value = scalar(keep(s, prop, choose(when, emit(s, node, value), emit(s, node, old)))());
      return write(c.fields, prop, value);
    }
    const el = read(s, target.object), reflect = boundary.view.reflects[prop];
    if (el.kind !== 'el' || !reflect) return hole(s, node);
    if (reflect.kind === 'children') {
      const key = el.id + '.kids', content = text(emit(s, node, value));
      return write(c.heap, key, sequence(when === true ? [part(scalar(content))]
        : [segment(choose(when, array([content]), emit(s, node, c.heap.get(key))))]));
    }
    const key = el.id + '.prop.' + prop, old = c.heap.get(key) ?? scalar(null);
    write(c.heap, key, when === true ? value : scalar(choose(when, emit(s, node, value), emit(s, node, old))));
    mark(s, node, ruleFor(target) ?? viewRule, 'draw:property');
  }

  function bind(s, env, p, value) {
    if (p.type === 'Identifier') {
      if (value.id && !labels.has(value.id)) labels.set(value.id, p.name);
      return write(env.vars, p.name, value);
    }
    if (p.type === 'AssignmentPattern') {
      if (value.expr === null) value = read({ ...s, env }, p.right);
      else if (Object.hasOwn(value, 'expr') && !fn(p.right))
        value = scalar(choose(is(value.expr, 'null'), expression(s, p.right), value.expr));
      return bind(s, env, p.left, value);
    }
    if (p.type !== 'ObjectPattern') return hole(s, p);
    for (const prop of p.properties) {
      const key = keyOf(prop.key);
      const field = value.fields?.get(key) ?? scalar(value.expr == null ? null : member(value.expr, key));
      bind(s, env, prop.value, field);
    }
  }
  const activeCalls = new Set();
  function invoke(s, f, args, owner) {
    if (activeCalls.has(f.node)) return scalar(hole(s, f.node));
    activeCalls.add(f.node);
    const env = scope(f.env);
    f.node.params.forEach((p, i) => bind(s, env, p, args[i] ?? scalar(null)));
    const pc = test(s, guard(s)), sub = { ...s, env, pc, frame: frame(pc, owner), instance: owner ?? s.instance };
    const { body } = f.node;
    let result;
    if (body.type !== 'BlockStatement') result = read(sub, body);
    else {
      statement(sub, body);
      if (owner && sub.frame.live !== false) replay(sub, f.node);
      result = sub.frame.answer ?? scalar(null);
    }
    activeCalls.delete(f.node);
    return result;
  }
  function callMethod(s, f, args) {
    const { c } = s, old = new Map(c.fields), prior = c.thrown;
    const result = invoke(s, f, args);
    const keys = [...c.fields.keys()].filter(k => old.get(k) !== c.fields.get(k));
    const throws = !same(c.thrown, prior), returns = result.expr != null;
    if (!keys.length && !throws && !returns) return result;
    const fields = { state: object(index(keys, identity, k => emit(s, f.node, c.fields.get(k)))) };
    if (throws) fields.thrown = c.thrown;
    if (returns) fields.answer = result.expr;
    const ref = keep(s, f.method, object(fields));
    for (const k of keys) write(c.fields, k, scalar(ref('state.' + k)));
    if (throws) c.thrown = ref('thrown');
    return returns ? scalar(ref('answer')) : result;
  }

  function statement(s, node) {
    const { c, frame: current } = s;
    switch (node.type) {
      case 'BlockStatement': {
        const env = scope(s.env);
        for (const f of node.body.filter(x => x.type === 'FunctionDeclaration'))
          env.vars.set(f.id.name, closure(f, env, f.id.name));
        for (const child of node.body) statement({ ...s, env }, child);
        break;
      }
      case 'FunctionDeclaration': case 'EmptyStatement': break;
      case 'ExpressionStatement': read(s, node.expression); break;
      case 'VariableDeclaration':
        for (const d of node.declarations) {
          let v = read(s, d.init);
          if (d.id.name && v.expr && typeof v.expr === 'object' && !['path', 'literal'].includes(v.expr.op))
            v = scalar(keep(s, d.id.name, choose(guard(s), v.expr, null))(), v.kind);
          bind(s, s.env, d.id, v);
        }
        break;
      case 'IfStatement': {
        const value = expression(s, node.test), rule = ruleFor(node);
        credit(s, node, rule);
        mark(s, node, rule, 'when');
        const cond = test(s, value);
        const branch = (child, pred) => statement({ ...s, pc: test(s, and(s.pc, pred)) }, child);
        branch(node.consequent, cond);
        if (node.alternate) branch(node.alternate, not(cond));
        break;
      }
      case 'ReturnStatement': {
        const when = and(s.pc, current.live);
        let value = read(s, node.argument);
        if (current.owner) {
          const save = changes.length;
          replay(s, node);
          value = scalar(emit(s, node, value));
          restore(save);
        }
        current.answer = !current.answer && when === true ? value : scalar(choose(when, emit(s, node, value),
          current.answer && emit(s, node, current.answer)));
        current.live = s.pc === current.start ? false : test(s, and(current.live, not(when)));
        break;
      }
      case 'ThrowStatement': {
        const arg = node.argument, message = arg.type === 'NewExpression' ? arg.arguments[0] : arg;
        const when = guard(s);
        if (message?.type !== 'Literal') return hole(s, node);
        c.throws.push({ message: message.value, when });
        mark(s, node, ruleFor(node), 'failure');
        c.thrown = test(s, or(c.thrown, when));
        break;
      }
      case 'ForStatement': case 'WhileStatement': case 'ForOfStatement': iterate(s, node); break;
      default: hole(s, node);
    }
  }

  // A speculative round identifies the bindings that cross a loop or event.
  // Keep append-only segments separate so a round never copies the prefix twice.
  function inspect(s, run, inline = s.c.inline) {
    const offset = changes.length, time = serial, count = holes.length, previous = new Set(seen);
    const trial = inner(s);
    Object.assign(trial.c, { inline, thrown: s.c.thrown, forms: [], counts: new Map(s.c.counts) });
    run(trial);
    const groups = new Map(), used = new Set(), carry = [];
    for (const { map, key, old } of changes.slice(offset)) {
      if (!groups.has(map)) groups.set(map, new Map());
      const g = groups.get(map);
      if (!g.has(key)) g.set(key, old);
    }
    for (const [map, g] of groups) {
      const heap = map === s.c.heap, own = map === s.c.fields;
      if (!heap && !own && !(born.get(map) <= time)) continue;
      for (const [key, old] of g) {
        const now = map.get(key);
        if (old === now || (!heap && !own && !old)) continue;
        let base = key.replace(/^#/, '_');
        if (heap) {
          const [id, kind, attr] = key.split('.');
          if (kind === 'on' || born.get(id) > time) continue;
          base = attr ? (labels.get(id) ?? id) + '_' + attr : labels.get(id) ?? key.replaceAll('.', '_');
        }
        let name = base, suffix = 1;
        while (used.has(name)) name = base + '_' + ++suffix;
        used.add(name);
        const seq = now.kind === 'sequence';
        const head = seq && old?.parts.every((p, i) => p === now.parts[i]) ? old.parts : null;
        carry.push({ map, key, name, seq, head, before: old ?? (own ? selfField(key) : scalar(null)) });
      }
    }
    restore(offset);
    holes.length = count;
    for (const entry of seen) if (!previous.has(entry)) seen.delete(entry);
    return { carry, trial };
  }
  function install(carry, ref) {
    for (const { map, key, name, seq, head } of carry) {
      const value = ref(name);
      write(map, key, seq ? sequence([...(head ?? []), segment(value)]) : scalar(value));
    }
  }
  function accumulator(s, node, carry, id) {
    const initial = index(carry, x => x.name, x => x.head ? empty : emit(s, node, x.before));
    install(carry, name => path(name, id));
    return initial;
  }
  function nextFields(s, node, carry) {
    return index(carry, x => x.name, x => {
      const current = x.map.get(x.key) ?? scalar(null);
      if (!x.head) return emit(s, node, current);
      if (!x.head.every((v, i) => v === current.parts[i])) return hole(s, node);
      return listOf(s, node, current.parts.slice(x.head.length));
    });
  }
  function iterate(s, node) {
    const each = node.type === 'ForOfStatement';
    const loop = each ? s : { ...s, env: scope(s.env) };
    let from, as, acc;
    if (each) {
      from = expression(s, node.right);
      as = fresh('x');
      acc = fresh('acc');
    } else if (node.init) {
      if (node.init.type === 'VariableDeclaration') statement(loop, node.init);
      else read(loop, node.init);
    }
    function round(sub) {
      if (each) {
        const env = scope(sub.env);
        bind(sub, env, node.left.declarations?.[0]?.id ?? node.left, scalar(path('', as)));
        sub = { ...sub, env };
      }
      statement(sub, node.body);
      if (node.update) read(sub, node.update);
    }
    const { carry } = inspect(loop, round);
    if (!each) acc = '$loop' + ++s.c.loops;
    const initial = accumulator(s, node, carry, acc);
    const body = inner(loop), condition = inner(loop);
    const predicate = node.test ? wrap(condition, expression(condition, node.test)) : true;
    round(body);
    if (body.c.throws.length || body.frame.live !== true) hole(s, node);
    const r = ruleFor(node);
    if (!r) return hole(s, node);
    credit(s, node, r);
    const fields = nextFields(body, node, carry);
    if (body.c.raises.length) {
      body.c.raises.unshift({ list: path('raises', acc) });
      initial.raises = empty;
      fields.raises = raised(body, node);
    }
    const expr = { ...r.sej, initial: object(initial), value: wrap(body, object(fields)),
      ...(each ? { from, as, into: acc } : { as: acc, while: predicate }) };
    const ref = keep(s, each ? 'each' : 'loop', choose(guard(s), expr, expr.initial), each ? undefined : s.c.loops);
    install(carry, ref);
    if (body.c.raises.length) s.c.raises.push({ list: ref('raises') });
  }

  // A view is a graph of symbolic values. No DOM or application code runs here.
  function spread(s, value) {
    if (value.kind === 'list') return s.c.heap.get(value.id + '.items').parts;
    return Object.hasOwn(value, 'expr') ? [segment(value.expr)] : [part(value)];
  }
  const children = (s, nodes) => nodes.flatMap(x => x?.type === 'SpreadElement'
    ? spread(s, read(s, x.argument)) : [part(read(s, x))]);
  function create(s, node, r, select) {
    const spec = r.sej.$element;
    if (!spec) {
      const id = 'l' + ++uid;
      born.set(id, ++serial);
      write(s.c.heap, id + '.items', sequence(children(s, select(r.sej.$list))));
      mark(s, node, r, 'op:array');
      return { id, kind: 'list' };
    }
    const tag = expression(s, select(spec.tag)), props = spec.attributes && select(spec.attributes);
    const attrs = [], events = [], kids = [];
    if (props && props.type !== 'ObjectExpression') hole(s, props);
    for (const p of props?.properties ?? []) {
      if (p.type !== 'Property' || p.computed) { hole(s, p); continue; }
      const key = keyOf(p.key);
      if (key === spec.text) {
        const content = expression(s, p.value);
        if (content !== null) kids.push(part(scalar(text(content))));
      } else if (spec.listeners && key.startsWith(spec.listeners)) events.push([key.slice(spec.listeners.length), p.value]);
      else attrs.push([key, expression(s, p.value)]);
    }
    const id = 'e' + ++uid, child = spec.children && select(spec.children);
    born.set(id, ++serial);
    elements.set(id, { tag, attrs });
    if (child) kids.push(...spread(s, read(s, child)));
    write(s.c.heap, id + '.kids', sequence(kids));
    mark(s, node, r, 'draw:element');
    for (const [name, f] of events) listen(s, node, r, id, name, read(s, f));
    return { kind: 'el', id };
  }
  function render(s, node, id) {
    const el = elements.get(id), heap = s.c.heap, prefix = id + '.prop.';
    const attrs = [object(record(el.attrs))];
    for (const [key, value] of heap) {
      if (!key.startsWith(prefix)) continue;
      const { kind, attr } = boundary.view.reflects[key.slice(prefix.length)], expr = emit(s, node, value);
      if (kind === 'text') attrs.push(object({ [attr]: expr }));
      if (kind === 'boolean' && expr !== null && expr !== false)
        attrs.push(choose(expr, object({ [attr]: '' }), object({})));
    }
    const result = { tag: el.tag, attrs: attrs.length > 1 ? merge(...attrs) : attrs[0],
      children: emit(s, node, heap.get(id + '.kids')) };
    const listeners = heap.get(id + '.on');
    if (listeners?.length) result.on = object(record(listeners));
    return object(result);
  }
  function instance(name, at) {
    const counter = scope().vars;
    counter.set('#made', scalar(0));
    return { name, at, counter, listeners: [] };
  }
  function makeInstance(s, node, target, args) {
    const { counter, at } = s.instance;
    const next = { op: 'add', left: counter.get('#made').expr, right: 1 };
    write(counter, '#made', scalar(next));
    const location = { op: 'format', template: '{0}/{1}', values: { 0: at, 1: next } };
    mark(s, node, viewRule, 'draw:instance');
    if (!recursive.has(target.name)) return invoke(s, target, args, instance(target.name, location));
    const id = kebab(target.name), f = target.node;
    if (!named.has(id)) {
      named.set(id, null);
      const sub = start(''), offset = s.c.forms.length;
      Object.assign(sub.c, { forms: s.c.forms, inline: true, id: s.c.id });
      sub.instance = sub.frame.owner = instance(target.name, path('path'));
      f.params.forEach((p, i) => bind(sub, sub.env, p, scalar(path(param(p, i)))));
      statement(sub, f.body);
      if (sub.frame.live !== false) replay(sub, f);
      named.set(id, { id, expression: wrap(sub, sub.frame.answer && emit(sub, f, sub.frame.answer)) });
      claim(sub.c, 'named:' + id, offset);
    }
    const values = index(f.params, param, (_, i) => args[i] ? emit(s, node, args[i]) : null);
    return scalar({ op: 'call', target: id, value: object({ ...values, path: location, instances: path('instances') }) });
  }
  function listen(s, node, r, id, event, listener) {
    if (listener.kind !== 'fn') return hole(s, node);
    const probe = { id, entry: '$event', reads: new Set() };
    const { trial, carry } = inspect(s, sub => {
      sub.c.listener = probe;
      invoke(sub, listener, [{ kind: 'event' }]);
    }, true);
    const [raise] = trial.c.raises, reads = [...probe.reads];
    let binding;
    if (!carry.length && trial.c.raises.length === 1 && raise.when === true && !raise.list) {
      binding = { port: raise.port, with: wrap(trial, raise.with) };
    } else {
      if (raise) hole(s, node);
      const { listeners, name, at } = s.instance;
      const stem = [kebab(name), labels.get(id) ?? elements.get(id).tag, event].join('-');
      let port = stem, suffix = 1;
      while (listeners.some(l => l.port === port && listener !== l.listener)) port = stem + '-' + ++suffix;
      listeners.push({ id, listener, port, reads });
      if (!ports[port]) eventPort(port, reads, node);
      binding = { port, with: object({ path: at }) };
      if (reads.length) binding.read = literal(reads);
    }
    if (probe.prevent) binding.prevent = true;
    const key = id + '.on';
    write(s.c.heap, key, [...(s.c.heap.get(key) ?? []), [event, choose(guard(s), object(binding), null)]]);
    mark(s, node, r, 'draw:listen');
  }
  function history(at) {
    const value = { op: 'lookup', value: path('instances'), path: at };
    return choose(is(value, 'array'), value, empty);
  }
  function eventPort(port, reads, node) {
    const s = start(port), says = boundary.view.heardSays.replace('{port}', port);
    s.c.steps.push({ name: 'log', expression: history(path('path')) });
    mark(s, node, viewRule, 'draw:heard');
    claim(s.c, 'log');
    const entry = object({ on: port, read: path('read') });
    const pair = object({ key: path('path'), value: concat([path('log'), array([entry])]) });
    const instances = merge(path('instances'), { op: 'object-from-entries', value: array([pair]) });
    const source = finish(s, port, object({ instances, raises: empty }), [typed('instances'), 'path', 'read'], says);
    ports[port] = { says, source, given: object({ instances: path(state + '.instances', 'state'),
      path: path('path', 'event'), read: object(events(reads)) }), commit: state + '.instances', answer: 'instances', raises: 'raises' };
  }
  function replay(s, node) {
    const owner = s.frame.owner;
    if (!owner?.listeners.length) return;
    const heap = s.c.heap, listeners = owner.listeners;
    for (const l of listeners) for (const key of l.reads) {
      const prop = l.id + '.prop.' + key;
      if (!heap.has(prop)) write(heap, prop, scalar(null));
    }
    const as = fresh('e'), into = fresh('acc');
    function handle(sub, l) {
      for (const key of l.reads) write(heap, l.id + '.prop.' + key, scalar(path('read.' + key, as)));
      sub.c.listener = { id: l.id, entry: as, reads: new Set() };
      invoke(sub, l.listener, [{ kind: 'event' }]);
    }
    const { carry } = inspect(s, sub => listeners.forEach(l => handle(sub, l)), true);
    const initial = object(accumulator(s, node, carry, into)), save = changes.length;
    let value = object(index(carry, x => x.name, x => path(x.name, into)));
    for (const l of [...listeners].reverse()) {
      const sub = inner(s);
      handle(sub, l);
      if (sub.c.raises.length || sub.c.throws.length) hole(s, node);
      const result = wrap(sub, object(nextFields(sub, node, carry)));
      restore(save);
      value = choose(equal(path('on', as), l.port), result, value);
    }
    mark(s, node, viewRule, 'draw:replay');
    install(carry, keep(s, 'heard', { op: 'fold', from: history(owner.at), as, into, initial, value }));
  }

  // Only names, types and declared crash outcomes cross the model boundary.
  const typed = name => ({ name, type: 'object' });
  const events = keys => index(keys, identity, k => path(k, 'event'));
  const modelNames = model.names ?? {};
  function finish(s, port, answer, inputs, intent) {
    const { c } = s, id = c.id;
    const extra = (model.failures ?? []).filter(f => f.source === id);
    const outcomes = c.throws.map(f => ({
      id: modelNames[id + '#' + f.message] ?? upper(f.message), classification: 'failure', when: f.when,
    }));
    outcomes.push(...extra.map(f => ({ id: f.id, classification: 'failure', when: f.when })));
    outcomes.push({ id: modelNames[id + '#done'] ?? boundary.success.replace('{PORT}', upper(port)),
      classification: 'success', when: true });
    claim(c, 'answer');
    let thrown = 0;
    for (const f of c.forms) if (f.form === 'failure') f.at = 'outcome:' + outcomes[thrown++].id;
    const modelForm = (form, at) => c.forms.push({ form, by: 'model', at });
    for (const o of outcomes) if (entries(modelNames).some(([k, name]) => name === o.id && k.startsWith(id + '#')))
      modelForm('name', 'outcome:' + o.id);
    for (const f of extra) modelForm('failure', 'outcome:' + f.id);
    const given = inputs.map(name => {
      if (typeof name !== 'string') return name;
      const type = model.types?.[id]?.[name];
      if (!type) return { name };
      modelForm('type:' + name, 'given');
      return { name, type };
    });
    c.steps.push({ name: 'answer', expression: choose(not(c.thrown), answer, null) });
    sources[id] = { id, intent, given, steps: c.steps, outcomes };
    trace[id] = c.forms;
    return id;
  }
  function connect(port, source, says, data, includeState = false) {
    const fields = includeState ? { [state]: path(state, 'state'), ...events(data) } : events(data);
    ports[port] = { says, source, given: object(fields), commit: state, answer: state, raises: 'raises' };
  }
  const declared = syntax.body.map(x => x.type.startsWith('Export') ? x.declaration : x).filter(Boolean);
  const exports = syntax.body.filter(x => x.type.startsWith('Export')).map(x => x.declaration).filter(Boolean);
  const machine = exports.find(x => boundary.machine.node.includes(x.type));
  const throws = Object.create(null);
  visit(syntax, node => {
    if (node.type === 'CallExpression') called.add(dotted(node.callee).replace(/^this\./, ''));
    if (node.type === 'ThrowStatement' && node.argument.type === 'NewExpression') {
      const message = node.argument.arguments[0]?.value;
      if (typeof message === 'string') throws[message] = entries(modelNames).find(([k]) => k.endsWith('#' + message))?.[1] ?? upper(message);
    }
  });
  const views = [];
  function parameter(s, b, data, key) {
    if (called.has(key)) {
      s.env.vars.set(key, output(key));
      ports[key] ??= { says: b.handed.replace('{name}', key), out: true };
      return { param: key, port: key };
    }
    data.push(key);
    s.env.vars.set(key, scalar(path(key)));
    return { param: key, data: true };
  }
  function machineBoundary(b) {
    const call = machine.id.name;
    state = b.state.replace('{class}', lowerFirst(call));
    let ctor;
    for (const m of machine.body.body) {
      if (m.type !== 'MethodDefinition') continue;
      if (m.kind === 'constructor') ctor = m.value;
      else if (m.kind === 'method') methods.set(m.key.name, m.value);
      else if (m.kind === 'get') getters.set(m.key.name, m.value);
    }
    const load = start(b.load), inputs = [], construct = [], params = ctor?.params ?? [];
    for (const p of params) {
      if (p.type === 'Identifier') construct.push(parameter(load, b, inputs, p.name));
      else if (p.left?.type === 'ObjectPattern') {
        const options = [];
        for (const prop of p.left.properties) {
          const key = keyOf(prop.key), fallback = prop.value.right;
          if (fn(fallback)) {
            let host = null;
            visit(fallback, child => {
              if (host) return false;
              const spec = ruleFor(child)?.sej;
              if (!spec?.provider) return;
              host = { provider: spec.provider };
              if (spec.request?.op === 'object') host.request = Object.keys(spec.request.fields)[0];
            });
            options.push({ key, host });
            load.env.vars.set(key, closure(fallback, root));
          } else {
            inputs.push(key);
            options.push({ key, data: true });
            load.env.vars.set(key, scalar(fallback ? choose(is(path(key), 'null'), fallback.value, path(key)) : path(key)));
          }
        }
        construct.push({ options });
      } else hole(load, p);
    }
    if (ctor) statement(load, ctor.body);
    const fields = s => object(record([...s.c.fields].map(([key, v]) => [key, v.expr ?? null])));
    const source = finish(load, b.load, object({ [state]: fields(load), raises: empty }), inputs, b.loadSays);
    connect(b.load, source, 'new ' + call + '(' + params.flatMap(names).join(', ') + ')', inputs);
    for (const [name, f] of [...methods, ...getters]) {
      const s = start(name, new Map(load.c.callbacks)), data = [], getter = getters.has(name);
      let current = path(state);
      if (getter) {
        const port = b.answers.replace('{name}', name);
        const result = invoke(s, closure(f, root), []);
        s.c.raises.push({ port, when: true, with: emit(s, f, result) });
        ports[port] = { says: b.answersSays.replace('{name}', name), out: true };
      } else {
        for (const key of f.params.flatMap(names)) parameter(s, b, data, key);
        statement(s, f.body);
        if (s.c.fields.size) current = merge(current, fields(s));
      }
      const intent = (getter ? b.getterSays : b.methodSays).replace('{name}', name);
      const id = finish(s, name, object({ [state]: current, raises: raised(s, f) }), [typed(state), ...data], intent);
      connect(name, id, getter ? 'the ' + name + ' getter' : name + '(' + data.join(', ') + ')', data, true);
    }
    return { kind: 'machine', call, state, construct, throws };
  }

  function viewBoundary(b) {
    let draw;
    for (const f of declared.filter(x => x.type === 'FunctionDeclaration')) {
      const name = f.id.name, local = new Set(f.params.flatMap(names));
      root.vars.set(name, closure(f, root, name));
      visit(f.body, child => {
        if (child.type === 'CallExpression' && child.callee.name === name) recursive.add(name);
      });
      visit(f.body, child => {
        if (fn(child)) {
          if (child.id) local.add(child.id.name);
          return false;
        }
        if (child.type === 'VariableDeclarator') names(child.id).forEach(k => local.add(k));
      });
      visit(f.body, child => {
        if (child.type === 'CallExpression') {
          const spec = ruleFor(child)?.sej;
          if (!draw && exports.includes(f) && child.callee.object?.name === f.params[0]?.name &&
              (spec?.$append || spec?.$replace)) draw = f;
        }
        if (!fn(child)) return;
        visit(child.body, x => {
          const spec = x.type === 'CallExpression' && ruleFor(x)?.sej;
          let target = x.type === 'AssignmentExpression' ? x.left : x.type === 'UpdateExpression' ? x.argument
            : spec?.$append || spec?.$replace || spec?.$push ? x.callee.object : null;
          while (target?.object || target?.expression) target = target.object ?? target.expression;
          if (local.has(target?.name)) persistent.add(name);
        });
        return false;
      });
    }
    if (!draw) throw Error('No matching module boundary');
    const call = draw.id.name, open = draw.params.map(param), port = kebab(call);
    state = b.state.replace('{function}', lowerFirst(call));
    const region = b.region.replace('{function}', port);
    const s = start(port), data = [], out = Object.create(null);
    for (const k of open.slice(1)) if (parameter(s, b, data, k).port) out[k] = k;
    const initial = object({ ...index(data, identity, k => path(k)), instances: literal({}) });
    const openId = finish(start(b.open), b.open, object({ [state]: initial, raises: empty }), data, b.openSays);
    connect(b.open, openId, call + '(' + open.join(', ') + ')', data);
    s.instance = s.frame.owner = instance(call, b.root);
    s.env.vars.set(open[0], { kind: 'el', id: 'region' });
    born.set('region', ++serial);
    labels.set('region', open[0]);
    write(s.c.heap, 'region.kids', sequence([]));
    statement(s, draw.body);
    replay(s, draw);
    s.c.steps.push({ name: 'view', expression: emit(s, draw, s.c.heap.get('region.kids')) });
    claim(s.c, 'view');
    s.c.steps.push({ name: 'drawn', provider: b.draw.provider, expression: object({ region, view: path('view') }) });
    mark(s, draw, viewRule, 'provider:' + b.draw.provider);
    claim(s.c, 'drawn');
    const source = finish(s, port, path('drawn'), [...data, typed('instances')], b.drawSays.replace('{name}', call));
    if (named.size) sources[source].named = [...named.values()];
    const given = object(index([...data, 'instances'], identity, key => path(state + '.' + key, 'state')));
    views.push({ region, source, when: is(path(state, 'state'), 'object'), given });
    return { kind: 'view', call, region, state, open, out, throws };
  }
  const original = machine ? machineBoundary(boundary.machine) : viewBoundary(boundary.view);
  return { n, sources, trace, holes, app: { state: { [state]: null }, views, ports }, original };
};
