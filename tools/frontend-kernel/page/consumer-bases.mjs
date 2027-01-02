// The real starting states Project code's consumer fixtures change (fixtures/consumers/*.json, contract:
// contracts/consumer-fixtures.schema.json), built from the kept design data as propose.test.mjs uses them, and the one
// change vocabulary that schema declares. Nothing here admits a run: every turn, model and adapter is local.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { pointsOf, sourceText } from '../../../live-circuit/circuit/agent/js/project-files.js';
import { act, apply, beatsOf, begin, ctx, initial, nativeEnd, repeatIssue, scenarioSej, seek, spansOf, standsOf, typedOf, typeIn } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { buildManifest, worldOf, workOf, coverageDoc, buildFiles, workingRevision } from '../../../live-circuit/circuit/agent/js/build.js';
import { proposalRequestOf, readScenarios, componentSourceOf, SCENARIOS } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { problems, inlined } from '../../../live-circuit/circuit/contract-check.js';
import SCENARIOS_FLOW from '../../../live-circuit/circuit/agent/frontend/contracts/flow/project-scenarios.v1.schema.json' with { type: 'json' };
import RESOLUTION_DOCUMENT from '../../../live-circuit/circuit/agent/frontend/contracts/resolution-document.schema.json' with { type: 'json' };
import COMPONENT_SOURCE from '../../../live-circuit/circuit/agent/frontend/contracts/flow/component-source.v1.schema.json' with { type: 'json' };
import { run } from '../../../docs/coding-agent/propose-project-scenarios/form.mjs';
import { turn, workingOf } from '../../../docs/coding-agent/transformation-agent/form.mjs';
import { digest, readPublished } from '../../../docs/coding-agent/publish-project-scenarios/form.mjs';
import { runScenarioCircuit } from '../../../live-circuit/circuit/kernel/js/run-scenario-circuit.js';
import { openDebug } from '../../../live-circuit/circuit/kernel/js/debug-session.js';
import { besidePause, joinInvocation } from '../../../live-circuit/circuit/agent/js/invocation-join.js';
import RUN_REQUEST from '../../../live-circuit/circuit/agent/frontend/contracts/flow/scenario-run-request.v1.schema.json' with { type: 'json' };
import DEBUG_SESSION from '../../../live-circuit/circuit/agent/frontend/contracts/flow/debug-session.v1.schema.json' with { type: 'json' };
import OBSERVATIONS from '../../../live-circuit/circuit/agent/frontend/contracts/flow/project-observations.v1.schema.json' with { type: 'json' };
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readPageProject } from '../../../live-circuit/circuit/agent/js/page-project.js';
import { linkedReader, attachmentOf } from '../writing/linked.mjs';
import { sejProblems } from '../validate-sej.mjs';
import { CIRCUIT, mine } from '../compose.mjs';
import FACTS from '../../../live-circuit/circuit/agent/frontend/contracts/flow/project-facts.v1.schema.json' with { type: 'json' };
import LANGUAGES from '../../../live-circuit/circuit/agent/data/languages.json' with { type: 'json' };
import { langDocs } from '../../../live-circuit/circuit/agent/js/language.js';
import { projectCircuit, readExpression, nodeAt, valueOf } from '../../../live-circuit/circuit/sej/js/expression.js';
import { preview } from '../../../live-circuit/circuit/sej/js/sej.js';
import COVERAGE from '../../../live-circuit/circuit/agent/frontend/contracts/flow/circuit-coverage.v1.schema.json' with { type: 'json' };
import EDIT_REQUEST from '../../../live-circuit/circuit/agent/frontend/contracts/flow/circuit-language-edit-request.v1.schema.json' with { type: 'json' };
import PROJECTION from '../../../live-circuit/circuit/agent/frontend/contracts/flow/expression-projection.v1.schema.json' with { type: 'json' };
import DRAFT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/expression-draft.v1.schema.json' with { type: 'json' };
import CHANGE from '../../../live-circuit/circuit/agent/frontend/contracts/flow/expression-change.v1.schema.json' with { type: 'json' };
import VERIFICATION from '../../../live-circuit/circuit/agent/frontend/contracts/flow/expression-verification.v1.schema.json' with { type: 'json' };
import DECISION from '../../../live-circuit/circuit/agent/frontend/contracts/flow/edit-decision.v1.schema.json' with { type: 'json' };
import EDIT_RESULT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/circuit-language-edit-result.v1.schema.json' with { type: 'json' };
import LAYOUT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/workspace-layout.v1.schema.json' with { type: 'json' };
import ARRANGEMENT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/workspace-arrangement.v1.schema.json' with { type: 'json' };
import WINDOWS from '../../../live-circuit/circuit/sej/contracts/windows.schema.json' with { type: 'json' };
import { hold as layoutHold, answer as layoutAnswer } from '../../../docs/coding-agent/keep-workspace-layout/form.mjs';
import { storeEnvelope, arrangementOf } from '../../../docs/coding-agent/keep-workspace-layout/command.mjs';
import { CALLER } from '../../../docs/coding-agent/project-store/command.mjs';
import BUILD_RESULT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/software-build-result.v1.schema.json' with { type: 'json' };
import BUILD_MANIFEST from '../../../live-circuit/circuit/agent/frontend/contracts/flow/software-manifest.v1.schema.json' with { type: 'json' };
import { commandsOf as assemblerCommands, designRequest } from '../../../docs/coding-agent/assemble-software/command.mjs';
import { runCommand, runLeaf } from '../../../docs/coding-agent/verify-circuit-coverage/leaf.mjs';
import { program as gherkinLeaf } from '../../../docs/coding-agent/compile-gherkin/parse.mjs';
import { fileOf as nativeFile, filesOf as nativeFiles, namesOf, natData, natDocs, natField, natFrames, natPress, projectsOf as nativeProjects, put, readRule, ruleKey, ruleSource, sourceContext, sourceRevision, verifiedNow, comparisonOf, natGuidance } from '../../../live-circuit/circuit/agent/js/native.js';
import NATIVE_REQUEST from '../../../live-circuit/circuit/agent/frontend/contracts/flow/native-project-request.v1.schema.json' with { type: 'json' };
import NATIVE_CONTEXT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/native-source-context.v1.schema.json' with { type: 'json' };
import NATIVE_BUILD from '../../../live-circuit/circuit/agent/frontend/contracts/flow/native-build.v1.schema.json' with { type: 'json' };
import PROJECT_RESULT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/native-project-result.v1.schema.json' with { type: 'json' };
import WALK_STEP from '../../../live-circuit/circuit/agent/frontend/contracts/flow/walkthrough-step.v1.schema.json' with { type: 'json' };
import WALK_SEEN from '../../../live-circuit/circuit/agent/frontend/contracts/flow/walkthrough-observation.v1.schema.json' with { type: 'json' };
import NATIVE_RUN from '../../../live-circuit/circuit/agent/frontend/contracts/flow/native-run-request.v1.schema.json' with { type: 'json' };
import RUN_ADMISSION from '../../../live-circuit/circuit/agent/frontend/contracts/flow/run-admission.v1.schema.json' with { type: 'json' };
import REC_REQUEST from '../../../live-circuit/circuit/agent/frontend/contracts/flow/recording-request.v1.schema.json' with { type: 'json' };
import RECORDING from '../../../live-circuit/circuit/agent/frontend/contracts/flow/recording.v1.schema.json' with { type: 'json' };
import RULE_READING from '../../../live-circuit/circuit/agent/frontend/contracts/flow/rule-reading.v1.schema.json' with { type: 'json' };
import COMPARISON from '../../../live-circuit/circuit/agent/frontend/contracts/flow/native-comparison.v1.schema.json' with { type: 'json' };
import VIDEO from '../../../live-circuit/circuit/agent/frontend/contracts/flow/walkthrough-video.v1.schema.json' with { type: 'json' };

export const D = bundle(), R = ctx(D), first = D.project.revisions[0], rev = first.id;
// The code reader's answer for every file of the project: the catalogue's command as this machine runs it (writing/linked.mjs), each
// file asked by the page reader. The modules it links from the entry are the kept reading's, rule for rule, so its inventory is of the
// revision every turn reads.
const reader = await linkedReader(), controller = await readFile(resolve(CIRCUIT, 'kernel/js/controller.js'), 'utf8');
const readCode = files => readPageProject({ entry: D.project.from.entry, files, attach: (path, source) => attachmentOf({ path, name: path, source }),
  invoke: async request => ({ output: reader.read(request), runId: 'local-' + request.file.path }), contract: sejProblems,
  kernel: mine('data/kernel.json'), languages: LANGUAGES.languages, controllerDigest: sha256(controller.replaceAll('\r\n', '\n')) });
export const readAll = await readCode(D.code);
for (const m of D.taken[first.taken.file].modules) {
  assert.equal(canonical(readAll.page.modules.find(x => x.path === m.path)?.written.sources), canonical(m.written.sources), m.path);
}
export const reading = { inventory: readAll.inventory, unread: readAll.unread };
export const state = initial(D, 'transform'), current = R.world(rev);
export const request = proposalRequestOf({ requestId: randomUUID(), project: D.project.id, entry: D.project.from.entry,
  files: D.code, revision: { ...current, page: D.taken[first.taken.file] } });
export const scopes = { ...state, observed: [rev], resolved: [rev] };
export const replies = [];
// Test-only model data. The design marks these answers simulated. They never enter a publication.
export function reply(admission, value) {
  const { requestId, requestLineage } = admission.input;
  return { requestId, receipt: { requestId, requestLineage, httpStatus: 200 },
    carrierType: 'governed-model-response-evidence.v1', disposition: 'MODEL_RESPONSE_OBTAINED',
    response: { format: 'json', structuredValue: value } };
}
export const alternatives = recommendation => ({ recommendation,
  obligations: D.obligations.obligations.filter(d => recommendation.candidates.includes(d.id)) });
const asked = admission => JSON.parse(admission.input.modelRequest.interaction.messages[1].content);
// Cloud storage as a turn keeps its documents there: written only where absent, read back by where it was written.
export function memoryStore(kept = new Map()) {
  return { get: async key => kept.get(key) ?? null, putIfAbsent: async (key, text) => { if (!kept.has(key)) kept.set(key, text); else assert.equal(kept.get(key), text); } };
}
// The agent a turn runs as: the software Build assembled, by its software-manifest.v1 digest, the Build scene played to its end.
const building = Object.keys(D.scenes).find(id => D.scenes[id].start?.build);
export const built = seek(D, building, beatsOf(D.scenes[building]).length);
export const agent = sha256(canonical(buildManifest(D, built)));
export const services = {
  store: memoryStore(),
  observe: () => assert.fail('the SEJ digest already has evidence'),
  bind: ({ obligation }) => D.obligations.supplied.find(b => b.obligation === obligation),
  ask: (admission, consumer) => {
    const body = asked(admission);
    assert.equal(body.consumer, consumer);
    assert.equal(body.files, undefined);
    const output = reply(admission, body.trigger
      ? alternatives(D.inference.inferences.find(i => i.action === body.trigger.action)) : D.wording.scenarios);
    replies.push(output);
    return output;
  },
};
export const options = { D, state: scopes, services, accounts: D.inference.accounts, ...reading };
export const off = await run(request, options);
export const on = await run(request, { ...options, wording: true });
export const verified = initial(D, 'verify');

// Each scene's request as the circuit view sends it: exactly its feature's input, under its input contract's id.
const requestOf = (scene, fields) => ({ contractId: D.experience.features.find(f => f.scene === scene).feature.input.contract, ...fields });
// Verify's names the working project its cases run, by its working-project.v1 digest, as the project editor holds it.
export const verifyRequest = (doc, data = D, s = verified) => requestOf('verify', { revision: doc.revision, scenarios: digest(doc), working: workingOf(data, s) });
// Transform's: the repository by its owner and name on its host, at the commit it was imported from.
export const transformRequest = requestOf('transform', { repository: D.project.from.repo, revision: D.project.from.commit });
export const check = (data, s) => turn('verify', verifyRequest(ctx(data).document(s), data, s), { D: data, state: s });
export function fixtureServices() {
  const kept = new Map(), declared = [], retained = [];
  return {
    kept, declared, retained,
    store: memoryStore(kept),
    approve: ({ authorization }) => authorization?.by === approver,
    declare: ({ revision, obligation }) => {
      declared.push(obligation.id);
      return { revision, obligation: obligation.id, digest: digest(obligation) };
    },
    retain: ({ project, revision, action, obligation }) => {
      retained.push(action);
      return { project, revision, action, obligation };
    }
  };
}
// The engineer's one approval: the verified scenarios document by its digest, who approved it and when.
export const approver = randomUUID();
export const publicationRequest = proof => requestOf('publish', { revision: proof.revision, verification: digest(proof),
  authorization: { pattern: proof.scenarios, by: approver, at: new Date().toISOString() } });

