// An index request reads static links using the same parser as the writing.
// Import bindings are data. No module in the input is loaded or evaluated.
(function moduleIndex({ source, mapping }) {
  if (mapping.parser.version !== globalThis.acorn.version) throw Error('Parser version mismatch');
  const syntax = globalThis.acorn.parse(source, mapping.parser.options);
  const key = n => n?.name ?? n?.value;
  return syntax.body.filter(x => x.source && ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(x.type))
    .map(x => ({ specifier: x.source.value, bindings: x.type === 'ExportAllDeclaration'
      ? [{ name: '*', local: key(x.exported) ?? '*' }]
      : x.specifiers.map(p => ({
          local: key(p.exported ?? p.local),
          name: p.type === 'ImportDefaultSpecifier' ? 'default'
            : p.type === 'ImportNamespaceSpecifier' ? '*' : key(p.imported ?? p.local),
        })) }));
})(request);
