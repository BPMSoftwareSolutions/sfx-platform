// @ts-check
// Review one retained run against the scenario revisions on its estate drawing.
// Nothing is added until Apply. Keep the event cursor for the person and the
// full execution identities for joins, even on chips used many times.
import { eventRunId } from '../../observe-panel.js';
import { evidenceDraft, matches, parseEvidence, retainedInput, scopeOf, unsuccessful, validRun } from './fixture-drafts.js';
import { answerOf } from './from-run.js';
import { targetOf, callsOf, endReached } from './published.js';
import { agrees, evidenceComparison } from './circuit-fixture.js';
import { bindProviderEvidence, bindTerminalStatements } from './provider-evidence.js';
import { answerWire } from './answer-chunks.js';
import { inspectionOf, readExamples } from './inspection.js';
import { canonical, sha256 } from './declaration.js';
import { fill } from './model.js';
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

/** An HTTP declaration stores the text once. Reproduce the UTF-8 bytes
 * only for the matching transport record. The enclosing call and the
 * result testimony are checked separately below.
 * @param {any} item @param {any[]} answers */
function transportBody(item, answers) {
  const value = item.value, text = value.responseBodyText;
  if (typeof text !== 'string' || !text.length || value.responseBodyBytes != null ||
      value.httpStatus < 200 || value.httpStatus >= 300 || value.disposition !== 'completed' ||
      unsuccessful(value) || sha256(text) !== value.responseBodyHash) return;
  const bytes = new TextEncoder().encode(text);
  const op = item.operationId.slice(0, -5);
  const same = (/** @type {any} */ a) => a?.value?.responseBodyHash === value.responseBodyHash &&
    a.value.status === value.status && a.value.httpStatus === value.httpStatus &&
    a.value.disposition === value.disposition && a.value.contentType === value.contentType;
  const records = answers.filter(a => a?.operationId === op + ':http' && same(a) && a.value.bodyBytes === bytes.length);
  if (records.length !==
      answers.filter(a => a?.operationId === item.operationId && same(a)).length) return;
  const result = /** @type {any} */ ({});
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  for (const [key, field] of Object.entries(value)) {
    Object.defineProperty(result, key, { value: field, enumerable: true });
    if (key === 'responseBodyText') result.responseBodyBytes = btoa(binary);
  }
  // An HTTP call records the digest of its return separately. Use it to
  // prune unrelated calls before hashing multi-megabyte candidates.
  const digests = records.map(r => r.value.resultDigest);
  return { operationId: op, value: result, digests };
}

/** Keep the terminal wire intact for its digest. Only decode answers
 * from that terminal, before the usual per-invocation checks.
 * @param {any} execution @param {any} output @param {string} digest @param {Iterable<any>} tree
 * @param {ReturnType<typeof evidenceComparison>} compare @param {AbortSignal} [signal] */
export async function replayAnswers(execution, output, digest, tree, compare, signal) {
  const receipt = output?.fixtureEvidence;
  if (receipt?.contractId !== 'fixture-evidence.v3') return recordedAnswers(execution, output, digest, tree, compare);
  const terminal = execution?.ends.at(-1)?.payload;
  if (execution?.parent || !terminal?.outcomeShape?.payloadRef || terminal.outcomeContractId !== output.contractId ||
      !compare(output, terminal.outcomeShape) || !Array.isArray(receipt.answers)) throw Error(W.corruptEvidence);
  const decoded = [];
  try {
    for (const item of receipt.answers) {
      if (item?.status === 'excluded' && !item.chunks) continue;
      if (!item?.operationId || item.status != null || Object.hasOwn(item, 'wire') || Object.hasOwn(item, 'value'))
        throw Error(W.corruptEvidence);
      decoded.push({ operationId: item.operationId, wire: await answerWire(item, signal) });
    }
  } catch {
    signal?.throwIfAborted();
    throw Error(W.corruptEvidence);
  }
  return bindAnswers(execution, output, digest, tree, compare, decoded);
}

/** @param {any} execution @param {any} output @param {string} digest @param {Iterable<any>} [tree]
 * @param {ReturnType<typeof evidenceComparison>} [agrees] */
export function recordedAnswers(execution, output, digest, tree = [execution], agrees = evidenceComparison()) {
  return bindAnswers(execution, output, digest, tree, agrees);
}

/** Bind provider data to its own run. An operation name alone
 * cannot identify a call. Within the invocation also require a recorded
 * digest and a one-to-one match, including the multiplicity of repeats.
 * Never replace inline evidence or supply the final assertion as data.
 * @param {any} execution @param {any} output @param {string} digest @param {Iterable<any>} tree
 * @param {ReturnType<typeof evidenceComparison>} agrees @param {any[]} [decoded] */
