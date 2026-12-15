// The import graph can contain a ring even when every function has an
// acyclic implementation. Follow references from each top-level binding
// across named imports. A ring of calls across modules, an unmeasured
// export or an eager read from the ring keeps the fixed-point diagnostics.
function recursiveImports() {
  const index = new Map(), settled = new Set(), pending = new Map();
  function inspect(at) {
    if (index.has(at)) return index.get(at);
    const { syntax } = shared.tree(at, '/circuit/' + at);
    const aliases = new Map(), bodies = new Map(), surface = new Map();
    for (const s of syntax.body) {
      if (s.type === 'ImportDeclaration') {
        const other = folded(at, s.source.value);
        if (!cycle.has(other)) continue;
        for (const spec of s.specifiers) aliases.set(spec.local.name, [other, spec.imported?.name]);
        continue;
      }
      const exported = s.type === 'ExportNamedDeclaration', d = exported ? s.declaration : s;
      if (exported) for (const link of s.specifiers) surface.set(link.exported.name, link.local.name);
      const add = (name, body) => {
        bodies.set(name, body);
        if (exported) surface.set(name, name);
      };
      if (d?.type === 'FunctionDeclaration') add(d.id.name, d);
      if (d?.type === 'VariableDeclaration') for (const v of d.declarations)
        if (v.id.type === 'Identifier') add(v.id.name, v.init);
    }
    const value = { aliases, bodies, surface };
    index.set(at, value);
    return value;
  }
  function follows(at, name, viaImport = false) {
    const { aliases, bodies, surface } = inspect(at);
    const local = viaImport ? surface.get(name) : name;
    if (!local) return true;
    const key = at + ':' + local;
    if (settled.has(key)) return false;
    // Recursion internal to a module is handled by its own function cells.
    if (pending.has(key)) return [...pending.values()].slice(pending.get(key).index).some(row => row.at !== at);
    pending.set(key, { at, index: pending.size });
    let blocked = false;
    if (aliases.has(local)) {
      const [to, remote] = aliases.get(local);
      blocked = follows(to, remote, true);
    } else if (!bodies.has(local)) blocked = true;
    else {
      const refs = new Set();
      const scan = (x, parent) => {
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x)) { for (const entry of x) scan(entry, parent); return; }
        if (x.type === 'Identifier' && !(parent?.type === 'MemberExpression' && parent.property === x && !parent.computed) &&
            !(parent?.type === 'Property' && parent.key === x && !parent.computed && !parent.shorthand) &&
            (aliases.has(x.name) || bodies.has(x.name))) refs.add(x.name);
        for (const [k, y] of Object.entries(x)) if (k !== 'loc' && k !== 'id' && typeof y === 'object') scan(y, x);
      };
      const body = bodies.get(local);
      scan(body);
      const deferred = ['ArrowFunctionExpression','FunctionExpression','FunctionDeclaration'].includes(body?.type);
      for (const ref of refs) if ((!deferred && aliases.has(ref)) || follows(at, ref)) { blocked = true; break; }
    }
    pending.delete(key);
    if (!blocked) settled.add(key);
    return blocked;
  }
  for (const name of inspect(root).bodies.keys()) if (follows(root, name)) return true;
  return false;
}
