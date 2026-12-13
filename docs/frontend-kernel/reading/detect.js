/* AST-only detector for the retained frontend reading contract. The host supplies
 * an ESTree Program and the selected mapping; this file never parses source. */
{
  const functionKinds = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

  function detect({ syntax, source, mapping, digest, bytes }) {
    const children = (node) => {
      const out = [];
      for (const key of Object.keys(node)) {
        if (['loc', 'start', 'end', 'type', 'range'].includes(key)) continue;
        const value = node[key];
        if (Array.isArray(value)) {
          for (const item of value) if (item && typeof item.type === 'string') out.push(item);
        } else if (value && typeof value.type === 'string') out.push(value);
      }
      return out.sort((a, b) => a.start - b.start);
    };
    const names = (pattern) => {
      if (!pattern) return [];
      if (pattern.type === 'Identifier') return [pattern.name];
      if (pattern.type === 'AssignmentPattern') return names(pattern.left);
      if (pattern.type === 'RestElement') return names(pattern.argument);
      if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(names);
      if (pattern.type === 'ObjectPattern') return pattern.properties.flatMap(p => names(p.type === 'RestElement' ? p : p.value));
      return [];
    };
    const defaults = (params) => {
      const out = new Map();
      const walk = p => {
        if (!p) return;
        if (p.type === 'AssignmentPattern') { for (const name of names(p.left)) out.set(name, p.right); walk(p.left); }
        else if (p.type === 'ObjectPattern') for (const p2 of p.properties) walk(p2.type === 'RestElement' ? p2 : p2.value);
        else if (p.type === 'ArrayPattern') p.elements.forEach(walk);
      };
      params.forEach(walk);
      return out;
    };
    const declared = fn => {
      const out = new Map();
      for (const p of fn.params || []) for (const name of names(p)) out.set(name, 'param');
      const visit = node => {
        if (node !== fn && functionKinds.has(node.type)) {
          if (node.type === 'FunctionDeclaration' && node.id) out.set(node.id.name, 'function');
          return;
        }
        if (node.type === 'VariableDeclaration') for (const d of node.declarations) for (const name of names(d.id)) out.set(name, node.kind);
        if (node.type === 'ClassDeclaration' && node.id && node !== fn) { out.set(node.id.name, 'class'); return; }
        for (const child of children(node)) visit(child);
      };
      visit(fn);
      return out;
    };
    const dotted = node => {
      if (!node) return '';
      if (node.type === 'Identifier') return node.name;
      if (node.type === 'ThisExpression') return 'this';
      if (node.type === 'MemberExpression' && !node.computed) {
        const base = dotted(node.object);
        return base && node.property?.name ? `${base}.${node.property.name}` : '';
      }
      return '';
    };
    const rules = [
      ...mapping.mechanics.flatMap(group => group.rules.map(rule => ({ ...rule, of: group.id, family: 'mechanic' }))),
      ...mapping.effects.flatMap(group => group.rules.map(rule => ({ ...rule, of: group.id, family: 'effect' }))),
    ];
    const plainKinds = new Set(mapping.reads.flatMap(read => read.node));
    const imports = new Map();
    for (const node of syntax.body) if (node.type === 'ImportDeclaration') {
      for (const specifier of node.specifiers) imports.set(specifier.local.name, node.source.value);
    }

    const members = [];
    for (const top of syntax.body) {
      const node = top.type === 'ExportNamedDeclaration' || top.type === 'ExportDefaultDeclaration' ? top.declaration : top;
      if (!node) continue;
      if ((node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') && node.id) {
        members.push({ name: node.id.name, kind: node.type === 'ClassDeclaration' ? 'class' : 'function', start: node.start, stop: node.end, line: node.loc.start.line, end: node.loc.end.line });
      }
      if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
        if (d.id.type === 'Identifier' && d.init && functionKinds.has(d.init.type)) members.push({ name: d.id.name, kind: 'function', start: d.start, stop: d.end, line: d.loc.start.line, end: d.loc.end.line });
      }
    }
    const memberAt = at => members.find(m => m.start <= at && at < m.stop)?.name ?? null;
    const excerpt = node => source.slice(node.start, node.end).split('\n')[0].trim().slice(0, 96);
    const frames = [{ declared: declared({ params: [], body: syntax }), defaults: new Map(), name: null }];
    const parents = [], classes = [], found = [], deferred = [], model = [];
    let plain = 0, nodes = 0;
    const resolve = name => {
      for (let i = frames.length - 1; i >= 0; i--) { const kind = frames[i].declared.get(name); if (kind) return { depth: i, kind }; }
      return null;
    };
    const targetOf = target => {
      let root = target, member = false;
      while (root?.type === 'MemberExpression') { root = root.object; member = true; }
      if (!root) return null;
      if (root.type === 'ThisExpression') return 'this';
      if (root.type !== 'Identifier') return null;
      const binding = resolve(root.name);
      if (!binding) return null;
      if (binding.depth === frames.length - 1) return 'local';
      if (member) return 'outer-member';
      return binding.kind === 'let' || binding.kind === 'var' ? 'outer' : null;
    };
    const handed = node => {
      const callee = node.callee;
      if (callee?.type === 'Identifier') {
        for (let i = frames.length - 1; i >= 1; i--) if (frames[i].declared.get(callee.name) === 'param') return { default: frames[i].defaults.get(callee.name) || null };
      }
      if (callee?.type === 'MemberExpression' && !callee.computed && callee.object.type === 'ThisExpression' && classes.length) {
        const cls = classes[classes.length - 1];
        if (cls.held.has(callee.property.name)) return { default: cls.defaults.get(callee.property.name) || null };
      }
      return null;
    };
    const holds = (root, rule) => {
      let result = false;
      const visit = node => {
        if (result) return;
        if (rule.node.includes(node.type) && (!rule.operator || rule.operator.includes(node.operator))
          && (!rule.callee || (node.type === 'CallExpression' && calleeIs(node, rule.callee)))
          && (!Object.hasOwn(rule, 'literal') || (node.type === 'Literal' && node.value === rule.literal && node.raw === String(rule.literal)))) { result = true; return; }
        for (const child of children(node)) visit(child);
      };
      if (root) visit(root);
      return result;
    };
    const calleeIs = (node, candidates) => {
      const callee = node.callee, full = dotted(callee);
      const method = callee?.type === 'MemberExpression' && !callee.computed ? callee.property.name : null;
      return candidates.some(candidate => candidate.startsWith('.') ? method === candidate.slice(1) : full === candidate);
    };
    const matches = (rule, node) => {
      if (!rule.node.includes(node.type)) return false;
      if (rule.operator && !rule.operator.includes(node.operator)) return false;
      if (rule.callee && !calleeIs(node, rule.callee)) return false;
      if (rule.new && !(node.callee?.type === 'Identifier' && rule.new.includes(node.callee.name))) return false;
      if (rule.member) {
        const parent = parents[parents.length - 1];
        if (parent?.type === 'MemberExpression' && parent.object === node) return false;
        const name = dotted(node);
        if (!rule.member.some(candidate => name === candidate || name.startsWith(`${candidate}.`))) return false;
      }
      if (rule.right && !rule.right.includes(node.right?.type)) return false;
      if (rule.first && !rule.first.includes(node.arguments?.[0]?.type)) return false;
      if (rule.consequent) {
        const c = node.consequent?.type === 'BlockStatement' ? node.consequent.body[0] : node.consequent;
        if (!c || !rule.consequent.includes(c.type)) return false;
      }
      if (rule.test && !rule.test.some(test => holds(node.test, test))) return false;
      if (rule.target) {
        const t = node.type === 'AssignmentExpression' ? node.left : node.type === 'UpdateExpression' ? node.argument
          : node.callee?.type === 'MemberExpression' && node.callee.object.type !== 'ThisExpression' ? node.callee.object : null;
        const k = node.type === 'CallExpression' && t && t.type !== 'MemberExpression' && t.type !== 'ThisExpression'
          ? targetOf({ type: 'Identifier', name: t.name }) : targetOf(t);
        if (!k || !rule.target.includes(k)) return false;
      }
      if (rule.inside) {
        let inside = false;
        for (let i = parents.length - 1; i >= 0 && !functionKinds.has(parents[i].type); i--) {
          if (rule.inside.includes(parents[i].type)) { inside = true; break; }
        }
        if (!inside) return false;
      }
      if (rule.within && !parents.some(parent => rule.within.includes(parent.type))) return false;
      if (rule.statement && parents[parents.length - 1]?.type !== 'ExpressionStatement') return false;
      if (rule.imported) {
        const callee = node.callee;
        if (callee?.type !== 'Identifier' || !String(imports.get(callee.name) || '').endsWith(rule.imported)) return false;
      }
      if (rule.recalls) {
        const active = frames.map(frame => frame.name).filter(Boolean);
        if (node.callee?.type !== 'Identifier' || !active.includes(node.callee.name)) return false;
      }
      if (rule.parameter && !handed(node)) return false;
      return true;
    };
    const nestedName = () => frames.map(frame => frame.name).filter(Boolean).join(' › ');
    const visit = node => {
      nodes++;
      const hits = rules.filter(rule => matches(rule, node));
      for (const rule of hits) {
        const hit = { rule: rule.id, of: rule.of, family: rule.family, line: node.loc.start.line, col: node.loc.start.column,
          end: node.loc.end.line, endCol: node.loc.end.column, member: memberAt(node.start), in: nestedName(), text: excerpt(node), start: node.start };
        if (rule.parameter) deferred.push({ hit, default: handed(node)?.default || null }); else found.push(hit);
      }
      if (!hits.length) {
        if (plainKinds.has(node.type)) plain++;
        else model.push({ node: node.type, line: node.loc.start.line, col: node.loc.start.column, member: memberAt(node.start), text: excerpt(node) });
      }
      let openedFunction = false, openedClass = false;
      if (functionKinds.has(node.type)) {
        const parent = parents[parents.length - 1];
        const name = node.id?.name ?? (parent?.type === 'MethodDefinition' ? parent.key.name : parent?.type === 'VariableDeclarator' ? parent.id.name : null);
        frames.push({ declared: declared(node), defaults: defaults(node.params || []), name });
        openedFunction = true;
      }
      if (node.type === 'ClassBody') {
        const ctor = node.body.find(method => method.type === 'MethodDefinition' && method.kind === 'constructor');
        const params = ctor ? ctor.value.params : [];
        classes.push({ held: new Set(params.flatMap(names)), defaults: defaults(params) });
        openedClass = true;
      }
      parents.push(node);
      for (const child of children(node)) visit(child);
      parents.pop();
      if (openedFunction) frames.pop();
      if (openedClass) classes.pop();
    };
    visit(syntax);

    for (const row of deferred) {
      const withinDefault = row.default ? found.filter(hit => hit.family === 'effect' && hit.start >= row.default.start && hit.start < row.default.end) : [];
      if (withinDefault.length) for (const effect of withinDefault) found.push({ ...row.hit, of: effect.of, rule: effect.rule, via: 'default' });
      else found.push(row.hit);
    }
    found.sort((a, b) => a.start - b.start || a.family.localeCompare(b.family));
    for (const hit of found) delete hit.start;
    return {
      digest, bytes,
      members: members.map(({ start, stop, ...member }) => ({
        ...member,
        mechanics: [...new Set(found.filter(hit => hit.member === member.name && hit.family === 'mechanic').map(hit => hit.of))],
        effects: [...new Set(found.filter(hit => hit.member === member.name && hit.family === 'effect').map(hit => hit.of))],
      })),
      found, plain, model, nodes,
    };
  }
  globalThis.detect = detect;
}
