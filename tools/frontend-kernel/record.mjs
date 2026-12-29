// Opt in with SFX_FRONTEND_RECORD pointing to a JSON file. The config names
// exact repository-relative test entrypoints, an output prefix in an existing
// private directory, and original registered modules with the exports to watch.
// Example: {"tests":["some.test.mjs"],"output":"artifacts/calls",
// "targets":{"sej/js/draw.js":{"esc":{}}}}. Each export may specify an
// "args" array of admitted argument tuples. Set a target's "$default" to
// true if its unobserved default export must also be re-exported.
// An export may also give "retained": an argument position mapped to the
// committed evidence that argument must equal, e.g.
// {"retained":{"0":{"file":"docs/replay-timing-fidelity/scene.json","keys":[]}}}.
// Such an argument is kept whole instead of being dropped for its size, the row
// carries the reference, and writing/prepare.mjs hands it to retained.mjs so the
// stored document holds a $retainedInput digest rather than the value.
import { closeSync, existsSync, openSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { types } from 'node:util';
import { createHash } from 'node:crypto';
import { threadId } from 'node:worker_threads';
import { selection } from './retained.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const unsafe = Symbol('unsafe JSON');
const seen = new Set();
const maxRows = 200, maxBytes = 256 * 1024, maxRow = 8 * 1024;
// A pinned argument is kept whole, because the row names the committed evidence it must equal. Every
// structural and secret check below still applies to it; only the size limits give way.
const tight = { nodes: 256, depth: 7, string: 1500, chars: maxRow, array: 48, keys: 32, scan: true };
// A pinned value must equal a file already committed under docs/, so the secret heuristics would be
// re-auditing reviewed content; they are dropped for it and every structural check is kept. The row
// holds the value only in the local journal, and the stored document holds its digest.
const whole = { nodes: Infinity, depth: Infinity, string: Infinity, chars: Infinity, array: Infinity, keys: Infinity, scan: false };
// A captured value is about to be written into docs/, so it is held to the secret heuristics as well.
const fresh = { ...whole, scan: true };
const mostCaptures = 64, mostCapture = 8 * 1024 * 1024;
const wideBytes = 64 * 1024 * 1024, wideRow = 8 * 1024 * 1024;
let budget = { bytes: maxBytes, row: maxRow };
const ownValue = (value, key) => Object.getOwnPropertyDescriptor(value, key);
const secretKey = /authorization|token|pass(?:word|phrase|wd)|secrets?|credential|cookies?|api[-_ ]?key|private[-_ ]?key|client[-_ ]?secret|connection[-_ ]?string|signature|session[-_ ]?(?:key|id)/i;
const secretText = /-----BEGIN [^-]*PRIVATE KEY-----|\b(?:bearer|basic)\s+\S+|(?:https?|postgres(?:ql)?|mysql):\/\/[^/\s:@]+:[^/\s@]+@|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b|\b(?:gh[pousr]_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+|sk-[A-Za-z0-9_-]{12,}|AKIA[A-Z\d]{16}|xox[baprs]-[A-Za-z0-9-]+)\b|\b[A-Z\d._%+-]+@[A-Z\d.-]+\.[A-Z]{2,}\b|\b(?:\d[ -]?){13,19}\b/i;
const secretField = /(?:authorization|token|password|passphrase|secret|credential|cookie|api[-_ ]?key|private[-_ ]?key|signature|connection[-_ ]?string)["']?\s*[:=]/i;
const opaque = /\b(?=[A-Za-z\d_-]{32,}\b)(?=[A-Za-z\d_-]*[A-Z])(?=[A-Za-z\d_-]*[a-z])(?=[A-Za-z\d_-]*\d)[A-Za-z\d_-]+\b/;
let config;
let output;
let select;
let written = 0;

function copyJson(value, limits, depth = 0) {
  const caps = limits.caps;
  if (++limits.nodes > caps.nodes || depth > caps.depth) throw unsafe;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value) && !Object.is(value, -0)) return value;
  if (typeof value === 'string') {
    limits.chars += value.length;
    if (value.length > caps.string || limits.chars > caps.chars ||
      (caps.scan && (secretText.test(value) || secretField.test(value) || opaque.test(value)))) throw unsafe;
    return value;
  }
  if (typeof value !== 'object' || types.isProxy(value)) throw unsafe;
  if (Array.isArray(value)) {
    if (value.length > caps.array || Reflect.ownKeys(value).length !== value.length + 1) throw unsafe;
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
  if (keys.length > caps.keys) throw unsafe;
  const copy = Object.create(null);
  for (const key of keys) {
    const descriptor = ownValue(value, key);
    if (typeof key !== 'string' || key.length > 128 || (caps.scan && (secretKey.test(key) || secretText.test(key))) ||
      !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) throw unsafe;
    copy[key] = copyJson(descriptor.value, limits, depth + 1);
  }
  return copy;
}

const snapshot = (value, caps = tight) => copyJson(value, { nodes: 0, chars: 0, caps });
const journal = (test, file, name, args, result, retained) =>
  JSON.stringify({ test, file, export: name, args, result, ...(retained?.length ? { retained } : {}) });

export function recordingOf() {
  if (config !== undefined) return config;
  const settings = process.env.SFX_FRONTEND_RECORD;
  if (!settings) return (config = null);
  if (statSync(settings).size > 64 * 1024) throw Error('Frontend recording config exceeds 64 KiB');
  const { tests, targets, output, evidence } = JSON.parse(readFileSync(settings, 'utf8'));
  if (!Array.isArray(tests) || !tests.length || tests.some(test => typeof test !== 'string' || !test) ||
    !targets || typeof targets !== 'object' || Array.isArray(targets) || typeof output !== 'string' || !output)
    throw Error('Frontend recording requires tests, targets and an output prefix');
  const entry = process.argv[1] && path.resolve(process.argv[1]);
  if (!entry || !tests.some(test => path.resolve(root, test) === entry))
    return (config = null);
  // Where a captured argument is written. The retained reference is read back from here, so the
  // folder must be one retained.mjs admits, and it must already exist.
  let keeping;
  if (evidence !== undefined) {
    if (typeof evidence !== 'string' || !/^docs\/[a-z0-9-]+\/evidence(?:\/[a-zA-Z0-9_-]+)*$/.test(evidence))
      throw Error('Frontend recording evidence must name docs/<slug>/evidence[/...]');
    const at = path.resolve(root, evidence);
    if (!statSync(at).isDirectory()) throw Error('Frontend recording evidence requires an existing directory');
    keeping = { at, as: evidence, written: new Set() };
  }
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
      // An argument too large to inline is named, not guessed: the position says which committed
      // evidence it must equal, and the recorder drops the call when it does not.
      let retained;
      if (options.retained !== undefined) {
        if (!options.retained || typeof options.retained !== 'object' || Array.isArray(options.retained))
          throw Error('Frontend recording retained inputs are given by argument position');
        retained = new Map();
        for (const [at, reference] of Object.entries(options.retained)) {
          const index = Number(at);
          if (!/^\d+$/.test(at) || !Number.isSafeInteger(index)) throw Error('Invalid retained argument position');
          if (callbacks.includes(index)) throw Error('A callback argument cannot be retained');
          if (!reference || typeof reference !== 'object' || Array.isArray(reference))
            throw Error('A retained input names a file and its keys');
          retained.set(index, reference);
        }
        if (!retained.size) throw Error('Frontend recording retained inputs cannot be empty');
      }
      // Capture writes a large argument into the evidence folder the config names, content-addressed,
      // and references it exactly as a pin does. The folder must already exist: committing runtime data
      // is the author's decision, not the recorder's.
      let capture;
      if (options.capture !== undefined) {
        if (!Array.isArray(options.capture) || !options.capture.length ||
          options.capture.some(i => !Number.isSafeInteger(i) || i < 0) ||
          new Set(options.capture).size !== options.capture.length) throw Error('Invalid capture positions');
        if (options.capture.some(i => callbacks.includes(i) || retained?.has(i))) throw Error('An argument is captured or named, not both');
        capture = new Set(options.capture);
      }
      selected.set(name, { args, callbacks, retained, capture });
    }
    if (!selected.size) throw Error('Frontend recording target requires an explicitly selected export');
    modules.set(file, { exports: selected, hasDefault: names.$default === true });
  }
  if (!modules.size) throw Error('Frontend recording requires an explicitly selected module');
  // A pin and a capture both exist for a value the inline caps turn away, so a row that carries one
  // has to survive the row budget as well. Raised for either, and for neither otherwise.
  if ([...modules.values()].some(m => [...m.exports.values()].some(e => e.retained || e.capture)))
    budget = { bytes: wideBytes, row: wideRow };
  if ([...modules.values()].some(m => [...m.exports.values()].some(e => e.capture)) && !keeping)
    throw Error('Capturing an argument requires an evidence folder');
  return (config = { test: path.relative(root, entry).split(path.sep).join('/'), prefix, targets: modules, keeping });
}

