// @ts-check
// For the tests and the capture tool only, never served (web-assets.mjs lists what Maintenance serves): the circuit maintenance design's
// estate under Maintenance's own documents (W), as Maintenance's reads answer it. Each circuit is as its circuit read answers it, carrying the
// canonical feature spec the estate keeps for it (the design's data/features, read from its Gherkin by the engine's own reader, as the
// design's initial() and the shared dock's worldOfCircuits read it), and each emblem as the circuit read resolves it (js/circuit-of.js): the
// console's picture of that subject (console/registry.json emblems), or none where the console keeps none. It takes the design's bundle and
// the console's emblems as read, so a test reads them from docs/maintenance/design/workbench.json.gz and the console's registry (design.mjs)
// and the capture tool hands them to the page it shoots (capture.js).
import { W } from './js/data.js';
import { loadEngine } from './js/panels.js';
import { featureOfGherkin } from '../sej/js/feature.js';

/** A kept feature spec, from its Gherkin. @param {any} f */
const specOf = (f) => (typeof f === 'string' ? /** @type {any} */ (featureOfGherkin(f)).spec ?? null : f ?? null);

/**
 * The platform's own documents over the design's estate: its circuits, each with its spec and its emblems, models, run, review and MCP catalogue
 * as read. @param {any} design @param {Record<string, string>} emblems the console's, by subject ID
 */
export async function designEstate(design, emblems) {
  /** An emblem as the circuit read resolves it. @param {any} e */
  const emblem = (e) => { const k = typeof e === 'string' ? e : e?.id; return k && emblems[k] ? { id: k, href: emblems[k] } : null; };
  const circuits = Object.fromEntries(Object.entries(design.circuits).map(([k, c0]) => {
    const c = /** @type {any} */ (c0), feature = specOf(design.features?.[k]);
    return [k, { ...c, ...(feature ? { feature } : {}), emblem: emblem(c.emblem), providers: (c.providers ?? []).map((/** @type {any} */ pr) => ({ ...pr, emblem: emblem(pr.emblem) })) }];
  }));
  const D = { ...design, ...W, circuits, mcp: design.mcp, review: { ...design.review, checks: W['review-checks'] } };
  await loadEngine(D);
  return D;
}
