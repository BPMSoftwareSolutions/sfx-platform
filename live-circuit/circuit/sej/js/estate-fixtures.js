// @ts-check
// Review one retained run against the scenario revisions on its estate drawing.
// Nothing is added until Apply. Keep the event cursor for the person and the
// full execution identities for joins, even on chips used many times.
import { eventRunId } from '../../observe-panel.js';
import { evidenceDraft, matches, retainedInput, scopeOf, unsuccessful, validRun } from './fixture-drafts.js';
import { answerOf } from './from-run.js';
import { inspectionOf, readExamples } from './inspection.js';
import { canonical } from './declaration.js';
import W from '../data/inspect.json' with { type: 'json' };

/** @param {string} id @param {(path:string)=>Promise<any>} read */
export async function runEvents(id, read) {
  if (!validRun(id)) throw Error(W.invalidRun);
  const events = [];
  for (;;) {
    const page = await read('/workspace/runs/' + id + '/events?after=' + events.length);
    if (page?.runId !== id || !Array.isArray(page.events)) throw Error(W.foreign);
    for (const e of page.events) {
      if (e?.cursor !== events.length + 1 || eventRunId(e) !== id || e.truncated || e.payload?.truncated ||
          events.at(-1)?.kind === 'run.exited' || (events.length && e.kind === 'run.admitted')) throw Error(W.incomplete);
      events.push(e);
    }
    if (!page.hasMore) {
      if (page.latestCursor != null && page.latestCursor !== events.length) throw Error(W.incomplete);
      return events;
    }
    if (!page.events.length || page.nextCursor !== events.length) throw Error(W.incomplete);
  }
}

/** @param {any} shape */
const payload = shape => shape?.payloadRef ? undefined : shape?.payload;
/** @param {any[]} rows */
const single = rows => rows.length === 1 ? rows[0] : undefined;

/** A return belongs to a particular execution. A nested admission must also
 * identify a real call in its parent. Never infer ancestry from an ID prefix.
 * @param {any} estate @param {any[]} events @param {any} input */
function executionsOf(estate, events, input) {
  const invocations = events.filter(e => e.kind === 'nested-capability-invocation.v1').map(e => e.payload);
  const graphs = events.filter(e => e.kind === 'execution-graph-captured.v1').map(e => e.payload);
  const cells = new Map();
  for (const e of events) {
    if (e.kind !== 'observation' || e.payload?.testimonyType !== 'cell-execution-testimony.v1') continue;
    const key = e.payload.rootExecutionId;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(e);
  }
  const returns = events.filter(e => e.kind === 'execution-outcome-returned.v1').map(e => e.payload);
  const root = estate.executions[0], executions = new Map();
  if (!root?.key || root.parent || root.capability !== input.capability) throw Error(W.foreign);
  for (const { key, parent, capability } of estate.executions) {
    const admissions = invocations.filter(t => t.rootExecutionId === key), invocation = single(admissions);
    const graph = single(graphs.filter(t => t.rootExecutionId === key));
    if (graph?.graphId !== 'graph:' + capability || executions.has(key)) throw Error(W.foreign);
    const own = cells.get(key) ?? [], ends = own.filter((/** @type {any} */ e) => e.payload.cellAltitude === 'scenario');
    if (parent) {
      const caller = executions.get(parent);
      if (!caller || !invocation || invocation.capabilityId !== capability || invocation.parentRootExecutionId !== parent ||
          (ends.length && invocation.scenarioId && ends[0].payload.cellId !== 'cell:scenario:' + invocation.scenarioId) ||
          !invocation.namespaceId || !invocation.invokingCellExecutionId || !invocation.invokingCellId ||
          !single(caller.cells.filter((/** @type {any} */ e) => e.payload.cellExecutionId === invocation.invokingCellExecutionId &&
            e.payload.cellId === invocation.invokingCellId && e.payload.disposition === 'completed'))) continue;
    } else if (key !== root.key || admissions.length) throw Error(W.foreign);
    executions.set(key, { key, parent, capability, namespace: invocation?.namespaceId ?? input.namespace, cells: own, ends,
      returned: single(returns.filter(t => t.rootExecutionId === key)) });
  }
  return { executions, invocations };
}

/** The final output can also retain the result of one named invocation.
 * Require a unique direct call and agreement with its recorded request and
 * outcome. A repeated target or a summary cannot stand in for a child.
 * @param {any} trace @param {any} execution @param {any} given @param {any} end */
