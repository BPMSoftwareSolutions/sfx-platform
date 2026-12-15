// Revision 33. A counted loop uses the same repeat provider as a while.
// Its test runs the update before every check except the first. This
// includes continue, while break, return and an empty range skip it.
function counted(x) {
  const init = x.init;
  if (init?.type !== 'VariableDeclaration' || init.kind !== 'let' ||
      init.declarations.some(d => d.id.type !== 'Identifier')) missing(x);
  const counters = new Set(init.declarations.map(d => d.id.name));
  // Per-iteration lexical captures need their own cells. Do not silently
  // give callbacks the final value or alias a shadowed binding.
  for (const part of [x.test, x.update, x.body]) if (part) visit(part, node => {
    if (fn(node)) visit(node, leaf => { if (leaf.type === 'Identifier' && counters.has(leaf.name)) missing(x); });
  });
  for (const name of counters) if (frame.has(name) || shared.has(name) || top.has(name)) missing(x);
  const where = { loc: x.loc, start: x.start, end: x.end };
  const first = { ...where, type: 'Identifier', name: 'first-pass-' + x.start };
  for (const d of init.declarations) {
    frame.set(d.id.name, makeCell(d, valueOf(d.init)));
    cells.add(d.id.name);
  }
  frame.set(first.name, makeCell(x, true));
  cells.add(first.name);
  const yesOrNo = value => ({ type: 'Literal', value, ...where });
  const tick = { ...where, type: 'ConditionalExpression', test: first,
    consequent: { ...where, type: 'AssignmentExpression', operator: '=', left: first, right: yesOrNo(false) },
    alternate: x.update ?? yesOrNo(false) };
  const test = { ...where, type: 'SequenceExpression', expressions: [tick, x.test ?? yesOrNo(true)] };
  execute({ ...where, type: 'WhileStatement', test, body: x.body });
  for (const name of [...counters, first.name]) { frame.delete(name); cells.delete(name); }
}
