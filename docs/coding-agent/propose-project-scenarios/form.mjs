// Project code's proposal command. The caller supplies one reader result and the
// governed providers. The same turns run in qualification, with recorded data.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/propose.test.mjs
import { problems, inlined } from '../../../live-circuit/circuit/contract-check.js';
import { sha256, canonical } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { questionFor, modelReply, classifiedIn, holdsCredential, redacted } from '../../../live-circuit/circuit/sej/js/ask-model.js';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { repairOf } from '../../../live-circuit/circuit/sej/js/repair.js';
import '../../../live-circuit/circuit/sej/js/operators.js';
import repairs from '../../../live-circuit/circuit/sej/data/repairs.json' with { type: 'json' };
import { checkedDefault, resolverOf } from '../../../live-circuit/circuit/agent/js/resolution.js';
import { proposalRequestOf } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import obligations from '../../../live-circuit/circuit/agent/frontend/contracts/resolution-obligations.schema.json' with { type: 'json' };
import feature from '../../../live-circuit/circuit/sej/contracts/feature-spec.schema.json' with { type: 'json' };
import inference from '../../../live-circuit/circuit/agent/frontend/contracts/resolution-inference.schema.json' with { type: 'json' };
import wording from '../../../live-circuit/circuit/agent/frontend/contracts/resolution-wording.schema.json' with { type: 'json' };
import document from '../../../live-circuit/circuit/agent/frontend/contracts/resolution-document.schema.json' with { type: 'json' };
import scenariosDocument from '../../../live-circuit/circuit/agent/frontend/contracts/flow/project-scenarios.v1.schema.json' with { type: 'json' };
import resolution from '../../../live-circuit/circuit/agent/frontend/contracts/resolution-resolution.schema.json' with { type: 'json' };
import result from '../../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-result.schema.json' with { type: 'json' };
// The flow contracts discovery hands on and takes back (decision 23): each held where it is produced and where it is consumed.
import recommendationFlow from '../../../live-circuit/circuit/agent/frontend/contracts/flow/scenario-inference.v1.schema.json' with { type: 'json' };
import wordingFlow from '../../../live-circuit/circuit/agent/frontend/contracts/flow/scenario-wording.v1.schema.json' with { type: 'json' };
import recordFlow from '../../../live-circuit/circuit/agent/frontend/contracts/flow/project-resolution.v1.schema.json' with { type: 'json' };
import observationRequest from '../../../live-circuit/circuit/agent/frontend/contracts/flow/observation-request.v1.schema.json' with { type: 'json' };
import observationsFlow from '../../../live-circuit/circuit/agent/frontend/contracts/flow/project-observations.v1.schema.json' with { type: 'json' };
import kernels from '../../../live-circuit/circuit/sej/data/kernels.json' with { type: 'json' };
import models from '../transformation-agent/models.json' with { type: 'json' };
import question from './question.json' with { type: 'json' };
import { derive, derivePort } from './derive.mjs';

export const ID = 'propose-project-scenarios';
export const RESULT = question.output;
const digest = value => sha256(canonical(value));
const unique = xs => [...new Set(xs)];
const check = (schema, value, name) => {
  const errors = problems(schema, value);
  if (errors.length) throw Error(name + ' ' + errors.slice(0, 3).join(', '));
  return value;
};
const declarations = inlined(obligations, [feature]);
const resultSchema = inlined(result, [scenariosDocument, document, resolution, inference]);
// The document the proposal writes is project-scenarios.v1, the resolution document under its fixed contract id.
const scenariosSchema = inlined(scenariosDocument, [document]);
// The model's one recommendation as it is handed on, and the resolver's record, each under its flow contract.
const recommendation = inlined(recommendationFlow, [inference]), record = inlined(recordFlow, [resolution]);
const response = inference.$defs.response;
const label = wording.properties.scenarios.additionalProperties.properties.label;
const account = inference.properties.accounts.items;
const strict = properties => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
// The marks a field's schema may carry, as the feature contract declares them.
const marks = feature.properties.input.properties.fields.items.properties.schema.properties;
const MARKS = Object.keys(marks);
// A recommendation refers to identities. Each identity must be accompanied
// by the actual obligation so the rule can try it without seeing the choice.
// A model can only describe public input fields. Exclude classification
// metadata from the question's schema itself. The full feature contract and
// the classified-value guard still check each returned declaration.
const publicFields = JSON.parse(JSON.stringify(feature, (key, value) => MARKS.includes(key) ? undefined : value));
const alternatives = inlined(strict({ recommendation: response,
  obligations: { type: 'array', minItems: 2, items: obligations.properties.obligations.items }
}), [publicFields]);
export const answerForm = () => alternatives;
export function labelsFor(ids) {
  return strict(Object.fromEntries(ids.map(id => [id, strict({ label })])));
}

