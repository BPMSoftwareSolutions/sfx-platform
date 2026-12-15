// Qualification adapter for controller drafts. The reader emits the actual
// branches, values, calls and completion paths. This page binding retains
// live references on the caller's side. Every callback enters node-page at
// a declared port. No reference is persisted or sent to the reader.
import { createKernel } from './kernel.js';

const blocked = new Set(['constructor', 'prototype', '__proto__', 'caller', 'callee', 'arguments']);
function key(name) {
  if (typeof name !== 'string' && !Number.isSafeInteger(name) || blocked.has(name)) throw Error('Invalid page field');
  return name;
}
const own = (row, name) => Object.hasOwn(row, key(name)) ? row[name] : undefined;
// The operators a whole module's page applies, exactly as the language does (revision 31).
const OPERATORS = {
  '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b, '**': (a, b) => a ** b,
  '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '==': (a, b) => a == b, '!=': (a, b) => a != b,
  '&': (a, b) => a & b, '|': (a, b) => a | b, '^': (a, b) => a ^ b, '<<': (a, b) => a << b, '>>': (a, b) => a >> b, '>>>': (a, b) => a >>> b,
  in: (a, b) => a in b, instanceof: (a, b) => a instanceof b,
  typeof: a => typeof a, void: () => undefined, '~': a => ~a, 'unary-': a => -a, 'unary+': a => +a,
};

// Each invocation has its own short-lived reference table. A listener
// retains precisely the objects captured by its own port, never the table.
function references() {
  const ids = new WeakMap(), refs = new Map();
  const encode = value => {
    if (value === undefined) return { absent: true };
    if (typeof value === 'bigint') return { bigint: String(value) };
    if (value === null || typeof value !== 'object' && typeof value !== 'function')
      return typeof value === 'number' && !Number.isFinite(value) ? null : value;
    if (!ids.has(value)) {
      ids.set(value, refs.size + 1);
      refs.set(ids.get(value), value);
    }
    return { ref: ids.get(value) };
  };
  const decode = value => {
    if (value == null || typeof value !== 'object') return value;
    if (value.absent === true) return undefined;
    if (typeof value.bigint === 'string' && /^-?\d+$/.test(value.bigint)) return BigInt(value.bigint);
    if (!refs.has(value.ref)) throw Error('Unbound page reference');
    return refs.get(value.ref);
  };
  return { encode, decode };
}

