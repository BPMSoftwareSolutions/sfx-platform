// One user request admits one turn. Roles and the contracts on each side are
// named by the repository transformation experience. No implicit continuation
// into publication, execution or application of a proposed repair. Execute is
// no turn: a run request goes from the circuit view straight to the scenario runner.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/consumer-fixtures.test.mjs
import { problems, inlined } from '../../../live-circuit/circuit/contract-check.js';
import { componentSourceOf } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { sourceText, workingProjectOf } from '../../../live-circuit/circuit/agent/js/project-files.js';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { contracts } from '../../../live-circuit/circuit/agent/js/data.js';
import { verificationOf, debugResultOf } from '../../../live-circuit/circuit/sej/js/verify-scenario.js';
import { ctx, proofOf, fixtureRun, spansOf, scenarioSej, workspaceApi } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { executeBound } from '../../../live-circuit/circuit/kernel/js/run-scenario-circuit.js';
import { run as propose } from '../propose-project-scenarios/form.mjs';
import { digest, reviewed, publish } from '../publish-project-scenarios/form.mjs';
import models from './models.json' with { type: 'json' };
import experience from '../../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json' with { type: 'json' };
import sejSource from '../../../live-circuit/circuit/sej/contracts/sej-source.schema.json' with { type: 'json' };

export const form = { id: 'transformation-agent', models };
const consumer = id => experience.consumers.find(c => c.id === id);
for (const { consumer: id, output } of Object.values(models)) {
  if (consumer(id)?.kind !== 'model' || !consumer(id).produces.includes(output)) throw Error('UNKNOWN_MODEL_ROLE');
}

// Each contract a turn is held to, found by rule: the one registered contract whose contractId is the identity.
const schemas = new Map();
function schemaOf(id) {
  if (!schemas.has(id)) {
    const found = [...contracts.values()].filter(doc => doc?.properties?.contractId?.const === id);
    if (found.length !== 1) throw Error(`${id} names ${found.length} registered contracts`);
    schemas.set(id, inlined(found[0], contracts.values()));
  }
  return schemas.get(id);
}
// What its contract doesn't hold goes back to the loop as that contract's failure, named as every form names one.
const failed = (id, errors) => Error(id.replace(/\.v\d+$/, '').replace(/[^A-Za-z0-9]+/g, '_').toUpperCase() + '_INVALID ' + errors.slice(0, 3).join(', '));
function held(id, doc, schema = schemaOf(id)) {
  const errors = problems(schema, doc);
  if (errors.length) throw failed(id, errors);
  return doc;
}
const featureOf = (D, scene) => D.experience.features.find(f => f.scene === scene)?.feature;
const outcome = (feature, classification) => feature.outcomes.find(o => o.classification === classification)?.id;

// Every circuit a turn hands back is SEJ by the shared engine's contract, under its own id.
const sej = inlined(sejSource);
function heldSej(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) throw failed('sej-source', ['not a map of circuits']);
  for (const [id, src] of Object.entries(map)) {
    held('sej-source', src, sej);
    if (src.id !== id) throw failed('sej-source', [`${src.id} under ${id}`]);
  }
}

// The lines each circuit came from, as the reader wrote them at the revision read: each port's function and, where the
// reader traced them, each step's lines in the module's own file. Kept beside the digest of the bytes they index, so the
// page links only lines it can prove against the import. A revision the reader didn't write carries none.
function linesOf(D, rev, modules) {
  const r = D.project.revisions.find(x => x.id === rev), taken = r?.taken ? D.taken[r.taken.file] : null;
  return modules.map(m => {
    const written = taken?.modules.find(x => x.path === m.path)?.written, text = D.code?.[m.path];
    if (!written || typeof text !== 'string') return m;
    const last = text.split('\n').length, lines = {};
    for (const [port, { source }] of Object.entries(written.app.ports)) {
      const at = written.controller?.entries?.[port], names = new Set(written.sources[source]?.steps.map(st => st.name));
      if (![at?.line, at?.end].every(Number.isInteger) || at.line < 1 || at.line > at.end || at.end > last) continue;
      const steps = {};
      for (const f of written.trace?.[source] ?? []) {
        if (f?.file !== m.path || !names.has(f.at) || !Number.isInteger(f.line) || f.line < at.line || f.line > at.end) continue;
        const [from, to] = steps[f.at] ?? [f.line, f.line];
        steps[f.at] = [Math.min(from, f.line), Math.max(to, f.line)];
      }
      lines[source] = { from: at.line, to: at.end, ...(Object.keys(steps).length ? { steps } : {}) };
    }
    return { ...m, digest: sha256(text), lines };
  });
}

