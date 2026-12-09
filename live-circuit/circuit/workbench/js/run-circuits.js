// @ts-check
/**
 * One run on its circuits, for a page that shows a run where it is told, as Maintenance's In the estate draws it (js/estate.js drawEstate):
 * every capability the run reached a chip holding its scenario circuit, in the order the run first reached it, with an arrow for each
 * invocation, each lit by what the run did. The coding agent opens it under a turn, in the conversation. Reads only, through the reads the
 * API host publishes and Maintenance already makes (js/reads.js runRead and circuitRead): it admits nothing and writes nothing.
 *
 *   runCircuits(read, runId, W, { emblems, catalogue, drawn, events, working, cache, wait }) → { svg, w, h, short, reached, unread, reading } | null
 *     read       the body a /workspace read answers, or a throw that carries its status (reads.js `paced` paces it)
 *     W          Maintenance's documents (js/data.js W): the engine's kinds, look and words
 *     emblems    the console's emblems by capability (console/registry.json `emblems`)
 *     catalogue  the capability IDs the catalogue lists, or null where it was not read
 *     drawn      called with each drawing: once the run is read, every chip not read yet, then again as each circuit is read
 *     events     the run's events so far, as its live stream sent them, for a run that still works: its kept events cannot be read
 *                until it ends. Without them, the run's kept events are read (runRead)
 *     working    whether the run still works (the default with events): false for a stream followed to the run's exit, whole
 *     cache      what one run's drawings share (circuitCache()): each circuit and graph read once, however often the run is drawn again
 *     wait       whether to wait for every circuit before answering (the default); without, it answers at once and draws as each arrives
 *   Null while the run has reached no capability yet. A circuit whose reads were refused is drawn empty and said not read, never as how
 *   the run matched it (estate.js).
 */
import { runRead, circuitRead } from './reads.js';
import { capabilitiesOf, recordsOf, timelineOf } from '../../experience-timeline.js';
import { inlineGraph, graphsRead } from '../../observe-panel.js';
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

/** What one run's drawings share: each circuit read (a promise, then the circuit), each graph read. */
export const circuitCache = () => ({ asked: /** @type {Map<string, Promise<void>>} */ (new Map()), circuits: /** @type {Record<string, any>} */ ({}),
  unread: /** @type {string[]} */ ([]), graphs: /** @type {Map<string, any>} */ (new Map()), graphAsked: /** @type {Set<string>} */ (new Set()) });

/**
 * The run built from the events its live stream sent so far, each graph marker read once (as reads.js runRead reads them).
 * @param {(path: string) => Promise<any>} read @param {string} runId @param {any[]} events @param {ReturnType<typeof circuitCache>} cache
 * @param {boolean} working
 */
async function liveRead(read, runId, events, cache, working) {
  const at = `/workspace/runs/${encodeURIComponent(runId)}`;
  for (const e of events) {
    const marker = e?.kind === 'graph.captured' && !inlineGraph(e) ? e.payload?.rootExecutionId : null;
    if (!marker || cache.graphs.has(marker) || cache.graphAsked.has(marker)) continue;
    cache.graphAsked.add(marker);
    // A graph the host could not answer yet is asked for again at the next drawing; one it refuses (409) is drawn without.
    try { for (const [root, g] of graphsRead(await read(`${at}/graph?rootExecutionId=${encodeURIComponent(marker)}`))) if (!cache.graphs.has(root)) cache.graphs.set(root, g); }
    catch (x) { if (/** @type {any} */ (x).status !== 409) cache.graphAsked.delete(marker); }
  }
  return { run: { state: working ? 'running' : 'completed' }, built: timelineOf(recordsOf(events.filter((e) => e && typeof e === 'object' && Number.isFinite(e.cursor)), cache.graphs)) };
}

/**
 * @param {(path: string) => Promise<any>} read @param {string} runId @param {any} W
 * @param {{ emblems?: Record<string, any>, catalogue?: string[] | null, drawn?: (d: any) => void, events?: any[] | null, working?: boolean, cache?: ReturnType<typeof circuitCache>, wait?: boolean }} [o]
 */
export async function runCircuits(read, runId, W, { emblems = {}, catalogue = null, drawn = () => {}, events = null, working = !!events, cache = circuitCache(), wait = true } = {}) {
  const r = events ? await liveRead(read, runId, events, cache, working) : await runRead(read, runId);
  const built = /** @type {any} */ (r.built);
  if (!built || built.refused) {
    if (events) return null;
    throw Object.assign(new Error(`run ${runId.slice(0, 8)} could not be built from its records`), { status: 422 });
  }
  const T = built.timeline, seen = new Set();
  const reached = capabilitiesOf(built).filter((/** @type {any} */ c) => !seen.has(c.capability) && seen.add(c.capability));
  if (!reached.length) { if (events) return null; throw Object.assign(new Error(`run ${runId.slice(0, 8)} reached no capability`), { status: 422 }); }
  const run = runOf(T, { file: `GET /sfx/v1/runs/${runId}/events`, through: 'live-circuit/circuit/experience-timeline.js', state: String(r.run?.state ?? 'completed') });
  // The run lit by every circuit read so far; a chip whose circuit is still being read says it is not read yet.
  const draw = () => {
    const circuits = Object.fromEntries(reached.filter((c) => cache.circuits[c.capability]).map((c) => [c.capability, cache.circuits[c.capability]]));
    const result = resultOf(T, Object.fromEntries(Object.entries(circuits).filter(([, c]) => !c.unread?.['/'])), { working });
    const D = { ...W, scenes: {}, review: null, circuits, models: { providers: [], roles: [] }, run, result };
    const d = drawEstate({ E: { circuits, roles: [] }, history: { estate: result } }, D);
    const out = { svg: d.svg, w: d.w, h: d.h, short: run.short, reached: reached.map((/** @type {any} */ c) => c.capability),
      unread: cache.unread.filter((id) => seen.has(id)), reading: reached.filter((c) => !cache.circuits[c.capability]).length };
    drawn(out);
    return out;
  };
  const first = draw();
  // The run's circuits not asked for yet, in the run's order, each read once however often the run is drawn: the page's read paces them.
  const asks = reached.map((c) => {
    if (!cache.asked.has(c.capability)) cache.asked.set(c.capability, circuitRead(read, c, built.run).catch(() => null).then((doc) => {
      if (doc) cache.circuits[c.capability] = circuitOf(doc, { catalogue, emblems, checks: W['review-checks'] });
      else { cache.circuits[c.capability] = unreadOf(c.capability, c.namespace ?? ''); cache.unread.push(c.capability); }
    }));
    return /** @type {Promise<void>} */ (cache.asked.get(c.capability)).then(() => { if (wait) draw(); });
  });
  if (!wait) return first;
  await Promise.all(asks);
  return draw();
}
