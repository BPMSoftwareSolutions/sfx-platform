// Opt in with SFX_FRONTEND_RECORD pointing to a JSON file. The config names
// exact repository-relative test entrypoints, an output prefix in an existing
// private directory, and original registered modules with the exports to watch.
// Example: {"tests":["some.test.mjs"],"output":"artifacts/calls",
// "targets":{"sej/js/draw.js":{"esc":{}}}}. Each export may specify an
// "args" array of admitted argument tuples. Set a target's "$default" to
// true if its unobserved default export must also be re-exported.
import { closeSync, openSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { types } from 'node:util';
import { createHash } from 'node:crypto';
import { threadId } from 'node:worker_threads';

const root = fileURLToPath(new URL('../../', import.meta.url));
const unsafe = Symbol('unsafe JSON');
const seen = new Set();
const maxRows = 200, maxBytes = 256 * 1024, maxRow = 8 * 1024;
const ownValue = (value, key) => Object.getOwnPropertyDescriptor(value, key);
const secretKey = /authorization|token|pass(?:word|phrase|wd)|secrets?|credential|cookies?|api[-_ ]?key|private[-_ ]?key|client[-_ ]?secret|connection[-_ ]?string|signature|session[-_ ]?(?:key|id)/i;
const secretText = /-----BEGIN [^-]*PRIVATE KEY-----|\b(?:bearer|basic)\s+\S+|(?:https?|postgres(?:ql)?|mysql):\/\/[^/\s:@]+:[^/\s@]+@|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b|\b(?:gh[pousr]_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+|sk-[A-Za-z0-9_-]{12,}|AKIA[A-Z\d]{16}|xox[baprs]-[A-Za-z0-9-]+)\b|\b[A-Z\d._%+-]+@[A-Z\d.-]+\.[A-Z]{2,}\b|\b(?:\d[ -]?){13,19}\b/i;
const secretField = /(?:authorization|token|password|passphrase|secret|credential|cookie|api[-_ ]?key|private[-_ ]?key|signature|connection[-_ ]?string)["']?\s*[:=]/i;
const opaque = /\b(?=[A-Za-z\d_-]{32,}\b)(?=[A-Za-z\d_-]*[A-Z])(?=[A-Za-z\d_-]*[a-z])(?=[A-Za-z\d_-]*\d)[A-Za-z\d_-]+\b/;
let config;
let output;
let written = 0;

function copyJson(value, limits, depth = 0) {
  if (++limits.nodes > 256 || depth > 7) throw unsafe;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value) && !Object.is(value, -0)) return value;
  if (typeof value === 'string') {
    limits.chars += value.length;
    if (value.length > 1500 || limits.chars > maxRow || secretText.test(value) || secretField.test(value) || opaque.test(value)) throw unsafe;
    return value;
  }
  if (typeof value !== 'object' || types.isProxy(value)) throw unsafe;
  if (Array.isArray(value)) {
    if (value.length > 48 || Reflect.ownKeys(value).length !== value.length + 1) throw unsafe;
    const entries = [];
    for (let i = 0; i < value.length; i++) {
      const descriptor = ownValue(value, i);
      if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw unsafe;
      entries.push(copyJson(descriptor.value, limits, depth + 1));
    }
    return entries;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw unsafe;
  const keys = Reflect.ownKeys(value);
  if (keys.length > 32) throw unsafe;
  const copy = Object.create(null);
  for (const key of keys) {
    const descriptor = ownValue(value, key);
    if (typeof key !== 'string' || key.length > 128 || secretKey.test(key) || secretText.test(key) ||
      !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) throw unsafe;
    copy[key] = copyJson(descriptor.value, limits, depth + 1);
  }
  return copy;
}

const snapshot = value => copyJson(value, { nodes: 0, chars: 0 });
const journal = (test, file, name, args, result) => JSON.stringify({ test, file, export: name, args, result });

export function recordingOf() {
  if (config !== undefined) return config;
  const settings = process.env.SFX_FRONTEND_RECORD;
  if (!settings) return (config = null);
  if (statSync(settings).size > 64 * 1024) throw Error('Frontend recording config exceeds 64 KiB');
  const { tests, targets, output } = JSON.parse(readFileSync(settings, 'utf8'));
  if (!Array.isArray(tests) || !tests.length || tests.some(test => typeof test !== 'string' || !test) ||
    !targets || typeof targets !== 'object' || Array.isArray(targets) || typeof output !== 'string' || !output)
    throw Error('Frontend recording requires tests, targets and an output prefix');
  const entry = process.argv[1] && path.resolve(process.argv[1]);
  if (!entry || !tests.some(test => path.resolve(root, test) === entry))
    return (config = null);
  const prefix = path.resolve(root, output);
  if (!statSync(path.dirname(prefix)).isDirectory()) throw Error('Frontend recording output requires an existing directory');
  const modules = new Map();
  for (const [file, names] of Object.entries(targets)) {
    if (!/^(?:[a-z0-9][a-z0-9.-]*\/)*[a-z0-9][a-z0-9.-]*\.js$/.test(file) || file.startsWith('retirement/') ||
      !names || typeof names !== 'object' || Array.isArray(names)) throw Error('Invalid frontend recording target');
    const selected = new Map();
    for (const [name, options] of Object.entries(names)) {
      if (name === '$default') continue;
      if (!/^[A-Za-z_$][\w$]*$/.test(name) || !options || typeof options !== 'object' || Array.isArray(options) ||
        (options.args !== undefined && (!Array.isArray(options.args) || options.args.some(args => !Array.isArray(args)))))
        throw Error('Invalid frontend recording export selection');
      let args;
      if (options.args !== undefined) {
        try { args = new Set(options.args.map(args => JSON.stringify(snapshot(args)))); }
        catch { throw Error('Frontend recording allowlist contains an unsafe or oversized argument'); }
      }
      const callbacks = options.callbacks ?? [];
      if (!Array.isArray(callbacks) || callbacks.some(i => !Number.isSafeInteger(i) || i < 0) ||
          new Set(callbacks).size !== callbacks.length) throw Error('Invalid callback positions');
      selected.set(name, { args, callbacks });
    }
    if (!selected.size) throw Error('Frontend recording target requires an explicitly selected export');
    modules.set(file, { exports: selected, hasDefault: names.$default === true });
  }
  if (!modules.size) throw Error('Frontend recording requires an explicitly selected module');
  return (config = { test: path.relative(root, entry).split(path.sep).join('/'), prefix, targets: modules });
}

function save(line, prefix) {
  const bytes = Buffer.byteLength(line) + 1;
  if (bytes > maxRow || written + bytes > maxBytes || seen.has(line)) return;
  if (output === undefined) {
    output = openSync(`${prefix}.${process.pid}.${threadId}.jsonl`, 'wx', 0o600);
    process.once('exit', () => closeSync(output));
  }
  writeFileSync(output, line + '\n');
  written += bytes;
  seen.add(line);
}

export function recordExport(file, name, fn) {
  if (typeof fn !== 'function') throw Error('Frontend recording requires a callable export');
  const config = recordingOf();
  const selected = config?.targets.get(file)?.exports.get(name);
  if (!selected) return fn;
  return new Proxy(fn, {
    apply(target, receiver, values) {
      let args;
      if (seen.size < maxRows && written < maxBytes) {
        try {
          if (selected.callbacks.length) {
            if (!selected.callbacks.every(i => typeof values[i] === 'function')) throw unsafe;
            args = snapshot(values.map((v, i) => selected.callbacks.includes(i) ? { $callback: i } : v));
          } else args = snapshot(values);
          if (selected.args && !selected.args.has(JSON.stringify(args))) args = undefined;
        } catch { /* Keep the original call even when its arguments cannot be kept. */ }
      }
      let result;
      try { result = Reflect.apply(target, receiver, values); }
      catch (error) {
        // An exception can contain private data. Retain only a digest for
        // matching a declared failure when the real input is replayed.
        if (args && !selected.callbacks.length) try {
          const message = ownValue(error, 'message')?.value;
          if (typeof message === 'string') {
            const failure = 'sha256:' + createHash('sha256').update(message).digest('hex');
            save(JSON.stringify({ test: config.test, file, export: name, args, failure }), config.prefix);
          }
        } catch { /* Never mask the caller's exception. */ }
        throw error;
      }
      if (args) {
        try {
          if (!selected.callbacks.length) save(journal(config.test, file, name, args, snapshot(result)), config.prefix);
          else {
            // Only a reference returned unchanged in a plain record. Never
            // inspect a function or evaluate an accessor to record a call.
            if (!result || types.isProxy(result) || Object.getPrototypeOf(result) !== Object.prototype) throw unsafe;
            const fields = Object.create(null), callbacks = Object.create(null);
            for (const key of Reflect.ownKeys(result)) {
              const d = ownValue(result, key);
              if (!d.enumerable || !Object.hasOwn(d, 'value')) throw unsafe;
              const i = selected.callbacks.find(index => values[index] === d.value);
              if (i !== undefined) callbacks[key] = i;
              fields[key] = i === undefined ? d.value : args[i];
            }
            if (!selected.callbacks.every(i => Object.values(callbacks).includes(i))) throw unsafe;
            save(JSON.stringify({ test: config.test, file, export: name, args, result: snapshot(fields), callbacks }), config.prefix);
          }
        }
        catch { /* Collection must not change the call result. */ }
      }
      return result;
    },
  });
}
