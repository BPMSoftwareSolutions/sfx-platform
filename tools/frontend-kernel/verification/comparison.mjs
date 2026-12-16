// Compare in the browser before any value goes through a JSON boundary.
// Keep only the path and value kinds in a finding, never caller data.
function kind(value) {
  if (value === null) return 'null';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    if (Object.is(value, -0)) return '-0';
  }
  return typeof value === 'object' ? Object.prototype.toString.call(value).slice(8,-1) : typeof value;
}

export function difference(original, candidate) {
  const left = new WeakMap(), right = new WeakMap();
  function visit(a, b, path) {
    const failure = { path, original:kind(a), candidate:kind(b) };
    if (typeof a === 'function' || typeof b === 'function') throw Error('Unsupported function result');
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return Object.is(a,b) ? null : failure;
    if (left.has(a) || right.has(b))
      return left.get(a) === b && right.get(b) === a ? null : { ...failure, reason:'reference identity' };
    left.set(a,b);
    right.set(b,a);
    if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return failure;
    if (a instanceof Map || a instanceof Set) return visit([...a],[...b],path);
    if (a instanceof Date) return visit(a.getTime(),b.getTime(),path);
    if (Array.isArray(a)) {
      if (a.length !== b.length) return { ...failure, path:path+'.length' };
    } else if (![Object.prototype,null].includes(Object.getPrototypeOf(a))) {
      throw Error('Unsupported observation type');
    }
    if (Object.getOwnPropertySymbols(a).length || Object.getOwnPropertySymbols(b).length)
      throw Error('Unsupported symbol fields');
    for (const key of new Set([...Object.keys(a),...Object.keys(b)])) {
      const at = path+'.'+key;
      if (!Object.hasOwn(a,key) || !Object.hasOwn(b,key))
        return {path:at, original:Object.hasOwn(a,key) ? kind(a[key]) : 'missing',
          candidate:Object.hasOwn(b,key) ? kind(b[key]) : 'missing'};
      const changed = visit(a[key],b[key],at);
      if (changed) return changed;
    }
    return null;
  }
  return visit(original,candidate,'$');
}

// inspect.js allocates a new registration serial on every render, including
// a second render of the original. Keep each target, action and label intact.
export const screen = html => html.replace(/ data-sej-fixtures="\d+"(?= data-sej-target=)/g,' data-sej-fixtures=""');

export function coverageOf(written) {
  const index = new Map();
  for (const [port, entry] of Object.entries(written.app.ports)) {
    const source = written.sources[entry.source];
    if (!source?.steps.length || !source.outcomes.length) throw Error('Incomplete source');
    const lines = new Map(written.trace[source.id].map(t=>[t.at,t.line]));
    index.set(port, {
      source, outcomes:new Set(), steps:source.steps.map(s=>({
        port, step:s.name, line:lines.get(s.name), guarded:!!s.when, ran:false, skipped:false
      }))
    });
  }
  if (new Set([...index.values()].map(x=>x.source.id)).size !== Object.keys(written.sources).length)
    throw Error('Missing source port');
  function observe(port,run) {
    const row = index.get(port);
    if (!row || run.caught || run.steps.length !== row.steps.length ||
        !row.source.outcomes.some(o=>o.id===run.outcome)) throw Error('Invalid port trace');
    row.outcomes.add(run.outcome);
    for (const [i,step] of run.steps.entries()) {
      const item = row.steps[i];
      if (step.name !== item.step || step.skipped && !item.guarded) throw Error('Invalid step trace');
      item[step.skipped ? 'skipped' : 'ran'] = true;
    }
  }
  function report() {
    const rows = [...index.values()], steps = rows.flatMap(row=>row.steps);
    const guards = steps.filter(s=>s.guarded);
    const gaps = steps.filter(s=>!s.ran || s.guarded && !s.skipped);
    const outcomes = rows.flatMap(row=>row.source.outcomes.filter(o=>!row.outcomes.has(o.id))
      .map(o=>({source:row.source.id, outcome:o.id})));
    return { ports:index.size, called:rows.filter(row=>row.outcomes.size).length,
      steps:steps.length, visited:steps.filter(s=>s.ran).length,
      guards:guards.length, both:guards.filter(s=>s.ran && s.skipped).length, gaps, outcomes };
  }
  return {observe,report};
}

export function verdict(required, observations, coverage) {
  if (observations.some(o=>o.difference)) return 'DIFFERENT';
  const ids = new Set(observations.map(o=>o.id));
  if (!required.length || !coverage.ports || coverage.gaps.length || coverage.outcomes.length ||
      observations.some(o=>o.unavailable) || ids.size !== observations.length ||
      required.length !== ids.size || new Set(required).size !== required.length ||
      required.some(id=>!ids.has(id))) return 'INCOMPLETE';
  return 'MATCHED';
}
