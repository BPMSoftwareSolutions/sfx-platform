// @ts-check
/**
 * Verification of a page project's scenario (docs/frontend-kernel/project-scenarios.md). The scenario is one capability of the one verifier
 * (verify.js, world `scenario`): its Event's operations written by rule as one circuit over the revision's own SEJ, its outcome variants,
 * the fixtures that prove each, and what each fixture observed in a frame of its own. One obligation per variant, derived by rule
 * (data/verify.json `variants`); each is decided from the page's postconditions, never from the kernel's outcome, so an item added and an
 * item refused at capacity are told apart though both end RETURNED. Every disposition is what the fixtures method gave under the claim
 * rules (data/dispositions.json). Nothing here runs a frame, admits a run or stores anything: the person's Run runs the fixtures, and this
 * judges what they saw.
 */
import rules from '../data/verify.json' with { type: 'json' };
import dispositions from '../data/dispositions.json' with { type: 'json' };
import { contextOf, obligationsOf, resultOf } from './verify.js';

const STATE = 'observed';

/**
 * The verifier's reading of one scenario: one capability whose world is the scenario's circuit over the revision's sources, with its
 * variants, fixtures and what they observed.
 * @param {{ scenario: any, source: any, world: Record<string, any>, kernel: string | null, observed?: Record<string, any> }} x
 *   scenario as readScenarios resolved it; source its Event's circuit (eventSourceOf); world the revision's sources; observed each fixture's
 *   report by its id: { ran, before, after, completed, error }
 */
export function scenarioVerificationOf({ scenario, source, world, kernel, observed = {} }) {
  const cap = { id: source.id, reads: { kind: 'scenario', from: source.id }, states: [{ id: STATE }], kernel, binds: {} };
  const D = {
    capabilities: [cap],
    docs: { [source.id]: { source, world: world ?? {}, outcomes: scenario.outcomes, fixtures: scenario.fixtures ?? [], observed } },
    obligations: { derive: rules.derive, predicates: rules.predicates, declared: [], domains: {}, assumptions: {} }, dispositions,
    providers: { providers: [], store: { state: {} } }, receipts: { receipts: [] }, cm: { kernels: null },
  };
  const V = contextOf(D), s = { st: { [cap.id]: STATE } };
  return { V, cap, s, scenario, obligations: obligationsOf(V, cap, s) };
}

/**
 * Each variant as it stands: the fixtures method's result over what its fixtures observed, and the disposition or the reason it claims
 * nothing. A fixture not yet run claims nothing for NOT_RUN; a variant no fixture proves is NOT_OBSERVABLE.
 * @param {any} v scenarioVerificationOf's
 */
export function variantStandingOf(v) {
  return v.obligations.map((/** @type {any} */ ob) => {
    const r = resultOf(v.V, v.cap, ob, ob.methods[0], v.s);
    return { variant: ob.variant, ob, result: r, disposition: r.disposition ?? null, reason: r.reason ?? null };
  });
}
