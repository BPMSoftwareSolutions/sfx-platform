// verify-circuit-coverage's leaf walk (sej-expression-language-v1): the outcomes' conditions walked to any depth for every path they read,
// in one order whatever order a condition's members are written in, each path's contract found by taking the path apart, and for a number
// the values around each number the conditions compare it with, inside its contract, in order. The kernels have no walk of a tree of any
// depth, no split, no sort, and only whole-number arithmetic. Its globals: outcomes (each with its when), steps, providers, given.
(() => {
  const reads = [], compared = (x, path) => {
    const out = [];
    JSON.stringify(x ?? null, (_, v) => {
      if (v && v.left && v.right) for (const [a, b] of [[v.left, v.right], [v.right, v.left]])
        if (a && a.op === 'path' && a.path === path && b && b.op === 'literal' && typeof b.value === 'number' && !out.includes(b.value)) out.push(b.value);
      return v;
    });
    return out;
  };
  for (const o of outcomes) JSON.stringify(o.when ?? null, (_, v) => { if (v && v.op === 'path' && typeof v.path === 'string' && !reads.includes(v.path)) reads.push(v.path); return v; });
  const contractOf = (path) => {
    const [head, ...rest] = path.split('.'), step = steps.find((s) => s.name === head);
    let s = step ? (providers.find((p) => p.id === step.provider) || {}).answer || null : (given.find((g) => g.name === head) || {}).schema || null;
    for (const k of rest) s = s && s.properties ? s.properties[k] || null : null;
    return s;
  };
  const around = (s, numbers) => {
    if (!s || (s.type !== 'integer' && s.type !== 'number')) return null;
    const step = s.type === 'integer' ? 1 : 0.5;
    const lo = s.minimum ?? (s.exclusiveMinimum != null ? s.exclusiveMinimum + step : null), hi = s.maximum ?? (s.exclusiveMaximum != null ? s.exclusiveMaximum - step : null);
    const tried = [...(lo != null ? [lo] : []), ...(hi != null ? [hi] : []), ...numbers.flatMap((n) => [n - step, n, n + step])];
    const kept = [...new Set(tried)].filter((v) => (lo == null || v >= lo) && (hi == null || v <= hi)).sort((a, b) => a - b);
    return kept.length ? kept : null;
  };
  return { reads: reads.sort().map((path) => {
    const schema = contractOf(path), numbers = outcomes.flatMap((o) => compared(o.when, path));
    return { path, schema, fixed: !!schema && Object.prototype.hasOwnProperty.call(schema, 'const'), around: around(schema, numbers) };
  }) };
})()
