// @ts-check
// A module that stands as SEJ, opened on the frontend kernel. Its circuits run here, and the files they call are the ones the page loads.
import { wholeOf } from './contract.js';
import { controllerFactory } from './controller.js';
import { createKernel } from './kernel.js';

const root = new URL('../../', import.meta.url).href;

/** A run as a feature's case takes it: its input, what answered each step, its outcome and its result. @param {any} given @param {any} run */
const ranOf = (given, run) => structuredClone({ given, answers: run.steps.filter((/** @type {any} */ s) => s.kind === 'call').map((/** @type {any} */ s) => ({ step: s.name, answer: s.each ? s.calls.map((/** @type {any} */ c) => c.answer) : s.calls[0]?.answer ?? null })), outcome: run.outcome, result: run.result });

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
  // that calls providers is given what answers each, by name, after its input: they answer for the page as it stands at that call. A circuit
  // written as async waits for each answer. Any other answers at once.
  const kernelOf = (/** @type {Record<string, any>} */ hosts) => createKernel({ app, sources, profiles: hosts, hosts, synchronous: !original.async, retainRuns: false });
  const calls = Object.values(sources).some((/** @type {any} */ s) => s.steps.some((/** @type {any} */ x) => x.provider)), alone = kernelOf({});
  return Object.fromEntries(Object.entries(original.out).map(([name, port]) => {
    const { params } = original.construct.find((/** @type {any} */ c) => c.port === port);
    // An outcome the feature calls a failure is still its answer. Only a run that reached none has failed.
    const answered = (/** @type {any} */ { run }) => { if (run.caught || !run.outcome) throw Error(`${name}: ${JSON.stringify(run.caught ?? run.outcome)}`); return run.result; };
    return [name, (/** @type {any[]} */ ...args) => {
      const kernel = calls ? kernelOf(args[params.length] ?? {}) : alone, asked = Object.fromEntries(params.map((/** @type {any} */ p, /** @type {number} */ i) => [p.name, args[i]]));
      // Someone keeping a case is told what this run was given and answered, and how it ended. Nobody is, unless they asked.
      const page = /** @type {any} */ (globalThis), n = page.sejAsks?.(file), told = (/** @type {any} */ said) => { page.sejRan?.({ file, n, ran: ranOf(asked, said.run) }); return answered(said); };
      return original.async ? kernel.raise(port, asked).then(told) : told(kernel.raiseSync(port, asked));
    }];
  }));
}