// The one choice no case can decide, with the evidence on both sides: each case the candidates were checked on, what the
// kernel observed and what each candidate predicts. The question is the choosing act's own words.
function exceptionOf(D, output, choice) {
  const answer = output.resolution.answers.find(a => a.action === choice.action);
  const act = D.acts.find(a => a.does?.choose && a.when.dispositions.includes(answer?.disposition));
  const rows = (answer?.candidates ?? []).filter(c => choice.ids.includes(c.id));
  const names = [...new Set(rows.flatMap(c => c.cases.map(k => k.case)))];
  const cases = names.map(name => {
    const seen = rows.map(c => [c.id, c.cases.find(k => k.case === name)]).filter(([, k]) => k);
    return { case: name, observed: seen.map(([, k]) => k.observed).find(o => typeof o === 'string'),
      predictions: Object.fromEntries(seen.filter(([, k]) => typeof k.expected === 'string').map(([id, k]) => [id, k.expected])) };
  }).filter(k => typeof k.observed === 'string');
  return { action: choice.action, candidates: choice.ids, question: act?.about, cases };
}

// Transform: the commit read into SEJ by rule, decomposed, inferred and accounted for. It ends on its outcome contract:
// TRANSFORMED only when every step is claimed, every operation is bound and every provider stands under a kernel, and it
// claims no verification. The reading, its SEJ and the documents are handed back beside it.
async function transform(request, { services, feature }) {
  const read = await services.read(request), from = read?.D.project.from;
  if (!read || request.repository !== from?.repo || request.revision !== from?.commit) throw Error('STALE_READING');
  const proposed = await propose(read.request, { ...read, services });
  const { output } = proposed;
  if (!await services.current(output.project, output.revision)) throw Error('STALE_REVISION');
  const circuits = Object.fromEntries(output.document.scenarios.map(sc => [sc.id, scenarioSej(proposed.D, sc)]));
  // Carry only the active reading and its declarations. The UI owns its
  // views, words, history and navigation. No design bundle crosses the port.
  const { D, state } = proposed, R = ctx(D), { modules, sources, id } = R.world(state.rev);
  heldSej(sources);
  heldSej(circuits);
  const { inScope, members, drafted, supplied, accepted } = state;
  const reading = { id, modules: linesOf(D, state.rev, modules), obligations: D.obligations, inScope, members, drafted, supplied, accepted };
  await services.hand?.({ inputRevision: digest(read.D.code), output, reading, sources, circuits });
  const doc = output.document, { steps, claimed, unassigned } = doc.coverage, [choice] = output.choices;
  const kernels = [...new Set(doc.scenarios.map(sc => sc.kernel ?? D.ruleset.scenario.kernel))];
  const bound = doc.scenarios.every(sc => sc.operations.every(op => !op.broken && (op.at?.length || op.invokes || op.adapter)));
  const standing = kernels.every(k => D.cm.kernels.kernels.some(x => x.id === k));
  if (!choice && !(bound && standing && !unassigned && claimed === steps)) throw Error('UNACCOUNTED_STEPS');
  return { contractId: feature.outcomeContract, status: outcome(feature, choice ? null : 'success'), repository: request.repository,
    commit: request.revision, revision: output.revision, scenarios: digest(doc),
    coverage: { files: Object.keys(read.D.code).length, read: new Set(modules.map(m => m.path)).size, steps, claimed, unassigned },
    kernels, ...(choice ? { exception: exceptionOf(D, output, choice) } : {}) };
}

