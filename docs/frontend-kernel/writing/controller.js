// A page factory returns a record of methods. Each method, event listener and
// callback is a source. Its branches, guards, argument lists, completion and
// exception paths are SEJ. A binding can retain a caller-owned identity. No
// syntax, source text or function object crosses a scenario boundary.
function writeController(spec) {
  if (!spec || n < 30 || !request.path || request.project || !request.tree || request.linkOnly ||
      request.checkInitialization || exports.length !== 1) return;
  const owner = exports[0];
  if (owner?.type !== 'FunctionDeclaration' || owner.async || owner.generator ||
      !owner.id || owner.params.length !== 1 || owner.params[0].type !== 'Identifier') return;
  const api = owner.body.body.at(-1)?.argument;
  if (api?.type !== 'ObjectExpression' || !api.properties.some(p => fn(p.value))) return;
  // Resolve only named imports with a measured implementation and an
  // explicit page binding. A partial library never supplies an invented port.
  const imports = new Map(), definitions = new Map(), shared = new Set([owner.params[0].name]);
  const bindings = [];
  for (const item of syntax.body) {
    if (item.type === 'ImportDeclaration' && item.specifiers.length) {
      const target = request.tree(request.path, item.source.value);
      if (!target?.syntax || !Object.hasOwn(spec.imports, target.path)) return;
      const found = new Set();
      for (const e of target.syntax.body) if (e.type === 'ExportNamedDeclaration') {
        if (e.declaration?.id) found.add(e.declaration.id.name);
        for (const d of e.declaration?.declarations ?? []) found.add(d.id.name);
        for (const p of e.specifiers ?? []) found.add(p.exported.name);
      }
      for (const s of item.specifiers) {
        const name = s.imported?.name;
        if (!found.has(name) || !spec.imports[target.path].includes(name)) return;
        const link = { path: target.path, digest: target.digest, name, local: s.local.name };
        imports.set(link.local, link);
        bindings.push(link);
      }
    } else if (item.type === 'ExportNamedDeclaration' && item.declaration === owner) continue;
    else if (item.type === 'VariableDeclaration' && item.kind === 'const' &&
        item.declarations.every(d => d.id.name && fn(d.init))) {
      for (const d of item.declarations) definitions.set(d.id.name, d.init);
    } else return;
  }
  if (!bindings.length) return;
  for (const item of owner.body.body) {
    if (item.type === 'FunctionDeclaration') definitions.set(item.id.name, item);
    if (item.type === 'VariableDeclaration') for (const d of item.declarations) {
      if (!d.id.name) return;
      if (fn(d.init) && item.kind === 'const') definitions.set(d.id.name, d.init);
      else shared.add(d.id.name);
    }
  }
  if (![...bindings].some(b => spec.construct.includes(b.name))) return;
  const missing = x => { const e = Error(x.type + ' at ' + x.loc.start.line); e.unwritten = x; throw e; };
  const validKey = (x, name) => {
    if (!name || ['__proto__', 'prototype', 'constructor', 'caller', 'callee', 'arguments'].includes(name)) missing(x);
    return name;
  };
  const top = new Map(), pending = [], held = new Set();
  const scenarios = {}, credits = {}, eventsByName = {}, entries = {};
  function register(f, label, captured = []) {
    const base = kebab(label).replace(/[^a-z0-9-]/g, '-').replace(/^-+/, '') || 'callback';
    let port = /^[a-z]/.test(base) ? base : 'on-' + base;
    for (let k = 2; held.has(port); k++) port = base + '-' + k;
    held.add(port);
    pending.push({ f, port, captured, label });
    return port;
  }
  const main = register(owner, owner.id.name);
  for (const [key, f] of definitions) top.set(key, register(f, key));
  const absent = literal({ absent: true });
  const eq = (left, right) => ({ op: 'structural-equals', left, right });
  const emptyValue = x => or(eq(x, absent), eq(x, null));
  const yes = x => and(not(eq(x, absent)), choose(x, true, false));
  const rule = id => spec.rules.find(r => r.id === 'controller-' + id);
  const prefix = file.replace(/\.m?js$/, '').replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase();
  function compile({ f, port, captured, label }) {
    if (f.generator || f.params.some(p => !(p.name || p.type === 'AssignmentPattern' && p.left.name))) missing(f);
    const params = f.params.map(p => validKey(p, p.name ?? p.left.name));
    const id = prefix + '-' + port;
    if (params.includes('captures') || id.length > 120) missing(f);
    const forms = [], steps = [], given = [], frame = new Map();
    const completion = 'completion';
    let active = true, ended = null, index = 0, catching = 0, canReject = false;
    const unique = stem => {
      let name;
      do name = stem + '-' + ++index; while (params.includes(name));
      return name;
    };
    function add(x, name, step, why, form) {
      steps.push({ name, ...step });
      const r = rule(why);
      forms.push({ form, by: 'rule', rule: r.id, n, of: r.of, line: x.loc.start.line, at: name });
      return path(name);
    }
    const live = () => ended === null ? active : and(active, eq(ended, null));
    const saved = (x, stem, value, why = 'value') => add(x, unique(stem),
      { expression: value?.op ? value : { op: 'literal', value } }, why, 'op:' + (value?.op ?? 'literal'));
    const compute = (x, value) => saved(x, 'value', choose(live(), value, null));
    function under(x, guard, work) {
      const was = active;
      active = saved(x, 'when', and(was, guard), 'test');
      const result = work();
      active = was;
      return result;
    }
    function end(x, kind, value, condition = live()) {
      ended = saved(x, completion, choose(condition, object({ kind, value }), ended), 'test');
    }
    // The frontend profiles are fixed by the binding. Only an explicit
    // await suspends a port. A promise passed on is an opaque reference.
    function send(x, op, fields, provider = 'embody') {
      // A rejected wait propagates to the nearest handler or to the caller.
      // A handled exception alone does not declare an escaping failure.
      const guarded = catching || op === 'await';
      if (!catching && op === 'await') canReject = true;
      const request = object({ action: op, ...fields, ...(guarded ? { catch: true } : {}) });
      let expression = request, field = 'value';
      if (provider === 'exchange') expression = object({ operation: op, body: request });
      if (provider === 'timer') {
        const setting = op === 'requestAnimationFrame' || op === 'setTimeout';
        expression = setting ? object({ set: object({ port: op, after: fields.after ?? 0, callback: fields.callback }) })
          : object({ clear: request });
        field = 'id';
      }
      if (provider === 'stream') {
        expression = object({ [op === 'close' ? 'close' : 'open']: request });
        field = 'id';
      }
      if (provider === 'clock') { expression = object({ read: op }); field = 'now'; }
      const guard = live();
      const result = add(x, unique(kebab(op).replace(/[^a-z0-9-]/g, '-')), { expression, provider, ...(guard === true ? {} : { when: guard }) },
        'binding', 'port:' + op);
      if (provider === 'clock') return member(result, field);
      const envelope = member(result, field);
      if (guarded) end(x, 'throw', member(envelope, 'error'), and(live(), eq(member(envelope, 'failed'), true)));
      return member(envelope, 'item');
    }
    const bind = (x, key, values = object({})) => send(x, 'bind', { port: key, captures: values });
    const readField = (x, receiver, name) => send(x, 'read', { receiver, name });
    const setField = (x, receiver, name, value) => send(x, 'write', { receiver, name, value });
    function local(x, label) {
      const names = new Set();
      visit(x, y => { if (y.type === 'Identifier' && frame.has(y.name)) names.add(y.name); });
      const captures = [...names];
      return bind(x, register(x, label || 'on-line-' + x.loc.start.line, captures),
        object(record(captures.map(key => [key, frame.get(key)]))));
    }
    function readName(x) {
      const name = x.name;
      if (name === 'undefined') return absent;
      if (frame.has(name)) return frame.get(name);
      if (shared.has(name)) return send(x, 'take', { name });
      if (top.has(name)) return bind(x, top.get(name));
      if (imports.has(name)) return send(x, 'imported', { name });
      if (name === 'Boolean') return send(x, 'predicate', { name });
      missing(x);
    }
    function assignName(x, value, declare = false) {
      const name = validKey(x, x.name);
      if (!declare && !frame.has(name) && shared.has(name) || f === owner && shared.has(name) && !frame.has(name))
        return send(x, 'keep', { name, value });
      if (!declare && (!frame.has(name) || captured.includes(name))) missing(x);
      const v = saved(x, 'let', choose(live(), value, frame.get(name) ?? absent));
      frame.set(name, v);
      return v;
    }
    function argsOf(args) {
      return array(args.map(a => a.type === 'SpreadElement'
        ? object({ spread: valueOf(a.argument) }) : object({ item: valueOf(a) })));
    }
    function invokeAt(x, chain) {
      const newObject = x.type === 'NewExpression', c = x.callee;
      const simple = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' &&
        c.object.type === 'Identifier' && !c.computed ? c.object.name + '.' + c.property.name : '';
      if (newObject && !imports.has(simple) && !spec.constructors.includes(simple)) missing(x);
      if (imports.has(simple) && !frame.has(simple)) {
        const target = imports.get(simple);
        if (newObject !== spec.construct.includes(target.name)) missing(x);
        return send(x, newObject ? 'construct' : 'import', { name: simple, args: argsOf(x.arguments) },
          ['readView', 'createViewRuntime'].includes(target.name) ? 'exchange' : 'embody');
      }
      if (spec.statics.includes(simple) || newObject) {
        if (simple === 'performance.now' || simple === 'Date.now') return send(x, simple === 'Date.now' ? 'wall' : 'now', {}, 'clock');
        if (['requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout'].includes(simple)) {
          const [a, b] = x.arguments;
          return send(x, simple, { callback: valueOf(a), ...(b ? { after: valueOf(b) } : {}) }, 'timer');
        }
        if (simple === 'Boolean' && x.arguments.length === 1) return compute(x, yes(valueOf(x.arguments[0])));
        if (simple === 'Number.isFinite' && x.arguments.length === 1) return compute(x, is(valueOf(x.arguments[0]), 'number'));
        return send(x, newObject ? 'create' : 'static', { name: simple, args: argsOf(x.arguments) },
          simple === 'EventSource' ? 'stream' : simple === 'fetch' ? 'exchange' : 'embody');
      }
      if (c.type === 'Identifier' && top.has(simple) && !frame.has(simple)) {
        return send(x, 'raise', { port: top.get(simple), args: argsOf(x.arguments) });
      }
      if (c.type !== 'MemberExpression' || c.computed) missing(x);
      const name = validKey(c, c.property.name), receiver = valueOf(c.object, chain);
      const caller = c.object.type === 'Identifier' && c.object.name === owner.params[0].name;
      if (!(caller ? spec.caller : spec.methods).includes(name)) missing(x);
      const call = () => send(x, name === 'close' ? 'close' : caller ? 'caller' : 'method',
        { receiver, name, optional: !!x.optional, args: argsOf(x.arguments) }, name === 'close' ? 'stream' : 'embody');
      if (!chain && !c.optional) return call();
      const called = under(x, not(emptyValue(receiver)), call);
      return compute(x, choose(emptyValue(receiver), absent, called));
    }
    function valueOf(x, chain = false, hint) {
      if (!x) return absent;
      if (fn(x)) return local(x, hint);
      switch (x.type) {
        case 'Literal':
          if (x.regex) {
            if (x.regex.flags !== 'g' || !/^\([a-z]\+\)$/.test(x.regex.pattern)) missing(x);
            return send(x, 'pattern', { pattern: x.regex.pattern });
          }
          if (x.bigint) missing(x);
          return x.value;
        case 'Identifier': return readName(x);
        case 'ChainExpression': return valueOf(x.expression, true);
        case 'MemberExpression': {
          const receiver = valueOf(x.object, chain);
          const read = () => readField(x, receiver, x.computed ? valueOf(x.property) : validKey(x, x.property.name));
          if (!chain && !x.optional) return read();
          const found = under(x, not(emptyValue(receiver)), read);
          return compute(x, choose(emptyValue(receiver), absent, found));
        }
        case 'ObjectExpression': {
          const parts = x.properties.map(p => {
            if (p.type === 'SpreadElement') return object({ spread: valueOf(p.argument) });
            if (p.computed || p.kind !== 'init') missing(p);
            const key = validKey(p, keyOf(p.key));
            return object({ key, item: valueOf(p.value, false, key) });
          });
          return send(x, 'record', { parts: array(parts) });
        }
        case 'ArrayExpression': return send(x, 'list', { parts: argsOf(x.elements) });
        case 'TemplateLiteral': {
          const items = [x.quasis[0].value.cooked];
          x.expressions.forEach((e, i) => {
            const v = valueOf(e);
            items.push(choose(eq(v, absent), 'undefined', text(v)), x.quasis[i + 1].value.cooked);
          });
          return compute(x, { op: 'join', separator: '', value: array(items) });
        }
        case 'UnaryExpression': {
          const v = valueOf(x.argument);
          if (x.operator === '!') return compute(x, not(yes(v)));
          if (x.operator === 'typeof') return compute(x, choose(eq(v, absent), 'undefined', { op: 'type', value: v }));
          if (x.operator === '-' && typeof v === 'number') return -v;
          missing(x);
        }
        case 'BinaryExpression': {
          const a = valueOf(x.left), b = valueOf(x.right), op = x.operator;
          if (op === '===') return compute(x, eq(a, b));
          if (op === '!==') return compute(x, not(eq(a, b)));
          if (['<','>','<=','>='].includes(op)) {
            const leftFirst = op === '>' || op === '<=';
            const gt = { op: 'greater-than', left: leftFirst ? a : b, right: leftFirst ? b : a };
            return compute(x, choose(or(emptyValue(a), emptyValue(b)), false, op.length === 1 ? gt : not(gt)));
          }
          if (!Object.hasOwn(spec.arithmetic, op)) missing(x);
          return compute(x, { op: spec.arithmetic[op], left: a, right: b });
        }
        case 'LogicalExpression': {
          const left = valueOf(x.left), op = x.operator;
          const more = saved(x, 'test', op === '??' ? emptyValue(left) : op === '&&' ? yes(left) : not(yes(left)), 'test');
          const right = under(x, more, () => valueOf(x.right));
          return compute(x, choose(more, right, left));
        }
        case 'ConditionalExpression': {
          const test = saved(x.test, 'test', yes(valueOf(x.test)), 'test');
          const a = under(x.consequent, test, () => valueOf(x.consequent));
          const b = under(x.alternate, not(test), () => valueOf(x.alternate));
          return compute(x, choose(test, a, b));
        }
        case 'AssignmentExpression': {
          if (x.operator !== '=') missing(x);
          const left = x.left;
          if (left.type === 'Identifier') return assignName(left, valueOf(x.right));
          if (left.type !== 'MemberExpression' || left.computed) missing(x);
          const receiver = valueOf(left.object), name = validKey(left, left.property.name);
          return setField(x, receiver, name, valueOf(x.right, false, name));
        }
        case 'UpdateExpression': {
          if (x.argument.type !== 'Identifier' || x.operator !== '++') missing(x);
          const prior = readName(x.argument);
          const next = assignName(x.argument, compute(x, { op: spec.arithmetic['+'], left: prior, right: 1 }));
          return x.prefix ? next : prior;
        }
        case 'CallExpression': case 'NewExpression': return invokeAt(x, chain);
        case 'AwaitExpression':
          if (!f.async) missing(x);
          return send(x, 'await', { value: valueOf(x.argument) }, 'exchange');
        default: missing(x);
      }
    }
    function block(list) {
      const outer = new Map(frame);
      for (const x of list) execute(x);
      for (const key of frame.keys()) if (!outer.has(key)) frame.delete(key);
    }
    function execute(x) {
      switch (x.type) {
        case 'BlockStatement': block(x.body); break;
        case 'FunctionDeclaration':
          if (f !== owner || definitions.get(x.id.name) !== x) missing(x);
          break;
        case 'VariableDeclaration':
          for (const d of x.declarations) {
            if (!d.id.name) missing(d);
            if (f === owner && definitions.get(d.id.name) === d.init) continue;
            assignName(d.id, valueOf(d.init, false, d.id.name), true);
          }
          break;
        case 'ExpressionStatement': valueOf(x.expression); break;
        case 'IfStatement': {
          const test = saved(x.test, 'test', yes(valueOf(x.test)), 'test');
          under(x.consequent, test, () => execute(x.consequent));
          if (x.alternate) under(x.alternate, not(test), () => execute(x.alternate));
          break;
        }
        case 'ReturnStatement': case 'ThrowStatement':
          if (x.type === 'ThrowStatement' && !catching) canReject = true;
          end(x, x.type === 'ReturnStatement' ? 'return' : 'throw', valueOf(x.argument));
          break;
        case 'TryStatement': {
          if (x.finalizer || !x.handler?.param?.name) missing(x);
          const enter = saved(x, 'enter', live(), 'test');
          catching++;
          execute(x.block);
          catching--;
          const caught = saved(x, 'caught', and(enter, eq(member(ended, 'kind'), 'throw')), 'test');
          const error = member(ended, 'value');
          ended = saved(x, 'resume', choose(caught, null, ended), 'test');
          const key = x.handler.param.name, old = frame.get(key);
          frame.set(key, error);
          under(x.handler, caught, () => execute(x.handler.body));
          if (old) frame.set(key, old); else frame.delete(key);
          break;
        }
        case 'ForOfStatement': {
          const p = x.left.declarations?.[0]?.id;
          if (!p?.name || x.await || x.left.kind !== 'const') missing(x);
          const list = valueOf(x.right);
          const body = { type: 'ArrowFunctionExpression', params: [p], body: x.body.type === 'BlockStatement' ? x.body :
            { type: 'BlockStatement', body: [x.body], loc: x.body.loc }, loc: x.loc };
          const handler = local(body, 'each-line-' + x.loc.start.line);
          send(x, 'each', { list, handler });
          break;
        }
        default: missing(x);
      }
    }
    for (const key of captured) frame.set(key, path('captures.' + key));
    for (const [i, p] of f.params.entries()) {
      const name = params[i];
      let arg = path(name);
      if (p.type === 'AssignmentPattern') {
        const gap = eq(arg, absent);
        const fallback = under(p, gap, () => valueOf(p.right));
        arg = compute(p, choose(gap, fallback, arg));
      }
      if (f === owner) assignName(p, arg, true); else frame.set(name, arg);
      given.push(f === owner ? { name, type: 'object' } : { name });
    }
    if (captured.length) given.push({ name: 'captures', type: 'object' });
    if (f.body.type === 'BlockStatement') block(f.body.body);
    else end(f, 'return', valueOf(f.body));
    const failed = ended === null ? false : eq(member(ended, 'kind'), 'throw');
    add(f, 'answer', { expression: object({ failed, value: ended === null ? absent :
      choose(eq(ended, null), absent, member(ended, 'value')) }) }, 'port', 'answer');
    const outcomes = [];
    if (canReject)
      outcomes.push({ id: 'REJECTED', classification: 'failure', when: path('answer.failed') });
    const extra = (model.failures ?? []).filter(row => row.source === id);
    for (const row of extra) {
      outcomes.push({ id: row.id, classification: 'failure', when: row.when });
      forms.push({ form: 'failure', by: 'model', at: 'outcome:' + row.id });
    }
    const success = model.names?.[id + '#done'];
    outcomes.push({ id: success ?? 'RETURNED', classification: 'success', when: true });
    if (success) forms.push({ form: 'name', by: 'model', at: 'outcome:' + success });
    for (const input of given) {
      const type = model.types?.[id]?.[input.name];
      if (input.type || !type) continue;
      input.type = type;
      forms.push({ form: 'type:' + input.name, by: 'model', at: 'given' });
    }
    entries[port] = { params, async: !!f.async, captured, line: f.loc.start.line, end: f.loc.end.line };
    eventsByName[port] = { says: label, source: id, given: path('', 'event'), answer: 'state', commit: '' };
    credits[id] = forms;
    scenarios[id] = { id, intent: rule('port').says.replace('{name}', () => label), given, steps, outcomes };
  }
  try {
    for (const row of pending) compile(row);
  } catch (error) {
    if (!error.unwritten) throw error;
    return;
  }
  return { n, sources: scenarios, trace: credits, holes: [], app: { state: {}, views: [], ports: eventsByName },
    original: { kind: 'library', call: main, out: { [owner.id.name]: main },
      construct: [{ port: main, params: [{ name: owner.params[0].name, mode: 'slots' }] }], throws: {} },
    controller: { bindings, entries, shared: [...shared] } };
}