// What a model may read of a value is its declaration's to say (decision 23). The feature contract's least class (public) is asked
// as it is. A value of any class above it reaches a model only through its field's x-redact, as the engine's redact repair writes it
// (sej/js/repair.js, sej/data/repairs.json): its digest, the default, or masked where it stands. A classification never refuses the
// transformation. Only a credential, or a mark the contract doesn't declare, is withheld from every question.
const [open, ...classes] = marks['x-classification'].enum;
const REDACT = repairs.recipes.find(r => [r.kind].flat().includes('redact'));
const classOf = field => field?.schema?.['x-classification'];
const unmarked = d => ({ ...d, spec: { ...d.spec, input: { ...d.spec.input, fields: d.spec.input.fields.map(f =>
  [open, ...classes].includes(classOf(f)) ? { ...f, schema: Object.fromEntries(Object.entries(f.schema).filter(([k]) => !MARKS.includes(k))) } : f) } } });
// A declaration as a model is shown it, and so as it may come back.
const shown = d => redacted(unmarked(d));
// A field's value as a model may read it; undefined where its class lets a model read it as it is.
function hidden(field, value) {
  const c = classOf(field);
  if (c === undefined || c === open) return undefined;
  if (value === null) return null;
  const src = { id: ID, given: [field], steps: [{ name: 'ask', expression: { op: 'path', path: field.name } }] };
  const [edit] = repairOf({ rule: REDACT.rule, vars: { field: field.name, class: c, step: 'ask' } }, src, { recipes: [REDACT] }).edits;
  return evaluate(edit.to, { input: { [field.name]: value } });
}
// The value a declaration's class governs in a question is the one the resolver holds to its request field: the request observed in
// the case its evidence names. Declarations that redact one value two ways hand it on as its digest, the redaction that says least.
function asked(subject) {
  if (!subject.scope) return subject;
  const observations = Object.fromEntries(Object.entries(subject.facts.observations).map(([c, o]) => {
    const fields = subject.scope.filter(d => d.evidence.request === c)
      .map(d => d.spec.input.fields.find(f => f.name === d.contracts.request)).filter(f => f && ![undefined, open].includes(classOf(f)));
    if (!fields.length) return [c, o];
    const ways = unique(fields.map(f => canonical(hidden(f, o.request))));
    const field = ways.length > 1 ? { name: fields[0].name, schema: { 'x-classification': classOf(fields[0]) } } : fields[0];
    return [c, { ...o, request: hidden(field, o.request) }];
  }));
  return { ...subject, facts: { ...subject.facts, observations }, scope: subject.scope.map(unmarked) };
}

// Pin each question to this request, action and revision. No code files, raw
// project credentials, or other actions' observations travel with the question.
// Classified values are asked redacted as their field says, and credential text withheld.
function askFor(role, req, data, schema, feedback) {
  const model = models[role];
  const subject = redacted(asked({ consumer: model.consumer, contract: model.output, ...data, answer: schema, feedback }));
  if (classifiedIn(subject) || holdsCredential(JSON.stringify(subject))) throw Error('PROPOSAL_HOLDS_CREDENTIAL');
  const messages = [{ role: 'system', content: (role === 'infer' ? question.instruction : question.wording).join('\n') },
    { role: 'user', content: JSON.stringify(subject) }];
  return questionFor(model.capability, [req.requestId, req.project, req.revision, model.consumer], messages, subject);
}

async function ask(role, ctx, data, schema, feedback = null) {
  const admission = askFor(role, ctx.request, data, schema, feedback);
  const output = await ctx.services.ask(admission, models[role].consumer);
  const value = modelReply(output, admission, models[role].evidence);
  if (value === undefined) throw Error('MODEL_RECEIPT_MISMATCH');
  if (classifiedIn(value) || holdsCredential(JSON.stringify(value))) throw Error('CLASSIFIED_MODEL_ANSWER');
  ctx.questions.push({ role, requestId: admission.input.requestId });
  return value;
}

