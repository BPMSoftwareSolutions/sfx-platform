// @ts-check
/**
 * The run In the estate stands on, from the timeline the platform reads of a run (experience-timeline.js timelineOf: every execution the run
 * admitted, its parent, the step that made it, the variant it returned and each operation's runs), as the workbench holds a run
 * (contracts/run.schema.json), with the result it was lit by. The circuit maintenance design simulates that result by its circuits' rules
 * (js/model.js runOf); the platform shows what the run did: each step lit by how its operation ran, each execution by the variant it
 * returned, matched to the outcomes its circuit declares, and unmatched where its circuit declares none of that name. The result has
 * runOf's shape, so the estate view, the chips and the route draw it unchanged.
 *
 *   runOf(timeline, { file, through, state })  → the run (contracts/run.schema.json)
 *   resultOf(timeline, circuits, { working })   → { cap, key, steps: [{ op, result: ok|fail|skip, code, children, ms }], failedAt, code, outcome }
 *     working  the run still works: an execution that has returned nothing yet is working, not unmatched
 */

const FAILED = /fail|error|refus|reject|abort|cancel/i;
const msOf = (/** @type {any[]} */ runs) => runs.reduce((n, r) => n + (Number.isFinite(r.to) && Number.isFinite(r.from) ? Math.max(0, r.to - r.from) : 0), 0);

/** The run, as the workbench holds it. @param {any} T the timeline @param {{ file: string, through: string, state: string }} o */
export function runOf(T, { file, through, state }) {
  /** @type {Record<string, Record<string, number>>} */
  const ms = {};
  for (const x of T.executions) {
    if (ms[x.capability]) continue;
    const m = /** @type {Record<string, number>} */ ({});
    for (const op of x.operations) if (op.runs.length) m[op.id] = msOf(op.runs);
    ms[x.capability] = m;
  }
  return {
    $schema: 'contracts/run.schema.json',
    id: T.run,
    short: T.short,
    state,
    seconds: Math.round((T.ms ?? 0) / 100) / 10,
    source: { file, read: T.read.at, through, events: T.read.events },
    root: T.executions[0].capability,
    executions: T.executions.map((/** @type {any} */ x) => ({ key: x.key, capability: x.capability, parent: x.parent, by: x.by, depth: x.depth })),
    ms,
  };
}

/** How one execution ended: the variant it returned, as its circuit declares it, else unmatched; working while its run works and it returned nothing yet. @param {any} x @param {any} c @param {boolean} working */
function outcomeOf(x, c, working) {
  const id = x.variant ?? x.disposition ?? null;
  if (id === null) return { id: 'RUNNING', classification: working ? 'working' : 'unmatched' };
  const v = (c?.then?.variants ?? []).find((/** @type {any} */ y) => y.id === id);
  if (v?.classification) return { id, classification: v.classification };
  return { id, classification: 'unmatched' };
}

/** The result the run was lit by, from the root down. @param {any} T the timeline @param {Record<string, any>} circuits @param {{ working?: boolean }} [o] */
export function resultOf(T, circuits, { working = false } = {}) {
  const byKey = new Map(T.executions.map((/** @type {any} */ x) => [x.key, x]));
  /** @param {any} x @returns {any} */
  const walk = (x) => {
    const c = circuits[x.capability];
    const ran = new Map(x.operations.map((/** @type {any} */ o) => [o.id, o]));
    const names = c ? c.operations.map((/** @type {any} */ o) => o.name) : x.operations.map((/** @type {any} */ o) => o.id);
    let failedAt = null, code = null;
    const steps = names.map((/** @type {string} */ op) => {
      const o = ran.get(op);
      const children = T.executions.filter((/** @type {any} */ y) => y.parent === x.key && y.by === op).map(walk);
      if (!o || !o.runs.length) return { op, result: 'skip', code: null, children, ms: null };
      // A step is lit by how its own operation ran: a call whose capability answered with a failure the step handled, and the run went on
      // past, is a step that completed; the capability it called is lit by its own outcome.
      const failed = o.runs.find((/** @type {any} */ r) => FAILED.test(r.disposition));
      if (failed && !failedAt) { failedAt = op; code = failed.disposition; }
      return { op, result: failed ? 'fail' : 'ok', code: failed?.disposition ?? null, children, ms: msOf(o.runs) };
    });
    return { cap: x.capability, key: x.key, steps, failedAt, code, outcome: outcomeOf(x, c, working) };
  };
  return walk(byKey.get('root') ?? T.executions[0]);
}