// Debug: the design's failing revision, its reviewed repair and the failure reproduced from its own fixture.
export const broken = initial(D, 'debug'), repair = D.project.repairs.find(x => x.failure === broken.rev);
export const fixed = { ...broken, rev: repair.candidate, resolved: [...broken.resolved, repair.candidate] };
export const scenario = s => R.document(s).scenarios.find(sc => sc.obligation === repair.obligation);
export const circuit = s => sha256(sourceText(scenarioSej(D, scenario(s))));
// The failing fixture as Debug's request carries it: its input, the answers it controls, the outcome it expects and what was observed.
const issue = repeatIssue(D, broken, repair), observed = R.observations(broken.rev)[repair.action][repair.fixture];
export const debugRequest = requestOf('debug', { revision: R.world(broken.rev).digest, circuit: circuit(broken),
  evidence: { kind: 'fixture', id: repair.fixture, input: { action: repair.action, fixture: repair.fixture }, answers: {},
    expected: issue.expect, observed: { outcome: issue.outcome, effects: [observed.change].filter(e => typeof e === 'string') } } });
export const reproduce = args => {
  const s = args.revision === debugRequest.revision ? broken : fixed;
  const r = repeatIssue(D, s, repair);
  return { ...args, run: randomUUID(), scenario: scenario(s).id, operation: repair.operation, source: repair.source,
    kernel: r.kernel, fixture: repair.fixture, input: { action: repair.action, fixture: repair.fixture },
    expected: r.expect, actual: r.outcome };
};
// The review is component-source.v1: the failing operation's original lines at the commit the project was imported at. The agent's fix
// says why it repairs the failure in the kept repair's own words.
export const reviewedFix = (failure, source) => {
  assert.equal(source.commit, D.project.from.commit);
  assert.ok(source.spans.some(({ lines: [from, to] }) => from <= repair.line && repair.line <= to));
  return { D, state: fixed, revision: R.world(fixed.rev).digest, circuit: circuit(fixed), reason: repair.reason };
};
// Debug as the engineer works it: the turn proposes a repair, the engineer approves that repair by its digest, and the next turn applies it.
export async function approvedDebug(request, context, more = {}) {
  const proposed = await turn('debug', request, context);
  if (proposed.reason !== 'REVIEW_REQUIRED' || !proposed.repair) return proposed;
  return turn('debug', { ...request, approval: { repair: proposed.repair, by: approver, at: new Date().toISOString() } }, { ...context, ...more });
}

// Execute: the verified project published and read back, its entry circuit, the case its recorded output ran, and an
// adapter answering each external call with the kept observation of its circuit's action for a case: a declared answer, never the
// bound provider's own.
const cli = info => ({ ...info, kind: 'cli', command: info.circuit, stdout: canonical(info.input), stderr: '', exitCode: 0 });
export const adapterOf = (project, input, kase, mode) => ({
  mode,
  effect(call) {
    assert.deepEqual(call.input, input);
    const member = project.record.document.scenarios.find(s => s.id === call.circuit);
    return { ...call, answer: R.observations(rev)[member.actions[0]][kase], provenance: 'controlled' };
  },
  output: cli
});
let published;
export async function executeBase() {
  published ??= (async () => {
    const effects = fixtureServices();
    const publication = await turn('publish', publicationRequest(await check(D, verified)), { D, state: verified, services: effects });
    const project = await readPublished(D, publication, effects.store);
    const entry = project.record.manifest.files.find(f => f.calls?.length);
    const source = project.record.artifacts.find(a => a.path === entry.path);
    const sc = project.record.document.scenarios.find(s => s.id === source.scenario);
    const recorded = D.output.records.find(o => o.circuit === sc.id && o.file && o.file.text === o.payload);
    const fixture = recorded.run;
    const input = Object.fromEntries(sc.input.fields.map(field => [field.name, randomUUID()]));
    // What the circuit view sends the scenario runner for a fixture: scenario-run-request.v1, its input by its digest.
    const request = { contractId: RUN_REQUEST.properties.contractId.const, circuit: entry.digest, mode: 'fixture', fixture, input, inputRevision: sha256(canonical(input)) };
    return { effects, publication, project, entry, sc, recorded, fixture, input, request, adapter: adapterOf(project, input, fixture, request.mode) };
  })();
  return published;
}

// Debug: a session as the project editor sends it (debug-session.v1) on the same publication. Its breakpoint and condition are the ones a
// scene's beats keep in the editor, replayed until one with a condition stands; its circuit is that breakpoint's file, every fixture of it in
// turn. What each fixture's run is given, and the screen after each of its steps, are what the project's own code drew on that fixture at
// the publication's revision (data/screens.json); every external call is answered as Execute's are.
const debugging = new Map();
/** @param {string} scene */
export function debugBase(scene) {
  if (!debugging.has(scene)) debugging.set(scene, (async () => {
    const B = await executeBase(), record = B.project.record, beats = beatsOf(D.scenes[scene]);
    let s = initial(D, scene), point;
    for (let k = 0; k < beats.length && !point; k++) {
      s = begin(D, s, k);
      for (const a of beats[k].do) s = a.click ? apply(D, s, a.click) : a.type ? typeIn(s, a.type, typedOf(D, s, a), D) : s;
      point = pointsOf(s.ide).find(p => p.condition);
    }
    assert.ok(point, `the ${scene} scene keeps no breakpoint with a condition`);
    const breakpoint = { file: point.path, step: point.step, condition: JSON.parse(point.condition) };
    const entry = record.manifest.files.find(f => f.path === breakpoint.file && f.calls);
    const circuit = record.artifacts.find(a => a.path === entry?.path)?.scenario, sc = record.document.scenarios.find(x => x.id === circuit);
    assert.ok(sc, `${breakpoint.file} is no circuit the publication holds`);
    const session = { contractId: DEBUG_SESSION.properties.contractId.const, revision: record.revision, circuit: entry.digest,
      fixtures: sc.fixtures.map(f => f.case), command: 'start', breakpoints: [breakpoint] };
    return { B, record, sources: B.project.sources, breakpoint, entry, circuit, sc, session, screens: D.screens };
  })());
  return debugging.get(scene);
}
/**
 * The adapter a debugging session runs each fixture with: the given the project's own code handed the circuit on that fixture, every
 * external answer as Execute's adapter gives it, and what the user sees after each step. A UI project's screen is the frame the project's
 * own code drew there at this revision; a command-line project's (kind 'cli') is the terminal this adapter writes, a line for each answer it
 * gave, each kept in `kept` by its digest as it is captured. `patch` changes each capture it answers.
 */
export function debugAdapter(X, kind = 'ui', kept = { captures: [], frames: {} }, patch = undefined) {
  const drawn = at => X.screens.captures.find(c => c.digest === at.revision && c.circuit === at.circuit && c.case === at.fixture);
  return ({ fixture }) => {
    const given = drawn({ revision: X.record.revision, circuit: X.circuit, fixture })?.given;
    const inner = adapterOf(X.B.project, given, fixture, 'fixture'), answered = [];
    const page = at => {
      const c = drawn(at), frame = !c ? null : !at.after ? c.before : Object.hasOwn(c.after, at.after) ? c.after[at.after] : null;
      return frame ? { ...at, kind: c.kind, frame } : null;
    };
    const terminal = at => {
      const shown = { command: at.circuit, stdout: answered.map(a => canonical(a) + '\n').join(''), stderr: '' }, frame = sha256(canonical(shown));
      let c = kept.captures.find(x => x.digest === at.revision && x.circuit === at.circuit && x.case === at.fixture);
      if (!c) kept.captures.push(c = { digest: at.revision, circuit: at.circuit, case: at.fixture, kind, given: structuredClone(given), after: {} });
      if (at.after) c.after[at.after] = frame; else c.before = frame;
      kept.frames[frame] = shown;
      return { ...at, kind, frame };
    };
    return {
      mode: 'fixture', given: () => structuredClone(given), output: inner.output,
      effect: call => { const reply = inner.effect(call); answered.push(reply.answer); return reply; },
      capture: at => { const reply = kind === 'cli' ? terminal(at) : page(at); return reply && merge(reply, patch); },
    };
  };
}

// ------------------------------------------------------------------ the change vocabulary

/** A JSON merge patch (RFC 7386): null removes a member, an array or a value replaces. */
export const merge = (target, patch) => {
  if (patch === undefined) return target;
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  const out = target && typeof target === 'object' && !Array.isArray(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) if (v === null) delete out[k]; else out[k] = merge(out[k], v);
  return out;
};
/** A list patched by its members' ids: null removes a member. */
const keyed = (xs, patch, key = 'id') => !patch ? xs : xs.filter(x => patch[x[key]] !== null).map(x => Object.hasOwn(patch, x[key]) ? merge(x, patch[x[key]]) : x);
const fieldsOf = (o, patch) => !patch ? o : { ...o, spec: { ...o.spec, input: { ...o.spec.input, fields: o.spec.input.fields.map(f =>
  Object.hasOwn(patch, o.id + '/' + f.name) ? { ...f, schema: merge(f.schema, patch[o.id + '/' + f.name]) } : f) } } };
/** The design data with a fixture's `data` change, observations at a revision handed in as the observe step hands them. */
export function dataOf(patch, at = rev) {
  if (!patch || !Object.keys(patch).length) return D;
  const data = { ...D };
  if (patch.observations) data.observations = { [R.world(at).digest]: merge(structuredClone(R.observations(at)), patch.observations) };
  if (patch.traces) data.assembly = { ...D.assembly, runs: { ...D.assembly.runs, traces: D.assembly.runs.traces.map(t => ({ ...t, visits: keyed(t.visits, patch.traces[t.test]) })) } };
  if (patch.fixtures) data.fixtures = { ...D.fixtures, fixtures: keyed(D.fixtures.fixtures, patch.fixtures) };
  if (patch.obligations || patch.fields) data.obligations = { ...D.obligations, obligations: keyed(D.obligations.obligations, patch.obligations).map(o => fieldsOf(o, patch.fields)) };
  if (patch.outcomes) data.experience = { ...D.experience, features: D.experience.features.map(f => ({ ...f, feature: { ...f.feature, outcomes: keyed(f.feature.outcomes, patch.outcomes[f.scene]) } })) };
  if (patch.sources) data.taken = Object.fromEntries(Object.entries(D.taken).map(([k, t]) => [k, { ...t, modules: t.modules.map(m => ({ ...m, written: { ...m.written,
    sources: merge(m.written.sources, Object.fromEntries(Object.entries(patch.sources).filter(([id]) => m.written.sources[id]))) } })) }]));
  if (patch.kernels) data.cm = { ...D.cm, kernels: { ...D.cm.kernels, kernels: keyed(D.cm.kernels.kernels, patch.kernels) } };
  if (patch.ruleset) data.ruleset = merge(D.ruleset, patch.ruleset);
  return data;
}

// ------------------------------------------------------------------ the subjects

/** Transform's failure: no choice open, yet steps left unplaced. */
const transformFailure = D.experience.features.find(f => f.scene === 'transform').feature.outcomes.find(o => o.classification === 'failure')?.id;
/**
 * A Transform that leaves steps unplaced names each one: every file the reader left unread, by path, in its coverage, and nothing else;
 * and the scenarios document it names by digest, kept where its documents say and read back as written, listing the steps no scenario
 * claims as many as its coverage counts. Else it is refused.
 * @param {any} answer @param {{ unread: { path: string }[] }} read
 */
