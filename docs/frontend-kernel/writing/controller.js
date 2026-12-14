// A page factory returns a record of methods. Each method, event listener and
// callback is a source. Its branches, guards, argument lists, completion and
// exception paths are SEJ. A binding can retain a caller-owned identity. No
// syntax, source text or function object crosses a scenario boundary.
// From revision 31 a whole module is read the same way when its plain reading
// leaves places as code: its top-level statements are one port that runs once,
// as the module loads, and each export is a port of its own. From revision 32 a
// function's last input may gather the rest of its arguments, as a list.
function writeController(spec, whole) {
  const module = !!whole && n >= 31;
  if (!spec || n < 30 || !request.path || request.project || !request.tree || request.linkOnly ||
      request.checkInitialization || !module && exports.length !== 1) return;
  const loads = [], loaded = [];
  const owner = module ? moduleOwner() : exports[0];
  if (!owner) return;
  if (!module) {
    if (owner?.type !== 'FunctionDeclaration' || owner.async || owner.generator ||
        !owner.id || owner.params.length !== 1 || owner.params[0].type !== 'Identifier') return;
    const api = owner.body.body.at(-1)?.argument;
    if (api?.type !== 'ObjectExpression' || !api.properties.some(p => fn(p.value))) return;
  }
  // The module's own statements, in order, as the body of one function. A JSON
  // import is that function's first wait. Nothing outside the file is added.
  function moduleOwner() {
    const body = [];
    for (const item of syntax.body) {
      if (item.type === 'ImportDeclaration') {
        const kind = (item.attributes ?? item.assertions ?? []).find(a => keyOf(a.key) === 'type')?.value.value;
        if (kind === undefined) continue;
        const [s, ...more] = item.specifiers;
        if (kind !== 'json' || more.length || s?.type !== 'ImportDefaultSpecifier') return;
        const at = { loc: item.loc, start: item.start, end: item.end };
        const options = { type: 'ObjectExpression', ...at, properties: [{ type: 'Property', kind: 'init', ...at,
          key: { type: 'Identifier', name: 'with', ...at }, value: { type: 'ObjectExpression', ...at,
            properties: [{ type: 'Property', kind: 'init', ...at, key: { type: 'Identifier', name: 'type', ...at },
              value: { type: 'Literal', value: 'json', ...at } }] } }] };
        const read = { type: 'MemberExpression', computed: false, optional: false, ...at,
          object: { type: 'AwaitExpression', ...at, argument: { type: 'ImportExpression', ...at, source: item.source, options } },
          property: { type: 'Identifier', name: 'default', ...at } };
        loads.push(s.local.name);
        loaded.push(item.source.value);
        body.push({ type: 'VariableDeclaration', kind: 'const', ...at,
          declarations: [{ type: 'VariableDeclarator', ...at, id: { type: 'Identifier', name: s.local.name, ...at }, init: read }] });
      } else if (item.type === 'ExportNamedDeclaration') {
        if (item.source) return;
        if (item.declaration) body.push(item.declaration);
      } else if (item.type === 'ExportDefaultDeclaration' || item.type === 'ExportAllDeclaration') return;
      else if (item.type !== 'EmptyStatement') body.push(item);
    }
    const first = syntax.body[0], last = syntax.body.at(-1);
    if (!first) return;
    let waits = loads.length > 0;
    const seek = y => {
      if (!y || typeof y !== 'object') return;
      if (Array.isArray(y)) return y.forEach(seek);
      if (!y.type || fn(y)) return;
      if (y.type === 'AwaitExpression') waits = true;
      for (const [k, v] of Object.entries(y)) if (k !== 'loc' && typeof v === 'object') seek(v);
    };
    seek(body);
    return { type: 'FunctionDeclaration', id: { type: 'Identifier', name: 'initialize' }, async: waits, generator: false,
      params: [], body: { type: 'BlockStatement', body }, loc: { start: first.loc.start, end: last.loc.end },
      start: first.start, end: last.end };
  }
  // Resolve only named imports with a measured implementation and an
  // explicit page binding. A partial library never supplies an invented port.
  // A module's named imports are bound to the measured file that exports them.
  const imports = new Map(), definitions = new Map(), shared = new Set(module ? loads : [owner.params[0].name]);
  const bindings = [];
  for (const item of syntax.body) {
    if (item.type === 'ImportDeclaration' && item.specifiers.length) {
      if (module && item.specifiers[0].type === 'ImportDefaultSpecifier' && loads.includes(item.specifiers[0].local.name)) continue;
      const target = request.tree(request.path, item.source.value);
      if (!target?.syntax || !module && !Object.hasOwn(spec.imports, target.path)) return;
      const found = new Set();
      for (const e of target.syntax.body) if (e.type === 'ExportNamedDeclaration') {
        if (e.declaration?.id) found.add(e.declaration.id.name);
        for (const d of e.declaration?.declarations ?? []) {
          found.add(d.id.name);
          if (module) for (const name of names(d.id)) found.add(name);
        }
        for (const p of e.specifiers ?? []) found.add(p.exported.name);
      }
      for (const s of item.specifiers) {
        if (module && s.type !== 'ImportSpecifier') return;
        const name = s.imported?.name;
        if (!found.has(name) || !module && !spec.imports[target.path].includes(name)) return;
        const link = { path: target.path, digest: target.digest, name, local: s.local.name };
        imports.set(link.local, link);
        bindings.push(link);
      }
    } else if (module) continue;
    else if (item.type === 'ExportNamedDeclaration' && item.declaration === owner) continue;
    else if (item.type === 'VariableDeclaration' && item.kind === 'const' &&
        item.declarations.every(d => d.id.name && fn(d.init))) {
      for (const d of item.declarations) definitions.set(d.id.name, d.init);
    } else return;
  }
  if (!bindings.length && !module) return;
  for (const item of owner.body.body) {
    if (item.type === 'FunctionDeclaration') definitions.set(item.id.name, item);
    if (item.type === 'VariableDeclaration') for (const d of item.declarations) {
      if (!d.id.name) {
        if (!module) return;
        for (const name of names(d.id)) shared.add(name);
        continue;
      }
      if (fn(d.init) && item.kind === 'const') definitions.set(d.id.name, d.init);
      else shared.add(d.id.name);
    }
  }
  if (!module && ![...bindings].some(b => spec.construct.includes(b.name))) return;
  const missing = x => { const e = Error(x.type + ' at ' + x.loc.start.line); e.unwritten = x; throw e; };
  const validKey = (x, name) => {
    if (!name || ['__proto__', 'prototype', 'constructor', 'caller', 'callee', 'arguments'].includes(name)) missing(x);
    return name;
  };
  // A module's input that is a pattern, or whose name an input cannot take, is
  // named by its place; the pattern is then read from it.
  const plainName = (p, i) => {
    const name = p.name ?? (p.type === 'AssignmentPattern' ? p.left.name : p.type === 'RestElement' && n >= 32 ? p.argument.name : undefined);
    return name && /^[a-zA-Z][a-zA-Z0-9_]*$/.test(name) &&
      !['__proto__', 'prototype', 'constructor', 'caller', 'callee', 'arguments', 'captures'].includes(name) ? name : 'given-' + (i + 1);
  };
  const top = new Map(), pending = [], held = new Set();
  const scenarios = {}, credits = {}, eventsByName = {}, entries = {};
  function register(f, label, captured = [], cells = []) {
    const base = kebab(label).replace(/[^a-z0-9-]/g, '-').replace(/^-+/, '') || 'callback';
    let port = /^[a-z]/.test(base) ? base : 'on-' + base;
    for (let k = 2; held.has(port); k++) port = base + '-' + k;
    held.add(port);
    pending.push({ f, port, captured, label, ...(cells.length ? { cells } : {}) });
    return port;
  }
  const main = register(owner, owner.id.name);
  for (const [key, f] of definitions) top.set(key, register(f, key));
  // Each export of a module is a port: a function's own, or one that answers
  // the value the module keeps under that name once it has loaded.
  const out = {}, construct = [];
  if (module) {
    const exported = [];
    for (const item of syntax.body) {
      if (item.type !== 'ExportNamedDeclaration') continue;
      const d = item.declaration;
      if (d?.type === 'FunctionDeclaration') exported.push([d.id.name, d.id.name, d]);
      for (const v of d?.declarations ?? []) for (const name of names(v.id)) exported.push([name, name, v]);
      for (const s of item.specifiers) exported.push([s.exported.name ?? s.exported.value, s.local.name, s]);
    }
    if (!exported.length) return;
    construct.push({ port: main, params: [], type: 'function' });
    for (const [name, local, at] of exported) {
      if (Object.hasOwn(out, name)) return;
      const f = definitions.get(local);
      if (f) {
        out[name] = top.get(local);
        construct.push({ port: out[name], params: f.params.map((p, i) => ({ name: plainName(p, i), mode: 'value' })), type: 'function' });
        continue;
      }
      if (!shared.has(local) && !imports.has(local)) return;
      const where = { loc: at.loc, start: at.start, end: at.end };
      out[name] = register({ type: 'ArrowFunctionExpression', params: [], expression: true, ...where,
        body: { type: 'Identifier', name: local, ...where } }, name);
      construct.push({ port: out[name], params: [], type: 'value' });
    }
  }
  const absent = literal({ absent: true });
  const eq = (left, right) => ({ op: 'structural-equals', left, right });
  const emptyValue = x => or(eq(x, absent), eq(x, null));
  const yes = x => and(not(eq(x, absent)), choose(x, true, false));
  const rule = id => spec.rules.find(r => r.id === 'controller-' + id);
  const prefix = file.replace(/\.m?js$/, '').replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase();
  // A local that a nested function or loop body reads, and that changes after
  // it is made, is held in a cell on the page; so is a nested function, which
  // can call itself. Every port that shares the local shares its cell.
  // From revision 32 a name a function declares for its whole body, as an input
  // or in its own statements, is its own, never the one it is made beside.
  function ownNames(g) {
    const own = new Set(g.params.flatMap(p => names(p)));
    if (g.body?.type === 'BlockStatement') for (const s of g.body.body) {
      if (s.type === 'VariableDeclaration') for (const d of s.declarations) for (const k of names(d.id)) own.add(k);
      if (s.type === 'FunctionDeclaration') own.add(s.id.name);
    }
    return own;
  }
  // From revision 32 so is a local that a nested function reads when that
  // function is made before the local is declared: a declared function is made
  // as its block begins, any other function where it stands.
  function cellsOf(f) {
    const own = new Set(), assigned = new Set(), inner = new Set(), hoisted = new Set(), early = new Map(), declaredAt = [];
    for (const p of f.params) for (const k of names(p)) own.add(k);
    const walk = (y, nested, made, begins, theirs) => {
      if (!y || typeof y !== 'object') return;
      if (Array.isArray(y)) { for (const z of y) walk(z, nested, made, begins, theirs); return; }
      if (!y.type) return;
      if (fn(y)) {
        if (!nested && y.type === 'FunctionDeclaration') { own.add(y.id.name); hoisted.add(y.id.name); }
        const at = nested ? made : y.type === 'FunctionDeclaration' ? begins : y.start;
        const mine = n >= 32 ? new Set([...(theirs ?? []), ...ownNames(y)]) : theirs;
        walk(y.params, true, at, begins, mine);
        walk(y.body, true, at, begins, mine);
        return;
      }
      const opens = y.type === 'BlockStatement' && !nested ? y.start : begins;
      if (y.type === 'ForOfStatement') { walk(y.right, nested, made, opens, theirs); walk(y.left, true, nested ? made : y.start, opens, theirs); walk(y.body, true, nested ? made : y.start, opens, theirs); return; }
      if (y.type === 'WhileStatement') { walk(y.test, true, nested ? made : y.start, opens, theirs); walk(y.body, true, nested ? made : y.start, opens, theirs); return; }
      if (y.type === 'ForStatement' && n >= 32) { walk(y.init, nested, made, opens, theirs); for (const z of [y.test, y.update, y.body]) walk(z, true, nested ? made : y.start, opens, theirs); return; }
      if (!nested && y.type === 'VariableDeclarator') for (const k of names(y.id)) { own.add(k); declaredAt.push([k, y.start]); }
      if (!nested && y.type === 'CatchClause' && y.param) for (const k of names(y.param)) own.add(k);
      if (y.type === 'AssignmentExpression') for (const k of names(y.left)) assigned.add(k);
      if (y.type === 'UpdateExpression' && y.argument.type === 'Identifier') assigned.add(y.argument.name);
      if (nested && y.type === 'Identifier') {
        inner.add(y.name);
        if (made !== undefined && !theirs?.has(y.name)) early.set(y.name, Math.min(early.get(y.name) ?? Infinity, made));
      }
      for (const [k, v] of Object.entries(y)) if (k !== 'loc' && v && typeof v === 'object') walk(v, nested, made, opens, theirs);
    };
    walk(f.body, false, undefined, f.body.start, null);
    const before = new Set(n >= 32 ? declaredAt.filter(([k, at]) => early.has(k) && early.get(k) < at).map(([k]) => k) : []);
    return new Set([...own].filter(k => hoisted.has(k) || assigned.has(k) && inner.has(k) || before.has(k)));
  }
  function compile({ f, port, captured, label, cells: carried = [] }) {
    if (f.generator || !module && f.params.some(p => !(p.name || p.type === 'AssignmentPattern' && p.left.name)) ||
        module && f.params.some(p => p.type === 'RestElement') && n < 32) missing(f);
    const params = module ? f.params.map(plainName) : f.params.map(p => validKey(p, p.name ?? p.left.name));
    const id = prefix + '-' + port;
    if (params.includes('captures') || id.length > 120) missing(f);
    const forms = [], steps = [], given = [], frame = new Map();
    const cells = new Set(carried), cellNames = module && f !== owner ? cellsOf(f) : new Set();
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
      const names = new Set(), mine = module && n >= 32 ? ownNames(x) : null;
      visit(x, y => { if (y.type === 'Identifier' && frame.has(y.name) && !mine?.has(y.name)) names.add(y.name); });
      const captures = [...names];
      return bind(x, register(x, label || 'on-line-' + x.loc.start.line, captures, module ? captures.filter(k => cells.has(k)) : []),
        object(record(captures.map(key => [key, frame.get(key)]))));
    }
    const makeCell = (x, value) => send(x, 'record', { parts: array([object({ key: 'value', item: value })]) });
    function readName(x) {
      const name = x.name;
      if (name === 'undefined') return absent;
      if (frame.has(name)) return module && cells.has(name) ? readField(x, frame.get(name), 'value') : frame.get(name);
      if (shared.has(name)) return send(x, 'take', { name });
      if (top.has(name)) return bind(x, top.get(name));
      if (imports.has(name)) return send(x, 'imported', { name });
      if (name === 'Boolean') return send(x, 'predicate', { name });
      if (module && spec.globals?.includes(name)) return send(x, 'global', { name });
      missing(x);
    }
    // A pattern reads each name it binds from the value: a list by place, a
    // record by key, and the rest as a new list or record.
    function bindPattern(p, value, declare) {
      switch (p.type) {
        case 'Identifier': return assignName(p, value, declare);
        case 'AssignmentPattern': {
          const gap = saved(p, 'test', eq(value, absent), 'test');
          const fallback = under(p, gap, () => valueOf(p.right, false, p.left.name));
          return bindPattern(p.left, compute(p, choose(gap, fallback, value)), declare);
        }
        case 'ArrayPattern':
          p.elements.forEach((e, i) => {
            if (!e) return;
            if (e.type === 'RestElement') bindPattern(e.argument, send(e, 'method',
              { receiver: value, name: 'slice', optional: false, args: array([object({ item: i })]) }), declare);
            else bindPattern(e, readField(e, value, i), declare);
          });
          return value;
        case 'ObjectPattern': {
          const taken = [];
          for (const prop of p.properties) {
            if (prop.type === 'RestElement') {
              bindPattern(prop.argument, send(prop, 'rest', { receiver: value, omit: array([...taken]) }), declare);
              continue;
            }
            if (prop.computed) missing(prop);
            const key = validKey(prop, keyOf(prop.key));
            taken.push(key);
            bindPattern(prop.value, readField(prop, value, key), declare);
          }
          return value;
        }
        default: missing(p);
      }
    }
    // An operator the page applies exactly as the language does.
    const operate = (x, name, ...values) => send(x, 'operate', { name, args: array(values.map(item => object({ item }))) });
    function assignName(x, value, declare = false) {
      const name = validKey(x, x.name);
      if (module) {
        if (cells.has(name) && frame.has(name) && (!declare || cellNames.has(name))) return setField(x, frame.get(name), 'value', value);
        if (declare && cellNames.has(name)) {
          frame.set(name, makeCell(x, value));
          cells.add(name);
          return value;
        }
        if (declare) cells.delete(name);
      }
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
        if (!module && newObject !== spec.construct.includes(target.name)) missing(x);
        return send(x, newObject ? 'construct' : 'import', { name: simple, args: argsOf(x.arguments) },
          ['readView', 'createViewRuntime'].includes(target.name) ? 'exchange' : 'embody');
      }
      const base = c.type === 'Identifier' ? c.name : c.object?.name;
      const bound = module && (frame.has(base) || shared.has(base) || top.has(base) || imports.has(base));
      if (bound && newObject) missing(x);
      if (spec.statics.includes(simple) && !bound || newObject) {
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
      // A module calls a function it holds, such as one it was given, as it is.
      if (module && c.type === 'Identifier') {
        const held = readName(c);
        const call = () => send(x, 'apply', { receiver: held, args: argsOf(x.arguments) });
        if (!chain && !x.optional) return call();
        const called = under(x, not(emptyValue(held)), call);
        return compute(x, choose(emptyValue(held), absent, called));
      }
      // From revision 32 a module calls any value it makes, such as a function
      // written where it is called, and a method it names by a value.
      if (module && n >= 32 && !newObject && c.type !== 'MemberExpression') {
        const held = valueOf(c, chain);
        const call = () => send(x, 'apply', { receiver: held, args: argsOf(x.arguments) });
        if (!chain && !x.optional) return call();
        const called = under(x, not(emptyValue(held)), call);
        return compute(x, choose(emptyValue(held), absent, called));
      }
      if (module && n >= 32 && !newObject && c.type === 'MemberExpression' && c.computed) {
        const receiver = valueOf(c.object, chain), name = valueOf(c.property);
        if (typeof name === 'string' && (spec.unsafe ?? []).includes(name)) missing(x);
        const call = () => send(x, 'method', { receiver, name, optional: !!x.optional, args: argsOf(x.arguments) });
        if (!chain && !c.optional) return call();
        const called = under(x, not(emptyValue(receiver)), call);
        return compute(x, choose(emptyValue(receiver), absent, called));
      }
      if (c.type !== 'MemberExpression' || c.computed) missing(x);
      const name = validKey(c, c.property.name), receiver = valueOf(c.object, chain);
      const caller = c.object.type === 'Identifier' && c.object.name === owner.params[0]?.name;
      if (module ? (spec.unsafe ?? []).includes(name) : !(caller ? spec.caller : spec.methods).includes(name)) missing(x);
      const closing = name === 'close' && !module;
      const call = () => send(x, closing ? 'close' : caller ? 'caller' : 'method',
        { receiver, name, optional: !!x.optional, args: argsOf(x.arguments) }, closing ? 'stream' : 'embody');
      if (!chain && !c.optional) return call();
      const called = under(x, not(emptyValue(receiver)), call);
      return compute(x, choose(emptyValue(receiver), absent, called));
    }
    function valueOf(x, chain = false, hint) {
      if (!x) return absent;
      if (fn(x)) return local(x, hint);
      switch (x.type) {
        case 'Literal':
          if (x.regex && module) return send(x, 'pattern', { pattern: x.regex.pattern, flags: x.regex.flags });
          if (x.regex) {
            if (x.regex.flags !== 'g' || !/^\([a-z]\+\)$/.test(x.regex.pattern)) missing(x);
            return send(x, 'pattern', { pattern: x.regex.pattern });
          }
          if (x.bigint) missing(x);
          return x.value;
        case 'Identifier': return readName(x);
        case 'MetaProperty':
          if (!module || x.meta.name !== 'import' || x.property.name !== 'meta') missing(x);
          return send(x, 'meta', {});
        case 'ImportExpression':
          if (!module) missing(x);
          return send(x, 'load', { args: argsOf([x.source, ...(x.options ? [x.options] : [])]) });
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
            if (p.computed && module && p.kind === 'init') return object({ key: valueOf(p.key), item: valueOf(p.value) });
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
            items.push(module ? send(e, 'static', { name: 'String', args: array([object({ item: v })]) })
              : choose(eq(v, absent), 'undefined', text(v)), x.quasis[i + 1].value.cooked);
          });
          return compute(x, { op: 'join', separator: '', value: array(items) });
        }
        // From revision 32 a module removes a field the page lets it write, and
        // a sequence answers its last value after each before it.
        case 'SequenceExpression': {
          if (!module || n < 32) missing(x);
          let last = absent;
          for (const e of x.expressions) last = valueOf(e);
          return last;
        }
        case 'UnaryExpression': {
          if (module && x.operator === 'delete' && n >= 32 && x.argument.type === 'MemberExpression' && !x.argument.optional) {
            const at = x.argument, receiver = valueOf(at.object), key = at.computed ? valueOf(at.property) : validKey(at, at.property.name);
            if (typeof key === 'string' && (spec.unsafe ?? []).includes(key)) missing(x);
            return send(x, 'remove', { receiver, name: key });
          }
          if (module && x.operator === 'delete') missing(x);
          const v = valueOf(x.argument);
          if (x.operator === '!') return compute(x, not(yes(v)));
          if (module && !(x.operator === '-' && typeof v === 'number'))
            return operate(x, ['-', '+'].includes(x.operator) ? 'unary' + x.operator : x.operator, v);
          if (x.operator === 'typeof') return compute(x, choose(eq(v, absent), 'undefined', { op: 'type', value: v }));
          if (x.operator === '-' && typeof v === 'number') return -v;
          missing(x);
        }
        case 'BinaryExpression': {
          const a = valueOf(x.left), b = valueOf(x.right), op = x.operator;
          if (op === '===') return compute(x, eq(a, b));
          if (op === '!==') return compute(x, not(eq(a, b)));
          if (module) return operate(x, op, a, b);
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
          const left = x.left;
          // From revision 32 a logical assignment assigns only when its test
          // holds, and answers the value that stands after it.
          if (module && n >= 32 && ['??=', '||=', '&&='].includes(x.operator)) {
            const op = x.operator.slice(0, -1);
            const testOf = prior => saved(x, 'test', op === '??' ? emptyValue(prior) : op === '&&' ? yes(prior) : not(yes(prior)), 'test');
            if (left.type === 'Identifier') {
              const prior = readName(left), more = testOf(prior);
              const next = under(x, more, () => assignName(left, valueOf(x.right, false, left.name)));
              return compute(x, choose(more, next, prior));
            }
            if (left.type !== 'MemberExpression') missing(x);
            const receiver = valueOf(left.object), key = left.computed ? valueOf(left.property) : validKey(left, left.property.name);
            if (typeof key === 'string' && (spec.unsafe ?? []).includes(key)) missing(x);
            const prior = readField(x, receiver, key), more = testOf(prior);
            const next = under(x, more, () => setField(x, receiver, key, valueOf(x.right, false, typeof key === 'string' ? key : undefined)));
            return compute(x, choose(more, next, prior));
          }
          if (module && x.operator !== '=') {
            if (!/^(?:[-+*/%&|^]|\*\*|<<|>>>?)=$/.test(x.operator)) missing(x);
            const op = x.operator.slice(0, -1);
            if (left.type === 'Identifier') return assignName(left, operate(x, op, readName(left), valueOf(x.right)));
            if (left.type !== 'MemberExpression') missing(x);
            const receiver = valueOf(left.object), key = left.computed ? valueOf(left.property) : validKey(left, left.property.name);
            return setField(x, receiver, key, operate(x, op, readField(x, receiver, key), valueOf(x.right)));
          }
          if (x.operator !== '=') missing(x);
          if (left.type === 'Identifier') return assignName(left, valueOf(x.right));
          if (module && (left.type === 'ObjectPattern' || left.type === 'ArrayPattern')) return bindPattern(left, valueOf(x.right), false);
          if (left.type !== 'MemberExpression' || left.computed && !module) missing(x);
          const receiver = valueOf(left.object), name = left.computed ? valueOf(left.property) : validKey(left, left.property.name);
          if (module && typeof name === 'string' && (spec.unsafe ?? []).includes(name)) missing(x);
          return setField(x, receiver, name, valueOf(x.right, false, typeof name === 'string' ? name : undefined));
        }
        case 'UpdateExpression': {
          if (module) {
            const op = x.operator === '++' ? '+' : '-', at = x.argument;
            if (at.type === 'Identifier') {
              const prior = readName(at), next = assignName(at, operate(x, op, prior, 1));
              return x.prefix ? next : prior;
            }
            if (at.type !== 'MemberExpression') missing(x);
            const receiver = valueOf(at.object), key = at.computed ? valueOf(at.property) : validKey(at, at.property.name);
            const prior = readField(x, receiver, key), next = setField(x, receiver, key, operate(x, op, prior, 1));
            return x.prefix ? next : prior;
          }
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
      if (module && f !== owner) hoist(list);
      for (const x of list) execute(x);
      for (const key of frame.keys()) if (!outer.has(key)) frame.delete(key);
    }
    // A block's cells exist before its first statement, and a function it
    // declares is in its cell then, as the language hoists it.
    function hoist(list) {
      for (const x of list) {
        const declared = x.type === 'FunctionDeclaration' ? [x.id.name]
          : x.type === 'VariableDeclaration' ? x.declarations.flatMap(d => names(d.id)) : [];
        for (const key of declared) if (cellNames.has(key)) {
          frame.set(key, makeCell(x, absent));
          cells.add(key);
        }
      }
      for (const x of list) if (x.type === 'FunctionDeclaration') setField(x, frame.get(x.id.name), 'value', local(x, x.id.name));
    }
    // A loop's body runs as a port of its own, once for each pass.
    const loopBody = (x, params, waits) => ({ type: 'ArrowFunctionExpression', params, loop: true, loc: x.loc,
      body: x.type === 'BlockStatement' ? x : { type: 'BlockStatement', body: [x], loc: x.loc }, ...(waits ? { async: true } : {}) });
    // From revision 32 a loop's body may wait, end its loop or end the function
    // that holds it. A pass answers how it ended: a break or a return, with the
    // value returned; the loop answers a return as it was given, and a function
    // the loop is in returns that value.
    function reachOf(body) {
      const found = { returns: false, breaks: false, waits: false };
      const reach = (y, depth) => {
        if (!y || typeof y !== 'object') return;
        if (Array.isArray(y)) { for (const z of y) reach(z, depth); return; }
        if (!y.type || fn(y)) return;
        if (y.type === 'ReturnStatement') found.returns = true;
        if (y.type === 'BreakStatement' && depth === 0) found.breaks = true;
        if (y.type === 'AwaitExpression') found.waits = true;
        const deeper = ['WhileStatement', 'ForStatement', 'ForOfStatement', 'ForInStatement', 'DoWhileStatement', 'SwitchStatement'].includes(y.type);
        for (const [k, v] of Object.entries(y)) if (k !== 'loc' && v && typeof v === 'object') reach(v, deeper ? depth + 1 : depth);
      };
      reach(body, 0);
      return found;
    }
    const exit = (x, kind, value) => send(x, 'record', { parts: array([object({ key: 'exit', item: kind }),
      ...(kind === 'return' ? [object({ key: 'value', item: value })] : [])]) });
    const loopFlags = (shape, test) => ({ ...(shape.returns || shape.breaks ? { exits: true } : {}),
      ...(shape.waits || test ? { waits: true } : {}) });
    function afterLoop(x, result, shape, test) {
      const r = shape.waits || test ? send(x, 'await', { value: result }, 'exchange') : result;
      if (!shape.returns) return;
      const exited = saved(x, 'test', not(emptyValue(r)), 'test');
      if (f.loop) return end(x, 'return', r, and(live(), exited));
      end(x, 'return', under(x, exited, () => readField(x, r, 'value')), and(live(), exited));
    }
    function execute(x) {
      switch (x.type) {
        case 'BlockStatement': block(x.body); break;
        case 'FunctionDeclaration':
          if (module && f !== owner) break;
          if (f !== owner || definitions.get(x.id.name) !== x) missing(x);
          break;
        case 'EmptyStatement': if (!module) missing(x); break;
        case 'VariableDeclaration':
          for (const d of x.declarations) {
            if (!d.id.name && module) { bindPattern(d.id, valueOf(d.init), true); continue; }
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
        case 'ContinueStatement':
          if (!module || !f.loop || x.label) missing(x);
          end(x, 'return', absent);
          break;
        case 'BreakStatement':
          if (!module || !f.loop || x.label || n < 32) missing(x);
          end(x, 'return', exit(x, 'break'));
          break;
        case 'ReturnStatement': case 'ThrowStatement':
          if (module && f.loop && x.type === 'ReturnStatement' && n >= 32) {
            end(x, 'return', exit(x, 'return', valueOf(x.argument)));
            break;
          }
          if (module && f.loop && x.type === 'ReturnStatement') missing(x);
          if (x.type === 'ThrowStatement' && !catching) canReject = true;
          end(x, x.type === 'ReturnStatement' ? 'return' : 'throw', valueOf(x.argument));
          break;
        case 'TryStatement': {
          if (!module && (x.finalizer || !x.handler?.param?.name) || x.handler?.param && !x.handler.param.name) missing(x);
          const enter = saved(x, 'enter', live(), 'test');
          catching++;
          execute(x.block);
          if (!x.finalizer) catching--;
          if (x.handler) {
            const caught = saved(x, 'caught', and(enter, eq(member(ended, 'kind'), 'throw')), 'test');
            const error = member(ended, 'value');
            ended = saved(x, 'resume', choose(caught, null, ended), 'test');
            const key = x.handler.param?.name, old = key && frame.get(key);
            if (key) frame.set(key, error);
            under(x.handler, caught, () => execute(x.handler.body));
            if (old) frame.set(key, old); else if (key) frame.delete(key);
          }
          if (x.finalizer) {
            // The finalizer runs whenever the block was entered; the way the
            // block or its handler ended stands after it, unless it ends itself.
            catching--;
            const held = ended;
            if (held !== null) ended = saved(x, 'finally', choose(enter, null, held), 'test');
            execute(x.finalizer);
            if (held !== null) ended = saved(x, completion, choose(eq(ended, null), held, ended), 'test');
            if (!catching) canReject = true;
          }
          break;
        }
        case 'WhileStatement': {
          if (!module) missing(x);
          if (n >= 32) {
            const shape = reachOf(x.body), waits = reachOf(x.test).waits;
            const test = local({ type: 'ArrowFunctionExpression', params: [], expression: true, body: x.test, loc: x.test.loc,
              ...(waits ? { async: true } : {}) }, 'while-line-' + x.loc.start.line);
            const handler = local(loopBody(x.body, [], shape.waits), 'repeat-line-' + x.loc.start.line);
            afterLoop(x, send(x, 'repeat', { test, handler, ...loopFlags(shape, waits) }), shape, waits);
            break;
          }
          const test = local({ type: 'ArrowFunctionExpression', params: [], expression: true, body: x.test, loc: x.test.loc },
            'while-line-' + x.loc.start.line);
          const handler = local(loopBody(x.body, []), 'repeat-line-' + x.loc.start.line);
          send(x, 'repeat', { test, handler });
          break;
        }
        // From revision 32 a loop written with for and no first or next part
        // is that while loop; with no test it runs until its body ends it.
        case 'ForStatement': {
          if (!module || n < 32 || x.init || x.update) missing(x);
          const shape = reachOf(x.body), waits = reachOf(x.test).waits;
          const test = local({ type: 'ArrowFunctionExpression', params: [], expression: true, loc: (x.test ?? x).loc,
            body: x.test ?? { type: 'Literal', value: true, raw: 'true', loc: x.loc, start: x.start, end: x.start },
            ...(waits ? { async: true } : {}) }, 'for-line-' + x.loc.start.line);
          const handler = local(loopBody(x.body, [], shape.waits), 'repeat-line-' + x.loc.start.line);
          afterLoop(x, send(x, 'repeat', { test, handler, ...loopFlags(shape, waits) }), shape, waits);
          break;
        }
        case 'ForOfStatement': {
          const p = x.left.declarations?.[0]?.id;
          if (module && (x.await || x.left.type !== 'VariableDeclaration' || x.left.declarations.length !== 1)) missing(x);
          if (!module && (!p?.name || x.await || x.left.kind !== 'const')) missing(x);
          const list = valueOf(x.right);
          if (module && n >= 32) {
            const shape = reachOf(x.body);
            const handler = local({ ...loopBody(x.body, [p], shape.waits), loc: x.loc }, 'each-line-' + x.loc.start.line);
            afterLoop(x, send(x, 'each', { list, handler, ...loopFlags(shape, false) }), shape, false);
            break;
          }
          if (module) {
            send(x, 'each', { list, handler: local({ ...loopBody(x.body, [p]), loc: x.loc }, 'each-line-' + x.loc.start.line) });
            break;
          }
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
    if (module) for (const key of f.params.flatMap(p => names(p))) { frame.delete(key); cells.delete(key); }
    for (const [i, p] of f.params.entries()) {
      const name = params[i];
      let arg = path(name);
      if (p.type === 'AssignmentPattern') {
        const gap = eq(arg, absent);
        const fallback = under(p, gap, () => valueOf(p.right));
        arg = compute(p, choose(gap, fallback, arg));
      }
      const target = p.type === 'AssignmentPattern' ? p.left : p.type === 'RestElement' ? p.argument : p;
      if (module && (target.name !== name || cellNames.has(name))) bindPattern(target, arg, true);
      else if (f === owner) assignName(p, arg, true); else frame.set(name, arg);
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
    entries[port] = { params, async: !!f.async, captured, line: f.loc.start.line, end: f.loc.end.line,
      ...(f.params.at(-1)?.type === 'RestElement' ? { rest: true } : {}) };
    eventsByName[port] = { says: label, source: id, given: path('', 'event'), answer: 'state', commit: '' };
    credits[id] = forms;
    scenarios[id] = { id, intent: rule(module && f === owner ? 'module' : 'port').says.replace('{name}', () => label), given, steps, outcomes };
  }
  try {
    for (const row of pending) compile(row);
  } catch (error) {
    if (!error.unwritten) throw error;
    return;
  }
  return { n, sources: scenarios, trace: credits, holes: [], app: { state: {}, views: [], ports: eventsByName },
    original: module ? { kind: 'library', call: main, out, construct, throws: {}, ...(owner.async ? { async: true } : {}) }
      : { kind: 'library', call: main, out: { [owner.id.name]: main },
        construct: [{ port: main, params: [{ name: owner.params[0].name, mode: 'slots' }] }], throws: {} },
    controller: { bindings, entries, shared: [...shared], ...(module ? { module: true, loads: loaded } : {}) } };
}
