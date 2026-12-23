// read-expression-into-sej, as the API catalogue's New capability form takes it (Declare the steps): the expression reader of the Edit scene.
// It consumes expression-draft.v1 with the expression-projection.v1 it was opened on, the working circuit (sej-source) and the language
// profile the draft names, and produces expression-change.v1. It reads by the profile's forms and never asks a model.
//
//   read     sej-expression-language-v1 (language.mjs, read-draft): the draft held to its projection, circuit and profile by digest, then
//            read by the platform's expression reader, realized by the Node language in memory.
//   answer   a transformation port: the change, from what read answered and the draft (steps.js, read by the linked reader into SEJ by rule).
//
// Its read step's provider is Node's, so its run is Node's. It invokes nothing. Its fixtures are the eight states the consumer fixtures
// name (read-expression-into-sej/states.json), each expecting the change the page answers there.
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { loweredSteps } from '../../../tools/frontend-kernel/page/lowered-steps.mjs';
import { PORT, runStep, stepOf } from './language.mjs';

export const ID = 'read-expression-into-sej', OUTPUT = 'expression-change.v1', TELEMETRY = 'agent.edit.read';
export const STEPS = 'docs/coding-agent/read-expression-into-sej/steps.js';
export const MEANING = 'Read one expression an engineer drafted in a language back into SEJ by the language profile\'s forms: unchanged where it reads back to the SEJ it came from, one SEJ edit at its pointer otherwise, or refused at the range it can\'t read, with why. The draft is held to the projection, circuit and profile it was written from, each by digest. No model is asked, no provider is added and nothing is written.';
/** Where answer reads each given: what read answered is its input, the draft the request's. */
export const FROM = { answer: { read: { from: 'input', path: '' }, draft: { from: 'root', path: 'draft' } } };

/** The answer step's expression, read by the linked reader and lowered. @param {any} reader linkedReader() */
export const answerOf = (reader) => loweredSteps(reader, STEPS, FROM).answer.expression;

/** What the command answers a request, each step worked as it is declared: qualification only. @param {any} answer @param {any} request */
export function runOf(answer, request) {
  const read = runStep('read-draft', request);
  return evaluate(answer, { input: read, root: request });
}

/** The capability as New capability takes it. @param {any} reader linkedReader() @param {any[]} requests its fixtures' inputs */
export function commandOf(reader, requests) {
  const answer = answerOf(reader);
  return { id: ID, meaning: MEANING, output: OUTPUT, telemetry: TELEMETRY, invokes: [],
    ports: [{ name: 'read', platform: PORT, configuration: stepOf('read-draft') },
      { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: answer } }],
    fixtures: requests.map((input) => ({ input, expected: runOf(answer, input) })) };
}
