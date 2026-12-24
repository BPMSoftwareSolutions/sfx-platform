// assemble-software and its fixture twin, as the API catalogue's New capability form takes them (Declare the steps): its own steps read
// from form.mjs by rule (../project-store/compile.mjs) and its leaf texts.js on sej-expression-language-v1 (../verify-circuit-coverage/leaf.mjs),
// twice: once before project-store keeps the manifest and once after, since a step after an invocation sees only its envelope. Nothing here
// is published or run.
//
//   assemble-software           files · texts · gate · keep (project-store) · again · retexts · answer
//   assemble-software-fixture   the same steps, project-store's answer held by a declared read for each fixture's request
//
// It invokes project-store, so project-store is published and activated first; its leaf is admitted by the dependency's guard first. Its
// input is { principalId, request }: the route's caller, and the body, assemble-software-request.v1 (the owner's decision of 2026-12-23).
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { beatsOf, seek } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { worldOf, workOf, runOf, buildRequest, coverageDoc } from '../../../live-circuit/circuit/agent/js/build.js';
import { portsOf, mockedStep, INVOKE } from '../project-store/compile.mjs';
import { CALLER } from '../project-store/command.mjs';
import { storeEnvelope } from '../keep-workspace-layout/command.mjs';
import { leafStep, programAt, runCommand } from '../verify-circuit-coverage/leaf.mjs';

export const ID = 'assemble-software', TWIN = `${ID}-fixture`, OUTPUT = 'software-build-result.v1', STORE = 'project-store', REQUEST = 'assemble-software-request.v1';
export const LEAVES = { texts: programAt(new URL('./texts.js', import.meta.url)) };
const KEYS = ['$.dispatchRequest.request.operation', '$.dispatchRequest.request.digest'];

export const D = bundle();
/** The state the Build scene ends on: the design's project, assembled. */
export function builtState() {
  const building = /** @type {string} */ (Object.keys(D.scenes).find((id) => D.scenes[id].start?.build));
  return seek(D, building, beatsOf(D.scenes[building]).length);
}
/** A circuit's SEJ alone, as its file keeps it. @param {any} src */
export const aloneOf = (src) => { const { providers: _p, examples: _e, feature: _f, ...rest } = src; return rest; };
/** A fixture's id in a run, from its label. @param {string} label */
export const fixtureId = (label) => String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * A fixture's run as the scenario runner keeps it (scenario-run.v1), from the run Build makes of it through its kernels: the circuit named
 * by the digest of its canonical SEJ, the outcome it reached beside the one it expects. @param {any} src @param {any} example @param {number} i
 */
export function fixtureRun(src, example, i) {
  const r = runOf(D, src, example), steps = /** @type {any[]} */ (r.steps);
  return { contractId: 'scenario-run.v1', run: `run-${i + 1}`, invocation: `invocation-${i + 1}`, mode: 'fixture', revision: sha256(canonical(src)),
    circuit: sha256(canonical(aloneOf(src))), fixture: fixtureId(example.label), inputRevision: sha256(canonical(example.given ?? {})),
    visits: [{ id: 'visit-1', scenario: src.id, kernel: 'node', answer: r.outcome ?? null, steps: steps.map((st) => st.name),
      calls: steps.flatMap((st) => (st.calls ?? []).map((/** @type {any} */ c) => ({ provider: st.provider ?? st.name, kernel: 'node', request: c.request ?? null, answer: c.answer ?? null, provenance: 'controlled' }))) }],
    outcome: r.holds ? example.expect.outcome : r.outcome ?? null, expected: example.expect.outcome, events: [] };
}

/** The request the design's Build sends to assemble the project as it ends: assemble-software-request.v1, every document inline. */
export function designRequest() {
  const s = builtState(), b = s.build, src = worldOf(D, workOf(b))[b.spec.id];
  const circuit = { ...src, providers: src.providers.map((/** @type {any} */ p) => D.ports.find((/** @type {any} */ x) => x.id === p.id)?.declared ?? p) };
  return { contractId: REQUEST, request: buildRequest(D, s), features: [b.spec], circuits: [circuit],
    runs: src.examples.map((/** @type {any} */ x, /** @type {number} */ i) => fixtureRun(src, x, i)), coverage: [coverageDoc(D, src, b.name)] };
}