async function unplacedNamed(answer, read) {
  const { coverage } = answer, paths = read.unread.map(u => u.path).sort();
  if (canonical([...coverage.unread].sort()) !== canonical(paths)) throw Error('UNNAMED_STEPS: ' + canonical({ named: coverage.unread, unread: paths }));
  const kept = answer.documents.find(d => d.digest === answer.scenarios), text = kept && await services.store.get(kept.at);
  const doc = typeof text === 'string' ? JSON.parse(text) : null;
  if (!doc || digest(doc) !== answer.scenarios || doc.coverage.unassigned !== coverage.unassigned ||
      doc.unassigned.reduce((n, u) => n + u.steps, 0) !== coverage.unassigned) throw Error('UNNAMED_STEPS: ' + answer.scenarios);
  if (!coverage.unassigned && !coverage.unread.length) throw Error('NOTHING_UNPLACED');
}

/**
 * A turn of the agent at a scene, its request and state the scene's own, its models' questions kept as they were handed. A Transform turn
 * reads the project as its read service hands it: every file, patched as `files` says, read by the code reader and proposed from. Where
 * it leaves steps unplaced, it names each one: every file the reader left unread in its coverage, and every step no scenario claims in the
 * scenarios document it keeps and names by digest, else it is refused.
 */
async function turnOf({ scene, subject, change }, questions) {
  const s0 = initial(D, scene), s = merge(scene === 'transform' ? scopes : s0, change.state);
  let data = dataOf(change.data, s0.rev), read0 = reading, asking = request;
  if (change.files) {
    const files = merge(D.code, change.files), answer = await readCode(files);
    read0 = { inventory: answer.inventory, unread: answer.unread };
    data = { ...data, code: files };
    asking = proposalRequestOf({ requestId: randomUUID(), project: D.project.id, entry: D.project.from.entry, files, revision: { ...current, page: D.taken[first.taken.file] } });
  }
  if (scene === 'transform') {
    const ask = (admission, consumer) => {
      const body = asked(admission);
      assert.equal(body.consumer, consumer);
      questions.push(admission.input.modelRequest.interaction.messages[1].content);
      if (!body.trigger) return reply(admission, merge(D.wording.scenarios, subject === 'wording' ? change.reply : undefined));
      const { obligations: named, ...patch } = subject === 'inference' ? change.reply ?? {} : {};
      const value = merge(alternatives(D.inference.inferences.find(i => i.action === body.trigger.action)), patch);
      // A model names its candidates as it was shown them: from the changed data where it holds them.
      if (named) value.obligations = named.map(id => [data, D].map(x => x.obligations.obligations.find(o => o.id === id)).find(Boolean));
      return reply(admission, value);
    };
    const read = () => ({ ...options, ...read0, D: data, state: s, request: asking, wording: subject === 'wording' });
    // What the agent hands back beside its outcome (the reading, its SEJ and the documents), as the page reads the turn.
    const handed = /** @type {any[]} */ ([]);
    const answer = await turn(scene, merge(transformRequest, change.request),
      { D: data, agent, services: { ...services, ask, read, current: () => true, hand: (/** @type {any} */ x) => handed.push(x) } });
    if (answer.status === transformFailure) await unplacedNamed(answer, read0);
    return { answer, handed: handed[0], code: data.code };
  }
  if (scene === 'verify') {
    const answer = await turn(scene, merge(verifyRequest(ctx(data).document(s0), data, s0), change.request), { D: data, state: s });
    // A verification that doesn't hold says why on the first row that doesn't.
    return { answer, reason: [...answer.cases, ...answer.handoffs].find(r => !r.holds)?.reason };
  }
  if (scene === 'publish') {
    const effects = fixtureServices(), proof = await check(data, s0);
    try { return { answer: await turn(scene, merge(publicationRequest(proof), change.request), { D: data, state: s, services: effects }) }; }
    catch (e) { if (effects.kept.size || effects.declared.length || effects.retained.length) throw Error('EFFECT_BEFORE_REFUSAL'); throw e; }
  }
  if (scene === 'debug') {
    const { reproduce: first, retry, reviewedFix: fix } = change.services ?? {};
    const again = args => args.revision === debugRequest.revision ? (first === null ? null : merge(reproduce(args), first)) : merge(reproduce(args), retry);
    const review = (failure, source) => ({ ...reviewedFix(failure, source), ...(fix ? { D: dataOf(fix.data) } : {}) });
    return { answer: await approvedDebug(merge(debugRequest, change.request), { D: data, state: s, services: { reproduce: again, reviewedFix: review } }) };
  }
  // Execute is no agent turn: its request goes from the circuit view straight to the scenario runner (the subject runner), and the
  // agent asked to run it refuses.
  const B = await executeBase();
  return { answer: await turn(scene, merge(B.request, change.request), { D: data, publication: B.publication, services: B.effects }) };
}

/**
 * Execute as the circuit view sends it: the request straight to the scenario runner on the agent's own publication, read back by
 * digest, and each invocation it kept joined by the run overlay (invocation-join). A fixture set runs every published case from its own
 * fresh working copy, each answered with its own observations or as `answer` says, and ends on its first unexecuted case.
 */
async function runnerOf({ change }) {
  const B = await executeBase(), data = dataOf(change.data), record = structuredClone(B.project.record);
  for (const [at, patch] of Object.entries(change.published?.operations ?? {})) {
    const [id, op] = at.split('/'), sc = record.document.scenarios.find(x => x.id === id);
    sc.operations = keyed(sc.operations, { [op]: patch });
  }
  const sources = new Map([...B.project.sources].filter(([id]) => change.published?.sources?.[id] !== null));
  const fresh = () => Object.fromEntries(B.sc.input.fields.map(f => [f.name, randomUUID()]));
  const { input: given, ...patch } = change.request ?? {}, suite = patch.mode === 'suite';
  const set = suite ? JSON.parse(B.project.restored.get(B.entry.fixtures)).map(f => f.id) : [];
  const input = merge(suite ? Object.fromEntries(set.map(id => [id, fresh()])) : fresh(), given);
  const named = { file: record.manifest.files.find(f => f.digest && !f.calls)?.digest, unpublished: sha256(canonical(input)) };
  const req = merge({ ...B.request, input, inputRevision: sha256(canonical(input)), ...(suite ? { fixture: B.sc.id } : {}) }, patch);
  if (change.circuit) req.circuit = named[change.circuit];
  const adapter = change.adapter === null ? null : ({ mode, fixture }) => {
    const kase = suite ? fixture : B.fixture, to = suite ? change.answer?.[kase] : undefined;
    const base = adapterOf(B.project, suite ? input[kase] : input, to ?? kase, change.adapter?.mode ?? (mode === 'project' ? mode : 'fixture')), handed = [];
    if (to === null) base.effect = () => null;
    const shown = info => ({ ...info, kind: 'ui', ui: B.recorded.ui, file: { ...B.recorded.file, visit: info.root } });
    let effect = 'effect' in change ? (change.effect === null ? () => null : call => merge(base.effect(call), change.effect)) : base.effect;
    // An adapter that changes everything it is handed, and every answer it gave before, once each call is answered.
    if (change.meddle) effect = (inner => call => {
      const out = inner(call), answer = structuredClone(out.answer);
      call.binding?.splice(0, call.binding.length);
      for (const k of Object.keys(call.input)) call.input[k] = randomUUID();
      for (const earlier of [...Object.values(call.answers ?? {}), ...handed]) if (earlier && typeof earlier === 'object') earlier[D.ruleset.scenario.change] = randomUUID();
      handed.push(answer);
      return { ...out, answer };
    })(effect);
    const output = change.shown ? shown : base.output;
    return { ...base, effect, output: 'output' in change ? (change.output === null ? () => null : info => merge(output(info), change.output)) : output };
  };
  const before = canonical(record), ran = await runScenarioCircuit({ D: data, record, sources, restored: B.project.restored, request: req, adapter });
  if (canonical(record) !== before) throw Error('PUBLICATION_CHANGED');
  const joined = ran.cases.map(kase => joinInvocation(keptOf(kase, change.kept)));
  return { answer: joined.find(x => !x.confirmed) ?? joined.at(-1), ran };
}
/**
 * Debug's session as the project editor sends it (debugBase), straight to the scenario runner's debugger: start, then each of `commands`,
 * the scene's condition and each capture changed as the fixture says. It ends on why the last pause stopped, as a code, with the refusal the
 * breakpoint's condition met, else the reason the run overlay (invocation-join) stands nothing beside the step, the pause changed as `pause`
 * says. The publication is never changed.
 */
async function debugOf({ scene, change }) {
  const X = await debugBase(scene), before = canonical(X.record);
  const breakpoints = X.session.breakpoints.map(b => change.condition ? { ...b, condition: change.condition } : b);
  const session = openDebug({ D, record: X.record, sources: X.sources, adapter: debugAdapter(X, 'ui', undefined, change.capture) });
  let pause;
  for (const command of ['start', ...(change.commands ?? [])]) pause = await session.send({ ...X.session, command, breakpoints });
  if (canonical(X.record) !== before) throw Error('PUBLICATION_CHANGED');
  const refused = pause.breakpoint?.refused, shown = besidePause(merge(pause, change.pause), X.screens, X.circuit);
  return { answer: { status: pause.stopped.toUpperCase().replaceAll('-', '_'), reason: refused?.match(CODE)?.[0] ?? refused ?? shown.reason ?? null, pause } };
}

/** A case as the run overlay is handed it, with a fixture's `kept` change: its run record's visits patched by position. */
function keptOf(kase, patch) {
  if (!patch) return kase;
  const { run: { visits, ...run } = {}, ...own } = patch, out = merge(kase, own);
  if (out.run) out.run = { ...merge(out.run, run), visits: out.run.visits.map((v, i) => merge(v, visits?.[i])) };
  return out;
}

const scenariosSchema = inlined(SCENARIOS_FLOW, [RESOLUTION_DOCUMENT]);
/**
 * The scenario reader (agent/js/scenarios.js) on the verified revision's document. With `component`, the selected part's component
 * source: the spans the review opens on the kept data, joined by the reader against the project as changed (`code`, `from`) and held to
 * component-source.v1. Else the document read against the state's revision, or of it `operation`'s ranges. It ends on the scene's success
 * where what it reads holds, a range followed to where its content moved included; on the ruleset's stale disposition where a range is
 * found nowhere or in more than one circuit; on INCOMPLETE_TRANSFORMATION where steps are left unassigned; on SOURCE_UNAVAILABLE where
 * the part joins no span; and on the refusal it throws.
 */
async function readerOf({ scene, change }) {
  const ends = D.experience.features.find(f => f.scene === scene).feature.outcomes.find(o => o.classification === 'success').id;
  const doc = R.document(verified);
  if (change.component) {
    const [id, part] = change.component.split('/'), sc = doc.scenarios.find(x => x.id === id);
    const code = Object.fromEntries(Object.entries(D.code).map(([path, text]) => [path, text + (change.code?.[path] ?? '')]));
    const project = { ...D.project, from: merge(D.project.from, change.from) };
    const answer = componentSourceOf({ ...D, code, project }, id, part, spansOf(D, verified, sc, part), standsOf(D, verified, sc));
    const broken = answer ? problems(COMPONENT_SOURCE, answer) : [];
    if (broken.length) throw Error('COMPONENT_SOURCE_INVALID: ' + broken.join(', '));
    return { answer: { ...answer, status: answer?.spans.some(x => x.lines) ? ends : 'SOURCE_UNAVAILABLE' } };
  }
  const read = readScenarios({ [SCENARIOS]: JSON.stringify(doc) }, R.world(change.state?.rev ?? rev), scenariosSchema);
  if (read.refused) throw Error(read.refused.join(', '));
  const [sid, oid] = change.operation?.split('/') ?? [];
  const operations = read.scenarios.flatMap(sc => sc.operations.filter(op => !change.operation || (sc.id === sid && op.id === oid)));
  if (!operations.length) throw Error('NOT_FOUND: ' + change.operation);
  const status = operations.some(op => !op.holds) ? D.ruleset.stale : !change.operation && read.coverage.unassigned ? 'INCOMPLETE_TRANSFORMATION' : ends;
  return { answer: { status, same: read.same, coverage: read.coverage, operations } };
}

/**
 * The bound kernel as discovery asks it (decision 9): a Transform turn on the first revision with none of its own evidence kept, every
 * other revision's still kept, so each case is asked for as observation-request.v1 and answered as project-observations.v1 with what it did
 * at that revision (setup, probes and completions empty: the kept evidence holds only each case's change and request), each answer changed as `kernel` says.
 */
