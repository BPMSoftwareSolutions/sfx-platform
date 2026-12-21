// @ts-check
/**
 * What the Maintenance page reads, through the reads the API host already publishes and the console and the experience already make, at the
 * same paths under /workspace, and nothing else. Opening a view, switching or reloading admits no run and writes nothing. Environment-neutral:
 * the page reads through fetch, the tests through the retained evidence (experience-kept.mjs keptReads), with the same `read(path)`: the body
 * a read answers, or a throw that carries its status.
 *
 *   paced(read, most)             → read, a few at a time, whole runs, entry scenarios, executed scenarios, then details;
 *                                   read.first, a read the person waits on, before every read still queued
 *   newestRun(read, capability?)  → the newest retained run's ID (of a capability, or of any), or null
 *   newestEstateRun(read, listed) → the newest retained run of a capability the estate's catalogue lists (listed, or a promise of it),
 *                                   past any host capability's newer run, whose events name no execution of the estate; with no
 *                                   catalogue read, the newest run
 *   runRead(read, runId)          → { run, events, records, built }: the run, its events and their records page by page with the graph each
 *                                   marker names, its timeline
 *   circuitRead(read, selection, run?, progress?, reads?) → the capability's document (console-documents.js capabilityDocument), from its scenario
 *                                 and details; reads receives what was read (readCircuit's scenarios and details) once all has answered
 *   unlistedRead(read, selection, refusal) → whether a refused circuit read is the estate confirming it does not list the capability
 *                                 (one of the API catalogue's), which a run that carries it then draws
 *   catalogueRead(read)           → the catalogue's entries GET /sfx/v1/circuits lists, as it lists them
 *   reviewsRead(read)             → the reviews kept for the person, newest first (GET /sfx/v1/ontology/reviews)
 *   outputRead(read, runId)       → a run's output (GET /sfx/v1/runs/{id}/output), unwrapped
 *   eventsRead(read, runId)       → every event of a run, page by page in cursor order (GET /sfx/v1/runs/{id}/events), as each page answers
 */
import { recordsOf, timelineOf, admittedOf } from '../../experience-timeline.js';
import { readCircuit, circuitDocument } from '../../experience-derive.js';
import { inlineGraph, graphsRead } from '../../observe-panel.js';
import { retainedRows } from '../../estate-runs.mjs';
import { workspaceUrl } from '../../workspace-url.mjs';

/** @typedef {(path: string) => Promise<any>} Read */

/** @param {Read} read @param {number} [most] */
export function paced(read, most = 2) {
  /** @type {{path:string, rank:number, turn:()=>number, ok:Function, no:Function}[]} */
  const queue = [];
  let flying = 0;
  const pump = () => {
    while (flying < most && queue.length) {
      queue.sort((a, b) => a.rank - b.rank || b.turn() - a.turn());
      const job = queue.shift();
      if (!job) break;
      if (job.turn() < 0) { job.no(new DOMException('Closed', 'AbortError')); continue; }
      flying++;
      Promise.resolve().then(() => read(job.path)).then(job.ok, job.no).finally(() => { flying--; pump(); });
    }
  };
  /** A negative turn drops work no longer visible. Equal ranks keep arrival order. @param {()=>number} turn */
  function forTurn(turn) {
    /** @param {string} path @param {number} rank */
    const ask = (path, rank) => new Promise((ok, no) => {
      queue.push({ path, rank, turn, ok, no });
      pump();
    });
    return Object.assign((/** @type {string} */ path) => ask(path,
      path.startsWith('/workspace/runs/') ? 1 : /\/(?:kept-)?details(?:\?|$)/.test(path) ? 4 : 2), {
      executed: (/** @type {string} */ path) => ask(path, 3),
      first: (/** @type {string} */ path) => ask(path, 0),
    });
  }
  return Object.assign(forTurn(() => 0), { forTurn });
}

// Keep complete projections (including their source identities) only in this signed-in page.
// A late answer from a previous session must never refill the new session's store.
export function declarationReads({ limit = 64, age = 600000, now = Date.now } = {}) {
  const kept = new Map();
  let session = 0;
  return {
    clear() { session++; kept.clear(); },
    /** @param {string} path @param {string} digest @param {Read} read */
    async get(path, digest, read) {
      if (!digest) return read(path);
      const key = JSON.stringify([path, digest]), hit = kept.get(key), mine = session;
      kept.delete(key);
      if (hit && now() - hit.at < age) { kept.set(key, hit); return hit.body; }
      const body = await read(path);
      if (mine === session) {
        kept.set(key, { at: now(), body });
        if (kept.size > limit) kept.delete(kept.keys().next().value);
      }
      return body;
    },
  };
}

/** @param {Read} read @param {string | null} [capability] */
export async function newestRun(read, capability = null) {
  const q = new URLSearchParams({ limit: '1', ...(capability ? { capabilityId: capability } : {}) });
  return retainedRows(await read(`/workspace/retained-runs?${q}`))?.[0]?.runId ?? null;
}

