// One user request admits one turn. Roles and the contracts on each side are
// named by the repository transformation experience. No implicit continuation
// into publication, execution or application of a proposed repair.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/propose.test.mjs
import { problems, inlined } from '../../../live-circuit/circuit/contract-check.js';
import { componentSourceOf } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { sourceText } from '../../../live-circuit/circuit/agent/js/project-files.js';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { requestSchemaOf } from '../../../live-circuit/circuit/sej/js/contract-identities.js';
import { ctx, proofOf, fixtureRun, spansOf, scenarioSej } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { executeBound, runScenarioCircuit } from '../../../live-circuit/circuit/kernel/js/run-scenario-circuit.js';
import { run as propose } from '../propose-project-scenarios/form.mjs';
import { digest, reviewed, publish, readPublished } from '../publish-project-scenarios/form.mjs';
import models from './models.json' with { type: 'json' };
import experience from '../../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json' with { type: 'json' };
import sejSource from '../../../live-circuit/circuit/sej/contracts/sej-source.schema.json' with { type: 'json' };

// TEMPORARY, until the refusals are declared as data: a turn's answer outside its scene's outcomes, and a circuit it
// hands back that isn't SEJ by the shared engine's contract.
const UNDECLARED = { outcome: 'UNDECLARED_TURN_OUTCOME', sej: 'INVALID_TURN_SEJ' };

export const form = { id: 'transformation-agent', models, output: 'repository-transformation-result.v1' };
const consumer = id => experience.consumers.find(c => c.id === id);
for (const { consumer: id, output } of Object.values(models)) {
  if (consumer(id)?.kind !== 'model' || !consumer(id).produces.includes(output)) throw Error('UNKNOWN_MODEL_ROLE');
}

// Every circuit a turn hands back is SEJ by the shared engine's contract, under its own id.
const sej = inlined(sejSource);
const heldSej = map => !!map && typeof map === 'object' && !Array.isArray(map) &&
  Object.entries(map).every(([id, src]) => src?.id === id && !problems(sej, src).length);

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

async function transform(request, { services }) {
  const read = await services.read(request);
  if (!read || ![read.D.project.id, read.D.project.from.repo].includes(request.repository) ||
      ![digest(read.D.code), read.request.revision].includes(request.revision)) throw Error('STALE_READING');
  const proposed = await propose(read.request, { ...read, services });
  const { output } = proposed;
  if (!await services.current(output.project, output.revision)) throw Error('STALE_REVISION');
  const circuits = Object.fromEntries(output.document.scenarios.map(sc => [sc.id, scenarioSej(proposed.D, sc)]));
  // Carry only the active reading and its declarations. The UI owns its
  // views, words, history and navigation. No design bundle crosses the port.
  const { D, state } = proposed, R = ctx(D), { modules, sources, id } = R.world(state.rev);
  if (!heldSej(sources) || !heldSej(circuits)) throw Error(UNDECLARED.sej);
  const { inScope, members, drafted, supplied, accepted } = state;
  const reading = { id, modules: linesOf(D, state.rev, modules), obligations: D.obligations, inScope, members, drafted, supplied, accepted };
  return { output, inputRevision: request.revision, reading, sources, circuits, status: output.choices.length ? 'EXCEPTION' : 'TRANSFORMED' };
}

// Re-run every caller against its actual callees. Only external data comes
// from the observation for this exact digest. A prior trace cannot certify a move.
async function handoffs(D, state, doc, proof) {
  const R = ctx(D), at = R.evidenceAt(state);
  if (!at || R.world(at).digest !== doc.revision) return false;
  const observations = R.observations(at);
  const sources = new Map(doc.scenarios.map(sc => [sc.id, scenarioSej(D, sc)]));
  const tested = new Set();
  for (const sc of doc.scenarios.filter(sc => sc.operations.some(op => op.invokes))) {
    for (const f of sc.fixtures) {
      const visits = [], adapter = {
        effect(call) {
          const target = doc.scenarios.find(t => t.id === call.circuit);
          const observed = observations[target.actions[0]]?.[f.case];
          if (!observed) throw Error('MISSING_OBSERVATION');
          return { ...call, answer: observed };
        }
      };
      await executeBound({ D, record: { document: doc, revision: doc.revision }, sources, circuit: sc.id,
        input: {}, adapter, run: f.case, visits });
      for (const v of visits) {
        const row = proof.runs.find(r => r.scenario === v.circuit && r.case === f.case);
        if (!row || v.outcome !== row.expect || row.kernel !== v.kernel) return false;
        if (v.parent) tested.add(visits.find(p => p.id === v.parent).circuit + '/' + v.via);
      }
    }
    if (sc.operations.some(o => o.invokes && !tested.has(sc.id + '/' + o.id))) return false;
  }
  return true;
}

export async function verify(D, state, request) {
  const R = ctx(D), revision = R.world(state.rev).digest, doc = R.document(state);
  const failed = reason => ({ contractId: 'scenario-verification.v1', status: 'UNVERIFIED', revision, held: false, reason });
  if (request.revision !== revision || request.scenarios !== digest(doc)) return failed('STALE_REVISION');
  const proof = proofOf(D, state);
  if (!proof?.cases || proof.revision !== revision || proof.held !== proof.cases || !proof.runs.every(r => r.kernel && r.outcome === r.expect)) return failed('CASE_MISSED');
  if (!proof.rules.length || !proof.rules.every(r => r.holds)) return failed('RULE_MISSED');
  for (const f of D.fixtures.fixtures.filter(f => f.twin)) {
    const a = fixtureRun(D, f), other = D.fixtures.fixtures.find(t => t.id === f.twin);
    const b = other && fixtureRun(D, other);
    if (!b || a.outcome !== b.outcome || digest(a.result.ids) !== digest(b.result.ids)) return failed('TWIN_MISMATCH');
  }
  try {
    if (!await handoffs(D, state, doc, proof)) return failed('HANDOFF_MISSING');
  } catch (error) { return failed(error.message); }
  let manifest;
  try { manifest = reviewed(D, state); } catch (e) { return failed(e.message); }
  return { contractId: 'scenario-verification.v1', status: 'VERIFIED', revision, held: true,
    scenarios: request.scenarios, reviewed: manifest.digest, proof };
}

