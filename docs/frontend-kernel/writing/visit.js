  // The tree laid out once, each node before what it holds, with where what it
  // holds ends. Every walk of a part of it goes over that stretch in the same
  // order, so a rule that asks about the whole file does not walk it again.
  const laid = [], ends = [], place = new Map();
  (function lay(node) {
    if (!node?.type) return;
    const at = laid.push(node) - 1;
    place.set(node, at);
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(lay);
      else if (value?.type) lay(value);
    }
    ends[at] = laid.length;
  })(syntax);
  function visit(node, apply) {
    if (!node?.type) return;
    const at = place.get(node);
    if (at === undefined) {
      if (apply(node) === false) return;
      for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(child => visit(child, apply));
        else if (value?.type) visit(value, apply);
      }
      return;
    }
    for (let i = at, end = ends[at]; i < end;) i = apply(laid[i]) === false ? ends[i] : i + 1;
  }
