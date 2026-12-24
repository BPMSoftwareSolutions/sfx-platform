// verify-circuit-coverage and its fixture twin, as the API catalogue's New capability form takes them (Declare the steps): its own steps read
// from form.mjs by rule (../project-store/compile.mjs), its two leaves walk.js and combine.js on sej-expression-language-v1 (leaf.mjs), and
// its child cpython-written-steps-v1, which works out every condition on the kernel. Nothing here is published or run.
//
//   verify-circuit-coverage           prepare · walk · bounds · combine · ask · evaluate (cpython-written-steps-v1) · answer
//   verify-circuit-coverage-fixture   the same steps, the child's answer for each fixture's circuit held by a declared read
//
// Its child is published, and activated, first; its leaves are admitted by the dependency's guard first. Its fixtures are the circuit the
// Build scene leaves and the changes its consumer fixtures make to it (tools/frontend-kernel/page/fixtures/consumers/verify-circuit-coverage.json),
// each ending in the coverage document it answers: COVERED or UNCOVERED, both the verifier's answer, never a refusal.
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { beatsOf, seek } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { worldOf, workOf } from '../../../live-circuit/circuit/agent/js/build.js';
import { linkedReader } from '../../../tools/frontend-kernel/writing/linked.mjs';
import { ID as EVALUATOR, rulesOf, answerOf as evaluatedBy } from '../cpython-written-steps-v1/form.mjs';
import { portsOf, mockedStep, INVOKE } from '../project-store/compile.mjs';
import { leafStep, programAt, runCommand } from './leaf.mjs';

export const ID = 'verify-circuit-coverage', TWIN = `${ID}-fixture`, OUTPUT = 'circuit-coverage.v1';
export const LEAVES = { walk: programAt(new URL('./walk.js', import.meta.url)), combine: programAt(new URL('./combine.js', import.meta.url)) };
const KEYS = ['$.dispatchRequest.carry.asked'];

export const D = bundle();
/** The circuit the Build scene leaves: its SEJ with its bound ports, as the project holds it. */
export function builtCircuit() {
  const building = /** @type {string} */ (Object.keys(D.scenes).find((id) => D.scenes[id].start?.build));
  const built = seek(D, building, beatsOf(D.scenes[building]).length);
  return { project: built.build.name, source: structuredClone(worldOf(D, workOf(built.build))[built.build.spec.id]) };
}
/** A JSON merge patch (RFC 7386). @param {any} target @param {any} patch @returns {any} */
const merge = (target, patch) => {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  const out = target && typeof target === 'object' && !Array.isArray(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) { if (v === null) delete out[k]; else out[k] = merge(out[k], v); }
  return out;
};
/** A value's members in reverse order, deep. @param {any} x @returns {any} */
export const reversed = (x) => Array.isArray(x) ? x.map(reversed) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, reversed(v)])) : x;
/**
 * The circuit changed as a consumer fixture changes it: its outcomes patched by id (null removes one, a when of null its condition), a bound
 * port's answer field by provider/field, or every member written in reverse order. @param {any} source @param {any} change
 */
export function changed(source, change = {}) {
  let src = structuredClone(source);
  if (change.outcomes) src.outcomes = src.outcomes.filter((/** @type {any} */ o) => change.outcomes[o.id] !== null).map((/** @type {any} */ o) => Object.hasOwn(change.outcomes, o.id) ? merge(o, change.outcomes[o.id]) : o);
  for (const [at, patch] of Object.entries(change.answers ?? {})) {
    const [provider, field] = at.split('/'), port = src.providers.find((/** @type {any} */ p) => p.id === provider);
    if (!port?.answer?.properties?.[field]) throw Error('NOT_FOUND: ' + at);
    port.answer.properties[field] = merge(port.answer.properties[field], patch);
  }
  return change.reordered ? reversed(src) : src;
}

