  // A known operation is a shortcut only for an entire, identical implementation.
  // Compare binding positions, keeping free names, properties and literals intact.
  // The reference comes from the trusted evaluator, never from the candidate.
  function bindingTree(body) {
    let serial = 0;
    function normalize(node, scope) {
      if (Array.isArray(node)) return node.map(item => normalize(item, scope));
      if (!node || typeof node !== 'object') return node;
      if (node.type === 'Identifier') return { identifier: scope.get(node.name) ?? node.name };
      const declare = pattern => {
        if (pattern?.type === 'Identifier') scope.set(pattern.name, ++serial);
        else if (pattern?.type === 'ArrayPattern') pattern.elements.forEach(declare);
      };
      const locals = declaration => {
        if (declaration?.type === 'VariableDeclaration')
          for (const d of declaration.declarations) declare(d.id);
        if (declaration?.type === 'FunctionDeclaration') declare(declaration.id);
      };
      // Predeclare each scope so a later binding cannot hide a free reference.
      if (node.type === 'BlockStatement') {
        scope = new Map(scope);
        for (const statement of node.body) locals(statement);
      } else if (fn(node)) {
        scope = new Map(scope);
        for (const param of node.params) declare(param);
      } else if (node.type === 'ForStatement') {
        scope = new Map(scope);
        locals(node.init);
      }
      const result = {};
      for (const [key, part] of Object.entries(node)) {
        if (['start', 'end', 'loc', 'range'].includes(key)) continue;
        if (key === 'property' && !node.computed) result[key] = part.name;
        else result[key] = normalize(part, scope);
      }
      return result;
    }
    return normalize({ type: 'BlockStatement', body }, new Map());
  }
  function equivalent(node) {
    if (!binding.operators || node.type !== 'FunctionDeclaration' || node.params.length !== 1 ||
        node.params[0].type !== 'Identifier' || exposed.size !== 1 ||
        syntax.body.at(-1)?.declaration !== node || syntax.body.at(-1).type !== 'ExportNamedDeclaration') return;
    const constants = syntax.body.slice(0, -1);
    if (constants.some(x => x.type !== 'VariableDeclaration' || x.kind !== 'const')) return;
    for (const spec of binding.operators) {
      if (spec.constants.length !== constants.length) continue;
      const reference = globalThis.acorn.parse(operatorSource, mapping.parser.options).body;
      const declarations = spec.constants.map(name => reference.find(d => d.type === 'VariableDeclaration' &&
        d.kind === 'const' && d.declarations.length === 1 && d.declarations[0].id.name === name));
      const implementation = reference.find(d => d.type === 'ExportNamedDeclaration' &&
        d.declaration?.id?.name === spec.implementation)?.declaration;
      if (!implementation || declarations.some(d => !d)) throw Error('Missing reference for ' + spec.op);
      if (spec.stripPrefix) {
        const last = implementation.body.body.at(-1), value = last.argument;
        if (last.type !== 'ReturnStatement' || value?.type !== 'TemplateLiteral' || value.expressions.length !== 1 ||
            value.quasis[0].value.cooked !== spec.stripPrefix || value.quasis[1].value.cooked !== '')
          throw Error('Changed result format for ' + spec.op);
        last.argument = value.expressions[0];
      }
      if (same(bindingTree([...constants, node]), bindingTree([...declarations, implementation]))) return spec.op;
    }
  }
