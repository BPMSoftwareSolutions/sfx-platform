  const linkage = binding.bindings, projectionRead = read, projectionFinish = finish;
  function bindingsInspect() { return false; }

  // A scenario step cannot run inside a callback or a guarded branch. Link
  // only a single unconditional, pure answer as a named SEJ transformation.
  // Leave ordinary calls as runs and refuse conflicting named definitions.
  read = function linkedRead(s, x) {
    if (x?.type !== 'CallExpression' || !imports.has(x.callee.name) || lookup(s.env, x.callee.name) ||
        !s.c.inline && guard(s) === true) return projectionRead(s, x);
    const target = imports.get(x.callee.name);
    if (!target.transform || target.fallible || x.arguments.length > target.params.length)
      return scalar(hole(s, x));
    const { expression: answer, named } = target.transform;
    const id = 'import-' + target.source;
    for (const def of [...named, { id, expression: answer }]) {
      const prior = localDefinitions.get(def.id) ?? binding.named?.find(d => d.id === def.id);
      if (prior && JSON.stringify(prior.expression) !== JSON.stringify(def.expression)) return scalar(hole(s, x));
      if (!prior) localDefinitions.set(def.id, def);
    }
    const fields = index(target.params, p => p, (_, i) => expression(s, x.arguments[i]));
    mark(s, x, rule, 'call:' + target.source);
    return scalar(member({ op: linkage.invoke, target: id, value: object(fields) }, 'value'));
  };

  // A record of direct parameters needs only their positions. This excludes
  // defaulting, computed fields and any inspection of the argument values.
  finish = function linkedFinish(s, port, answer, inputs, intent) {
    const entry = construct.find(c => c.port === port), result = answer.fields.value;
    if (entry?.type === 'function' && !s.c.steps.length && !s.c.throws.length && result?.op === linkage.project) {
      const fields = Object.values(result.fields);
      if (fields.length && fields.every(field => field?.op === 'path' && !field.from && inputs.includes(field.path))) {
        entry.projectArguments = true;
        mark(s, syntax, rule, 'return:fields');
      }
    }
    return projectionFinish(s, port, answer, inputs, intent);
  };