function bindAnswers(execution, output, digest, tree, agrees, decoded) {
  const found = new Map(), receipt = output?.fixtureEvidence;
  if (!execution || execution.parent) return found;
  if (!decoded && (!['fixture-evidence.v1', 'fixture-evidence.v2'].includes(receipt?.contractId) || !Array.isArray(receipt.answers) ||
      !receipt.answers.length || receipt.answers.length > 128 ||
      new TextEncoder().encode(JSON.stringify(receipt)).length > 1572864)) return found;
  const operationsOf = (/** @type {any} */ x) => x.cells.map((/** @type {any} */ e) => e.payload)
    .filter((/** @type {any} */ t) => t.cellAltitude === 'mechanic' && t.rootExecutionId === x.key && !t.cellId?.includes(':expression'));
  const primary = operationsOf(execution);
  const opening = primary[0], request = opening?.inputShape, given = payload(request);
  const last = execution.ends.at(-1)?.payload;
  // The admitted input and the complete terminal result bind a receipt to
  // its run. No caller-supplied setting decides whether evidence is usable.
  const admitted = request?.payloadRef ? request.payloadRef.digest === digest && /^sha256:[0-9a-f]{64}$/.test(digest) : matches(given, digest);
  if (!admitted ||
      !last?.outcomeShape?.payloadRef || last.outcomeContractId !== output.contractId ||
      execution.returned?.disposition !== 'completed' || !agrees(output, last.outcomeShape)) return found;
  // v2 keeps the producer's exact JSON as text inside the retained result.
  // Parsing the outer envelope must not normalize decimal precision.
  let items = decoded ?? receipt.answers;
  const wire = !!decoded || receipt.contractId === 'fixture-evidence.v2';
  if (wire) {
    try {
      items = items.map((/** @type {any} */ item) => {
        if (typeof item?.wire !== 'string' || (!decoded && new TextEncoder().encode(item.wire).length > 262144) ||
            typeof item.operationId !== 'string' || Object.hasOwn(item, 'value')) throw Error(W.invalidDraft);
        return { operationId: item.operationId, value: parseEvidence(item.wire) };
      });
    } catch { return found; }
    // A large opening request can itself be digest-only. Accept a single
    // independently captured input only for the opening cell and exact
    // admission digest. It can never serve as a provider answer.
    if (request?.payloadRef) {
      const input = single(items.filter((/** @type {any} */ i) =>
        'cell:mechanic:' + i.operationId === opening.cellId + ':input'));
      if (input && matches(input.value, digest)) found.set(request, input.value);
    }
  }
  // Only follow children admitted at the exact caller in executionsOf.
  const keys = new Set([execution.key]), operations = [...primary], children = new Map();
  for (const child of tree) {
    if (!keys.has(child.parent) || keys.has(child.key) || !child.invoking || child.invoking.rootExecutionId !== child.parent ||
        !operations.includes(child.invoking)) continue;
    keys.add(child.key);
    children.set(child.invoking, children.has(child.invoking) ? null : child);
    operations.push(...operationsOf(child));
  }
  const pending = new Map();
  for (let item of items) {
    /** @type {string[] | undefined} */
    let resultDigests;
    if (typeof item?.operationId !== 'string' || !item.value || typeof item.value !== 'object' ||
        (!decoded && new TextEncoder().encode(JSON.stringify(item.value)).length > 262144)) continue;
    if (item.operationId.endsWith(':input')) continue;
    if (item.operationId.endsWith(':body')) {
      const transport = transportBody(item, items);
      if (!transport) continue;
      // Keep the checked public transport on this read's parsed v2 item.
      // A private binding may still be needed to check the full wire hash.
      if (wire) item.transport = transport.value;
      if (decoded && transport.digests.every(d => /^sha256:[0-9a-f]{64}$/.test(d))) resultDigests = transport.digests;
      item = transport;
    }
    // A closing provider can record its own business result before the
    // collector attaches the receipt. Rebuild the wire value from that
    // separate record and require both the provider and terminal digests.
    if (item.operationId.endsWith(':result')) {
      const close = primary.at(-1);
      if (close?.cellId !== 'cell:mechanic:' + item.operationId.slice(0, -7) || close.disposition !== 'completed' ||
          close.outcomeContractId !== last.outcomeContractId || close.outcomeVariant !== last.outcomeVariant ||
          !close.outcomeShape?.payloadRef || Object.hasOwn(item.value, 'fixtureEvidence') ||
          !single(receipt.answers.filter((/** @type {any} */ a) => a?.operationId === item.operationId))) continue;
      const complete = { ...item.value, fixtureEvidence: receipt };
      if (agrees(complete, close.outcomeShape) && agrees(complete, last.outcomeShape)) found.set(close, complete);
      continue;
    }
    const candidates = operations.filter(call =>
      call.cellId === 'cell:mechanic:' + item.operationId &&
      call.disposition === 'completed' && call.outcomeShape?.payloadRef && !Object.hasOwn(call.outcomeShape, 'payload') &&
      (!resultDigests || resultDigests.includes(call.outcomeShape.payloadRef.digest)) &&
      call.outcomeShape.payloadRef.digest !== last.outcomeShape.payloadRef.digest);
    let value = item.value, targets = candidates.filter(call => agrees(value, call.outcomeShape));
    // A provider can receive the unwrapped child answer. Only rebind it
    // when the child return and the complete caller envelope both match.
    if (!targets.length) {
      for (const call of candidates) {
        const child = children.get(call), end = child?.ends?.at(-1)?.payload;
        if (!end?.outcomeShape?.payloadRef || end.disposition !== 'completed' || end.outcomeClassification === 'failure' ||
            child.returned?.disposition !== 'completed' || child.returned.outcomeVariant !== end.outcomeVariant ||
            end.rootExecutionId !== child.key || call.outcomeVariant !== 'terminated' || !agrees(item.value, end.outcomeShape)) continue;
        const envelope = { executionTarget: child.capability, disposition: 'terminated', result: item.value };
        if (!agrees(envelope, call.outcomeShape)) continue;
        if (targets.length && value.executionTarget !== envelope.executionTarget) { targets = []; break; }
        targets.push(call);
        value = envelope;
      }
    }
    if (!targets.length) continue;
    const key = targets[0];
    if (!pending.has(key)) pending.set(key, { targets, values: [] });
    pending.get(key).values.push(value);
  }
  for (const { targets, values } of pending.values()) {
    if (targets.length !== values.length) continue;
    for (const [index, target] of targets.entries()) found.set(target, values[index]);
  }
  // A root dispatch envelope can already be part of the retained output.
  // Keep one copy and require an unambiguous, digest-bound invoking cell.
  for (const value of Object.values(output)) {
    if (value?.disposition !== 'terminated' || !value.executionTarget || !value.result) continue;
    const call = single(primary.filter((/** @type {any} */ t) => t.disposition === 'completed' &&
      t.outcomeVariant === 'terminated' && t.outcomeShape?.payloadRef && !Object.hasOwn(t.outcomeShape, 'payload') &&
      agrees(value, t.outcomeShape)));
    if (call && !found.has(call)) found.set(call, value);
  }
  // A child provider and its caller have distinct testimony. Only join
  // the two through the actual invocation and matching wire digests.
  for (const [call, child] of children) {
    const end = child?.ends?.at(-1)?.payload, close = child && operationsOf(child).at(-1);
    const value = found.get(close);
    if (!value || !end?.outcomeShape?.payloadRef || end.disposition !== 'completed' ||
        end.outcomeClassification === 'failure' || end.rootExecutionId !== child.key ||
        child.returned?.disposition !== 'completed' || child.returned.outcomeVariant !== end.outcomeVariant ||
        close.outcomeVariant !== end.outcomeVariant || close.outcomeContractId !== end.outcomeContractId ||
        !agrees(value, end.outcomeShape) || call.outcomeVariant !== 'terminated' ||
        !call.outcomeShape?.payloadRef || Object.hasOwn(call.outcomeShape, 'payload')) continue;
    const envelope = { executionTarget: child.capability, disposition: 'terminated', result: value };
    if (!agrees(envelope, call.outcomeShape)) continue;
    found.set(call, envelope);
    found.set(end, value);
  }
  if (wire)
    bindProviderEvidence(items, [execution, ...[...children.values()].filter(Boolean)], found, agrees, !!decoded);
  return found;
}

