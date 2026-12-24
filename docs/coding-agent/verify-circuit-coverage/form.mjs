// verify-circuit-coverage's own steps, as the code reader reads them into SEJ by rule (../project-store/compile.mjs). It consumes one
// sej-source, the circuit with its bound ports, as the page sends it, and the project from the route; it produces circuit-coverage.v1, as
// the shared engine's coverageOf (live-circuit/circuit/sej/js/coverage.js) and Build's coverageDoc answer it. No model is asked.
//
//   prepare   the conditions and the contracts they read, handed to the walk
//   walk      leaf (walk.js): every path read, its contract, and a number's values around what it is compared with, in order
//   bounds    the values tried for each path its contract bounds: a constant's one, an enumeration's every member, a boolean's two, a
//             number's around; a path no contract bounds named as unbounded, never guessed
//   combine   leaf (combine.js): every combination of them, each as the input a condition reads
//   ask       the kernel asked to work out every condition on every input (cpython-written-steps-v1), with what the answer needs carried
//             and the cases it was asked, by their digest
//   evaluate  the generic invocation of cpython-written-steps-v1 (no step of the form: the catalogue's own port)
//   answer    circuit-coverage.v1: each input no condition holds for, with what each condition answered there (a refused one answers
//             nothing, as the engine's preview does), the circuit named by the digest of its SEJ as the project keeps it
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';

/** The circuit as the project keeps its file: its SEJ alone, without its ports, its fixtures and its feature. */
function kept(source) {
  return { id: source.id, given: source.given, steps: source.steps, outcomes: source.outcomes,
    ...(source.$schema == null ? {} : { $schema: source.$schema }), ...(source.revision == null ? {} : { revision: source.revision }),
    ...(source.shape == null ? {} : { shape: source.shape }), ...(source.intent == null ? {} : { intent: source.intent }),
    ...(source.named == null ? {} : { named: source.named }), ...(source.continues == null ? {} : { continues: source.continues }),
    ...(source.answer == null ? {} : { answer: source.answer }) };
}

export function prepare(given) {
  const source = given.request;
  return { outcomes: source.outcomes.filter((o) => o.when), steps: source.steps, providers: source.providers ?? [], given: source.given };
}

function valuesOf(read) {
  const schema = read.schema;
  if (schema === null) return null;
  if (read.fixed) return [schema.const];
  if (Array.isArray(schema.enum)) return schema.enum;
  if (schema.type === 'boolean') return [false, true];
  return read.around;
}

export function bounds(given, walked) {
  const reads = walked.reads.map((r) => ({ path: r.path, values: valuesOf(r) }));
  return { reads: reads.filter((r) => r.values !== null), unbounded: reads.filter((r) => r.values === null).map((r) => r.path) };
}

export function ask(given, combined) {
  const source = given.request;
  const outcomes = source.outcomes.filter((o) => o.when);
  const cases = combined.inputs.flatMap((i) => outcomes.map((o) => ({ id: [i.id, o.id].join('|'), expression: o.when, input: i.input })));
  return {
    executionTarget: 'cpython-written-steps-v1', executionNamespace: 'sidefx:capabilities', executionScenario: 'cpython-written-steps-v1', inputType: 'json',
    dispatchRequest: { cases, carry: { circuit: sha256(canonical(kept(source))), asked: sha256(canonical(cases)), reads: combined.reads, unbounded: combined.unbounded,
      inputs: combined.inputs.map((i) => ({ id: i.id, values: i.values })), outcomes: outcomes.map((o) => o.id) } },
  };
}

function conditionOf(values, id, outcome) {
  const found = values.find((v) => v.id === id) ?? null;
  return { outcome, value: found === null || found.refused === true ? null : found.value ?? null };
}

export function answer(given, evaluated) {
  const result = evaluated.result;
  const carry = result.carry;
  const gaps = carry.inputs.map((i) => ({ input: i.values, conditions: carry.outcomes.map((o) => conditionOf(result.values, [i.id, o].join('|'), o)) }))
    .filter((g) => !g.conditions.some((c) => c.value === true));
  return { contractId: 'circuit-coverage.v1', project: given.project, circuit: carry.circuit, reads: carry.reads, tried: carry.reads.length > 0 ? carry.inputs.length : 0,
    gaps, unbounded: carry.unbounded, status: gaps.length > 0 || carry.unbounded.length > 0 ? 'UNCOVERED' : 'COVERED' };
}