function save(line, prefix) {
  const bytes = Buffer.byteLength(line) + 1;
  if (bytes > budget.row || written + bytes > budget.bytes || seen.has(line)) return;
  if (output === undefined) {
    output = openSync(`${prefix}.${process.pid}.${threadId}.jsonl`, 'wx', 0o600);
    process.once('exit', () => closeSync(output));
  }
  writeFileSync(output, line + '\n');
  written += bytes;
  seen.add(line);
}

/** Write a captured argument into the evidence folder, content-addressed, and answer its reference.
 * An identical input is kept once. Nothing is overwritten: a digest names its own content. */
function capture(value, keeping) {
  const body = JSON.stringify(value);
  if (Buffer.byteLength(body) > mostCapture || keeping.written.size >= mostCaptures) throw unsafe;
  const digest = createHash('sha256').update(body).digest('hex');
  const as = keeping.as + '/' + digest + '.json';
  if (!keeping.written.has(digest)) {
    const at = path.join(keeping.at, digest + '.json');
    if (!existsSync(at)) writeFileSync(at, body + '\n', { flag: 'wx' });
    keeping.written.add(digest);
  }
  return { file: as, keys: [], hash: 'sha256:' + createHash('sha256').update(JSON.stringify(JSON.parse(body))).digest('hex') };
}

