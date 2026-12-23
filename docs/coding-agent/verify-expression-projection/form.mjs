// verify-expression-projection, as the API catalogue's New capability form takes it (Declare the steps): the projection verifier of the
// Edit scene. It consumes the change the reader answered (expression-change.v1), the draft it read (expression-draft.v1: the parse tree
// is the draft's, and a literal's decimal point is in its text, never in its SEJ), the working circuit and its fixtures, the profile, and
// what each fixture reached when the scenario runner replayed the candidate. It produces expression-verification.v1. It never evaluates
// SEJ itself: the kernel does, through its child cpython-written-steps-v1.
//
//   native     sej-expression-language-v1 (read-expression-into-sej/language.mjs, native-values): the change held to its draft, the draft
//              read again, and each node of it worked out by the language's own rules on every fixture's input; the cases for the kernel.
//   ask        a transformation port: the evaluator's request (steps.js, read by the linked reader into SEJ by rule).
//   evaluate   an invocation of cpython-written-steps-v1, which crosses to the Python kernel's value-graph provider.
//   compare    a transformation port: the verification, from the kernel's values and the runs (steps.js, by rule).
//
// Its native step's provider is Node's, so its run is Node's. Its child is published, and activated, first. Its fixtures are the states
// the consumer fixtures name where a change was compared (read-expression-into-sej/states.json).
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { loweredSteps } from '../../../tools/frontend-kernel/page/lowered-steps.mjs';
import { PORT, runStep, stepOf } from '../read-expression-into-sej/language.mjs';
import { ID as EVALUATOR, answerOf as evaluated } from '../cpython-written-steps-v1/form.mjs';

export const ID = 'verify-expression-projection', OUTPUT = 'expression-verification.v1', TELEMETRY = 'agent.edit.verify';
export const STEPS = 'docs/coding-agent/verify-expression-projection/steps.js';
export const MEANING = 'Check an expression read into SEJ against the language it was written in: work each node out by the language\'s own rules and have the kernel evaluate the same node, on every fixture\'s input, and name the first node where the two part, with both values. It holds only when every fixture reached its outcome and every node agreed, on the revision the change was read on. No model is asked and nothing is written.';
/** Where each step reads its given: the step before's answer is its input, the runs the request's. */
export const FROM = {
  ask: { cases: { from: 'input', path: 'cases' }, carry: { from: 'input', path: 'carry' } },
  compare: { result: { from: 'input', path: 'result' }, runs: { from: 'root', path: 'runs' } },
};
/** An invocation port, as every catalogue command's invocation is declared. */
const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };

/** The steps' expressions, read by the linked reader and lowered. @param {any} reader linkedReader() */
export function stepsOf(reader) {
  const steps = loweredSteps(reader, STEPS, FROM);
  return { ask: steps.ask.expression, compare: steps.compare.expression };
}

/**
 * What the command answers a request, each step worked as it is declared, the evaluator's answer as its own rules give it and handed on as
 * the envelope a step after an invocation sees: qualification only. @param {any} steps @param {any} rules the evaluator's @param {any} request
 */
export function runOf(steps, rules, request) {
  const native = runStep('native-values', request), asked = evaluate(steps.ask, { input: native, root: request });
  const envelope = { executionTarget: asked.executionTarget, disposition: 'terminated', result: evaluated(rules, asked.dispatchRequest) };
  return evaluate(steps.compare, { input: envelope, root: request });
}

/** The capability as New capability takes it. @param {any} reader linkedReader() @param {any} rules the evaluator's @param {any[]} requests its fixtures' inputs */
export function commandOf(reader, rules, requests) {
  const steps = stepsOf(reader);
  return { id: ID, meaning: MEANING, output: OUTPUT, telemetry: TELEMETRY, invokes: [EVALUATOR],
    ports: [{ name: 'native', platform: PORT, configuration: stepOf('native-values') },
      { name: 'ask', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.ask } },
      { name: 'evaluate', platform: 'generic-capability-invocation.v1', configuration: INVOKE },
      { name: 'compare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.compare } }],
    fixtures: requests.map((input) => ({ input, expected: runOf(steps, rules, input) })) };
}
