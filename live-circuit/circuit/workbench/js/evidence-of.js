// @ts-check
/**
 * The kept evidence a UI/UX contract is previewed with (data/experience.json preview), read as the circuit maintenance design's
 * scripts/evidence.mjs reads it, here through the published reads the page makes (the run's output and its events, js/reads.js): one kept
 * run, its figures held in memory and never written. No run is admitted.
 *
 *   values  the kept value at each pointer the binds read, once each, by the run's own pointer
 *   calls   every call the run made: the capability, the operation that made it, its parent call, its depth, its time and the end it reached
 *   kept    each call's outcome where the run's events keep it inline, at the cells the preview names
 *
 * Without an output, or when a read failed, it answers why, and every value stays unread.
 *
 *   evidenceOf(preview, { output, events, at, through, because }) → { read: { run, label, at, through } | null, because, values, calls, kept }
 *   callsOf(events)   the run's calls in cursor order, as the website's src/lib/run-calls.js runCalls reads them (its calls, not its graphs)
 */

const INVOKED = 'nested-capability-invocation.v1';
const RETURNED = 'execution-outcome-returned.v1';
const isText = (/** @type {unknown} */ v) => typeof v === 'string' && v.length > 0;

/** The value at a JSON pointer, or undefined. @param {any} doc @param {string} pointer */
const at = (doc, pointer) => pointer.split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => (o == null ? undefined : Array.isArray(o) ? o[Number(k)] : o[k]), doc);

/** Nothing read, and why. @param {string} because */
const none = (because) => ({ read: null, because: String(because).slice(0, 240), values: {}, calls: [], kept: [] });

/**
 * The run's calls, in cursor order: each nested invocation, the operation that made it (its invoking cell), its parent call and depth, and
 * its return where the run kept one. @param {any[]} events
 */
export function callsOf(events) {
  const kept = [...events].filter((e) => e && Number.isInteger(e.cursor) && e.payload && typeof e.payload === 'object').sort((a, b) => a.cursor - b.cursor);
  const invocations = kept.filter((e) => e.kind === INVOKED && isText(e.payload.capabilityId) && isText(e.payload.rootExecutionId));
  const returns = kept.filter((e) => e.kind === RETURNED && isText(e.payload.rootExecutionId));
  const byRoot = new Map(invocations.map((e) => [e.payload.rootExecutionId, e.cursor]));
  const calls = invocations.map((e) => {
    const p = e.payload, back = returns.find((r) => r.payload.rootExecutionId === p.rootExecutionId);
    const parent = isText(p.parentRootExecutionId) ? byRoot.get(p.parentRootExecutionId) ?? null : null;
    return {
      cursor: e.cursor, at: e.at, capabilityId: p.capabilityId, rootExecutionId: p.rootExecutionId,
      operationId: isText(p.invokingCellId) ? String(p.invokingCellId).replace(/^cell:[a-z]+:/, '') : null,
      parent: parent !== undefined && parent !== e.cursor ? parent : null, depth: 1,
      returned: back && isText(back.payload.disposition) ? { disposition: back.payload.disposition, outcomeVariant: back.payload.outcomeVariant ?? null, at: back.at } : null,
    };
  });
  const byCursor = new Map(calls.map((c) => [c.cursor, c]));
  for (const c of calls) {
    let depth = 1;
    for (let p = c.parent, guard = 0; p !== null && guard < calls.length; guard++) { depth++; p = byCursor.get(p)?.parent ?? null; }
    c.depth = depth;
  }
  return calls;
}

/**
 * @param {any} preview data/experience.json preview
 * @param {{ output: any, events: any[], at: string, through: string, because?: string }} read
 */
export function evidenceOf(preview, { output, events, at: when, through, because = 'No kept run was read.' }) {
  if (!preview?.run) return none('The design names no kept run to preview with.');
  if (!output || typeof output !== 'object') return none(because);
  /** @type {Record<string, any>} */
  const values = {};
  for (const b of preview.binds ?? []) { const v = at(output, b.kept); if (v !== undefined) values[b.kept] = v; }
  const run = callsOf(events ?? []);
  const index = new Map(run.map((c, i) => [c.cursor, i]));
  const calls = run.map((c) => ({
    capability: c.capabilityId,
    by: String(c.operationId ?? '').split('.').slice(-1)[0] || null,
    parent: c.parent == null ? null : index.get(c.parent) ?? null,
    depth: c.depth,
    ms: c.returned ? Math.max(0, Date.parse(c.returned.at) - Date.parse(c.at)) : null,
    variant: c.returned?.outcomeVariant ?? c.returned?.disposition ?? null,
  }));
  const cells = new Set(preview.cells ?? []);
  /** @type {Map<string, any[]>} the events that keep an outcome inline at a named cell, by the execution they belong to */
  const at_ = new Map();
  for (const e of events ?? []) {
    const p = e?.payload;
    const cell = String(p?.cellId ?? '').split('.').slice(-1)[0];
    if (!cells.has(cell) || !p.outcomeShape?.payload || !isText(p.rootExecutionId)) continue;
    at_.set(p.rootExecutionId, [...(at_.get(p.rootExecutionId) ?? []), { cell, outcome: p.outcomeShape.payload }]);
  }
  /** @type {any[]} */
  const kept = [];
  run.forEach((c, i) => { for (const k of at_.get(c.rootExecutionId) ?? []) kept.push({ call: i, capability: c.capabilityId, by: calls[i].by, cell: k.cell, outcome: k.outcome }); });
  return { read: { run: preview.run, label: preview.label, at: when, through }, because: null, values, calls, kept };
}