// The reader owns the complete sources. The projection in the request must
// describe those same steps, including event ports and conditional completions.
function deriveRevision(ctx) {
  const { request, D, state } = ctx, { project, revision } = request;
  ctx.events = derive(request);
  const R = resolverOf(D), world = R.world(state.rev);
  if (project !== D.project.id || world.digest !== revision || digest(D.resolver) !== D.ruleset.digest ||
      request.entry !== D.project.from.entry) throw Error('REVISION_MISMATCH');
  const taken = D.project.revisions.find(r => r.taken);
  const page = D.taken[taken.taken.file];
  const expected = proposalRequestOf({ ...request, files: {}, revision: { ...world, page } });
  if (canonical(request.sej) !== canonical(expected.sej)) throw Error('INDEX_MISMATCH');
  ctx.reading = R.reading(state.rev);
  if (!ctx.reading.steps) throw Error('EMPTY_REVISION');
}

// Each public behavior of the reading is observed on each case in scope before the rule runs (decision 9), through the bound kernel:
// asked as observation-request.v1, one for each kernel, and answered as project-observations.v1. A behavior is run on the cases of the
// declarations whose bindings name it as their trigger, or on every case in scope where none does, on the kernel its binding names or else its probe's
// (sej/data/kernels.json profiles). What the kernel observed answers only this revision's digest: evidence kept for the same digest is
// read and nothing runs, and nothing is carried from, or answered by, another revision. Either way the turn keeps what it read as
// project-observations.v1, one for each kernel (ctx.observations).
async function observe(ctx) {
  const { D, state, request, services } = ctx;
  const R = resolverOf(D);
  const kept = state.observed.find(id => R.world(id).digest === request.revision && R.observations(id));
  if (kept) { ctx.observations = keptObservations(ctx, R.observations(kept)); return; }
  for (const [kernel, requests] of asksOf(ctx)) {
    const asked = check(observationRequest, { contractId: observationRequest.properties.contractId.const, project: request.project,
      revision: request.revision, requests }, 'OBSERVATION_REQUEST_INVALID');
    const answer = check(observationsFlow, await services.observe(asked), 'OBSERVATIONS_INVALID');
    if (answer.project !== request.project || answer.revision !== request.revision || answer.kernel !== kernel ||
        requests.some(r => !answer.cases.some(c => c.action === r.action && c.case === r.case))) throw Error('OBSERVATIONS_MISMATCH');
    ctx.observations.push(answer);
  }
  /** @type {Record<string, Record<string, any>>} */ const observed = {};
  for (const answer of ctx.observations) for (const c of answer.cases) (observed[c.action] ??= {})[c.case] = { change: c.change, request: c.request ?? null };
  ctx.D = { ...D, observations: { [request.revision]: observed } };
  state.observed.push(state.rev);
}
// Evidence already kept for this digest, as project-observations.v1 for each kernel it was asked of: the kept evidence holds only each
// case's change and request, so its setup, probes and completions are empty. A kernel none of whose cases was kept answers nothing.
function keptObservations(ctx, kept) {
  const { request } = ctx;
  const once = requests => [...new Map(requests.map(r => [r.action + '\n' + r.case, r])).values()];
  return [...asksOf(ctx)].filter(([kernel]) => kernel).map(([kernel, requests]) => ({ contractId: observationsFlow.properties.contractId.const, project: request.project,
    revision: request.revision, kernel, cases: once(requests).filter(r => typeof kept[r.action]?.[r.case]?.change === 'string').map(r => ({ action: r.action,
      case: r.case, setup: [], before: {}, event: { action: r.action }, after: {}, change: kept[r.action][r.case].change, request: kept[r.action][r.case].request ?? null, completions: [] })) }))
    .filter(answer => answer.cases.length).map(answer => check(observationsFlow, answer, 'OBSERVATIONS_INVALID'));
}
// Each case to observe, for each kernel it runs on.
function asksOf(ctx) {
  const { D, state } = ctx, R = resolverOf(D);
  const members = R.members({ ...state, members: unique([...state.members, ...ctx.accounts.map(a => a.obligation)]) });
  const kernelOf = d => R.bindingAt(state.rev, d)?.kernel ?? kernels.profiles[d.evidence.probe]?.kernel;
  const casesOf = d => d.evidence.cases.map(c => ({ case: c.case, kernel: kernelOf(d) }));
  const inScope = R.declarations(state), all = [...inScope, ...members];
  const triggered = action => all.filter(d => R.bindingAt(state.rev, d)?.trigger?.action === action);
  // A binding's trigger the reading does not list runs through the circuits its operations are bound at.
  const boundAt = action => unique(triggered(action).flatMap(d => R.bindingAt(state.rev, d).operations.flatMap(op => (op.at ?? []).map(a => a.circuit))));
  const actions = [...ctx.reading.triggers, ...unique(all.map(d => R.bindingAt(state.rev, d)?.trigger?.action).filter(Boolean))
    .filter(a => !ctx.reading.triggers.some(t => t.action === a)).map(action => ({ action, roots: boundAt(action) }))];
  const asks = new Map();
  for (const t of actions) {
    const by = triggered(t.action);
    for (const k of (by.length ? by : inScope).flatMap(casesOf)) for (const circuit of t.roots) {
      const one = { action: t.action, circuit, case: k.case, kernel: k.kernel };
      asks.set(canonical(one), one);
    }
  }
  const byKernel = new Map();
  for (const one of asks.values()) byKernel.set(one.kernel, [...(byKernel.get(one.kernel) ?? []), one]);
  return byKernel;
}

