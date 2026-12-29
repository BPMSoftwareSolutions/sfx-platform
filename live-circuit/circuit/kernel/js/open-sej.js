// @ts-check
// A module that stands as SEJ, opened on the frontend kernel. Its circuits run here, and the files they call are the ones the page loads.
import { wholeOf } from './contract.js';
import { controllerFactory } from './controller.js';
import { createKernel } from './kernel.js';

const root = new URL('../../', import.meta.url).href;

/** What the module exports. @param {string} file its SEJ, from the client's root @returns {Promise<any>} */
export async function openSej(file) {
  const read = async (/** @type {string} */ name) => (await import(root + name, { with: { type: 'json' } })).default, page = await read(file);
  const doc = page.parts ? wholeOf(page, await Promise.all(page.parts.map(read))) : page, { app, original, sources, controller } = doc.module;
  if (controller) {
    const paths = [...new Set(controller.bindings.map((/** @type {any} */ b) => b.path))];
    const modules = new Map(await Promise.all(paths.map(async path => /** @type {[string, any]} */ ([path, await import(root + path)]))));
    return controllerFactory(doc.module, { ...doc, modules, window, url: root + file })();
  }
  // A circuit compiled from its feature works its answer out by its own rules. It is asked with its input, in the order the feature gives it. One
  // that calls providers is given what answers each, by name, after its input: they answer for the page as it stands at that call.
  const kernelOf = (/** @type {Record<string, any>} */ hosts) => createKernel({ app, sources, profiles: hosts, hosts, synchronous: true, retainRuns: false });
  const calls = Object.values(sources).some((/** @type {any} */ s) => s.steps.some((/** @type {any} */ x) => x.provider)), alone = kernelOf({});
  return Object.fromEntries(Object.entries(original.out).map(([name, port]) => [name, (/** @type {any[]} */ ...args) => {
    const { params } = original.construct.find((/** @type {any} */ c) => c.port === port);
    const { run } = (calls ? kernelOf(args[params.length] ?? {}) : alone).raiseSync(port, Object.fromEntries(params.map((/** @type {any} */ p, /** @type {number} */ i) => [p.name, args[i]])));
    // An outcome the feature calls a failure is still its answer. Only a run that reached none has failed.
    if (run.caught || !run.outcome) throw Error(`${name}: ${JSON.stringify(run.caught ?? run.outcome)}`);
    return run.result;
  }]));
}