async function kernelOf({ change }, questions) {
  const own = R.observations(rev), data = { ...D, observations: Object.fromEntries(D.project.revisions
    .map(r => [R.world(r.id).digest, R.observations(r.id)]).filter(([at, o]) => o && at !== current.digest)) };
  const observe = asked => merge({ contractId: OBSERVATIONS.properties.contractId.const, project: asked.project, revision: asked.revision,
    kernel: asked.requests[0].kernel, cases: asked.requests.map(r => ({ action: r.action, case: r.case, setup: [], before: {},
      event: { action: r.action }, after: {}, change: own[r.action]?.[r.case]?.change, request: own[r.action]?.[r.case]?.request ?? null, completions: [] })) }, change.kernel);
  const ask = admission => {
    const body = asked(admission);
    questions.push(admission.input.modelRequest.interaction.messages[1].content);
    return reply(admission, body.trigger ? alternatives(D.inference.inferences.find(i => i.action === body.trigger.action)) : D.wording.scenarios);
  };
  const read = () => ({ ...options, D: data, request });
  return { answer: await turn('transform', transformRequest,
    { D: data, agent, services: { ...services, ask, observe, read, current: () => true } }) };
}

const INVENTORY = inlined(FACTS).properties.inventory;
/**
 * The code reader as Transform asks it (read-code-into-circuit): every file of the project, patched as `files` says, each asked of the
 * catalogue's command as this machine runs it by the page reader. Its inventory holds to project-facts.v1's and lists every file by path
 * and digest, else it is refused. It ends on the scene's success where no file is left unread, else on INCOMPLETE_INVENTORY with the
 * first unread file's code.
 */
async function codeOf({ scene, change }) {
  const files = merge(D.code, change.files), answer = await readCode(files), { inventory } = answer;
  const broken = problems(INVENTORY, inventory);
  if (broken.length) throw Error('PROJECT_FACTS_INVALID: ' + broken.join(', '));
  const listed = canonical(inventory.entries.map(e => [e.path, e.digest])), given = canonical(Object.keys(files).sort().map(path => [path, sha256(files[path])]));
  if (listed !== given) throw Error('UNINVENTORIED_FILE');
  const ends = D.experience.features.find(f => f.scene === scene).feature.outcomes.find(o => o.classification === 'success').id;
  return { answer: { status: inventory.complete ? ends : 'INCOMPLETE_INVENTORY', reason: answer.unread[0]?.code ?? null, inventory, unread: answer.unread } };
}

// ------------------------------------------------------------------ Build's coverage and the Edit scene

/** A value's members in reverse order, deep: the same value, written another way. @param {any} x @returns {any} */
const reversed = x => Array.isArray(x) ? x.map(reversed) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, reversed(v)])) : x;
/** A circuit's SEJ alone, as the project keeps its file: without its ports, its examples and its feature. @param {any} src */
const sejAlone = src => { const { providers: _p, examples: _e, feature: _f, ...rest } = src; return rest; };
/** Every path an SEJ expression reads. @param {any} x @returns {string[]} */
const pathsIn = x => { const out = []; JSON.stringify(x ?? null, (_, v) => { if (v?.op === 'path' && typeof v.path === 'string') out.push(v.path); return v; }); return [...new Set(out)]; };
/** A path's contract in a circuit: the bound port's answer field for a step's, the given's own schema for the input's. @param {any} src @param {string} path */
function contractAt(src, path) {
  const [head, ...rest] = path.split('.'), step = src.steps.find(s => s.name === head);
  let s = step ? src.providers.find(p => p.id === step.provider)?.answer ?? null : src.given.find(g => g.name === head)?.schema ?? null;
  for (const k of rest) s = s?.properties?.[k] ?? null;
  return s;
}
/** Every number an expression compares a path with. @param {any} x @param {string} path @returns {number[]} */
const comparedWith = (x, path) => { const out = []; JSON.stringify(x ?? null, (_, v) => { for (const [a, b] of v?.left && v?.right ? [[v.left, v.right], [v.right, v.left]] : []) if (a?.op === 'path' && a.path === path && b?.op === 'literal' && typeof b.value === 'number') out.push(b.value); return v; }); return out; };
/**
 * The values a path's contract admits at its boundaries, as the coverage verifier's contract (circuit-coverage.v1, sej/js/coverage.js's
 * header) says each is tried: a constant, every enumerated value, both values of a boolean, and a number's least and greatest where its
 * contract bounds it (an exclusive bound one step inside: a whole number for an integer, a half for a number) with every number the
 * conditions compare it with and one step either side, inside its bounds. Null where the contract bounds nothing to try.
 * @param {any} schema @param {number[]} numbers @returns {any[] | null}
 */
function admitted(schema, numbers) {
  if (!schema) return null;
  if ('const' in schema) return [schema.const];
  if (Array.isArray(schema.enum)) return schema.enum;
  if (schema.type === 'boolean') return [false, true];
  if (schema.type !== 'integer' && schema.type !== 'number') return null;
  const step = schema.type === 'integer' ? 1 : 0.5;
  const lo = schema.minimum ?? (schema.exclusiveMinimum == null ? null : schema.exclusiveMinimum + step);
  const hi = schema.maximum ?? (schema.exclusiveMaximum == null ? null : schema.exclusiveMaximum - step);
  const values = [...(lo === null ? [] : [lo]), ...(hi === null ? [] : [hi]), ...numbers.flatMap(n => [n - step, n, n + step])].filter(v => (lo === null || v >= lo) && (hi === null || v <= hi));
  return values.length ? values : null;
}
/** The same values, whatever their order or repeats. @param {any[]} a @param {any[]} b */
const sameValues = (a, b) => canonical([...new Set(a.map(v => canonical(v)))].sort()) === canonical([...new Set(b.map(v => canonical(v)))].sort());
/** Every outcome whose condition holds on an input, as the kernel works each condition out. @param {any} src @param {Record<string, any>} values */
function conditionsAt(src, values) {
  const input = {};
  for (const [path, v] of Object.entries(values)) { const keys = path.split('.'); let at = input; for (const k of keys.slice(0, -1)) at = at[k] ??= {}; at[keys.at(-1)] = v; }
  return src.outcomes.filter(o => o.when).map(o => ({ outcome: o.id, value: preview(o.when, { input }).value ?? null }));
}

/**
 * The coverage verifier as Build asks it (verify-circuit-coverage): the circuit the Build scene leaves, its outcomes patched by id as
 * `outcomes` says, a bound port's answer field patched as `answers` says (by provider/field), or every member written in reverse order
 * (`reordered`), handed to the producer of circuit-coverage.v1 (build.js coverageDoc). Its answer holds to that contract and names the
 * circuit by the digest of its SEJ as the project keeps it, else it is refused. Every value it reads is tried at every boundary its
 * contract admits, and none it doesn't; every combination of them is tried; every input it names reaches no outcome when the kernel works
 * each condition out again, and every input it doesn't name reaches one; and the same circuit gets the same answer. It ends on its own
 * status, COVERED or UNCOVERED.
 */
async function coverOf({ change }) {
  let src = structuredClone(worldOf(D, workOf(built.build))[built.build.spec.id]);
  const file = buildFiles(D, built)[`${D.surface.workspace.paths.circuits}/${src.id}${D.surface.workspace.paths.sej}`];
  if (sha256(canonical(JSON.parse(file.text))) !== sha256(canonical(sejAlone(src)))) throw Error('CIRCUIT_NOT_KEPT');
  if (change.outcomes) src.outcomes = keyed(src.outcomes, change.outcomes);
  for (const [at, patch] of Object.entries(change.answers ?? {})) {
    const [provider, field] = at.split('/'), port = src.providers.find(p => p.id === provider);
    if (!port?.answer?.properties?.[field]) throw Error('NOT_FOUND: ' + at);
    port.answer.properties[field] = merge(port.answer.properties[field], patch);
  }
  if (change.reordered) src = reversed(src);
  const answer = coverageDoc(D, src, built.build.name), again = coverageDoc(D, structuredClone(src), built.build.name);
  const broken = problems(COVERAGE, answer);
  if (broken.length) throw Error('CIRCUIT_COVERAGE_INVALID: ' + broken.join(', '));
  if (answer.circuit !== sha256(canonical(sejAlone(src)))) throw Error('CIRCUIT_UNNAMED');
  if (canonical(answer) !== canonical(again)) throw Error('COVERAGE_NOT_DETERMINISTIC');
  const outcomes = src.outcomes.filter(o => o.when), read = [...new Set(outcomes.flatMap(o => pathsIn(o.when)))];
  for (const path of read) {
    const values = admitted(contractAt(src, path), outcomes.flatMap(o => comparedWith(o.when, path))), row = answer.reads.find(r => r.path === path);
    if (values === null ? row || !answer.unbounded.includes(path) : !row || answer.unbounded.includes(path) || !sameValues(values, row.values)) throw Error('BOUNDARY_UNTRIED: ' + path);
  }
  if ([...answer.reads.map(r => r.path), ...answer.unbounded].some(p => !read.includes(p))) throw Error('BOUNDARY_UNTRIED: unread');
  let inputs = [{}];
  for (const r of answer.reads) inputs = inputs.flatMap(i => r.values.map(v => ({ ...i, [r.path]: v })));
  if (answer.tried !== (answer.reads.length ? inputs.length : 0)) throw Error('INPUTS_SAMPLED');
  const gaps = answer.reads.length ? inputs.map(values => ({ input: values, conditions: conditionsAt(src, values) })).filter(g => !g.conditions.some(c => c.value === true)) : [];
  if (canonical(gaps) !== canonical(answer.gaps)) throw Error('GAP_UNCONFIRMED');
  if ((answer.status === COVERAGE.properties.status.enum[0]) !== (!gaps.length && !answer.unbounded.length)) throw Error('CIRCUIT_COVERAGE_INVALID: status');
  return { answer: { ...answer, reason: null, digest: sha256(canonical(answer)) } };
}

const EDIT = { request: EDIT_REQUEST, projection: PROJECTION, draft: DRAFT, change: CHANGE, verification: VERIFICATION, decision: DECISION, result: EDIT_RESULT };
/** A pointer below another, by the dotted path a form names a part at. @param {string} p @param {string} k */
const beneath = (p, k) => `${p}/${k.split('.').map(t => t.replace(/~/g, '~0').replace(/\//g, '~1')).join('/')}`;
/** Each node of a read draft by its pointer below the expression's own. @param {any} tree @returns {Map<string, any>} */
const nodesOf = tree => { const out = new Map(); (function walk(n, p) { out.set(p, n); for (const [k, v] of Object.entries(n.args ?? {})) walk(v, beneath(p, k)); })(tree, ''); return out; };
/** A range's node, or the step it stands on (every step takes a breakpoint), held in the SEJ: what a projection may write. @param {any} src @param {any} r */
const heldBy = (src, r) => r.step ? src.steps.some(st => `/steps/${st.name}` === r.pointer) : nodeAt(src, r.pointer) !== undefined;
/** The kernel's value of an SEJ expression on an input. @param {any} x @param {any} input */
const kernelValue = (x, input) => { const k = preview(x, { input }); return 'value' in k ? k.value : null; };

/**
 * Edit a circuit in its language as the Edit scene works it: the scene played through `beat` (its first, else), each SEJ edit in `extra`
 * (by pointer) accepted on the working circuit after, then each of `do` played as the player plays an action: a beat's id plays that
 * beat's actions. Every document the edit answers (agent/js/language.js langDocs) holds to its flow contract, and each is worked out
 * again from the circuit by rule:
 *   - the projection names the working revision and the profile by digest; every range it maps holds a node of the SEJ (or a step's
 *     call), every step a call and every field it sends and every outcome's condition a range, the selected one the range it names; every
 *     expression it writes reads back by the same profile to the SEJ it came from, unless a node of it is drawn opaque, and then it never
 *     reads as source; and written again from the same revision, it is the same source by the same digest;
 *   - a change reads its draft as the profile's forms read it, on the projection's revision and the draft by digest; one it reads in reads
 *     only the circuit's input and the steps answered before it, and one it refuses names a range of the draft and why;
 *   - a verification names the change by digest on the change's revision; each value is the kernel's on that fixture's input and the
 *     language's by its own rules; a first difference is the node both evaluations name, every part of it agreeing; and it holds only when
 *     every fixture reached its outcome and every value agreed;
 *   - the result names the revision the edit started from and changes it only on APPLIED, to the revision the project's files now make,
 *     and the edit never assembles the project.
 * It ends on the edit applier's outcome, the refused check (in capitals) its reason; before a decision, on the furthest document the edit
 * answered: VERIFICATION_HOLDS or VERIFICATION_FAILS, DRAFT_CHANGED, DRAFT_UNCHANGED or DRAFT_REFUSED (the reader's code its reason),
 * PROJECTED (OPAQUE its reason where a node of it is drawn opaque), else NOT_OPEN.
 */