async function bind(ctx) {
  const { state, request, services } = ctx;
  const R = resolverOf(ctx.D);
  const members = unique([...state.members, ...ctx.accounts.map(a => a.obligation)]);
  for (const d of [...R.declarations(state), ...R.members({ ...state, members })]) {
    const before = R.bindingAt(state.rev, d);
    if (before && before.operations.every(op => (op.bound ?? []).every(a => a.holds))) continue;
    const supplied = await services.bind({ project: request.project, revision: request.revision, obligation: d.id });
    if (supplied?.obligation !== d.id || supplied.binding?.project !== request.project ||
        supplied.binding.since !== state.rev) throw Error('BINDING_MISMATCH');
    const prior = ctx.D.obligations;
    // Member bindings carry triggers and adapters. Check them against
    // the declaration's binding contract, preserving all earlier revisions.
    if (members.includes(d.id)) {
      const obligations = prior.obligations.map(o => o.id === d.id
        ? { ...o, bindings: [...o.bindings, supplied.binding] } : o);
      const updated = check(declarations, { ...prior, obligations }, 'MEMBER_BINDING_INVALID');
      ctx.D = { ...ctx.D, obligations: updated };
      continue;
    }
    const updated = { ...prior, supplied: [...prior.supplied.filter(b => b.id !== supplied.id), supplied] };
    check(declarations, updated, 'BINDING_INVALID');
    ctx.D = { ...ctx.D, obligations: updated };
    state.supplied = unique([...state.supplied, supplied.id]);
  }
}

function resolve(ctx) {
  const R = resolverOf(ctx.D);
  ctx.state.resolved = unique([...ctx.state.resolved, ctx.state.rev]);
  ctx.initial = R.resolution(ctx.state);
  for (const row of ctx.initial) {
    if (!row.disposition || row.run.caught) throw Error('RESOLVER_UNANSWERED');
  }
}