/** The response a return retained: held in its shape, or the one answered whose digest its shape names. @param {any} end @param {any} [answer] */
const retainedBy = (end, answer) => payload(end.outcomeShape) ?? (answer && end.outcomeShape?.payloadRef && agrees(answer, end.outcomeShape) ? answer : undefined);

/** A transport disposition alone proves nothing. Only use a separate
 * declared status if the scenario itself retained that exact response.
 * @param {any} end @param {any[]} variants @param {any} [answer] */
export function recordedVariant(end, variants, answer) {
  const raw = end.outcomeVariant, value = retainedBy(end, answer);
  if (raw !== 'completed' || end.disposition !== 'completed' || end.outcomeClassification === 'failure' ||
      variants.some(v => v.id === raw) || value?.disposition !== raw || typeof value.status !== 'string' || unsuccessful(value))
    return raw;
  const status = endReached(value, variants);
  return status === value.status && single(variants.filter(v => v.id === status))?.classification === 'success' ? status : raw;
}

/**
 * The outcome of a run, read from its scenario's own return beside the ends the capability declares: the one it names, or, where the kernel
 * reported only its transport, the declared outcome the retained response names: a success (recordedVariant), or a failure that response says
 * for itself. Explorer and Project code both read a run by this, so they never disagree on one. `code` is null only where a declared outcome is
 * established.
 * @param {any} end the scenario's return testimony, or null where none was read @param {{ id: string, classification?: string | null }[]} ends
 * @param {{ answer?: any, contract?: string | null }} [o] the run's retained response, and the outcome contract the scenario declares
 * @returns {{ outcome: string | null, reported: string | null, declared: string[], classification: string | null, code: string | null }}
 */
