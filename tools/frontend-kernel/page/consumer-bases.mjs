// The real starting states Project code's consumer fixtures change (fixtures/consumers/*.json, contract:
// contracts/consumer-fixtures.schema.json), built from the kept design data as propose.test.mjs uses them, and the one
// change vocabulary that schema declares. Nothing here admits a run: every turn, model and adapter is local.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { sourceText } from '../../../live-circuit/circuit/agent/js/project-files.js';
import { ctx, initial, repeatIssue, scenarioSej } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { proposalRequestOf } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { run } from '../../../docs/coding-agent/propose-project-scenarios/form.mjs';
import { turn } from '../../../docs/coding-agent/transformation-agent/form.mjs';
import { digest, readPublished } from '../../../docs/coding-agent/publish-project-scenarios/form.mjs';
import { runScenarioCircuit } from '../../../live-circuit/circuit/kernel/js/run-scenario-circuit.js';

export const D = bundle(), R = ctx(D), first = D.project.revisions[0], rev = first.id;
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
export const services = {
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
export const options = { D, state: scopes, services, accounts: D.inference.accounts };
export const off = await run(request, options);
export const on = await run(request, { ...options, wording: true });
export const verified = initial(D, 'verify');

export const check = (data, s) => {
  const doc = ctx(data).document(s);
  return turn('verify', { revision: doc.revision, scenarios: digest(doc) }, { D: data, state: s });
};
export function fixtureServices() {
  const kept = new Map(), declared = [], retained = [];
  return {
    kept, declared, retained,
    store: {
      get: async key => kept.get(key) ?? null,
      putIfAbsent: async (key, text) => { assert.ok(!kept.has(key)); kept.set(key, text); }
    },
    approve: ({ authorization }) => authorization === 'reviewed',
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
export const publicationRequest = proof => ({ revision: proof.revision, verification: digest(proof), authorization: 'reviewed' });

// Debug: the design's failing revision, its reviewed repair and the failure reproduced from its own fixture.
export const broken = initial(D, 'debug'), repair = D.project.repairs.find(x => x.failure === broken.rev);
export const fixed = { ...broken, rev: repair.candidate, resolved: [...broken.resolved, repair.candidate] };
export const scenario = s => R.document(s).scenarios.find(sc => sc.obligation === repair.obligation);
export const circuit = s => sha256(sourceText(scenarioSej(D, scenario(s))));
export const debugRequest = { revision: R.world(broken.rev).digest, circuit: circuit(broken), evidence: digest(R.observations(broken.rev)[repair.action][repair.fixture]) };
export const reproduce = args => {
  const s = args.revision === debugRequest.revision ? broken : fixed;
  const r = repeatIssue(D, s, repair);
  return { ...args, run: randomUUID(), scenario: scenario(s).id, operation: repair.operation, source: repair.source,
    kernel: r.kernel, fixture: repair.fixture, input: { action: repair.action, fixture: repair.fixture },
    expected: r.expect, actual: r.outcome };
};
export const reviewedFix = (failure, source) => {
  assert.equal(source.revision, repair.baseline);
  assert.ok(source.ranges.some(r => r.from <= repair.line && repair.line <= r.to));
  return { approved: true, D, state: fixed, revision: R.world(fixed.rev).digest, circuit: circuit(fixed) };
};

// Execute: the verified project published and read back, its entry circuit, the case its recorded output ran, and an
// adapter answering each external call with the kept observation of its circuit's action for a case.
const cli = info => ({ ...info, kind: 'cli', command: info.circuit, stdout: canonical(info.input), stderr: '', exitCode: 0 });
export const adapterOf = (project, input, kase, mode) => ({
  mode,
  effect(call) {
    assert.deepEqual(call.input, input);
    const member = project.record.document.scenarios.find(s => s.id === call.circuit);
    return { ...call, answer: R.observations(rev)[member.actions[0]][kase] };
  },
  output: cli
});
let published;
export async function executeBase() {
  published ??= (async () => {
    const effects = fixtureServices();
    const { result: publication } = await turn('publish', publicationRequest(await check(D, verified)), { D, state: verified, services: effects });
    const project = await readPublished(D, publication, effects.store);
    const entry = project.record.manifest.files.find(f => f.calls?.length);
    const source = project.record.artifacts.find(a => a.path === entry.path);
    const sc = project.record.document.scenarios.find(s => s.id === source.scenario);
    const recorded = D.output.records.find(o => o.circuit === sc.id && o.file && o.file.text === o.payload);
    const fixture = recorded.run;
    const input = Object.fromEntries(sc.input.fields.map(field => [field.name, randomUUID()]));
    const request = { circuit: entry.digest, input, mode: 'fixture' };
    return { effects, publication, project, entry, sc, recorded, fixture, input, request, adapter: adapterOf(project, input, fixture, request.mode) };
  })();
  return published;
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

/** A turn of the agent at a scene, its request and state the scene's own, its models' questions kept as they were handed. */
async function turnOf({ scene, subject, change }, questions) {
  const s0 = initial(D, scene), data = dataOf(change.data, s0.rev), s = merge(scene === 'transform' ? scopes : s0, change.state);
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
    const read = () => ({ ...options, D: data, state: s, request, wording: subject === 'wording' });
    const answer = await turn(scene, merge({ repository: D.project.from.repo, revision: request.revision }, change.request),
      { D: data, services: { ...services, ask, read, current: () => true } });
    return { answer };
  }
  if (scene === 'verify') {
    const doc = ctx(data).document(s0);
    return { answer: await turn(scene, merge({ revision: doc.revision, scenarios: digest(doc) }, change.request), { D: data, state: s }) };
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
    return { answer: await turn(scene, merge(debugRequest, change.request), { D: data, state: s, services: { reproduce: again, reviewedFix: review } }) };
  }
  const B = await executeBase(), cases = new Map();
  const fixtureInput = fixture => { const input = Object.fromEntries(B.sc.input.fields.map(f => [f.name, randomUUID()])); cases.set(canonical(input), fixture.id); return input; };
  const adapter = ({ input, mode }) => {
    const kase = cases.get(canonical(input)) ?? B.fixture, to = change.answer?.[kase];
    const base = adapterOf(B.project, input, to ?? kase, mode);
    return to === null ? { ...base, effect: () => null } : base;
  };
  return { answer: await turn(scene, merge(B.request, change.request), { D: data, publication: B.publication, services: { ...B.effects, fixtureInput, adapter } }) };
}

/** The scenario runner on the agent's own publication, read back by digest. */
async function runnerOf({ change }) {
  const B = await executeBase(), data = dataOf(change.data), record = structuredClone(B.project.record);
  for (const [at, patch] of Object.entries(change.published?.operations ?? {})) {
    const [id, op] = at.split('/'), sc = record.document.scenarios.find(x => x.id === id);
    sc.operations = keyed(sc.operations, { [op]: patch });
  }
  const sources = new Map([...B.project.sources].filter(([id]) => change.published?.sources?.[id] !== null));
  const input = merge(Object.fromEntries(B.sc.input.fields.map(f => [f.name, randomUUID()])), change.request?.input);
  const named = { file: record.manifest.files.find(f => f.digest && !f.calls)?.digest, unpublished: sha256(canonical(input)) };
  const req = { ...merge(B.request, change.request), input, ...(change.circuit ? { circuit: named[change.circuit] } : {}) };
  let adapter = null;
  if (change.adapter !== null) {
    const base = adapterOf(B.project, input, B.fixture, change.adapter?.mode ?? req.mode), handed = [];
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
    adapter = { ...base, effect, output: 'output' in change ? (change.output === null ? () => null : info => merge(output(info), change.output)) : output };
  }
  const before = canonical(record), ran = await runScenarioCircuit({ D: data, record, sources, request: req, adapter });
  if (canonical(record) !== before) throw Error('PUBLICATION_CHANGED');
  return { answer: ran };
}

const CODE = /^[A-Z][A-Z_]+\b/;
const bases = new Map();
/** What a fixture's change ends on: the scene's outcome and the reason it carries, or the refusal thrown and the refusal it
 * names after a colon; the models' questions as they were handed; and the answer, beside the base's for the same subject. */
export async function outcomeOf(fixture) {
  const questions = [];
  try {
    const { answer } = await (fixture.subject === 'runner' ? runnerOf : turnOf)(fixture, questions);
    return { ended: answer.status, reason: answer.reason ?? null, questions, answer };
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