function returnedResponse(trace, execution, given, end) {
  const { output, invocations } = trace, { returned, ends, capability, parent, key } = execution;
  if (end !== ends.at(-1)?.payload || returned?.disposition !== 'completed' || returned.outcomeVariant !== end.outcomeVariant ||
      returned.outcomeContractId !== end.outcomeContractId) return;
  if (!parent) return output.contractId === end.outcomeContractId ? output : undefined;
  const result = output.invocationResult;
  if (parent !== trace.root || !given || result?.executionTarget !== capability || result.disposition !== 'terminated' ||
      result.result?.contractId !== end.outcomeContractId || result.result.status !== end.outcomeVariant ||
      single(invocations.filter(t => t.parentRootExecutionId === parent && t.capabilityId === capability))?.rootExecutionId !== key) return;
  const turn = Array.isArray(output.turns) && single(output.turns.filter((/** @type {any} */ t) => t.capability === capability));
  if (turn?.status === end.outcomeVariant && canonical(turn.input) === canonical(given)) return result.result;
}

/** @param {any} trace @param {any} execution @param {any} event @param {any} context */
function draftOf(trace, execution, event, context) {
  const view = inspectionOf(context), scope = scopeOf(view, context), end = event.payload;
  if (!view.source || !context.operationIds?.length) throw Error(context.notice || W.draftBlocked);
  const { cells, ends } = execution;
  const address = scope.capability + '/scenario/' + scope.scenario;
  const variants = scope.variants.filter((/** @type {any} */ v) => v.id === end.outcomeVariant && v.classification === 'success');
  if (end.disposition !== 'completed' || end.outcomeClassification === 'failure' || unsuccessful(end.outcomeVariant)) throw Error(W.noSuccess);
  if (!end.cellExecutionId || end.semanticAddress !== address || end.outcomeContractId !== scope.output ||
      (end.outcomeShape && end.outcomeShape.contractId !== scope.output) || variants.length !== 1 ||
      !single(ends.filter((/** @type {any} */ e) => e.payload.cellExecutionId === end.cellExecutionId))) throw Error(W.mismatch);

  // A loop can visit the same scenario again. Only the steps of this
  // occurrence, in this execution, can supply the request or any answers.
  const previous = ends.findLast((/** @type {any} */ e) => e.cursor < event.cursor && e.payload.cellId === end.cellId);
  const own = cells.filter((/** @type {any} */ e) => e.cursor > (previous?.cursor ?? 0) && e.cursor < event.cursor)
    .map((/** @type {any} */ e) => e.payload);
  const prefix = address + '/operation/';
  const recorded = own.filter((/** @type {any} */ t) => t.cellAltitude === 'mechanic' && t.semanticAddress?.startsWith(prefix));
  let next = 0;
  const steps = context.operationIds.map((/** @type {string} */ id, /** @type {number} */ index) => {
    const t = recorded[next];
    if (t?.cellId !== 'cell:mechanic:' + id) {
      if (view.source.steps[index].bound?.when) return;
      throw Error(W.mismatch);
    }
    if (t.semanticAddress !== prefix + id || !t.cellExecutionId || t.disposition !== 'completed') throw Error(W.mismatch);
    next++;
    return t;
  });
  if (next !== recorded.length) throw Error(W.mismatch);
  const first = recorded[0], last = recorded.at(-1);
  if (!first || !last || first.inputShape && first.inputShape.contractId !== scope.input) throw Error(W.mismatch);
  // Expression cells precede the enclosing operation. The first of them
  // received the original value; the operation may already carry its result.
  const expression = own.find((/** @type {any} */ t) => t.parentCellExecutionId === first.cellExecutionId &&
    t.cellId?.startsWith(first.cellId + ':expression'));
  const shape = (expression ?? first).inputShape;
  const admission = !execution.parent && event === ends[0] && !scope.nested;
  const digest = admission ? trace.input.digest : shape?.payloadRef?.digest;
  if (digest != null && !/^sha256:[0-9a-f]{64}$/.test(digest)) throw Error(W.digest);
  let given = payload(shape);
  if (admission) given ??= trace.input.given ?? view.examples.find((/** @type {any} */ f) => matches(f.given, digest))?.given;
  if (digest && given !== undefined && !matches(given, digest)) throw Error(W.digest);

  // Accept the last operation's value only at the actual outcome boundary.
  // A value used for the expectation cannot double as the answer of a call.
  const outcome = payload(end.outcomeShape);
  const terminal = last.outcomeShape?.contractId === scope.output && last.outcomeVariant === end.outcomeVariant ? payload(last.outcomeShape) : undefined;
  const response = outcome ?? terminal ?? returnedResponse(trace, execution, given, end);
  if (response == null) throw Error(W.noResponse);
  if (unsuccessful(response)) throw Error(W.noSuccess);
  const answers = Object.create(null);
  for (const [i, step] of view.source.steps.entries()) {
    const call = steps[i], left = payload(call?.outcomeShape);
    if (!step.bound || left == null || !call.cellExecutionId || call.cellExecutionId === end.cellExecutionId ||
        call.parentCellExecutionId !== end.cellExecutionId || (call === last && outcome == null)) continue;
    const answer = answerOf(step, left);
    if (answer != null) answers[step.name] = answer;
  }
  const evidence = { id: trace.input.id, rootExecutionId: execution.key, cellExecutionId: end.cellExecutionId, cursor: event.cursor,
    capability: scope.capability, namespace: scope.namespace, scenario: scope.scenario, inputContract: first.inputShape?.contractId,
    admission, digest, given, variants, response, answers };
  return evidenceDraft(view, scope, evidence, end.outcomeVariant);
}