export function outcomeReceipt(end, ends, { answer, contract } = {}) {
  const declared = ends.map((e) => e.id), base = { outcome: null, reported: end?.outcomeVariant ?? null, declared, classification: null };
  if (!end) return { ...base, code: 'OUTCOME_RETURN_NOT_OBSERVED' };
  if (contract && end.outcomeContractId !== contract) return { ...base, reported: end.outcomeContractId ?? null, declared: [contract], code: 'OUTCOME_CONTRACT_MISMATCH' };
  const id = recordedVariant(end, ends, answer), said = retainedBy(end, answer), failure = end.outcomeClassification !== 'success' && said?.disposition === end.outcomeVariant && said?.status;
  const found = single(ends.filter((e) => e.id === id)) ?? single(ends.filter((e) => e.id === failure && e.classification === 'failure'));
  return found ? { ...base, outcome: found.id, classification: found.classification ?? null, code: null } : { ...base, code: 'OUTCOME_VARIANT_NOT_DECLARED' };
}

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
    // Resolve safe provider projections on this review's copies only.
    cells.get(key).push({ ...e, payload: { ...e.payload } });
  }
  const returns = events.filter(e => e.kind === 'execution-outcome-returned.v1').map(e => e.payload);
  const root = estate.executions[0], executions = new Map();
  if (!root?.key || root.parent || root.capability !== input.capability) throw Error(W.foreign);
  for (const { key, parent, capability } of estate.executions) {
    const admissions = invocations.filter(t => t.rootExecutionId === key), invocation = single(admissions);
    const graph = single(graphs.filter(t => t.rootExecutionId === key));
    if (graph?.graphId !== 'graph:' + capability || executions.has(key)) throw Error(W.foreign);
    const own = cells.get(key) ?? [], ends = own.filter((/** @type {any} */ e) => e.payload.cellAltitude === 'scenario');
    let invoking;
    if (parent) {
      const caller = executions.get(parent);
      if (!caller || !invocation || invocation.capabilityId !== capability || invocation.parentRootExecutionId !== parent ||
          (ends.length && invocation.scenarioId && ends[0].payload.cellId !== 'cell:scenario:' + invocation.scenarioId) ||
          !invocation.namespaceId || !invocation.invokingCellExecutionId || !invocation.invokingCellId) continue;
      invoking = single(caller.cells.filter((/** @type {any} */ e) => e.payload.cellExecutionId === invocation.invokingCellExecutionId &&
        e.payload.cellId === invocation.invokingCellId && e.payload.disposition === 'completed'))?.payload;
      if (!invoking) continue;
    } else if (key !== root.key || admissions.length) throw Error(W.foreign);
    executions.set(key, { key, parent, capability, namespace: invocation?.namespaceId ?? input.namespace, cells: own, ends, graph, invoking,
      returned: single(returns.filter(t => t.rootExecutionId === key)) });
  }
  const edges = events.filter(e => e.kind === 'observation' && e.payload?.testimonyType === 'edge-execution-testimony.v1');
  return { executions, invocations, edges };
}

/** Resolve a named call from its invoking operation, never a field specific
 * to an application's top-level result. A call envelope carried through
 * into the result must have a unique target and match the request we saw.
 * @param {any} trace @param {any} execution @param {any} given @param {any} end */
function returnedResponse(trace, execution, given, end) {
  const { output, invocations } = trace, { returned, ends, capability, parent, key } = execution;
  if (end !== ends.at(-1)?.payload || returned?.disposition !== 'completed' || returned.outcomeVariant !== end.outcomeVariant ||
      (returned.outcomeContractId && returned.outcomeContractId !== end.outcomeContractId)) return;
  if (!parent) return output.contractId === end.outcomeContractId ? output : undefined;
  const call = trace.calls.get(execution.invoking);
  if (!call?.step.bound?.names) return;
  const { step, record, before } = call;
  const envelope = payload(record.outcomeShape) ?? trace.answers.get(record);
  if (envelope?.disposition === 'terminated' && targetOf(step, envelope).capability === capability) {
    const answer = answerOf(step, envelope);
    if (answer?.contractId === end.outcomeContractId ||
        (answer?.contractId == null && end.outcomeShape?.payloadRef && trace.agrees(answer, end.outcomeShape))) return answer;
  }
  if (parent !== trace.root || !given || !before || targetOf(step, before).capability !== capability ||
      canonical(callsOf(step, before).calls?.[0]?.request) !== canonical(given) ||
      single(invocations.filter((/** @type {any} */ t) => t.capabilityId === capability))?.rootExecutionId !== key) return;
  const matches = Object.values(output).filter(v => v?.disposition === 'terminated' && targetOf(step, v).capability === capability);
  const result = matches.length === 1 && answerOf(step, matches[0]);
  if (result?.contractId === end.outcomeContractId && result.status === end.outcomeVariant) return result;
}

