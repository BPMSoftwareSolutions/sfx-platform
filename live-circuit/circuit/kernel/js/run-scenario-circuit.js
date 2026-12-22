// Execute one invocation on the retrieved sources. The shared engine advances
// guards and outcomes. Only external effects come from the selected adapter.
import { fixtureSteps, takesOf } from '../../sej/js/from-sej.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { problems } from '../../contract-check.js';
import output from '../../agent/frontend/contracts/resolution-run-output.schema.json' with { type: 'json' };

const outputSchema = { $defs: output.$defs, ...output.properties.records.items };
// An answer is data. One that can't be copied is no answer.
const own = value => { try { return structuredClone(value); } catch { throw Error('PROVIDER_UNANSWERED'); } };
/**
 * Each visit keeps every call with its answer, and the steps its kernel ran. Nothing the adapter
 * gets or keeps is shared with the publication, another visit or another case.
 */
export async function executeBound({ D, record, sources, circuit, input, adapter, run, visits, onEvent }) {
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
      const op = sc.operations.find(x => x.id === operation);
      if (provider) {
        const dest = op?.invokes && record.document.scenarios.find(x => x.obligation === op.invokes);
        const selected = dest ? dest.kernel ?? X.kernel : D.cm.kernels.profiles[provider]?.kernel ?? kernel;
        const call = { run, revision, visit: node.id, operation, provider, kernel: selected };
        node.calls.push(call);
        onEvent?.({ ...call });
        if (op?.invokes) {
          if (!dest || dest.id !== provider) throw Error('DECLARED_CALL_MISMATCH');
          const child = await visit(dest.id, node.id, operation, [...stack, id]);
          call.answer = { [X.change]: child.change };
        } else {
          const reply = await adapter.effect({ ...call, circuit: id, input: structuredClone(input),
            binding: structuredClone(op?.at), answers: structuredClone(answers) });
          if (reply == null || reply.run !== run || reply.visit !== node.id || reply.operation !== operation ||
              reply.kernel !== selected || reply.provider !== provider || reply.answer == null) throw Error('PROVIDER_UNANSWERED');
          call.answer = own(reply.answer);
        }
        answers[operation] = own(call.answer);
      }
      step = process.next();
    }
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

export async function runScenarioCircuit({ D, record, sources, request, adapter, onEvent }) {
  const run = crypto.randomUUID(), visits = [], revision = record.revision;
  const entry = record.manifest.files.find(f => f.digest === request.circuit && f.calls);
  const circuit = record.artifacts.find(a => a.path === entry?.path)?.scenario;
  const input = structuredClone(request.input), inputDigest = sha256(canonical(input));
  const failed = reason => ({ status: 'UNEXECUTED', run, revision, visits, reason });
  try {
    if (!entry || !circuit || !adapter || adapter.mode !== request.mode ||
        !['fixture', 'project'].includes(request.mode) || problems(takesOf(sources.get(circuit)), input).length) return failed('INPUT_INVALID');
    const root = await executeBound({ D, record, sources, circuit, input, adapter, run, visits, onEvent });
    const join = { run, revision, root: root.id, circuit, outcome: root.outcome, input, inputDigest, trace: sha256(canonical(visits)) };
    const result = await adapter.output(structuredClone(join));
    if (!result || problems(outputSchema, result).length ||
        Object.keys(join).some(key => canonical(result[key]) !== canonical(join[key]))) return failed('OUTPUT_MISMATCH');
    if (result.file && (!visits.some(v => v.id === result.file.visit) || sha256(result.file.text) !== result.file.digest)) return failed('FILE_MISMATCH');
    return { status: 'EXECUTED', run, revision, visits, output: result };
  } catch (error) { return failed(error.message); }
}
