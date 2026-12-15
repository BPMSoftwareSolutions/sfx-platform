// A measured, contiguous initialization slice. Every expression outside the
// slice stays under the normal module rules, including later markup writes.
function pageMount(rule) {
  if (!rule || !request.tree || request.project || request.cyclic || request.linkOnly ||
      request.checkInitialization || !request.path) return;
  const body = syntax.body;
  const single = s => s?.type === 'VariableDeclaration' && s.kind === 'const' &&
    s.declarations.length === 1 && s.declarations[0].id.type === 'Identifier' && s.declarations[0];
  const member = (x, name) => x?.type === 'MemberExpression' && !x.computed && !x.optional &&
    x.property.name === name && x.object;
  const call = x => x?.type === 'CallExpression' && !x.optional && x.arguments.length === 1 && x.callee;
  const same = (x, id) => x?.type === 'Identifier' && x.name === id;
  const assign = (s, id, key) => {
    const x = s?.type === 'ExpressionStatement' && s.expression;
    return x?.type === 'AssignmentExpression' && x.operator === '=' && same(member(x.left,key), id) &&
      x.right.type === 'Literal' && typeof x.right.value === 'string' && x;
  };
  const classes = value => typeof value === 'string' && value.length <= 160 &&
    /^[A-Za-z][A-Za-z0-9_-]*(?: [A-Za-z][A-Za-z0-9_-]*)*$/.test(value);
  const factories = new Map();
  for (const item of body) {
    const decl = item.declaration ?? item;
    if (decl.id?.name === 'document' || decl.declarations?.some(d => names(d.id).includes('document')) ||
        item.specifiers?.some(s => s.local?.name === 'document')) return;
    if (item.type !== 'ImportDeclaration') continue;
    for (const s of item.specifiers) if (s.imported?.name === rule.factory) {
      const link = request.tree(request.path, item.source.value);
      if (link?.path === rule.shell && link.digest && link.syntax?.body.some(e =>
        e.type === 'ExportNamedDeclaration' && e.declaration?.type === 'FunctionDeclaration' &&
        e.declaration.id.name === rule.factory)) factories.set(s.local.name, link.digest);
    }
  }
  if (!factories.size) return;
  for (let i = 1; i+3 < body.length; i++) {
    const parent = single(body[i-1]), root = single(body[i]);
    if (!parent || !root || !factories.has(call(parent.init)?.name) ||
        !same(member(call(root.init),'createElement'),'document') ||
        root.init.arguments[0].type !== 'Literal' || root.init.arguments[0].value !== 'div') continue;
    const id = root.id.name, style = assign(body[i+1],id,'className'), write = assign(body[i+2],id,'innerHTML');
    const end = body[i+3].expression;
    if (!style || !classes(style.right.value) || !write || write.right.value.length > rule.maxLength ||
        !same(member(member(call(end),'append'),rule.destination),parent.id.name) ||
        !same(end.arguments[0],id) || !/^[A-Za-z][A-Za-z0-9_]*$/.test(parent.id.name)) continue;
    // Consume the entire literal. No parser, interpolation, entity decoding,
    // arbitrary attributes, event handlers, styles or custom elements.
    const children = [];
    let rest = write.right.value;
    while (rest && children.length < rule.maxChildren) {
      const next = /^<div class="([A-Za-z0-9_ -]+)"((?: (?:aria-busy="(?:true|false)"|role="(?:status|tooltip)"|hidden))*)><\/div>/.exec(rest);
      if (!next || !classes(next[1])) return;
      const attrs = { class:next[1] };
      for (const piece of next[2].split(' ').slice(1)) {
        const [key,v] = piece.split('='), value = v ? v.slice(1,-1) : '';
        if (Object.hasOwn(attrs,key) || !rule.attributes[key]?.includes(value)) return;
        attrs[key] = value;
      }
      children.push(attrs);
      rest = rest.slice(next[0].length);
    }
    if (rest || !children.length) return;
    return { rule, parent:parent.id, write, children, className:style.right.value,
      shellDigest:factories.get(parent.init.callee.name), body:body.slice(i,i+4) };
  }
}