// Some transformations rebase the scenario execution ID. A different
// parent ID requires both the declared link and its recorded admission
// between these exact two observations in this visit.
/** @param {any} trace @param {any} execution @param {any} event @param {any} call @param {any} following */
function linkedOperation(trace, execution, event, call, following) {
  const end = event.payload, graph = execution.graph;
  if (!call || call.cellExecutionId === end.cellExecutionId) return false;
  if (call.parentCellExecutionId === end.cellExecutionId) return true;
  if (!call.parentCellExecutionId || !following || !graph.cells || !graph.edges) return false;
  const member = (/** @type {any} */ t) => single(graph.cells.filter((/** @type {any} */ c) =>
    c.cellId === t.cellId && c.semanticAddress === t.semanticAddress && c.parentCellId === end.cellId));
  if (!member(call) || !member(following)) return false;
  const link = single(graph.edges.filter((/** @type {any} */ e) => e.kind === 'sequence' &&
    e.from?.cellId === call.cellId && e.to?.cellId === following.cellId));
  if (!link?.edgeId) return false;
  const cursor = (/** @type {any} */ t) => execution.cells.find((/** @type {any} */ e) => e.payload === t)?.cursor;
  const from = cursor(call), to = cursor(following);
  return !!single(trace.edges.filter((/** @type {any} */ e) =>
    e.cursor > from && e.cursor < to && (!e.payload.rootExecutionId || e.payload.rootExecutionId === execution.key) &&
    e.payload.sourceCellExecutionId === call.cellExecutionId && e.payload.edgeId === link.edgeId &&
    e.payload.destinationCellId === following.cellId && e.payload.admissionDisposition === 'admitted'));
}

/** @param {any} trace @param {any} execution @param {any} event @param {any} context */
function phaseOf(trace, execution, event, context) {
  const { agrees } = trace;
  const view = inspectionOf(context), scope = scopeOf(view, context), end = event.payload;
  if (!view.source || !context.operationIds?.length) throw Error(context.notice || W.draftBlocked);
  const { cells, ends } = execution;
  const address = scope.capability + '/scenario/' + scope.scenario;
  const variant = recordedVariant(end, scope.variants, trace.answers.get(end));
  const variants = scope.variants.filter((/** @type {any} */ v) => v.id === variant && v.classification === 'success');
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
  const inputOf = (/** @type {any} */ op) => op && (own.find((/** @type {any} */ t) =>
    t.parentCellExecutionId === op.cellExecutionId && t.cellId?.startsWith(op.cellId + ':expression')) ?? op).inputShape;
  const shape = inputOf(first);
  const admission = !execution.parent && event === ends[0] && !scope.nested;
  const digest = admission ? trace.input.digest : shape?.payloadRef?.digest;
  if (digest != null && !/^sha256:[0-9a-f]{64}$/.test(digest)) throw Error(W.digest);
  let given = payload(shape);
  if (admission) given ??= trace.input.given ?? trace.answers.get(shape) ??
    view.examples.find((/** @type {any} */ f) => matches(f.given, digest))?.given;
  if (digest && given !== undefined && !matches(given, digest)) throw Error(W.digest);

  // Accept the last operation's value only at the actual outcome boundary.
  // A value used for the expectation cannot double as the answer of a call.
  const outcome = payload(end.outcomeShape);
  const terminal = last.outcomeShape?.contractId === scope.output && last.outcomeVariant === end.outcomeVariant ?
    payload(last.outcomeShape) ?? trace.answers.get(last) : undefined;
  const answers = Object.create(null), carried = Object.create(null), references = [], shapes = Object.create(null);
  for (const [i, step] of view.source.steps.entries()) {
    const call = steps[i];
    if (!step.bound || !call) continue;
    const index = recorded.indexOf(call), prior = recorded[index - 1];
    const supplied = trace.answers.get(prior);
    const before = payload(call.inputShape) ?? payload(prior?.outcomeShape) ??
      (call.inputShape?.payloadRef && agrees(supplied, call.inputShape) ? supplied : undefined);
    // A scenario and a mechanic can share an execution id. Key the join
    // by the exact testimony selected by the admission's three identities.
    trace.calls.set(call, { step, record: call, before, execution: execution.key, event });
    // The kernel clones answers when constructing a caller envelope.
    // Compare the clone to the value whose original number tokens were
    // checked against this exact testimony before the clone was made.
    const verified = trace.answers.get(call);
    shapes[step.name] = verified && call.outcomeShape?.payloadRef && agrees(verified, call.outcomeShape) ?
      { contractId: call.outcomeShape.contractId, payload: verified } : call.outcomeShape;
    if (!linkedOperation(trace, execution, event, call, recorded[index + 1])) continue;
    // A consumer sometimes carries the full value its producer retained
    // by reference. Only the next operation and an exact digest qualify.
    let left = payload(call.outcomeShape) ?? trace.answers.get(call);
    if (call.outcomeShape?.payloadRef) {
      const following = recorded[index + 1];
      if (following?.parentCellExecutionId === end.cellExecutionId) {
        const consumed = payload(inputOf(following));
        if (agrees(consumed, call.outcomeShape)) left = consumed;
      }
      if (left == null) references.push(step.name);
    }
    if (left == null) continue;
    const answer = answerOf(step, left);
    if (answer == null) continue;
    // Only the complete circuit can use this provider value. A standalone
    // assertion for this visit would otherwise test the value against itself.
    if (call === last && outcome == null) {
      if (scope.continues) carried[step.name] = answer;
    } else answers[step.name] = answer;
  }
  const phase = { scenario: scope.scenario, source: view.source, world: view.world, input: shape, schema: scope.inputSchema,
    output: end.outcomeShape, expect: { outcome: variant }, answers: { ...answers, ...carried }, references, shapes, children: Object.create(null),
    reason: context.missing, continues: scope.continues };
  const evidence = { id: trace.input.id, rootExecutionId: execution.key, cellExecutionId: end.cellExecutionId, cursor: event.cursor,
    capability: scope.capability, namespace: scope.namespace, scenario: scope.scenario, inputContract: first.inputShape?.contractId,
    admission, digest, given, variants, answers, subsequent: event !== ends[0] };
  return { phase, evidence, outcome, terminal, last, scope, view };
}