async function execute(request, { D, publication, services }) {
  try {
    const project = await readPublished(D, publication, services.store);
    const one = async input => runScenarioCircuit({ ...project, D, request: input,
      adapter: await services.adapter(input), onEvent: services.onEvent });
    if (request.mode !== 'suite') return await one(request);
    const entry = project.record.manifest.files.find(f => f.digest === request.circuit && f.fixtures);
    const fixtures = JSON.parse(project.restored.get(entry.fixtures));
    const cases = [];
    for (const fixture of fixtures) {
      const input = await services.fixtureInput(fixture, request.input);
      const run = await one({ ...request, mode: 'fixture', input });
      cases.push({ fixture: fixture.id, run, matches: run.status === 'EXECUTED' && run.output.outcome === fixture.variant });
    }
    return { status: cases.length && cases.every(c => c.run.status === 'EXECUTED') ? 'EXECUTED' : 'UNEXECUTED', cases };
  } catch (error) { return { status: 'UNEXECUTED', reason: error.message }; }
}

async function debug(request, { D, state, services }) {
  const open = reason => ({ status: 'ISSUE_OPEN', reason, evidence: request.evidence });
  if (ctx(D).world(state.rev).digest !== request.revision) return open('STALE_REVISION');
  const failure = await services.reproduce(request);
  if (!failure || failure.revision !== request.revision || failure.circuit !== request.circuit ||
      failure.evidence !== request.evidence || !failure.expected || !failure.actual || failure.expected === failure.actual) return open('NOT_REPRODUCED');
  const R = ctx(D), sc = R.document(state).scenarios.find(s => s.id === failure.scenario);
  const op = sc?.operations.find(o => o.id === failure.operation);
  const circuitDigest = (data, scenario) => sha256(sourceText(scenarioSej(data, scenario)));
  if (!op?.at.some(a => a.circuit === failure.source) || circuitDigest(D, sc) !== request.circuit ||
      !sc.fixtures.some(f => f.case === failure.fixture) || !failure.run || !failure.kernel || !failure.input) return open('NOT_REPRODUCED');
  // Point the review at the verified original. An edit in the failing
  // revision has no permalink. Never lend it a link to another operation.
  const part = 'operation:' + op.id, original = R.world(D.review.revision);
  const baseline = { ...state, rev: original.id };
  const at = spansOf(D, baseline, sc, part).filter(x => x.circuit === failure.source);
  const source = componentSourceOf(D, original, sc.id, part, at);
  if (!source.ranges.length) return open('SOURCE_UNAVAILABLE');
  const fix = await services.reviewedFix(failure, source);
  if (!fix?.approved || fix.revision === request.revision || fix.D.project.id !== D.project.id) return open('REVIEW_REQUIRED');
  const repaired = ctx(fix.D).document(fix.state).scenarios.find(s => s.id === failure.scenario);
  if (!repaired || circuitDigest(fix.D, repaired) !== fix.circuit) return open('RETRY_MISMATCH');
  const after = await services.reproduce({ ...request, revision: fix.revision, circuit: fix.circuit });
  if (!after?.run || after.run === failure.run || after.revision !== fix.revision || after.circuit !== fix.circuit ||
      after.evidence !== request.evidence || after.scenario !== failure.scenario || after.fixture !== failure.fixture ||
      after.kernel !== failure.kernel || after.expected !== failure.expected || after.actual !== failure.expected ||
      digest(after.input) !== digest(failure.input)) return open('RETRY_FAILED');
  const result = await verify(fix.D, fix.state, { revision: fix.revision, scenarios: digest(ctx(fix.D).document(fix.state)) });
  if (!result.held) return open(result.reason);
  const checked = new Set(result.proof.runs.map(r => r.scenario));
  if (ctx(D).document(state).scenarios.some(sc => !checked.has(sc.id))) return open('CONSUMER_MISSING');
  return { status: 'FIX_VERIFIED', contractId: 'scenario-repair.v1', failure, source, after, verification: result };
}

const verbs = {
  transform, verify: (request, { D, state }) => verify(D, state, request),
  publish: async (request, { D, state, services }) => {
    const proof = await verify(D, state, { revision: request.revision, scenarios: digest(ctx(D).document(state)) });
    const published = await publish(D, state, request, proof, services);
    return { status: 'PUBLISHED', ...published };
  },
  execute, debug
};
export async function turn(verb, request, context) {
  const feature = context.D.experience.features.find(f => f.scene === verb)?.feature;
  if (!feature || !Object.hasOwn(verbs, verb)) throw Error('UNKNOWN_TURN');
  const fields = feature.input.fields;
  const errors = problems(requestSchemaOf(feature), request);
  if (errors.length || fields.some(f => f.type === 'string' && !request[f.name].trim())) throw Error('INVALID_TURN_REQUEST');
  const answer = await verbs[verb](request, context);
  // A turn ends only on one of its scene's outcomes.
  if (!feature.outcomes.some(o => o.id === answer?.status)) throw Error(UNDECLARED.outcome);
  return { contractId: form.output, ...answer };
}
