// An imported factory may return a record with its own write method. Bind
// only a named, local function from the measured module. No getter, spread,
// delegated property or browser method qualifies. The page checks the exact
// returned record and function identity again when the method is called.
function writesRecord(receiver) {
  if (!module || n < 36 || receiver.type !== 'Identifier' || !shared.has(receiver.name)) return false;
  const assignments = [];
  for (const item of syntax.body) {
    if (item.type === 'VariableDeclaration') for (const d of item.declarations)
      if (d.id.name === receiver.name && d.init) assignments.push(d.init);
    const x = item.expression;
    if (x?.type === 'AssignmentExpression' && x.left.name === receiver.name && x.operator === '=') assignments.push(x.right);
  }
  const [create] = assignments;
  if (assignments.length !== 1 || create.type !== 'CallExpression' || create.callee.type !== 'Identifier') return false;
  const link = imports.get(create.callee.name);
  if (!link) return false;
  const source = syntax.body.find(s => s.type === 'ImportDeclaration' && s.specifiers.some(b => b.local.name === link.local));
  if (!source) return false;
  const target = request.tree(request.path, source.source.value);
  const factory = target.syntax.body.find(s => s.type === 'ExportNamedDeclaration' &&
    s.declaration?.type === 'FunctionDeclaration' && s.declaration.id.name === link.name)?.declaration;
  if (!factory || factory.async || factory.generator) return false;
  const body = factory.body.body, last = body.at(-1);
  if (last?.type !== 'ReturnStatement' || last.argument?.type !== 'ObjectExpression') return false;
  const parts = last.argument.properties;
  if (parts.some(p => p.type !== 'Property' || p.computed)) return false;
  const fields = parts.filter(p => keyOf(p.key) === 'write');
  if (fields.length !== 1 || fields[0].kind !== 'init' || fields[0].value.type !== 'Identifier') return false;
  const name = fields[0].value.name;
  if (!body.some(s => s.type === 'FunctionDeclaration' && s.id.name === name)) return false;
  let safe = true;
  visit(factory.body, node => {
    if (fn(node)) return false;
    if (node.type === 'ReturnStatement' && node !== last || node.type === 'AssignmentExpression' && node.left.name === name) safe = false;
  });
  if (!safe) return false;
  link.recordMethod = 'write';
  return true;
}

// Preference methods never expose the storage object. A dynamic selection
// must be a settings field or a JSON preference. In both cases the declared
// list is checked on the page before any access.
function preference(x, simple) {
  if (!module || n < 36 || !['localStorage.getItem','localStorage.setItem'].includes(simple)) return false;
  const [key, value] = x.arguments, read = simple === 'localStorage.getItem';
  if (x.arguments.length !== (read ? 1 : 2) || x.arguments.some(a => a.type === 'SpreadElement')) return false;
  if (key.type === 'Literal') return spec.preferences.includes(key.value);
  if (key.type === 'MemberExpression' && !key.computed && key.property.name === 'key') return true;
  if (key.type !== 'Identifier') return false;
  if (!read) return value.type === 'CallExpression' && dotted(value.callee) === 'JSON.stringify';
  let parsed = false;
  visit(syntax, node => {
    if (node.type !== 'CallExpression' || dotted(node.callee) !== 'JSON.parse') return;
    const first = node.arguments[0];
    if (first === x || first?.type === 'LogicalExpression' && first.operator === '??' && first.left === x) parsed = true;
  });
  return parsed;
}

// A browser may expose an event source under a prefixed name. Resolve a
// constant choice only, and pass its identity for validation on the page.
function recognitionAlias(name) {
  if (!module || n < 36 || !name) return false;
  let found = 0;
  visit(syntax, node => {
    if (node.type !== 'VariableDeclaration' || node.kind !== 'const') return;
    for (const d of node.declarations) {
      if (d.id.name !== name || d.init?.operator !== '??' || d.init.right?.value !== null ||
          d.init.left?.operator !== '??') continue;
      if ([d.init.left.left, d.init.left.right].every((v, i) => dotted(v) === 'window.' + spec.recognition[i])) found++;
    }
  });
  return found === 1;
}
