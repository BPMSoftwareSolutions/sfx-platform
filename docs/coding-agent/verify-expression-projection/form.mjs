// verify-expression-projection, as the API catalogue's New capability form takes it (Declare the steps): the projection verifier of the
// Edit scene. It consumes verify-expression-projection-request.v1: the projection (expression-projection.v1), the change the reader
// answered (expression-change.v1) and the candidate's runs on every fixture (scenario-run.v1, one invocation each), each inline. It
// produces expression-verification.v1. It never evaluates SEJ itself: the kernel does, through its child cpython-written-steps-v1.
//
// It is a circuit of five steps, and only its leaf is a declared program (the owner's decision of 2026-12-23):
//   native     LEAF, sej-expression-language-v1 native-values: the profile the change names found among those the dependency pins, the
//              draft read again and, on every fixture's input, each node of its parse
//              tree worked out by the language's own rules (expression.js nativeValues, a recursion), deepest first, each node's SEJ
//              found by its pointer. Recursion over a tree of any depth and pointers taken apart: no operator of the kernel's does either.
//   hold       the change held to the draft by digest and to the projection and circuit, the draft read back to the change, its digest
//              (hold.js, read by the linked reader into SEJ by rule).
//   ask        the evaluator's request: every node on every input, and what the comparison needs carried (steps.js, by rule).
//   evaluate   an invocation of cpython-written-steps-v1, which crosses to the Python kernel's value-graph provider.
//   compare    the verification, from the kernel's values and each fixture's run (steps.js, by rule).
//
// Its leaf's provider is Node's, so its run is Node's. Its child is published, and activated, first. Its fixtures are the states the
// consumer fixtures name where a change was compared (read-expression-into-sej/states.json).
//
// Its input is the owner's verify-expression-projection-request.v1 (2026-12-23): `contractId`, `projection`, `change` and `runs`, every
// member required, and nothing else. The profile is the declared dependency's, found by the digest the change names. Two things it works
// from are in no member: the draft's text (the parse tree is the draft's, and a literal's decimal point is in its text, never in its SEJ),
// which the change names only by digest, and the circuit with its fixtures' inputs and labels, which the projection names by id and the
// runs by digest. project-store could hand both by digest, but it reads under a project, kind and digest, and until it is served and the
// request settles them, which is a row and consumer change for the owner, the leaf reads neither and the command answers DRAFT_UNREAD.
// `runOf` can be handed what project-store would answer (`{ draft, circuit }`), as a fixture mocks a read, to qualify the rest.
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { heldSteps } from '../../../tools/frontend-kernel/page/lowered-steps.mjs';
import { PORT, runStep, stepOf } from '../sej-expression-language-v1/language.mjs';
import { ID as EVALUATOR, answerOf as evaluated } from '../cpython-written-steps-v1/form.mjs';
import * as holdCode from './hold.js';

export const ID = 'verify-expression-projection', INPUT = 'verify-expression-projection-request.v1', OUTPUT = 'expression-verification.v1', TELEMETRY = 'agent.edit.verify';
export const STEPS = 'docs/coding-agent/verify-expression-projection/steps.js', HOLD = 'docs/coding-agent/verify-expression-projection/hold.js';
export const MEANING = 'Check an expression read into SEJ against the language it was written in: work each node out by the language\'s own rules and have the kernel evaluate the same node, on every fixture\'s input, and name the first node where the two part, with both values. It holds only when every fixture reached its outcome and every node agreed, on the revision the change was read on. No model is asked and nothing is written.';
/** Where each step reads its given: the step before's answer is its input, the request's documents are at root. */
export const FROM = {
  hold: { native: { from: 'input', path: '' }, projection: { from: 'root', path: 'projection' }, change: { from: 'root', path: 'change' } },
  ask: { held: { from: 'input', path: '' }, change: { from: 'root', path: 'change' } },
  compare: { result: { from: 'input', path: 'result' }, runs: { from: 'root', path: 'runs' } },
};
/** An invocation port, as every catalogue command's invocation is declared. */
const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };

/** The steps the reader writes by rule, each lowered, and the holes it leaves: a step a rule doesn't write yet is null. @param {any} reader linkedReader() */
export function stepsOf(reader) {
  const hold = heldSteps(reader, HOLD, FROM), steps = heldSteps(reader, STEPS, FROM);
  return { hold: hold.steps.hold?.expression ?? null, ask: steps.steps.ask?.expression ?? null, compare: steps.steps.compare?.expression ?? null, holes: [...hold.holes, ...steps.holes] };
}

/**
 * The evaluator's request a request's verification hands it, as the ask step writes it. `stored` is what the form would read by digest
 * once a member names it (`{ draft, circuit }`), handed to the leaf as a fixture mocks a read. @param {any} steps stepsOf() @param {any} request @param {any} [stored]
 */
export function askOf(steps, request, stored = {}) {
  const native = runStep('native-values', { ...request, ...stored });
  const held = steps.hold ? evaluate(steps.hold, { input: native, root: request }) : holdCode.hold(native, request.projection, request.change);
  return evaluate(steps.ask, { input: held, root: request });
}

/**
 * What the command answers a request, each step worked as it is declared, a step the reader doesn't write yet as its code, and the
 * evaluator's answer as its own rules give it, handed on as the envelope a step after an invocation sees: qualification only.
 * @param {any} steps stepsOf() @param {any} rules the evaluator's @param {any} request @param {any} [stored] as askOf takes it
 */
export function runOf(steps, rules, request, stored = {}) {
  const asked = askOf(steps, request, stored);
  const envelope = { executionTarget: asked.executionTarget, disposition: 'terminated', result: evaluated(rules, asked.dispatchRequest) };
  return evaluate(steps.compare, { input: envelope, root: request });
}

/** The capability as New capability takes it, and the holes that keep it from publication. @param {any} reader linkedReader() @param {any} rules the evaluator's @param {{ request: any, stored?: any }[]} cases */
export function commandOf(reader, rules, cases) {
  const steps = stepsOf(reader);
  return { id: ID, meaning: MEANING, output: OUTPUT, telemetry: TELEMETRY, invokes: [EVALUATOR],
    ports: [{ name: 'native', platform: PORT, configuration: stepOf('native-values') },
      { name: 'hold', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.hold } },
      { name: 'ask', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.ask } },
      { name: 'evaluate', platform: 'generic-capability-invocation.v1', configuration: INVOKE },
      { name: 'compare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.compare } }],
    fixtures: cases.map(({ request, stored }) => ({ input: request, ...(stored ? { stored } : {}), expected: runOf(steps, rules, request, stored) })), holes: steps.holes };
}