/** Tie each transition to the admitted edge of this occurrence. Do not
 * select the next scenario by its position in a list of declarations.
 * @param {any} trace @param {any} execution @param {number} i */
function follows(trace, execution, i) {
  const from = execution.ends[i], to = execution.ends[i + 1];
  const choices = (execution.graph.edges ?? []).filter((/** @type {any} */ edge) =>
    edge.from?.cellId === from.payload.cellId && edge.to?.cellId?.startsWith('cell:scenario:') &&
    (edge.selectsVariant == null || edge.selectsVariant === from.payload.outcomeVariant));
  if (!to) return !choices.length;
  const edge = single(choices);
  return edge && edge.to.cellId === to.payload.cellId && single(trace.edges.filter((/** @type {any} */ e) =>
    e.cursor > from.cursor && e.cursor < to.cursor && (!e.payload.rootExecutionId || e.payload.rootExecutionId === execution.key) &&
    e.payload.sourceCellExecutionId === from.payload.cellExecutionId &&
    e.payload.edgeId === edge.edgeId && e.payload.destinationCellId === to.payload.cellId && e.payload.admissionDisposition === 'admitted'));
}

/** @param {any} trace @param {any} execution @param {Map<any,any>} items */
function circuitOf(trace, execution, items) {
  const { capability, namespace, returned, ends, key } = execution;
  const phases = [], calls = trace.invocations.filter((/** @type {any} */ t) => t.parentRootExecutionId === key);
  const last = ends.at(-1), terminal = items.get(last);
  const circuit = { capability, namespace, phases, outcome: terminal?.phase?.expect.outcome ?? returned?.outcomeVariant, expected: terminal?.expected, reason: '' };
  if (!last || returned?.disposition !== 'completed' || returned.outcomeVariant !== last.payload.outcomeVariant ||
      (returned.outcomeContractId && returned.outcomeContractId !== last.payload.outcomeContractId))
    circuit.reason = W.mismatch;
  for (const [i, event] of ends.entries()) {
    const item = items.get(event), phase = item?.phase;
    if (!phase || (item.reason && item.reason !== W.noResponse)) {
      circuit.reason ||= item?.reason || W.childMissing;
      break;
    }
    if (!follows(trace, execution, i) || !!phase.continues !== (i < ends.length - 1)) {
      circuit.reason ||= W.transition;
      break;
    }
    phases.push(phase);
  }
  for (const admission of calls) {
    const child = trace.executions.get(admission.rootExecutionId), call = trace.calls.get(child?.invoking);
    const phase = items.get(call?.event)?.phase;
    if (!child || call?.execution !== key || !phase || !phases.includes(phase)) {
      circuit.reason ||= W.childMissing;
      continue;
    }
    (phase.children[call.step.name] ??= []).push(child.circuit);
  }
  const entry = items.get(ends[0]);
  if (entry?.draft) entry.circuit = circuit;
  return circuit;
}

