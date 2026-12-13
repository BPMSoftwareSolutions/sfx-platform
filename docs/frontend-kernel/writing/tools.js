// A tool: a module whose top-level statements run when it starts. Each Node
// built-in it uses is read by rule (sej.$tool.rules): an operation becomes the
// step of a node-tool host provider, a computation an operator. A refusal the
// original throws is a failure, and a try statement catches its block's
// failures. Nothing here applies outside a tool's start unless a rule's form
// is a plain computation.
const toolRule = enabled.find(r => r.sej?.$tool);
if (toolRule) {
  // Each revision adds rules to those before it; a rule of a later revision replaces one with its id.
  const tool = toolRule.revisions.filter(v => v.n <= toolRule.n).reduce((all, v) => ({ ...all, ...v.sej.$tool,
    rules: [...all.rules.filter(r => !v.sej.$tool.rules.some(x => x.id === r.id)),
      ...v.sej.$tool.rules.map(r => ({ ...r, n: v.n }))] }), { rules: [] });
  const toolRules = tool.rules;
  const ruleOf = id => toolRules.find(r => r.id === id);
  // A local function whose last parameter gathers the rest (...items), only ever called directly with no spread: it
  // takes that rest as one list, each call giving its trailing arguments as one array.
  if (ruleOf('rest-parameters')) {
    const gathers = new Map(), refs = [];
    (function walk(x, p) {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) return x.forEach(y => walk(y, p));
      const f = x.type === 'VariableDeclarator' && x.id.type === 'Identifier' && fn(x.init) ? x.init : x.type === 'FunctionDeclaration' ? x : null;
      const name = f && (x.type === 'FunctionDeclaration' ? x.id?.name : x.id.name);
      const last = f?.params.at(-1);
      if (name && last?.type === 'RestElement' && last.argument.type === 'Identifier') gathers.set(name, gathers.has(name) ? null : f);
      if (x.type === 'Identifier') refs.push({ node: x, p });
      for (const [k, v] of Object.entries(x)) if (k !== 'loc' && v && typeof v === 'object') walk(v, x);
    })(syntax.body, null);
    for (const [name, f] of gathers) {
      const own = refs.filter(r => r.node.name === name);
      const direct = r => (r.p?.type === 'CallExpression' && r.p.callee === r.node && !r.p.arguments.some(a => a.type === 'SpreadElement')) ||
        (r.p?.type === 'VariableDeclarator' && r.p.id === r.node) || (r.p?.type === 'FunctionDeclaration' && r.p.id === r.node);
      if (!f || !own.every(direct)) continue;
      const at = f.params.length - 1, rest = f.params[at];
      f.params[at] = rest.argument;
      for (const r of own) if (r.p.type === 'CallExpression') {
        const call = r.p, tail = call.arguments.slice(at);
        call.arguments = [...call.arguments.slice(0, at), { type: 'ArrayExpression', elements: tail,
          start: tail[0]?.start ?? call.end, end: tail.at(-1)?.end ?? call.end, loc: tail[0]?.loc ?? call.loc }];
      }
    }
  }
  // A local Map or Set used only as one (its methods, its size, spread or iterated) holds its entries: [key, value]
  // pairs or values, in Node's order. Each change is an assignment of the entries Node's own collection leaves, so a
  // loop carries it as it carries any variable. Written into the syntax before anything reads it.
  if (ruleOf('collections')) {
    const READS = { Map: ['get', 'has', 'keys', 'values', 'entries'], Set: ['has', 'keys', 'values', 'entries'] };
    const CHANGES = { Map: ['set', 'delete', 'clear'], Set: ['add', 'delete', 'clear'] };
    const sites = new Map(), uses = [];
    const note = (name, kind) => sites.set(name, [...(sites.get(name) ?? []), kind]);
    const names = p => !p ? [] : p.type === 'Identifier' ? [p.name] : p.type === 'AssignmentPattern' ? names(p.left)
      : p.type === 'RestElement' ? names(p.argument) : p.type === 'ArrayPattern' ? p.elements.flatMap(names)
      : p.type === 'ObjectPattern' ? p.properties.flatMap(x => names(x.type === 'RestElement' ? x : x.value)) : [];
    const ctor = x => x?.type === 'NewExpression' && x.callee.type === 'Identifier' && ['Map', 'Set'].includes(x.callee.name) &&
      x.arguments.length <= 1 && x.arguments.every(a => a.type !== 'SpreadElement') ? x.callee.name : null;
    (function walk(x, up) {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) return x.forEach(y => walk(y, up));
      if (x.type === 'VariableDeclarator') {
        if (x.id.type === 'Identifier') note(x.id.name, ctor(x.init) ?? 'other'); else names(x.id).forEach(n => note(n, 'other'));
      }
      if (fn(x)) x.params.flatMap(names).forEach(n => note(n, 'other'));
      if ((x.type === 'FunctionDeclaration' || x.type === 'ClassDeclaration') && x.id) note(x.id.name, 'other');
      if (x.type === 'CatchClause') names(x.param).forEach(n => note(n, 'other'));
      if (x.type === 'ImportDeclaration') x.specifiers.forEach(sp => note(sp.local.name, 'other'));
      if (x.type === 'AssignmentExpression') names(x.left).forEach(n => note(n, 'other'));
      if (x.type === 'UpdateExpression' && x.argument.type === 'Identifier') note(x.argument.name, 'other');
      if (x.type === 'Identifier') uses.push({ node: x, up });
      const next = [x, ...up].slice(0, 5);
      for (const [k, v] of Object.entries(x)) if (k !== 'loc' && v && typeof v === 'object') walk(v, next);
    })(syntax.body, []);
    const kinds = new Map();
    if (!sites.has('Map') && !sites.has('Set'))
      for (const [name, k] of sites) if (k[0] !== 'other' && k.every(x => x === k[0])) kinds.set(name, k[0]);
    // Every use of the name is one the rewriting reads; any other (passed on, returned, held) leaves it as it is.
    const usedAs = ({ node, up: [p, g, gg, g3, g4] }, kind) => {
      if (p?.type === 'VariableDeclarator' && p.id === node) return 'declared';
      if (p?.type === 'MemberExpression' && p.property === node && !p.computed) return 'key';
      if (p?.type === 'Property' && p.key === node && !p.computed && !p.shorthand) return 'key';
      if (p?.type === 'SpreadElement' && g?.type === 'ArrayExpression') return 'read';
      if (p?.type === 'ForOfStatement' && p.right === node) return 'read';
      if (p?.type !== 'MemberExpression' || p.object !== node || p.computed) return null;
      const m = p.property.name, call = g?.type === 'CallExpression' && g.callee === p ? g : null;
      if (m === 'size' && !call) return 'read';
      if (call && READS[kind].includes(m)) {
        // m.get(k).push(...items), as a statement: the list under k given more items.
        const push = kind === 'Map' && m === 'get' && gg?.type === 'MemberExpression' && gg.object === g && !gg.computed && gg.property.name === 'push';
        if (!push) return 'read';
        return g.arguments.length === 1 && g3?.type === 'CallExpression' && g3.callee === gg && g4?.type === 'ExpressionStatement' && g4.expression === g3 ? 'push' : null;
      }
      if (call && CHANGES[kind].includes(m) && gg?.type === 'ExpressionStatement' && gg.expression === call) return 'change';
      return null;
    };
    for (const [name, kind] of kinds) if (uses.some(u => u.node.name === name && !usedAs(u, kind))) kinds.delete(name);
    const at = n => ({ start: n.start, end: n.end, loc: n.loc });
    const collection = (kind, method, of, args, n) => ({ type: 'ToolCollection', kind, method, of, args, ...at(n) });
    const ident = n => ({ type: 'Identifier', name: n.name, ...at(n) });
    const assignment = (n, right, whole) => ({ type: 'AssignmentExpression', operator: '=', left: ident(n), right, ...at(whole) });
    // A collection read in place: a name the rewriting holds, or a new Map(...) or new Set(...) made where it is read.
    const made = o => { rewrite(o.arguments); return collection(ctor(o), 'from', o.arguments[0] ?? null, [], o); };
    const sourceOf = o => o.type === 'Identifier' && kinds.has(o.name) ? { kind: kinds.get(o.name), of: () => ident(o) }
      : ctor(o) ? { kind: ctor(o), of: () => made(o) } : null;
    // A read of a collection, as the node it becomes, or null.
    const replaced = v => {
      if (v.type === 'MemberExpression' && !v.computed && v.property.name === 'size') {
        const src = sourceOf(v.object);
        return src && collection(src.kind, 'size', src.of(), [], v);
      }
      if (v.type === 'CallExpression' && v.callee.type === 'MemberExpression' && !v.callee.computed) {
        const src = sourceOf(v.callee.object);
        if (!src || !READS[src.kind].includes(v.callee.property.name)) return null;
        rewrite(v.arguments);
        return collection(src.kind, v.callee.property.name, src.of(), v.arguments, v);
      }
      return null;
    };
    function rewrite(x) {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) {
        x.forEach((v, i) => { const r = v && typeof v === 'object' && replaced(v); if (r) x[i] = r; else rewrite(v); });
        return;
      }
      for (const [k, v] of Object.entries(x)) {
        if (k === 'loc' || !v || typeof v !== 'object') continue;
        if (x.type === 'VariableDeclaration' && k === 'declarations' && v.some(d => kinds.has(d.id.name) && ctor(d.init))) x.kind = 'let';
        if (x.type === 'VariableDeclarator' && k === 'init' && kinds.has(x.id.name) && ctor(v)) {
          rewrite(v.arguments);
          x.init = collection(ctor(v), 'from', v.arguments[0] ?? null, [], v);
          continue;
        }
        if (x.type === 'ExpressionStatement' && k === 'expression' && v.type === 'CallExpression' && v.callee.type === 'MemberExpression') {
          const target = v.callee.object, own = target.type === 'Identifier' && kinds.get(target.name);
          const inner = target.type === 'CallExpression' && target.callee.type === 'MemberExpression' && target.callee.object.type === 'Identifier' &&
            kinds.get(target.callee.object.name) === 'Map' && target.callee.property.name === 'get' && v.callee.property.name === 'push' ? target : null;
          if (own && CHANGES[own].includes(v.callee.property.name)) {
            rewrite(v.arguments);
            x.expression = assignment(target, collection(own, v.callee.property.name, ident(target), v.arguments, v), v);
            continue;
          }
          if (inner && inner.arguments.length === 1) {
            const name = inner.callee.object;
            rewrite(inner.arguments);
            rewrite(v.arguments);
            x.expression = assignment(name, collection('Map', 'push', ident(name), [...inner.arguments, ...v.arguments], v), v);
            continue;
          }
        }
        // [...new Set(list)] and for (const x of new Map(pairs)): the collection's entries, made in place.
        if (((x.type === 'SpreadElement' && k === 'argument') || (x.type === 'ForOfStatement' && k === 'right')) && ctor(v)) {
          x[k] = made(v);
          continue;
        }
        const r = !Array.isArray(v) && replaced(v);
        if (r) x[k] = r; else rewrite(v);
      }
    }
    rewrite(syntax.body);
  }
  // Each identifier of the syntax with the node that holds it (owner), the array or node it sits in, and its key there.
  const identifiers = () => {
    const sites = [], patterned = new Set();
    (function walk(x, owner, holder, key) {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) return x.forEach((y, i) => walk(y, owner, x, i));
      if (x.type === 'ObjectPattern') for (const p of x.properties) if (p.type === 'Property') patterned.add(p.value);
      if (x.type === 'Identifier') sites.push({ node: x, owner, holder, key });
      for (const [k, v] of Object.entries(x)) if (k !== 'loc' && v && typeof v === 'object') walk(v, x, x, k);
    })(syntax.body, syntax, syntax, 'body');
    // A name that is not a reference: a key, a label or a meta property.
    const keyed = ({ owner: o, key: k }) => (o.type === 'MemberExpression' && k === 'property' && !o.computed) ||
      (['Property', 'MethodDefinition', 'PropertyDefinition'].includes(o.type) && k === 'key' && !o.computed && !o.shorthand) ||
      ['LabeledStatement', 'BreakStatement', 'ContinueStatement', 'MetaProperty'].includes(o.type);
    // A name bound or changed there: declared, a parameter, taken apart, assigned, imported or exported.
    const binds = ({ node, owner: o, holder: h, key: k }) => (o.type === 'VariableDeclarator' && k === 'id') ||
      (fn(o) && (h === o.params || k === 'id')) || ['ArrayPattern', 'RestElement'].includes(o.type) || patterned.has(node) ||
      (o.type === 'AssignmentPattern' && k === 'left') || (o.type === 'Property' && o.shorthand) ||
      (o.type === 'CatchClause' && k === 'param') || (['ClassDeclaration', 'ClassExpression'].includes(o.type) && k === 'id') ||
      (o.type === 'AssignmentExpression' && k === 'left') || o.type === 'UpdateExpression' ||
      (['ForInStatement', 'ForOfStatement'].includes(o.type) && k === 'left') || o.type.startsWith('Import') || o.type.startsWith('Export');
    return { sites, keyed, binds };
  };
  // A module constant that is a pattern literal with no g or y flag (it keeps no lastIndex), its name bound nowhere else,
  // is that literal wherever it is read: written into the syntax before anything reads it, its declaration then gone.
  if (ruleOf('const-patterns')) {
    const { sites, keyed, binds } = identifiers();
    for (const d of [...syntax.body]) {
      if (d.type !== 'VariableDeclaration' || d.kind !== 'const') continue;
      for (const x of [...d.declarations]) {
        if (x.id.type !== 'Identifier' || !x.init?.regex || /[gy]/.test(x.init.regex.flags)) continue;
        const own = sites.filter(r => r.node.name === x.id.name && !keyed(r));
        if (own.some(r => r.node !== x.id && binds(r))) continue;
        for (const r of own) if (r.node !== x.id) r.holder[r.key] = { ...x.init, start: r.node.start, end: r.node.end, loc: r.node.loc };
        d.declarations.splice(d.declarations.indexOf(x), 1);
      }
      if (!d.declarations.length) syntax.body.splice(syntax.body.indexOf(d), 1);
    }
  }
  // list.every(name), and the other list methods that call back with the item, its index and the list: a local function
  // named in place of the callback is called with as many of those as it takes, as an arrow written there.
  if (ruleOf('named-callbacks')) {
    const METHODS = ['every', 'some', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flatMap', 'forEach'];
    const { sites, keyed, binds } = identifiers();
    const declared = new Map(), taken = new Set(sites.map(r => r.node.name));
    for (const r of sites) {
      if (keyed(r) || !binds(r)) continue;
      const f = r.owner.type === 'VariableDeclarator' && r.key === 'id' ? r.owner.init : r.owner.type === 'FunctionDeclaration' && r.key === 'id' ? r.owner : null;
      declared.set(r.node.name, [...(declared.get(r.node.name) ?? []), f]);
    }
    const plain = f => fn(f) && !f.async && !f.generator && f.params.length <= 2 && f.params.every(p => p.type === 'Identifier');
    const name = base => { let n = base; for (let i = 1; taken.has(n); i++) n = base + i; taken.add(n); return n; };
    for (const r of sites) {
      const call = r.owner;
      if (call.type !== 'CallExpression' || r.holder !== call.arguments || call.arguments.length !== 1 || call.callee.type !== 'MemberExpression' ||
          call.callee.computed || !METHODS.includes(call.callee.property.name)) continue;
      const f = declared.get(r.node.name);
      if (f?.length !== 1 || !plain(f[0])) continue;
      const at = { start: r.node.start, end: r.node.end, loc: r.node.loc };
      const names = f[0].params.map((_, i) => name(['item', 'index'][i]));
      const id = n => ({ type: 'Identifier', name: n, ...at });
      call.arguments[0] = { type: 'ArrowFunctionExpression', id: null, expression: true, generator: false, async: false,
        params: names.map(id), body: { type: 'CallExpression', callee: id(r.node.name), arguments: names.map(id), optional: false, ...at }, ...at };
    }
  }
  const classified = new RegExp(tool.classified, 'i');
  const asynchronous = ['exchange', 'timer'];
  // Each Node built-in import, by local name: its module and the name it binds ('*' for the module itself).
  const builtins = new Map();
  for (const item of syntax.body) {
    if (item.type !== 'ImportDeclaration' || !item.source.value.startsWith('node:')) continue;
    for (const spec of item.specifiers) builtins.set(spec.local.name, { from: item.source.value,
      name: spec.type === 'ImportSpecifier' ? keyOf(spec.imported) : '*' });
  }
  // Each name imported from a retired library the request links: its port's source, parameters, type and purity.
  const linked = new Map(), initializers = new Map();
  const initImport = ruleOf('initialize-import');
  for (const item of syntax.body) {
    if (item.type !== 'ImportDeclaration' || item.source.value.startsWith('node:')) continue;
    const exports = request.links?.[item.source.value];
    for (const spec of item.specifiers) {
      if (spec.type !== 'ImportSpecifier' || !exports || !Object.hasOwn(exports, keyOf(spec.imported))) continue;
      const name = keyOf(spec.imported), target = exports[name], init = target.initialize;
      if (init && !initImport) continue;
      if (init && !initializers.has(init.source)) initializers.set(init.source, {
        ...init, item, key: 'import-' + initializers.size,
        address: { ...initImport.sej, args: array([item.source.value, path(tool.given)]) },
      });
      linked.set(spec.local.name, { ...target, name });
    }
  }
  const linkedImport = item => !!ruleOf('linked-library') && item.specifiers.length > 0 && item.specifiers.every(x => linked.has(x.local.name));
  const at = (node, key) => key.split('.').reduce((x, k) => x?.[k], node);
  // The Node built-in a callee or member names: [module, dotted name].
  const bindingOf = node => {
    const parts = [];
    let x = node;
    while (x?.type === 'MemberExpression' && !x.computed) { parts.unshift(x.property.name); x = x.object; }
    const b = x?.type === 'Identifier' && builtins.get(x.name);
    if (!b) return null;
    const name = b.name === '*' ? parts.join('.') : [b.name, ...parts].join('.');
    return name ? [b.from, name] : null;
  };
  const sameValue = (n, v) => {
    if (v === null || typeof v !== 'object') return n?.type === 'Literal' && !n.regex && n.value === v;
    return n?.type === 'ObjectExpression' && n.properties.length === Object.keys(v).length && n.properties.every(p =>
      p.type === 'Property' && !p.computed && p.kind === 'init' && Object.hasOwn(v, keyOf(p.key)) && sameValue(p.value, v[keyOf(p.key)]));
  };
  // Whether an expression is text by its form alone.
  const isText = n => {
    switch (n?.type) {
      case 'Literal': return typeof n.value === 'string';
      case 'TemplateLiteral': return true;
      case 'ParenthesizedExpression': return isText(n.expression);
      case 'BinaryExpression': return n.operator === '+' && (isText(n.left) || isText(n.right));
      case 'CallExpression': {
        const b = bindingOf(n.callee);
        if (b) return tool.text.includes(b.join('.'));
        return tool.text.includes(dotted(n.callee)) ||
          (!n.callee.computed && !!n.callee.property && tool.text.includes('.' + n.callee.property.name));
      }
      default: return false;
    }
  };
  // Whether an expression is a number by its form alone.
  const isNumber = n => {
    switch (n?.type) {
      case 'Literal': return typeof n.value === 'number';
      case 'ParenthesizedExpression': return isNumber(n.expression);
      case 'UnaryExpression': return ['-', '+'].includes(n.operator);
      case 'UpdateExpression': return true;
      case 'BinaryExpression': return ['-', '*', '/', '%', '**'].includes(n.operator) ||
        (n.operator === '+' && isNumber(n.left) && isNumber(n.right));
      case 'MemberExpression': return !n.computed && n.property.name === 'length';
      case 'CallExpression': {
        const b = bindingOf(n.callee), names = tool.number ?? [];
        if (b) return names.includes(b.join('.'));
        const d = dotted(n.callee);
        return names.includes(d) || names.some(x => x.endsWith('.*') && d.startsWith(x.slice(0, -1))) ||
          (!n.callee.computed && !!n.callee.property && names.includes('.' + n.callee.property.name));
      }
      default: return false;
    }
  };
  const holds = (node, w) => {
    if (w.either) return w.either.some(key => holds(node, { ...w, either: null, at: key }));
    const n = at(node, w.at);
    if ('is' in w) return n !== null && typeof n === 'object' ? sameValue(n, w.is) : n === w.is;
    if (w.text) return isText(n);
    if ('number' in w) return isNumber(n) === w.number;
    if (w.literal) return n?.type === 'Literal' && !n.regex && typeof n.value === w.literal && !(w.without && n.value.includes(w.without));
    if (w.import) return same(bindingOf(n), w.import);
    if (w.name) return n?.type === 'Identifier' && n.name === w.name;
    if (w.unclassified) return typeof n === 'string' && !classified.test(n);
    // Arguments that are values: no function, pattern literal or spread.
    if (w.plain) return Array.isArray(n) && n.every(x => !fn(x) && !x.regex && x.type !== 'SpreadElement');
    // A pattern written in place, with any flags Node knows, that Node can compile.
    if (w.pattern) {
      if (!n?.regex || !/^[dgimsuy]*$/.test(n.regex.flags)) return false;
      try { return !!new RegExp(n.regex.pattern, n.regex.flags); } catch { return false; }
    }
    if (w.regex) {
      if (!n?.regex || !/^g?$/.test(n.regex.flags) || (w.flags !== undefined && n.regex.flags !== w.flags)) return false;
      try { return !!new RegExp(n.regex.pattern, 'u'); } catch { return false; }
    }
    return false;
  };
  const matches = (r, node) => {
    if (!r.node.includes(node.type)) return false;
    if (r.operator && !r.operator.includes(node.operator)) return false;
    if (r.args !== undefined && node.arguments?.length !== r.args) return false;
    if (node.arguments?.some(a => a.type === 'SpreadElement')) return false;
    if (r.callee && !r.callee.some(name => name.startsWith('.')
      ? !node.callee?.computed && node.callee?.property?.name === name.slice(1)
      : dotted(node.callee) === name && !builtins.has(name.split('.')[0]))) return false;
    if (r.import && !same(bindingOf(['CallExpression', 'NewExpression'].includes(node.type) ? node.callee : node), r.import)) return false;
    // One of several functions a module exports, whatever name the file imports it by.
    if (r.imports && !r.imports.some(b => same(bindingOf(node.callee), b))) return false;
    if (r.member && (node.computed || !r.member.includes(dotted(node)))) return false;
    if (r.within && (node.computed || dotted(node.object) !== r.within)) return false;
    if (r.target && (node.left?.type !== 'MemberExpression' || !r.target.includes(dotted(node.left)))) return false;
    if (r.meta && !(node.object?.type === 'MetaProperty' && !node.computed && node.property?.name === r.meta)) return false;
    if (r.new && !r.new.includes(node.callee?.name)) return false;
    if (r.url && (node.computed || !r.url.includes(node.property?.name))) return false;
    return (r.where ?? []).every(w => holds(node, w));
  };
  // The rules apply only while a tool's start is written: a module's exports keep their own revision.
  let inTool = false;
  const toolRuleOf = node => inTool ? toolRules.find(r => !r.explicit && matches(r, node)) : undefined;
  const baseRuleFor = ruleFor;
  ruleFor = (node, receiver) => toolRuleOf(node) ?? baseRuleFor(node, receiver);

  const nothing = x => is(x, 'null');
  // A step's or an outcome's condition holds only when it is true: a guard over a value is made a boolean.
  const bool = x => typeof x === 'boolean' || (x?.op === 'if' && typeof x.then === 'boolean' && typeof x.else === 'boolean') ||
    ['equals', 'some', 'every', 'greater-than', 'includes'].includes(x?.op) ? x : choose(x, true, false);
  // Variables an expression uses that only an enclosing expression binds.
  const free = (expr, names = []) => {
    const used = new Set(), bound = new Set();
    (function walk(x) {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) return x.forEach(walk);
      if (x.op === 'path' && typeof x.from === 'string' && (x.from.startsWith('$') || names.includes(x.from))) used.add(x.from);
      if (typeof x.as === 'string') { bound.add(x.as); bound.add(x.as + 'Index'); }
      if (typeof x.into === 'string') bound.add(x.into);
      if (x.op === 'let') for (const k of Object.keys(x.bindings ?? {})) bound.add(k);
      for (const v of Object.values(x)) walk(v);
    })(expr);
    return [...used].filter(name => !bound.has(name));
  };
  // Texts joined as JavaScript joins them; a part that is not text by its form is written as its text.
  // The text of a member: 'undefined' where JavaScript reads it as undefined, its object lacking the key (or, read with
  // ?., being nothing), as String() and a template write it; the member's own text otherwise.
  const absentText = (s, n) => {
    if (n?.type === 'ChainExpression') n = n.expression;
    if (!ruleOf('absent-text') || n?.type !== 'MemberExpression' || n.computed || n.object.type === 'Super') return null;
    const id = fresh('owner'), at = path('', id), key = n.property.name;
    const own = { op: 'node-text', value: { op: 'node-member', value: at, key } };
    const has = { op: 'node-object', method: 'hasOwn', args: array([at, key]) };
    mark(s, n, ruleOf('absent-text'), 'op:node-text');
    return { op: 'let', bindings: { [id]: expression(s, n.object) },
      value: choose(nothing(at), n.optional ? 'undefined' : { op: 'node-text', value: null }, choose(has, own, 'undefined')) };
  };
  const concatText = (s, node, parts) => {
    const items = [];
    const add = n => {
      if (n.type === 'BinaryExpression' && n.operator === '+' && isText(n)) { add(n.left); add(n.right); return; }
      if (n.type === 'Literal' && typeof n.value === 'string') { items.push(n.value); return; }
      const absent = !isText(n) && absentText(s, n);
      if (absent) { items.push(absent); return; }
      const v = read(s, n), e = emit(s, n, v);
      // An item past a list's end is undefined in JavaScript, and joins as 'undefined'.
      items.push(isText(n) ? e : { op: tool.join?.op ?? 'to-text', value: e,
        ...(tool.join && v?.kind === 'optional' ? { absent: 'undefined' } : {}) });
    };
    for (const p of parts) typeof p === 'string' ? items.push(p) : add(at(node, p.$));
    const joined = items.reduce((list, x) => typeof x === 'string' && typeof list.at(-1) === 'string'
      ? [...list.slice(0, -1), list.at(-1) + x] : [...list, x], []);
    return joined.length === 1 && typeof joined[0] === 'string' ? joined[0] : { op: 'join', value: array(joined), separator: '' };
  };
  const fillTool = (s, node, spec) => {
    const memo = new Map();
    const valueOf = key => {
      if (!memo.has(key)) memo.set(key, key === 'object' && node.type === 'MemberExpression' ? read(s, node.object) : read(s, at(node, key)));
      return memo.get(key);
    };
    const fill = x => {
      if (!x || typeof x !== 'object') return x;
      if (Array.isArray(x)) return x.map(fill);
      if ('$' in x) return emit(s, node, valueOf(x.$));
      if ('$value' in x) return literal(at(node, x.$value));
      if ('$path' in x) {
        const v = valueOf(x.$path), e = emit(s, node, v);
        return v.kind === 'url' ? { op: 'node-url', method: 'fileURLToPath', args: array([e]) } : e;
      }
      if ('$args' in x) return array([...x.$args.map(fill), ...node.arguments.map((_, i) => emit(s, node, valueOf('arguments.' + i)))]);
      if ('$cwd' in x) return hoisted(s, node, ruleOf('folder'));
      if ('$property' in x) return node.property.name;
      if ('$name' in x) return at(node, x.$name).name;
      // The name a module exports a function by, not the name the file imports it as.
      if ('$import' in x) return bindingOf(at(node, x.$import))[1];
      // An update's encoding: base64 for bytes, whatever is named; else the one named, utf8 when it is absent.
      if ('$from' in x) {
        const u = at(node, x.$from), key = x.$from + '.arguments.';
        if (valueOf(key + '0').kind === 'bytes') return 'base64';
        if (u.arguments.length < 2) return 'utf8';
        if (u.arguments[1].type === 'Literal') return u.arguments[1].value;
        const named = emit(s, node, valueOf(key + '1'));
        return choose(nothing(named), 'utf8', named);
      }
      if ('$flag' in x) return at(node, 'arguments.0.regex.flags').includes(x.$flag);
      if ('$concat' in x) return concatText(s, node, x.$concat);
      // A pattern found anywhere in a text, as a whole-text match: [\s\S]*? before it, [\s\S]* after.
      if ('$search' in x) return '[\\s\\S]*?(?:' + at(node, x.$search).regex.pattern + ')[\\s\\S]*';
      const out = {};
      for (const [k, v] of Object.entries(x)) {
        if (k !== '$data') { out[k] = fill(v); continue; }
        const d = valueOf(v);
        out[d.kind === 'bytes' ? 'base64' : 'text'] = emit(s, node, d);
      }
      return out;
    };
    return fill(spec);
  };
  // A read whose answer cannot change during a run is asked once, before anything else.
  const hoisted = (s, node, r) => {
    const top = s.c.top;
    if (!top) return hole(s, node);
    const request = fillTool(s, node, r.sej.request), key = JSON.stringify([r.sej.provider, request]);
    let name = top.hoisted.get(key);
    if (!name) {
      name = number(top, r.id);
      top.steps.unshift({ name, provider: r.sej.provider, expression: request });
      top.hoisted.set(key, name);
    }
    mark(s, node, r, 'provider:' + r.sej.provider);
    return path(name + '.' + r.sej.answer);
  };
  // A variable assigned under a guard is kept: its next value names this one, never writes it out again.
  const baseAssign = assign;
  assign = function toolAssign(s, target, value, node) {
    const result = baseAssign(s, target, value, node);
    if (!inTool || !ruleOf('kept-assignment') || target.type !== 'Identifier' || guard(s) === true) return result;
    const map = lookup(s.env, target.name), now = map?.get(target.name);
    if (now && Object.hasOwn(now, 'expr') && now.expr && typeof now.expr === 'object' && !['path', 'literal'].includes(now.expr.op))
      write(map, target.name, scalar(keep(s, target.name, now.expr)(), now.kind));
    return result;
  };
  // A value is kept under its name in the form a step's name takes: TRANSLATIONS as translations.
  const baseKeep = keep;
  keep = function toolKeep(s, base, value, ordinal) {
    const named = !inTool || /^[a-z][a-zA-Z0-9-]*$/.test(base) ? base
      : String(base).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^[^a-z]+/, '') || 'value';
    return baseKeep(s, named, value, ordinal);
  };
  const labels = new Map();
  let datesMade = false;
  // An outcome is named by its message's first words, short enough for an id with its count.
  const named = label => {
    let out = '';
    for (const w of String(label).split(/\s+/)) { const next = out ? out + ' ' + w : w; if (upper(next).length > 56) break; out = next; }
    return out || String(label).slice(0, 56);
  };
  const raise = (s, node, when, error, label) => {
    const c = s.c;
    if (s.loop) return loopFailure(s, when, error);
    if (s.mapped) {
      if (when !== false) s.mapped.push({ when: bool(when), error });
      // What follows a failure runs only where it did not happen.
      if (ruleOf('try-in-loop') && when !== false) c.thrown = test(s, or(c.thrown, when));
      return;
    }
    label = named(label);
    if (when === false) return;
    if (c.inline) return hole(s, node);
    // One outcome for each place that fails: a helper reaching it again adds to its condition.
    const site = ruleOf('failure-site') && c.throws.find(x => x.node === node && x.label === label);
    if (site) site.when = bool(test(s, or(site.when, when)));
    else {
      const count = (labels.get(label) ?? 0) + 1;
      labels.set(label, count);
      mark(s, node, ruleOf('failure'), 'failure');
      c.throws.push({ message: count > 1 ? label + ' ' + count : label, when: bool(when), form: c.forms.at(-1), node, label });
    }
    c.thrown = test(s, or(c.thrown, when));
    c.error = keep(s, 'error', choose(when, error, c.error ?? null))();
  };
  const provide = (s, node, r) => {
    const t = r.sej, top = s.c.top;
    if (!top) return scalar(hole(s, node));
    if (r.hoist) return scalar(hoisted(s, node, r), r.gives);
    if (r.awaited && s.awaiting !== node) return scalar(hole(s, node));
    const each = r.each ? s.each : null;
    if (s.loop && !each) return r.each ? loopRead(s, node, r) : loopEffect(s, node, r);
    if (s.c.inline && !each) return scalar(hole(s, node));
    // A read in a mapped body is asked once for each item, at the top, under the map's own guard.
    let request = fillTool(s, node, t.request);
    if (each && s.c.inline) request = inlined(request, s.c.steps);
    const vars = free(request, each ? [each.item, each.item + 'Index'] : []);
    // A mapped body may read more than once: its failures are ordered by item, each item's in the order of its reads.
    if (each ? (each.name && !(ruleOf('each-reads') && s.mapped)) || !vars.length || vars.some(v => v !== each.item && v !== each.item + 'Index') : vars.length)
      return scalar(hole(s, node));
    const c = each && s.c.inline ? top : s.c;
    const name = number(c, r.id), when = each && s.c.inline ? each.when : bool(guard(s));
    c.steps.push({ name, provider: t.provider, ...(when === true ? {} : { when }),
      ...(each ? { each: each.list, as: each.item, limit: tool.limit } : {}), expression: request });
    mark(s, node, r, 'provider:' + t.provider);
    claim(c, name, s.c.forms.length - 1);
    if (asynchronous.includes(t.provider) || r.awaited) top.async = true;
    let answer = path(name);
    if (each) {
      each.name = name;
      answer = { op: 'member-at', value: path(name), key: path('', each.item + 'Index') };
    }
    if (r.refusal === 'throws' && each && s.mapped) {
      // An item's refused read is that item's failure.
      s.mapped.push({ when: bool(test(s, and(guard(s), not(nothing(member(answer, 'error')))))), error: refusalOf(member(answer, 'error')) });
    } else if (r.refusal === 'throws') {
      const refused = path('error', '$refused');
      const failed = each ? { op: 'some', from: path(name), as: '$refused', where: not(nothing(refused)) } : not(nothing(path(name + '.error')));
      const error = each ? member({ op: 'find', from: path(name), as: '$refused', where: not(nothing(refused)) }, 'error') : path(name + '.error');
      const named = member(error, 'name');
      raise(s, node, test(s, and(when, failed)), object({ name: choose(nothing(named), 'Error', named), message: member(error, 'message'), code: member(error, 'code') }), r.id + ' refused');
    }
    return scalar(t.answer ? member(answer, t.answer) : null, r.gives);
  };
  const baseExpand = expand;
  expand = function toolExpand(s, node, r, receiver, base) {
    if (!toolRules.includes(r)) return baseExpand(s, node, r, receiver, base);
    // A rule that does not hold for a value of a kind (a Buffer's bytes are not a text's characters).
    for (const [key, kinds] of Object.entries(r.kinds ?? {})) if (kinds.includes(read(s, at(node, key)).kind)) return scalar(hole(s, node));
    if (r.sej.provider) return provide(s, node, r);
    const value = fillTool(s, node, r.sej);
    credit(s, node, r);
    return scalar(value, r.gives);
  };

  // A caught failure: its name, its message and its code, and nothing else.
  const errorValue = error => ({ kind: 'record', error,
    fields: new Map(['name', 'message', 'code'].map(k => [k, scalar(member(error, k))])) });
  // throw Object.assign(new Error(message), { code }), and new Error() with no message: the error Node makes, its code
  // given. Nothing else is assigned to it.
  const codedError = (s, arg) => {
    if (!ruleOf('throw-coded')) return null;
    let made = arg, code = null;
    if (arg?.type === 'CallExpression' && dotted(arg.callee) === 'Object.assign' && !lookup(s.env, 'Object') && arg.arguments.length === 2) {
      const fields = arg.arguments[1], p = fields.type === 'ObjectExpression' && fields.properties.length === 1 && fields.properties[0];
      if (!p || p.type !== 'Property' || p.computed || p.kind !== 'init' || p.method || keyOf(p.key) !== 'code') return null;
      made = arg.arguments[0];
      code = p.value;
    }
    if (!['NewExpression', 'CallExpression'].includes(made?.type) || made.callee.type !== 'Identifier' || !tool.errors.includes(made.callee.name) ||
        lookup(s.env, made.callee.name) || made.arguments.length > 1 || made.arguments.some(a => a.type === 'SpreadElement')) return null;
    return code || !made.arguments.length ? { made, code } : null;
  };
  const toolThrow = (s, node) => {
    const arg = node.argument, when = guard(s);
    const coded = codedError(s, arg);
    if (coded) {
      const m = coded.made.arguments[0], plain = !m || (m.type === 'Literal' && typeof m.value === 'string');
      const message = !m ? '' : plain ? m.value : isText(m) ? expression(s, m) : { op: 'to-text', value: expression(s, m) };
      const error = object({ name: coded.made.callee.name, message, code: coded.code ? expression(s, coded.code) : null });
      return raise(s, node, when, error, m && plain ? m.value : 'failure');
    }
    const made = ['NewExpression', 'CallExpression'].includes(arg?.type) && arg.callee.type === 'Identifier' &&
      tool.errors.includes(arg.callee.name) && !lookup(s.env, arg.callee.name) && arg.arguments.length === 1;
    if (made) {
      const m = arg.arguments[0], plain = m.type === 'Literal' && typeof m.value === 'string';
      const message = plain ? m.value : isText(m) ? expression(s, m) : { op: 'to-text', value: expression(s, m) };
      return raise(s, node, when, object({ name: arg.callee.name, message, code: null }), plain ? m.value : 'failure');
    }
    const caught = arg?.type === 'Identifier' && lookup(s.env, arg.name)?.get(arg.name);
    if (caught?.error) return raise(s, node, when, caught.error, 'rethrown');
    return hole(s, node);
  };
  // A try inside a staged loop or a mapped callback: the failures its block adds are taken back, and the handler runs
  // where one of them happened, given the first; a finally block runs either way.
  const tryWithin = (s, node) => {
    const c = s.c, loop = s.loop, held = [];
    mark(s, node, ruleOf('try-in-loop'), 'catch');
    const before = s.mapped ? s.mapped.length : 0, thrown = c.thrown;
    if (loop) (loop.catching ??= []).push(held);
    const pc = test(s, and(s.pc, not(thrown)));
    c.thrown = false;
    statement({ ...s, pc, trying: true }, node.block);
    if (loop) loop.catching.pop();
    const failures = loop ? held : s.mapped.splice(before);
    c.thrown = thrown;
    const caught = test(s, failures.reduce((a, x) => or(a, x.when), false));
    const error = failures.reduceRight((rest, x) => choose(x.when, x.error, rest), null);
    if (node.handler) {
      const env = scope(s.env), param = node.handler.param;
      if (param && param.type !== 'Identifier') hole(s, param);
      else if (param) env.vars.set(param.name, errorValue(error));
      if (caught !== false) statement({ ...s, env, pc: test(s, and(pc, caught)) }, node.handler.body);
    } else for (const x of failures) raise(s, node, x.when, x.error, 'rethrown');
    if (node.finalizer) statement({ ...s, pc }, node.finalizer);
  };
  const toolTry = (s, node) => {
    const c = s.c;
    if (c.inline) return ruleOf('try-in-loop') && (s.loop || s.mapped) ? tryWithin(s, node) : hole(s, node);
    mark(s, node, ruleOf('catch'), 'catch');
    const before = { thrown: c.thrown, error: c.error, count: c.throws.length };
    const pc = test(s, and(s.pc, not(c.thrown)));
    c.thrown = false;
    statement({ ...s, pc, ...(ruleOf('try-in-loop') ? { trying: true } : {}) }, node.block);
    const caught = c.thrown, error = c.error;
    if (node.handler) {
      for (const t of c.throws.splice(before.count)) t.form.form = 'caught';
      c.thrown = before.thrown;
      c.error = before.error;
      const env = scope(s.env), param = node.handler.param;
      if (param && param.type !== 'Identifier') hole(s, param);
      else if (param) env.vars.set(param.name, errorValue(error));
      if (caught !== false) statement({ ...s, env, pc: test(s, and(pc, caught)) }, node.handler.body);
    } else c.thrown = test(s, or(before.thrown, caught));
    if (node.finalizer) {
      const thrown = c.thrown, kept = c.error;
      c.thrown = false;
      statement({ ...s, pc }, node.finalizer);
      const failed = c.thrown;
      c.thrown = test(s, or(thrown, failed));
      if (failed === false) c.error = kept;
    }
  };
  // An assertion of node:assert: a failure with the message Node gives it. ok with no message quotes its call, as
  // Node quotes it from the source; every other message is Node's own, computed from the values (node-assert).
  const assertOf = call => {
    if (!tool.asserts || call?.type !== 'CallExpression') return null;
    const c = call.callee, member = c.type === 'MemberExpression' && !c.computed;
    const base = c.type === 'Identifier' ? c : member && c.object.type === 'Identifier' ? c.object : null;
    const b = base && builtins.get(base.name);
    if (!b || !tool.asserts.modules.includes(b.from)) return null;
    const whole = b.name === '*' || b.name === 'strict';
    const method = member ? (whole ? c.property.name : null) : whole ? 'ok' : b.name;
    return method && { method, call, strict: b.from === 'node:assert/strict' || b.name === 'strict' };
  };
  const toolAssert = (s, node, { method, call, strict }) => {
    const args = call.arguments;
    if ((s.c.inline && !s.mapped && !(s.loop && ruleOf('assert-in-loop'))) || !tool.asserts.methods.includes(method) || args.some(x => x.type === 'SpreadElement')) return hole(s, node);
    const when = guard(s);
    mark(s, node, ruleOf('assertion'), 'assertion');
    let failed, message;
    if (method === 'ok' && args.length === 1) {
      const text = source.slice(call.start, call.end);
      if (text.includes('\n')) return hole(s, node);
      failed = not(bool(expression(s, args[0])));
      message = 'The expression evaluated to a falsy value:\n\n  ' + text + '\n';
    } else {
      const ref = keep(s, 'assert', choose(when, { op: 'node-assert', strict, method,
        args: array(args.map(x => expression(s, x))) }, null))();
      failed = not(nothing(ref));
      message = ref;
    }
    raise(s, node, test(s, and(when, failed)), object({ name: 'AssertionError', message, code: 'ERR_ASSERTION' }), 'assert ' + method);
  };
  // process.exit(code): the output host ends the process; the run ends there, at its own outcome.
  const toolExit = (s, node, r) => {
    const c = s.c, when = guard(s);
    // In a staged loop the exit is the item's failure: the items' prints and writes before it are made, then the
    // process ends with its code.
    if (s.loop && ruleOf('exit-in-loop') && !s.mapped && !s.each) {
      if (when === false) return scalar(null);
      mark(s, node, ruleOf('exit-in-loop'), 'exit');
      s.loop.exits = true;
      loopFailure(s, when, object({ exit: expression(s, node.arguments[0]) }));
      return scalar(null);
    }
    if (c.inline || s.loop || when === false) return scalar(hole(s, node));
    provide(s, node, r);
    const count = (labels.get('exit') ?? 0) + 1;
    labels.set('exit', count);
    c.throws.push({ message: count > 1 ? 'exit ' + count : 'exit', when: bool(when), form: c.forms.at(-1) });
    c.thrown = test(s, or(c.thrown, when));
    return scalar(null);
  };
  // A switch whose cases each end at a break (or are last): the first case equal to the value, else the default.
  const caseBody = k => {
    let body = k.consequent;
    if (body.length === 1 && body[0].type === 'BlockStatement') body = body[0].body;
    return body.at(-1)?.type === 'BreakStatement' ? { body: body.slice(0, -1), ends: true } : { body, ends: false };
  };
  const toolSwitch = (s, node) => {
    const cases = node.cases, parts = cases.map(caseBody);
    let inner = false;
    for (const p of parts) visit({ type: 'BlockStatement', body: p.body }, x => {
      if (['ForStatement', 'ForOfStatement', 'ForInStatement', 'WhileStatement', 'DoWhileStatement', 'SwitchStatement'].includes(x.type) || fn(x)) return false;
      if (x.type === 'BreakStatement' || x.type === 'ContinueStatement') inner = true;
    });
    // An empty case shares the next one's body; any other case must end at its break, unless it is the last.
    if (inner || parts.some((p, i) => p.body.length && !p.ends && i < parts.length - 1)) return hole(s, node);
    mark(s, node, ruleOf('switch'), 'switch');
    let value = expression(s, node.discriminant);
    if (value !== null && typeof value === 'object' && value.op !== 'path') value = keep(s, 'case', choose(guard(s), value, null))();
    let taken = false, pending = [];
    const defaults = [];
    cases.forEach((k, i) => {
      const p = parts[i];
      pending.push(k);
      if (!p.body.length && !p.ends && i < cases.length - 1) return;
      const tests = pending.filter(x => x.test).map(x => ({ op: 'equals', left: value, right: expression(s, x.test) }));
      const isDefault = pending.some(x => !x.test);
      pending = [];
      if (isDefault) { defaults.push({ tests, body: p.body }); return; }
      const match = tests.reduce((a, b) => or(a, b), false);
      const cond = test(s, and(not(taken), match));
      statement({ ...s, pc: test(s, and(s.pc, cond)) }, { type: 'BlockStatement', body: p.body, start: k.start, end: k.end, loc: k.loc });
      taken = test(s, or(taken, match));
    });
    for (const d of defaults) statement({ ...s, pc: test(s, and(s.pc, not(taken))) }, { type: 'BlockStatement', body: d.body, start: node.start, end: node.end, loc: node.loc });
  };
  const baseBind = bind;
  bind = function toolBind(s, env, p, value) {
    if (!inTool || p.type !== 'ArrayPattern') return baseBind(s, env, p, value);
    mark(s, p, ruleOf('list-pattern'), 'list-pattern');
    let list = emit(s, p, value);
    if (list !== null && typeof list === 'object' && list.op !== 'path') list = keep(s, 'items', choose(guard(s), list, null))();
    p.elements.forEach((item, i) => {
      if (!item) return;
      if (item.type === 'RestElement') return bind(s, env, item.argument, scalar({ op: 'slice', value: list, from: i }));
      bind(s, env, item, scalar({ op: 'member-at', value: list, key: i }, 'optional'));
    });
  };
  // A value the tool made itself (a parse or a copy) may change in place, as may each part of it a constant names. A
  // change sets that member in a new value; a name for a part that holds the member sees the new value, and a name
  // for the part replaced keeps the old one, as in JavaScript. A change is read only where nothing else can hold a part
  // of the value before its last change: otherwise it is a hole.
  const TEXTUAL = new Set(['includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'replace', 'replaceAll', 'trim',
    'trimStart', 'trimEnd', 'split', 'toLowerCase', 'toUpperCase', 'padStart', 'padEnd', 'charAt', 'join', 'toString', 'localeCompare']);
  const TRANSFORMS = new Set(['map', 'filter', 'flatMap', 'slice', 'concat']);
  const chainOf = n => {
    const keys = [];
    while (n?.type === 'MemberExpression' && !n.computed && n.property.type === 'Identifier') { keys.unshift(n.property.name); n = n.object; }
    return n?.type === 'Identifier' ? { base: n.name, keys } : null;
  };
  const prefix = (a, b) => a.length <= b.length && a.every((k, i) => k === b[i]);
  const mutable = (() => {
    const names = new Map(), roots = new Map(), assigns = [];
    const made = x => x?.type === 'CallExpression' && x.arguments.length === 1 && (x.callee.type === 'Identifier' ? x.callee.name === 'structuredClone'
      : x.callee.type === 'MemberExpression' && !x.callee.computed && x.callee.object.name === 'JSON' && x.callee.property.name === 'parse');
    for (const item of syntax.body) {
      if (item.type !== 'VariableDeclaration') continue;
      for (const d of item.declarations) {
        if (d.id.type !== 'Identifier' || !d.init) continue;
        if (made(d.init)) { names.set(d.id.name, { root: d.id.name, path: [], at: d.end, node: d }); roots.set(d.id.name, { last: -1, safe: true }); continue; }
        const c = item.kind === 'const' && chainOf(d.init);
        if (c && c.keys.length && names.has(c.base)) {
          const b = names.get(c.base);
          names.set(d.id.name, { root: b.root, path: [...b.path, ...c.keys], at: d.end, node: d });
        }
      }
    }
    const scan = st => {
      if (st.type === 'IfStatement') { scan(st.consequent); if (st.alternate) scan(st.alternate); return; }
      if (st.type === 'BlockStatement') return st.body.forEach(scan);
      const e = st.type === 'ExpressionStatement' && st.expression;
      if (e?.type !== 'AssignmentExpression' || e.operator !== '=') return;
      const c = chainOf(e.left);
      if (!c || !c.keys.length || !names.has(c.base)) return;
      const b = names.get(c.base);
      assigns.push({ node: e, root: b.root, path: [...b.path, ...c.keys], via: c.base });
    };
    syntax.body.forEach(scan);
    const unsafe = root => { const r = roots.get(root); if (r) r.safe = false; };
    for (const a of assigns) roots.get(a.root).last = Math.max(roots.get(a.root).last, a.node.end);
    for (const a of assigns) {
      // A part replaced: a name for it, or for a part of it, keeps the old part and changes nothing after.
      for (const [name, x] of names) if (x.root === a.root && x.path.length && x.at < a.node.start && prefix(a.path, x.path) &&
        assigns.some(b => b.via === name && b.node.start > a.node.start)) unsafe(a.root);
      // A part given from elsewhere is shared with it: nothing under it changes after.
      if (chainOf(a.node.right) && assigns.some(b => b.root === a.root && b.node.start > a.node.start && b.path.length > a.path.length && prefix(a.path, b.path)))
        unsafe(a.root);
    }
    const walk = (n, parents) => {
      if (!n || typeof n.type !== 'string') return;
      const parent = parents.at(-1);
      if (n.type === 'Identifier' && names.has(n.name) && !(parent?.type === 'MemberExpression' && parent.property === n && !parent.computed) &&
          !(parent?.type === 'Property' && parent.key === n && !parent.computed && !parent.shorthand) && !(parent?.type === 'VariableDeclarator' && parent.id === n)) {
        const x = names.get(n.name), r = roots.get(x.root);
        if (n.start < r.last || parents.some(p => p.type === 'FunctionDeclaration')) {
          let top = n, i = parents.length - 1;
          while (parents[i]?.type === 'MemberExpression' && parents[i].object === top && !parents[i].computed) top = parents[i--];
          const up = parents[i], keys = chainOf(top)?.keys ?? [], last = keys.at(-1);
          const own = names.get(up?.type === 'VariableDeclarator' && up.init === top ? up.id.name : '')?.node === up;
          const target = up?.type === 'AssignmentExpression' && up.left === top && assigns.some(a => a.node === up);
          const call = up?.type === 'CallExpression' && up.callee === top;
          // A part replaced by a chain of transforms of itself: the old part is left for the new.
          let k = i;
          while (parents[k - 1]?.type === 'MemberExpression' && parents[k - 1].object === parents[k] && !parents[k - 1].computed &&
            TRANSFORMS.has(parents[k - 1].property.name) && parents[k - 2]?.type === 'CallExpression' && parents[k - 2].callee === parents[k - 1]) k -= 2;
          const replaced = call && TRANSFORMS.has(last) && assigns.some(a => a.node.right === parents[k] && a.root === x.root && a.path.join('.') === [...x.path, ...keys.slice(0, -1)].join('.'));
          const plain = last === 'length' || (call && TEXTUAL.has(last)) || ['BinaryExpression', 'UnaryExpression', 'TemplateLiteral'].includes(up?.type) ||
            (['IfStatement', 'ConditionalExpression'].includes(up?.type) && up.test === top) ||
            (up?.type === 'CallExpression' && up.arguments.includes(top) && (chainOf(up.callee)?.base === 'JSON' && chainOf(up.callee).keys.join('.') === 'stringify' ||
              ['String', 'Number', 'Boolean'].includes(up.callee.name)));
          if (parents.some(p => p.type === 'FunctionDeclaration') || !(own || target || replaced || plain)) unsafe(x.root);
        }
        if (parent?.type === 'AssignmentExpression' && parent.left === n) unsafe(x.root);
      }
      parents.push(n);
      for (const [k, v] of Object.entries(n)) {
        if (k === 'loc' || k === 'range') continue;
        if (Array.isArray(v)) v.forEach(y => walk(y, parents));
        else if (v && typeof v === 'object') walk(v, parents);
      }
      parents.pop();
    };
    walk(syntax, []);
    return { names, roots, assigns, detached: new Set() };
  })();
  const toolChange = (s, e, a) => {
    const r = ruleOf('member-assignment');
    if (!r || !mutable.roots.get(a.root).safe || s.loop || s.c !== s.c.top || mutable.detached.has(a.via)) return hole(s, e);
    const vars = lookup(s.env, a.root), current = vars?.get(a.root);
    if (!current || current.kind === 'record' || !Object.hasOwn(current, 'expr')) return hole(s, e);
    const value = expression(s, e.right);
    const set = (obj, [k, ...rest]) => ({ op: 'merge', values: [obj, object({ [k]: rest.length ? set(member(obj, k), rest) : value })] });
    const when = guard(s);
    let next = set(current.expr, a.path);
    if (when !== true) next = choose(when, next, current.expr);
    const ref = keep(s, a.root, next);
    write(vars, a.root, scalar(ref()));
    for (const [name, x] of mutable.names) {
      if (x.root !== a.root || !x.path.length || x.at > e.start || mutable.detached.has(name)) continue;
      if (x.path.length < a.path.length && prefix(x.path, a.path)) { const v = lookup(s.env, name); if (v) write(v, name, scalar(member(ref(), x.path.join('.')))); }
      else if (prefix(a.path, x.path)) mutable.detached.add(name);
    }
    credit(s, e, r);
    mark(s, e, r, 'op:merge');
  };
  const baseStatement = statement;
  statement = function toolStatement(s, node) {
    if (!s.c.top) return baseStatement(s, node);
    const change = node.type === 'ExpressionStatement' && mutable.assigns.find(a => a.node === node.expression);
    if (change) return toolChange(s, node.expression, change);
    if (node.type === 'ExpressionStatement' && eachLoop(s, node)) return;
    // An if statement's test is evaluated only when the statement runs.
    if (node.type === 'IfStatement' && ruleOf('loop')) {
      const value = choose(guard(s), expression(s, node.test), false), rule = ruleFor(node);
      credit(s, node, rule);
      mark(s, node, rule, 'when');
      const cond = test(s, value);
      statement({ ...s, pc: test(s, and(s.pc, cond)) }, node.consequent);
      if (node.alternate) statement({ ...s, pc: test(s, and(s.pc, not(cond))) }, node.alternate);
      return;
    }
    if (node.type === 'ThrowStatement') return toolThrow(s, node);
    if (node.type === 'SwitchStatement' && ruleOf('switch')) return toolSwitch(s, node);
    const assertion = node.type === 'ExpressionStatement' && assertOf(node.expression);
    if (assertion) return toolAssert(s, node, assertion);
    if (node.type === 'TryStatement') return toolTry(s, node);
    return baseStatement(s, node);
  };

  // A list mapped through one provider's read: that read is asked once for each item.
  const usesEach = (body, env) => {
    let found = false;
    const called = new Set();
    const look = (n, e) => visit(n, x => {
      if (found || x.type !== 'CallExpression') return;
      if (toolRules.some(r => r.each && r.sej.provider && matches(r, x))) found = true;
      else if (x.callee.type === 'Identifier') {
        const f = lookup(e, x.callee.name)?.get(x.callee.name);
        if (f?.kind === 'fn' && !called.has(f.node)) { called.add(f.node); look(f.node.body, f.env); }
      }
    });
    look(body, env);
    return found;
  };
  // A body that fails: a throw or an assertion of its own.
  const failsIn = body => {
    let found = false;
    visit(body, x => { if (fn(x) && x !== body) return false; if (x.type === 'ThrowStatement' || (x.type === 'ExpressionStatement' && assertOf(x.expression))) found = true; });
    return found;
  };
  // A helper named in its place is called with the item and its index, as .map calls it.
  const helper = (s, f) => {
    const v = f?.type === 'Identifier' ? lookup(s.env, f.name)?.get(f.name) : null;
    return v?.kind === 'fn' ? { f: v.node, env: v.env } : fn(f) ? { f, env: s.env } : null;
  };
  const eachMap = (s, node) => {
    const { f, env: outer } = helper(s, node.arguments[0]);
    // The item may be taken apart by a pattern of plain names: [a, , b] by place, { a, b: c } by key.
    const named = p => p?.type === 'Identifier';
    const parts = p => named(p) ? [['', p.name]] : !ruleOf('map-patterns') ? null
      : p.type === 'ArrayPattern' && p.elements.every(e => e === null || named(e)) ? p.elements.flatMap((e, k) => e ? [[String(k), e.name]] : [])
      : p.type === 'ObjectPattern' && p.properties.every(q => q.type === 'Property' && !q.computed && named(q.value) &&
        ['Identifier', 'Literal'].includes(q.key.type)) ? p.properties.map(q => [keyOf(q.key), q.value.name]) : null;
    if (s.c.inline || f.async || f.params.length > 2 || !named(f.params[1] ?? { type: 'Identifier' }) || !parts(f.params[0] ?? { type: 'Identifier' }))
      return scalar(hole(s, node));
    const list = expression(s, node.callee.object);
    const item = fresh('item').slice(1), env = scope(outer), ctx = { list, item, name: null, when: bool(guard(s)) };
    const items = shaped() ? peek(s, node.callee.object)?.items ?? null : null;
    const partShape = at => at === '' ? items : /^\d+$/.test(at) ? items?.items ?? null : items?.fields?.[at] ?? null;
    f.params.forEach((p, i) => i ? env.vars.set(p.name, scalar(path('', item + 'Index')))
      : parts(p).forEach(([at, name]) => env.vars.set(name, withShape(scalar(path(at, item)), partShape(at)))));
    // A body of constants, assertions and failures, and a return: each constant is its value, written where it is
    // used. Every item is computed, then the first item's first failure is raised, as the map would have thrown it.
    let body = f.body;
    const failures = [], sub = { ...inner(s), env, each: ctx, mapped: failures };
    if (body.type === 'BlockStatement') {
      const last = body.body.at(-1), lets = body.body.slice(0, -1);
      const throws = x => x.type === 'ThrowStatement' || (x.type === 'BlockStatement' && x.body.length === 1 && x.body[0].type === 'ThrowStatement');
      if (last?.type !== 'ReturnStatement' || !last.argument || lets.some(d => !(d.type === 'VariableDeclaration' && d.kind === 'const' &&
          d.declarations.every(x => x.id.type === 'Identifier' && x.init)) && !(d.type === 'ExpressionStatement' && assertOf(d.expression)) &&
          !(d.type === 'IfStatement' && !d.alternate && throws(d.consequent)))) return scalar(hole(s, node));
      for (const d of lets) {
        if (d.type === 'VariableDeclaration') for (const x of d.declarations) env.vars.set(x.id.name, read(sub, x.init));
        else statement(sub, d);
      }
      body = last.argument;
    }
    const value = wrap(sub, expression(sub, body));
    mark(s, node, ruleOf('each'), 'op:map');
    if (failures.length) {
      const acc = fresh('acc'), first = wrap(sub, failures.reduceRight((rest, x) => choose(x.when, x.error, rest), null));
      const failure = keep(s, 'failure', choose(guard(s), { op: 'fold', from: list, as: item, into: acc, initial: null,
        value: choose(nothing(path('', acc)), first, path('', acc)) }, null))();
      raise(s, node, test(s, and(guard(s), not(nothing(failure)))), failure, 'map failed');
    }
    return scalar({ op: 'map', from: list, as: item, value });
  };
  // A loop whose body reads, fails or writes, staged so that what a person sees is unchanged:
  // 1. each read is asked for every item before the loop (a read has no effect, and its request uses only the item);
  // 2. one fold computes every item's work and the item's first failure, in body order: a refused read, a throw or an
  //    assertion, and it stops at the first item that fails;
  // 3. each write or print is then made for the items before that failure, in item order;
  // 4. the loop's failure is raised.
  // Writes to distinct files commute. A body prints at most once, so the output keeps the original's order.
  // A loop inside it that writes is staged the same way: its fold carries its items' writes, which the outer item adds
  // to its own in order.
  const effectsIn = (s, body) => {
    let found = false;
    const called = new Set();
    const look = (n, env) => visit(n, x => {
      if (found) return false;
      if (x.type === 'ThrowStatement' || (x.type === 'ExpressionStatement' && assertOf(x.expression))) { found = true; return false; }
      if (x.type !== 'CallExpression') return;
      if (toolRules.some(r => r.sej.provider && !r.hoist && matches(r, x))) found = true;
      else if (x.callee.type === 'Identifier') {
        const f = lookup(env, x.callee.name)?.get(x.callee.name);
        if (f?.kind === 'fn' && !called.has(f.node)) { called.add(f.node); look(f.node.body, f.env); }
      }
    });
    look(body, s.env);
    return found;
  };
  // A value the loop's body kept, written where it is used.
  const inlined = (x, steps) => {
    if (!x || typeof x !== 'object') return x;
    if (Array.isArray(x)) return x.map(y => inlined(y, steps));
    if (x.op === 'path' && typeof x.from === 'string') {
      const step = steps.find(k => k.name === x.from);
      if (step) {
        const v = inlined(step.expression, steps);
        return x.path ? member(v, x.path) : v;
      }
    }
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, inlined(v, steps)]));
  };
  const renamed = (x, names) => {
    if (!x || typeof x !== 'object') return x;
    if (Array.isArray(x)) return x.map(y => renamed(y, names));
    const out = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, renamed(v, names)]));
    if (out.op === 'path' && Object.hasOwn(names, out.from)) out.from = names[out.from];
    return out;
  };
  const refusalOf = error => {
    const named = member(error, 'name');
    return object({ name: choose(nothing(named), 'Error', named), message: member(error, 'message'), code: member(error, 'code') });
  };
  // A failure inside a staged loop: the item's, in body order; the statements after it in the body do not run.
  const loopFailure = (s, when, error) => {
    const loop = s.loop;
    if (when === false) return;
    if (loop.catching?.length) loop.catching.at(-1).push({ when: bool(when), error });
    else if (loop.round === 2) loop.failures.push({ when: bool(when), error });
    s.c.thrown = test(s, or(s.c.thrown, when));
  };
  // A read in a loop inside a staged loop: one step reads for every pair of an outer item and its inner items, in the
  // order Node reads them, and each inner item's answer is at its pair's place in that list.
  const nestedRead = (s, node, r) => {
    const loop = s.loop, parent = loop.parent, t = r.sej, top = s.c.top;
    const through = x => inlined(inlined(x, s.c.steps), parent.steps ?? []);
    const request = through(fillTool(s, node, t.request)), list = through(loop.list);
    if (free(request).some(v => v !== loop.as && v !== parent.as) || free(list).some(v => v !== parent.as))
      return scalar(hole(s, node));
    const items = choose(nothing(list), empty, list);
    // Only the round each loop is written in names a step: what an inspecting round keeps is never written.
    const written = ruleOf('nested-reads-written');
    const key = node.start + ' ' + JSON.stringify(renamed(written ? [request, list] : request, { [loop.as]: '#inner' }));
    let name = parent.reads.get(key) ?? (!written || (loop.round === 2 && parent.round === 2) ? null : '#inspected');
    if (!name) {
      name = number(top, r.id);
      parent.reads.set(key, name);
      const pair = fresh('pair').slice(1);
      top.steps.push({ name, provider: t.provider, ...(parent.when === true ? {} : { when: parent.when }),
        each: { op: 'flat-map', from: parent.list, as: parent.as, value: { op: 'map', from: items, as: loop.as,
          value: object({ outer: path('', parent.as), inner: path('', loop.as) }) } },
        as: pair, limit: tool.limit,
        expression: { op: 'let', bindings: { [parent.as]: path('outer', pair), [loop.as]: path('inner', pair) }, value: request } });
    }
    mark(s, node, r, 'provider:' + t.provider);
    s.c.forms.at(-1).at = name;
    const earlier = fresh('earlier');
    const before = { op: 'length', value: { op: 'flat-map', as: parent.as, value: items, from: { op: 'filter', from: parent.list,
      as: earlier, where: { op: 'greater-than', left: path('', parent.as + 'Index'), right: path('', earlier + 'Index') } } } };
    const answer = { op: 'member-at', value: path(name), key: { op: 'add', left: before, right: path('', loop.as + 'Index') } };
    if (r.refusal === 'throws') loopFailure(s, test(s, and(guard(s), not(nothing(member(answer, 'error'))))), refusalOf(member(answer, 'error')));
    return scalar(t.answer ? member(answer, t.answer) : null, r.gives);
  };
  const loopRead = (s, node, r) => {
    const loop = s.loop, t = r.sej, top = s.c.top;
    if (loop.parent && ruleOf('nested-reads') && !loop.parent.parent) return nestedRead(s, node, r);
    if (loop.parent) return scalar(hole(s, node));
    let request = inlined(fillTool(s, node, t.request), s.c.steps);
    if (free(request).some(v => v !== loop.as)) return scalar(hole(s, node));
    request = renamed(request, { [loop.as]: loop.item });
    const key = node.start + ' ' + JSON.stringify(request);
    let name = loop.reads.get(key);
    if (!name) {
      name = number(top, r.id);
      loop.reads.set(key, name);
      top.steps.push({ name, provider: t.provider, ...(loop.when === true ? {} : { when: loop.when }),
        each: loop.list, as: loop.item, limit: tool.limit, expression: request });
    }
    mark(s, node, r, 'provider:' + t.provider);
    s.c.forms.at(-1).at = name;
    const answer = { op: 'member-at', value: path(name), key: path('', loop.as + 'Index') };
    if (r.refusal === 'throws') loopFailure(s, test(s, and(guard(s), not(nothing(member(answer, 'error'))))), refusalOf(member(answer, 'error')));
    return scalar(t.answer ? member(answer, t.answer) : null, r.gives);
  };
  const loopEffect = (s, node, r) => {
    const loop = s.loop;
    if (r.awaited || asynchronous.includes(r.sej.provider)) return scalar(hole(s, node));
    const request = fillTool(s, node, r.sej.request);
    if (loop.round === 2) {
      const prints = loop.effects.filter(e => e.r.sej.provider === 'output' && e.node !== node);
      if (r.sej.provider === 'output' && prints.length && !ruleOf('loop-prints')) return scalar(hole(s, node));
      loop.effects.push({ r, node, request, when: bool(guard(s)) });
    }
    mark(s, node, r, 'provider:' + r.sej.provider);
    return scalar(null);
  };
  const toolLoop = (s, node, item, index, parent = null) => {
    const r = ruleFor({ ...node, type: 'ForOfStatement' });
    if (!r) return hole(s, node);
    let list = expression(s, node.right);
    if (list?.op !== 'path') list = keep(s, 'list', choose(guard(s), list, null))();
    const as = fresh('x'), acc = fresh('acc');
    const loop = { when: bool(guard(s)), list, as, item: fresh('item').slice(1), reads: new Map(), effects: [], failures: [], round: 0, parent };
    function round(sub) {
      loop.round++;
      // What the body keeps, so a loop inside it can write a kept value where it is used.
      loop.steps = sub.c.steps;
      const env = scope(sub.env);
      bind(sub, env, item, scalar(path('', as)));
      if (index) bind(sub, env, index, scalar(path('', as + 'Index')));
      statement({ ...sub, env, loop }, node.body);
    }
    const { carry } = inspect(s, round);
    const initial = accumulator(s, node, carry, acc);
    const body = inner(s);
    round(body);
    if (body.frame.live !== true || body.c.raises.length || body.c.throws.length) return hole(s, node);
    if (parent && ((loop.failures.length && !ruleOf('loop-patterns')) ||
      (!ruleOf('loop-prints') && [...parent.effects, ...loop.effects].filter(e => e.r.sej.provider === 'output').length > 1)))
      return hole(s, node);
    // Every print of an item, in body order, is one list of outputs: the items' prints in the order Node makes them.
    const outs = loop.effects.filter(e => e.r.sej.provider === 'output');
    if (ruleOf('loop-prints') && outs.length > 1) {
      const merged = { r: outs[0].r, node: outs[0].node, when: true,
        list: concat(outs.map(e => choose(e.when, e.list ?? array([e.request]), empty))) };
      loop.effects.splice(loop.effects.indexOf(outs[0]), 1, merged);
      for (const e of outs.slice(1)) loop.effects.splice(loop.effects.indexOf(e), 1);
      if (parent) {
        const kept = parent.effects.filter(e => e.r.sej.provider === 'output');
        if (kept.length) return hole(s, node);
      }
    }
    credit(s, node, r);
    const fields = nextFields(body, node, carry);
    fields['#failure'] = loop.failures.reduceRight((rest, f) => choose(f.when, f.error, rest), null);
    initial['#failure'] = null;
    loop.effects.forEach((e, i) => {
      initial['#effect' + i] = empty;
      fields['#effect' + i] = concat([path('#effect' + i, acc), choose(e.when, e.list ?? array([e.request]), empty)]);
    });
    const value = choose(nothing(path('#failure', acc)), wrap(body, object(fields)), path('', acc));
    const expr = { ...r.sej, initial: object(initial), value, from: list, as, into: acc };
    const ref = keep(s, 'each', choose(guard(s), expr, expr.initial));
    install(carry, ref);
    if (parent) {
      if (parent.round === 2) loop.effects.forEach((e, i) => parent.effects.push({ r: e.r, node: e.node, list: ref('#effect' + i), when: bool(guard(s)) }));
      // An inner loop's failure is its outer item's: that item fails there, and the statements after it do not run.
      if (loop.exits) parent.exits = true;
      if (loop.failures.length) raise(s, node, test(s, and(guard(s), not(nothing(ref('#failure'))))), ref('#failure'), 'loop failed');
      return;
    }
    loop.effects.forEach((e, i) => {
      const name = number(s.c, e.r.id), it = fresh('item').slice(1), when = bool(guard(s));
      s.c.steps.push({ name, provider: e.r.sej.provider, ...(when === true ? {} : { when }), each: ref('#effect' + i),
        as: it, limit: tool.limit, expression: path('', it) });
      claim(s.c, name);
      if (e.r.refusal === 'throws') {
        const first = { from: path(name), as: '$refused', where: not(nothing(path('error', '$refused'))) };
        raise(s, e.node, test(s, and(when, { op: 'some', ...first })), refusalOf(member({ op: 'find', ...first }, 'error')), e.r.id + ' refused');
      }
    });
    if (loop.failures.length && loop.exits && ruleOf('exit-in-loop')) return loopExit(s, node, ref('#failure'));
    if (loop.failures.length) raise(s, node, test(s, and(guard(s), not(nothing(ref('#failure'))))), ref('#failure'), 'loop failed');
  };
  // A loop that ended at an item's exit ends the process with its code, after the items' effects; any other failure
  // is raised as before.
  const loopExit = (s, node, failed) => {
    const code = member(failed, 'exit'), failing = and(guard(s), not(nothing(failed)));
    raise(s, node, test(s, and(failing, nothing(code))), failed, 'loop failed');
    const when = bool(test(s, and(failing, not(nothing(code))))), r = ruleOf('exit'), name = number(s.c, r.id);
    s.c.steps.push({ name, provider: 'output', ...(when === true ? {} : { when }), expression: object({ exit: code }) });
    mark(s, node, r, 'provider:output');
    claim(s.c, name, s.c.forms.length - 1);
    const count = (labels.get('exit') ?? 0) + 1;
    labels.set('exit', count);
    s.c.throws.push({ message: count > 1 ? 'exit ' + count : 'exit', when, form: s.c.forms.at(-1) });
    s.c.thrown = test(s, or(s.c.thrown, when));
  };
  const baseIterate = iterate;
  // for (const [index, item] of list.entries()): the list itself, each item given with its index.
  const entriesOf = node => {
    const r = node.type === 'ForOfStatement' ? node.right : null, d = node.left?.declarations?.[0]?.id;
    if (!ruleOf('entries-of') || r?.type !== 'CallExpression' || r.callee.type !== 'MemberExpression' || r.callee.computed ||
        r.callee.property.name !== 'entries' || r.arguments.length || d?.type !== 'ArrayPattern' || d.elements.length !== 2 ||
        d.elements.some(e => e && e.type !== 'Identifier') || !d.elements[1]) return null;
    return { list: r.callee.object, index: d.elements[0], item: d.elements[1] };
  };
  // A continue of this loop anywhere in a statement, not counting the loops and functions it holds.
  const continues = x => {
    if (!x || typeof x !== 'object') return false;
    if (Array.isArray(x)) return x.some(continues);
    if (x.type === 'ContinueStatement') return true;
    if (fn(x) || ['ForStatement', 'ForOfStatement', 'ForInStatement', 'WhileStatement', 'DoWhileStatement'].includes(x.type)) return false;
    return Object.entries(x).some(([k, v]) => k !== 'loc' && v && typeof v === 'object' && continues(v));
  };
  // A loop body's guard clause, if (c) { ...; continue; }, makes the rest of the body its else; a continue on its own
  // leaves the rest unread.
  const skipRest = block => {
    const body = [];
    for (const [i, x] of block.body.entries()) {
      if (x.type === 'ContinueStatement' && !x.label) return { ...block, body };
      const branch = x.type === 'IfStatement' && !x.alternate ? x.consequent : null;
      const list = branch?.type === 'BlockStatement' ? branch.body : branch ? [branch] : null;
      const last = list?.at(-1);
      if (last?.type === 'ContinueStatement' && !last.label && !continues(list.slice(0, -1))) {
        const kept = { type: 'BlockStatement', start: branch.start, end: branch.end, loc: branch.loc, body: list.slice(0, -1) };
        const rest = block.body.slice(i + 1);
        body.push({ ...x, consequent: kept, alternate: rest.length ? skipRest({ ...block, body: rest }) : null });
        return { ...block, body };
      }
      body.push(x);
    }
    return { ...block, body };
  };
  iterate = function toolIterate(s, node) {
    if (inTool && ruleOf('continue-guard') && node.body?.type === 'BlockStatement' && continues(node.body.body)) {
      mark(s, node, ruleOf('continue-guard'), 'guard:continue');
      node = { ...node, body: skipRest(node.body) };
    }
    const e = entriesOf(node);
    if (e) {
      mark(s, node.right, ruleOf('entries-of'), 'op:fold');
      node = { ...node, right: e.list, left: { type: 'ForEachParameters', item: e.item, index: e.index } };
    }
    const v = e ? e.item : node.left?.declarations?.[0]?.id ?? node.left, index = e ? e.index : null;
    // Each item has the shape the list's items have.
    if (shaped() && node.type === 'ForOfStatement' && v) pending.set(v, peek(s, node.right)?.items ?? null);
    // The item taken apart by a pattern binds each name from it, as a name binds the whole item.
    const named = v?.type === 'Identifier' || (ruleOf('loop-patterns') && ['ObjectPattern', 'ArrayPattern'].includes(v?.type));
    if (s.loop && s.c.top && node.type === 'ForOfStatement' && named && effectsIn(s, node.body))
      return toolLoop(s, node, v, index, s.loop);
    if (!s.c.top || s.c !== s.c.top || node.type !== 'ForOfStatement' || !named || !effectsIn(s, node.body))
      return baseIterate(s, node);
    return toolLoop(s, node, v, index);
  };
  // list.forEach((item, index) => { ... }) at a tool's top level: the same loop.
  const eachLoop = (s, node) => {
    const call = node.expression, f = call?.arguments?.[0];
    if (call?.type !== 'CallExpression' || call.callee.type !== 'MemberExpression' || call.callee.computed ||
        call.callee.property.name !== 'forEach' || call.arguments.length !== 1 || !fn(f) || f.async || f.generator ||
        f.params.length > 2 || f.params.some(p => p.type !== 'Identifier')) return false;
    const body = f.body.type === 'BlockStatement' ? f.body : { type: 'ExpressionStatement', expression: f.body, start: f.body.start, end: f.body.end, loc: f.body.loc };
    if (s.c === s.c.top && effectsIn(s, f.body)) {
      toolLoop(s, { type: 'ForOfStatement', right: call.callee.object, body, start: node.start, end: node.end, loc: node.loc }, f.params[0], f.params[1]);
      return true;
    }
    // Without effects it is a fold over the list, the item and its index given as forEach gives them.
    if (!ruleOf('each-fold') || effectsIn(s, f.body)) return false;
    mark(s, call, ruleOf('each-fold'), 'op:fold');
    baseIterate(s, { type: 'ForOfStatement', right: call.callee.object, body, start: node.start, end: node.end, loc: node.loc,
      left: { type: 'ForEachParameters', item: f.params[0], index: f.params[1] } });
    return true;
  };
  const itemBind = bind;
  bind = function toolBind(s, env, p, value) {
    if (p?.type !== 'ForEachParameters') return itemBind(s, env, p, value);
    if (p.item) itemBind(s, env, p.item, value);
    if (p.index) itemBind(s, env, p.index, scalar(path('', value.expr.from + 'Index')));
  };
  // const { a, b: c, ...rest } = value: the members named bound as ever, rest the value's own entries but those, in
  // the order Node keeps them.
  const restBind = bind;
  bind = function toolBind(s, env, p, value) {
    const rest = p?.type === 'ObjectPattern' && p.properties.at(-1)?.type === 'RestElement' ? p.properties.at(-1) : null;
    if (!rest || !inTool) return restBind(s, env, p, value);
    const named = p.properties.slice(0, -1);
    if (!ruleOf('object-rest') || rest.argument.type !== 'Identifier' || named.some(x => x.type !== 'Property' || x.computed))
      return hole(s, p);
    mark(s, p, ruleOf('object-rest'), 'op:node-object');
    restBind(s, env, { ...p, properties: named }, value);
    const entries = { op: 'node-object', method: 'entries', args: array([emit(s, p, value)]) };
    const kept = { op: 'filter', from: entries, as: '$entry', where: not({ op: 'includes', in: literal(named.map(x => keyOf(x.key))), value: path('0', '$entry') }) };
    return restBind(s, env, rest.argument, scalar({ op: 'node-object', method: 'fromEntries', args: array([kept]) }));
  };
  // The key of a comparator (a, b) => a.key.localeCompare(b.key), or null.
  const textKey = f => {
    if (!fn(f) || f.async || f.params.length !== 2 || f.params.some(p => p.type !== 'Identifier')) return null;
    const body = f.body.type !== 'BlockStatement' ? f.body
      : f.body.body.length === 1 && f.body.body[0].type === 'ReturnStatement' ? f.body.body[0].argument : null;
    const side = (x, p) => x?.type === 'MemberExpression' && !x.computed && x.object.type === 'Identifier' && x.object.name === p.name ? x.property.name : null;
    if (body?.type !== 'CallExpression' || body.callee.type !== 'MemberExpression' || body.callee.computed ||
        body.callee.property.name !== 'localeCompare' || body.arguments.length !== 1) return null;
    const a = side(body.callee.object, f.params[0]), b = side(body.arguments[0], f.params[1]);
    return a && a === b ? a : null;
  };

  // A pure helper named in .map: called with each item and its index, as .map calls it.
  const mapNamed = (s, node) => {
    const v = lookup(s.env, node.arguments[0].name).get(node.arguments[0].name);
    if (v.node.params.length > 2 || v.node.async || v.node.generator) return scalar(hole(s, node));
    const list = expression(s, node.callee.object), item = fresh('item');
    const items = shaped() ? peek(s, node.callee.object)?.items ?? null : null;
    const sub = inner(s), result = invoke(sub, v, [withShape(scalar(path('', item)), items), scalar(path('', item + 'Index'))]);
    if (sub.c.throws.length || sub.c.raises.length || sub.c.steps.some(k => k.provider)) return scalar(hole(s, node));
    mark(s, node, ruleOf('each'), 'op:map');
    return scalar({ op: 'map', from: list, as: item, value: wrap(sub, emit(sub, node, result)) });
  };
  // text.replace(pattern, callback): the text cut where Node calls the callback, each match given to the callback as Node
  // gives it (the match, each group, its index and the whole text), its value made text, and the pieces joined.
  const replaceBy = (s, node) => {
    const [re, arg] = node.arguments;
    const v = arg.type === 'Identifier' ? lookup(s.env, arg.name)?.get(arg.name) : closure(arg, s.env);
    if (v?.kind !== 'fn' || v.node.async || v.node.generator || v.node.params.some(p => p.type !== 'Identifier')) return scalar(hole(s, node));
    const count = new RegExp(re.regex.pattern + '|', re.regex.flags.replace(/[gy]/g, '')).exec('').length - 1;
    const id = fresh('text'), as = fresh('piece'), whole = path('', id);
    const args = [path('match', as), ...Array.from({ length: count }, (_, i) => path('groups.' + i, as)), path('index', as), whole];
    const sub = inner(s), result = invoke(sub, v, args.map(a => scalar(a)));
    if (sub.c.throws.length || sub.c.raises.length || sub.c.steps.some(k => k.provider)) return scalar(hole(s, node));
    mark(s, node, ruleOf('pattern-replace-callback'), 'op:node-pattern');
    const pieces = { op: 'node-pattern', method: 'pieces', value: whole, pattern: re.regex.pattern, flags: re.regex.flags };
    const each = { op: 'map', from: pieces, as, value: choose(path('matched', as), { op: 'node-text', value: wrap(sub, emit(sub, node, result)) }, path('text', as)) };
    return scalar({ op: 'let', bindings: { [id]: expression(s, node.callee.object) }, value: { op: 'join', value: each, separator: '' } }, 'text');
  };
  // list.reduce(callback, initial): one fold over the list from the initial value; the callback, called with the
  // value so far, the item and its index, gives the next value. A callback that reads, fails or throws is not folded.
  const reduceOf = (s, node) => {
    const [arg, initial] = node.arguments;
    const v = arg.type === 'Identifier' ? lookup(s.env, arg.name)?.get(arg.name) : fn(arg) ? closure(arg, s.env) : null;
    if (v?.kind !== 'fn' || v.node.params.length > 3 || v.node.async || v.node.generator ||
        v.node.params.some(p => p.type !== 'Identifier')) return scalar(hole(s, node));
    const list = expression(s, node.callee.object), start = expression(s, initial), item = fresh('item'), into = fresh('acc');
    const sub = inner(s), result = invoke(sub, v, [scalar(path('', into)), scalar(path('', item)), scalar(path('', item + 'Index'))]);
    if (sub.c.throws.length || sub.c.raises.length || sub.c.steps.some(k => k.provider)) return scalar(hole(s, node));
    mark(s, node, ruleOf('reduce'), 'op:fold');
    return scalar({ op: 'fold', from: list, as: item, into, initial: start, value: wrap(sub, emit(sub, node, result)) });
  };

  // A read of the file the statement before it wrote, in the same scope with nothing between, answers the bytes
  // written. The written value is taken again only where taking it calls, assigns and awaits nothing.
  const ownStatement = statement;
  const sourceOf = n => request.source.slice(n.start, n.end);
  const still = n => { let ok = true; visit(n, x => { if (['CallExpression', 'NewExpression', 'AssignmentExpression', 'UpdateExpression',
    'AwaitExpression', 'TaggedTemplateExpression', 'YieldExpression'].includes(x.type) || fn(x)) ok = false; return ok; }); return ok; };
  statement = function readOwnWrite(s, node) {
    if (!s.c.top || !ruleOf('read-own-write')) return ownStatement(s, node);
    const wrote = s.c.wrote, d = node.type === 'VariableDeclaration' && node.declarations.length === 1 ? node.declarations[0] : null;
    s.c.wrote = null;
    if (wrote && wrote.env === s.env && d?.id.type === 'Identifier' && d.init?.type === 'CallExpression' &&
        matches(ruleOf('read-bytes'), d.init) && sourceOf(d.init.arguments[0]) === wrote.path) {
      const v = read(s, wrote.content);
      mark(s, d.init, ruleOf('read-own-write'), 'op:node-bytes');
      const bytes = v.kind === 'bytes' ? v.expr : { op: 'node-bytes', value: emit(s, wrote.content, v), from: 'utf8' };
      return ownStatement(s, { ...node, declarations: [{ ...d, init: { type: 'ToolValue', value: bytes, kind: 'bytes', start: d.init.start, end: d.init.end, loc: d.init.loc } }] });
    }
    const result = ownStatement(s, node), call = node.type === 'ExpressionStatement' ? node.expression : null;
    if (call?.type === 'CallExpression' && ['write-file', 'write-file-encoding'].some(id => ruleOf(id) && matches(ruleOf(id), call)) && still(call.arguments[1]))
      s.c.wrote = { path: sourceOf(call.arguments[0]), content: call.arguments[1], env: s.env };
    return result;
  };
  // A linked library's export runs its port's source as a step of this document. A runs step runs wherever the run
  // reaches it, so it is written only where no branch decides it, and a library that calls a host only where nothing
  // failed before it. The library's error is this run's failure; its value is the call's.
  const runLinked = (s, node, target, args) => {
    const r = node.type === 'ImportDeclaration' ? initImport : ruleOf('linked-library');
    if (s.c.inline || s.loop || s.mapped || s.each || and(s.pc, s.frame.live) !== true || (!target.pure && guard(s) !== true) ||
      args.length > target.params.length || args.some(a => a.type === 'SpreadElement')) return scalar(hole(s, node));
    const fields = Object.fromEntries(target.params.map((p, i) => [p, i < args.length ? expression(s, args[i]) : null]));
    if (target.initialize) {
      const init = initializers.get(target.initialize.source);
      fields[init.url] = init.address;
      fields[init.bindings] = s.c.top.imports?.[init.key] ?? path(tool.initialization.bindings + '.' + init.key);
    }
    const name = number(s.c, 'invoke');
    s.c.steps.push({ name, runs: target.source, expression: object(fields) });
    mark(s, node, r, 'runs:' + target.source);
    claim(s.c, name);
    if (initImport && target.canFail === false) return scalar(path(name + '.value'));
    const error = path(name + '.error');
    raise(s, node, test(s, and(guard(s), not(nothing(error)))), error, target.name + ' failed');
    // The outcome only propagates the library's failure: the library's own fixtures reach that failure.
    const site = s.c.throws.find(x => x.node === node && x.label === named(target.name + ' failed'));
    if (site) site.linked = target.source;
    return scalar(path(name + '.value'));
  };
  const initializeImports = s => {
    const values = Object.create(null);
    for (const init of initializers.values()) {
      const target = { source: init.source, params: [init.url], name: init.key, pure: init.pure, canFail: init.canFail };
      const arg = { ...init.item, type: 'ToolValue', value: init.address, kind: 'url' };
      values[init.key] = runLinked(s, init.item, target, [arg]).expr;
    }
    s.c.imports = values;
    return values;
  };
  // The pattern is always a literal from the module, never a string supplied
  // by a caller. Global and sticky patterns have mutable lastIndex state.
  const patternTable = (s, node) => {
    const rule = ruleOf('pattern-table');
    if (!rule || !matches(rule, node) || !node.elements.some(row =>
      row?.properties?.some(p => p.value?.regex))) return;
    const rows = [];
    let columns;
    for (const row of node.elements) {
      if (row?.type !== 'ObjectExpression') return scalar(hole(s, node));
      const fields = Object.create(null), keys = [];
      for (const p of row.properties) {
        if (p.type !== 'Property' || p.computed || p.kind !== 'init' || p.value.type !== 'Literal' || p.value.bigint)
          return scalar(hole(s, p));
        const key = keyOf(p.key);
        if (key === '__proto__' || Object.hasOwn(fields, key)) return scalar(hole(s, p));
        if (p.value.regex) {
          if (!holds(p, { at: 'value', pattern: true }) || /[gy]/.test(p.value.regex.flags)) return scalar(hole(s, p));
          keys.push(key);
          fields[key] = { source: p.value.regex.pattern, flags: p.value.regex.flags };
        } else fields[key] = p.value.value;
      }
      columns ??= keys;
      if (!columns.length || columns.length !== keys.length || keys.some(key => !columns.includes(key))) return scalar(hole(s, row));
      rows.push(fields);
    }
    mark(s, node, rule, 'op:literal');
    return { ...scalar(literal(rows)), table: { rows, columns } };
  };
  const findByPattern = (s, node, rule, table) => {
    const f = node.arguments[0], call = f.body;
    if (f.type !== 'ArrowFunctionExpression' || f.async || f.params.length !== 1 || f.params[0].type !== 'Identifier' ||
        call.type !== 'CallExpression' || call.arguments.length !== 1 || call.callee.computed ||
        call.callee.property?.name !== 'test') return scalar(hole(s, node));
    const field = call.callee.object, key = field.property?.name, input = call.arguments[0];
    if (field.type !== 'MemberExpression' || field.computed || field.object.type !== 'Identifier' ||
        field.object.name !== f.params[0].name || !table.table.columns.includes(key) ||
        !dotted(input) || dotted(input).split('.')[0] === f.params[0].name) return scalar(hole(s, node));
    mark(s, node, rule, 'op:node-pattern');
    const value = { op: 'node-text', value: expression(s, input) };
    return scalar(table.table.rows.reduceRight((rest, row, i) => choose(
      { ...rule.sej, value, pattern: row[key].source, flags: row[key].flags },
      { op: 'member-at', value: table.expr, key: i }, rest), null), 'optional');
  };
  const baseRead = read;
  read = function toolRead(s, node) {
    if (!node || !s.c.top) return baseRead(s, node);
    if (ruleOf('linked-library')) {
      const callee = node.type === 'CallExpression' && node.callee.type === 'Identifier' ? node.callee.name : null;
      const local = callee ?? (node.type === 'Identifier' ? node.name : null), target = local && linked.get(local);
      if (target && !lookup(s.env, local) && target.type === (callee ? 'function' : 'value'))
        return runLinked(s, node, target, callee ? node.arguments : []);
    }
    switch (node.type) {
      case 'MemberExpression': {
        const r = toolRuleOf(node);
        if (r) return expand(s, node, r);
        // value[key] with a key computed at run time: JavaScript's own reading of it.
        if (node.computed && ruleOf('member-by-key') && !(node.property.type === 'Literal' && typeof node.property.value === 'number')) {
          mark(s, node, ruleOf('member-by-key'), 'op:node-member');
          const value = expression(s, node.object);
          return scalar(node.optional ? choose(nothing(value), null, { op: 'node-member', value, key: expression(s, node.property) })
            : { op: 'node-member', value, key: expression(s, node.property) });
        }
        if (node.computed) break;
        const key = node.property.name;
        if (node.object.type === 'Identifier') {
          const v = lookup(s.env, node.object.name)?.get(node.object.name);
          if (v?.error && !v.fields.has(key)) return scalar(hole(s, node));
          // A Buffer is held as base64: its length is Node's, and nothing else of it is read as a text's.
          if (v?.kind === 'bytes') {
            if (key !== 'length' || !ruleOf('buffer')) return scalar(hole(s, node));
            mark(s, node, ruleOf('buffer'), 'op:node-buffer');
            return scalar({ op: 'node-buffer', method: 'length', value: v.expr });
          }
        }
        // A Buffer held in a field or an item: its length is Node's, and nothing else of it is read as a text's.
        if (shaped() && node.object.type !== 'Identifier' && peek(s, node.object)?.kind === 'bytes') {
          if (key !== 'length' || !ruleOf('buffer')) return scalar(hole(s, node));
          mark(s, node, ruleOf('list-shapes'), 'op:node-buffer');
          return scalar({ op: 'node-buffer', method: 'length', value: expression(s, node.object) });
        }
        // value?.length: nothing when the value is null or undefined, else its length as JavaScript reads the member.
        if (node.optional && key === 'length' && ruleOf('optional-length')) {
          mark(s, node, ruleOf('optional-length'), 'op:node-member');
          const id = fresh('measured'), at = path('', id);
          return scalar({ op: 'let', bindings: { [id]: expression(s, node.object) },
            value: choose(nothing(at), null, { op: 'node-member', value: at, key: 'length' }) });
        }
        const parts = ruleOf('url-part');
        if (!parts.url.includes(key)) break;
        const base = read(s, node.object);
        if (base.kind === 'url') {
          mark(s, node, parts, 'op:node-url');
          const part = key === 'href' ? base.expr : { op: 'node-url', method: key, args: array([base.expr]) };
          return scalar(base.caught && key !== 'href' ? choose(nothing(base.expr), null, part) : part, 'text');
        }
        if (base.kind === 'record') return base.fields.get(key) ?? scalar(null);
        if (!Object.hasOwn(base, 'expr')) return scalar(hole(s, node));
        mark(s, node, null, 'op:path');
        return scalar(member(base.expr, key));
      }
      case 'ObjectExpression': {
        const spread = ruleOf('object-spread');
        if (!spread || !node.properties.some(p => p.type === 'SpreadElement')) break;
        const values = [];
        let own = [];
        const flush = () => { if (own.length) values.push(expression(s, { ...node, properties: own })); own = []; };
        for (const p of node.properties) {
          if (p.type !== 'SpreadElement') { own.push(p); continue; }
          flush();
          values.push(expression(s, p.argument));
        }
        flush();
        mark(s, node, spread, 'op:merge');
        return scalar({ op: 'merge', values });
      }
      case 'NewExpression': {
        // new Date(value): a date, held as its time.
        if (ruleOf('date-make') && node.callee.type === 'Identifier' && node.callee.name === 'Date' && !lookup(s.env, 'Date') &&
            node.arguments.length === 1 && node.arguments[0].type !== 'SpreadElement') {
          datesMade = true;
          mark(s, node, ruleOf('date-make'), 'op:node-date');
          return scalar({ op: 'node-date', method: 'make', value: expression(s, node.arguments[0]) }, 'date');
        }
        // new URL(text) where a try catches what it throws: its href, or the failure Node throws.
        if (ruleOf('try-in-loop') && s.trying && matches(ruleOf('url'), node)) {
          const made = keep(s, 'url', choose(guard(s), { op: 'node-url', method: 'href', args: array([expression(s, node.arguments[0])]), caught: true },
            object({ value: null, error: null })));
          mark(s, node, ruleOf('try-in-loop'), 'op:node-url');
          raise(s, node, test(s, and(guard(s), not(nothing(made('error'))))), made('error'), 'new URL failed');
          return { ...scalar(made('value'), 'url'), caught: true };
        }
        break;
      }
      case 'AwaitExpression':
        mark(s, node, ruleOf('await'), 'await');
        return read({ ...s, awaiting: node.argument }, node.argument);
      case 'AssignmentExpression': {
        const r = toolRuleOf(node);
        if (r) return expand(s, node, r);
        break;
      }
      case 'ToolValue': return scalar(node.value, node.kind);
      // A template is its parts joined, as + joins them: never a format, whose values can name its places or patterns.
      case 'TemplateLiteral':
        if (!ruleOf('template-join') || !node.expressions.length) break;
        mark(s, node, ruleOf('template-join'), 'op:join');
        return scalar(concatText(s, node, node.quasis.flatMap((q, i) => i < node.expressions.length
          ? [q.value.cooked, { $: 'expressions.' + i }] : [q.value.cooked])), 'text');
      case 'CallExpression': {
        if (ruleOf('exit') && matches(ruleOf('exit'), node)) return toolExit(s, node, ruleOf('exit'));
        // JSON.parse(text) in a statement: the value Node parses, or the SyntaxError Node throws, with its message.
        if (ruleOf('json-parse-throws') && matches(ruleOf('json-parse'), node) && (!(s.c.inline || s.loop || s.mapped || s.each) ||
            (ruleOf('try-in-loop') && s.trying && (s.loop || s.mapped)))) {
          const parsed = keep(s, 'parse', { op: 'node-json', value: expression(s, node.arguments[0]) });
          mark(s, node, ruleOf('json-parse-throws'), 'op:node-json');
          raise(s, node, test(s, and(guard(s), not(nothing(parsed('error'))))), parsed('error'), 'JSON.parse failed');
          return scalar(parsed('value'));
        }
        const callee = node.callee;
        // String(value.key): 'undefined' where the value lacks the key.
        if (ruleOf('absent-text') && callee.type === 'Identifier' && callee.name === 'String' && !lookup(s.env, 'String') &&
            node.arguments.length === 1 && node.arguments[0].type !== 'SpreadElement') {
          const text = absentText(s, node.arguments[0]);
          if (text) return scalar(text, 'text');
        }
        // JSON.stringify(value, replacer[, space]): a replacer that rebuilds each plain object from its keys sorted is
        // Node's own; any other function given there is not read.
        if (ruleOf('json-sorted') && dotted(callee) === 'JSON.stringify' && !lookup(s.env, 'JSON') && [2, 3].includes(node.arguments.length) &&
            !node.arguments.some(a => a.type === 'SpreadElement')) {
          const r = node.arguments[1], named = r.type === 'Identifier' ? lookup(s.env, r.name)?.get(r.name) : null;
          const replacer = fn(r) ? r : named?.kind === 'fn' ? named.node : null;
          if (replacer) {
            if (!sortsKeys(replacer)) return scalar(hole(s, node));
            mark(s, node, ruleOf('json-sorted'), 'op:node-stringify');
            return scalar({ op: 'node-stringify', value: expression(s, node.arguments[0]), sorted: true,
              ...(node.arguments[2] ? { space: expression(s, node.arguments[2]) } : {}) }, 'text');
          }
        }
        // A date's time or its ISO text: date.getTime(), date.valueOf() or date.toISOString().
        if (ruleOf('date-make') && callee.type === 'MemberExpression' && !callee.computed && !node.optional && node.arguments.length === 0 &&
            ['getTime', 'valueOf', 'toISOString'].includes(callee.property.name)) {
          const o = callee.object, known = o.type === 'Identifier' ? lookup(s.env, o.name)?.get(o.name) : null;
          const made = o.type === 'NewExpression' && o.callee.type === 'Identifier' && o.callee.name === 'Date' && o.arguments.length === 1;
          if (known?.kind === 'date' || made) {
            const v = known ?? read(s, o), iso = callee.property.name === 'toISOString';
            mark(s, node, ruleOf('date-make'), 'op:node-date');
            return scalar({ op: 'node-date', method: iso ? 'iso' : 'time', value: v.expr }, iso ? 'text' : 'number');
          }
        }
        // list.sort((a, b) => key(a) - key(b)): the list ordered by that number, in place, as Node orders it.
        if (ruleOf('sort-by-number') && callee.type === 'MemberExpression' && !callee.computed && callee.property.name === 'sort' && node.arguments.length === 1) {
          const key = numberKey(node.arguments[0]);
          if (key) return sortByNumber(s, node, key);
        }
        const find = ruleOf('find-by-pattern');
        if (find && matches(find, node) && callee.object.type === 'Identifier') {
          const table = lookup(s.env, callee.object.name)?.get(callee.object.name);
          if (table?.table) return findByPattern(s, node, find, table);
        }
        // Array.from({ length: n }, f): n empty items mapped by f, which is given each item and its index.
        if (ruleOf('array-from-length') && dotted(callee) === 'Array.from' && !lookup(s.env, 'Array') && node.arguments.length === 2) {
          const [shape, f] = node.arguments, p = shape.type === 'ObjectExpression' && shape.properties.length === 1 && shape.properties[0];
          if (p && p.type === 'Property' && !p.computed && p.kind === 'init' && keyOf(p.key) === 'length' && fn(f)) {
            mark(s, node, ruleOf('array-from-length'), 'op:node-array');
            const where = x => ({ start: x.start, end: x.end, loc: x.loc });
            const list = { type: 'ToolValue', value: { op: 'node-array', length: expression(s, p.value) }, ...where(shape) };
            return read(s, { ...node, arguments: [f], callee: { type: 'MemberExpression', object: list, computed: false, optional: false,
              property: { type: 'Identifier', name: 'map', ...where(callee) }, ...where(callee) } });
          }
        }
        // list.sort((a, b) => a.key.localeCompare(b.key)): the list is ordered by that text, in place.
        if (ruleOf('sort-by-text') && callee.type === 'MemberExpression' && !callee.computed && callee.property.name === 'sort' && node.arguments.length === 1) {
          const key = textKey(node.arguments[0]), list = key && read(s, callee.object);
          if (list?.kind === 'list') {
            const items = list.id + '.items', old = s.c.heap.get(items).parts, when = guard(s);
            const sorted = { op: 'locale-sort', value: listOf(s, node, old), key };
            write(s.c.heap, items, sequence([segment(when === true ? sorted : choose(when, sorted, listOf(s, node, old)))]));
            mark(s, node, ruleOf('sort-by-text'), 'op:locale-sort');
            return list;
          }
        }
        if (callee.type === 'MemberExpression' && !callee.computed && callee.object.type === 'Identifier') {
          const v = lookup(s.env, callee.object.name)?.get(callee.object.name);
          if (v?.kind === 'bytes') {
            if (callee.property.name !== 'toString' || node.arguments.length > 1 || !ruleOf('buffer')) return scalar(hole(s, node));
            mark(s, node, ruleOf('buffer'), 'op:node-buffer');
            return scalar({ op: 'node-buffer', method: 'toString', value: v.expr, args: array(node.arguments.map(a => expression(s, a))) }, 'text');
          }
        }
        // The text of bytes held in a field or an item: image.bytes.toString('base64').
        if (shaped() && callee.type === 'MemberExpression' && !callee.computed && callee.object.type !== 'Identifier' &&
            peek(s, callee.object)?.kind === 'bytes') {
          if (callee.property.name !== 'toString' || node.arguments.length > 1 || !ruleOf('buffer')) return scalar(hole(s, node));
          mark(s, node, ruleOf('list-shapes'), 'op:node-buffer');
          return scalar({ op: 'node-buffer', method: 'toString', value: expression(s, callee.object), args: array(node.arguments.map(a => expression(s, a))) }, 'text');
        }
        // The text of bytes a rule gives in place, not held by a name: Buffer.from(x, 'base64').toString('hex').
        if (ruleOf('bytes-text') && callee.type === 'MemberExpression' && !callee.computed && callee.property.name === 'toString' &&
          node.arguments.length <= 1 && toolRuleOf(callee.object)?.gives === 'bytes') {
          const v = read(s, callee.object);
          if (v.kind === 'bytes') {
            mark(s, node, ruleOf('bytes-text'), 'op:node-buffer');
            return scalar({ op: 'node-buffer', method: 'toString', value: v.expr, args: array(node.arguments.map(a => expression(s, a))) }, 'text');
          }
        }
        // A block can update enclosing bindings between reads. For a bounded
        // literal list the writer knows every item and can preserve that order.
        const literalMap = ruleOf('literal-callbacks');
        if (literalMap && s.c === s.c.top && matches(literalMap, node) && callee.object.type === 'ArrayExpression') {
          const items = callee.object.elements, callback = node.arguments[0];
          if (items.length && items.length <= tool.literalMapLimit &&
              items.every(x => x?.type === 'Literal' && !x.regex && !x.bigint) &&
              callback.type === 'ArrowFunctionExpression' && !callback.async && callback.body.type === 'BlockStatement' &&
              callback.params.length <= 2 && callback.params.every(p => p.type === 'Identifier')) {
            mark(s, node, literalMap, 'op:array');
            const fn = closure(callback, s.env);
            const results = items.map((x, i) => {
              const value = emit(s, node, invoke(s, fn, [read(s, x), scalar(i)]));
              return keep(s, 'item', choose(guard(s), value, null))();
            });
            return scalar(array(results));
          }
        }
        const h = matches(ruleOf('each'), node) && helper(s, node.arguments[0]), f = h?.f;
        // A callback that takes its item apart by a pattern is mapped here, where each name is read from the item.
        if (f && (usesEach(f.body, h.env) || failsIn(f.body) || (ruleOf('map-pattern-items') && f.params.some(p => p.type !== 'Identifier')))) return eachMap(s, node);
        // A callback whose body is constants and a return is mapped the same way, its constants written where used.
        if (f && ruleOf('map-block') && f.body.type === 'BlockStatement' && !s.c.inline) return eachMap(s, node);
        if (f && node.arguments[0].type === 'Identifier') return mapNamed(s, node);
        if (ruleOf('reduce') && node.callee.type === 'MemberExpression' && !node.callee.computed && !node.optional &&
            node.callee.property.name === 'reduce' && node.arguments.length === 2 && !node.arguments.some(a => a.type === 'SpreadElement'))
          return reduceOf(s, node);
        if (ruleOf('pattern-replace-callback') && node.callee.type === 'MemberExpression' && !node.callee.computed && !node.optional &&
            node.callee.property.name === 'replace' && node.arguments.length === 2 && holds(node, { at: 'arguments.0', pattern: true }) &&
            (fn(node.arguments[1]) || node.arguments[1].type === 'Identifier'))
          return replaceBy(s, node);
        break;
      }
    }
    return baseRead(s, node);
  };

  // A Map's or a Set's read or change (rewritten into the syntax above): Node's own collection over its entries.
  const collectionRead = read;
  read = function toolCollection(s, node) {
    if (node?.type !== 'ToolCollection') return collectionRead(s, node);
    const op = node.kind === 'Map' ? 'node-map' : 'node-set';
    mark(s, node, ruleOf('collections'), 'op:' + op);
    const value = node.of ? expression(s, node.of) : literal([]);
    return scalar({ op, method: node.method, value, ...(node.args.length ? { args: array(node.args.map(a => expression(s, a))) } : {}) });
  };
  // Shapes: what is known of a value's fields and items (a Buffer, held as base64, among them), carried where syntax
  // alone cannot see them: a name's declaration, a loop's carried values, a loop's items and a mapped item. Every
  // other value's shape is read from its syntax (peek). EMPTY is a list with no items yet; null is nothing known.
  // Where two values meet (a loop's rounds, a guarded change), only what both hold is kept.
  const EMPTY = Object.freeze({ empty: true });
  const shaped = () => inTool && !!ruleOf('list-shapes');
  let heapNow = null;
  const meet = (a, b) => {
    if (a === EMPTY) return b ?? null;
    if (b === EMPTY) return a ?? null;
    if (!a || !b) return null;
    const out = {};
    if (a.kind && a.kind === b.kind) out.kind = a.kind;
    if (a.fields && b.fields) {
      const fields = {};
      for (const k of Object.keys(a.fields)) if (Object.hasOwn(b.fields, k)) { const m = meet(a.fields[k], b.fields[k]); if (m) fields[k] = m; }
      if (Object.keys(fields).length) out.fields = fields;
    }
    for (const k of ['items', 'values']) if (a[k] !== undefined && b[k] !== undefined) { const m = meet(a[k], b[k]); if (m) out[k] = m; }
    return Object.keys(out).length ? out : null;
  };
  const meetAll = list => list.reduce((a, b) => meet(a, b), EMPTY);
  const shapeOf = v => {
    if (!v) return null;
    if (v.shape !== undefined) return v.shape;
    if (v.kind === 'record' && v.fields) {
      const fields = Object.fromEntries([...v.fields].map(([k, x]) => [k, shapeOf(x)]).filter(([, x]) => x));
      return Object.keys(fields).length ? { fields } : null;
    }
    if (v.kind === 'list') return { items: itemsOf(heapNow?.get(v.id + '.items')) };
    if (v.kind === 'sequence') return { items: itemsOf(v) };
    return typeof v.kind === 'string' && Object.hasOwn(v, 'expr') ? { kind: v.kind } : null;
  };
  const partItems = p => Object.hasOwn(p, 'spread') ? (p.shape?.items ?? null) : shapeOf(p.value);
  const itemsOf = seq => seq?.parts ? meetAll(seq.parts.map(partItems)) : null;
  // A collection's shape names it (map, set); only a value's own kind (bytes, text, ...) becomes its kind.
  const ownKind = shape => shape?.kind && !['map', 'set'].includes(shape.kind) ? shape.kind : null;
  const withShape = (v, shape) => !shape || shape === EMPTY || !v || !Object.hasOwn(v, 'expr') || v.shape !== undefined ? v
    : { ...v, shape, ...(ownKind(shape) && !v.kind ? { kind: ownKind(shape) } : {}) };
  const collectionShape = (s, node) => {
    const base = node.of && node.method !== 'from' ? peek(s, node.of) : null, [k, v] = node.args;
    if (node.method === 'from') {
      const from = node.of ? peek(s, node.of) : null;
      return node.kind === 'Map' ? { kind: 'map', values: node.of ? from?.values ?? null : EMPTY }
        : { kind: 'set', items: node.of ? from?.items ?? null : EMPTY };
    }
    if (node.kind === 'Map') switch (node.method) {
      case 'set': return { kind: 'map', values: meet(base?.values ?? null, peek(s, v)) };
      case 'push': return { kind: 'map', values: meet(base?.values ?? null, { items: peek(s, v) }) };
      case 'delete': return base;
      case 'clear': return { kind: 'map', values: EMPTY };
      case 'get': return base?.values ?? null;
      case 'values': return { items: base?.values ?? null };
      default: return null;
    }
    switch (node.method) {
      case 'add': return { kind: 'set', items: meet(base?.items ?? null, peek(s, k)) };
      case 'delete': return base;
      case 'clear': return { kind: 'set', items: EMPTY };
      case 'values': case 'keys': return { items: base?.items ?? null };
      default: return null;
    }
  };
  // A value's shape from its syntax alone, reading nothing.
  const peek = (s, node) => {
    switch (node?.type) {
      case 'Identifier': return shapeOf(lookup(s.env, node.name)?.get(node.name));
      case 'ChainExpression': case 'ParenthesizedExpression': return peek(s, node.expression);
      case 'ToolValue': return node.kind ? { kind: node.kind } : null;
      case 'ToolCollection': return collectionShape(s, node);
      case 'MemberExpression':
        if (node.computed) return node.property.type === 'Literal' && typeof node.property.value === 'number' ? peek(s, node.object)?.items ?? null : null;
        return peek(s, node.object)?.fields?.[node.property.name] ?? null;
      case 'ObjectExpression': {
        let fields = {};
        for (const p of node.properties) {
          // A spread or a computed key may replace any field written before it.
          if (p.type === 'SpreadElement') { fields = { ...(peek(s, p.argument)?.fields ?? {}) }; continue; }
          if (p.type !== 'Property' || p.computed || p.kind !== 'init') { fields = {}; continue; }
          const k = keyOf(p.key), v = peek(s, p.value);
          if (v && v !== EMPTY) fields[k] = v; else delete fields[k];
        }
        return Object.keys(fields).length ? { fields } : null;
      }
      case 'ArrayExpression':
        return { items: meetAll(node.elements.map(e => !e ? null : e.type === 'SpreadElement' ? peek(s, e.argument)?.items ?? null : peek(s, e))) };
      case 'ConditionalExpression': return meet(peek(s, node.consequent), peek(s, node.alternate));
      case 'LogicalExpression': return ['??', '||'].includes(node.operator) ? meet(peek(s, node.left), peek(s, node.right)) : null;
      case 'CallExpression': {
        if (toolRuleOf(node)?.gives === 'bytes') return { kind: 'bytes' };
        const c = node.callee;
        if (c.type !== 'MemberExpression' || c.computed) return null;
        const m = c.property.name, items = () => peek(s, c.object)?.items;
        if (m === 'flat' && (!node.arguments.length || node.arguments[0]?.value === 1)) {
          const it = items();
          return it === EMPTY ? { items: EMPTY } : it?.items !== undefined ? { items: it.items } : null;
        }
        if (['filter', 'slice', 'toSorted', 'toReversed'].includes(m)) { const it = items(); return it !== undefined ? { items: it } : null; }
        if (['find', 'findLast', 'at'].includes(m)) { const it = items(); return it === EMPTY ? null : it ?? null; }
        return null;
      }
      default: return null;
    }
  };
  const shapeRead = read;
  read = function toolShapeRead(s, node) {
    const v = shapeRead(s, node);
    if (!shaped()) return v;
    heapNow = s.c.heap;
    if (!['ObjectExpression', 'ArrayExpression', 'ToolCollection', 'MemberExpression', 'CallExpression', 'ConditionalExpression',
      'LogicalExpression', 'ChainExpression'].includes(node?.type)) return v;
    return withShape(v, peek(s, node));
  };
  // A name keeps the shape its declaration gives it; a pattern gives each name the shape of its part.
  const pending = new WeakMap(), declared = new WeakMap();
  visit(syntax, x => { if (x.type === 'VariableDeclarator' && x.init) declared.set(x.id, x.init); });
  const shapeBind = bind;
  bind = function toolShapeBind(s, env, p, value) {
    if (shaped()) {
      heapNow = s.c.heap;
      const shape = pending.has(p) ? pending.get(p) : declared.has(p) ? peek(s, declared.get(p)) : null;
      value = withShape(value, shape);
      const whole = value?.shape;
      if (whole && p.type === 'ObjectPattern') for (const q of p.properties) if (q.type === 'Property' && !q.computed) pending.set(q.value, whole.fields?.[keyOf(q.key)] ?? null);
      if (whole && p.type === 'ArrayPattern') for (const e of p.elements) if (e) pending.set(e, whole.items ?? null);
      if (whole && p.type === 'AssignmentPattern') pending.set(p.left, meet(whole, peek(s, p.right)));
    }
    return shapeBind(s, env, p, value);
  };
  // A loop's carried value has the shape every round leaves it with; a carried list's new items, the shape of the
  // items a round adds.
  const shapeInstall = install;
  install = function toolShapeInstall(carry, ref) {
    if (!shaped()) return shapeInstall(carry, ref);
    const shapes = carry.map(x => {
      const now = x.map.get(x.key);
      return x.seq ? (now?.parts ? meetAll(now.parts.slice(x.head?.length ?? 0).map(partItems)) : null) : meet(shapeOf(x.before), shapeOf(now));
    });
    shapeInstall(carry, ref);
    carry.forEach((x, i) => {
      const v = x.map.get(x.key), shape = shapes[i];
      if (!shape) return;
      if (x.seq) { const last = v?.parts?.at(-1); if (last && Object.hasOwn(last, 'spread')) last.shape = { items: shape }; }
      else if (v && Object.hasOwn(v, 'expr') && v.shape === undefined && shape !== EMPTY) { v.shape = shape; if (ownKind(shape) && !v.kind) v.kind = ownKind(shape); }
    });
  };
  // A guarded change keeps what both the old value and the new hold.
  const shapeAssign = assign;
  assign = function toolShapeAssign(s, target, value, node) {
    if (!shaped() || target.type !== 'Identifier') return shapeAssign(s, target, value, node);
    const map = lookup(s.env, target.name), prior = map?.get(target.name);
    const out = shapeAssign(s, target, value, node);
    const now = map?.get(target.name);
    if (now && now !== value && Object.hasOwn(now, 'expr') && now.shape === undefined) {
      const shape = meet(shapeOf(prior), shapeOf(value));
      if (shape && shape !== EMPTY) now.shape = shape;
    }
    return out;
  };
  // (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v,
  // the parts of its test in any order: a replacer that rebuilds each plain object from its keys sorted.
  const sortsKeys = f => {
    if (!fn(f) || f.async || f.generator || f.params.length !== 2 || f.params.some(p => p.type !== 'Identifier')) return false;
    const v = f.params[1].name, body = f.body.type !== 'BlockStatement' ? f.body
      : f.body.body.length === 1 && f.body.body[0].type === 'ReturnStatement' ? f.body.body[0].argument : null;
    const named = (n, name) => n?.type === 'Identifier' && n.name === name, isV = n => named(n, v);
    if (body?.type !== 'ConditionalExpression' || !isV(body.alternate)) return false;
    const parts = [];
    (function flat(x) { if (x.type === 'LogicalExpression' && x.operator === '&&') { flat(x.left); flat(x.right); } else parts.push(x); })(body.test);
    const isObject = x => x.type === 'BinaryExpression' && x.operator === '===' && x.left.type === 'UnaryExpression' && x.left.operator === 'typeof' &&
      isV(x.left.argument) && x.right.type === 'Literal' && x.right.value === 'object';
    const notList = x => x.type === 'UnaryExpression' && x.operator === '!' && x.argument.type === 'CallExpression' &&
      dotted(x.argument.callee) === 'Array.isArray' && x.argument.arguments.length === 1 && isV(x.argument.arguments[0]);
    if (parts.length !== 3 || !parts.some(isV) || !parts.some(isObject) || !parts.some(notList)) return false;
    const c = body.consequent, m = c.type === 'CallExpression' && dotted(c.callee) === 'Object.fromEntries' && c.arguments.length === 1 && c.arguments[0];
    const sorted = m?.type === 'CallExpression' && m.callee.type === 'MemberExpression' && !m.callee.computed && m.callee.property.name === 'map' &&
      m.arguments.length === 1 && m.callee.object;
    const keys = sorted?.type === 'CallExpression' && sorted.callee.type === 'MemberExpression' && !sorted.callee.computed &&
      sorted.callee.property.name === 'sort' && !sorted.arguments.length && sorted.callee.object;
    if (!(keys?.type === 'CallExpression' && dotted(keys.callee) === 'Object.keys' && keys.arguments.length === 1 && isV(keys.arguments[0]))) return false;
    const e = m.arguments[0], x = fn(e) && e.params.length === 1 && e.params[0].type === 'Identifier' && e.params[0].name;
    const pair = x && (e.body.type === 'ArrayExpression' ? e.body : null);
    return !!pair && pair.elements.length === 2 && named(pair.elements[0], x) && pair.elements[1]?.type === 'MemberExpression' &&
      pair.elements[1].computed && isV(pair.elements[1].object) && named(pair.elements[1].property, x);
  };
  // (a, b) => key(a) - key(b): the key, a function of one item, when the right side is the left with b in place of a.
  const numberKey = f => {
    if (!fn(f) || f.async || f.generator || f.params.length !== 2 || f.params.some(p => p.type !== 'Identifier')) return null;
    const body = f.body.type !== 'BlockStatement' ? f.body
      : f.body.body.length === 1 && f.body.body[0].type === 'ReturnStatement' ? f.body.body[0].argument : null;
    if (body?.type !== 'BinaryExpression' || body.operator !== '-') return null;
    const [a, b] = f.params.map(p => p.name);
    const shape = (x, from) => JSON.stringify(x, (k, v) => ['start', 'end', 'loc', 'range', 'raw'].includes(k) ? undefined
      : v?.type === 'Identifier' && v.name === from ? { ...v, name: '#' } : v);
    return shape(body.left, a) === shape(body.right, b) ? { f, param: f.params[0], body: body.left } : null;
  };
  const sortByNumber = (s, node, key) => {
    const target = node.callee.object, item = fresh('item');
    const keyFn = { type: 'ArrowFunctionExpression', id: null, params: [key.param], body: key.body, expression: true, async: false,
      generator: false, start: key.f.start, end: key.f.end, loc: key.f.loc };
    const sub = inner(s), result = invoke(sub, closure(keyFn, s.env), [scalar(path('', item))]);
    if (sub.c.throws.length || sub.c.raises.length || sub.c.steps.some(k => k.provider)) return scalar(hole(s, node));
    const keyOfItem = wrap(sub, emit(sub, node, result));
    const sort = from => {
      const id = fresh('sorting'), at = path('', id);
      return { op: 'let', bindings: { [id]: from }, value: { op: 'node-sort', value: at, keys: { op: 'map', from: at, as: item, value: keyOfItem } } };
    };
    const v = read(s, target), when = guard(s);
    if (v.kind === 'list') {
      const items = v.id + '.items', from = listOf(s, node, s.c.heap.get(items).parts), sorted = sort(from);
      write(s.c.heap, items, sequence([segment(when === true ? sorted : choose(when, sorted, from))]));
      mark(s, node, ruleOf('sort-by-number'), 'op:node-sort');
      return v;
    }
    if (!Object.hasOwn(v, 'expr') || v.expr === null || target.type === 'MemberExpression') return scalar(hole(s, node));
    const sorted = sort(v.expr);
    if (target.type === 'Identifier') {
      const vars = lookup(s.env, target.name);
      if (!vars || s.c.inline) return scalar(hole(s, node));
      vars.set(target.name, scalar(when === true ? sorted : choose(when, sorted, v.expr)));
    }
    mark(s, node, ruleOf('sort-by-number'), 'op:node-sort');
    return scalar(sorted);
  };
  // A default written in place of a parameter not given: read only where the parameter is missing, so what reading it
  // asks or fails with happens only there.
  const defaultBind = bind;
  bind = function toolDefaultBind(s, env, p, value) {
    if (!inTool || !ruleOf('export-defaults') || p?.type !== 'AssignmentPattern' || p.left.type !== 'Identifier' || fn(p.right) ||
        !Object.hasOwn(value, 'expr') || value.expr === null) return defaultBind(s, env, p, value);
    const absent = nothing(value.expr), given = read({ ...s, env, pc: test(s, and(s.pc, absent)) }, p.right);
    return defaultBind(s, env, p.left, scalar(choose(absent, emit(s, p, given), value.expr)));
  };
  const startsTool = () => !syntax.body.some(x => x.type.startsWith('Export')) &&
    syntax.body.some(x => !['ImportDeclaration', 'FunctionDeclaration', 'EmptyStatement'].includes(x.type));
  const toolBoundary = () => {
    const s = start(tool.port);
    s.c.id = file.replace(/\.m?js$/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-') + '-' + tool.port;
    Object.assign(s.c, { top: s.c, hoisted: new Map(), error: null, async: false });
    mark(s, syntax, toolRule, 'tool');
    if (initializers.size) initializeImports(s);
    for (const item of syntax.body) if (item.type === 'FunctionDeclaration') s.env.vars.set(item.id.name, closure(item, s.env, item.id.name));
    for (const item of syntax.body) {
      if (item.type !== 'ImportDeclaration') statement(s, item);
      else if (!item.source.value.startsWith('node:') && !linkedImport(item)) hole(s, item);
    }
    const throws = s.c.throws;
    const id = finish(s, tool.port, object({}), [tool.given], toolRule.says);
    const linkedFailures = Object.fromEntries(throws.filter(t => t.linked).map(t => [id + '#' + upper(t.message), t.linked]));
    sources[id].steps.at(-1).expression = object({ error: s.c.error ?? null });
    for (const form of trace[id]) if (form.by === 'read') form.by = 'plain';
    ports[tool.port] = { says: toolRule.says, source: id, given: object(events([tool.given])), commit: '', answer: 'state' };
    return { kind: 'tool', call: tool.port, async: s.c.async, given: tool.given, out: {}, ...(Object.keys(linkedFailures).length ? { linkedFailures } : {}) };
  };
  // A library of tools: each export is its own port, started as its own top, after the module's own declarations
  // (functions, then each constant in order). A port answers its value and the error it failed with.
  const toolLibrary = () => {
    const r = ruleOf('library'), out = Object.create(null), construct = [], used = new Set();
    const linkedFailures = Object.create(null);
    const exported = [];
    for (const item of syntax.body) {
      if (item.type === 'ExportNamedDeclaration' && item.declaration && !item.specifiers.length) {
        const d = item.declaration;
        if (d.type === 'FunctionDeclaration') exported.push([d.id.name, d]);
        else if (d.type === 'VariableDeclaration') for (const x of d.declarations) exported.push([x.id.type === 'Identifier' ? x.id.name : null, x.init ?? x]);
        else exported.push([null, d]);
      } else if (item.type.startsWith('Export')) exported.push([null, item]);
    }
    const initRule = ruleOf('library-initialize');
    let initialize;
    if (initRule) visit(syntax, node => {
      if (initializers.size || node.type === 'MetaProperty' || (node.type === 'VariableDeclarator' &&
          node.init?.type === 'ArrayExpression' && node.init.elements.some(row => row?.properties?.some(p => p.value?.regex))))
        initialize = { ...tool.initialization, url: tool.given, patterns: Object.create(null) };
    });
    const constants = new Map();
    const open = port => {
      const s = start(port);
      s.c.id = file.replace(/\.m?js$/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-') + '-' + port;
      Object.assign(s.c, { top: s.c, hoisted: new Map(), error: null, async: false });
      for (const item of syntax.body) {
        const d = item.type === 'ExportNamedDeclaration' ? item.declaration : item;
        if (d?.type === 'FunctionDeclaration') s.env.vars.set(d.id.name, closure(d, s.env, d.id.name));
      }
      return s;
    };
    const close = (s, port, data, value, says, intent) => {
      const id = finish(s, port, object({ value }), data, intent);
      // An export that fails on every path has no success to reach.
      if (ruleOf('always-fails') && s.c.thrown === true) sources[id].outcomes = sources[id].outcomes.filter(o => o.classification !== 'success');
      for (const t of s.c.throws) if (t.linked) linkedFailures[id + '#' + upper(t.message)] = t.linked;
      sources[id].steps.at(-1).expression = object({ value: choose(not(s.c.thrown), value, null), error: s.c.error ?? null });
      for (const form of trace[id]) if (form.by === 'read') form.by = 'plain';
      ports[port] = { says, source: id, given: object(events(data)), commit: '', answer: 'state' };
    };
    // The initializer is a separate scenario. Its host calls, errors and
    // return value are exercised by the same fixtures as exported functions.
    if (initialize) {
      const { port, url } = initialize, s = open(port), fields = Object.create(null);
      used.add(port);
      mark(s, syntax, initRule, 'library');
      if (initializers.size) Object.assign(fields, initializeImports(s));
      for (const item of syntax.body) {
        const d = item.type === 'ExportNamedDeclaration' ? item.declaration : item;
        if (d?.type !== 'VariableDeclaration') continue;
        for (const x of d.declarations) {
          if (d.kind !== 'const' || x.id.type !== 'Identifier') { hole(s, x); continue; }
          const k = x.id.name;
          if (fn(x.init)) { s.env.vars.set(k, closure(x.init, s.env, k)); continue; }
          const table = patternTable(s, x.init);
          if (table) s.env.vars.set(k, table);
          else statement(s, { ...d, declarations: [x] });
          const v = s.env.vars.get(k);
          if (!v || k === '__proto__') { hole(s, x); continue; }
          fields[k] = emit(s, x, v);
          const kind = ['url', 'bytes', 'text'].includes(v.kind) ? v.kind : 'scalar';
          constants.set(k, { ...scalar(path(initialize.bindings + '.' + k), kind), table: v.table });
        }
      }
      if (s.c.async) hole(s, syntax);
      close(s, port, [url], object(fields), port, initRule.says);
    }
    for (const [name, node] of exported) {
      let port = kebab(name ?? 'export').replace(/[^a-z0-9-]/g, '-');
      if (!/^[a-z]/.test(port)) port = 'export-' + port;
      while (used.has(port)) port += '-next';
      used.add(port);
      const s = open(port);
      const count = holes.length;
      if (!name) { hole(s, node); continue; }
      const params = [], data = [], isFn = fn(node);
      out[name] = port;
      construct.push({ port, params, type: isFn ? 'function' : 'value' });
      mark(s, node, r, 'library');
      for (const item of syntax.body) {
        const d = item.type === 'ExportNamedDeclaration' ? item.declaration : item;
        if (item.type === 'ImportDeclaration') { if (!item.source.value.startsWith('node:') && !linkedImport(item)) hole(s, item); }
        else if (d?.type === 'VariableDeclaration' && initialize) {
          for (const x of d.declarations) {
            const k = x.id.name;
            if (fn(x.init)) s.env.vars.set(k, closure(x.init, s.env, k));
            else if (constants.has(k)) s.env.vars.set(k, constants.get(k));
          }
        } else if (d?.type === 'VariableDeclaration') statement(s, d);
        else if (d && d.type !== 'FunctionDeclaration' && d.type !== 'EmptyStatement') hole(s, d);
      }
      let value;
      if (isFn) {
        if (node.async || node.generator) hole(s, node);
        for (const p of node.params) {
          const own = p.type === 'Identifier' ? p : ruleOf('export-defaults') && p.type === 'AssignmentPattern' && p.left.type === 'Identifier' ? p.left : null;
          if (!own || data.includes(own.name)) { hole(s, p); continue; }
          params.push({ name: own.name, mode: 'value' });
          data.push(own.name);
        }
        value = emit(s, node, invoke(s, closure(node, s.env), data.map(k => scalar(path(k)))));
      } else value = emit(s, node, lookup(s.env, name)?.get(name) ?? scalar(null));
      if (initialize) {
        if (data.includes(initialize.url) || data.includes(initialize.bindings)) hole(s, node);
        data.push(initialize.url, initialize.bindings);
        if (constants.get(name)?.table) initialize.patterns[port] = constants.get(name).table.columns;
      }
      if (holes.length !== count) continue;
      close(s, port, data, value, name, r.says.replace('{name}', () => name));
    }
    return { kind: 'library', call: Object.keys(out)[0] ?? 'initialize', out, construct, throws: {},
      ...(initialize ? { initialize } : {}), ...(Object.keys(linkedFailures).length ? { linkedFailures: { ...linkedFailures } } : {}),
      ...(datesMade ? { dates: true } : {}) };
  };
  // A spread of a value no rule reads (a hole's null) is a hole at the list, and the writing goes on to find the rest.
  const baseListOf = listOf;
  listOf = function toolListOf(s, node, parts) {
    if (!inTool || !ruleOf('spread-of-hole') || !parts.some(p => p.spread === null)) return baseListOf(s, node, parts);
    hole(s, node);
    return baseListOf(s, node, parts.filter(p => p.spread !== null));
  };
  if (revision !== undefined && ruleOf('library') && syntax.body.some(x => x.type.startsWith('Export'))) {
    inTool = true;
    const original = toolLibrary();
    inTool = false;
    return { n, sources, trace, holes, app: { state: {}, views, ports }, original };
  }
  if (revision !== undefined && startsTool()) {
    inTool = true;
    const original = toolBoundary();
    inTool = false;
    return { n, sources, trace, holes, app: { state: {}, views, ports }, original };
  }
}