export function recordExport(file, name, fn) {
  if (typeof fn !== 'function') throw Error('Frontend recording requires a callable export');
  const config = recordingOf();
  const selected = config?.targets.get(file)?.exports.get(name);
  if (!selected) return fn;
  return new Proxy(fn, {
    apply(target, receiver, values) {
      let args, retained;
      if (seen.size < maxRows && written < budget.bytes) {
        try {
          if (selected.callbacks.length) {
            if (!selected.callbacks.every(i => typeof values[i] === 'function')) throw unsafe;
            args = snapshot(values.map((v, i) => selected.callbacks.includes(i) ? { $callback: i } : v));
          } else if (!selected.retained && !selected.capture) args = snapshot(values);
          else {
            // Each pinned argument is kept whole and checked against the evidence the config names.
            // A row is written only when every one of them is that evidence exactly.
            retained = [];
            args = [...values].map((value, i) => {
              if (selected.capture?.has(i)) {
                const kept = snapshot(value, fresh);
                retained.push({ ...capture(kept, config.keeping), captured: true });
                return kept;
              }
              const reference = selected.retained?.get(i);
              if (!reference) return snapshot(value);
              const kept = snapshot(value, whole);
              const evidence = (select ??= selection())(reference);
              if (JSON.stringify(kept) !== JSON.stringify(evidence.value)) throw unsafe;
              retained.push({ ...reference, hash: evidence.hash });
              return kept;
            });
            if (retained.length !== (selected.retained?.size ?? 0) + (selected.capture?.size ?? 0)) throw unsafe;
          }
          if (selected.args && !selected.args.has(JSON.stringify(args))) args = undefined;
        } catch { args = retained = undefined; /* Keep the original call even when its arguments cannot be kept. */ }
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
            save(JSON.stringify({ test: config.test, file, export: name, args, failure,
              ...(retained?.length ? { retained } : {}) }), config.prefix);
          }
        } catch { /* Never mask the caller's exception. */ }
        throw error;
      }
      if (args) {
        try {
          if (!selected.callbacks.length) save(journal(config.test, file, name, args, snapshot(result), retained), config.prefix);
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
