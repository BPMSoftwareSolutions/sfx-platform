// @ts-check
/**
 * A trial of a capability, worked out in the page: a kept trial's run (an estate's data/trials, or the capability an authoring agent's session
 * built) answers each call as it was kept, and every value and what selects each outcome is worked out by the circuit's own expressions, as the
 * kernels would work them. Pure.
 *
 * Only an estate that keeps trials has one: the circuit maintenance design's estate, which the scenes replay on. The live page keeps none, and
 * its Run it never reaches here: js/page.js admits the run through the API on the person's word (runIt) and draws what the run's events say.
 *
 *   import { trialRunOf } from './trial.js';
 *   const t = trialRunOf(S, D, cap);   // { result, outcome, worked } for the input the person typed, or null
 */
import { configurationOf, returnOf } from '../../sej/js/declaration.js';
import { preview } from '../../sej/js/sej.js';
import { live } from '../../sej/js/model.js';

/**
 * A capability as it stands in the estate, run on a given input: each call answered by answer(op, request), each value worked out by its
 * expression in order, then what it returns. Stops at the first call with no answer, or the first expression refused.
 * @param {any} E @param {any} D @param {string} cap @param {Record<string, any>} given @param {(op: any, request: any) => any} answer
 */
export function runWorked(E, D, cap, given, answer) {
  const c = E.circuits[cap];
  const named = Object.fromEntries((c.bundle?.semanticTransformations ?? []).map((/** @type {any} */ t) => [t.id, t]));
  /** @type {Record<string, any>} */
  const state = { ...given };
  /** @type {any[]} */
  const steps = [];
  for (const op of (c.operations ?? []).filter(live)) {
    if (op.dispatch) {
      const request = op.request ? state[op.request] ?? null : null;
      const got = answer(op, request);
      if (got === undefined) { steps.push({ op: op.name, kind: 'call', state: 'unanswered', request }); return { state, steps, result: null, stopped: op.name }; }
      state[op.name] = got;
      steps.push({ op: op.name, kind: 'call', state: 'answered', request });
      continue;
    }
    const r = /** @type {any} */ (preview(configurationOf(E, D, cap, op)?.expression ?? null, { input: state }, named));
    if ('refused' in r) { steps.push({ op: op.name, kind: 'transform', state: 'refused', code: String(r.refused), node: r.node ?? null }); return { state, steps, result: null, stopped: op.name }; }
    state[op.name] = r.value;
    steps.push({ op: op.name, kind: 'transform', state: 'done' });
  }
  const r = /** @type {any} */ (preview(returnOf(c), { input: state }, named));
  return { state, steps, result: 'refused' in r ? { refused: r.refused } : r.value, stopped: null };
}

/**
 * The kept trial's run for the input the person typed (S.form in-<field>), worked out: what it returned, the outcome it selected and each value
 * it worked out. Null where the estate keeps no trial of the capability, or none for that input.
 * @param {any} S @param {any} D @param {string} cap @returns {{ result: any, outcome: string | null, worked: Record<string, any> } | null}
 */
export function trialRunOf(S, D, cap) {
  const sources = [
    ...Object.values(D.sessions ?? {}).filter((/** @type {any} */ s) => (s.drafts ?? []).some((/** @type {any} */ d) => d.specification?.capability?.id === cap)),
    ...Object.values(D.trials ?? {}).filter((/** @type {any} */ t) => t.capability === cap),
  ];
  for (const s of /** @type {any[]} */ (sources)) {
    const run = (s.runs ?? []).find((/** @type {any} */ r) => Object.entries(r.given).every(([k, v]) => String(S.form?.[`in-${k}`] ?? '').trim().toUpperCase() === String(v).toUpperCase()));
    if (!run) return null;
    const ran = runWorked(S.E, D, cap, { ...run.given }, (/** @type {any} */ op) => run.answers[op.name]);
    return { result: ran.result, outcome: ran.result?.status ?? null, worked: Object.fromEntries(ran.steps.filter((/** @type {any} */ x) => x.kind === 'transform' && x.state === 'done').map((/** @type {any} */ x) => [x.op, ran.state[x.op]])) };
  }
  return null;
}