/** Inputs, independent expectations and mock answers remain separate.
 * Only the kernel's returned value can feed a subsequent scenario.
 * @param {any} trace @param {any} execution @param {any} event @param {any} prepared @param {any} item */
function finish(trace, execution, event, prepared, item) {
  const { evidence, outcome, terminal, last, scope, view, phase } = prepared;
  const caller = trace.calls.get(execution.invoking);
  if (!evidence.subsequent && !evidence.given && evidence.digest && caller?.before && !caller.step.bound.each) {
    const sent = callsOf(caller.step, caller.before).calls?.[0];
    if (matches(sent?.request, evidence.digest)) evidence.given = sent.request;
  }
  if (!evidence.subsequent && !evidence.given && evidence.digest && caller?.step.bound &&
      caller.execution === execution.parent && !caller.step.bound.each) {
    // A pure transformation can wrap the preceding provider value in
    // a dispatch request. Only an exact match to the admitted input
    // can recover it, and the wrapper still runs in the parent circuit.
    const owner = trace.executions.get(execution.parent);
    const earlier = owner.cells.slice(0, owner.cells.findIndex((/** @type {any} */ e) => e.payload === execution.invoking));
    const producer = earlier.findLast((/** @type {any} */ e) => trace.answers.has(e.payload));
    const value = trace.answers.get(producer?.payload);
    if (matches(value, evidence.digest)) evidence.given = value;
  }
  const returned = returnedResponse(trace, execution, evidence.given, event.payload);
  const response = returned ?? outcome ?? terminal;
  if (response == null) {
    if (phase.output?.payloadRef?.digest) item.expected = phase.output;
    throw Error(W.noResponse);
  }
  if (unsuccessful(response)) throw Error(W.noSuccess);
  if (!trace.agrees(response, phase.output)) throw Error(W.responseMismatch);
  // A distinct execution return may supply the expectation when there
  // was no scenario payload. Only the operation supplies its own data.
  const step = view.source.steps.at(-1);
  if (returned != null && outcome == null && terminal != null && step.bound &&
      last.parentCellExecutionId === event.payload.cellExecutionId && last.cellExecutionId !== event.payload.cellExecutionId) {
    const answer = answerOf(step, terminal);
    if (answer != null) evidence.answers[step.name] = phase.answers[step.name] = answer;
  }
  item.draft = evidenceDraft(view, scope, { ...evidence, response }, phase.expect.outcome);
  item.expected = { payload: response };
}

/** @param {any} estate @param {(path:string)=>Promise<any>} read @param {AbortSignal} signal
 * @param {(board:any, pin:any, signal:AbortSignal)=>Promise<any>} [resolve] */
