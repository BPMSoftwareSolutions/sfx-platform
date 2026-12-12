// The circuit maintenance design's estate (docs/maintenance/design/workbench.json.gz, the design's own bundle() at the adopted revision),
// under Maintenance's own documents (W), as Maintenance's reads answer it: each circuit as its circuit read answers it, carrying the canonical
// feature spec the estate keeps for it (the design's data/features, read from its Gherkin by the engine's own reader, as the design's
// initial() and the shared dock's worldOfCircuits read it). Design reference for the tests only: neither client reads it.
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { W } from './js/data.js';
import { loadEngine } from './js/panels.js';
import { featureOfGherkin } from '../sej/js/feature.js';

export const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/workbench.json.gz', import.meta.url))).toString('utf8'));

/** A kept feature spec, from its Gherkin. @param {any} f */
const specOf = (f) => (typeof f === 'string' ? /** @type {any} */ (featureOfGherkin(f)).spec ?? null : f ?? null);
const circuits = Object.fromEntries(Object.entries(design.circuits).map(([k, c]) => {
  const feature = specOf(design.features?.[k]);
  return [k, feature ? { ...(/** @type {any} */ (c)), feature } : c];
}));

/** The platform's own documents over the design's estate: its circuits, each with its spec, models, run, review and MCP catalogue as read. */
export const D = { ...design, ...W, circuits, mcp: design.mcp, review: { ...design.review, checks: W['review-checks'] } };
await loadEngine(D);
