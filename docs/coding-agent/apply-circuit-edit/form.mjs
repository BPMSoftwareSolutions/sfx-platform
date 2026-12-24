// apply-circuit-edit, as the API catalogue's New capability form takes it (Declare the steps): the edit applier of the Edit scene. It consumes
// apply-circuit-edit-request.v1, the four documents its row hands it inline (circuit-language-edit-request.v1, expression-change.v1,
// expression-verification.v1 and edit-decision.v1), and produces circuit-language-edit-result.v1. It decides by rule, never runs the draft and never assembles the project.
//
// It is a circuit of two steps, and only its leaf is a declared program (the owner's decision of 2026-12-23):
//   short    LEAF, sej-expression-language-v1 short-digests: the revision the verification names and the request's, each cut to the ten hex
//            digits the editor's words show. Text taken apart: no operator of the kernel's does it.
//   decide   the decision held to its documents by digest, and the result or the refusal (steps.js, read by the linked reader into SEJ by
//            rule).
//
// Its leaf's provider is Node's, so its run is Node's. It invokes nothing. Its fixtures are the states its consumer fixtures name where the
// engineer decided (read-expression-into-sej/states.json).
//
// Its input is the owner's apply-circuit-edit-request.v1 (2026-12-23): `contractId`, `request`, `change`, `verification` and `decision`,
// every member required, and nothing else; the verification is the one the decision names by digest. Two of the page's states hold no
// verification to hand: a draft discarded, or accepted, before it ran. The result needs what none of them carries: where each document is
// kept and the new working revision an applied change makes both need the project, which project-store keys every document by; and what
// the edit handled is read from the edit's own record. Each is a row and consumer change for the owner; until then the result names no
// documents, counts nothing, and an applied change is refused by value (REVISION_UNREAD).
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { heldSteps } from '../../../tools/frontend-kernel/page/lowered-steps.mjs';
import { PORT, runStep, stepOf } from '../sej-expression-language-v1/language.mjs';
import * as code from './steps.js';

export const ID = 'apply-circuit-edit', INPUT = 'apply-circuit-edit-request.v1', OUTPUT = 'circuit-language-edit-result.v1', TELEMETRY = 'agent.edit.apply';
export const STEPS = 'docs/coding-agent/apply-circuit-edit/steps.js';
export const MEANING = 'Decide the engineer\'s accepted or discarded change by rule: UNCHANGED where it was discarded or reads back unchanged, REFUSED where the reader refused it, where its verification names another revision (both digests) or where a fixture failed or the two evaluations disagree (the fixture and the pointer), each document held by digest. It never runs the draft and never assembles the project.';
/** Where each step reads its given: the leaf's answer is its input, the request's documents are at root. */
export const FROM = { decide: { short: { from: 'input', path: '' }, request: { from: 'root', path: 'request' }, change: { from: 'root', path: 'change' },
  verification: { from: 'root', path: 'verification' }, decision: { from: 'root', path: 'decision' } } };

/** The step the reader writes by rule, lowered, and the holes it leaves: a step a rule doesn't write yet is null. @param {any} reader linkedReader() */
export function stepsOf(reader) {
  const { steps, holes } = heldSteps(reader, STEPS, FROM);
  return { decide: steps.decide?.expression ?? null, holes };
}

/** What the command answers a request, each step worked as it is declared, a step the reader doesn't write yet as its code: qualification only. @param {any} steps stepsOf() @param {any} request */
export function runOf(steps, request) {
  const short = runStep('short-digests', request);
  return steps.decide ? evaluate(steps.decide, { input: short, root: request }) : code.decide(short, request.request, request.change, request.verification, request.decision);
}

/** The capability as New capability takes it, and the holes that keep it from publication. @param {any} reader linkedReader() @param {any[]} requests its fixtures' inputs */
export function commandOf(reader, requests) {
  const steps = stepsOf(reader);
  return { id: ID, meaning: MEANING, output: OUTPUT, telemetry: TELEMETRY, invokes: [],
    ports: [{ name: 'short', platform: PORT, configuration: stepOf('short-digests') },
      { name: 'decide', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.decide } }],
    fixtures: requests.map((input) => ({ input, expected: runOf(steps, input) })), holes: steps.holes };
}
