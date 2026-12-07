// @ts-check
/**
 * What the Maintenance page reads, through the reads the API host already publishes and the console and the experience already make, at the
 * same paths under /workspace, and nothing else. Opening a view, switching or reloading admits no run and writes nothing. Environment-neutral:
 * the page reads through fetch, the tests through the retained evidence (experience-kept.mjs keptReads), with the same `read(path)`: the body
 * a read answers, or a throw that carries its status.
 *
 *   paced(read, most)             → read, a few at a time, the earliest asked first (the API host answers on two kernels);
 *                                   read.first, a read the person waits on, before every read still queued
 *   newestRun(read, capability?)  → the newest retained run's ID (of a capability, or of any), or null
 *   newestEstateRun(read, listed) → the newest retained run of a capability the estate's catalogue lists (listed, or a promise of it),
 *                                   past any host capability's newer run, whose events name no execution of the estate; with no
 *                                   catalogue read, the newest run
 *   runRead(read, runId)          → { run, records, built }: the run, its records page by page with the graph each marker names, its timeline
 *   circuitRead(read, selection, run?) → the capability's document (console-documents.js capabilityDocument), from its scenario and details
 *   catalogueRead(read)           → the catalogue's entries GET /sfx/v1/circuits lists, as it lists them
 *   reviewsRead(read)             → the reviews kept for the person, newest first (GET /sfx/v1/ontology/reviews)
 *   outputRead(read, runId)       → a run's output (GET /sfx/v1/runs/{id}/output), unwrapped
 *   eventsRead(read, runId)       → every event of a run, page by page in cursor order (GET /sfx/v1/runs/{id}/events), as each page answers
 */
import { recordsOf, timelineOf } from '../../experience-timeline.js';
import { readCircuit, circuitDocument } from '../../experience-derive.js';
import { inlineGraph, graphsRead } from '../../observe-panel.js';
import { retainedRows } from '../../estate-runs.mjs';

/** @typedef {(path: string) => Promise<any>} Read */

/** @param {Read} read @param {number} [most] @returns {Read & { first: Read }} */
export function paced(read, most = 2) {
  /** @type {[string, Function, Function][]} */
  const queue = [];
  let flying = 0;
  const pump = () => {
    while (flying < most && queue.length) {
      const [path, ok, no] = /** @type {[string, Function, Function]} */ (queue.shift());
      flying += 1;
      read(path).then((v) => ok(v), (e) => no(e)).finally(() => { flying -= 1; pump(); });
    }
  };
  /** @type {Read & { first: Read }} */
  const later = Object.assign((/** @type {string} */ path) => new Promise((ok, no) => { queue.push([path, ok, no]); pump(); }), {
    // A read the person waits on (a circuit they open): asked before every read still queued.
    first: (/** @type {string} */ path) => new Promise((ok, no) => { queue.unshift([path, ok, no]); pump(); }),
  });
  return later;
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
  return { run, records, built: timelineOf(records) };
}

/** @param {Read} read @param {{ capability: string, namespace?: string | null, scenario?: string | null, roots?: string[] }} selection @param {any} [run] */
export async function circuitRead(read, selection, run = null) {
  return circuitDocument(await readCircuit(read, selection, run));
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
