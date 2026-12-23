// @ts-check
// The run overlay's answer: what Execute hands back (scenario-execution-result.v1). One invocation the scenario runner kept
// (scenario-run.v1, kernel/js/run-scenario-circuit.js) joined to the output the same invocation produced at the project's interface
// (run-output.v1). EXECUTED only when the declared outcome reached the consumer and the output belongs to this run, revision, input
// and circuit; otherwise UNEXECUTED with its reason, and no output is shown as confirmed. A trace, a status, a digest, an earlier run
// or an expected result alone never confirms what the user received. Pure: it reads nothing and admits no run.
//   joinInvocation(kept) → scenario-execution-result.v1   kept: one case the runner answered
import { inlined, problems } from '../../contract-check.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { OUTPUT } from '../../kernel/js/run-scenario-circuit.js';
import RUN from '../frontend/contracts/flow/scenario-run.v1.schema.json' with { type: 'json' };
import RESULT from '../frontend/contracts/flow/scenario-execution-result.v1.schema.json' with { type: 'json' };
import outputs from '../frontend/contracts/resolution-run-output.schema.json' with { type: 'json' };

const ANSWER = inlined(RESULT, [outputs]), ID = RESULT.properties.contractId.const;
const [EXECUTED, UNEXECUTED] = RESULT.properties.status.enum;

/** Whether the output is this invocation's own: its run, root visit, revision, circuit, outcome, input and trace. @param {any} run @param {any} output */
const owns = (run, output) => output.run === run.run && output.root === run.invocation && output.revision === run.revision &&
  output.circuit === run.visits[0].scenario && output.outcome === run.outcome && output.inputDigest === run.inputRevision &&
  sha256(canonical(output.input)) === run.inputRevision && output.trace === sha256(canonical(run.visits));

/**
 * @param {{ id: string, revision: string, circuit: string, inputRevision: string, run: any, output: any, reason: string | null }} kept
 *   one case the runner answered: its invocation's id, revision, circuit and input digest, its scenario-run.v1, run-output.v1 and reason
 */
export function joinInvocation(kept) {
  const run = kept.run && !problems(RUN, kept.run).length ? kept.run : null, output = kept.output;
  const base = { contractId: ID, run: run?.run ?? kept.id, invocation: run?.invocation ?? kept.id, revision: run?.revision ?? kept.revision,
    circuit: run?.circuit ?? kept.circuit, inputRevision: run?.inputRevision ?? kept.inputRevision, outcome: run?.outcome ?? null };
  const unexecuted = (/** @type {string} */ reason) => ({ ...base, status: UNEXECUTED, confirmed: false, reason });
  const answer = kept.reason ? unexecuted(kept.reason)
    : !run?.outcome ? unexecuted('OUTCOME_MISSING')
    : !output || problems(OUTPUT, output).length || !owns(run, output) ? unexecuted('OUTPUT_MISMATCH')
    : output.file && (!run.visits.some((/** @type {any} */ v) => v.id === output.file.visit) || sha256(output.file.text) !== output.file.digest) ? unexecuted('FILE_MISMATCH')
    : { ...base, status: EXECUTED, output, confirmed: true };
  const found = problems(ANSWER, answer);
  if (found.length) throw Error(`${ID} breaks its contract: ${found.slice(0, 3).join('; ')}`);
  return answer;
}