export async function estateFixtures(estate, read, signal, resolve = readExamples) {
  const { runId, boards } = estate;
  signal.throwIfAborted();
  if (!validRun(runId)) throw Error(W.foreign);
  const [row, events] = await Promise.all([read('/workspace/retained-runs/' + runId), runEvents(runId, read)]);
  const admitted = events[0]?.payload?.capability, exit = events.at(-1);
  // A saved fixture can be opened from a different run or a single chip.
  if (!estate.executions) {
    const { runExecutions } = await import('../../nested-execution.js');
    const { runOf, recordsOf } = await import('../../experience-timeline.js');
    estate = { ...estate, executions: runExecutions(runOf(recordsOf(events))) };
  }
  const root = estate.executions[0];
  if (!root) throw Error(W.foreign);
  const owner = boards.find((/** @type {any} */ b) => b.pin.identity.capabilityId === root.capability);
  const input = retainedInput({ capability: root.capability, namespace: owner?.pin.identity.namespaceId }, runId, row, []);
  if (events[0]?.kind !== 'run.admitted' || admitted?.subject !== input.capability || admitted.namespace !== input.namespace ||
      admitted.inputDigest !== input.digest || (row.output.runId != null && row.output.runId !== runId)) throw Error(W.foreign);
  if (exit?.kind !== 'run.exited' || exit.payload.state !== 'completed' || exit.payload.exitCode !== 0 ||
      row.latestCursor !== events.length) throw Error(W.incomplete);
  const graph = executionsOf(estate, events, input);
  const compare = evidenceComparison();
  const answers = await replayAnswers(graph.executions.get(root.key), row.output, input.digest, graph.executions.values(), compare, signal);
  bindTerminalStatements(graph.executions.values(), answers, compare);
  const trace = { ...graph, input, root: root.key, output: row.output, calls: new Map(), answers, agrees: compare };
  const items = new Map(), prepared = new Map();
  const reason = (/** @type {unknown} */ error) => error instanceof Error && Object.values(W).includes(error.message) ? error.message : W.readFailed;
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
        const item = { board, cursor: event.cursor, scenario: version.id, outcome: recordedVariant(end, board.doc.then.variants, answers.get(end)) };
        rows.push(item);
        items.set(event, item);
        try {
          if (end.outcomeClassification === 'failure' || end.disposition !== 'completed') throw Error(W.noSuccess);
          const variants = board.doc.then.variants;
          if (!variants.some((/** @type {any} */ v) => v.id === item.outcome && v.classification === 'success')) {
            const expected = variants.map((/** @type {any} */ v) => v.id);
            const observed = end.outcomeVariant;
            if (observed === 'completed' && end.outcomeShape?.payloadRef && !expected.includes(observed))
              throw Error(W.statusDigest);
            const mismatch = expected.length && !expected.includes(observed) && typeof observed === 'string' && /^[\w.-]{1,128}$/.test(observed);
            Object.assign(item, { reason: mismatch ? fill(W.variantMismatch, {
              scenario: version.id, observed, expected: expected.join(', '),
            }) : W.mismatch });
            continue;
          }
          context ??= await resolve(board, board.pin, signal);
          signal.throwIfAborted();
          const data = phaseOf(trace, execution, event, context);
          Object.assign(item, { context, phase: data.phase });
          prepared.set(event, { execution, data });
        } catch (error) {
          signal.throwIfAborted();
          Object.assign(item, { reason: reason(error) });
        }
      }
    }
    return rows;
  }));
  signal.throwIfAborted();
  // A child's return can be present only at the invoking boundary. Wait
  // until every board has been matched before resolving those joins.
  for (const [event, { execution, data }] of prepared) {
    const item = items.get(event);
    try { finish(trace, execution, event, data, item); }
    catch (error) { item.reason = reason(error); }
  }
  const executions = [...trace.executions.values()];
  for (const x of executions.toReversed()) {
    const first = x.ends[0], entry = items.get(first), final = items.get(x.ends.at(-1));
    // An opening visit need not have a separate assertion when a later
    // visit supplies a complete, independent assertion for this invocation.
    if (entry?.reason === W.noResponse && entry.phase?.continues && final?.draft && final.expected?.payload != null) {
      const { evidence, view, scope } = prepared.get(first).data;
      const { variants, response } = final.draft.evidence;
      try {
        entry.draft = evidenceDraft(view, scope, { ...evidence, wholeOnly: true, variants, response }, final.outcome);
        delete entry.reason;
      } catch (error) { entry.reason = reason(error); }
    }
    x.circuit = circuitOf(trace, x, items);
  }
  const reviewed = estate.child ? executions.filter(x => x.key === estate.child) : executions;
  // Count scenario visits separately from executions and drafts. Keep only
  // operation identities and byte counts here, never the provider payloads.
  const recorded = reviewed.map(x => ({ capability: x.capability, outcome: x.returned?.outcomeVariant,
    visits: x.ends.map((/** @type {any} */ e) => ({ cursor: e.cursor, scenario: e.payload.cellId.slice('cell:scenario:'.length),
      issue: items.get(e)?.draft ? '' : items.get(e)?.reason || W.childMissing })),
    references: x.cells.filter((/** @type {any} */ e) => e.payload.cellAltitude === 'mechanic' &&
      !e.payload.cellId.includes(':expression') && e.payload.outcomeShape?.payloadRef && !answers.has(e.payload))
      .map((/** @type {any} */ e) => ({ cursor: e.cursor, step: e.payload.cellId.slice('cell:mechanic:'.length),
        bytes: e.payload.outcomeShape.payloadRef.byteLength })),
    cursor: x.ends.at(-1)?.cursor, failed: x.ends.some((/** @type {any} */ e) => e.payload.outcomeClassification === 'failure') }));
  if (reviewed.length) {
    if (owner?.supportsCapture && !row.output.fixtureEvidence && recorded.some(r => r.references.length))
      Object.assign(recorded[0], { missingCapture: true });
    reviewed[0].circuit.recorded = recorded;
  }
  // An invocation with a broken parent link may have been excluded by executionsOf.
  // Consumers claiming complete coverage must still account for those visits.
  const reviewedCursors = new Set(recorded.flatMap(x => x.visits.map((/** @type {any} */ v) => v.cursor)));
  const unmatched = estate.child ? [] : events.filter(e => e.kind === 'observation' &&
    e.payload?.testimonyType === 'cell-execution-testimony.v1' && e.payload.cellAltitude === 'scenario' &&
    !reviewedCursors.has(e.cursor)).map(e => ({ cursor: e.cursor, scenario: e.payload.cellId.slice('cell:scenario:'.length),
      issue: W.childMissing }));
  // A Project code replay can follow the same validated evidence without a
  // second trace read. The fixture documents never carry the event stream.
  return { input, rows: groups.flat(), recorded, unmatched, ...(estate.follow ? { events } : {}) };
}
