// @ts-check
/**
 * One run on its circuits, for a page that shows a run where it is told, as Maintenance's In the estate draws it (js/estate.js drawEstate):
 * every capability the run reached a chip holding its scenario circuit, in the order the run first reached it, with an arrow for each
 * invocation, each lit by what the run did. The coding agent opens it under a turn, in the conversation. Reads only, through the reads the
 * API host publishes and Maintenance already makes (js/reads.js runRead and circuitRead): it admits nothing and writes nothing.
 *
 *   runCircuits(read, runId, W, { emblems, catalogue, drawn }) → { svg, w, h, short, reached, unread, reading }
 *     read       the body a /workspace read answers, or a throw that carries its status (reads.js `paced` paces it)
 *     W          Maintenance's documents (js/data.js W): the engine's kinds, look and words
 *     emblems    the console's emblems by capability (console/registry.json `emblems`)
 *     catalogue  the capability IDs the catalogue lists, or null where it was not read
 *     drawn      called with each drawing: once the run is read, every chip not read yet, then again as each circuit is read
 *   A circuit whose reads were refused is drawn empty and said not read, never as how the run matched it (estate.js).
 */
import { runRead, circuitRead } from './reads.js';
import { capabilitiesOf } from '../../experience-timeline.js';
import { circuitOf } from './circuit-of.js';
import { runOf, resultOf } from './run-of.js';
import { drawEstate } from './estate.js';

/** The circuit a capability whose reads were refused draws: empty, every check held back (as Maintenance's page draws one). @param {string} id @param {string} namespace */
const unreadOf = (id, namespace) => ({
  $schema: 'contracts/circuit.schema.json', id, name: id, namespace,
  source: { file: `GET /sfx/v1/circuits/${id}/details`, read: new Date().toISOString(), model: null, definition: null, authority: { id: null, version: null, digest: null } },
  emblem: null, words: { actor: null, intent: null, outcome: null, promise: null, columns: 'definition-only' }, label: null,
  identity: { family: id, siblings: null, callers: null, product: true, domain: null, proposed: null, disposition: null }, experience: null,
  given: { contract: null, fields: [] }, event: { id: null, state: null }, providers: [], slots: [], operations: [], then: { contract: null, variants: [], named: [] },
  unread: { '/': 'details-unavailable' },
});

/**
 * @param {(path: string) => Promise<any>} read @param {string} runId @param {any} W
 * @param {{ emblems?: Record<string, any>, catalogue?: string[] | null }} [o]
 */
export async function runCircuits(read, runId, W, { emblems = {}, catalogue = null, drawn = () => {} } = {}) {
  const r = await runRead(read, runId);
  const built = r.built;
  if (!built || built.refused) throw Object.assign(new Error(`run ${runId.slice(0, 8)} could not be built from its records`), { status: 422 });
  const T = built.timeline, seen = new Set();
  const reached = capabilitiesOf(built).filter((/** @type {any} */ c) => !seen.has(c.capability) && seen.add(c.capability));
  /** @type {Record<string, any>} */
  const circuits = {};
  const unread = /** @type {string[]} */ ([]);
  const run = runOf(T, { file: `GET /sfx/v1/runs/${runId}/events`, through: 'live-circuit/circuit/experience-timeline.js', state: String(r.run?.state ?? 'completed') });
  // The run lit by every circuit read so far; a chip whose circuit is still being read says it is not read yet.
  const draw = () => {
    const result = resultOf(T, Object.fromEntries(Object.entries(circuits).filter(([, c]) => !c.unread?.['/'])));
    const D = { ...W, scenes: {}, review: null, circuits, models: { providers: [], roles: [] }, run, result };
    const d = drawEstate({ E: { circuits: { ...circuits }, roles: [] }, history: { estate: result } }, D);
    const out = { svg: d.svg, w: d.w, h: d.h, short: run.short, reached: reached.map((/** @type {any} */ c) => c.capability), unread: [...unread], reading: reached.length - Object.keys(circuits).length };
    drawn(out);
    return out;
  };
  draw();
  // The run's circuits in the run's order, two at a time at most: the API host answers on two kernels.
  const left = [...reached];
  const one = async () => {
    for (let c = left.shift(); c; c = left.shift()) {
      const doc = await circuitRead(read, c, built.run).catch(() => null);
      if (doc) circuits[c.capability] = circuitOf(doc, { catalogue, emblems, checks: W['review-checks'] });
      else { circuits[c.capability] = unreadOf(c.capability, c.namespace ?? ''); unread.push(c.capability); }
      draw();
    }
  };
  await Promise.all([one(), one()]);
  return draw();
}
