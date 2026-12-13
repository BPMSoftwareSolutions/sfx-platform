// Proposed catalogue boundary for a module with eager effects. This runs
// inside the declared reader on ESTree, never in the client or its loader.
{
  const earlier = globalThis.lower;
  globalThis.lower = function(input) {
    const { syntax, mapping, file, revision: n } = input;
    const rule = mapping.writes.boundary.script;
    if (!(n >= rule.since) || !syntax.body.some(s => rule.statements.includes(s.type))) return earlier(input);
    const reject = () => { throw Error('No matching module boundary'); };
    const id = file.split('/').pop().replace(/\.js$/, '');
    const ports = {}, sources = {}, trace = {}, out = {}, funcs = new Map(), env = new Map();
    const app = { state: {}, views: [], ports };
    const path = (path, from = 'input') => ({ op: 'path', path, from });
    const array = items => ({ op: 'array', items });
    const obj = fields => ({ op: 'object', fields });
    const choose = (when, yes, no) => ({ op: 'if', when, then: yes, else: no });
    const get = (value, key) => ({ op: 'lookup', value, path: key });
    const negate = a => choose(a, false, true);
    const join = items => ({ op: 'join', value: array(items), separator: '' });
    const kebab = s => s.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
    const portOf = name => kebab(name);
    const prop = x => x?.computed ? undefined : x?.property?.name;
    const call = x => x?.callee?.object?.name + '.' + prop(x?.callee);
    const ref = target => ({ target });
    let number = 0, active;
    const unique = s => s + '-' + (++number);
    const mark = (node, name, by = 'rule') => active.credits.push({ by, form: node.type, rule: name, n,
      at: active.port, line: node.loc?.start.line ?? 1 });
    function effect(provider, fields) {
      const name = provider + (active.steps.length + 1);
      const step = { name, provider, expression: obj(fields) };
      if (active.guard !== undefined) step.when = choose(active.guard, true, false);
      active.steps.push(step);
      return path(name);
    }
    function element(target, action, more = {}) {
      if (!target) reject();
      return get(effect('embody', { action, target, ...more }), 'value');
    }
    function guard(condition, fn) {
      const old = active.guard;
      active.guard = old === undefined ? condition : choose(old, condition, false);
      fn();
      active.guard = old;
    }
    function scenario(port, fn) {
      if (Object.hasOwn(ports, port)) reject();
      const source = id + '-' + port, last = active;
      active = { port, steps: [], raises: [], credits: [] };
      ports[port] = { says: port, source, given: obj({ event: path('', 'event') }), commit: '', answer: 'state', raises: 'raises' };
      fn();
      const { steps, raises, credits } = active;
      const events = raises.length ? { op: 'flat-map', from: array(raises), as: 'list', value: path('', 'list') } : array([]);
      steps.push({ name: 'answer', expression: obj({ state: obj({}), raises: events }) });
      sources[source] = { id: source, intent: 'Handle ' + port + ' in ' + id + '.',
        given: [{ name: 'event', type: 'object' }], steps,
        outcomes: [{ id: 'DONE', classification: 'success', when: true }] };
      trace[source] = credits;
      active = last;
    }
    function bind(pattern, value, scope) {
      if (pattern.type === 'Identifier') return scope.set(pattern.name, value);
      if (pattern.type !== 'ArrayPattern' || value.op !== 'path') reject();
      pattern.elements.forEach((p, i) => { if (p) bind(p, path(String(i), value.from), scope); });
    }
    function pure(body, scope) {
      if (body.type !== 'BlockStatement') return expr(body, scope);
      const walk = ([stmt, ...rest]) => {
        if (!stmt) reject();
        if (stmt.type === 'ReturnStatement' && !rest.length) return expr(stmt.argument, scope);
        if (stmt.type === 'IfStatement' && !stmt.alternate && stmt.consequent.type === 'ReturnStatement') {
          const cond = expr(stmt.test, scope);
          if (cond === null) return walk(rest);
          return choose(cond, expr(stmt.consequent.argument, scope), walk(rest));
        }
        if (stmt.kind !== 'const') reject();
        declare(stmt, scope);
        return walk(rest);
      };
      return walk(body.body);
    }
    function expr(x, scope) {
      const read = y => expr(y, scope);
      if (!x) reject();
      mark(x, rule.operators[x.operator] ?? x.type, ['Literal','Identifier'].includes(x.type) ? 'plain' : 'rule');
      switch (x.type) {
        case 'Literal': if (x.regex || x.bigint) reject(); return x.value;
        case 'Identifier':
          if (x.name === 'window') return ref(obj({ window: true }));
          if (!scope.has(x.name)) reject();
          return scope.get(x.name);
        case 'ChainExpression': case 'AwaitExpression': return read(x.expression ?? x.argument);
        case 'ArrayExpression': return array(x.elements.map(read));
        case 'NewExpression':
          if (x.callee.name !== 'URLSearchParams' || x.arguments[0]?.type !== 'ObjectExpression') reject();
          return { params: new Map(x.arguments[0].properties.map(p => [p.key.name, read(p.value)])) };
        case 'MemberExpression': {
          const key = prop(x);
          if (x.object.name === 'location' && key === 'host') return get(effect('address', { read: true }), key);
          if (prop(x.object) === 'dataset') return element(read(x.object.object).target, 'read', { name: 'data-' + kebab(key) });
          const a = read(x.object);
          if (a?.target) return element(a.target, 'read', { name: key });
          if (key === 'length') return { op: 'length', value: a };
          return get(a, x.computed ? read(x.property) : key);
        }
        case 'ConditionalExpression': return choose(read(x.test), read(x.consequent), read(x.alternate));
        case 'UnaryExpression': if (x.operator === '!') return negate(read(x.argument)); reject(); break;
        case 'BinaryExpression': case 'LogicalExpression': {
          const left = read(x.left), right = read(x.right);
          switch (rule.operators[x.operator]) {
            case 'text': return join([left, right]);
            case 'equal': return { op: 'equals', left, right };
            case 'different': return negate({ op: 'equals', left, right });
            case 'either': return left === null ? right : choose(left, left, right);
            case 'both': return choose(left, right, left);
            default: reject();
          }
          break;
        }
        case 'CallExpression': {
          const { callee: c, arguments: args } = x, name = prop(c);
          if (rule.selectors[call(x)]) return ref(obj({ [rule.selectors[call(x)]]: read(args[0]) }));
          if (c.name === 'fetch') {
            const options = args[1]?.properties?.map(p => [p.key.name, p.value.value]);
            if (!options || JSON.stringify(options) !== JSON.stringify(rule.publicRead) || args[0].value !== rule.operation) reject();
            return effect('exchange', { operation: read(args[0]) });
          }
          if (c.name === 'String') return join([read(args[0])]);
          if (funcs.has(c.name)) {
            const fn = funcs.get(c.name), inner = new Map();
            if (fn.params.length !== args.length) reject();
            fn.params.forEach((p,i) => bind(p,read(args[i]),inner));
            return pure(fn.body, inner);
          }
          if (!name) reject();
          const a = read(c.object);
          if (name === 'get' && a.params) return a.params.get(args[0].value) ?? null;
          if (name === 'getAttribute') return element(a.target, 'read', { name: read(args[0]) });
          if (name === 'toLowerCase') return { op: 'lower-case', value: a };
          if (name === 'join') return { op: 'join', value: a, separator: read(args[0]) };
          if (name === 'json') return get(a, 'body');
          if (rule.collections.includes(name)) {
            const fn = args[0], inner = new Map(scope), as = unique('item');
            if (fn.type !== 'ArrowFunctionExpression' || fn.params.length !== 1) reject();
            bind(fn.params[0], path('', as), inner);
            const value = pure(fn.body, inner);
            const result = { op: name, from: a, as, [name === 'map' ? 'value' : 'where']: value };
            return name === 'some' ? choose(a, result, false) : result;
          }
          reject(); break;
        }
        default: reject();
      }
    }
    function declare(stmt, scope) {
      if (stmt.kind !== 'const') reject();
      for (const d of stmt.declarations) bind(d.id, expr(d.init, scope), scope);
    }
    function queue(events) {
      active.raises.push(active.guard === undefined ? events : choose(active.guard, events, array([])));
    }
    function statement(x, scope) {
      const read = y => expr(y, scope);
      mark(x, x.type);
      switch (x.type) {
        case 'VariableDeclaration': return declare(x, scope);
        case 'BlockStatement': {
          const inner = new Map(scope);
          for (const s of x.body) statement(s, inner);
          return;
        }
        case 'ChainExpression': case 'ExpressionStatement': return statement(x.expression, scope);
        case 'IfStatement': {
          const condition = read(x.test);
          guard(condition, () => statement(x.consequent, scope));
          if (x.alternate) guard(negate(condition), () => statement(x.alternate, scope));
          return;
        }
        case 'TryStatement': {
          const [start, test, ...rest] = x.block.body, inner = new Map(scope);
          if (start?.declarations?.length !== 1
              || start.declarations[0].init?.argument?.callee.name !== 'fetch' || test?.consequent?.type !== 'ThrowStatement'
              || test.consequent.argument?.callee?.name !== 'Error' || !x.handler?.param || x.finalizer) reject();
          declare(start, inner);
          const response = inner.get(start.declarations[0].id.name);
          const failed = expr(test.test, inner);
          guard(negate(failed), () => { for (const s of rest) statement(s, inner); });
          const message = get(response, 'message');
          bind(x.handler.param, obj({ message: choose(message, message, expr(test.consequent.argument.arguments[0], inner)) }), inner);
          guard(failed, () => statement(x.handler.body, inner));
          return;
        }
        case 'AssignmentExpression':
          if (x.operator !== '=' || !prop(x.left)) reject();
          element(read(x.left.object).target, 'set', { name: prop(x.left), value: read(x.right) });
          return;
        case 'CallExpression': {
          const { callee: c, arguments: args } = x, name = prop(c);
          if (c.name && out[c.name] && !args.length) {
            queue(array([obj({ port: out[c.name] })]));
            return;
          }
          if (call(x) === 'location.reload') {
            const port = unique('reload');
            scenario(port, () => { mark(x,'address'); effect('address', { reload: true }); });
            queue(array([obj({ port })]));
            return;
          }
          if (name === 'forEach') {
            const fn = args[0], inner = new Map(scope);
            if (call(c.object) !== 'document.querySelectorAll' || fn.type !== 'ArrowFunctionExpression' || fn.params.length !== 1) reject();
            const targets = element(obj({ css: read(c.object.arguments[0]) }), 'select');
            const port = unique('each');
            bind(fn.params[0], ref(path('event.target')), inner);
            scenario(port, () => statement(fn.body, inner));
            queue({ op: 'map', from: targets, as: 'node', value: obj({ port, with: obj({ target: path('', 'node') }) }) });
            return;
          }
          const target = read(c.object).target;
          if (name === 'addEventListener') {
            const [event, f] = args;
            if (!rule.events.includes(event.value) || args.length !== 2) reject();
            let port = out[f.name];
            if (!port) {
              if (f.type !== 'ArrowFunctionExpression' || f.params.length > 1) reject();
              port = unique(event.value);
              const inner = new Map(scope);
              if (f.params[0]) bind(f.params[0], path('event'), inner);
              scenario(port, () => statement(f.body, inner));
            }
            element(target, 'listen', { name: read(event), port });
            return;
          }
          if (name === 'focus') return element(target, 'focus');
          const action = rule.attributes[name];
          if (!action) reject();
          return element(target, action, { name: read(args[0]), value: name === 'removeAttribute' ? false : read(args[1]) });
        }
        default: reject();
      }
    }
    scenario('start', () => {
      for (const item of syntax.body) {
        if (item.type === 'ImportDeclaration') {
          const library = rule.imports[item.source.value];
          if (!library) reject();
          const parsed = globalThis.acorn.parse(library, mapping.parser.options);
          for (const spec of item.specifiers) {
            const f = parsed.body.find(x => x.type === 'ExportNamedDeclaration' && x.declaration?.id?.name === spec.imported?.name);
            if (f?.declaration?.type !== 'FunctionDeclaration') reject();
            funcs.set(spec.local.name, f.declaration);
          }
        } else if (item.type === 'ExportNamedDeclaration') {
          const fn = item.declaration;
          if (fn?.type !== 'FunctionDeclaration' || fn.params.length || fn.async || fn.generator) reject();
          const port = portOf(fn.id.name);
          out[fn.id.name] = port;
          scenario(port, () => statement(fn.body, new Map(env)));
        } else statement(item, env);
      }
    });
    return { n, app, original: { kind: 'script', call: 'start', async: sources[id + '-start'].steps.some(s => s.provider === 'exchange'), out }, sources, trace, holes: [] };
  };
}
