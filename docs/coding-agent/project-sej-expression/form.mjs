// project-sej-expression, as the API catalogue's New capability form takes it (Declare the steps): the language projector of the Edit and
// Prove scenes. It consumes a bare sej-source, as the Prove scene's row hands it, and writes the circuit in every language profile Project
// code serves, each expression's range mapped to its pointer and read back by the same profile. It writes by rule and never asks a model.
//
// It is a circuit of three steps, and only its leaf is a declared program (the owner's decision of 2026-12-23):
//   take      the sej-source handed on as the circuit the leaf reads (steps.js, read by the linked reader into SEJ by rule).
//   project   LEAF, sej-expression-language-v1 project-circuit: the circuit written by each pinned profile's forms (expression.js
//             projectCircuit, a recursion over the SEJ), and each expression's range taken out of the text and read back (readExpression),
//             beside the node at its pointer (nodeAt). Recursion over a tree of any depth and text taken apart: no operator of the
//             kernel's does either.
//   compose   each profile's projection and what read back (steps.js, by rule).
//
// Its leaf's provider is Node's, so its run is Node's. It invokes nothing. Its fixtures are the circuits of the states its consumer fixtures
// name (read-expression-into-sej/states.json).
//
// Its input is the sej-source alone, the document the Prove scene's row hands it. The profiles are no member of the request: the four Project
// code serves are pinned in the leaf's program, which the dependency admits by its digest. What expression-projection.v1 asks beyond that, a
// bare sej-source doesn't name: the working revision, the selected pointer and its range, and where the source is kept (the store's path
// names the project). The language scene's row hands circuit-language-edit-request.v1 or circuit-language-edit-result.v1 as alternatives,
// which the page answers REQUEST_UNCOMPOSED until the owner decides how they form one request; until then this is its input.
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { heldSteps } from '../../../tools/frontend-kernel/page/lowered-steps.mjs';
import { PORT, runStep, stepOf } from '../sej-expression-language-v1/language.mjs';
import * as code from './steps.js';

export const ID = 'project-sej-expression', OUTPUT = 'expression-projection.v1', TELEMETRY = 'agent.edit.project';
export const STEPS = 'docs/coding-agent/project-sej-expression/steps.js';
export const MEANING = 'Write a circuit in every language profile Project code serves, as each profile lays a file out, every expression\'s range mapped to its SEJ pointer and each part of it to its own, the source named by its digest, and read every expression back by the same profile to count how many come back as the SEJ they came from. The same circuit and profile always write the same source. No model is asked and nothing is written.';
/** Where each step reads its given: the step before's answer is its input. */
export const FROM = { take: { source: { from: 'input', path: '' } }, compose: { written: { from: 'input', path: '' } } };

/** The steps the reader writes by rule, each lowered, and the holes it leaves: a step a rule doesn't write yet is null. @param {any} reader linkedReader() */
export function stepsOf(reader) {
  const { steps, holes } = heldSteps(reader, STEPS, FROM);
  return { take: steps.take?.expression ?? null, compose: steps.compose?.expression ?? null, holes };
}

/** What the command answers a sej-source, each step worked as it is declared, a step the reader doesn't write yet as its code: qualification only. @param {any} steps stepsOf() @param {any} source */
export function runOf(steps, source) {
  const took = steps.take ? evaluate(steps.take, { input: source, root: source }) : code.take(source);
  const written = runStep('project-circuit', took);
  return steps.compose ? evaluate(steps.compose, { input: written, root: source }) : code.compose(written);
}

/** The capability as New capability takes it, and the holes that keep it from publication. @param {any} reader linkedReader() @param {any[]} sources its fixtures' inputs */
export function commandOf(reader, sources) {
  const steps = stepsOf(reader);
  return { id: ID, meaning: MEANING, output: OUTPUT, telemetry: TELEMETRY, invokes: [],
    ports: [{ name: 'take', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.take } },
      { name: 'project', platform: PORT, configuration: stepOf('project-circuit') },
      { name: 'compose', platform: 'sda-authority-transformation-port.v1', configuration: { expression: steps.compose } }],
    fixtures: sources.map((input) => ({ input, expected: runOf(steps, input) })), holes: steps.holes };
}