async function langOf({ change }) {
  const L = D.language, beats = beatsOf(D.scenes.language), k = change.beat ? beats.findIndex(b => b.id === change.beat) + 1 : 1;
  if (!k) throw Error('NOT_FOUND: ' + change.beat);
  // The beat is played here as the player plays it (seek's own loop), so the revision before each action is known.
  let s = begin(D, seek(D, 'language', k - 1), k - 1), was = workingRevision(D, s.build);
  const assembled = canonical(s.build.assembled ?? null), actions = (change.do ?? []).flatMap(a => typeof a === 'string' ? beats.find(b => b.id === a)?.do ?? [{ missing: a }] : [a]);
  const play = a => {
    if (a.missing) throw Error('NOT_FOUND: ' + a.missing);
    was = workingRevision(D, s.build);
    s = act(D, s, a);
  };
  for (const a of beats[k - 1].do) play(a);
  s = { ...s, at: k };
  if (change.extra) s = { ...s, build: { ...s.build, extra: [...(s.build.extra ?? []), ...Object.entries(change.extra).map(([to, sej]) => ({ source: s.build.spec.id, change: to, to: sej }))] } };
  for (const a of actions) play(a);
  const docs = langDocs(D, s), revision = workingRevision(D, s.build);
  for (const [kind, doc] of Object.entries(EDIT)) if (docs?.[kind]) {
    const broken = problems(doc, docs[kind]);
    if (broken.length) throw Error(kind.toUpperCase() + '_INVALID: ' + broken.join(', '));
  }
  // The circuit as the page reads it: over the project's own data where the scene works in another project than Build's (build.js projectData).
  const P = s.build.project && D.projects?.[s.build.project] && D.build.project !== s.build.project ? { ...D, build: { ...D.build, ...D.projects[s.build.project] } } : D;
  const src = worldOf(P, workOf(s.build))[s.build.spec.id], { projection: pr, draft, change: ch, verification: v, result } = docs ?? {};
  const profileOf = digest => Object.values(L.profiles).find(p => p.digest === digest) ?? null;
  if (pr) {
    const profile = profileOf(pr.profile), written = profile && projectCircuit(src, profile), first = p => pr.ranges.find(r => r.pointer === p);
    if (!written || pr.revision !== revision || pr.file !== written.file || pr.ranges.some(r => !heldBy(src, r))) throw Error('PROJECTION_STALE');
    if (projectCircuit(structuredClone(src), profile).text !== written.text || pr.source.digest !== sha256(canonical(written.text)) || canonical(pr.ranges) !== canonical(written.ranges)) throw Error('PROJECTION_NOT_DETERMINISTIC');
    const called = src.steps.filter(st => st.provider), slots = [...called.flatMap(st => Object.keys(st.expression?.fields ?? {}).map(f => beneath(`/steps/${st.name}/expression/fields`, f))), ...src.outcomes.filter(o => o.when).map(o => beneath('/outcomes', o.id) + '/when')];
    if (called.some(st => !first(`/steps/${st.name}`)?.step) || slots.some(p => !first(p)) || canonical(first(pr.pointer)) !== canonical(pr.range)) throw Error('PROJECTION_UNMAPPED');
    for (const p of slots) {
      const r = first(p), opaque = pr.ranges.some(x => x.opaque && (x.pointer === p || x.pointer.startsWith(p + '/'))), back = readExpression(written.text.slice(r.from, r.to), profile, src, p);
      if (opaque ? !back.refused : back.refused || canonical(back.sej) !== canonical(nodeAt(src, p))) throw Error('PROJECTION_UNREAD: ' + p);
    }
  }
  if (ch) {
    const profile = profileOf(ch.profile), read = readExpression(draft.text, profile, src, ch.pointer);
    if (ch.revision !== pr?.revision || draft.projection !== sha256(canonical(pr)) || ch.draft !== sha256(canonical(draft)) || canonical(ch.before) !== canonical(nodeAt(src, ch.pointer))) throw Error('CHANGE_STALE');
    if ('refused' in read ? ch.status !== L.changes.refused || read.refused.code !== ch.refused?.code || read.refused.from !== ch.refused.from || read.refused.to !== ch.refused.to || !ch.refused.says
      : canonical(read.sej) === canonical(ch.before) ? ch.status !== L.changes.unchanged || 'after' in ch
      : ch.status !== L.changes.changed || canonical(read.sej) !== canonical(ch.after) || ch.edit?.change !== ch.pointer || canonical(ch.edit.to) !== canonical(ch.after)) throw Error('CHANGE_MISREAD');
    const [, part, name] = ch.pointer.split('/'), at = part === 'steps' ? src.steps.findIndex(st => st.name === name) : src.steps.length;
    const answered = new Set([...(src.given ?? []).map(g => g.name), ...src.steps.slice(0, at).map(st => st.name)]);
    if (ch.after && pathsIn(ch.after).some(p => !answered.has(p.split('.')[0]))) throw Error('CHANGE_READS_UNANSWERED');
    if (ch.after && src.steps.some(st => st.provider && !src.providers.some(p => p.id === st.provider))) throw Error('CHANGE_ADDS_PROVIDER');
  }
  if (v) {
    if (v.revision !== ch?.revision || v.change !== sha256(canonical(ch)) || !ch.after) throw Error('VERIFICATION_STALE');
    const profile = profileOf(v.profile), read = readExpression(draft.text, profile, src, ch.pointer), nodes = nodesOf(read.tree);
    for (const c of v.compared) {
      // What the run read there, as the scenario runner kept it: the given, and each step's value on the run (a call's answer, else what it worked out).
      const f = src.examples.find(x => x.label === c.fixture), run = docs.runs?.find(x => x.f.label === c.fixture)?.r;
      const input = f && { ...(f.given ?? {}), ...Object.fromEntries((run?.steps ?? []).map(st => [st.name, st.calls?.[0]?.answer ?? st.value ?? null])) };
      if (!f || canonical(kernelValue(ch.after, input)) !== canonical(c.sej) || canonical(valueOf(read.tree, profile, input)) !== canonical(c.native)) throw Error('VERIFICATION_UNEVALUATED: ' + c.fixture);
      if (c.agree ? 'first' in c || canonical(c.native) !== canonical(c.sej) : !c.first) throw Error('VERIFICATION_INVALID: ' + c.fixture);
      if (!c.first) continue;
      const rel = c.first.pointer.slice(ch.pointer.length), node = nodes.get(rel);
      const parts = [...nodes].filter(([p]) => p.startsWith(rel + '/')).every(([p, n]) => canonical(valueOf(n, profile, input)) === canonical(kernelValue(nodeAt(ch.after, p), input)));
      if (!c.first.pointer.startsWith(ch.pointer) || canonical(kernelValue(nodeAt(ch.after, rel), input)) !== canonical(c.first.sej) || canonical(c.first.native) === canonical(c.first.sej)
        || (node && canonical(valueOf(node, profile, input)) !== canonical(c.first.native)) || !parts) throw Error('DIFFERENCE_UNCONFIRMED: ' + c.fixture);
    }
    if (canonical(v.fixtures.map(x => x.label)) !== canonical(src.examples.map(x => x.label)) || canonical(v.compared.map(c => c.fixture)) !== canonical(src.examples.map(x => x.label))) throw Error('VERIFICATION_INVALID: fixtures');
    if (v.holds !== (v.fixtures.every(x => x.holds && x.reached === x.expect) && v.compared.every(c => c.agree))) throw Error('VERIFICATION_INVALID: holds');
  }
  if (result) {
    const applied = result.status === L.outcomes.applied;
    if (result.was !== was || result.revision !== revision || applied === (result.revision === result.was)) throw Error('RESULT_REVISION_UNSUPPORTED');
    if (canonical(s.build.assembled ?? null) !== assembled) throw Error('ASSEMBLED_BY_EDIT');
  }
  const ended = result ? result.status : v ? (v.holds ? 'VERIFICATION_HOLDS' : 'VERIFICATION_FAILS') : ch ? 'DRAFT_' + ch.status.toUpperCase() : pr ? 'PROJECTED' : 'NOT_OPEN';
  const reason = result ? result.refused?.check : v ? null : ch ? ch.refused?.code : pr?.ranges.some(r => r.opaque) ? 'opaque' : null;
  return { answer: { ...docs, status: ended, reason: reason && reason.toUpperCase(), runs: undefined } };
}

// ------------------------------------------------------------------ the Arrange scene's layout keeper

const layoutContract = inlined(LAYOUT, [WINDOWS]), arrangementContract = inlined(ARRANGEMENT, [WINDOWS]);
/** Another signed-in engineer than the one who saved the layout. */
const ANOTHER_ENGINEER = '0b9e8d7c-6a5f-4e3d-9c2b-1a0f9e8d7c6b';
/**
 * The layout keeper as the Arrange scene asks it (keep-workspace-layout): its form run as its command runs, project-store's own steps
 * and identity's procedures answering over what identity keeps, empty at the start. The design's Building arrangement (another mode's
 * as `mode` says, the request patched as `request` says, every member in reverse order as `reordered` says) is saved as the workspace
 * hands it on, held to workspace-arrangement.v1, then applied from the Window menu by its digest, by the same engineer or `caller`'s;
 * each project-store answer is patched as `store` says. Every call the keeper makes that isn't project-store's is a question asked.
 * Each layout answered is held to workspace-layout.v1; one that isn't is refused with the keeper's code. It ends on the scene's success
 * only where the layout applied is the arrangement saved, byte for byte by its canonical JSON, with no window maximized.
 */
async function layoutOf({ scene, change }, questions) {
  const kept = new Map();
  let saved = merge(arrangementOf(change.mode ?? 'build', 'Kept layout', 'Ctrl+Alt+1'), change.request);
  if (change.reordered) saved = { ...saved, arrangement: reversed(saved.arrangement) };
  const broken = problems(arrangementContract, saved);
  if (broken.length) throw Error('WORKSPACE_ARRANGEMENT_INVALID: ' + broken.join(', '));
  /** @param {string} principalId @param {any} request */
  const run = (principalId, request) => {
    const dispatch = layoutHold({ principalId, request });
    if (dispatch.executionTarget !== 'project-store') questions.push(canonical(dispatch));
    const envelope = merge(storeEnvelope(dispatch, kept), change.store ? { result: change.store } : undefined);
    const asked = dispatch.dispatchRequest.request, doc = envelope.result;
    if (asked?.operation === 'keep' && doc?.status === 'KEPT') kept.set(`${dispatch.dispatchRequest.principalId}/${asked.project}/${asked.kind}/${asked.digest.slice(7)}`, { contract: asked.contract, text: asked.text });
    const answer = layoutAnswer({ principalId, request }, envelope);
    if (!answer.contractId) throw Error(answer.code);
    const wrong = problems(layoutContract, answer);
    if (wrong.length) throw Error('WORKSPACE_LAYOUT_INVALID: ' + wrong.join(', '));
    return answer;
  };
  const first = run(CALLER, saved);
  const listed = { contractId: first.contractId, project: first.project, mode: first.mode, name: first.name, key: first.key, digest: first.digest, at: first.at };
  const applied = run(change.caller === 'other' ? ANOTHER_ENGINEER : CALLER, listed);
  if (canonical(applied.arrangement) !== canonical({ ...saved.arrangement, maxed: null }) || sha256(canonical(applied.arrangement)) !== applied.digest) throw Error('LAYOUT_CHANGED');
  if (applied.arrangement.maxed !== null) throw Error('MAXIMIZED_KEPT');
  const ends = D.experience.features.find(f => f.scene === scene).feature.outcomes.find(o => o.classification === 'success').id;
  return { answer: { ...applied, status: ends, reason: null } };
}

