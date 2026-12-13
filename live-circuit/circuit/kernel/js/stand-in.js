// @ts-check
// A class boundary over one independent kernel per instance. No method runs
// the old implementation. Data, callback ports and injected hosts stay apart.
/**
 * @param {any} module the verified writing
 * @param {(bindings: Record<string, Record<string, Function>>, mount?: { part: boolean, signal: AbortSignal }) => ReturnType<typeof import('./kernel.js').createKernel>} kernel
 * @param {Record<string, any>} [references] data the caller keeps by identity
 * @returns {any}
 */
export function standIn(module, kernel, references = {}) {
  // A port takes a JSON document. JavaScript's non-finite numbers cross that
  // boundary as null, so the source's own type guard selects its failure.
  const input = (/** @type {any} */ v) => typeof v === 'number' && !Number.isFinite(v) ? null : v;
  const { original, app: { ports } } = module;
  if (original.kind === 'library') {
    // References (nodes, callbacks, maps) never enter a scenario or its state.
    const api = Object.create(null);
    // Value exports have no caller-owned references. Share one stateless
    // machine for all calls to this module, including nested scenarios.
    let values;
    for (const [name, port] of Object.entries(/** @type {Record<string,string>} */ (original.out))) {
      const entry = original.construct.find((/** @type {any} */ e) => e.port === port);
      if (!entry || !ports[port]?.source) throw Error(name);
      if (entry.type === 'function' || entry.type === 'value') {
        const k = values ??= kernel({});
        const read = (/** @type {any[]} */ ...args) => {
          const data = Object.create(null);
          for (const [i, p] of entry.params.entries()) data[p.name] = entry.projectArguments ? i : input(args[i]) ?? null;
          const { run, failed } = k.raiseSync(port, data);
          if (failed) {
            const message = Object.keys(original.throws ?? {}).find(key => original.throws[key] === run.outcome);
            throw Error(message ?? run.outcome);
          }
          if (!run?.outcome || run.caught || !Object.hasOwn(run.result ?? {}, 'value')) throw Error(name);
          // A pure record projection carries only argument positions. A
          // callback stays with its caller and is never cloned or invoked.
          if (entry.projectArguments) {
            const fields = /** @type {Record<string, number>} */ (run.result.value);
            return Object.fromEntries(Object.entries(fields).map(([key, i]) => {
              if (!Number.isSafeInteger(i) || i < 0 || i >= entry.params.length) throw Error(name);
              return [key, args[i]];
            }));
          }
          if (entry.returnArgument && run.result.argument !== null) {
            // SEJ selects the argument. Only the adapter retains its identity.
            const i = run.result.argument;
            if (!Number.isSafeInteger(i) || i < 0 || i >= entry.params.length) throw Error(name);
            if (args[i] !== null && typeof args[i] === 'object') return args[i];
          }
          return run.result.value;
        };
        api[name] = entry.type === 'value' ? read() : read;
        continue;
      }
      api[name] = (/** @type {any[]} */ ...args) => {
        const data = Object.create(null);
        for (const [index, arg] of entry.params.entries()) if (arg.mode === 'value') data[arg.name] = args[index];
        let delivered = false, result;
        const calls = {
          argument: (/** @type {number} */ i, /** @type {string} */ mode) => {
            if (entry.params[i]?.mode !== mode || mode === 'value') throw Error(name);
            return args[i];
          },
          deliver: (/** @type {any} */ value) => { result = value; delivered = true; },
        };
        const k = kernel({ calls });
        const r = k.raiseSync(port, data);
        if (!r.run?.outcome || r.run.caught || r.failed || !delivered) throw Error(name);
        return result;
      };
    }
    return api;
  }
  if (original.kind === 'script') {
    const k = kernel({});
    k.on('fault', error => { throw new Error(error.source + ' failed at ' + error.caught?.step); });
    k.on('failed', error => { throw new Error(error.outcome); });
    const api = Object.create(null);
    for (const [name, port] of Object.entries(/** @type {Record<string, string>} */ (original.out))) {
      if (!ports[port]?.source) throw Error(name);
      api[name] = () => { k.raiseSync(port); };
    }
    if (!ports[original.call]?.source) throw Error(original.call);
    if (original.async) return () => k.raise(original.call).then(() => api);
    return () => { k.raiseSync(original.call); return api; };
  }
  if (original.kind === 'view') {
    // A new open replaces the previous listeners on this root. Two visible
    // regions have separate kernels, instance paths and outgoing callbacks.
    /** @type {WeakMap<Element, AbortController>} */
    const mounts = new WeakMap();
    /** @param {boolean} part @param {Element} root @param {any[]} args */
    function open(part, root, ...args) {
      mounts.get(root)?.abort();
      const controller = new AbortController();
      mounts.set(root, controller);
      const k = kernel({}, { part, signal: controller.signal });
      /** @type {Record<string, any>} */
      const data = {};
      for (const [i, key] of original.open.slice(1).entries()) {
        const out = original.out[key];
        if (out) k.on(out, value => args[i](value));
        else data[key] = args[i];
      }
      k.on('fault', error => { throw new Error(error.source); });
      k.on('failed', error => { throw new Error(error.outcome); });
      k.mountSync(original.region, root);
      k.raiseSync('open', data);
      if (part) return root;
    }
    return Object.assign(open.bind(null, false), { part: open.bind(null, true) });
  }
  if (original.kind !== 'machine' || !ports.load) throw new Error(original.call);
  const { construct, state, throws } = original;
  const errors = new Map(Object.entries(throws ?? {}).map(([message, id]) => [id, message]));
  const methods = Object.keys(ports).filter(p => !ports[p].out && p !== 'load');
  const callbacks = Object.keys(ports).filter(p => ports[p].out &&
    !construct.some((/** @type {any} */ param) => param.port === p) && !methods.some(m => m + '-value' === p));
  // The current boundary can describe one trailing method callback unambiguously.
  // Multiple callbacks require ordered parameter metadata from the writer.
  if (callbacks.length > 1) throw new Error(original.call);
  /** @type {WeakMap<object, any>} */
  const instances = new WeakMap();
  /** @param {any} target @param {string} name @param {any} data */
  function invoke(target, name, data) {
    const k = instances.get(target);
    const result = k.raiseSync(name, data);
    if (result.failed) throw new Error(errors.get(result.run.outcome) ?? result.run.outcome);
    if (!result.run?.outcome || result.run.caught) throw new Error(ports[name].source);
    // A field may first appear after construction. Its value always belongs to the kernel.
    for (const field of Object.keys(k.state()[state])) {
      if (Object.hasOwn(target, field)) continue;
      Object.defineProperty(target, field, {
        enumerable: true,
        get: () => k.state()[state][field],
        set: value => k.assign(state, field, value),
      });
    }
  }

  class Machine {
    /** @param {any[]} args */
    constructor(...args) {
      /** @type {Record<string, any>} */
      const data = {};
      /** @type {Record<string, Record<string, Function>>} */
      const bindings = {};
      /** @type {Map<string, any[]>} */
      const originals = new Map();
      for (const [i, param] of construct.entries()) {
        if (param.data) {
          const key = param.param, value = input(args[i]), ref = references[key];
          if (!ref) data[key] = value;
          else {
            // Keep opaque payloads in the caller. Only the fields the writing
            // reads and an index for the outgoing callback cross the port.
            const items = value[ref.list];
            originals.set(ref.port, items);
            data[key] = { ...value, [ref.list]: items.map((/** @type {any} */ item, /** @type {number} */ index) =>
              ({ index, ...Object.fromEntries(ref.fields.map((/** @type {string} */ field) => [field, item[field]])) })) };
            Object.defineProperty(this, key, { enumerable: true, value });
          }
        }
        for (const option of param.options ?? []) {
          const value = args[i]?.[option.key];
          if (value === undefined) continue;
          if (option.data) data[option.key] = input(value);
          else {
            const { provider, request } = option.host;
            (bindings[provider] ??= {})[request ?? option.key] = value;
          }
        }
      }
      const k = kernel(bindings);
      instances.set(this, k);
      for (const [i, param] of construct.entries()) {
        const items = originals.get(param.port);
        if (items) k.on(param.port, value => args[i](items[value.index]));
        else if (param.port) k.on(param.port, value => value === null ? args[i]() : args[i](value));
      }
      invoke(this, 'load', data);
    }
  }
  Object.defineProperty(Machine, 'name', { value: original.call });
  for (const method of methods) {
    const port = method + '-value';
    // Only event paths consume positional arguments. The other inputs are state.
    const fields = Object.values(ports[method].given.fields).filter((/** @type {any} */ v) => v.from === 'event');
    Object.defineProperty(Machine.prototype, method, ports[port]?.out ? {
      get() {
        let value;
        const off = instances.get(this).on(port, (/** @type {any} */ answer) => { value = answer; });
        try { invoke(this, method, {}); return value; }
        finally { off(); }
      },
    } : {
      /** @param {any[]} args */
      value(...args) {
        const data = Object.fromEntries(fields.map((/** @type {any} */ f, i) => [f.path, input(args[i])]));
        const fn = args[fields.length];
        const off = callbacks.length && typeof fn === 'function'
          ? instances.get(this).on(callbacks[0], () => fn()) : null;
        try { invoke(this, method, data); }
        finally { off?.(); }
      },
    });
  }
  return Machine;
}
