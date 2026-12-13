  const libraries = binding.libraries;
  function librariesInspect() { return false; }
  // Checking initialization is separate from writing a file. Reject top
  // level execution, unknown imports, mutable bindings and shadowed globals.
  // The linker repeats this check down every branch, even unused imports.
  if (request.checkInitialization) {
    const numbers = new Set(), globals = new Set(['Date', ...libraries.constructors]);
    function numeric(x) {
      if (x.type === 'Literal') return typeof x.value === 'number' && Number.isFinite(x.value);
      if (x.type === 'Identifier') return numbers.has(x.name);
      if (x.type === 'BinaryExpression' && libraries.arithmetic.includes(x.operator)) return numeric(x.left) && numeric(x.right);
      return x.type === 'CallExpression' && dotted(x.callee) === 'Date.UTC' && x.arguments.length > 0 &&
        x.arguments.every(a => a.type === 'Literal' && Number.isFinite(a.value));
    }
    const inert = syntax.body.every(item => {
      if (item.type === 'ImportDeclaration') return item.specifiers.length > 0 &&
        item.specifiers.every(p => p.type === 'ImportSpecifier' && !globals.has(p.local.name));
      const d = item.type === 'ExportNamedDeclaration' ? item.declaration : item;
      if (!d) return false;
      if (d.type === 'FunctionDeclaration') return !globals.has(d.id.name);
      if (d.type !== 'VariableDeclaration' || d.kind !== 'const') return false;
      return d.declarations.every(({ id, init }) => {
        if (!id.name || !init || globals.has(id.name)) return false;
        if (numeric(init)) { numbers.add(id.name); return true; }
        return fn(init) || constant(init) || init.type === 'NewExpression' &&
          libraries.constructors.includes(init.callee.name) && !init.arguments.length;
      });
    });
    return { kind:'initialization', inert };
  }
  // Keep the entire dependency reading, including every hole. When linking
  // a helper, give its local steps their own let scope so a branch in the
  // importing function can call it lazily. No additional public port exists.
  const invokeExport = invoke;
  invoke = function libraryInvoke(s, f, args, owner) {
    if (!request.linkOnly || s.c.inline || owner || f.name || f.env !== root)
      return invokeExport(s, f, args, owner);
    const body = inner(s);
    const value = invokeExport(body, f, args);
    if (body.c.throws.length || body.c.raises.length || body.c.steps.some(step => !step.expression || step.runs || step.provider))
      return scalar(hole(s, f.node));
    return scalar(wrap(body, emit(body, f.node, value)));
  };
