// The real starting states Project code's consumer fixtures change (fixtures/consumers/*.json, contract:
// contracts/consumer-fixtures.schema.json), built from the kept design data as propose.test.mjs uses them, and the one
// change vocabulary that schema declares. Nothing here admits a run: every turn, model and adapter is local.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { pointsOf, sourceText } from '../../../live-circuit/circuit/agent/js/project-files.js';
import { apply, beatsOf, begin, ctx, initial, repeatIssue, scenarioSej, seek, spansOf, standsOf, typedOf, typeIn } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { buildManifest } from '../../../live-circuit/circuit/agent/js/build.js';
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

export const D = bundle(), R = ctx(D), first = D.project.revisions[0], rev = first.id;
// The code reader's answer for every file of the project: the catalogue's command as this machine runs it (writing/linked.mjs), each
// file asked by the page reader. The modules it links from the entry are the kept reading's, rule for rule, so its inventory is of the
// revision every turn reads.
const reader = await linkedReader(), controller = await readFile(resolve(CIRCUIT, 'kernel/js/controller.js'), 'utf8');
const readCode = files => readPageProject({ entry: D.project.from.entry, files, attach: (path, source) => attachmentOf({ path, name: path, source }),
  invoke: async request => ({ output: reader.read(request), runId: 'local-' + request.file.path }), contract: sejProblems,
  kernel: mine('data/kernel.json'), languages: LANGUAGES.languages, controllerDigest: sha256(controller.replaceAll('\r\n', '\n')) });
const readAll = await readCode(D.code);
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
export const agent = sha256(canonical(buildManifest(D, seek(D, building, beatsOf(D.scenes[building]).length))));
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
    const answer = await turn(scene, merge(transformRequest, change.request),
      { D: data, agent, services: { ...services, ask, read, current: () => true } });
    if (answer.status === transformFailure) await unplacedNamed(answer, read0);
    return { answer };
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

/** Each subject a fixture names, and the starting state its change is made to: add a consumer's own here, beside its base. */
export const subjects = { turn: turnOf, inference: turnOf, wording: turnOf, runner: runnerOf, debug: debugOf, reader: readerOf, kernel: kernelOf, code: codeOf };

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
