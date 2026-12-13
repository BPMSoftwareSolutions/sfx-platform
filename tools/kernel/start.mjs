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
    const error = new (ERRORS[e?.name] ?? Error)(e?.message ?? run.outcome);
    if (e?.code) /** @type {any} */ (error).code = e.code;
    throw error;
  }
  return run;
}

/**
 * @param {any} written the document's written module: its app, sources and original boundary
 * @param {string} url the address of the original module
 * @param {Parameters<typeof hostsOf>[0]} [bindings]
 */
export function startTool(written, url, bindings) {
  if (written.original?.kind !== 'tool') throw new Error('Not a written tool');
  const k = createKernel({ app: written.app, sources: written.sources, profiles: profilesOf(), hosts: hostsOf(bindings),
    contracts: contractsOf(), synchronous: !written.original.async, retainRuns: false });
  const port = written.original.call, given = { [written.original.given]: url };
  return written.original.async ? k.raise(port, given).then(r => settle(written, r)) : settle(written, k.raiseSync(port, given));
}
