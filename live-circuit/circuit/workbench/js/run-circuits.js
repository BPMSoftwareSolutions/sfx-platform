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
 *   the run matched it (estate.js). A capability the estate's reads do not list (404), one of the API catalogue's, is drawn from the run
 *   that carries it (api-catalogue/js/run-circuit-of.js carriedCircuitOf) once the estate confirms the miss (reads.js unlistedRead), as
 *   the API catalogue draws its own: never another refusal.
 */
import { runRead, circuitRead, unlistedRead, outputRead } from './reads.js';
import { outcomeReceipt } from '../../sej/js/estate-fixtures.js';
import { runExecutions } from '../../nested-execution.js';
import { capabilitiesOf, recordsOf, timelineOf } from '../../experience-timeline.js';
import { inlineGraph, graphsRead } from '../../observe-panel.js';
import { circuitOf } from './circuit-of.js';
import { executionGraph } from '../../nested-execution.js';
import { ranScenarios } from '../../experience-derive.js';
import { runOf, resultOf } from './run-of.js';
import { drawEstate } from './estate.js';
import { carriedCircuitOf } from '../../api-catalogue/js/run-circuit-of.js';

// A busy response can otherwise leave an entire live turn empty. Retry only a GET,
// once, through the same paced reader. A second refusal remains visible.
/** @param {(path:string)=>Promise<any>} read @param {string} path */
async function projectionRead(read, path) {
  try { return await read(path); }
  catch (error) {
    const failure = /** @type {any} */ (error);
    if (failure.status !== 503 || failure.code !== 'REQUEST_KERNEL_BUSY') throw error;
    await new Promise(resolve => setTimeout(resolve, 1500));
    return read(path);
  }
}

/** @param {(path:string)=>Promise<any>} read @param {any} selection @param {any} run @param {string} stamp @param {any} [initial] */
function projectionReader(read, selection, run, stamp, initial) {
  const { capability, namespace, scenario, roots } = selection;
  const addresses = [...new Set(roots.flatMap((/** @type {string} */ root) =>
    (executionGraph(run, capability, root)?.cells ?? []).filter((/** @type {any} */ c) => c.altitude === 'scenario')
      .map((/** @type {any} */ c) => c.semanticAddress).filter(Boolean)))];
  const base = '/workspace/circuits/' + encodeURIComponent(capability);
  const query = new URLSearchParams({ ...(namespace && { namespaceId: namespace }), ...(scenario && { scenarioId: scenario }),
    addresses: JSON.stringify(addresses) });
  /** @type {Promise<any> | undefined} */
  let bundle = initial ? Promise.resolve(initial) : undefined;
  const checked = (/** @type {any} */ answer) => {
    if (answer.stamp !== stamp) throw Object.assign(new Error('CIRCUIT_PROJECTION_CHANGED'), { status: 409, drawing: answer.scenarios && answer.details ? answer : null });
    return answer;
  };
  return async (/** @type {string} */ path) => {
    if (query.get('addresses').length > 4000) return read(path);
    try {
      if (path.includes('/details')) {
        const drawing = await bundle;
        if (drawing?.details) return drawing.details;
        const ns = drawing?.scenarios[0].namespaceId ?? namespace;
        return checked(await projectionRead(read, base + '/kept-details' + (ns ? '?' + new URLSearchParams({ namespaceId: ns }) : ''))).details;
      }
      const drawing = await (bundle ??= projectionRead(read, base + '/drawing?' + query).then(checked));
      const id = new URL(path, 'https://workspace.invalid').searchParams.get('scenarioId');
      const deck = id ? drawing.scenarios.find((/** @type {any} */ d) => d.scenarioId === id) : drawing.scenarios[0];
      if (!deck) throw new Error('CIRCUIT_SCENARIO_MISSING');
      return deck;
    } catch (error) {
      if ([404, 501].includes(/** @type {any} */ (error).status)) return read(path);
      throw error;
    }
  };
}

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
export const circuitCache = () => ({
  version: /** @type {Promise<string | null> | null} */ (null), refresh: () => {}, timer: /** @type {ReturnType<typeof setTimeout> | null} */ (null), pending: new Set(), refused: new Map(), selections: new Map(), bodies: new Map(),
  /** The outcome each return established, by its execution, and the run's answer where one is needed to tell. */
  reached: /** @type {Map<string, string>} */ (new Map()), answer: /** @type {Promise<any> | undefined} */ (undefined), answered: /** @type {any} */ (undefined),
  asked: /** @type {Map<string, Promise<void>>} */ (new Map()), circuits: /** @type {Record<string, any>} */ ({}),
  unread: /** @type {string[]} */ ([]), graphs: /** @type {Map<string, any>} */ (new Map()), graphAsked: /** @type {Set<string>} */ (new Set()),
  /** The capabilities the estate's reads do not list (they answered 404): each drawn from the run that carries it. */
  unlisted: /** @type {Set<string>} */ (new Set()) });

