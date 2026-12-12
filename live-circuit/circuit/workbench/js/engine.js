// @ts-check
// The page's data as the shared SEJ engine (sej/js) reads it. Its own module, for the engine's data (sej/js/data.js) reads Maintenance's
// registry (js/data.js), so neither can hold it.
import { J } from '../../sej/js/data.js';
/** The page's data as the shared engine reads it, once per page's data. @type {WeakMap<any, any>} */
const engines = new WeakMap();
/**
 * The page's data with the engine's own beside it (sej/data: the recipes, how a circuit is drawn from SEJ, its fixtures' words, the kernels'
 * operators over Maintenance's kernel document), for every call into the shared engine (sej/js). Everything else is read through to the page's
 * data as it stands, so what the page reads after (a circuit, the review, the models) is the engine's too. @param {any} D
 */
export const engineOf = (D) => {
  if (!engines.has(D)) engines.set(D, Object.create(D, { repairs: { value: J.repairs, enumerable: true }, sej: { value: J.sej, enumerable: true }, kernel: { get: () => ({ ...D.kernel, sej: J.operators.sej }), enumerable: true } }));
  return engines.get(D);
};
