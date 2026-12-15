// A post-test loop enters once unconditionally. On continue the existing
// repeat port asks its test again. A break or return skips that test.
function postTest(x) {
  if (!module || n < 35) missing(x);
  const at = { loc: x.loc, start: x.start, end: x.end };
  const flag = { ...at, type: 'Identifier', name: 'do-first-' + x.start };
  const constant = value => ({ ...at, type: 'Literal', value });
  frame.set(flag.name, makeCell(x, true));
  cells.add(flag.name);
  const clear = { ...at, type: 'AssignmentExpression', operator: '=', left: flag, right: constant(false) };
  const first = { ...at, type: 'SequenceExpression', expressions: [clear, constant(true)] };
  execute({ ...x, type: 'WhileStatement',
    test: { ...at, type: 'ConditionalExpression', test: flag, consequent: first, alternate: x.test } });
  frame.delete(flag.name);
  cells.delete(flag.name);
}

// A loop can shadow an outer parameter or declaration. Its initializer
// cannot use a name still in the temporal dead zone. A const work queue
// may be consumed, but its binding must never be replaced.
function lexicalLoop(x, counters) {
  const restore = [];
  for (const name of counters) {
    const held = frame.has(name), value = frame.get(name), cell = cells.has(name);
    restore.push(() => {
      if (held) frame.set(name, value);
      if (cell) cells.add(name);
    });
  }
  const pending = new Set(counters);
  for (const d of x.init?.declarations ?? []) {
    const labels = new Set();
    visit(d.init, node => {
      if (node.type === 'MemberExpression' && !node.computed) labels.add(node.property);
      if (node.type === 'Property' && !node.computed && !node.shorthand) labels.add(node.key);
      if (node.type === 'Identifier' && !labels.has(node) && pending.has(node.name)) missing(d);
    });
    pending.delete(d.id.name);
  }
  if (x.init?.kind === 'const') visit(x, node => {
    const target = node.type === 'AssignmentExpression' ? node.left :
      node.type === 'UpdateExpression' ? node.argument : null;
    if (target && names(target).some(k => counters.has(k))) missing(node);
  });
  return () => { for (const reset of restore) reset(); };
}

// A block can own its declarations and finish the case. Keep the block.
// Earlier conditional breaks in a closed arm exit only that arm. A continue
// belonging to an enclosing loop cannot cross a new loop boundary.
function scopedArm(body) {
  if (n < 35 || body.length !== 1 || body[0].type !== 'BlockStatement') return;
  const block = body[0], last = block.body.at(-1);
  if (last?.type !== 'BreakStatement' || last.label) return;
  const content = { ...block, body: block.body.slice(0, -1) };
  let early = false, passes = false;
  visit(content, y => {
    if (fn(y) || ['ForStatement','ForOfStatement','WhileStatement','DoWhileStatement'].includes(y.type)) return false;
    if (y.type === 'BreakStatement') early = true;
    if (y.type === 'ContinueStatement') passes = true;
  });
  if (early && passes) missing(block);
  body[0] = early ? { ...block, type: 'DoWhileStatement', body: content,
    test: { type: 'Literal', value: false, loc: block.loc, start: block.start, end: block.end } } : content;
  body.push(last);
}