/** @param {Read} read @param {string[] | null | Promise<string[] | null>} listed @param {number} [limit] */
export async function newestEstateRun(read, listed, limit = 20) {
  const [body, ids] = await Promise.all([read(`/workspace/retained-runs?${new URLSearchParams({ limit: String(limit) })}`), listed]);
  const rows = retainedRows(body) ?? [];
  const held = ids ? new Set(ids) : null;
  return (held ? rows.find((r) => held.has(r.capabilityId)) : rows[0])?.runId ?? null;
}

/** The newest retained runs of a capability, newest first, at most `limit`. @param {Read} read @param {string} capability @param {number} limit */
export async function runsOf(read, capability, limit) {
  return retainedRows(await read(`/workspace/retained-runs?${new URLSearchParams({ limit: String(limit), capabilityId: capability })}`)) ?? [];
}

/** @param {Read} read @param {string} runId */
export async function runRead(read, runId) {
  const at = `/workspace/runs/${encodeURIComponent(runId)}`;
  const run = await read(at);
  /** @type {any[]} */
  const events = [];
  // One graph read answers every graph the run captured (observe-panel.js graphsRead); a marker it did not answer is read once more.
  const graphs = new Map(), asked = new Set();
  for (let after = 0; ;) {
    const page = await read(`${at}/events?after=${after}`);
    for (const e of page.events) {
      const marker = e.kind === 'graph.captured' && !inlineGraph(e) ? e.payload?.rootExecutionId : null;
      if (marker && !graphs.has(marker) && !asked.has(marker)) {
        asked.add(marker);
        try { for (const [root, g] of graphsRead(await read(`${at}/graph?rootExecutionId=${encodeURIComponent(marker)}`))) if (!graphs.has(root)) graphs.set(root, g); }
        catch (x) { if (/** @type {any} */ (x).status !== 409) throw x; }
      }
      events.push(e);
    }
    if (!page.hasMore || !(page.nextCursor > after)) break;
    after = page.nextCursor;
  }
  const records = recordsOf(events, graphs);
  return { run, events, records, built: timelineOf(records, { admitted: admittedOf(events) }) };
}

/** A refused read's code, as each page's read carries it: on the error, or in the body it answered. @param {any} e */
const codeOf = (e) => e?.code ?? e?.body?.code ?? e?.body?.error?.code ?? (typeof e?.body?.error === 'string' ? e.body.error : null);

/**
 * Whether the estate's reads confirm they do not list a capability whose circuit read was refused: its scenario read refused 404
 * (CELL_EXECUTION_FAILED or CAPABILITY_NOT_FOUND) and its details read then answered 404 CAPABILITY_NOT_FOUND, the pair of misses Explorer
 * confirms before it reads a capability from another source (explorer.js readOtherSource). Any other refusal is no miss, and asks nothing more.
 * @param {Read} read @param {{ capability: string, namespace?: string | null }} selection @param {any} refusal the circuit read's error
 */
export async function unlistedRead(read, { capability, namespace = null }, refusal) {
  if (refusal?.status !== 404 || !['CELL_EXECUTION_FAILED', 'CAPABILITY_NOT_FOUND'].includes(codeOf(refusal))) return false;
  try {
    await read(workspaceUrl('/workspace/circuits/{capabilityId}/details', { capabilityId: capability, ...(namespace ? { namespaceId: namespace } : {}) }));
    return false;
  } catch (e) { return /** @type {any} */ (e)?.status === 404 && codeOf(e) === 'CAPABILITY_NOT_FOUND'; }
}

/** @param {Read} read @param {{ capability: string, namespace?: string | null, scenario?: string | null, roots?: string[] }} selection @param {any} [run] @param {((doc:any, state:any)=>void) | null} [progress] @param {((reads:any)=>void) | null} [reads] */
export async function circuitRead(read, selection, run = null, progress = null, reads = null) {
  const result = await readCircuit(read, selection, run, progress && ((/** @type {any} */ c) => {
    if (c.complete) progress(circuitDocument(c), c);
  }));
  const doc = circuitDocument(result);
  reads?.(result);
  progress?.(doc, { ...result, finished: true });
  return doc;
}

/** @param {Read} read */
export async function catalogueRead(read) {
  const body = await read('/workspace/circuits');
  const list = body?.capabilities ?? body?.circuits ?? (Array.isArray(body) ? body : []);
  return list.filter((/** @type {any} */ c) => c && typeof (c.capabilityId ?? c.id) === 'string');
}

/** @param {Read} read */
export async function reviewsRead(read) {
  const body = await read('/workspace/ontology/reviews');
  return body?.contractId === 'ontology-review-history.v1' && Array.isArray(body.reviews) ? body.reviews : [];
}

/** @param {Read} read @param {string} runId */
export async function outputRead(read, runId) {
  const body = await read(`/workspace/runs/${encodeURIComponent(runId)}/output`);
  return body?.output ?? body;
}

/** @param {Read} read @param {string} runId */
export async function eventsRead(read, runId) {
  /** @type {any[]} */
  const events = [];
  for (let after = 0; ;) {
    const page = await read(`/workspace/runs/${encodeURIComponent(runId)}/events?after=${after}`);
    events.push(...(page?.events ?? []));
    if (!page?.hasMore || !(page.nextCursor > after)) break;
    after = page.nextCursor;
  }
  return events;
}
