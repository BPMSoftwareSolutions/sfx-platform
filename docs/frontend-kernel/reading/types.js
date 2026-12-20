// The reader's TypeScript boundary. Work on syntax nodes, never on text that
// looks like a type. Retain the parser's original spans for every runtime node.
const typedParser = globalThis.acorn.Parser.extend(tsPlugin());
function parseFile(file, source, options, revision) {
  if (!(revision >= 40 && /\.m?ts$/.test(file))) return globalThis.acorn.parse(source, options);
  const tree = typedParser.parse(source, { ...options, locations: true });
  const erased = new Set(['TSTypeAliasDeclaration', 'TSInterfaceDeclaration', 'TSDeclareFunction']);
  const transparent = new Set(['TSAsExpression','TSSatisfiesExpression','TSNonNullExpression','TSTypeAssertion','TSInstantiationExpression']);
  const typeFields = new Set(['typeAnnotation','typeArguments','typeParameters','returnType','superTypeParameters',
    'superTypeArguments','implements','accessibility','readonly','abstract','declare','override','definite']);
  function runtime(node) {
    if (!node || typeof node !== 'object' || typeof node.type !== 'string') return node;
    if (node.decorators?.length) throw new SyntaxError('Decorators need runtime semantics');
    if (node.declare || erased.has(node.type) || node.importKind === 'type' || node.exportKind === 'type') return null;
    if (transparent.has(node.type)) return runtime(node.expression);
    if (node.type.startsWith('TS')) throw new SyntaxError('Unsupported TypeScript syntax');
    if (node.type === 'ExportNamedDeclaration' && node.declaration &&
        (node.declaration.declare || erased.has(node.declaration.type))) return null;
    for (const key of Object.keys(node)) {
      if (typeFields.has(key)) { delete node[key]; continue; }
      const child = node[key];
      if (Array.isArray(child)) {
        // Never remove array elisions. Only declaration lists can lose members.
        const list = child.map(runtime);
        if (key === 'body' || key === 'specifiers') {
          node[key] = list.filter(Boolean);
        } else node[key] = list;
      } else if (child && typeof child === 'object' && child.type) node[key] = runtime(child);
    }
    return node;
  }
  return runtime(tree);
}
function typedLink(path, files) {
  if (files.has(path)) return path;
  if (/\.m?js$/.test(path)) {
    const typed = path.slice(0,-2) + 'ts';
    if (files.has(typed)) return typed;
  }
  if (!path.split('/').at(-1).includes('.')) {
    for (const suffix of ['.js','.mjs','.ts','.mts']) if (files.has(path + suffix)) return path + suffix;
  }
  return path;
}
