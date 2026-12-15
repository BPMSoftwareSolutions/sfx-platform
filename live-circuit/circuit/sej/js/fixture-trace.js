// @ts-check
// A caller is still waiting while the kernel yields steps inside it. Follow
// every invocation back out in order, even across a loop on the same board.
/** @param {Generator<any,any,void>} execution @returns {Generator<any,any,void>} */
export function* traceFrames(execution) {
  const stack = [];
  let next = execution.next();
  while (!next.done) {
    const step = next.value;
    stack.push(step);
    yield { step, caller: stack.at(-2), returning: false };
    next = execution.next();
    while (stack.length) {
      const caller = stack.at(-1);
      if (!next.done && next.value.path.length > caller.path.length &&
          caller.path.every((/** @type {string} */ name, /** @type {number} */ i) => next.value.path[i] === name)) break;
      const finished = stack.pop();
      yield { step: finished, caller: stack.at(-1), returning: true, failed: next.done && (!next.value.run || !!next.value.run.caught) };
    }
  }
  return next.value;
}

/** The drawing owns the binding. A published step may name the platform port
 * while the drawing names its concrete provider. A shared slot alone never
 * identifies which of its providers answered.
 * @param {string} name @param {{from:string,to:string,kind?:string}[]} wires
 * @param {string[]} bindings @param {boolean} skip */
export function providerRoute(name, wires, bindings, skip) {
  const keys = new Set(['operation:' + name]);
  if (skip) return keys;
  keys.add('call:' + name);
  const bound = wires.filter(w => w.kind !== 'listed');
  for (const w of bound) if (keys.has(w.from) && w.to.startsWith('slot:')) keys.add(w.to);
  const candidates = new Set(bound.filter(w => keys.has(w.from) && w.to.startsWith('provider:')).map(w => w.to));
  for (const key of bindings.length ? bindings : candidates.size === 1 ? candidates : []) keys.add(key);
  for (const w of bound) if (keys.has(w.from) && w.to.startsWith('kernel:')) keys.add(w.to);
  return keys;
}

/** Index the actual SVG once per drawing. Folded Explorer providers can
 * represent several operations. Maintenance draws each operation separately.
 * @param {Element} board */
export function traceSurface(board) {
  const parts = [...board.querySelectorAll('[data-sej-part]')];
  const nodes = new Map(), grouped = new Map(), providers = new Map();
  for (const p of parts) {
    const key = p.getAttribute('data-sej-part');
    nodes.set(key, p);
    const ops = p.getAttribute('data-sej-operations');
    for (const name of JSON.parse(ops ?? p.getAttribute('data-sej-provides') ?? '[]')) {
      if (ops) grouped.set('operation:' + name, p);
      if (!providers.has(name)) providers.set(name, []);
      providers.get(name).push(key);
    }
  }
  const wires = [...board.querySelectorAll('[data-from][data-to]')].map(node => ({
    node, from: node.getAttribute('data-from') ?? '', to: node.getAttribute('data-to') ?? '',
    kind: node.classList.contains('w-listed') ? 'listed' : '',
  }));
  const lights = new Map();
  function follow(/** @type {string} */ key) {
    const node = nodes.get(key) ?? grouped.get(key);
    node?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    return !!node;
  }
  /** @param {any} step @param {any} op */
  function route(step, op) {
    const name = step.operation ?? step.path[0];
    const bindings = providers.get(name) ?? [op?.provider, op?.calls, step.provider]
      .map(id => 'provider:' + id).filter(k => nodes.has(k));
    const keys = providerRoute(name, wires, bindings, step.skipped);
    if (op?.request && !step.skipped) keys.add('operation:' + op.request);
    return keys;
  }
  /** Flow links may join consecutive operations. Call links only light on
   * their own traversal, never just because both ends were visited.
   * @param {string} phase @param {Set<string>} [keys] @param {string} [tone] */
  function paint(phase, keys, tone) {
    board.setAttribute('data-sej-trace', phase);
    if (keys) for (const key of keys) lights.set(key, tone);
    for (const p of parts) {
      const light = lights.get(p.getAttribute('data-sej-part'));
      if (light) p.setAttribute('data-sej-light', light);
      else p.removeAttribute('data-sej-light');
    }
    for (const { node, from, to, kind } of wires) {
      if (kind === 'listed') continue;
      if (/^(slot|call|provider|kernel):/.test(to) || /^(slot|call|provider):/.test(from)) {
        if (tone && keys?.has(from) && keys.has(to)) node.setAttribute('data-sej-light', tone);
        continue;
      }
      const a = lights.get(from), b = lights.get(to);
      if (a && b) node.setAttribute('data-sej-light', [a, b].includes('current') ? 'current' : b);
      else node.removeAttribute('data-sej-light');
    }
  }
  function clear() {
    lights.clear();
    board.removeAttribute('data-sej-trace');
    board.removeAttribute('data-sej-current');
    board.removeAttribute('data-sej-return');
    for (const p of board.querySelectorAll('[data-sej-light]')) p.removeAttribute('data-sej-light');
  }
  return { parts, lights, nodes, follow, route, paint, clear };
}