/** @param {any} estate @param {(path:string)=>Promise<any>} read @param {AbortSignal} signal
 * @param {(board:any, pin:any, signal:AbortSignal)=>Promise<any>} [resolve] */
export async function estateFixtures(estate, read, signal, resolve = readExamples) {
  const { runId, boards } = estate, root = estate.executions[0];
  signal.throwIfAborted();
  if (!validRun(runId) || !root) throw Error(W.foreign);
  const row = await read('/workspace/retained-runs/' + runId);
  const owner = boards.find((/** @type {any} */ b) => b.pin.identity.capabilityId === root.capability);
  const input = retainedInput({ capability: root.capability, namespace: owner?.pin.identity.namespaceId }, runId, row, []);
  const events = await runEvents(runId, read), admitted = events[0]?.payload?.capability, exit = events.at(-1);
  if (events[0]?.kind !== 'run.admitted' || admitted?.subject !== input.capability || admitted.namespace !== input.namespace ||
      admitted.inputDigest !== input.digest || (row.output.runId != null && row.output.runId !== runId)) throw Error(W.foreign);
  if (exit?.kind !== 'run.exited' || exit.payload.state !== 'completed' || exit.payload.exitCode !== 0 ||
      row.latestCursor !== events.length) throw Error(W.incomplete);
  const trace = { ...executionsOf(estate, events, input), input, root: root.key, output: row.output };
  // Read each matching revision only once, and only if it has an outcome
  // for which there could be a response. Failed siblings remain visible.
  const groups = await Promise.all(boards.map(async (/** @type {any} */ board) => {
    const { identity, version } = board.pin;
    const rows = [];
    let context;
    for (const execution of trace.executions.values()) {
      if (estate.child && execution.key !== estate.child) continue;
      if (execution.capability !== identity.capabilityId || execution.namespace !== identity.namespaceId) continue;
      for (const event of execution.ends) {
        const end = event.payload;
        if (end.cellId !== 'cell:scenario:' + version.id) continue;
        const item = { board, cursor: event.cursor, scenario: version.id, outcome: end.outcomeVariant };
        try {
          if (end.outcomeClassification === 'failure' || end.disposition !== 'completed') throw Error(W.noSuccess);
          if (!board.doc.then.variants.some((/** @type {any} */ v) => v.id === end.outcomeVariant && v.classification === 'success')) throw Error(W.mismatch);
          if (!payload(end.outcomeShape) && !execution.cells.some((/** @type {any} */ e) => payload(e.payload.outcomeShape) != null) &&
              execution.parent && row.output.invocationResult?.executionTarget !== execution.capability) throw Error(W.noResponse);
          context ??= await resolve(board, board.pin, signal);
          signal.throwIfAborted();
          const draft = draftOf(trace, execution, event, context);
          rows.push({ ...item, draft, context });
        } catch (error) {
          signal.throwIfAborted();
          rows.push({ ...item, reason: error instanceof Error && Object.values(W).includes(error.message) ? error.message : W.readFailed });
        }
      }
    }
    return rows;
  }));
  signal.throwIfAborted();
  return { input, rows: groups.flat() };
}
