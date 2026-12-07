// @ts-check
/**
 * The runs the Maintenance page admits, each on the person's word, through POST /sfx/v1/runs (at /workspace/runs), and nothing else admits
 * one: Run it (the open capability, with the input the person gave it), and Run checks (the declarations the review samples, read a page a
 * run by read-ontology-declaration-set, then the review laid out by the design's checks and kept by keep-ontology-review, host capabilities
 * sfx-api publishes). No sfx-api operation is added. Environment-neutral but for `started`, which follows a run on its event stream.
 *
 * An estate capability reads its request in the envelope its given contract names ({ contractId, payload }); a host capability sfx-api
 * publishes reads its request object whole, at its input's root, and refuses an envelope (admission.test.mjs holds both to retained runs).
 *
 *   admissionOf(subject, namespace, contractId, payload)   the admission POST /sfx/v1/runs takes for an estate capability
 *   hostAdmissionOf(subject, namespace, request)           the admission it takes for a host capability
 *   declarationsAdmission(ids)                             read-ontology-declaration-set, for a page of the sample
 *   reviewAdmission(review)                                keep-ontology-review, for the review as it is kept
 *   sampleOf(catalogue, C)                                  the declarations the checks sample (review-checks.json sample)
 *   pagesOf(ids, size)                                      the sample in pages, a run each
 *   landedOf(page, output)                                  what a declaration-set run answered: { details, log }
 *   keptOf(review, laid)                                    the review as it is kept: the review, with what it was laid out with
 *   laidOf(kept)                                            a kept review, split back into the documents the workbench draws
 *   started(call, admission)                                → { runId, output } or { runId?, code }
 */

export const RUNS = Object.freeze({
  namespace: 'sidefx:capabilities',
  declarations: Object.freeze({ capability: 'read-ontology-declaration-set', page: 8 }),
  review: Object.freeze({ capability: 'keep-ontology-review' }),
});

/** The result sets of a declaration the review reads: a declaration-set run is asked for these alone. */
export const SETS = Object.freeze(['capability_intent', 'capability_semantic_levels', 'capability_summary', 'contracts', 'execution_operations', 'ports',
  'provider_conformance', 'providers', 'request_named_dispatch', 'scenario_events', 'scenario_inputs', 'scenario_outputs', 'scenarios']);

/** @param {string} subject @param {string | null} namespace @param {string | null} contractId @param {any} payload */
export const admissionOf = (subject, namespace, contractId, payload) => ({ object: 'capability', operation: 'observe', subject, namespace, input: { contractId, payload } });

/** @param {string} subject @param {string} namespace @param {Record<string, any>} request */
export const hostAdmissionOf = (subject, namespace, request) => ({ object: 'capability', operation: 'observe', subject, namespace, input: request });

/** @param {string[]} ids */
export const declarationsAdmission = (ids) => hostAdmissionOf(RUNS.declarations.capability, RUNS.namespace, { capabilityIds: ids, sets: [...SETS] });

/** @param {any} review */
export const reviewAdmission = (review) => hostAdmissionOf(RUNS.review.capability, RUNS.namespace, { review });

/** @param {any[]} catalogue @param {any} C */
export function sampleOf(catalogue, C) {
  const ids = catalogue.map((e) => e.capabilityId), held = new Set(ids), { stride, offset, include } = C.sample;
  return [...new Set([...include.filter((/** @type {string} */ id) => held.has(id)), ...ids.filter((_, i) => i >= offset && (i - offset) % stride === 0)])];
}

/** @param {string[]} ids @param {number} [size] */
export function pagesOf(ids, size = RUNS.declarations.page) {
  const out = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}

/**
 * What a declaration-set run answered for its page, as the review's read keeps it: each declaration read in full, and a line of the log for
 * each (200 where it was read, else the status and code it was refused with; a page the run did not answer is refused with the run's code).
 * @param {string[]} page @param {any} output @param {string | null} [code]
 */
export function landedOf(page, output, code = null) {
  /** @type {Record<string, any>} */
  const details = {};
  /** @type {{ id: string, status: number | string, code?: string }[]} */
  const log = [];
  const answered = output?.status === 'READ' && Array.isArray(output.declarations);
  const byId = new Map(answered ? output.declarations.map((/** @type {any} */ e) => [e.capabilityId, e]) : []);
  for (const id of page) {
    const e = byId.get(id);
    if (e?.status === 'READ' && e.details?.status === 'READ') { details[id] = e.details; log.push({ id, status: 200 }); }
    else log.push({ id, status: e?.status ?? 'UNANSWERED', ...(e?.code ?? output?.code ?? code ? { code: e?.code ?? output?.code ?? code } : {}) });
  }
  return { details, log };
}

/** The review as keep-ontology-review keeps it: the review, with the documents it was laid out with beside it. @param {any} L reviewOf's answer */
export const keptOf = (L) => ({ ...L.review, laid: { vocabulary: L.vocabulary, classification: L.classification, families: L.families, providers: L.providers } });

/** A kept review, split back into the documents the workbench draws; null where it was not laid out by these checks. @param {any} kept */
export function laidOf(kept) {
  if (!kept || typeof kept !== 'object' || !kept.laid || !Array.isArray(kept.findings) || typeof kept.read?.at !== 'string') return null;
  const { laid, ...review } = kept;
  return { review, ...laid };
}

/**
 * A run the person's word starts: admitted, followed on its event stream until it exits, then its output read. `call(path, init)` answers
 * { status, body, code }; `stream(path, onEvent, signal)` reads a run's event stream.
 * @param {(path: string, init?: any) => Promise<{ status: number, body: any, code?: string | null }>} call
 * @param {(path: string, on: (kind: string, event: any) => void, signal: AbortSignal) => Promise<void>} stream
 * @param {any} admission @param {(runId: string) => void} [admitted]
 */
export async function started(call, stream, admission, admitted = () => {}) {
  const key = globalThis.crypto?.randomUUID?.() ?? String(Date.now());
  const a = await call('/workspace/runs', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': key }, body: JSON.stringify(admission) });
  const runId = a.body?.runId;
  if (typeof runId !== 'string' || !runId) return { code: a.code ?? `HTTP_${a.status}` };
  admitted(runId);
  const at = `/workspace/runs/${encodeURIComponent(runId)}`, stop = new AbortController();
  /** @type {any} */
  let exit = null;
  try { await stream(`${at}/events/stream?after=0`, (kind, event) => { if ((event?.kind ?? kind) === 'run.exited') { exit = event?.payload ?? {}; stop.abort(); } }, stop.signal); } catch { /* the stream closed at the exit: the run's own document says how it ended */ }
  const state = exit?.state ?? (await call(at).catch(() => null))?.body?.state;
  if (state !== 'completed') return { runId, code: state ? `RUN_${String(state).toUpperCase()}` : 'RUN_UNFINISHED' };
  let out = null;
  for (let wait = 0; wait <= 4; wait += 1) {
    out = await call(`${at}/output`).catch(() => null);
    if (out?.status === 200) return { runId, output: out.body?.output ?? out.body };
    await new Promise((r) => setTimeout(r, 500 * (wait + 1)));
  }
  return { runId, code: out?.code ?? `HTTP_${out?.status ?? 0}` };
}
