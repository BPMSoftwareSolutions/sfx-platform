// The scenario runner. The circuit view sends scenario-run-request.v1 straight here, never through an agent turn: a circuit by
// its content digest, the mode, the fixture (left out on project input), the input and its digest. A request its contract refuses
// is never run. Each case is its own invocation: the shared engine advances guards and outcomes, every provider runs through the
// kernel its binding names, and only external effects come from the selected adapter. Each invocation is kept as scenario-run.v1,
// and what the adapter shows the user as run-output.v1. Whether Execute confirms it is invocation-join's (agent/js/invocation-join.js).
//   runScenarioCircuit({ D, record, sources, restored, request, adapter, onEvent }) → { cases }: each case its invocation's id,
//   revision, circuit, fixture and input digest, its scenario-run.v1 (null where no visit ran), its run-output.v1 (null where none
//   holds) and the reason it stopped (null where its root reached an outcome). adapter: one, or one for each case's { mode, fixture, input }.
// Its debug command, debug-session.v1 answered with debug-pause.v1, is kernel/js/debug-session.js, on the same executeBound.
import { fixtureSteps, takesOf } from '../../sej/js/from-sej.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { inlined, problems } from '../../contract-check.js';
import REQUEST from '../../agent/frontend/contracts/flow/scenario-run-request.v1.schema.json' with { type: 'json' };
import RUN from '../../agent/frontend/contracts/flow/scenario-run.v1.schema.json' with { type: 'json' };
import SHOWN from '../../agent/frontend/contracts/flow/run-output.v1.schema.json' with { type: 'json' };
import outputs from '../../agent/frontend/contracts/resolution-run-output.schema.json' with { type: 'json' };

/** run-output.v1, with the recorded output's shape it names drawn in. */
export const OUTPUT = inlined(SHOWN, [outputs]);
const RUN_ID = RUN.properties.contractId.const, OUTPUT_ID = SHOWN.allOf.find(x => x.properties?.contractId).properties.contractId.const;
// An answer is data. One that can't be copied is no answer.
const own = value => { try { return structuredClone(value); } catch { throw Error('PROVIDER_UNANSWERED'); } };
/**
 * Each visit keeps every call with what it was asked, its answer and whose answer it is, as the reply names it: the bound provider's own,
 * the only one a project run takes, or a fixture's declared one, the only one a fixture takes. A declared call is answered by the circuit
 * it invokes, run through its own kernel. Each visit keeps the steps its kernel ran. Nothing the adapter
 * gets or keeps is shared with the publication, another visit or another case. `onStep`, where given, is told of each step of each visit
 * before it runs, by its name and its place among the steps the kernel keeps, and of each visit's end (step and index null).
 */
export async function executeBound({ D, record, sources, circuit, input, adapter, run, visits, onEvent, onStep }) {
  const byId = id => record.document.scenarios.find(s => s.id === id);
  const X = D.ruleset.scenario, revision = record.revision;
  async function visit(id, parent, via, stack) {
    const source = sources.get(id), sc = byId(id);
    if (!sc || !source || stack.includes(id)) throw Error('UNBOUND_CALL');
    const kernel = sc.kernel ?? X.kernel;
    if (!D.cm.kernels.kernels.some(k => k.id === kernel)) throw Error('UNBOUND_KERNEL');
    const node = { id: run + '/' + visits.length, parent, via, circuit: id, kernel, calls: [] };
    visits.push(node);
    onEvent?.({ run, revision, visit: node.id, parent, via, circuit: id, kernel });
    const answers = Object.create(null);
    const process = fixtureSteps(source, { given: structuredClone(input), label: run, answers }, { kernel, kernels: D.cm.kernels });
    let step = process.next();
    while (!step.done) {
      const { provider, index } = step.value;
      const operation = source.steps[index].name;
      await onStep?.({ visit: node.id, circuit: id, step: operation, index });
      const op = sc.operations.find(x => x.id === operation);
      if (provider) {
        const dest = op?.invokes && record.document.scenarios.find(x => x.obligation === op.invokes);
        const selected = dest ? dest.kernel ?? X.kernel : D.cm.kernels.profiles[provider]?.kernel ?? kernel;
        const call = { run, revision, visit: node.id, operation, provider, kernel: selected };
        node.calls.push(call);
        onEvent?.({ ...call });
        if (op?.invokes) {
          Object.assign(call, { request: { circuit: dest?.id ?? provider, input: structuredClone(input) }, provenance: 'bound' });
          if (!dest || dest.id !== provider) throw Error('DECLARED_CALL_MISMATCH');
          const child = await visit(dest.id, node.id, operation, [...stack, id]);
          call.answer = { [X.change]: child.change };
        } else {
          const asked = { circuit: id, input: structuredClone(input), binding: structuredClone(op?.at), answers: structuredClone(answers) };
          const taken = adapter.mode === 'project' ? 'bound' : 'controlled';
          Object.assign(call, { request: structuredClone(asked), provenance: taken });
          const reply = await adapter.effect({ run, revision, visit: node.id, operation, provider, kernel: selected, ...asked });
          if (reply == null || reply.run !== run || reply.visit !== node.id || reply.operation !== operation ||
              reply.kernel !== selected || reply.provider !== provider || reply.answer == null) throw Error('PROVIDER_UNANSWERED');
          if (reply.provenance !== taken) throw Error(taken === 'bound' ? 'CONTROLLED_ANSWER' : 'UNCONTROLLED_ANSWER');
          call.answer = own(reply.answer);
        }
        answers[operation] = own(call.answer);
      }
      step = process.next();
    }
    await onStep?.({ visit: node.id, circuit: id, step: null, index: null });
    node.steps = step.value.steps;
    if (!step.value.holds || step.value.caught || !step.value.outcome) throw Error('OUTCOME_MISSING');
    node.outcome = step.value.outcome;
    node.change = answers[X.observe]?.[X.change];
    if (!node.change) throw Error('OBSERVATION_MISSING');
    onEvent?.({ run, visit: node.id, outcome: node.outcome });
    return node;
  }
  return visit(circuit, null, null, []);
}