/**
 * The run built from the events its live stream sent so far, each graph marker read once (as reads.js runRead reads them).
 * @param {(path: string) => Promise<any>} read @param {string} runId @param {any[]} events @param {ReturnType<typeof circuitCache>} cache
 * @param {boolean} working @param {Map<string, any>} [captured] @param {any} [admission]
 */
async function liveRead(read, runId, events, cache, working, captured, admission) {
  const at = `/workspace/runs/${encodeURIComponent(runId)}`;
  for (const e of events) {
    const marker = e?.kind === 'graph.captured' && !inlineGraph(e) ? e.payload?.rootExecutionId : null;
    if (!marker || cache.graphs.has(marker) || cache.graphAsked.has(marker)) continue;
    cache.graphAsked.add(marker);
    // A graph the host could not answer yet is asked for again at the next drawing; one it refuses (409) is drawn without.
    try { for (const [root, g] of graphsRead(await read(`${at}/graph?rootExecutionId=${encodeURIComponent(marker)}`))) if (!cache.graphs.has(root)) cache.graphs.set(root, g); }
    catch (x) { if (/** @type {any} */ (x).status !== 409) cache.graphAsked.delete(marker); }
  }
  const capability = events[0]?.payload?.capability?.subject;
  const entry = admission ? { capability:admission.capabilityId, key:admission.rootExecutionId } :
    captured?.get(capability) ? { capability, key: 'execution:graph:' + capability } : null;
  // @capability:view-project-file.v1 @scenario:watch-transform @scenario:debug-prior-run
  // A step can call one provider again and again under one root. Once the run has captured a graph, it is then read as its admission names it,
  // as a kept run is (reads.js runRead).
  const begun = events.some((e) => e?.kind === 'execution-graph-captured.v1' || e?.kind === 'graph.captured');
  return { run: { state: working ? 'running' : 'completed' }, built: timelineOf(recordsOf(events.filter((e) => e && typeof e === 'object' && Number.isFinite(e.cursor)), cache.graphs),
    { entry, admitted: begun ? capability : null }) };
}

/**
 * @param {(path: string) => Promise<any>} read @param {string} runId @param {any} W
 * @param {{ emblems?: Record<string, any>, catalogue?: string[] | null, drawn?: (d: any) => void, events?: any[] | null, working?: boolean, cache?: ReturnType<typeof circuitCache>, project?: boolean, explore?: string, shared?: ReturnType<typeof import('./reads.js').declarationReads> | null, wait?: boolean, captured?: Map<string, any>, entryRoot?: string, focusRoot?: string, individual?: boolean, provisional?: {id:string,circuit:any}|null }} [o]
 */
