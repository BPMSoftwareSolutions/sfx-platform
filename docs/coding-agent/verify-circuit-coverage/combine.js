// verify-circuit-coverage's leaf combine (sej-expression-language-v1): every combination of the values tried for each path read, none
// sampled, each as its paths and values and as the input a condition reads, every dotted path taken apart into its members. The kernels have
// no fold over a list of any length and no split. Its globals: reads (each { path, values }), unbounded; both handed back as they came.
(() => {
  let inputs = [{}];
  for (const r of reads) inputs = inputs.flatMap((i) => r.values.map((v) => ({ ...i, [r.path]: v })));
  const nested = (values) => {
    const input = {};
    for (const [path, v] of Object.entries(values)) {
      const parts = path.split('.');
      let at = input;
      for (const p of parts.slice(0, -1)) at = at[p] ??= {};
      at[parts[parts.length - 1]] = v;
    }
    return input;
  };
  return { reads, unbounded, inputs: reads.length ? inputs.map((values, i) => ({ id: String(i), values, input: nested(values) })) : [] };
})()
