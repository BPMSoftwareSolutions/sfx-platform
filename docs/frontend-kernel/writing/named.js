    // Keep only the transformations this source calls. Mark before descending
    // so a transformation that recurs on a smaller input is included once.
    const definitionsById = new Map((binding.named ?? []).map(t => [t.id, t]));
    const required = new Map();
    function include(form) {
      if (!form || typeof form !== 'object') return;
      if (form.op === 'call' && !required.has(form.target)) {
        const definition = definitionsById.get(form.target);
        if (!definition) throw Error('Missing named transformation ' + form.target);
        required.set(definition.id, definition);
        const offset = s.c.forms.length;
        credit(s, node, rule, definition.expression);
        claim(s.c, 'named:' + definition.id, offset);
        include(definition.expression);
      }
      for (const part of Object.values(form)) include(part);
    }
    include(sources[id].steps);
    if (required.size) sources[id].named = [...required.values()];