async function infer(ctx) {
  const { state, request } = ctx;
  for (const row of ctx.initial) {
    const D = ctx.D, R = resolverOf(D);
    if (row.trigger.kind !== D.ruleset.resolves || row.disposition !== 'NO_MATCH') continue;
    const { trigger, facts } = row;
    const source = Object.fromEntries(trigger.roots.map(id => [id, R.world(state.rev).sources[id]]));
    const scope = D.obligations.obligations.filter(d => state.inScope.includes(d.id));
    const seen = new Set();
    let feedback = null;
    for (;;) {
      const value = await ask('infer', ctx, { trigger, facts, source, scope }, alternatives, feedback);
      const key = digest(value);
      if (seen.has(key)) throw Error('INFERENCE_NO_PROGRESS: ' + feedback);
      seen.add(key);
      try {
        const { recommendation: suggestion, obligations: proposed } = check(alternatives, value, 'INFERENCE_INVALID');
        if (suggestion.action !== trigger.action || suggestion.revision !== request.revision) throw Error('INFERENCE_STALE');
        const ids = new Set(proposed.map(o => o.id));
        if (ids.size !== proposed.length || ids.size !== suggestion.candidates.length ||
            suggestion.candidates.some(id => !ids.has(id))) throw Error('ALTERNATIVES_MISMATCH');
        const all = new Map(D.obligations.obligations.map(o => [o.id, o]));
        for (const candidate of proposed) {
          const original = all.get(candidate.id);
          if (original && digest(shown(original)) !== digest(candidate)) throw Error('DECLARATION_CONFLICT');
          if (!original) all.set(candidate.id, { ...candidate, kept: 'inferred' });
        }
        const augmented = { ...D, obligations: check(declarations, { ...D.obligations, obligations: [...all.values()] }, 'INVALID_OBLIGATION') };
        const trial = { ...state, inScope: unique([...state.inScope, ...ids]) };
        const evaluator = resolverOf(augmented), candidates = evaluator.declarations(trial);
        for (const candidate of candidates.filter(d => ids.has(d.id))) {
          const binding = evaluator.bindingAt(state.rev, candidate);
          if (!binding || binding.operations.some(op => op.bound?.some(a => !a.holds))) throw Error('UNBOUND_ALTERNATIVE');
        }
        // No recommendation, rationale, or predictions go to the resolver.
        const tested = evaluator.run(facts, candidates);
        const choice = checkedDefault(suggestion, { ...tested, facts, trigger, tried: tested.disposition }, D.ruleset);
        ctx.D = augmented;
        state.inScope = unique([...state.inScope, choice]);
        state.drafted = unique([...state.drafted, choice]);
        // Handed on as the model's one recommendation, scenario-inference.v1, its contract id set as it is handed on.
        ctx.inferences.push(check(recommendation, { ...suggestion, contractId: models.infer.output }, 'INFERENCE_INVALID'));
        break;
      } catch (e) {
        feedback = e.message;
      }
    }
  }
}

function accountFor(ctx) {
  const { state, D, reading } = ctx, R = resolverOf(D);
  const byId = new Map(D.obligations.obligations.map(o => [o.id, o]));
  const accounts = ctx.accounts;
  for (const a of accounts) {
    check(account, a, 'ACCOUNT_INVALID');
    const d = byId.get(a.obligation), b = d && R.bindingAt(state.rev, d);
    if (!b || b.trigger?.action !== a.trigger.action || b.trigger.kind !== a.trigger.kind) throw Error('ACCOUNT_TRIGGER_MISMATCH');
    state.members = unique([...state.members, a.obligation]);
    state.drafted = unique([...state.drafted, a.obligation]);
  }
  const resolved = R.resolution(state);
  const members = R.members(state);
  const served = new Set(members.map(d => R.bindingAt(state.rev, d)?.trigger?.action));
  const actions = new Set(resolved.map(r => r.trigger.action));
  if (reading.triggers.some(t => !served.has(t.action) && !actions.has(t.action))) throw Error('UNOBSERVED_TRIGGER');
  for (const r of resolved) {
    if (D.ruleset.resolved.includes(r.disposition)) continue;
    if (r.disposition !== 'AMBIGUOUS' || r.ids.length < 2) throw Error('UNRESOLVED_ACTION: ' + r.disposition);
    ctx.choices.push({ action: r.trigger.action, ids: r.ids });
  }
  const doc = R.document(state);
  if (!doc.scenarios.length || doc.unassigned.length || doc.coverage.claimed !== reading.steps ||
      doc.scenarios.some(sc => sc.operations.some(op => op.broken))) throw Error('UNACCOUNTED_STEPS');
  ctx.document = check(scenariosSchema, doc, 'DOCUMENT_INVALID');
  ctx.resolution = check(record, R.record(state), 'RESOLUTION_INVALID');
}

// A label's words (decision 23): the project's own (its identifiers split into words, its strings and its comments), the feature's it
// labels, or a plain word the command lists (question.json `plain`, held to the wording contract's).
const wordsOf = text => String(text ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/).filter(Boolean);
const plain = check(wording.properties.plain, question.plain, 'PLAIN_WORDS_INVALID');

