// An ES module exposes bindings. A caller invokes a function with positional
// arguments, or reads a value. A port with a hole is never executable.
function moduleBoundary(rule) {
  const binding = rule.sej.$module;
  for (const r of binding.rules) enabled.push({ ...r, n: rule.n });
  const definitions = new Map(), exposed = new Map(), effects = [], imports = new Map();
  // Module operations
  const out = Object.create(null), construct = [], used = new Set();
  function begin(port) {
    const s = start(port);
    // Two different folders can expose the same basename and export.
    s.c.id = file.replace(/\.m?js$/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-') + '-' + port;
    return s;
  }
  const label = node => node.name ?? node.value;
  function declare(node, exported) {
    function add(name, value) {
      definitions.set(name, value);
      if (exported) exposed.set(name, name);
    }
    if (node.type === 'VariableDeclaration') {
      for (const d of node.declarations) {
        if (d.id.type === 'Identifier') add(d.id.name, d.init ?? d);
        else for (const name of names(d.id)) add(name, d);
        if (node.kind !== 'const' || d.id.type !== 'Identifier' || (!fn(d.init) && !constant(d.init))) effects.push(d);
      }
    } else if (node.id) {
      add(node.id.name, node);
      if (!fn(node)) effects.push(node);
    } else if (node.type !== 'EmptyStatement') effects.push(node);
  }
  function constant(x) {
    if (!x) return false;
    switch (x.type) {
      case 'Literal': return !x.regex && !x.bigint && (typeof x.value !== 'number' || Number.isFinite(x.value));
      case 'ArrayExpression': return x.elements.every(constant);
      case 'ObjectExpression': return x.properties.every(p => p.type === 'Property' && !p.computed &&
        p.kind === 'init' && keyOf(p.key) !== '__proto__' && constant(p.value));
      default: return false;
    }
  }
  for (const item of syntax.body) {
    switch (item.type) {
      case 'ImportDeclaration':
        if (!item.specifiers.length) effects.push(item);
        for (const spec of item.specifiers) {
          const name = spec.imported ? label(spec.imported) : spec.type === 'ImportDefaultSpecifier' ? 'default' : '*';
          const exports = request.links?.[item.source.value];
          const target = exports && Object.hasOwn(exports, name) && exports[name];
          if (name === '*' || !target?.source || !Array.isArray(target.params)) effects.push(spec);
          else imports.set(spec.local.name, target);
        }
        break;
      case 'ExportNamedDeclaration':
        if (item.declaration) declare(item.declaration, true);
        for (const spec of item.specifiers)
          exposed.set(label(spec.exported), item.source ? spec : label(spec.local));
        break;
      case 'ExportDefaultDeclaration': {
        const d = item.declaration;
        if (d.id) declare(d, false);
        exposed.set('default', d.type === 'Identifier' ? d.name : d);
        break;
      }
      case 'ExportAllDeclaration':
        if (item.exported) exposed.set(label(item.exported), item);
        else effects.push(item);
        break;
      default: declare(item, false);
    }
  }
  if (!exposed.size && !effects.length) throw Error('No matching module boundary');
  for (const [key, d] of definitions) if (fn(d)) root.vars.set(key, closure(d, root, key));
  // Each export has its own argument scope, trace, outcome and list of holes.
  // A module initializer must also be accounted for, even if no export uses it.
  for (const [name, ref] of exposed) {
    const node = typeof ref === 'string' ? definitions.get(ref) : ref;
    let port = kebab(name).replace(/[^a-z0-9-]/g, '-');
    if (!/^[a-z]/.test(port)) port = 'export-' + port;
    while (used.has(port)) port += '-next';
    used.add(port);
    const s = begin(port), count = holes.length, params = [], data = [];
    const type = fn(node) ? 'function' : 'value';
    out[name] = port;
    construct.push({ port, params, type });
    if (!node) {
      hole(s, syntax.body.find(x => x.specifiers?.some(p => p.local?.name === ref)) ?? syntax);
      continue;
    }
    mark(s, node, rule, type);
    for (const [key, d] of definitions) if (constant(d)) root.vars.set(key, read(s, d));
    let value;
    if (fn(node)) {
      for (const [i, p] of node.params.entries()) {
        const key = param(p, i);
        if (!binding.parameters.includes(p.type) || data.includes(key) || key === '__proto__') hole(s, p);
        params.push({ name: key, mode: 'value' });
        data.push(key);
      }
      const checked = new Set();
      function inspectFunction(f) {
        if (checked.has(f)) return;
        checked.add(f);
        if (f.async || f.generator || f.body.type === 'NewExpression' || (f.body.type === 'BlockStatement' &&
            !f.body.body.some(x => x.type === 'ReturnStatement' && x.argument))) hole(s, f);
        for (const p of f.params) inspectExpression(p);
        inspectExpression(f.body);
      }
      function inspectExpression(node) {
        visit(node, x => {
          if (x.type === 'NewExpression') {
            if (!Object.hasOwn(binding.collections, x.callee.name)) hole(s, x);
            return;
          }
          if (x.type === 'ThrowStatement') {
            if (x.argument?.callee?.name !== 'Error' || typeof x.argument.arguments[0]?.value !== 'string') hole(s, x);
            return false;
          }
          if (x.type === 'ForStatement' && (!x.test || !x.update)) hole(s, x);
          if (x.type === 'CallExpression' && x.arguments.some(arg => arg.type === 'SpreadElement')) hole(s, x);
          if ((fn(x) && (x.async || x.generator)) || binding.unsupported.includes(x.type) || x.regex || x.bigint ||
              (x.type === 'Property' && (x.kind !== 'init' || x.computed)) ||
              (x.type === 'Literal' && !constant(x))) { hole(s, x); return false; }
          if (x.type === 'CallExpression') {
            const d = definitions.get(x.callee.name);
            if (fn(d)) inspectFunction(d);
            else if (imports.has(x.callee.name) || binding.methods.includes(x.callee.property?.name)) return;
            else {
              const match = ruleFor(x);
              if (!match?.sej.op || imports.has(x.callee.name) || match.on ||
                  (x.callee.type === 'Identifier' && data.includes(x.callee.name))) { hole(s, x); return false; }
              if (match.sej.pattern?.$value === 'arguments.0.regex.pattern') {
                const [pattern, text] = x.arguments;
                if (pattern.regex?.flags !== 'g' || pattern.regex.pattern.length !== 1 ||
                    '\\^$.*+?()[]{}|'.includes(pattern.regex.pattern) ||
                    typeof text.value !== 'string' || text.value.includes('$')) hole(s, x);
                inspectExpression(x.callee.object);
                return false;
              }
            }
          }
        });
      }
      inspectFunction(node);
      if (holes.length === count) {
        const result = invoke(s, closure(node, root), data.map(k => scalar(path(k))));
        value = emit(s, node, result);
      }
    } else if (constant(node)) value = expression(s, node);
    else hole(s, node);
    if (holes.length !== count) continue;
    if (s.c.steps.some(step => !/^[a-z][a-zA-Z0-9.-]*$/.test(step.name))) { hole(s, node); continue; }
    const id = finish(s, port, object({ value }), data, rule.says.replace('{name}', () => name));
    for (const form of trace[id]) if (form.by === 'read') form.by = 'plain';
    ports[port] = { says: name, source: id, given: object(events(data)), commit: '', answer: 'state' };
  }
  for (const x of effects) hole(begin('initialize'), x);
  return { kind: 'library', call: Object.keys(out)[0] ?? 'initialize', out, construct, throws };
}
const selected = ruleFor(syntax);
// A reading without a requested revision retains the scene writer.
if (revision !== undefined && selected?.sej.$module) {
  const original = moduleBoundary(selected);
  return { n, sources, trace, holes, app: { state: {}, views, ports }, original };
}