// ------------------------------------------------------------------ Build's assembler, Gherkin compiler and binder

let assembler = null;
/**
 * The assembler as Build asks it (assemble-software): its command run as the kernel runs it, project-store's own steps and identity's
 * procedures answering, on the request the design's Build sends where its scene ends (assemble-software-request.v1), each fixture's run
 * patched by its fixture id as `runs` says (null: unrun), the coverage document as `coverage` says, and each project-store answer as
 * `store` says. Every call it makes that isn't project-store's is a question asked. Its result holds to software-build-result.v1; a
 * BUILT one names the manifest it kept, held to software-manifest.v1, by the digest of its canonical JSON and kept under that digest.
 * It ends on BUILT or UNBUILT, or on the refusal the command answers.
 */
async function assemblyOf({ change }, questions) {
  assembler ??= (await assemblerCommands())[0];
  const base = designRequest();
  const request = { ...base, runs: keyed(base.runs, change.runs, 'fixture'), coverage: change.coverage ? base.coverage.map(c => merge(c, change.coverage)) : base.coverage };
  const kept = new Map();
  let manifest = null;
  const answer = runCommand(assembler, { principalId: CALLER, request }, dispatch => {
    if (dispatch.executionTarget !== 'project-store') questions.push(canonical(dispatch));
    const asked = dispatch.dispatchRequest.request;
    if (asked) {
      if (sha256(asked.text) !== asked.digest) throw Error('MANIFEST_DIGEST_MISMATCH');
      manifest = JSON.parse(asked.text);
    }
    return merge(storeEnvelope(dispatch, kept).result, change.store);
  });
  if (!answer.contractId) throw Error(answer.code);
  const broken = problems(BUILD_RESULT, answer);
  if (broken.length) throw Error('SOFTWARE_BUILD_RESULT_INVALID: ' + broken.join(', '));
  if (answer.status === BUILD_RESULT.properties.status.enum[0]) {
    if (!manifest || problems(BUILD_MANIFEST, manifest).length) throw Error('SOFTWARE_MANIFEST_INVALID');
    if (sha256(canonical(manifest)) !== answer.manifest) throw Error('MANIFEST_DIGEST_MISMATCH');
  }
  return { answer: { ...answer, reason: null } };
}

/**
 * The Gherkin compiler as Build asks it (compile-gherkin), as far as its command is written: its leaf, gherkin.js, taking apart the
 * feature the Build scene ends on, each line holding a text `lines` names having that text replaced (null removes the line). It ends on
 * COMPILED, its spec named by the digest of its canonical JSON, or FEATURE_REFUSED at the line it names.
 */
async function gherkinOf({ change }) {
  let lines = built.build.feature.split('\n');
  for (const [at, by] of Object.entries(change.lines ?? {})) {
    const i = lines.findIndex(l => l.includes(at));
    if (i < 0) throw Error('NOT_FOUND: ' + at);
    lines = by === null ? lines.filter((_, j) => j !== i) : lines.map((l, j) => j === i ? l.replace(at, by) : l);
  }
  const W = D.build.words, words = { rowOpen: W.rowOpen, rowCells: W.rowCells, undeclared: W.undeclared, noInput: W.noInput, noOutcomes: W.noOutcomes, noProviders: W.noProviders };
  const got = runLeaf(gherkinLeaf(), { text: lines.join('\n'), words });
  if (!got.spec) throw Error('FEATURE_REFUSED');
  return { answer: { status: 'COMPILED', reason: null, line: null, digest: sha256(canonical(got.spec)) } };
}

/**
 * The binder as Build asks it (bind-provider-port). No command of it is written yet: the catalogue publishes no read of a capability's
 * port by its id, which the binder needs to bind by the contracts the capability declares.
 */
async function bindingOf() {
  throw Error('BINDER_UNWRITTEN');
}

// ------------------------------------------------------------------ The engineer's own language

const NATIVE = { request: inlined(NATIVE_REQUEST), context: inlined(NATIVE_CONTEXT) };

/**
 * The language service as the workspace asks it (resolve-language-service): the scene played through `beat` (its first, else), the project's
 * own files patched by path as `files` says (text adds or replaces one, null removes it), the file `open` names read instead of the one the
 * workspace shows, and the name `follow` followed. The page's own module writes the request the service takes and takes its reading back
 * (native.js natDocs, projectRequest and context), and both are held to their flow contracts, so a case that changes nothing crosses each
 * handoff with native-project-js's own product. The reading itself is held to native-source-context.v1 wherever the service read the file.
 * It ends on the scene's success where it did, else on the service's own status, with the code it carries.
 */
async function serviceOf({ scene, change }) {
  const beats = beatsOf(D.scenes[scene]), i = change.beat ? beats.findIndex(b => b.id === change.beat) : 0;
  if (i < 0) throw Error('NOT_FOUND: BEAT');
  let s = seek(D, scene, i + 1);
  if (change.project) s = natPress(D, s, 'open:' + change.project);
  const project = s.nat.project;
  if (change.project && project !== change.project) throw Error('NOT_FOUND: PROJECT');
  if (change.files) {
    const P = nativeProjects(D, s.nat)[project], files = { ...P.files };
    for (const [at, text] of Object.entries(change.files)) { if (text === null) delete files[at]; else files[at] = { ...(files[at] ?? { language: P.language, role: null }), text }; }
    s = { ...s, nat: { ...s.nat, made: { ...s.nat.made, [project]: { ...P, files } } } };
  }
  const docs = natDocs(D, s);
  if (!docs.projectRequest || !docs.context) throw Error('NO_PROJECT_OPEN');
  for (const [k, doc] of /** @type {[keyof typeof NATIVE, any][]} */ ([['request', docs.projectRequest], ['context', docs.context]])) {
    const broken = problems(NATIVE[k], doc);
    if (broken.length) throw Error(`NATIVE_${k === 'request' ? 'REQUEST' : 'CONTEXT'}_INVALID: ` + broken.join(', '));
  }
  const texts = (/** @type {any} */ x) => canonical(nativeFiles(D, x.nat, project).map((/** @type {string} */ f) => [f, /** @type {any} */ (nativeFile(D, x.nat, `${project}/${f}`)).text]));
  const held = texts(s);
  const read = sourceContext(D, s.nat, project, change.open ?? docs.context.file, change.follow ?? null);
  if (!read) throw Error('NO_PROJECT_OPEN');
  // It reads what it is handed and writes nothing: every file of the project stands as it did.
  if (texts(s) !== held) throw Error('FILE_CHANGED');
  // What the workspace takes back is the service's own reading, never a second one of its own.
  if (!change.open && !change.follow && canonical(docs.context) !== canonical({ ...docs.context, ...Object.fromEntries(['file', 'namespace', 'imports', 'dependencies', 'files'].map((k) => [k, read[k]])) })) throw Error('CONTEXT_NOT_THE_SERVICE_S');
  const ends = D.experience.features.find((/** @type {any} */ f) => f.scene === scene).feature.outcomes.find((/** @type {any} */ o) => o.classification === 'success').id;
  // A name followed is followed to a line of a file the project holds, which names it: never to a guess.
  if (read.status === 'FOLLOWED') {
    const at = /** @type {any} */ (nativeFile(D, s.nat, `${project}/${read.definition}`));
    if (!at || !at.text.split('\n')[read.line]?.includes(change.follow)) throw Error('DEFINITION_UNHELD');
  }
  if (!['READ', 'FOLLOWED'].includes(read.status)) return { answer: { ...read, reason: read.code } };
  const { status: _s, symbol: _y, definition: _d, line: _l, code: _c, contractId: _i, ...rest } = read;
  const broken = problems(NATIVE.context, { ...rest, contractId: NATIVE_CONTEXT.properties.contractId.const });
  if (broken.length) throw Error('NATIVE_CONTEXT_INVALID: ' + broken.join(', '));
  return { answer: { ...read, status: ends, reason: null } };
}

// ------------------------------------------------------------------ the walkthrough, the live run and the recording

const FLOW = { project: inlined(NATIVE_REQUEST), reading: inlined(RULE_READING), comparison: inlined(COMPARISON), built: inlined(NATIVE_BUILD), opening: inlined(PROJECT_RESULT), step: inlined(WALK_STEP), seen: inlined(WALK_SEEN), run: inlined(NATIVE_RUN), admission: inlined(RUN_ADMISSION), recording: inlined(RECORDING), capture: inlined(REC_REQUEST), video: inlined(VIDEO) };
/** The scene played to a beat, then the presses a change names made through the page's own hooks. @param {string} scene @param {any} change */
function played(scene, change) {
  const beats = beatsOf(D.scenes[scene]), i = change.beat ? beats.findIndex((/** @type {any} */ b) => b.id === change.beat) : 0;
  if (i < 0) throw Error('NOT_FOUND: BEAT');
  let s = seek(D, scene, i + 1);
  for (const press of change.press ?? []) s = natPress(D, s, press);
  return s;
}
/** Each document of a flow held to its own contract, named by what it is. @param {any} docs @param {[string, any, string][]} rows */
function holding(docs, rows) {
  for (const [key, schema, code] of rows) {
    if (!docs[key]) continue;
    const broken = problems(schema, docs[key]);
    if (broken.length) throw Error(code + ': ' + broken.join(', '));
  }
}
/** The scene's one success, as its own feature names it. @param {string} scene */
const endsAt = (scene) => D.experience.features.find((/** @type {any} */ f) => f.scene === scene).feature.outcomes.find((/** @type {any} */ o) => o.classification === 'success').id;

/**
 * A project of the engineer's own language opened (open-native-project, whose rules are open-project-in-language.v1): the start scene
 * played to a beat, then the presses the change names. The request is held to native-project-request.v1 and where it ends to
 * native-project-result.v1, so an unchanged case crosses each handoff with the workspace's own product. Three guards earn the labels:
 * every file of the project stands as it did, a project being started holds only files at the paths its language's template names, and
 * where it is open, the language service has read its main file.
 */
async function openerOf({ scene, change }) {
  const s = played(scene, change), n = s.nat;
  if (!n.project) throw Error('NO_PROJECT_OPEN');
  const docs = natDocs(D, s), P = nativeProjects(D, n)[n.project];
  holding(docs, [['projectRequest', FLOW.project, 'NATIVE_REQUEST_INVALID']]);
  const texts = (/** @type {any} */ x) => canonical(nativeFiles(D, x.nat, n.project).map((/** @type {string} */ f) => [f, /** @type {any} */ (nativeFile(D, x.nat, `${n.project}/${f}`)).text]));
  const held = texts(s), end = nativeEnd(D, s);
  // It writes nothing over: every file the project holds stands as it did.
  if (texts(s) !== held) throw Error('FILE_CHANGED');
  holding({ end }, [['end', FLOW.opening, 'PROJECT_RESULT_INVALID']]);
  // A project the engineer started holds only files at the paths its language's template names, written with that language's own words.
  if (n.made[n.project]) {
    const v = namesOf(D, P.language, P.name), wants = D.native.templates[P.language].files.map((/** @type {any} */ f) => put(f.path, v));
    for (const path of nativeFiles(D, n, n.project)) if (!wants.includes(path)) throw Error('WRITTEN_PAST_THE_TEMPLATE: ' + path);
  }
  // Where it is open, the language service has read the project's own main file, and nothing else answered for it.
  if (end.status === endsAt(scene)) {
    const read = sourceContext(D, n, n.project, P.entry);
    if (!read || read.file !== P.entry) throw Error('OPENED_UNREAD');
  }
  return { answer: { ...end, status: end.status, reason: end.refused?.check ?? null } };
}

/**
 * The client of a project built (build-native-project, whose rules are build-native-project.v1): the scene played to a beat. What the
 * build is of is held to native-build.v1, so an unchanged case crosses its handoff with the workspace's own product. Two guards earn the
 * labels: the digest the build names is the digest of the files the project holds as they stand, and a build that holds names the
 * capability revision the client calls.
 */
