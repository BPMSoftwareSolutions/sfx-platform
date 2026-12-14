  // A form control as a page has it (revision 28). A view sets a control's own
  // properties: a range's bounds and value, the option chosen, an attribute only
  // where a condition holds. A list spread into
  // a call that takes any number of values is that call's rule for two, folded
  // over them all. A forEach where a component draws is the loop it stands for,
  // and a pattern it tests a value against (a name, a password) is read as a
  // module reads one.
  // A listener that reads its element when it fires is a port of its own: given
  // what it read, it makes what its call is given and raises that call's port.
  // A writing at an earlier revision has none of this, and is written as it was.
  const controls = n >= 28 ? binding.controls ?? null : null, controlling = !!controls && !!(onlyClass || viewEntry);
  const controlOf = id => controls.rules.find(r => r.id === id);
  const controlsRead = read, controlsStatement = statement, heardPorts = new Map();
  if (controlling) for (const [key, r] of entries(controls.reflects)) boundary.view.reflects[key] ??= r;
  const spreads = x => !!controls && x.type === 'CallExpression' && controls.spread.callees.includes(dotted(x.callee)) &&
    x.arguments.some(a => a.type === 'SpreadElement') && x.arguments.some(a => a.type !== 'SpreadElement');
  function controlsInspect(x, inspect) {
    if (!spreads(x)) return false;
    for (const a of x.arguments) inspect(a.type === 'SpreadElement' ? a.argument : a);
    return true;
  }
  // Math.max(...values, 1): the rule for two, given each value in turn and the
  // larger so far, starting from a value given whole.
  function spreadOver(s, x) {
    const as = fresh('x'), into = fresh('acc'), named = name => ({ type: 'Identifier', name, start: x.start, end: x.end, loc: x.loc });
    const pair = { ...x, arguments: [named(as), named(into)] }, r = ruleFor(pair);
    if (!r?.sej?.op) return scalar(hole(s, x));
    const each = x.arguments.map(a => children(s, [a])), given = x.arguments.findIndex(a => a.type !== 'SpreadElement');
    const initial = emit(s, x, each[given][0].value), env = scope(s.env);
    env.vars.set(as, scalar(path('', as)));
    env.vars.set(into, scalar(path('', into)));
    const value = expand({ ...s, env }, pair, r).expr;
    mark(s, x, controlOf('spread'), 'op:' + controls.spread.fold);
    return scalar({ op: controls.spread.fold, from: listOf(s, x, each.flat()), as, into, initial, value });
  }
  // An event names the element that heard it: its currentTarget always, and its
  // target where the event is fired at a control whose own value changed.
  function heardAt(listener, key) {
    const at = Object.hasOwn(controls.targets, key) && controls.targets[key];
    return !!at && (!at.tags || at.tags.includes(elements.get(listener.id)?.tag)) && (!at.events || at.events.includes(listener.event));
  }
  read = function readControl(s, x) {
    if (!controls || !x) return controlsRead(s, x);
    if (spreads(x)) return spreadOver(s, x);
    if (controlling && x.type === 'CallExpression' && !captures.has(x)) inspectPattern(x, () => {});
    if (controlling && s.c.listener && x.type === 'MemberExpression' && !x.computed && x.object.type === 'Identifier' &&
        lookup(s.env, x.object.name)?.get(x.object.name)?.kind === 'event' && heardAt(s.c.listener, x.property.name))
      return { kind: 'el', id: s.c.listener.id };
    return controlsRead(s, x);
  };
  statement = function statementControl(s, x) {
    if (controlling && x.type === 'ExpressionStatement' && methodOf(x.expression) === 'forEach' && !indexed.has(x.expression))
      inspectIteration(x.expression, () => {});
    return controlsStatement(s, x);
  };
  // An attribute set only where a condition holds is drawn only where it holds:
  // where it was never set, the element has none (not one whose value is null).
  const unset = x => x === null || x?.op === 'if' && (unset(x.then) || unset(x.else));
  if (controls) drawnWhere = function drawnWhere(attr, expr) {
    if (!unset(expr)) return object({ [attr]: expr });
    return expr === null ? object({}) : choose(expr.when, drawnWhere(attr, expr.then), drawnWhere(attr, expr.else));
  };
  // What a listener hands on is made when it fires: what it reads of its element
  // is given then, and whatever else of it the view already knows is made as it
  // draws and carried with the press (with). An expression that names nothing the
  // press brings, and no name bound inside what is handed on, is made as it draws.
  function firing(expr, entry) {
    const drawn = [];
    let unread = false;
    const binders = x => [x.as, typeof x.as === 'string' ? x.as + 'Index' : null, x.into].filter(v => typeof v === 'string');
    function free(x, out = new Set()) {
      if (!x || typeof x !== 'object') return out;
      if (Array.isArray(x)) { for (const v of x) free(v, out); return out; }
      if (!x.op) { for (const v of Object.values(x)) free(v, out); return out; }
      if (x.op === 'literal') return out;
      if (x.op === 'path' || x.op === 'bind-path') out.add(x.from ?? 'input');
      if (x.op === 'let') {
        const own = new Set();
        for (const [k, v] of entries(x.bindings)) { for (const name of free(v)) if (!own.has(name)) out.add(name); own.add(k); }
        for (const name of free(x.value)) if (!own.has(name)) out.add(name);
        return out;
      }
      const own = binders(x);
      for (const [k, v] of entries(x)) if (v && typeof v === 'object')
        for (const name of free(v)) if (k === 'from' || k === 'initial' || !own.includes(name)) out.add(name);
      return out;
    }
    function split(x, bound) {
      if (!x || typeof x !== 'object') return x;
      if (Array.isArray(x)) return x.map(v => split(v, bound));
      if (!x.op) return record(entries(x).map(([k, v]) => [k, split(v, bound)]));
      if (x.op === 'literal') return x;
      if (![...free(x)].some(name => name === entry || bound.has(name))) {
        drawn.push(x);
        return path('with.' + (drawn.length - 1));
      }
      if (x.from === entry) {
        if (x.op !== 'path') unread = true;
        return path(x.path);
      }
      if (x.op === 'let') {
        const own = new Set(bound), bindings = {};
        for (const [k, v] of entries(x.bindings)) { bindings[k] = split(v, own); own.add(k); }
        return { ...x, bindings, value: split(x.value, own) };
      }
      const own = new Set([...bound, ...binders(x)]);
      return record(entries(x).map(([k, v]) => [k, split(v, k === 'from' || k === 'initial' ? bound : own)]));
    }
    const value = split(expr, new Set());
    return unread ? null : { value, drawn };
  }
  // The listener's own port, named by its element and its event (range-input).
  // A listener that reads and cannot be written so is left as code where it is.
  if (controlling) heardRead = function heardRead(s, node, id, event, trial, carry, reads, whole) {
    if (!reads.length || carry.length || !trial.c.raises.length) return null;
    const fired = whole && !trial.c.throws.length && !trial.c.raises.some(x => x.list) ? firing(wrap(trial, raised(trial, node)), '$event') : null;
    if (!fired) { hole(s, node); return null; }
    const tag = elements.get(id)?.tag, element = labels.get(id) ?? (typeof tag === 'string' ? tag : 'element');
    const own = heardPorts.get(node) ?? new Map();
    heardPorts.set(node, own);
    let port = own.get(event), sub = port && start(port);
    if (!port) {
      const stem = kebab(element + '-' + event).replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
      for (let k = 1; !port || ports[port] || sources[sub.c.id]; k++) sub = start(port = k > 1 ? stem + '-' + k : stem);
      own.set(event, port);
    }
    sub.c.forms.push(...trial.c.forms);
    for (const key of reads) mark(sub, node, controlOf('listen-read'), 'read:' + key);
    const says = controls.heard.replace('{event}', event).replace('{element}', element), keys = fired.drawn.map((_, i) => String(i));
    const source = finish(sub, port, object({ raises: fired.value }), [...(keys.length ? ['with'] : []), 'read'], says);
    ports[port] = { says, source, given: object({ ...(keys.length ? { with: object(index(keys, identity, k => path(k, 'event'))) } : {}),
      read: object(events(reads)) }), commit: '', answer: 'state', raises: 'raises' };
    return { port, with: object(index(keys, identity, (_, i) => fired.drawn[i])), read: literal(reads) };
  };
