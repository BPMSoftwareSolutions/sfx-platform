// @ts-check
/**
 * The relations between the original and the SEJ, from the writer's credits alone: each step to the exact range it came from, its role by
 * its kind; a call's name field to the call where the call names something (R.named); and each argument to its item, a captured value
 * apart. Nothing typed: what the writer credits is what selects.
 * @param {any} R data/reader.json @param {{ id: string, source: any, trace: any[] }[]} circuits
 */
export function relationsOf(R, circuits) {
  const action = Object.fromEntries(Object.entries(R.host).map(([a, stem]) => [stem, a]));
  const kind = Object.fromEntries(Object.entries(R.stems).map(([k, stem]) => [stem, k]));
  /** @type {any[]} */ const out = [];
  for (const c of circuits) {
    const steps = new Map(c.source.steps.map((/** @type {any} */ s) => [s.name, s]));
    for (const t of c.trace) {
      if (!t.span || !steps.has(t.at)) continue;
      const stem = t.at.replace(/-\d+$/, ''), st = steps.get(t.at), act = action[stem] ?? null, k = act ?? kind[stem];
      out.push({ circuit: c.id, step: t.at, role: R.roles[k === 'runs' ? 'runs' : k] ?? k, start: t.span[0], end: t.span[1], node: t.node, ...(act && R.named.includes(act) ? { field: '/expression/fields/name' } : {}) });
      if (t.recv) out.push({ circuit: c.id, step: t.at, role: R.roles.operand ?? 'operand', start: t.recv[0], end: t.recv[1], node: null, field: '/expression/fields/receiver' });
      (t.args ?? []).forEach((/** @type {number[]} */ a, /** @type {number} */ i) => {
        const fields = st?.expression?.fields ?? {};
        const ptr = st?.runs ? `/expression/fields/${Object.keys(fields)[i]}` : `/expression/fields/args/items/${i}/fields/item`;
        const item = st?.runs ? fields[Object.keys(fields)[i]] : fields.args?.items?.[i]?.fields?.item;
        if (st?.runs && i >= Object.keys(fields).length) return;
        out.push({ circuit: c.id, step: t.at, role: typeof item?.path === 'string' && item.path.startsWith('captures.') ? R.roles.captured : R.roles.argument, start: a[0], end: a[1], node: null, field: ptr });
      });
    }
  }
  return out.map((r, i) => ({ ...r, i }));
}

/** The steps of a source that read another step: for each producer, who reads it and where (a JSON pointer in the reader). @param {any} src */
export function readersOf(src) {
  /** @type {Record<string, { step: string, pointer: string, path: string }[]>} */
  const out = Object.create(null);
  const names = new Set(src.steps.map((/** @type {any} */ s) => s.name));
  const walk = (/** @type {any} */ v, /** @type {string} */ ptr, /** @type {string} */ step) => {
    if (!v || typeof v !== 'object') return;
    if (v.op === 'path' && typeof v.path === 'string') { const head = v.path.split('.')[0]; if (names.has(head)) (out[head] ??= []).push({ step, pointer: ptr, path: v.path }); return; }
    for (const [k, x] of Object.entries(v)) walk(x, `${ptr}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`, step);
  };
  for (const s of src.steps) for (const k of ['expression', 'when']) walk(s[k], `/${k}`, s.name);
  return out;
}