export async function runCircuits(read, runId, W, { emblems = {}, catalogue = null, drawn = () => {}, events = null, working = !!events, cache = circuitCache(), shared = null, project = false, explore = '', wait = true, captured, entryRoot, focusRoot, individual = false, provisional } = {}) {
  // Keep the full evidence for graph and caller identity, but walk only the
  // selected admission's descendants. Never default a missing child to its parent.
  const admissions = entryRoot && events ? events.filter(e => e.kind === 'nested-capability-invocation.v1' &&
    e.payload?.kind === 'admission' && e.payload.rootExecutionId === entryRoot) : [];
  const admission = admissions[0]?.payload;
  if (entryRoot && (admissions.length > 1 || (!admission && events?.find(e =>
    e.kind === 'execution-graph-captured.v1')?.payload?.rootExecutionId !== entryRoot))) return null;
  const r = events ? await liveRead(read, runId, events, cache, working, captured, admission) : await runRead(read, runId);
  const built = /** @type {any} */ (r.built);
  if (!built || built.refused) {
    if (events) return null;
    throw Object.assign(new Error(`run ${runId.slice(0, 8)} could not be built from its records`), { status: 422 });
  }
  const digests = new Map();
  for (const event of events ?? ('records' in r ? r.records.map((/** @type {any} */ record) => record.apiEvent) : [])) {
    const p = event?.payload;
    if (p?.canonicalGraphDigest) digests.set(p.rootExecutionId, p.canonicalGraphDigest);
  }
  const T = built.timeline, seen = new Set();
  const reached = capabilitiesOf(built).filter((/** @type {any} */ c) => !seen.has(c.capability) && seen.add(c.capability));
  if (admission && reached[0]) Object.assign(reached[0],{namespace:admission.namespaceId,scenario:admission.scenarioId});
  if (!reached.length) { if (events) return null; throw Object.assign(new Error(`run ${runId.slice(0, 8)} reached no capability`), { status: 422 }); }
  const run = runOf(T, { file: `GET /sfx/v1/runs/${runId}/events`, through: 'live-circuit/circuit/experience-timeline.js', state: String(r.run?.state ?? 'completed') });
  // A chip can represent repeated calls. Link the execution whose outcome the chip displays.
  const calls = explore ? new Map(runExecutions(built.run, built.entry).map(x => [x.key, x.invocation])) : null;
  const explorerLink = (/** @type {any} */ execution) => {
    const root = built.roots.get(execution.key), child = execution.parent != null || !!admission;
    if (child && !root) return null;
    const fact = calls?.get(root) ?? (root === entryRoot ? admission : null);
    const namespace = fact?.namespaceId ?? (child ? null : r.run?.capability?.namespace);
    const query = new URLSearchParams({ run: runId, capability: execution.cap });
    if (namespace) query.set('namespace', namespace);
    if (fact?.scenarioId) query.set('scenario', fact.scenarioId);
    if (child) query.set('child', root);
    return { href: '/circuit/explorer?' + query, label: explore };
  };
  // A capability the estate does not list, as this run carries it: each read once for the events this drawing stands on.
  const evidence = events ?? ('events' in r ? r.events : []), carried = new Map();
  const carriedOf = (/** @type {string} */ id) => {
    if (!cache.unlisted.has(id)) return null;
    if (!carried.has(id)) carried.set(id, carriedCircuitOf(id, evidence, reached.find((c) => c.capability === id)?.roots ?? [],
      { runId, emblems, catalogue, checks: W['review-checks'] }));
    return carried.get(id);
  };
  // A return that names only how its transport ended reached the declared outcome its retained response names, as Explorer and a request's
  // receipt read it (outcomeReceipt). The run's own answer is read once, and only where a return can't be told without it.
  const ends = new Map([...built.run.cells.values()].filter((/** @type {any} */ p) => p.cellAltitude === 'scenario').map((/** @type {any} */ p) => [p.rootExecutionId, p]));
  const whole = !working || evidence.some((e) => e?.kind === 'run.exited');
  const told = (/** @type {Record<string, any>} */ circuits) => ({ ...T, executions: T.executions.map((/** @type {any} */ x) => {
    const variants = circuits[x.capability]?.then?.variants ?? [], root = built.roots.get(x.key), end = ends.get(root);
    if (x.variant == null || end?.outcomeVariant !== x.variant || !variants.length || variants.some((/** @type {any} */ v) => v.id === x.variant)) return x;
    if (!cache.reached.has(root)) {
      const { outcome } = outcomeReceipt(end, variants, { answer: cache.answered });
      if (outcome) cache.reached.set(root, outcome);
      else if (whole && x.parent == null && !admission && end.outcomeShape?.payloadRef) cache.answer ??= outputRead(read, runId).then((answer) => { cache.answered = answer; cache.refresh(); }, () => {});
    }
    return cache.reached.has(root) ? { ...x, variant: cache.reached.get(root) } : x;
  }) });
  // The run lit by every circuit read so far; a chip whose circuit is still being read says it is not read yet.
  const draw = () => {
    // A catalogue command can have no estate scenario read. Its own run
    // supplies the circuit at this prefix, without a different revision.
    const circuit = (/** @type {string} */ id) => captured?.get(id) ?? carriedOf(id) ?? cache.circuits[id] ??
      (individual && provisional?.id === id && !cache.refused.has(id) ? provisional.circuit : null);
    const unreadable = (/** @type {string} */ id) => !captured?.get(id) && !carriedOf(id);
    const circuits = Object.fromEntries(reached.filter(c => circuit(c.capability)).map(c => [c.capability, circuit(c.capability)]));
    const result = resultOf(told(circuits), Object.fromEntries(Object.entries(circuits).filter(([, c]) => !c.unread?.['/'])), { working });
    const focusKey = focusRoot ? T.executions.find((/** @type {any} */ x) => built.roots.get(x.key) === focusRoot)?.key : null;
    const D = { ...W, focusKey, individual, invocationRoots:built.roots, explorerLink: explore ? explorerLink : null, scenes: {}, review: null, circuits, models: { providers: [], roles: [] }, run, result };
    const d = drawEstate({ E: { circuits, roles: [] }, history: { estate: result } }, D);
    const out = { svg: d.svg, w: d.w, h: d.h, ...(individual && d.svg ? {root:focusRoot} : {}), short: run.short, reached: reached.map((/** @type {any} */ c) => c.capability),
      pending: [...cache.pending].filter(id => seen.has(id)), refused: Object.fromEntries([...cache.refused].filter(([id]) => seen.has(id) && unreadable(id))),
      unread: cache.unread.filter((id) => seen.has(id) && unreadable(id)), reading: reached.filter((c) => !circuit(c.capability)).length };
    drawn(out);
    return out;
  };
  // Only the latest timeline may repaint. A stream can reach more scenarios while its
  // earlier reads are in flight. Reassemble from the individual reads when that set grows.
  // Cached answers often land together. Build one drawing for that batch.
  if (cache.timer !== null) clearTimeout(cache.timer);
  cache.timer = null;
  const refresh = () => {
    cache.timer ??= setTimeout(() => { cache.timer = null; draw(); }, 0);
  };
  cache.refresh = refresh;
  const first = draw();
  // One version check covers every chip in this turn. An older catalogue still serves the original reads.
  const stamp = project ? await (cache.version ??= projectionRead(read, '/workspace/circuit-drawing-version')
    .then(v => v.stamp, error => {
      if ([404, 501].includes(error.status) || error.code === 'CIRCUIT_PROJECTION_UNAVAILABLE') return null;
      cache.version = null;
      throw error;
     })) : null;
  if (cache.refresh !== refresh) return first;
  const asks = reached.map((c) => {
    const id = c.capability;
    if (captured?.has(id) || cache.unlisted.has(id)) return;
    const versions = new Set(c.roots.map((/** @type {string} */ root) => digests.get(root)).filter(Boolean));
    const digest = versions.size === 1 ? [...versions][0] ?? '' : '';
    const identity = digest && stamp ? stamp + ':' + digest : project ? '' : digest;
    const previous = cache.selections.get(id);
    const signature = (/** @type {any} */ entry) => JSON.stringify([c.namespace, c.scenario, digest,
      entry ? ranScenarios(built.run, id, c.roots, entry) : c.roots]);
    if (previous && previous.key === signature(previous.entry)) return cache.asked.get(id);
    const selection = { key: signature(null), entry: null };
    cache.selections.set(id, selection);
    const current = () => cache.selections.get(id) === selection;
    /** @param {string} path @param {typeof read} ask */
    const load = (path, ask) => {
      const key = JSON.stringify([digest, path]);
      if (!cache.bodies.has(key)) {
        const answer = shared ? shared.get(path, identity, ask) : ask(path);
        cache.bodies.set(key, answer);
        answer.catch(() => cache.bodies.delete(key));
      }
      return cache.bodies.get(key);
    };
    // Feed the existing document builder individual selections. This keeps scenario ordering,
    // layout-before-words and cross-turn reuse identical under either catalogue.
    let rebuild = false;
    /** @type {any} */
    let replacement = null;
    const projected = stamp ? projectionReader(read, c, built.run, stamp) : null;
    // Observe a rejection at every consumer, including a later live selection sharing the promise.
    const selected = async (/** @type {string} */ path, /** @type {typeof read} */ ask) => {
      try { return await load(path, projected ?? ask); }
      catch (error) {
        const failure = /** @type {any} */ (error);
        if (projected && (failure.status === 409 || failure.code === 'CIRCUIT_PROJECTION_UNAVAILABLE')) {
          rebuild = true;
          replacement ??= failure.drawing;
        }
        throw error;
      }
    };
    const get = Object.assign(async (/** @type {string} */ path) => {
      const body = await selected(path, read);
      if (!selection.entry && path.includes('/scenario')) {
        selection.entry = body;
        selection.key = signature(body);
      }
      return body;
    }, { executed: (/** @type {string} */ path) => selected(path, /** @type {any} */ (read).executed ?? read) });
    const update = (/** @type {any} */ doc, /** @type {any} */ state) => {
      if (!current()) return;
      cache.circuits[id] = circuitOf(doc, { catalogue, emblems, checks: W['review-checks'] });
      cache.unread = cache.unread.filter(x => x !== id);
      if (state.finished) cache.pending.delete(id); else cache.pending.add(id);
      if (state.detailsBecause) cache.refused.set(id, state.detailsBecause); else cache.refused.delete(id);
      cache.refresh();
    };
    // A complete newer drawing is internally consistent. Rebuild outside the old cache.
    // Fall back to the original reads if the live selection grew beyond that drawing.
    const build = async () => {
      try { await circuitRead(get, c, built.run, (doc, state) => { if (!rebuild) update(doc, state); }); }
      catch (error) { if (!rebuild) throw error; }
      if (!rebuild || !current()) return;
      if (replacement) {
        let complete = false;
        try {
          await circuitRead(projectionReader(read, c, built.run, replacement.stamp, replacement), c, built.run, (doc, state) => {
            if (state.finished && !state.detailsBecause) { complete = true; update(doc, state); }
          });
        } catch { /* The newer selection may require another scenario. */ }
        if (complete || !current()) return;
      }
      await circuitRead(read, c, built.run, update);
    };
    const task = build().then(() => {}, async error => {
      // Where the estate confirms it does not list it, the run that carries it draws it, from this drawing on.
      const unlisted = current() && await unlistedRead(read, c, error).catch(() => false);
      if (!current()) return;
      cache.pending.delete(id);
      if (unlisted) cache.unlisted.add(id);
      if (!cache.circuits[id]) { cache.circuits[id] = unreadOf(id, c.namespace ?? ''); if (!cache.unread.includes(id)) cache.unread.push(id); }
      cache.refused.set(id, error.message);
      cache.refresh();
    });
    cache.asked.set(id, task);
    return task;
  });
  if (!wait) return first;
  await Promise.all(asks);
  if (cache.timer !== null) draw();
  await cache.answer;
  if (cache.refresh !== refresh) return first;
  if (cache.timer !== null) clearTimeout(cache.timer);
  cache.timer = null;
  return draw();
}
