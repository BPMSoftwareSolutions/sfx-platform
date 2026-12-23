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

// ------------------------------------------------------------------ the verifier's answers to Verify and Debug

/**
 * The scene outcome a verdict earns: its feature's outcome contract and the outcome its feature classifies as a success, or as a failure.
 * Nothing here names a status: each comes from the feature the request is for. @param {any} feature @param {boolean} held
 */
const outcomeOf = (feature, held) => ({ contractId: feature.outcomeContract,
  status: feature.outcomes.find((/** @type {any} */ o) => o.classification === (held ? 'success' : 'failure'))?.id });
const holding = (/** @type {any[]} */ rows) => rows.every((r) => r.holds === true);

/**
 * Verify's outcome (the feature's outcome contract, scenario-verification.v1), as the verifier writes it: every case run through the kernel
 * its binding names, every handoff to a downstream consumer and every rule fixture, a twinned one beside its twin. It is the success only when
 * the request names the revision and scenarios document the cases ran on and, where it names one, the working project they ran (a changed
 * buffer makes it stale), every row holds and the revision's own proof held every rule fixture (`rulesHeld`).
 * @param {any} feature verify's @param {{ revision: string, scenarios: string, working?: string }} request
 * @param {{ revision: string, scenarios: string, working: string, cases: any[], handoffs: any[], rules: any[], rulesHeld: boolean, handled: any }} x
 */
export function verificationOf(feature, request, { revision, scenarios, working, cases, handoffs, rules, rulesHeld, handled }) {
  const held = request.revision === revision && request.scenarios === scenarios && (request.working === undefined || request.working === working) && cases.length > 0 &&
    holding(cases) && holding(handoffs) && holding(rules) && rulesHeld;
  return { ...outcomeOf(feature, held), revision, scenarios, working, cases, handoffs, rules, handled };
}

/**
 * Debug's outcome (the feature's outcome contract, scenario-debug-result.v1), as the verifier writes it for a repair: the failure
 * reproduced, its first divergence, the reviewed repair, and every check and consumer re-run on the working revision. It is the success
 * only when the divergence and the repair are named, no reason keeps the issue open, and every check and consumer holds. The reason is
 * the verifier's own: an open issue without one isn't held by the contract.
 * @param {any} feature debug's
 * @param {{ issue: string, reproduced: any, divergence?: any, repair?: string, working: string, checks: any[], consumers: any[], reason?: string, scenarios?: string, manifest?: string, handled: any }} x
 */
export function debugResultOf(feature, { issue, reproduced, divergence, repair, working, checks, consumers, reason, scenarios, manifest, handled }) {
  const held = !reason && !!divergence && !!repair && checks.length > 0 && holding(checks) && holding(consumers);
  return { ...outcomeOf(feature, held), issue, reproduced, ...(divergence ? { divergence } : {}), ...(repair ? { repair } : {}),
    working, checks, consumers, ...(scenarios ? { scenarios } : {}), ...(manifest ? { manifest } : {}), handled, ...(reason ? { reason } : {}) };
}