// Re-run every caller against its actual callees. Only external data comes from the observation for this exact digest. A
// prior trace cannot certify a move. One row for each operation that hands off to another scenario.
async function handoffsOf(D, state, doc, proof) {
  const R = ctx(D), at = R.evidenceAt(state), key = (circuit, op) => circuit + '/' + op;
  const callers = doc.scenarios.filter(sc => sc.operations.some(op => op.invokes));
  const rows = callers.flatMap(sc => sc.operations.filter(op => op.invokes).map(op => ({ key: key(sc.id, op.id), row: { from: sc.obligation, op: op.id, to: op.invokes } })));
  const tested = new Set(), missed = new Map(), miss = (k, reason) => { if (!missed.has(k)) missed.set(k, reason); };
  if (at && R.world(at).digest === doc.revision) {
    const observations = R.observations(at), sources = new Map(doc.scenarios.map(sc => [sc.id, scenarioSej(D, sc)]));
    for (const sc of callers) for (const f of sc.fixtures) {
      const own = rows.filter(r => r.key.startsWith(sc.id + '/')), visits = [], adapter = {
        effect(call) {
          const target = doc.scenarios.find(t => t.id === call.circuit);
          const observed = observations[target.actions[0]]?.[f.case];
          if (!observed) throw Error('MISSING_OBSERVATION');
          return { ...call, answer: observed };
        }
      };
      try {
        await executeBound({ D, record: { document: doc, revision: doc.revision }, sources, circuit: sc.id, input: {}, adapter, run: f.case, visits });
      } catch (error) { for (const r of own) miss(r.key, error.message); continue; }
      for (const v of visits) {
        const row = proof.runs.find(r => r.scenario === v.circuit && r.case === f.case), parent = v.parent && visits.find(p => p.id === v.parent);
        const holds = row && v.outcome === row.expect && row.kernel === v.kernel;
        if (parent && holds) tested.add(key(parent.circuit, v.via));
        else if (!holds) for (const k of parent ? [key(parent.circuit, v.via)] : own.map(r => r.key)) miss(k, 'CASE_MISSED');
      }
    }
  }
  return rows.map(({ key: k, row }) => {
    const reason = missed.get(k) ?? (tested.has(k) ? null : 'HANDOFF_MISSING');
    return { ...row, holds: !reason, ...(reason ? { reason } : {}) };
  });
}

/**
 * Verify, as verify-scenario answers it: every case of the revision run through the kernel its binding names, every handoff to a
 * downstream consumer, and the resolver's fixtures beside their twins, written as the scene's outcome for the working SEJ the
 * cases ran on. A request for another revision or scenarios document is stale: its cases are none of the ones run.
 */
export async function verify(D, state, request, feature = featureOf(D, 'verify')) {
  const R = ctx(D), revision = R.world(state.rev).digest, doc = R.document(state), scenarios = digest(doc);
  // The working project the cases run, by its working-project.v1 digest: the one the request names, stale where a buffer has changed since.
  const current = workingOf(D, state), working = request.working ?? current;
  const stale = request.revision !== revision || request.scenarios !== scenarios || working !== current, proof = proofOf(D, state);
  // Only a transformed revision is verified: one with a step unclaimed, an operation unbound, an identity undecided or a working edit
  // fails every case on what keeps it from review.
  let untransformed = null;
  try { reviewed(D, state); } catch (error) { untransformed = error.message; }
  const kernelOf = id => doc.scenarios.find(sc => sc.id === id)?.kernel ?? D.ruleset.scenario.kernel;
  const cases = (proof?.runs ?? []).map(r => {
    const holds = !stale && !untransformed && r.holds && !!r.kernel && r.outcome === r.expect;
    const reason = stale ? 'STALE_REVISION' : untransformed ?? (holds ? null : 'CASE_MISSED');
    return { scenario: r.scenario, case: r.case, kernel: r.kernel ?? kernelOf(r.scenario), expected: r.expect,
      observed: stale ? null : r.outcome, holds, ...(reason ? { reason } : {}) };
  });
  const handoffs = stale || !proof ? [] : await handoffsOf(D, state, doc, proof);
  const twinned = D.fixtures.fixtures.filter(x => x.twin), rules = [];
  for (const f of twinned) {
    const other = D.fixtures.fixtures.find(t => t.id === f.twin), a = other && fixtureRun(D, other), b = fixtureRun(D, f);
    if (typeof a?.outcome !== 'string' || typeof b.outcome !== 'string') continue;
    rules.push({ fixture: other.id, twin: f.id, disposition: a.outcome, reversed: b.outcome,
      holds: !!a.holds && !!b.holds && a.outcome === b.outcome && digest(a.result.ids) === digest(b.result.ids) });
  }
  // Every rule fixture holds, twinned or not: one with no twin has no row of its own, and still keeps the revision unverified.
  const rulesHeld = !!proof?.rules.length && proof.rules.every(r => r.holds) && rules.length === twinned.length;
  return verificationOf(feature, request, { revision, scenarios, working, cases, handoffs, rules, rulesHeld });
}
/** The working project a state stands on, by its working-project.v1 digest (agent/js/project-files.js). @param {any} D @param {any} state */
export const workingOf = (D, state) => workingProjectOf(D, workspaceApi(D, state), state.ide)?.digest ?? null;

