// read-expression-into-sej, as the API catalogue's New capability form takes it (Declare the steps): the expression reader of the Edit scene.
// It consumes read-expression-into-sej-request.v1, the draft (expression-draft.v1) and the projection it names by digest
// (expression-projection.v1), each inline, and produces expression-change.v1. It reads by the profile's forms and never asks a model.
//
// It is a circuit of three steps, and only its leaf is a declared program (the owner's decision of 2026-12-23):
//   read     LEAF, sej-expression-language-v1 read-draft: the profile the draft names found by its digest among those the dependency pins,
//            the draft tokenized and parsed by its forms and its parse tree walked (expression.js readExpression), and the node at its
//            pointer (nodeAt). Text taken apart and recursion over a tree of any depth: no operator of the kernel's does either.
//   hold     the draft held to the projection by digest, the projection's revision, circuit and profile to the draft's, the draft's own
//            digest, and whether what was read is the SEJ it came from (hold.js, read by the linked reader into SEJ by rule).
//   answer   the change: CIRCUIT_UNREAD or PROFILE_UNKNOWN where the leaf couldn't read, DRAFT_STALE where the draft doesn't hold, else
//            refused with why in the profile's words, unchanged, or one SEJ edit (steps.js, by rule).
//
// Its leaf's provider is Node's, so its run is Node's. It invokes nothing. Its fixtures are the states the consumer fixtures name
// (states.json), each expecting the change the page answers there.
//
// Its input is the owner's read-expression-into-sej-request.v1 (2026-12-23): `contractId`, `draft` and `projection`, every member
// required, and nothing else. The profile is the declared dependency's, found by the digest the draft names. The circuit it reads the draft
// against (the given, the steps answered before the pointer, each provider's contract) is in neither document: the projection names it only
// by id and revision, and no member names a digest project-store could read it by. Until a member does, which is a row and consumer
// change for the owner, the leaf reads none and the command answers CIRCUIT_UNREAD; `runOf` can be handed the circuit project-store would
// answer, as a fixture mocks a read, to qualify the rest.
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { heldSteps } from '../../../tools/frontend-kernel/page/lowered-steps.mjs';
import { PORT, runStep, stepOf } from '../sej-expression-language-v1/language.mjs';
import * as holdCode from './hold.js';

export const ID = 'read-expression-into-sej', INPUT = 'read-expression-into-sej-request.v1', OUTPUT = 'expression-change.v1', TELEMETRY = 'agent.edit.read';
export const STEPS = 'docs/coding-agent/read-expression-into-sej/steps.js', HOLD = 'docs/coding-agent/read-expression-into-sej/hold.js';
export const MEANING = 'Read one expression an engineer drafted in a language back into SEJ by the language profile\'s forms: unchanged where it reads back to the SEJ it came from, one SEJ edit at its pointer otherwise, or refused at the range it can\'t read, with why. The draft is held to the projection it names by digest, and read by the profile it names by digest. No model is asked, no provider is added and nothing is written.';
/** Where each step reads its given: the step before's answer is its input, the request's documents are at root. */
export const FROM = {
  hold: { read: { from: 'input', path: '' }, draft: { from: 'root', path: 'draft' }, projection: { from: 'root', path: 'projection' } },
  answer: { held: { from: 'input', path: '' }, draft: { from: 'root', path: 'draft' }, projection: { from: 'root', path: 'projection' } },
};

/**
 * The steps the reader writes by rule, each lowered, and the holes it leaves: a step a rule doesn't write yet is null, with its holes named.
 * @param {any} reader linkedReader()
 */
export function stepsOf(reader) {
  const hold = heldSteps(reader, HOLD, FROM), answer = heldSteps(reader, STEPS, FROM);
  return { hold: hold.steps.hold?.expression ?? null, answer: answer.steps.answer?.expression ?? null, holes: [...hold.holes, ...answer.holes] };
}

/**
 * What the command answers a request, each step worked as it is declared; a step the reader doesn't write yet worked as its code:
 * qualification only. `stored` is what the form would read by digest once a member names it (`{ circuit }`), handed to the leaf as a
 * fixture mocks a read; without it the leaf reads nothing beyond the request. @param {any} steps stepsOf() @param {any} request @param {any} [stored]
 */
export function runOf(steps, request, stored = {}) {
  const read = runStep('read-draft', { ...request, ...stored });
  const held = steps.hold ? evaluate(steps.hold, { input: read, root: request }) : holdCode.hold(read, request.draft, request.projection);
  return evaluate(steps.answer, { input: held, root: request });
}

/**
 * The capability as New capability takes it, and the holes that keep it from publication: a port whose step the reader doesn't write yet
 * holds no expression. Each fixture is a request and what the form would read for it. @param {any} reader linkedReader() @param {{ request: any, stored?: any }[]} cases
 */
export function commandOf(reader, cases) {
  const steps = stepsOf(reader);
  return { id: ID, meaning: MEANING, output: OUTPUT, telemetry: TELEMETRY, invokes: [],
    ports: [{ name: 'read', platform: PORT, configuration: stepOf('read-draft') },
      { name: 'hold', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.hold } },
      { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.answer } }],
    fixtures: cases.map(({ request, stored }) => ({ input: request, ...(stored ? { stored } : {}), expected: runOf(steps, request, stored) })), holes: steps.holes };
}
