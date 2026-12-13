// @ts-check
/**
 * A written tool started on the node-tool profile: its start port raised on the address of its original module,
 * every host call resolved by this profile's providers. A failure outcome is thrown as the original threw it: the
 * same error class, message and code. A run the kernel could not finish (a refused expression, a request or answer
 * outside its contract) is thrown as a fault naming its source and step; the original has no such end.
 *
 *   import { startTool } from './start.mjs';
 *   await startTool(document.written, originalUrl);
 */
import { AssertionError } from 'node:assert';
import { createKernel } from '../../live-circuit/circuit/kernel/js/kernel.js';
import { contractsOf, hostsOf, profilesOf } from './hosts.mjs';
import './operators.mjs';

/** @type {Record<string, ErrorConstructor>} */
const ERRORS = { Error, TypeError, RangeError };

/** @param {any} written @param {any} r */
function settle(written, r) {
  const { run } = r;
  if (!run || run.caught || run.outcome === null) {
    const caught = run?.caught;
    throw new Error(`${written.app.ports[written.original.call].source} did not finish` +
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