/** The fixtures: the built circuit, and each change its consumer fixtures make to it that ends in the verifier's answer. */
export function fixtureCases() {
  const { project, source } = builtCircuit();
  const cases = [
    { id: 'covered', change: {}, ends: 'COVERED' },
    { id: 'compared-number', change: { outcomes: { EXCEPTION: { when: { op: 'greater-than', left: { op: 'path', path: 'decide.open' }, right: { op: 'literal', value: 2 } } } } }, ends: 'UNCOVERED' },
    { id: 'gap-named', change: { outcomes: { UNTRANSFORMED: { when: null } } }, ends: 'UNCOVERED' },
    { id: 'reordered', change: { reordered: true }, ends: 'COVERED' },
    { id: 'greatest-value', change: { answers: { 'propose-project-scenarios/unassigned': { maximum: 5 } } }, ends: 'COVERED' },
    { id: 'unbounded', change: { answers: { 'resolve-scenario-obligation/open': { type: 'string', minimum: null } } }, ends: 'UNCOVERED' },
  ];
  return cases.map((c) => ({ ...c, input: { project, request: changed(source, c.change) } }));
}

/** @type {Promise<any> | null} */
let rules = null;
/** The child's rules, read from its source by rule: what cpython-written-steps-v1's step holds. */
export const childRules = async () => (rules ??= linkedReader().then(rulesOf));
/** What the child answers a dispatch, worked by its own rules: the envelope's result. @param {any} r its rules @param {any} dispatch */
export const childAnswer = (r, dispatch) => evaluatedBy(r, dispatch.dispatchRequest);

/** The command and its twin, each as New capability takes it. */
export async function commandsOf() {
  const steps = await portsOf(new URL('./form.mjs', import.meta.url), ['prepare', 'bounds', 'ask', 'answer']);
  const r = await childRules(), evaluate = { name: 'evaluate', platform: 'generic-capability-invocation.v1', configuration: INVOKE };
  const own = (/** @type {any} */ invoke) => [steps.prepare, leafStep('walk', LEAVES.walk), steps.bounds, leafStep('combine', LEAVES.combine), steps.ask, invoke, steps.answer];
  const ports = own(evaluate), cases = fixtureCases();
  const answers = /** @type {[string, any][]} */ (cases.map((c) => {
    const dispatch = runCommand({ ports: ports.slice(0, 5) }, c.input);
    return [dispatch.dispatchRequest.carry.asked, { executionTarget: EVALUATOR, result: childAnswer(r, dispatch) }];
  }));
  const twin = own(mockedStep('evaluate', KEYS, [...new Map(answers)]));
  const fixtures = cases.map((c) => {
    const expected = runCommand({ ports: twin }, c.input);
    if (expected?.contractId !== OUTPUT || expected.status !== c.ends) throw Error(`FIXTURE_NOT_SUCCESS: ${c.id} ${JSON.stringify(expected).slice(0, 200)}`);
    return { input: c.input, expected };
  });
  const meaning = 'Find which inputs a circuit\'s outcomes leave unreached, by rule: every value an outcome\'s condition reads tried at each boundary its contract admits, every combination tried, each condition worked out by the kernel, and every input no condition holds for named with what each condition answered there; a value no contract bounds is named unbounded, never guessed. COVERED only when every input reaches an outcome and none is unbounded, the circuit named by the digest of its SEJ. No model is asked and nothing is written.';
  return [
    { id: ID, output: OUTPUT, telemetry: 'agent.build.cover', method: 'POST', path: '/projects/{project}/circuit-coverage', routeMeaning: 'Cover a circuit of the project: which inputs its outcomes leave unreached.',
      routeInput: { project: '$path.project', request: '$body' }, invokes: [EVALUATOR], ports, fixtures: [], meaning },
    { id: TWIN, output: OUTPUT, telemetry: 'agent.build.cover.fixture', invokes: [], ports: twin, fixtures,
      meaning: `The fixture twin of ${ID}: its steps as the capability declares them, with what cpython-written-steps-v1 answers for each fixture's cases held by a declared read, so each fixture runs on the kernel with only its data mocked and ends in the coverage it answers.` },
  ];
}

/** The command run on a circuit, its child answering by its own rules: qualification only. @param {any} command @param {any} input */
export async function covered(command, input) {
  const r = await childRules();
  return runCommand(command, input, (d) => childAnswer(r, d));
}
