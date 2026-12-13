// @ts-check
/**
 * A written tool started on the node-tool profile: its start port raised on the address of its original module,
 * every host call resolved by this profile's providers. A failure outcome is thrown as the original threw it: the
 * same error class, message and code. A run the kernel could not finish (a refused expression, a request or answer
 * outside its contract) is thrown as a fault naming its source and step; the original has no such end.
 *
 *   import { startTool } from './start.mjs';
 *   await startTool(document.written, originalUrl);
 *
 * A written library gives each export as the original gave it: a function calls its port with its arguments as one
 * JSON document and answers its value, or throws as the original threw; a value is its port's answer.
 *
 *   const library = startLibrary(document.written);
 */
import { AssertionError } from 'node:assert';
import { createKernel } from '../../live-circuit/circuit/kernel/js/kernel.js';
import { contractsOf, hostsOf, profilesOf } from './hosts.mjs';
import './operators.mjs';

/** @type {Record<string, ErrorConstructor>} */
const ERRORS = { Error, TypeError, RangeError, SyntaxError };

/** @param {any} written @param {any} r @param {string} [port] */
function settle(written, r, port = written.original.call) {
  const { run } = r;
  if (!run || run.caught || run.outcome === null) {
    const caught = run?.caught;
    throw new Error(`${written.app.ports[port].source} did not finish` +
      (caught ? ` at ${caught.step} (${caught.side}): ${(caught.errors ?? []).map((/** @type {any} */ e) => e.message).join('; ')}` : ''));
  }
  if (r.failed) {
    const e = run.result?.error;
    const error = e?.name === 'AssertionError' ? new AssertionError({ message: e.message })
      : new (ERRORS[e?.name] ?? Error)(e?.message ?? run.outcome);
    if (e?.code) /** @type {any} */ (error).code = e.code;
    throw error;
  }
  return run;
}

/**
 * @param {any} written the document's written module: its app, sources and original boundary
 * @param {string} url the address of the original module
 * @param {Parameters<typeof hostsOf>[0]} [bindings]
 * @param {{ runs?: any[] }} [keep] an array that receives the kernel's runs, with every call's request and answer
 */
export function startTool(written, url, bindings, keep = {}) {
  if (written.original?.kind !== 'tool') throw new Error('Not a written tool');
  /** @type {number | undefined} */
  let exiting;
  const k = createKernel({ app: written.app, sources: written.sources, profiles: profilesOf(),
    hosts: hostsOf({ ...bindings, exit: code => { exiting = code; } }),
    contracts: contractsOf(), synchronous: !written.original.async, retainRuns: !!keep.runs });
  const port = written.original.call, given = { [written.original.given]: url };
  // process.exit ends the run at its exit outcome; the process then exits with its code, as the original did.
  const kept = (/** @type {any} */ r) => { keep.runs?.push(...k.runs); if (exiting !== undefined) process.exit(exiting); return r; };
  if (written.original.async) return k.raise(port, given).then(kept, e => { kept(null); throw e; }).then(r => settle(written, r));
  return settle(written, kept(k.raiseSync(port, given)));
}

/**
 * A date the written library made, held as { $date: time } (an invalid date's NaN held as null), given back as the Date
 * it is; every other value as it is.
 * @param {any} v @returns {any}
 */
const dated = v => Array.isArray(v) ? v.map(dated)
  : v === null || typeof v !== 'object' ? v
  : Object.keys(v).length === 1 && Object.hasOwn(v, '$date') ? new Date(v.$date ?? NaN)
  : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dated(x)]));

/**
 * @param {any} written the document's written module: a library's app, sources and exports
 * @param {{ runs?: any[], url?: string }} [keep] original module address and optional record of kernel runs
 */
export function startLibrary(written, keep = {}) {
  if (written.original?.kind !== 'library') throw new Error('Not a written library');
  const k = createKernel({ app: written.app, sources: written.sources, profiles: profilesOf(), hosts: hostsOf({}),
    contracts: contractsOf(), synchronous: true, retainRuns: !!keep.runs });
  /** @type {Record<string, any>} */
  const library = Object.create(null);
  const init = written.original.initialize;
  if (init && !keep.url) throw new Error('A library initializer requires its original module URL');
  /** @param {string} port @param {Record<string, any>} data */
  const run = (port, data) => {
    const result = k.raiseSync(port, data);
    keep.runs?.push(...k.runs.splice(0));
    return settle(written, result, port).result.value;
  };
  const bindings = init && run(init.port, { [init.url]: keep.url });
  for (const [name, port] of Object.entries(/** @type {Record<string, string>} */ (written.original.out))) {
    const entry = written.original.construct.find((/** @type {any} */ e) => e.port === port);
    const call = (/** @type {any[]} */ ...args) => {
      /** @type {Record<string, any>} */
      const data = Object.create(null);
      entry.params.forEach((/** @type {any} */ p, /** @type {number} */ i) => { data[p.name] = args[i] === undefined ? null : args[i]; });
      if (init) {
        data[init.url] = keep.url;
        data[init.bindings] = bindings;
      }
      const made = run(port, data), value = written.original.dates ? dated(made) : made;
      // Restore only the pattern columns declared by the writer. The
      // initializer's JSON stays unchanged for subsequent calls and replay.
      const keys = init?.patterns[port];
      if (!keys) return value;
      const rows = structuredClone(value);
      for (const row of rows) for (const key of keys) {
        const { source, flags } = row[key];
        row[key] = new RegExp(source, flags);
      }
      return rows;
    };
    library[name] = entry.type === 'value' ? call() : call;
  }
  return library;
}