// Debug: the failure reproduced from its own evidence, its cause traced to the original lines, the agent's repair proposed as
// scenario-repair.v1 and applied only to an isolated working revision, then the same case and every other scenario re-run there.
// verify-scenario answers the scene's outcome.
async function debug(request, { D, state, services, feature }) {
  const R = ctx(D), issue = digest(request), evidence = request.evidence;
  const failure = await services.reproduce(request);
  if (!failure?.run) throw Error('NOT_REPRODUCED');
  const reproduced = { run: failure.run, revision: failure.revision, outcome: failure.actual ?? null };
  const original = (after, holds) => ({ case: evidence.id, expected: evidence.expected, before: failure.actual ?? null, after, holds });
  const open = (reason, more = {}) => debugResultOf(feature, { issue, reproduced, working: request.revision, checks: [original(null, false)], consumers: [], reason, ...more });
  if (R.world(state.rev).digest !== request.revision) return open('STALE_REVISION');
  if (failure.revision !== request.revision || failure.circuit !== request.circuit || canonical(failure.evidence) !== canonical(evidence) ||
      failure.expected !== evidence.expected || !failure.actual || failure.expected === failure.actual) return open('NOT_REPRODUCED');
  const sc = R.document(state).scenarios.find(s => s.id === failure.scenario), op = sc?.operations.find(o => o.id === failure.operation);
  const circuitDigest = (data, scenario) => sha256(sourceText(scenarioSej(data, scenario)));
  if (!op?.at.some(a => a.circuit === failure.source) || circuitDigest(D, sc) !== request.circuit ||
      !sc.fixtures.some(f => f.case === failure.fixture) || !failure.kernel || !failure.input) return open('NOT_REPRODUCED');
  // Point the review at the verified original. An edit in the failing
  // revision has no permalink. Never lend it a link to another operation.
  const part = 'operation:' + op.id, baseline = { ...state, rev: R.world(D.review.revision).id };
  const at = spansOf(D, baseline, sc, part).filter(x => x.circuit === failure.source);
  const source = componentSourceOf(D, sc.id, part, at), [span] = source?.spans ?? [];
  if (!span) return open('SOURCE_UNAVAILABLE');
  const divergence = { operation: op.id, circuit: failure.source, kernel: failure.kernel, source: { path: span.path, lines: span.lines } };
  const fix = await services.reviewedFix(failure, source);
  if (!fix) return open('REVIEW_REQUIRED', { divergence });
  // The repair, as the agent proposes it: its cause, the smallest change as SEJ before and after, and every consumer of the repaired behavior.
  const repaired = fix.D && ctx(fix.D).document(fix.state).scenarios.find(s => s.id === failure.scenario);
  const steps = (src, other) => (src?.steps ?? []).filter(s => !(other?.steps ?? []).some(o => canonical(o) === canonical(s)));
  const was = scenarioSej(D, sc), now = repaired && scenarioSej(fix.D, repaired), paths = D.surface.workspace.paths;
  const proposed = held('scenario-repair.v1', { contractId: 'scenario-repair.v1', issue, cause: divergence,
    change: { file: paths.circuits + '/' + sc.id + paths.sej, before: steps(was, now), after: steps(now, was) },
    consumers: [...new Set(R.document(state).scenarios.filter(s => s.operations.some(o => o.invokes === sc.obligation)).map(s => s.obligation))],
    state: 'PROPOSED' });
  await services.hand?.(proposed);
  if (!fix.approved || fix.revision === request.revision || fix.D?.project.id !== D.project.id) return open('REVIEW_REQUIRED', { divergence, repair: digest(proposed) });
  const applied = held('scenario-repair.v1', { ...proposed, state: 'APPLIED', workingRevision: fix.revision });
  await services.hand?.(applied);
  const more = { divergence, repair: digest(applied), working: fix.revision };
  if (!repaired || circuitDigest(fix.D, repaired) !== fix.circuit) return open('RETRY_MISMATCH', more);
  const after = await services.reproduce({ ...request, revision: fix.revision, circuit: fix.circuit });
  const retried = !!after?.run && after.run !== failure.run && after.revision === fix.revision && after.circuit === fix.circuit &&
    canonical(after.evidence) === canonical(evidence) && after.scenario === failure.scenario && after.fixture === failure.fixture &&
    after.kernel === failure.kernel && after.expected === evidence.expected && after.actual === evidence.expected &&
    digest(after.input) === digest(failure.input);
  if (!retried) return open('RETRY_FAILED', { ...more, checks: [original(after?.actual ?? null, false)] });
  // The same case held on the working revision, every other case of the repaired scenario re-run beside its run at the failing one,
  // and every other scenario of the failing revision checked again downstream.
  const checked = await verify(fix.D, fix.state, { revision: fix.revision, scenarios: digest(ctx(fix.D).document(fix.state)) });
  const before = proofOf(D, state)?.runs ?? [];
  const checks = [original(after.actual, true), ...checked.cases.filter(k => k.scenario === failure.scenario && k.case !== evidence.id)
    .map(k => ({ case: k.case, expected: k.expected, before: before.find(b => b.scenario === k.scenario && b.case === k.case)?.outcome ?? null, after: k.observed, holds: k.holds }))];
  const consumers = R.document(state).scenarios.filter(s => s.id !== failure.scenario).map(s => {
    const mine = checked.cases.filter(k => k.scenario === s.id);
    return { id: s.obligation, holds: mine.length > 0 && mine.length === s.fixtures.length && mine.every(k => k.holds) };
  });
  const unverified = checked.status !== outcome(featureOf(fix.D, 'verify'), 'success') &&
    [...checked.cases, ...checked.handoffs].find(r => !r.holds)?.reason;
  const reason = unverified || (consumers.some(c => !c.holds) ? 'CONSUMER_MISSING' : checks.some(c => !c.holds) ? 'RETRY_FAILED' : null);
  return debugResultOf(feature, { issue, reproduced, ...more, checks, consumers, ...(reason ? { reason } : {}) });
}

// Verify and Publish hand the request to the verifier and the publisher, and the turn ends on what they wrote.
const verbs = {
  transform,
  verify: (request, { D, state, feature }) => verify(D, state, request, feature),
  publish: (request, { D, state, services, feature }) =>
    publish(D, state, request, { ...services, verify: asked => verify(D, state, asked) }, feature),
  debug
};
export async function turn(verb, request, context) {
  const feature = featureOf(context.D, verb);
  if (!feature || !Object.hasOwn(verbs, verb)) throw Error('UNKNOWN_TURN');
  if (problems(schemaOf(feature.input.contract), request).length ||
      feature.input.fields.some(f => f.type === 'string' && !request[f.name].trim())) throw Error('INVALID_TURN_REQUEST');
  const answer = await verbs[verb](request, { ...context, feature });
  // A turn ends on its scene's outcome as its producer wrote it, held to that contract, on a status its scene declares.
  held(feature.outcomeContract, answer);
  if (!feature.outcomes.some(o => o.id === answer.status)) throw failed(feature.outcomeContract, [`status ${answer.status} is none of the scene's outcomes`]);
  return answer;
}
