  // A file that exports one class is that class's machine: its constructor and
  // each method a port on the state it keeps. One that fills its own region is
  // a component: the method that draws is its view, and what its listeners call
  // on it are its ports. The files beside it are read in their own scope and run
  // in place. An operation of a package is the step that requires its provider.
  const componentRule = binding.component, componentOf = id => componentRule.rules.find(r => r.id === id);
  const project = request.project ?? null, requires = [], listed = [];
  // In a project, an exported function that fills its first parameter is a view: the files beside it run in place (revision 27).
  const fills = f => { const into = f.params[0]?.type === 'Identifier' && f.params[0].name; let yes = false;
    if (into) visit(f.body, x => { const t = x.type === 'CallExpression' && x.callee.object?.name === into && ruleFor(x)?.sej; if (t && (t.$append || t.$replace)) yes = true; });
    return yes; };
  const viewEntry = !!componentRule && !!project && n >= 27 && !syntax.body.some(x => x.declaration?.type === 'ClassDeclaration') &&
    syntax.body.some(x => x.type === 'ExportNamedDeclaration' && x.declaration?.type === 'FunctionDeclaration' && fills(x.declaration));
  const onlyClass = componentRule && syntax.body.every(x => !x.type.startsWith('Export') || x.declaration?.type === 'ClassDeclaration') && machine?.type === 'ClassDeclaration' && !machine.superClass ? machine : null;
  let drawing = null;
  function componentInspect() { return false; }
  function linkFile(tree, at, env, held) {
    held.set(at, env);
    const top = tree.body.map(x => x.type === 'ExportNamedDeclaration' ? x.declaration ?? x : x);
    for (const d of top) if (d.type === 'FunctionDeclaration') env.vars.set(d.id.name, closure(d, env, d.id.name));
    for (const x of tree.body) {
      if (x.type !== 'ImportDeclaration') continue;
      const from = x.source.value, found = request.tree?.(at, from);
      const one = { file: at, line: x.loc.start.line, from, names: x.specifiers.map(p => p.local.name), ...(found?.path ? { to: found.path, missing: !!found.missing } : { calls: [] }) };
      listed.push(one);
      for (const spec of x.specifiers) {
        const name = spec.imported ? spec.imported.name ?? spec.imported.value : spec.type === 'ImportDefaultSpecifier' ? 'default' : '*';
        if (!found?.path) env.vars.set(spec.local.name, { kind: 'dep', from, name, path: [], of: one });
        else if (found.missing) requires.push({ from: found.path, name, line: x.loc.start.line, ...(x.loc.source ? { file: x.loc.source } : {}), missing: true });
        else {
          if (!held.has(found.path)) linkFile(found.syntax, found.path, scope(null), held);
          const value = held.get(found.path).vars.get(name);
          if (value) env.vars.set(spec.local.name, value);
        }
      }
    }
    // What a file sets up as it starts is data, or it is left as code where it is read.
    for (const d of top) if (d.type === 'VariableDeclaration') for (const one of d.declarations)
      if (one.id.name && fn(one.init)) env.vars.set(one.id.name, closure(one.init, env, one.id.name));
  }
  // A name of a package, and the operation a call of it names.
  function dependencyOf(s, x) {
    if (x?.type === 'Identifier') { const v = lookup(s.env, x.name)?.get(x.name); return v?.kind === 'dep' ? v : null; }
    if (x?.type !== 'MemberExpression' || x.computed) return null;
    const v = dependencyOf(s, x.object);
    return v && { ...v, path: [...v.path, x.property.name] };
  }
  function requireProvider(s, x, dep) {
    const call = [dep.name, ...dep.path].join('.'), op = project?.operations?.find(o => o.module === dep.from && o.call === call);
    const at = { from: dep.from, call, line: x.loc.start.line, ...(x.loc.source ? { file: x.loc.source } : {}), provider: op?.provider ?? null };
    requires.push(at);
    if (dep.of && !dep.of.calls.some(c => c.file === at.file && c.line === at.line && c.call === call)) dep.of.calls.push({ call, file: at.file, line: at.line, provider: at.provider });
    if (!op || s.c.inline) return scalar(hole(s, x));
    const request = x.arguments[0] ? expression(s, x.arguments[0]) : literal({}), when = guard(s), name = number(s.c, op.step);
    s.c.steps.push({ name, provider: op.provider, ...(when === true ? {} : { when }), expression: request });
    s.c.forms.push({ form: 'provider:' + op.provider, by: 'binding', of: op.effect ?? null, rule: op.provider, n: null, line: x.loc.start.line, ...(x.loc.source ? { file: x.loc.source } : {}) });
    claim(s.c, name);
    return scalar(path(name));
  }
  const componentRead = read;
  read = function readComponent(s, x) {
    if (!(onlyClass || viewEntry) || !x) return componentRead(s, x);
    if (x.type === 'AwaitExpression') { mark(s, x, componentOf('await'), 'await'); return read(s, x.argument); }
    if (x.type === 'CallExpression') {
      const dep = dependencyOf(s, x.callee);
      if (dep) return requireProvider(s, x, dep);
      const c = x.callee;
      if (c.type === 'MemberExpression' && !c.computed && c.object.type === 'ThisExpression' && drawing && s.c.listener && methods.has(c.property.name)) {
        const called = methods.get(c.property.name), args = x.arguments;
        s.c.raises.push({ when: guard(s), port: c.property.name, with: object(index(called.params, param, (_, i) => args[i] ? expression(s, args[i]) : null)) });
        mark(s, x, viewRule, 'port:' + c.property.name);
        return scalar(null);
      }
      if (c.type === 'MemberExpression' && !c.computed && c.property.name === 'setAttribute' && x.arguments.length === 2) {
        const el = read(s, c.object), name = x.arguments[0].value;
        if (el.kind !== 'el' || typeof name !== 'string') return scalar(hole(s, x));
        const key = el.id + '.prop.@' + name, value = text(expression(s, x.arguments[1])), when = guard(s);
        boundary.view.reflects['@' + name] = { kind: 'text', attr: name };
        write(s.c.heap, key, scalar(when === true ? value : choose(when, value, s.c.heap.get(key)?.expr ?? null)));
        mark(s, x, componentOf('set-attribute'), 'draw:property');
        return scalar(null);
      }
    }
    // A field the class keeps, or a property of an element it made: both are its own to change.
    if (x.type === 'AssignmentExpression' && x.left.type === 'MemberExpression' && !x.left.computed &&
        (x.left.object.type === 'ThisExpression' || read(s, x.left.object).kind === 'el')) {
      const value = read(s, x.operator === '=' ? x.right : { ...x, type: 'BinaryExpression', operator: x.operator.slice(0, -1) });
      assign(s, x.left, value, x);
      return value;
    }
    if (dependencyOf(s, x)) return scalar(hole(s, x));
    return componentRead(s, x);
  };
  function component() {
    const prefix = project?.id ?? file.replace(/\.m?js$/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const started = start, finished = scanFinish, asked = project?.outcomes ?? [];
    start = (port, callbacks) => { const s = started(port, callbacks); s.c.id = prefix + '-' + kebab(port); return s; };
    // Each source carries the transformations it calls, and those they call.
    const transformations = new Map((binding.named ?? []).map(t => [t.id, t]));
    function carried(s, id) {
      const needed = new Map();
      (function include(form) {
        if (!form || typeof form !== 'object') return;
        if (form.op === 'call' && !needed.has(form.target) && transformations.has(form.target)) {
          const t = transformations.get(form.target), from = s.c.forms.length;
          needed.set(t.id, t);
          credit(s, onlyClass ?? syntax, rule, t.expression);
          claim(s.c, 'named:' + t.id, from);
          include(t.expression);
        }
        Object.values(form).forEach(include);
      })([sources[id].steps, [...named.values()].map(x => x?.expression)]);
      return [...needed.values()];
    }
    // Where what the person asked for says how a run can end, those are its ends.
    finish = (s, port, answer, inputs, intent) => {
      const id = finished(s, port, answer, inputs, intent), mine = asked.filter(o => o.source === id);
      if (mine.length) {
        sources[id].outcomes = [...sources[id].outcomes.filter(o => o.classification === 'failure'), ...mine.map(o => ({ id: o.id, classification: o.classification ?? 'success', when: o.when }))];
        trace[id].push(...mine.map(o => ({ form: 'outcome', by: 'intent', at: 'outcome:' + o.id })));
      }
      const shared = carried(s, id);
      if (shared.length) sources[id].named = shared;
      return id;
    };
    for (const [key, r] of entries(componentRule.reflects)) boundary.view.reflects[key] ??= r;
    linkFile(syntax, request.path ?? file, root, new Map());
    if (viewEntry) return { ...viewBoundary(boundary.view), requires, imports: listed };
    const body = onlyClass.body.body, b = boundary.view;
    const draws = m => {
      const into = m.kind === 'method' && m.value.params[0]?.name;
      let yes = false;
      if (into) visit(m.value.body, x => { const t = x.type === 'CallExpression' && x.callee.object?.name === into && ruleFor(x)?.sej; if (t && (t.$append || t.$replace)) yes = true; });
      return yes;
    };
    const own = body.find(draws);
    onlyClass.body.body = body.filter(m => m !== own);
    const shape = machineBoundary(boundary.machine);
    onlyClass.body.body = body;
    if (own) {
      const name = own.key.name, f = own.value, port = kebab(name), region = b.region.replace('{function}', port), s = start(port);
      drawing = name;
      s.instance = s.frame.owner = instance(name, b.root);
      s.env.vars.set(f.params[0].name, { kind: 'el', id: 'region' });
      born.set('region', ++serial);
      labels.set('region', f.params[0].name);
      write(s.c.heap, 'region.kids', sequence([]));
      statement(s, f.body);
      replay(s, f);
      s.c.steps.push({ name: 'view', expression: emit(s, f, s.c.heap.get('region.kids')) });
      claim(s.c, 'view');
      s.c.steps.push({ name: 'drawn', provider: b.draw.provider, expression: object({ region, view: path('view') }) });
      mark(s, f, viewRule, 'provider:' + b.draw.provider);
      claim(s.c, 'drawn');
      const heard = s.instance.listeners.length > 0;
      const source = finish(s, port, path('drawn'), [typed(state), ...(heard ? [typed('instances')] : [])], b.drawSays.replace('{name}', name));
      if (named.size) sources[source].named = [...named.values(), ...(sources[source].named ?? [])];
      views.push({ region, source, when: is(path(state, 'state'), 'object'),
        given: object({ [state]: path(state, 'state'), ...(heard ? { instances: path(state + '.instances', 'state') } : {}) }) });
    }
    return { ...shape, kind: own ? 'component' : 'machine', out: Object.create(null), requires, ...(n >= 27 ? { imports: listed } : {}) };
  }