async function word(ctx) {
  if (!ctx.wording) return;
  const { request, document } = ctx;
  const settled = document.scenarios.filter(s => s.stands.length && s.stands.every(id => ctx.D.ruleset.resolved.includes(id)));
  if (!settled.length) return;
  const ids = settled.map(s => s.obligation);
  const vocabulary = new Set([...request.files.flatMap(f => wordsOf(f.text)), ...plain]);
  const own = id => { const o = ctx.D.obligations.obligations.find(x => x.id === id); return new Set(wordsOf(JSON.stringify([o?.title, o?.spec?.title, o?.spec?.story]))); };
  const seen = new Set();
  let feedback = null;
  // What fails goes back to the model with what it failed on, until a label holds or the model repeats itself.
  for (;;) {
    const labels = await ask('word', ctx, { identities: settled.map(({ obligation, label, event }) => ({ obligation, label, event })), plain }, labelsFor(ids), feedback);
    const key = digest(labels ?? null);
    if (seen.has(key)) throw Error(feedback);
    seen.add(key);
    try {
      // Handed on as scenario-wording.v1: a label for each scenario the rule settled, beside the meaning it leaves as it is.
      const worded = check(wordingFlow, { contractId: models.word.output, project: request.project, revision: request.revision,
        meaning: document.digests.semantic, labels: Object.fromEntries(ids.map(id => [id, { label: labels?.[id]?.label }])) }, 'LABEL_INVALID');
      for (const id of ids) {
        const mine = own(id), off = unique(wordsOf(worded.labels[id].label).filter(w => !vocabulary.has(w) && !mine.has(w)));
        if (off.length) throw Error(`LABEL_INVALID ${id} uses ${off.join(', ')}, which neither the project nor its feature says`);
      }
      // Rebuild from the rule's document. Even an answer that includes extra
      // fields cannot replace any outcome, identity, binding or operation.
      const scenarios = document.scenarios.map(s => ids.includes(s.obligation) ? { ...s, label: worded.labels[s.obligation].label } : s);
      ctx.document = check(scenariosSchema, { ...document, scenarios }, 'WORDED_DOCUMENT_INVALID');
      return;
    } catch (e) {
      feedback = e.message;
    }
  }
}

function answer(ctx) {
  const { request, document, resolution, inferences, accounts, choices, questions, events } = ctx;
  const { revision, project } = request;
  const inference = { contractId: models.infer.output, project, revision, inferences, accounts };
  return check(resultSchema, { contractId: RESULT, command: ID, status: 'PROPOSED', project, revision,
    document, resolution, inference, choices, questions, events: events.map(e => ({
      port: e.port, source: e.source, reaches: e.reaches.length, guards: e.guards.length })) }, 'PROPOSAL_INVALID');
}

export const steps = { derive: deriveRevision, observe, bind, resolve, infer, account: accountFor, word, answer };
export const form = { id: ID, meaning: question.meaning, output: RESULT, telemetry: question.telemetry,
  steps: Object.keys(steps), derive: derivePort };

export async function run(request, { D, state, accounts, wording = false, services }) {
  const ctx = { request, D, state: structuredClone(state), accounts, wording, services, questions: [], choices: [], inferences: [], observations: [] };
  for (const step of form.steps) {
    const output = await steps[step](ctx);
    if (step === 'answer') return { output, state: ctx.state, D: ctx.D, observations: ctx.observations };
  }
}

// Only governed replies for these exact questions can stand in for a model.
// Old grouped proposals, design examples and foreign revisions cannot become a twin.
export function twinOf(recorded) {
  if (!Array.isArray(recorded.replies) || !recorded.replies.length) throw Error('TRANSFORMATION_RECORDING_REQUIRED');
  const replies = new Map(recorded.replies.map(r => [r.requestId, r]));
  return { ...form, id: ID + '-fixture', async run(request, options) {
    if (canonical(request) !== canonical(recorded.request)) throw Error('TWIN_REQUEST_MISMATCH');
    return run(request, { ...options, services: { ...options.services, ask: async admission => {
      const reply = replies.get(admission.input.requestId);
      if (!reply) throw Error('TWIN_REPLY_MISSING');
      return reply;
    } } });
  } };
}
