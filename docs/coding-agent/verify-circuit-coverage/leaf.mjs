// The Build commands' leaves, and their circuits run as the kernel runs a command's ports. A leaf is a program held in its step's configuration
// on the one shared dependency, sej-expression-language-v1 (docs/coding-agent/sej-expression-language-v1/language.mjs): the provider's entry
// holds only a guard that admits each program by its SHA-256, so nothing of a program stands in run-declared-graph's binding that every run
// reads. A leaf does only what the kernels' built-in operators can't: take text apart, walk a tree of any depth, sort, or carry a value over a
// list of any length (the kernels have no fold, and a transformation can't call itself). Every other step is SEJ the code reader writes by rule.
//
// Each program is a classic script in its command's folder: the step's input is its globals, and its last expression's value is its answer.
// Nothing is read outside its input, nothing is written and no other provider is reached. Qualification only: a fixture holds when the kernel
// runs it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { runPorts } from '../project-store/compile.mjs';
import { PROVIDER, PORT, declaration } from '../sej-expression-language-v1/language.mjs';

export { PROVIDER, PORT };
const OPTIONS = { timeout: 10000, contextCodeGeneration: { strings: false, wasm: false } };
export const sha = (/** @type {string} */ t) => 'sha256:' + createHash('sha256').update(t).digest('hex');

/** A leaf's program, as its file holds it. @param {URL} url */
export const programAt = (url) => readFileSync(url, 'utf8').replaceAll('\r\n', '\n');

/** A leaf's step: its port on the shared dependency, the program in its configuration. @param {string} name @param {string} program */
export const leafStep = (name, program) => ({ name, platform: PORT,
  configuration: { providerId: PROVIDER, dependency: { objectKind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id: PROVIDER }, program } });

/** A leaf run as its step runs it once admitted: in a fresh context, the step's input its globals, its answer as JSON. @param {string} program @param {any} input */
export function runLeaf(program, input) {
  return JSON.parse(JSON.stringify(new Script(program).runInNewContext(structuredClone(input ?? {}), OPTIONS) ?? null));
}

/** Which programs the dependency's guard admits today, as the declared step's guard works it out. @param {string[]} programs */
export function admitted(programs) {
  const [guard, run] = declaration().entry.operations[0].program;
  return programs.map((program) => new Script(guard.arguments[0].value).runInNewContext({ program }, run.arguments[1].value) === program);
}

/**
 * A command run as the kernel runs its ports: a transformation on the step before's answer with the command's input at root; a leaf on the
 * step before's answer as its globals; a generic invocation answered { executionTarget, disposition, result } and nothing else; a declared
 * read by the literal its statement selects. `invoked` answers each invocation's dispatch with its result.
 * @param {{ ports: any[] }} cmd @param {any} input @param {(dispatch: any) => any} [invoked]
 */
export function runCommand(cmd, input, invoked = () => assert.fail('no invocation is answered here')) {
  let state = input;
  for (const step of cmd.ports) {
    if (step.platform === 'sda-authority-transformation-port.v1') state = evaluate(step.configuration.expression, { input: state, root: input });
    else if (step.platform === PORT) state = runLeaf(step.configuration.program, state);
    else if (step.platform === 'generic-capability-invocation.v1') state = { executionTarget: state.executionTarget, disposition: 'terminated', result: invoked(state) };
    else state = runPorts({ ports: [step] }, state);
  }
  return state;
}

/** The kernels' evaluator's operators, as its port in sej.js names them, digits included. */
export const KERNEL_OPS = new Set([...readFileSync(new URL('../../../live-circuit/circuit/sej/js/sej.js', import.meta.url), 'utf8')
  .matchAll(/case '([a-z0-9-]+)'/g)].map((m) => m[1]).filter((op) => !['call', 'document-select'].includes(op)));
/** Every operator an expression uses that the kernels' evaluator doesn't evaluate. @param {any} x @param {Set<string>} [out] */
export function foreignOps(x, out = new Set()) {
  if (Array.isArray(x)) for (const v of x) foreignOps(v, out);
  else if (x && typeof x === 'object') {
    if (typeof x.op === 'string' && !KERNEL_OPS.has(x.op)) out.add(x.op);
    for (const v of Object.values(x)) foreignOps(v, out);
  }
  return out;
}