async function builderOf({ scene, change }) {
  const s = played(scene, change), n = s.nat, docs = natDocs(D, s);
  if (!n.project) throw Error('NO_PROJECT_OPEN');
  holding(docs, [['build', FLOW.built, 'NATIVE_BUILD_INVALID']]);
  if (docs.build) {
    // It builds on the files it names: the digest it answers is of the project's own files, as they stand.
    const pairs = nativeFiles(D, n, n.project).map((/** @type {string} */ f) => [f, sha256(/** @type {any} */ (nativeFile(D, n, `${n.project}/${f}`)).text)]);
    if (docs.build.files !== sha256(canonical(pairs))) throw Error('BUILT_ON_OTHER_FILES');
    if (docs.build.compiled !== pairs.length) throw Error('COMPILED_ANOTHER_COUNT');
    // A build that holds names the capability revision the client calls, and that revision is the one the project is pinned to.
    const b = n.pins[n.project];
    if (!docs.build.capability !== !b) throw Error('BUILT_AGAINST_NOTHING');
    if (b && docs.build.capability.revision !== b.revision) throw Error('BUILT_AGAINST_ANOTHER_REVISION');
  }
  const end = nativeEnd(D, s);
  return { answer: { status: end.status, project: n.project, built: docs.build ? docs.build.files.slice(7, 17) : null, compiled: docs.build?.compiled ?? 0, reason: end.refused?.check ?? null } };
}

/**
 * A rule read out of the engineer's own method (read-native-rule, whose rules are read-native-rule.v1): the contribute scene played to a
 * beat. What was read is held to rule-reading.v1, so an unchanged case crosses its handoff with the workspace's own product. Four guards
 * earn the labels: the method stands exactly as the engineer wrote it and reading it twice answers the same thing, every branch read
 * names the condition it became and that condition is in the circuit, every branch left unread is at an exact range of its own line with
 * the code that says why and nothing stands in its place, and branches, statements and the lines that are nothing account for every line
 * between the method's first and its last, each exactly once.
 */
async function extractorOf({ scene, change }) {
  const s = played(scene, change), n = s.nat;
  if (n.rule?.read == null) return { answer: { status: 'UNEXTRACTED', read: 0, unread: 0, reason: null } };
  const text = /** @type {any} */ (nativeFile(D, n, ruleKey(D))).text, x = readRule(D, n.rule.read), src = ruleSource(D, n), docs = natDocs(D, s);
  holding(docs, [['reading', FLOW.reading, 'RULE_READING_INVALID']]);
  // It never changes the engineer's method: the file stands as it did, and reading the same source again answers the same thing.
  if (/** @type {any} */ (nativeFile(D, n, ruleKey(D))).text !== text) throw Error('METHOD_CHANGED');
  if (canonical(readRule(D, n.rule.read).branches) !== canonical(x.branches)) throw Error('READ_ANOTHER_WAY');
  // Each branch read is the condition of the outcome it answers, and that condition is in the circuit the reading became.
  const lines = n.rule.read.split('\n');
  for (const b of x.branches.filter((/** @type {any} */ y) => y.sej)) {
    if (nodeAt(src, `/outcomes/${b.id}/when`) === undefined) throw Error('CONDITION_NOT_IN_THE_CIRCUIT: ' + b.id);
    if (!docs.reading.read.some((/** @type {any} */ r) => r.line === b.line && r.pointer === `/outcomes/${b.id}/when`)) throw Error('BRANCH_UNNAMED: ' + b.id);
  }
  // A branch it couldn't read is left at an exact range of its own line, with the code that says why, and nothing stands in its place:
  // the one the engineer went to and rewrote was left that way too, which is how they could go to it.
  for (const r of [...x.branches.filter((/** @type {any} */ y) => y.refused), ...(n.rule.was ? readRule(D, n.rule.was).branches.filter((/** @type {any} */ y) => y.refused) : [])]) {
    const on = (n.rule.was && !x.branches.includes(r) ? n.rule.was : n.rule.read).split('\n')[r.line - 1];
    if (!(r.refused.to > r.refused.from) || r.refused.to > on.length + 1) throw Error('RANGE_NOT_EXACT: ' + r.id);
    if (!/^[a-z][a-z0-9-]*$/.test(r.refused.code)) throw Error('NO_REASON_WHY: ' + r.id);
    if (r.sej) throw Error('APPROXIMATED: ' + r.id);
  }
  if (docs.reading.unread.length !== x.branches.filter((/** @type {any} */ y) => y.refused).length) throw Error('UNREAD_UNCOUNTED');
  // Every line between the method's first and its last is accounted for exactly once: a branch, a statement that stays, or nothing at all.
  const told = [...x.branches.map((/** @type {any} */ y) => y.line), ...x.native.map((/** @type {any} */ y) => y.line), ...x.skipped].sort((a, z) => a - z);
  const body = lines.map((/** @type {string} */ _, /** @type {number} */ i) => i + 1).filter((/** @type {number} */ i) => i > x.from && i < x.to);
  if (canonical(told) !== canonical(body)) throw Error('LINES_UNACCOUNTED');
  const end = nativeEnd(D, s), left = x.branches.find((/** @type {any} */ y) => y.refused);
  return { answer: { status: end.status, read: docs.reading.read.length, unread: docs.reading.unread.length, stays: docs.reading.stays.length,
    reason: end.status === endsAt(scene) ? null : String(left?.refused.code ?? 'unread').toUpperCase().replaceAll('-', '_') } };
}

/**
 * The engineer's method compared with its circuit (compare-native-results, whose rules are compare-native-results.v1): the release scene
 * played to a beat. What the comparison says is held to native-comparison.v1, so an unchanged case crosses its handoff with the
 * workspace's own product. Five guards earn the labels: every case the circuit holds and every boundary input no case holds is among
 * those the two were run on, every case they part on names both answers and a pointer that resolves in the circuit, the answer names the
 * exact method and circuit it was run on and says whether those are the ones that stand, the number it says agreed is the number worked
 * out here from both answers and each case's own expectation, and a case neither one answers is not among them.
 */
async function comparerOf({ scene, change }) {
  const s = played(scene, change), n = s.nat;
  if (!n.compared) throw Error('NOTHING_COMPARED');
  const docs = natDocs(D, s), c = n.compared, v = docs.comparison, src = ruleSource(D, n);
  holding(docs, [['comparison', FLOW.comparison, 'NATIVE_COMPARISON_INVALID']]);
  // Both were run on every case the circuit holds and at every boundary input no case holds.
  const labels = v.cases.map((/** @type {any} */ y) => y.label);
  for (const l of [...(c.kept ?? []), ...(c.probes ?? [])]) if (!labels.includes(l)) throw Error('NOT_RUN_ON: ' + l);
  if (v.cases.length !== c.rows.length) throw Error('ANOTHER_COUNT_COMPARED');
  // Where the two part, the case names what each answered and the pointer of the condition they part at, and that condition is there.
  for (const y of v.cases.filter((/** @type {any} */ z) => !z.agree)) {
    if (!y.pointer) throw Error('PARTED_WITHOUT_A_POINTER: ' + y.label);
    if (nodeAt(src, y.pointer) === undefined) throw Error('POINTER_NOT_IN_THE_CIRCUIT: ' + y.label);
    if (y.native === undefined || y.sej === undefined) throw Error('PARTED_WITHOUT_BOTH_ANSWERS: ' + y.label);
  }
  // It names the exact method and circuit it was run on, and says whether those are the ones that stand.
  if (v.native !== c.native || v.revision !== c.revision) throw Error('ANOTHER_PAIR_NAMED');
  const now = v.native === sha256(/** @type {any} */ (nativeFile(D, n, ruleKey(D))).text) && v.revision === sourceRevision(src);
  if (verifiedNow(D, n) !== now) throw Error('CARRIED_OVER_TO_ANOTHER_REVISION');
  // A case neither one answers agrees with nothing: the number that agreed is worked out from both answers and each case's expectation.
  const agreed = c.rows.filter((/** @type {any} */ y) => y.native !== null && y.native === y.sej && (y.expect == null || y.sej === y.expect)).length;
  for (const y of c.rows) if (y.native === null && y.sej === null && v.cases.find((/** @type {any} */ z) => z.label === y.label)?.agree) throw Error('UNANSWERED_COUNTED_AS_A_PASS: ' + y.label);
  const end = docs.receipt ? nativeEnd(D, s) : null, first = v.cases.find((/** @type {any} */ y) => !y.agree);
  const said = comparisonOf(D, n, c);
  if (said.agreed !== agreed) throw Error('ANOTHER_NUMBER_AGREED');
  return { answer: { status: end ? end.status : said.status, holds: v.holds, agreed, compared: v.cases.length, current: said.current,
    parted: first?.label ?? null, reason: null } };
}

/**
 * One step of a walkthrough made on the page (walk-page): the scene played to a beat, then the walkthrough's own presses, so each step goes
 * through the hooks a person presses. The step the agent hands over is held to walkthrough-step.v1 and the answer to
 * walkthrough-observation.v1, so an unchanged case crosses each handoff with the walkthrough agent's own product. Three guards earn the
 * labels: every hook a step names is one the walkthrough shows, every state the walk passes through is reached by a hook and never by the
 * service behind it, and a step stopped before its keeping press left that control reading what it read.
 */
async function walkerOf({ scene, change }) {
  const s = played(scene, change), w = s.nat.walk;
  if (!w) throw Error('NO_WALKTHROUGH');
  const docs = natDocs(D, s), W = D.native.walk;
  holding(docs, [['walkStep', FLOW.step, 'WALK_STEP_INVALID'], ['walkSeen', FLOW.seen, 'WALK_SEEN_INVALID']]);
  // It presses a hook the page is showing: every hook a step names is one of the walkthrough's own.
  const offers = new Set(W.steps.flatMap((/** @type {any} */ x) => x.does.map((/** @type {any} */ a) => (a.type ? a.type : `nat:${a.press}`))));
  for (const hook of docs.walkStep?.hooks ?? []) if (!offers.has(hook)) throw Error('HOOK_NOT_SHOWN: ' + hook);
  // Each key and each press is its own state, reached through the hook itself: never the service behind the control.
  for (const id of ['walk-step', 'walk-play']) for (const f of natFrames(D, s, id) ?? []) if (f.at !== undefined && !offers.has(f.at)) throw Error('REACHED_WITHOUT_A_HOOK: ' + f.at);
  // Stopped before its keeping press, that press was never made: the control still reads what it read.
  if (w.held) {
    const now = String(natData(D, s).nat?.[w.held.field] ?? w.held.observed);
    if (now === w.held.expected) throw Error('SAVED_PAST_THE_CONTROL');
    if (!docs.walkSeen || docs.walkSeen.holds) throw Error('WALK_SEEN_DISAGREES');
  }
  const result = docs.results?.[D.native.contracts.walkResult];
  if (!result) return { answer: { status: 'NO_OBSERVATION', reason: null } };
  return { answer: { ...result, status: result.status === D.native.outcomes.completed ? endsAt(scene) : result.status, reason: null } };
}

/**
 * The walkthrough agent's loop (guide-walkthrough, whose rules are guide-walkthrough.v1): the direct scene played to a beat, then the
 * presses the change names. The step it hands over is held to walkthrough-step.v1 and its end to walkthrough-result.v1, so an unchanged
 * case crosses each handoff with the workspace's own product. Five guards earn the labels: it hands over nothing before the engineer has
 * asked for guidance and approved the list, every hook a step it hands over names is one the walkthrough itself shows, it hands over
 * nothing while a control reads back something else, every step made is kept with who made it, and it made no run live, granted no
 * authority, published nothing and uploaded nothing — nor does anything it hands over hold a value the engineer may not unmask.
 */
