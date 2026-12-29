// @ts-check
// A module that stands as SEJ, opened on the frontend kernel. Its circuits run here, and the files they call are the ones the page loads.
import { controllerFactory } from './controller.js';
import { createKernel } from './kernel.js';

const root = new URL('../../', import.meta.url).href;

/** What the module exports. @param {string} file its SEJ, from the client's root @returns {Promise<any>} */
export async function openSej(file) {
  const { default: doc } = await import(root + file, { with: { type: 'json' } }), { app, original, sources, controller } = doc.module;
  if (controller) {
    const paths = [...new Set(controller.bindings.map((/** @type {any} */ b) => b.path))];
    const modules = new Map(await Promise.all(paths.map(async path => /** @type {[string, any]} */ ([path, await import(root + path)]))));
    return controllerFactory(doc.module, { ...doc, modules, window, url: root + file })();
  }
  // A circuit compiled from its feature works its answer out and calls nothing. It is asked with its input, in the order the feature gives it.
  const kernel = createKernel({ app, sources, profiles: {}, hosts: {}, synchronous: true, retainRuns: false });
  return Object.fromEntries(Object.entries(original.out).map(([name, port]) => [name, (/** @type {any[]} */ ...args) => {
    const { params } = original.construct.find((/** @type {any} */ c) => c.port === port);
    const { run, failed } = kernel.raiseSync(port, Object.fromEntries(params.map((/** @type {any} */ p, /** @type {number} */ i) => [p.name, args[i]])));
    if (failed || run.caught || !run.outcome) throw Error(`${name}: ${JSON.stringify(run.caught ?? run.outcome)}`);
    return run.result;
  }]));
}