/**
 * One invocation. Once any visit ran it is kept as scenario-run.v1, every visit with the call it came through, each call it made, what it
 * answered and the steps its kernel ran, and each visit as an event in the order it started, keyed by fixture, input, invocation and
 * visit; a record that breaks its contract is a fault of the runner, never handed on. Once the root reached an outcome, what the adapter
 * shows the user is kept as run-output.v1; one that isn't is no output.
 */
async function invoke({ D, record, sources, request, entry, circuit, adapter, onEvent }, fixture, given) {
  const run = crypto.randomUUID(), visits = [], input = structuredClone(given), inputRevision = sha256(canonical(input));
  const kept = () => {
    if (!visits.length) return null;
    const value = { contractId: RUN_ID, run, invocation: visits[0].id, mode: request.mode, revision: record.revision, circuit: request.circuit,
      ...(fixture ? { fixture } : {}), inputRevision,
      visits: visits.map(v => ({ id: v.id, ...(v.parent ? { parent: v.parent } : {}), scenario: v.circuit, ...(v.via ? { via: v.via } : {}),
        kernel: v.kernel, answer: v.outcome ?? null, steps: (v.steps ?? []).filter(x => !x.skipped).map(x => x.name),
        calls: v.calls.map(c => ({ provider: c.provider, kernel: c.kernel, request: c.request, answer: c.answer ?? null, provenance: c.provenance })) })),
      outcome: visits[0].outcome ?? null,
      events: visits.map((v, seq) => ({ seq, kind: 'visit', ...(fixture ? { fixture } : {}), inputRevision, invocation: visits[0].id, visit: v.id })) };
    const found = problems(RUN, value);
    if (found.length) throw Error(`${RUN_ID} breaks its contract: ${found.slice(0, 3).join('; ')}`);
    return value;
  };
  const of = { id: run, revision: record.revision, circuit: request.circuit, fixture: fixture ?? null, inputRevision };
  const ended = (/** @type {string} */ reason) => ({ ...of, run: kept(), output: null, reason });
  const chosen = typeof adapter === 'function' ? adapter({ mode: request.mode, fixture, input: structuredClone(input) }) : adapter;
  // A fixture or a fixture set takes only declared external answers; the project takes its bound providers' own.
  if (!entry || !circuit || !chosen || chosen.mode !== (request.mode === 'project' ? 'project' : 'fixture') ||
      problems(takesOf(sources.get(circuit)), input).length) return ended('INPUT_INVALID');
  let root;
  try { root = await executeBound({ D, record, sources, circuit, input, adapter: chosen, run, visits, onEvent }); }
  catch (error) { return ended(error.message); }
  const ran = kept();
  const result = await chosen.output(structuredClone({ run, revision: record.revision, root: root.id, circuit, outcome: root.outcome, input,
    inputDigest: inputRevision, trace: sha256(canonical(ran.visits)) }));
  const output = result && typeof result === 'object' && !Array.isArray(result) ? { ...structuredClone(result), contractId: OUTPUT_ID } : null;
  return { ...of, run: ran, output: output && !problems(OUTPUT, output).length ? output : null, reason: null };
}

/**
 * Run a request: one invocation on the project's input or a fixture's working copy, or, for the integrated circuit's fixture set,
 * one for each of its cases, each from its own working copy in `input` under the case's identity, run apart and kept whatever the
 * others end on. `restored` holds the publication's files, the fixture set among them.
 */
export async function runScenarioCircuit({ D, record, sources, restored, request, adapter, onEvent }) {
  if (problems(REQUEST, request).length || request.inputRevision !== sha256(canonical(request.input))) throw Error('INPUT_INVALID');
  const entry = record.manifest.files.find(f => f.digest === request.circuit && f.calls);
  const circuit = record.artifacts.find(a => a.path === entry?.path)?.scenario;
  const at = { D, record, sources, request, entry, circuit, adapter, onEvent };
  if (request.mode !== 'suite') return { cases: [await invoke(at, request.fixture, request.input)] };
  const text = entry?.fixtures && restored?.get(entry.fixtures), set = text ? JSON.parse(text).map(f => f.id) : [];
  const named = Object.keys(request.input);
  if (!set.length || named.length !== set.length || set.some(id => !Object.hasOwn(request.input, id))) return { cases: [await invoke({ ...at, entry: null }, request.fixture, request.input)] };
  const cases = [];
  for (const id of set) cases.push(await invoke(at, id, request.input[id]));
  return { cases };
}
