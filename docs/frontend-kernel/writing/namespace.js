// A namespace is never materialized or supplied as a host object. Every
// statically selected member must have a measured named export. Escaped
// namespaces and dynamic indexes stay unresolved through readName.
function bindNamespace(specifier, target, found) {
  const prefix = specifier.local.name, selected = new Set();
  let qualified = true;
  visit(syntax, node => {
    if (node.type === 'VariableDeclarator' && node.init?.type === 'Identifier' &&
        node.init.name === prefix && node.id.type === 'ObjectPattern') {
      for (const prop of node.id.properties) {
        const name = prop.key?.name;
        if (prop.type !== 'Property' || prop.computed || !found.has(name)) qualified = false;
        else selected.add(name);
      }
    }
    if (node.type !== 'MemberExpression' || node.object.type !== 'Identifier' || node.object.name !== prefix) return;
    const key = node.property.name;
    if (node.computed || !found.has(key)) qualified = false;
    else selected.add(key);
  });
  if (!qualified || !selected.size) return false;
  for (const name of selected) {
    const local = prefix + '.' + name;
    const link = { path: target.path, digest: target.digest, name, local };
    imports.set(local, link);
    bindings.push(link);
  }
  return true;
}

// Resolve only the specific names taken by the pattern. The namespace
// object itself never crosses the boundary, even as a return value.
function namespacePattern(d, send, bindPattern) {
  if (!module || d.init?.type !== 'Identifier' || d.id.type !== 'ObjectPattern' || !d.id.properties.length) return false;
  const members = d.id.properties.map(p => d.init.name + '.' + p.key?.name);
  if (!members.every(key => imports.has(key))) return false;
  for (const [i, part] of d.id.properties.entries())
    bindPattern(part.value, send(part, 'imported', { name: members[i] }), true);
  return true;
}