async function guideOf({ scene, change }) {
  const s = played(scene, change), w = s.nat.walk, W = D.native.walk;
  if (!w) throw Error('NO_WALKTHROUGH');
  const docs = natDocs(D, s);
  holding(docs, [['walkStep', FLOW.step, 'WALK_STEP_INVALID'], ['walkSeen', FLOW.seen, 'WALK_SEEN_INVALID']]);
  // It hands over nothing before the engineer has asked for guidance and approved the list.
  if (docs.walkStep && !(w.mode && w.approved)) throw Error('ACTED_BEFORE_IT_WAS_APPROVED');
  // Every hook a step it hands over names is one the walkthrough itself shows, which is the list the engineer approved it against.
  const offers = new Set(W.steps.flatMap((/** @type {any} */ x) => x.does.map((/** @type {any} */ a) => (a.type ? a.type : `nat:${a.press}`))));
  for (const hook of docs.walkStep?.hooks ?? []) if (!offers.has(hook)) throw Error('OUTSIDE_THE_APPROVED_LIST: ' + hook);
  // While a control reads back something else, or the engineer has cancelled, it hands over nothing at all.
  if (docs.walkStep && (w.held || w.status === W.status.cancelled)) throw Error('HANDED_OVER_WHILE_STOPPED');
  // Every step made is kept with who made it, and the step it hands over is one not yet made.
  for (const x of w.done) if (![W.by.agent, W.by.engineer].includes(x.by)) throw Error('MADE_BY_NOBODY: ' + x.id);
  if (docs.walkStep && w.done.some((/** @type {any} */ x) => x.id === docs.walkStep.step)) throw Error('HANDED_OVER_TWICE: ' + docs.walkStep.step);
  // Each step it handed over was named with that step's own hooks and the one thing the screen then had to show, which is what was
  // expected of it, and it went on only once the screen showed that.
  for (const x of w.done) {
    const step = W.steps.find((/** @type {any} */ y) => y.id === x.id);
    if (!step) throw Error('MADE_A_STEP_THE_WALKTHROUGH_HAS_NOT: ' + x.id);
    if (x.expected !== step.expects.value) throw Error('NAMED_ANOTHER_THING_TO_SHOW: ' + x.id);
    for (const a of step.does) if (!offers.has(a.type ? a.type : `nat:${a.press}`)) throw Error('USED_A_HOOK_OUTSIDE_THE_LIST: ' + x.id);
    if (!x.holds || x.observed !== x.expected) throw Error('WENT_ON_WITHOUT_IT: ' + x.id);
  }
  // It runs nothing live, and nothing it hands over or keeps holds a value the engineer may not unmask.
  if (s.nat.runs.some((/** @type {any} */ x) => x.project === W.project && x.live)) throw Error('RAN_SOMETHING_LIVE');
  const held = canonical([docs.walkStep ?? null, docs.walkSeen ?? null, w.done]);
  for (const f of D.native.recording.fields) if (f.sample && f.locked && held.includes(f.sample)) throw Error('HOLDS_A_CLASSIFIED_VALUE: ' + f.id);
  const result = docs.results?.[D.native.contracts.walkResult], said = natGuidance(D, s);
  if (!result) return { answer: { status: said.status, step: said.step || null, made: said.made, reason: null } };
  return { answer: { ...result, status: result.status === D.native.outcomes.completed ? endsAt(scene) : result.status,
    step: said.step || null, made: said.made, byAgent: said.byAgent, byEngineer: said.byEngineer, reason: null } };
}

/**
 * One live run asked for and approved (admit-capability-run): the scene played to a beat, then the presses the change names. The request is
 * held to native-run-request.v1 and the receipt to run-admission.v1, so an unchanged case crosses each handoff with the workspace's own
 * product. Two guards earn the never clauses: a receipt is written only for a run that was really made, and every live run the workspace
 * holds is named by a receipt for its own revision and input.
 */
async function admissionOf({ scene, change }) {
  const s = played(scene, change), n = s.nat, docs = natDocs(D, s);
  holding(docs, [['runRequest', FLOW.run, 'RUN_REQUEST_INVALID'], ['admission', FLOW.admission, 'RUN_ADMISSION_INVALID']]);
  const lives = n.runs.filter((/** @type {any} */ r) => r.live);
  // A receipt names a run the workspace holds, at that run's own revision and on its own input.
  if (docs.admission) {
    const made = lives.find((/** @type {any} */ r) => r.id === docs.admission.run);
    if (!made) throw Error('ADMITTED_WITHOUT_A_RUN: ' + docs.admission.run);
    if (docs.admission.revision !== made.revision) throw Error('ADMITTED_ANOTHER_REVISION');
    if (docs.admission.input !== sha256(canonical(made.given))) throw Error('ADMITTED_ANOTHER_INPUT');
  }
  // One approval admits one run: no two live runs of the workspace stand on the same revision and input.
  const keys = lives.map((/** @type {any} */ r) => r.revision + '|' + sha256(canonical(r.given)));
  if (keys.some((/** @type {string} */ k, /** @type {number} */ i) => keys.indexOf(k) !== i)) throw Error('ADMITTED_TWICE');
  // A reading that names no run refused the last press: that refusal is what the case ends on, and no run was made for it.
  if (n.admission && !n.admission.run) return { answer: { status: n.admission.status, run: null, live: lives.length, admitted: null, reason: null } };
  const last = n.runs.at(-1);
  if (!last) return { answer: { status: 'NO_RUN', reason: null } };
  return { answer: { status: last.live ? endsAt(scene) : 'NOT_LIVE', run: last.id, live: lives.length, admitted: docs.admission?.run ?? null, reason: null } };
}

/**
 * A walkthrough recorded (record-walkthrough, whose rules are hold-recording.v1): the scene played to a beat, then the presses the change
 * names. What to capture is held to recording-request.v1 and what was kept to recording.v1, so an unchanged case crosses each handoff with
 * the workspace's own product. Three guards earn the labels: nothing is captured before the engineer starts it, no value of a masked field
 * is anywhere in what was kept, and every chapter stands at the second its own step starts at.
 */
async function recorderOf({ scene, change }) {
  const s = played(scene, change), r = s.nat.rec, R = D.native.recording;
  if (!r) throw Error('NO_RECORDING');
  const docs = natDocs(D, s);
  holding(docs, [['recRequest', FLOW.capture, 'REC_REQUEST_INVALID'], ['recording', FLOW.recording, 'RECORDING_INVALID']]);
  // Nothing is captured before the engineer starts it, and a refusal captures nothing and can be asked again.
  if (docs.recording && [R.status.idle, R.status.denied, R.status.ready].includes(r.status)) throw Error('CAPTURED_BEFORE_IT_STARTED');
  if (r.status === R.status.denied && r.asked < 1) throw Error('DENIED_WITHOUT_ASKING');
  if (docs.recording) {
    // A value may reach neither a frame nor a caption: the chapters and the masks are where anything of the page is written down.
    const held = canonical(docs.recording.chapters) + canonical(docs.recording.masks);
    // No value of a field the engineer may not unmask is anywhere in what was kept, and every such field is masked.
    for (const f of R.fields) {
      if (f.locked && !docs.recording.masks.includes(f.id)) throw Error('CLASSIFIED_UNMASKED: ' + f.id);
      if (f.sample && docs.recording.masks.includes(f.id) && held.includes(f.sample)) throw Error('MASKED_VALUE_KEPT: ' + f.id);
    }
    // Each chapter stands at the second its own step starts at, with its own caption.
    for (const [i, c] of docs.recording.chapters.entries()) {
      const step = D.native.walk.steps[i];
      if (!step || step.id !== c.id) throw Error('CHAPTER_OUT_OF_ORDER: ' + c.id);
      if (c.at !== atOf(i)) throw Error('CHAPTER_AT_THE_WRONG_SECOND: ' + c.id);
    }
  }
  // Recording starts no run: the presses it takes leave the workspace's runs as they stood.
  if (s.nat.runs.length !== played(scene, { beat: change.beat }).nat.runs.length) throw Error('STARTED_A_RUN');
  const result = docs.results?.[D.native.contracts.recResult];
  const says = { [R.status.denied]: 'DENIED', [R.status.interrupted]: 'INTERRUPTED', [R.status.recorded]: endsAt(scene) };
  if (!result) return { answer: { status: says[r.status] ?? 'UNRECORDED', chapters: r.chapters.length, masked: r.masks.length, reason: null } };
  return { answer: { ...result, status: result.status === D.native.outcomes.recorded ? endsAt(scene) : result.status, reason: null } };
}
/**
 * A recording written as a video (export-walkthrough-video, whose rules are export-walkthrough-video.v1): the record scene played to a
 * beat. What was written is held to walkthrough-video.v1, so an unchanged case crosses its handoff with the recorder's own product. Four
 * guards earn the labels: every file it names is one these settings write and each is named by its own digest, every frame is the full
 * size the export names, no value of a field the engineer may not unmask is in any caption it speaks or writes, and nothing was sent
 * anywhere and no run was started.
 */
async function producerOf({ scene, change }) {
  const s = played(scene, change), r = s.nat.rec, R = D.native.recording;
  if (!r) throw Error('NO_RECORDING');
  const docs = natDocs(D, s);
  if (!docs.video) return { answer: { status: 'UNEXPORTED', files: 0, seconds: 0, reason: null } };
  holding(docs, [['recording', FLOW.recording, 'RECORDING_INVALID'], ['video', FLOW.video, 'VIDEO_INVALID']]);
  // Every file it names is one these settings write, each by its own digest, and no file they do not write is there.
  const wants = R.export.files.filter((/** @type {any} */ f) => !f.when || r[f.when]).map((/** @type {any} */ f) => f.name);
  const names = docs.video.files.map((/** @type {any} */ f) => f.name);
  if (canonical([...names].sort()) !== canonical([...wants].sort())) throw Error('ANOTHER_SET_OF_FILES');
  for (const f of docs.video.files) if (f.digest !== sha256(canonical([f.name, { chapters: r.chapters, captions: r.captions, narration: r.narration, masks: r.masks }]))) throw Error('NOT_ITS_OWN_DIGEST: ' + f.name);
  // Every frame is the full size the export names, and the video is of the recording that was kept.
  if (docs.video.width !== R.export.width || docs.video.height !== R.export.height) throw Error('NOT_THE_FULL_SIZE');
  if (docs.video.recording !== sha256(canonical(docs.recording))) throw Error('ANOTHER_RECORDING');
  // A caption it speaks or writes holds no value of a field the engineer may not unmask.
  const said = canonical(docs.recording.chapters.map((/** @type {any} */ c) => c.caption));
  for (const f of R.fields) if (f.sample && docs.recording.masks.includes(f.id) && said.includes(f.sample)) throw Error('MASKED_VALUE_SPOKEN: ' + f.id);
  // Exporting sends nothing anywhere and starts no run: publishing it is the engineer's own act and no part of this.
  if (docs.video.uploaded !== false) throw Error('SENT_SOMEWHERE');
  if (s.nat.runs.length !== played(scene, { beat: change.beat }).nat.runs.length) throw Error('STARTED_A_RUN');
  const result = docs.results?.[D.native.contracts.recResult];
  return { answer: { ...result, status: result.status === D.native.outcomes.recorded ? endsAt(scene) : result.status,
    files: docs.video.files.length, seconds: docs.video.seconds, reason: null } };
}
/** The second a step of the walkthrough starts at: the ones before it, each as long as it plays. @param {number} i */
const atOf = (i) => D.native.walk.steps.slice(0, i).reduce((/** @type {number} */ n, /** @type {any} */ x) => n + x.seconds, 0);

/** Each subject a fixture names, and the starting state its change is made to: add a consumer's own here, beside its base. */
export const subjects = { turn: turnOf, inference: turnOf, wording: turnOf, runner: runnerOf, debug: debugOf, reader: readerOf, kernel: kernelOf, code: codeOf, coverage: coverOf, language: langOf, layout: layoutOf,
  assembly: assemblyOf, gherkin: gherkinOf, binding: bindingOf, service: serviceOf, opener: openerOf, builder: builderOf, extractor: extractorOf, comparer: comparerOf, walker: walkerOf, admission: admissionOf, recorder: recorderOf, producer: producerOf, guide: guideOf };

const CODE = /^[A-Z][A-Z_]+\b/;
const bases = new Map();
/** What a fixture's change ends on: the scene's outcome and the reason it carries, or the refusal thrown and the refusal it
 * names after a colon; the models' questions as they were handed; and the answer, beside the base's for the same subject. */
export async function outcomeOf(fixture) {
  const questions = [];
  try {
    const { answer, reason } = await subjects[/** @type {keyof typeof subjects} */ (fixture.subject)](fixture, questions);
    return { ended: answer.status, reason: answer.reason ?? reason ?? null, questions, answer };
  } catch (error) {
    const text = String(error.message), at = text.indexOf(': ');
    return { ended: text.match(CODE)?.[0] ?? text, reason: at < 0 ? null : text.slice(at + 2).match(CODE)?.[0] ?? null, questions, error };
  }
}
export function baseOf(fixture) {
  const key = fixture.subject + '/' + fixture.scene;
  if (!bases.has(key)) bases.set(key, outcomeOf({ ...fixture, change: {} }));
  return bases.get(key);
}
