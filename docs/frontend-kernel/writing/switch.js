// Switch dispatch compares the value once. A matched clause stays active
// through fall-through until a break. Ordinary returns use the surrounding
// function's completion. Computed labels and conditional breaks stay code.
function chooseCase(x) {
  if (!module || n < 34) missing(x);
  const subject = saved(x, 'subject', valueOf(x.discriminant));
  let matched = false, flowing = false;
  for (const [i, arm] of x.cases.entries()) {
    if (!arm.test && i !== x.cases.length - 1) missing(x);
    if (arm.test && (arm.test.type !== 'Literal' || arm.test.regex || arm.test.bigint)) missing(x);
    const hit = arm.test ? and(not(matched), eq(subject, valueOf(arm.test))) : not(matched);
    const enter = saved(arm, 'case', or(flowing, hit), 'test');
    matched = saved(arm, 'matched', or(matched, enter), 'test');
    const body = [...arm.consequent];
    const last = body.at(-1);
    const closed = last?.type === 'BreakStatement' && !last.label;
    if (closed) body.pop();
    // A declaration shared by unbraced cases has a different scope.
    for (const item of body) {
      if (['VariableDeclaration', 'FunctionDeclaration', 'ClassDeclaration'].includes(item.type)) missing(item);
      visit(item, node => {
        if (fn(node) || ['ForStatement', 'ForOfStatement', 'WhileStatement', 'SwitchStatement'].includes(node.type)) return false;
        if (node.type === 'BreakStatement') missing(node);
      });
    }
    under(arm, enter, () => block(body));
    flowing = closed ? false : enter;
  }
}
