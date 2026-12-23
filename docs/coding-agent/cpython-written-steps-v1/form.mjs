// cpython-written-steps-v1: the evaluator every Edit and coverage command hands SEJ to as data, so that the kernel evaluates it and no
// caller does. Two declarations carry the one id, each in its own namespace:
//
//   the provider (sidefx:providers)       its entry and dependency, as sfx-api's tools/source_reading/chain.mjs declares them
//                                          (tools/readiness/provider.mjs): the Python kernel's own value-graph provider, the function every
//                                          real run's value steps go through, folding the steps a step's rules write over one carrier;
//   the capability (sidefx:capabilities)  one step on that provider's port, holding the rules that evaluate cases handed over as data
//                                          (rules.js, read by the linked reader into SEJ by rule). The projection verifier and the coverage
//                                          verifier name it in `invokes` and call it as their child.
//
// The provider is declared first; the capability is published, and activated, before any parent names it. Its one provider is Python's,
// so its run starts in Python, and a parent in another language crosses to it. It reads nothing outside its request, writes nothing and
// reaches no other provider. Its fixtures are the cases the Edit scene's verifications hand it (read-expression-into-sej/states.json).
// tools/frontend-kernel/page/expression-commands.test.mjs holds it.
import { gzipSync } from 'node:zlib';
import { PROVIDER, PORT, entry, dependency } from '../../../tools/readiness/provider.mjs';
import { loweredSteps } from '../../../tools/frontend-kernel/page/lowered-steps.mjs';
import { fold } from './value-graph.mjs';

export const ID = PROVIDER, OUTPUT = 'sej-evaluation.v1', TELEMETRY = 'agent.edit.evaluate';
export const RULES = 'docs/coding-agent/cpython-written-steps-v1/rules.js';
export { PROVIDER, PORT };
export const MEANING = 'Evaluate SEJ expressions handed over as data, each on its own input and apart from every other, with the Python kernel\'s own value-graph provider, and answer each one\'s value by its id, or that it refused there. What the caller carries comes back as it went. Nothing outside the request is read, nothing is written and no other provider is reached.';

/** The provider's declaration: its entry and its dependency, unchanged from the source that writes them. */
export const providerDeclaration = () => ({ entry, dependency });

/** The rules the capability's step holds, read by the linked reader and lowered. @param {any} reader linkedReader() */
export function rulesOf(reader) {
  const steps = loweredSteps(reader, RULES);
  return { write: steps.write.expression, read: steps.read.expression };
}
/** The rules as the step holds them: JSON, gzipped, in base64, the header's operating-system byte set, as run-objective-scenarios packs its own. @param {any} rules */
export function packed(rules) {
  const z = gzipSync(JSON.stringify(rules), { level: 9 });
  z[9] = 255;
  return z.toString('base64');
}
/** What the step answers a request, worked as the provider works it (value-graph.mjs): qualification only. @param {any} rules @param {any} request */
export const answerOf = (rules, request) => fold(rules, request);

/** The capability as New capability takes it. @param {any} reader linkedReader() @param {any[]} requests its fixtures' inputs */
export function commandOf(reader, requests) {
  const rules = rulesOf(reader);
  return { id: ID, meaning: MEANING, output: OUTPUT, telemetry: TELEMETRY, invokes: [],
    ports: [{ name: 'evaluate', platform: PORT, configuration: { rules: packed(rules) } }],
    fixtures: requests.map((input) => ({ input, expected: answerOf(rules, input) })) };
}