// Only the dependencies selected in the trusted binding declaration are
// available. Module URLs, function bodies and arbitrary globals are never
// accepted from a draft. A caller supplies the actual verified imports.
// A whole module (controller.module) is opened at its own address: url is
// where its relative loads resolve, and modules are the files it imports.
export function controllerFactory(written, { registry, modules, profiles, contracts, window: win, observe, url, exchangeBindings }) {
  const { controller, sources, app, original } = written;
  const { entries, bindings } = controller;
  const whole = controller.module === true;
  if (whole && !url) throw Error('Missing module address');
  const imported = new Map();
  for (const { path, name, local, recordMethod } of bindings) {
    if (!whole && !own(registry.imports, path)?.includes(name) || !modules.has(path)) throw Error('Undeclared page import');
    const value = own(modules.get(path), name);
    if (!whole && typeof value !== 'function' || imported.has(local) || !Object.hasOwn(modules.get(path), name)) throw Error('Missing page binding');
    imported.set(local, { value, name, recordMethod });
  }
  const unsafe = new Set(registry.unsafe ?? []);
  // Code is never made from text: not by eval, a Function, a timer given
  // text, an attribute that names a listener, or markup written as HTML.
  const refused = (fn, params) => fn === win.eval || fn === win.Function ||
    (fn === win.setTimeout || fn === win.setInterval) && typeof params[0] !== 'function';
  const path = name => {
    const parts = name.split('.'), last = parts.pop();
    const holder = parts.reduce((at, part) => at?.[key(part)], win);
    return { holder: holder ?? win, fn: (holder ?? win)?.[key(last)] };
  };
  for (const [port, row] of Object.entries(entries)) {
    const source = own(sources, own(app.ports, port)?.source);
    if (!source || !Array.isArray(row.params)) throw Error('Unresolved page port');
    for (const s of source.steps) {
      if (s.provider && (!own(profiles, s.provider)?.digest || !own(contracts, s.provider))) throw Error('Missing page profile');
    }
  }
  const doc = win.document;
  const statics = {
    Boolean, String, 'Array.isArray': Array.isArray, 'Object.values': Object.values, 'Number.isFinite': Number.isFinite,
    'JSON.parse': JSON.parse, 'JSON.stringify': JSON.stringify, 'Date.parse': Date.parse, 'Math.max': Math.max, encodeURIComponent,
    'document.getElementById': id => doc.getElementById(id),
    'document.querySelectorAll': css => doc.querySelectorAll(css),
    matchMedia: query => win.matchMedia(query),
  };
  const constructors = { Map, Set, Error, URLSearchParams, AbortController: win.AbortController };
  return function open(caller) {
    const recordWriters = new WeakMap(), recognizers = new WeakSet();
    if (whole) caller = undefined;
    const shared = new Map(), callbacks = new Map(), allowed = new WeakMap(), writable = new WeakSet();
    const authorize = (obj, methods) => {
      if (obj && typeof obj === 'object') allowed.set(obj, new Set(methods));
      return obj;
    };
    authorize(caller, registry.caller);
    const record = obj => { writable.add(obj); return obj; };
    const listeners = new WeakSet();
    const materialize = (port, captures) => {
      const row = own(entries, port);
      if (!row) throw Error('Undeclared listener');
      const cb = (...args) => invoke(port, args, captures);
      listeners.add(cb);
      if (row.captured.length) return cb;
      if (!callbacks.has(port)) callbacks.set(port, cb);
      return callbacks.get(port);
    };
    function invoke(port, args, captures = {}) {
      const row = own(entries, port);
      if (!row) throw Error('Missing controller port');
      const { encode, decode } = references();
      // A port whose last input gathers the rest (revision 32) is given what is left, as a list.
      const given = Object.fromEntries(row.params.map((p, i) => [p, encode(row.rest === true && i === row.params.length - 1 ? args.slice(i) : args[i])]));
      if (row.captured.length) given.captures = Object.fromEntries(row.captured.map(name => [name, encode(own(captures, name))]));
      const unpack = parts => {
        const items = [];
        for (const part of parts) if (Object.hasOwn(part, 'spread')) items.push(...decode(part.spread));
        else items.push(decode(part.item));
        return items;
      };
      const get = (receiver, name) => {
        if (receiver == null) throw new TypeError('Missing receiver for ' + name);
        // A declaration can contain callee and arguments data fields. Never follow
        // the prototype chain, inspect a function or invoke an accessor.
        if (whole && written.n >= 35 && ['arguments', 'callee'].includes(name) && plain(receiver) && !Array.isArray(receiver)) {
          const field = Object.getOwnPropertyDescriptor(receiver, name);
          if (!field || Object.hasOwn(field, 'value')) return field?.value;
          throw Error('Invalid page field');
        }
        key(name);
        if (whole) return receiver[name];
        if (receiver instanceof win.Node && ['ownerDocument', 'parentNode', 'innerHTML', 'outerHTML', 'value'].includes(name))
          throw Error('Unsupported node field');
        return receiver[name];
      };
      // A whole module writes what it made, a node's own fields and plain data.
      const plain = obj => obj && typeof obj === 'object' && (Array.isArray(obj) ||
        [Object.prototype, null].includes(Object.getPrototypeOf(obj)));
      // A pass of a loop that may end itself (revision 32) answers how it ended: a return ends the loop with
      // the pass's own answer, which the port the loop is in returns from; a break ends it with nothing.
      const exited = r => r !== null && typeof r === 'object' && (r.exit === 'return' || r.exit === 'break')
        ? { value: r.exit === 'return' ? r : undefined } : null;
      const mine = (receiver, name) => whole && !unsafe.has(name) && (writable.has(receiver) || receiver instanceof win.Node && receiver !== win.document ||
        receiver instanceof win.DOMStringMap || receiver instanceof win.CSSStyleDeclaration || plain(receiver));
      const put = (receiver, name, value) => {
        key(name);
        if (recognizers.has(receiver) && ['lang','continuous','interimResults','onstart','onresult','onerror','onend'].includes(name)) {
          receiver[name] = value;
          return value;
        }
        if (mine(receiver, name)) {
          receiver[name] = value;
          return value;
        }
        if (!(writable.has(receiver) || receiver instanceof win.HTMLElement && ['open','hidden'].includes(name) ||
            receiver instanceof win.DOMStringMap && name === 'refusal' ||
            receiver instanceof win.EventSource && ['onopen','onmessage','onerror'].includes(name) ||
            allowed.has(receiver) && receiver !== caller && name === 'rate'))
          throw Error('Undeclared writable field ' + name);
        receiver[name] = value;
        return value;
      };
      function callPage(q) {
        const name = key(q.name), receiver = decode(q.receiver), params = unpack(q.args);
        if (whole) {
          if (receiver == null) throw new TypeError('Missing receiver for ' + name);
          if (name === 'write' && recordWriters.has(receiver)) {
            const method = recordWriters.get(receiver);
            if (Object.getOwnPropertyDescriptor(receiver, name)?.value !== method || refused(method, params))
              throw Error('Changed page method');
            return Reflect.apply(method, receiver, params);
          }
          if (q.optional && receiver[name] == null) return;
          const method = receiver[name];
          if (typeof method !== 'function' || unsafe.has(name) || refused(method, params) ||
              ['setAttribute', 'setAttributeNS'].includes(name) && /^on/i.test(String(params.at(-2)))) throw Error('Unresolved method ' + name);
          return method.apply(receiver, params);
        }
        if (q.action === 'caller' && receiver !== caller) throw Error('Wrong caller');
        if (!(q.action === 'caller' ? registry.caller : registry.methods).includes(name)) throw Error('Undeclared method');
        if (q.optional && receiver[name] == null) return;
        if (allowed.get(receiver)?.has(name)) return receiver[name](...params);
        if (receiver instanceof win.Element && ['append', 'querySelector', 'replaceChildren'].includes(name)) return receiver[name](...params);
        if (receiver instanceof win.AbortController && name === 'abort') return receiver.abort();
        if (receiver instanceof win.Response && name === 'json') return receiver.json();
        if (receiver instanceof Promise && ['then', 'catch'].includes(name)) return receiver[name](...params);
        if (receiver instanceof Map && ['set','get','keys','values','delete','has'].includes(name)) return receiver[name](...params);
        if (receiver instanceof Set && name === 'has') return receiver.has(...params);
        if (typeof receiver === 'string' && ['split','slice','replace','join','at','toUpperCase'].includes(name))
          return String.prototype[name].apply(receiver, params);
        if (Array.isArray(receiver) && ['map','flatMap','filter','join','slice','findLast','find','findIndex','some','reduce','at','splice'].includes(name))
          return Array.prototype[name].apply(receiver, params);
        if (name === 'next' && Object.prototype.toString.call(receiver) === '[object Map Iterator]') return receiver.next();
        throw Error('Unresolved method ' + name + ' on ' + Object.prototype.toString.call(receiver));
      }
      function dependency(q) {
        const target = imported.get(q.name);
        if (!target) throw Error('Unknown binding');
        const { value: fn, name } = target;
        const params = unpack(q.args);
        if (!whole && (q.action === 'construct') !== registry.construct.includes(name)) throw Error('Wrong binding mode');
        const result = q.action === 'construct' ? new fn(...params) : fn(...params);
        if (whole) {
          if (written.n >= 36 && target.recordMethod === 'write' && plain(result) && !Array.isArray(result)) {
            const method = Object.getOwnPropertyDescriptor(result, 'write')?.value;
            if (typeof method !== 'function' || method === doc.write || method === doc.writeln) throw Error('Unresolved page writer');
            recordWriters.set(result, method);
          }
          return result;
        }
        if (registry.exposes[name]) {
          const bind = obj => authorize(obj, registry.exposes[name]);
          if (result instanceof Promise) return result.then(bind);
          return bind(result);
        }
        if (registry.mutable.includes(name)) return record(result);
        return result;
      }
      function binding(q) {
        const { name } = q;
        switch (q.action) {
          case 'bind': return materialize(q.port, Object.fromEntries(Object.entries(q.captures).map(([k,v]) => [k, decode(v)])));
          case 'raise': return invoke(q.port, unpack(q.args));
          case 'take': case 'keep':
            if (!controller.shared.includes(key(name))) throw Error('Unbound instance member');
            if (q.action === 'keep') shared.set(name, decode(q.value));
            return shared.get(name);
          case 'read': return get(decode(q.receiver), name);
          case 'write': return put(decode(q.receiver), name, decode(q.value));
          case 'list': return unpack(q.parts);
          case 'record': {
            const value = record({});
            for (const p of q.parts) {
              if (Object.hasOwn(p, 'spread')) {
                for (const [k, v] of Object.entries(decode(p.spread) ?? {})) value[key(k)] = v;
              } else if (whole && written.n >= 35 && Object.hasOwn(p, 'getter')) {
                const getter = decode(p.getter);
                if (typeof getter !== 'function' || !listeners.has(getter)) throw Error('Unbound getter');
                Object.defineProperty(value, key(p.key), { get: getter, enumerable: true, configurable: true });
              } else if (whole && written.n >= 35 && p.key === 'arguments') {
                Object.defineProperty(value, 'arguments', { value: decode(p.item), enumerable: true, writable: true, configurable: true });
              } else value[key(p.key)] = decode(p.item);
            }
            return value;
          }
          case 'each': {
            const callback = decode(q.handler);
            if (q.waits) return (async list => { for (const item of list) { const r = exited(await callback(item)); if (r) return r.value; } })(decode(q.list));
            if (q.exits) { for (const item of decode(q.list)) { const r = exited(callback(item)); if (r) return r.value; } return; }
            for (const item of decode(q.list)) callback(item);
            return;
          }
          case 'remove': {
            if (!whole) break;
            const receiver = decode(q.receiver);
            if (!mine(receiver, key(name))) throw Error('Undeclared writable field ' + name);
            return delete receiver[name];
          }
          case 'pattern':
            if (whole) return new RegExp(q.pattern, q.flags ?? '');
            if (!/^\([a-z]\+\)$/.test(q.pattern)) throw Error('Unbound pattern');
            return new RegExp(q.pattern, 'g');
          case 'imported': {
            const target = imported.get(name);
            if (!target || !whole && registry.construct.includes(target.name)) throw Error('Missing callback');
            return target.value;
          }
          case 'predicate': if (name === 'Boolean') return Boolean; break;
          case 'create': {
            if (whole) {
              if (written.n >= 36 && name === 'recognition' && registry.recognition) {
                const Selected = decode(q.receiver);
                if (typeof Selected !== 'function' || !['SpeechRecognition','webkitSpeechRecognition'].some(
                  k => registry.recognition.includes(k) && Selected === win[k])) throw Error('Unregistered event source');
                const instance = new Selected();
                recognizers.add(instance);
                return instance;
              }
              const C = registry.constructors.includes(name) ? path(name).fn : undefined;
              if (typeof C !== 'function') throw Error('Unregistered constructor');
              return new C(...unpack(q.args));
            }
            const C = own(constructors, name);
            if (!C) throw Error('Unregistered constructor');
            return new C(...unpack(q.args));
          }
          case 'static': {
            const args = unpack(q.args);
            if (whole) {
              if (written.n >= 36 && (name === 'localStorage.getItem' || name === 'localStorage.setItem')) {
                if (typeof args[0] !== 'string' || !registry.preferences?.includes(args[0])) throw Error('Undeclared page preference');
                if (name === 'localStorage.getItem' && args.length === 1) return win.localStorage.getItem(args[0]);
                if (name === 'localStorage.setItem' && args.length === 2 && typeof args[1] === 'string')
                  return win.localStorage.setItem(args[0], args[1]);
                throw Error('Invalid page preference');
              }
              if (!registry.statics.includes(name)) throw Error('Unregistered page call ' + name);
              if (name === 'Object.assign') {
                const [to, ...rest] = args;
                for (const from of rest) for (const [k, v] of Object.entries(from ?? {})) put(to, k, v);
                return to;
              }
              const { holder, fn } = path(name);
              if (typeof fn !== 'function' || refused(fn, args)) throw Error('Unregistered page call ' + name);
              return fn.apply(holder, args);
            }
            if (name === 'Object.assign') {
              const [to, ...rest] = args;
              if (!writable.has(to) && !(to instanceof win.DOMStringMap)) throw Error('Unbound assignment');
              for (const from of rest) for (const [k, v] of Object.entries(from)) to[key(k)] = v;
              return to;
            }
            const method = own(statics, name);
            if (!method) throw Error('Unregistered page call ' + name);
            return method(...args);
          }
          case 'method': case 'caller': return callPage(q);
          case 'apply': {
            const fn = decode(q.receiver), args = unpack(q.args);
            if (!whole || typeof fn !== 'function' || refused(fn, args)) throw Error('Unbound call');
            return fn(...args);
          }
          case 'global':
            if (!whole || !registry.globals?.includes(name)) throw Error('Unregistered global');
            return name === 'document' ? doc : name === 'window' || name === 'globalThis' ? win : win[key(name)];
          case 'meta':
            if (!whole) break;
            return Object.freeze({ url });
          case 'load': {
            const [specifier, options] = unpack(q.args), target = new URL(specifier, url);
            if (!whole || target.origin !== new URL(url).origin || !/\.json$/.test(target.pathname) || options?.with?.type !== 'json')
              throw Error('Unregistered load');
            return import(target.href, { with: { type: 'json' } });
          }
          case 'operate': {
            const op = Object.hasOwn(OPERATORS, name) && OPERATORS[name];
            if (!whole || !op) throw Error('Unregistered operator');
            return op(...unpack(q.args));
          }
          case 'rest': {
            if (!whole) break;
            const from = decode(q.receiver), omit = new Set(q.omit.map(String)), value = record({});
            for (const k of Object.keys(from)) if (!omit.has(k)) value[key(k)] = from[k];
            return value;
          }
          case 'repeat': {
            const test = decode(q.test), body = decode(q.handler);
            if (!whole || typeof test !== 'function' || typeof body !== 'function') throw Error('Unbound loop');
            if (q.waits) return (async () => { while (await test()) { const r = exited(await body()); if (r) return r.value; } })();
            if (q.exits) { while (test()) { const r = exited(body()); if (r) return r.value; } return; }
            while (test()) body();
            return;
          }
          case 'construct': case 'import': return dependency(q);
        }
        throw Error('Unregistered binding');
      }
      function exchange(q) {
        if (q.action === 'await') return decode(q.value);
        if (q.action === 'import') return dependency(q);
        if (q.action !== 'static' || q.name !== 'fetch') throw Error('Unregistered read');
        const [path, options] = unpack(q.args), url = new URL(path, win.location.href);
        if (url.origin !== win.location.origin || url.username || url.password) throw Error('Unregistered detail read');
        // Only the caller's exchange registry can authorize a public read.
        // Never carry over credentials, request bodies or arbitrary headers.
        if (whole && exchangeBindings && own(exchangeBindings.operations, url.pathname)?.kind === 'fetch' &&
            !url.search && !url.hash && (options?.method ?? 'GET') === 'GET')
          return win.fetch(url, { signal: options?.signal, cache: 'no-store', credentials: 'omit', redirect: 'error' });
        if (!/^\/workspace\/circuits\/[^/]+\/scenario$/.test(url.pathname))
          throw Error('Unregistered detail read');
        return win.fetch(url, { signal: options?.signal, redirect: 'error' });
      }
      function stream(q) {
        if (q.action === 'close') {
          const stream = decode(q.receiver);
          if (!(stream instanceof win.EventSource)) throw Error('Unbound stream');
          return stream.close();
        }
        const [path] = unpack(q.args), url = new URL(path, win.location.href);
        if (url.origin !== win.location.origin || url.pathname !== '/events') throw Error('Unregistered stream');
        return new win.EventSource(url);
      }
      function timer(q) {
        if (q.set) {
          const fn = decode(q.set.callback);
          if (typeof fn !== 'function') throw Error('Missing timer callback');
          if (q.set.port === 'requestAnimationFrame') return win.requestAnimationFrame(fn);
          if (q.set.port === 'setTimeout') return win.setTimeout(fn, q.set.after);
          if (whole && q.set.port === 'setInterval' && registry.intervals?.set === q.set.port)
            return win.setInterval(fn,q.set.after);
        } else if (q.clear.action === 'cancelAnimationFrame') return win.cancelAnimationFrame(decode(q.clear.callback));
        else if (q.clear.action === 'clearTimeout') return win.clearTimeout(decode(q.clear.callback));
        else if (whole && q.clear.action === 'clearInterval' && registry.intervals?.clear === q.clear.action)
          return win.clearInterval(decode(q.clear.callback));
        throw Error('Unregistered timer');
      }
      const done = v => ({ item: encode(v) });
      function answer(q, call) {
        const fail = error => {
          if (!q.catch) throw error;
          return { failed: true, error: encode(error) };
        };
        try {
          const result = call(q);
          return q.action === 'await' ? Promise.resolve(result).then(done, fail) : done(result);
        } catch (error) { return fail(error); }
      }
      const hosts = {
        embody: q => ({ value: answer(q, binding) }),
        clock: q => ({ now: q.read === 'wall' ? Date.now() : win.performance.now() }),
        timer: q => ({ id: answer(q, timer) }),
        stream: q => ({ id: answer(q.open ?? q.close, stream) }),
        exchange: q => {
          const value = answer(q.body, exchange);
          return value instanceof Promise ? value.then(v => ({ status: 200, value: v })) : { status: 200, value };
        },
      };
      const machine = providers => createKernel({ app, sources, contracts, hosts: providers, profiles, synchronous: true, retainRuns: false });
      const finish = ({ run }) => {
        if (run?.caught || !run?.outcome) throw Error(port + ' ' + JSON.stringify(run?.caught));
        observe?.(port, run, given);
        if (run.result.failed) throw decode(run.result.value);
        return decode(run.result.value);
      };
      if (!row.async) return finish(machine(hosts).raiseSync(port, given));
      // A JavaScript async function runs synchronously up to its first
      // await. Yielding on every page access allows a close to overtake
      // an open. Resume the pure expressions with this call's recorded
      // provider answers. An effect must never run twice.
      return (async () => {
        const answers = [], suspend = {};
        let index, pending;
        const once = Object.fromEntries(Object.entries(hosts).map(([id, call]) => [id, request => {
          const key = JSON.stringify([id, request]);
          const prior = answers[index++];
          if (prior) {
            if (prior.key !== key) throw Error('Changed async controller prefix');
            return prior.value;
          }
          const value = call(request);
          if (value instanceof Promise) {
            pending = { key, value };
            throw suspend;
          }
          answers.push({ key, value });
          return value;
        }]));
        const kernel = machine(once);
        for (;;) {
          index = 0;
          try { return finish(kernel.raiseSync(port, given)); }
          catch (e) {
            if (e !== suspend) throw e;
            answers.push({ key: pending.key, value: await pending.value });
          }
        }
      })();
    }
    if (!whole) return invoke(original.call, [caller]);
    // The module runs once; then each export is its port, or the value it kept.
    const exported = () => Object.fromEntries(Object.entries(original.out).map(([name, port]) => [name,
      original.construct.find(c => c.port === port)?.type === 'value' ? invoke(port, []) : materialize(port, {})]));
    const loaded = invoke(original.call, []);
    return loaded instanceof Promise ? loaded.then(exported) : exported();
  };
}