/** The fixtures: the design's project assembled, and each way it stays unbuilt. Successes first. */
export function fixtureCases() {
  const base = designRequest(), [run0, ...rest] = base.runs;
  const failing = { ...run0, outcome: 'EXCEPTION' };
  return [
    { id: 'built', input: { principalId: CALLER, request: base }, ends: 'BUILT' },
    { id: 'fixture-failed', input: { principalId: CALLER, request: { ...base, runs: [failing, ...rest] } }, ends: 'UNBUILT', side: 'outcome' },
    { id: 'fixture-unrun', input: { principalId: CALLER, request: { ...base, runs: rest } }, ends: 'UNBUILT', side: 'outcome' },
    { id: 'uncovered', input: { principalId: CALLER, request: { ...base, coverage: [{ ...base.coverage[0], status: 'UNCOVERED' }] } }, ends: 'UNBUILT', side: 'uncovered' },
    { id: 'changed', input: { principalId: CALLER, request: { ...base, coverage: [{ ...base.coverage[0], circuit: sha256('another circuit') }] } }, ends: 'UNBUILT', side: 'changed' },
  ];
}

/** The command and its twin, each as New capability takes it. */
export async function commandsOf() {
  const steps = await portsOf(new URL('./form.mjs', import.meta.url), ['files', 'gate', 'again', 'answer']);
  const keep = { name: 'keep', platform: 'generic-capability-invocation.v1', configuration: INVOKE };
  const texts = leafStep('texts', LEAVES.texts), retexts = leafStep('retexts', LEAVES.texts);
  const meaning = 'Assemble a built project: the entry its interface declares and the manifest of every file by digest, kept for the signed-in engineer, BUILT only where every fixture held and every circuit is covered on its digest.';
  const kept = new Map();
  const answers = /** @type {[string, any][]} */ ([...new Map(fixtureCases().map((c) => {
    const dispatch = runCommand({ ports: [steps.files, texts, steps.gate] }, c.input);
    return [`${dispatch.dispatchRequest.request?.operation ?? ''}|${dispatch.dispatchRequest.request?.digest ?? ''}`, storeEnvelope(dispatch, kept)];
  })).entries()]);
  const ports = [steps.files, texts, steps.gate, keep, steps.again, retexts, steps.answer];
  const twin = [steps.files, texts, steps.gate, mockedStep('keep', KEYS, answers), steps.again, retexts, steps.answer];
  const fixtures = fixtureCases().map((c) => {
    const expected = runCommand({ ports: twin }, c.input);
    if (expected?.contractId !== OUTPUT || expected.status !== c.ends) throw Error(`FIXTURE_NOT_SUCCESS: ${c.id} ${JSON.stringify(expected).slice(0, 200)}`);
    return { input: c.input, expected };
  });
  return [
    { id: ID, output: OUTPUT, telemetry: 'agent.build.assemble', method: 'POST', path: '/software-builds', routeMeaning: 'Assemble a built project for the signed-in engineer: its request is assemble-software-request.v1.',
      routeInput: { principalId: '$caller.principalId', request: '$body' }, invokes: [STORE], ports, fixtures: [], meaning },
    { id: TWIN, output: OUTPUT, telemetry: 'agent.build.assemble.fixture', invokes: [], ports: twin, fixtures, meaning },
  ];
}

/** The command run as the kernel runs it, project-store answering as its own steps and identity's procedures do over what is kept.
 * @param {any} command @param {any} input @param {Map<string, any>} [kept] */
export const assembled = (command, input, kept = new Map()) => runCommand(command, input, (dispatch) => storeEnvelope(dispatch, kept).result);
