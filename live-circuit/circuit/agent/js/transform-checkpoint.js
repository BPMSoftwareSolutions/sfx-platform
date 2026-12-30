// @ts-check
// Project edits contain immutable references. Only the authorized original
// project documents and retained run can supply the values behind them.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { matches, validRun } from '../../sej/js/fixture-drafts.js';
import { evaluate, valueAt } from '../../sej/js/sej.js';
import { passedOf, publishedSource, targetOf } from '../../sej/js/published.js';
import { resolveTransformations } from '../../sej/js/inspection.js';
import { validate } from '../../sej/js/schema.js';
import { RUNS, admissionOf, hostAdmissionOf } from '../../workbench/js/runs.js';
import { recordedRun } from './transform-debug.js';
import { transformInput, bindingOf } from './project-verbs.js';

export const CHECKPOINT = 'scenarios/transform-checkpoint.json';
const documentSuffix = CHECKPOINT.slice(CHECKPOINT.lastIndexOf('.'));
const folder = 'scenarios/transform-checkpoints/';
/** @param {any} x */
const hash = x => sha256(canonical(x));
/** @param {any} D @param {any} bound */
const pinned = (D,bound) => ({
  project:D.project.id, repository:D.project.from.repo, commit:D.project.from.commit,
  sourceRevision:D.project.revisions[0].id, binding:hash(bound)
});
/** What a run was asked for: the provider's binding, and apart from it the candidate and the decision the run read.
 * @param {any} D @param {any} binding */
const transformScopeOf = (D,{ candidate = null, decisions = null, ...asked }) => ({ ...pinned(D,asked), candidate, decisions });

// @capability:view-project-file.v1 @scenario:transform-from-code
/** Whether the last run was asked before the imported code was read, or before what is now decided about it. It then holds nothing a run on
 * them can reuse. A checkpoint kept before the two were told apart holds them within its binding.
 * @param {any} D @param {any} binding */
export function askedBeforeReading(D,binding) {
  const { candidate, decisions, ...asked } = binding, had = D.checkpoint?.scope;
  if (!candidate || !had) return false;
  if (Object.hasOwn(had,'candidate')) return had.binding === hash(asked) && (had.candidate !== candidate || had.decisions !== (decisions ?? null));
  return had.binding === hash(asked) || (!!decisions && had.binding === hash({ ...asked,candidate }));
}

/** Read the project-owned pointer and the immutable, digest-addressed revision it selected.
 * @param {any} D @param {string|undefined} text */
export function checkpointOf(D,text) {
  if (text === undefined) return null;
  try {
    const { digest } = JSON.parse(text);
    if (!/^sha256:[a-f0-9]{64}$/.test(digest)) throw Error();
    const body = D.snapshot.files[folder + digest.slice(7) + documentSuffix];
    if (typeof body !== 'string' || sha256(body) !== digest) throw Error();
    const doc = JSON.parse(body);
    if (doc.contractId !== 'project-transform-checkpoint.v1' || doc.scope.project !== D.project.id ||
        !Array.isArray(doc.stages) || !Array.isArray(doc.calls) || (doc.run && !validRun(doc.run))) throw Error();
    return { ...doc, digest };
  } catch { return { error:'Checkpoint missing or corrupt · inspect Run history' }; }
}

/** Save the content first. A failed readback must never move the pointer.
 * Replace the exact prior pointer using the project edit's find/put precondition.
 * @param {any} D @param {any} record @param {(edits:any[])=>Promise<any>} keep */
export async function saveCheckpoint(D,record,keep) {
  const previous = D.checkpoint?.digest ?? null;
  const { digest:unused, ...data } = record;
  const doc = { ...data, contractId:'project-transform-checkpoint.v1', previous };
  const body = JSON.stringify(doc,null,2) + '\n', digest = sha256(body);
  const file = folder + digest.slice(7) + documentSuffix, pointer = JSON.stringify({ digest });
  if (D.checkpoint?.error || (D.snapshot.files[CHECKPOINT] ?? null) !== (previous ? JSON.stringify({digest:previous}) + '\n' : null))
    throw Error('Checkpoint changed · reload the project');
  await keep([{ file,write:body.trimEnd().split('\n') }]);
  if (D.snapshot.files[file] !== body || D.checkpoint?.digest !== (previous ?? undefined)) throw Error('Checkpoint readback failed');
  await keep([previous ? { file:CHECKPOINT,find:[JSON.stringify({digest:previous})],put:[pointer] } : { file:CHECKPOINT,write:[pointer] }]);
  const saved = checkpointOf(D,D.snapshot.files[CHECKPOINT]);
  if (saved?.digest !== digest) throw Error('Checkpoint selection failed');
  D.checkpoint = saved;
}

/** UUIDs are hints only. The retained admission digest decides, including both serialized project documents.
 * @param {any} evidence @param {any} binding @param {any} payload */
export function restoreAdmission(evidence,binding,payload) {
  const { admission, events, input } = evidence;
  const ids = new Set();
  if (binding.candidate) {
    const { request } = JSON.parse(payload.reading);
    const add = (/** @type {any} */ id) => { if (typeof id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) && id !== request.project) ids.add(id); };
    if (validRun(request.requestId)) ids.add(request.requestId);
    for (const event of events) for (const shape of [event.payload?.inputShape,event.payload?.outcomeShape]) {
      const v = shape?.payload;
      add(v); add(v?.requestId); add(v?.request?.requestId); add(v?.dispatchRequest?.request?.requestId);
    }
    if (input?.payload?.reading) add(JSON.parse(input.payload.reading).request?.requestId);
  } else ids.add(null);
  if (ids.size > 32) throw Error('Ambiguous request identity');
  for (const id of ids) {
    let value = payload;
    if (id) {
      const reading = JSON.parse(payload.reading), plan = JSON.parse(payload.evidence);
      reading.request.requestId = plan.request.requestId = id;
      value = { ...payload, reading:JSON.stringify(reading), evidence:JSON.stringify(plan) };
    }
    if (matches({contractId:binding.inputContract,payload:value},admission)) return { payload:value, requestId:id };
  }
  throw Error('Original Transform admission does not match · ' + admission.slice(7,19) + ' · ' + ids.size + ' request identities checked');
}

// @capability:view-project-file.v1 @scenario:resume-transform
/** Read exactly the operations the estate published. No embedded copy of the provider's rules.
 * A declaration that can't be read names the operation it blocks.
 * @param {string} provider @param {string|undefined} scenarioId @param {any} io @param {string} [operation] */
async function declaration(provider,scenarioId,io,operation) {
  const unavailable = (/** @type {string} */ why = '') => Error(['Declaration unavailable',operation,provider,why].filter(Boolean).join(' · '));
  if (!/^[a-z][a-z0-9-]{0,199}$/.test(provider)) throw Error('Invalid provider identity');
  const ops = await io.read('/workspace/circuits/' + encodeURIComponent(provider) + '/operations').catch((/** @type {any} */ e) => { throw unavailable(String(e?.message ?? e)); });
  if (ops?.contractId !== 'capability-operations.v1' || ops.capabilityId !== provider || !/^[a-f0-9]{64}$/.test(ops.digest))
    throw unavailable();
  const resolved = await resolveTransformations({capabilityId:provider,namespaceId:RUNS.namespace,
    definitionDigest:ops.digest,capabilityVersionPk:ops.versionPk,estateModelId:ops.model},ops,io.read);
  const choices = resolved.scenarios.filter((/** @type {any} */ s) => s.authority?.state === 'RESOLVED' &&
    (!scenarioId || s.id === scenarioId));
  if (choices.length !== 1) throw Error('Check the selected scenario · ' + provider);
  const s = choices[0], operations = s.authority.operations.map((/** @type {any} */ op) => {
    const port = s.ports?.find((/** @type {any} */ p) => p.id === op.portId);
    return { name:op.operationId, kind:op.kind, platform:port?.platform ?? op.bodyCapabilityId,
      configuration:port?.configuration ?? op };
  });
  return { provider, scenario:s.id, digest:ops.digest, inputs:s.inputs, outputs:s.outcomes,
    steps:publishedSource({ id:s.id,operations,outcomes:s.outcomes }).steps };
}

/** @param {any} step @param {any} value */
function callOf(step,value) {
  const b = step.bound;
  const { capability:provider,namespace,scenario } = targetOf(step,value);
  if (step.provider !== 'generic-capability-invocation.v1' || !b?.names || !b.request || b.when || b.each ||
      namespace !== RUNS.namespace) throw Error('Unsupported continuation · ' + step.name);
  const request = valueAt(value,b.request.replace(/^\//,'').replaceAll('/','.'));
  if (typeof provider !== 'string' || !scenario || !request) throw Error('Missing handoff · ' + step.name);
  return { provider,scenario,request };
}

/** @param {any} port @param {any} request */
function checkedCall(port,request) {
  const inputs = port.inputs.filter((/** @type {any} */ i) => i.state === 'RESOLVED' && i.schema && i.contract);
  const i = inputs[0];
  if (inputs.length !== 1) throw Error('Unresolved input · ' + port.provider);
  const admission = i.schema.properties?.contractId && i.schema.properties.payload
    ? admissionOf(port.provider,RUNS.namespace,i.contract,request) : hostAdmissionOf(port.provider,RUNS.namespace,request);
  const problem = validate(i.schema,admission.input)[0];
  if (problem) throw Error('Invalid handoff · ' + port.provider + ' · ' + problem.at);
  return admission;
}

/** A child result is reusable only inside this precise invocation. A call
 * with no confirmed return is never equivalent to a call that did not run.
 * @param {any} evidence @param {any} parent @param {string} name @param {any} call */
export function retainedCall(evidence,parent,name,call) {
  const {rows} = evidence.live.trace;
  const calls = rows.filter((/** @type {any} */ r) => r.type === 'Call' && r.parent === parent && r.operation === name);
  if (!calls.length) return null;
  const [c] = calls;
  const end = rows.find((/** @type {any} */ r) => r.root === c.root && r.type === 'Return');
  if (calls.length !== 1 || c.name !== call.provider || c.namespace !== RUNS.namespace || c.scenario !== call.scenario ||
      !end || end.status === 'failed') throw Error('Reconcile the recorded call · ' + name);
  const steps = rows.filter((/** @type {any} */ r) => r.root === c.root && r.type === 'Step' && r.cursor < end.cursor);
  const result = evidence.events[steps.at(-1)?.cursor - 1]?.payload?.outcomeShape;
  const returned = rows.find((/** @type {any} */ r) => r.root === parent && r.type === 'Step' && r.operation === name && r.cursor > end.cursor);
  const carrier = evidence.events[returned?.cursor - 1]?.payload?.outcomeShape;
  const answer = result?.payload ?? carrier?.payload?.result;
  if (!answer || (answer.status && answer.status !== end.operation) || (result?.payloadRef && !matches(answer,result.payloadRef.digest)))
    throw Error('Missing verified result · ' + name + ' · event ' + end.cursor);
  return { answer, cursor:end.cursor, root:c.root, outcome:end.operation };
}

/** @param {any} step @param {any} root @param {any} input */
function compute(step,root,input) {
  if (!step.expression) throw Error('Missing executable rule · ' + step.name);
  try { return evaluate(step.expression,{root,input}); }
  catch (e) { throw Error(step.name + ' · ' + (/** @type {any} */(e).code ?? 'Rule evaluation failed')); }
}

/** @param {any} record @param {any} io */
async function original(record,io) {
  return recordedRun({capabilityId:record.provider,namespaceId:RUNS.namespace},record.run,io.read);
}

/** The exact request and the full retained trace are independent witnesses.
 * Keep even a stopped run separate from the last assembled project.
 * @param {any} D @param {any} request @param {any} record @param {any} io */
export async function recoverTransform(D,request,record,io) {
  const b = bindingOf(D,'transform'), scope = transformScopeOf(D,b);
  if (record.scope && ![scope,pinned(D,b)].some(x => hash(x) === hash(record.scope))) throw Error('Transform project or binding changed');
  if (!record.run) throw Error('Unconfirmed Transform admission · reconcile in Run history');
  const evidence = await original({provider:b.provider,run:record.run},io);
  const payload = await transformInput(D,b,request,{call:io.call,requestId:record.requestId,feature:io.feature});
  const restored = restoreAdmission(evidence,b,payload);
  const trace = hash(evidence.events), admission = evidence.admission;
  if ((record.trace && record.trace !== trace) || (record.admission && record.admission !== admission &&
      record.admission !== sha256(JSON.stringify({contractId:b.inputContract,payload:restored.payload}))))
    throw Error('Retained Transform evidence changed');
  const agent = await declaration(b.provider,undefined,io);
  if (agent.digest !== b.definitionDigest) throw Error('Transform declaration changed · ' + b.provider);
  const prior = evidence.live.trace.rows;
  const rootId = prior.find((/** @type {any} */ r) => !r.parent && r.type === 'Step')?.root;
  const envelope = admissionOf(b.provider,RUNS.namespace,b.inputContract,restored.payload).input;
  let carrier = envelope;
  const at = agent.steps.findIndex((/** @type {any} */ s) => s.provider);
  if (!rootId || at < 0) throw Error('Transform provider handoff unavailable');
  for (const step of agent.steps.slice(0,at)) carrier = compute(step,envelope,carrier);
  const dispatch = agent.steps[at], call = callOf(dispatch,carrier);
  const plan = await declaration(call.provider,call.scenario,io,dispatch.name);
  const invocation = prior.filter((/** @type {any} */ r) => r.parent === rootId && r.type === 'Call' &&
    r.operation === dispatch.name && r.name === call.provider && r.scenario === call.scenario);
  if (invocation.length !== 1) throw Error('Unverified handoff · ' + dispatch.name);
  const root = call.request, parent = invocation[0].root;
  const doc = { ...record, scope, trace, admission, requestId:restored.requestId, plan:plan.digest,
    stages:/** @type {any[]} */([]), calls:record.calls ?? [], next:plan.steps[0]?.name, pending:record.pending ?? null };
  const session = {doc, agent, at, plan, evidence, root, parent, carrier, payload:envelope};
  return session;
}

/** A partial answer is a boundary in its own right. The provider has
 * already returned. Reopening that answer must not repeat its effects.
 * @param {any} session @param {any} prior @param {any} io */
export async function partialAnswer(session,prior,io) {
  const {doc,evidence,plan,parent,payload} = session;
  const result = evidence.output, p = result?.output, cp = p?.checkpoint;
  if (result?.status !== 'UNTRANSFORMED' || !cp?.partial) return null;
  const reading = JSON.parse(payload.payload.reading), scope = doc.scope;
  const coverage = cp.coverage;
  if (p.project !== scope.project || p.repository !== scope.repository || p.commit !== scope.commit ||
      p.inputRevision !== scope.sourceRevision || p.revision !== reading.request.revision ||
      p.candidate?.digest !== reading.candidate?.digest || p.feature?.digest !== reading.feature?.digest ||
      cp.evidence?.digest !== JSON.parse(payload.payload.evidence).tested?.digest ||
      !Number.isSafeInteger(coverage?.steps) || !Number.isSafeInteger(coverage.claimed) ||
      !Number.isSafeInteger(coverage.unassigned) || coverage.unassigned < 0 || coverage.claimed < 0 ||
      coverage.steps !== coverage.claimed + coverage.unassigned ||
      coverage.steps !== reading.request.sej.sources.reduce((/** @type {number} */ n,/** @type {any} */ s) => n+s.steps.length,0) ||
      !Array.isArray(cp.remaining) || cp.remaining.reduce((/** @type {number} */ n,/** @type {any} */ s) => n+s.steps,0) !== coverage.unassigned)
    throw Error('Partial checkpoint does not match source or coverage');
  const rows = evidence.live.trace.rows;
  const completed = rows.filter((/** @type {any} */ r) => r.root === parent && r.type === 'Step');
  if (completed.length !== plan.steps.length || !completed.length || !rows.some((/** @type {any} */ r) =>
    r.root === parent && r.type === 'Return' && r.cursor > completed.at(-1).cursor && r.status !== 'failed'))
    throw Error('Incomplete proposal receipts');
  const pins = await Promise.all(completed.map(async (/** @type {any} */ row,/** @type {number} */ i) => {
    const step = plan.steps[i];
    if (row.operation !== step.name || row.status !== 'completed') throw Error('Incomplete operation · ' + step.name);
    const receipt = {operation:step.name,rule:hash(step),cursor:row.cursor,result:hash(evidence.events[row.cursor-1].payload)};
    if (!step.provider) return receipt;
    const calls = rows.filter((/** @type {any} */ r) => r.parent === parent && r.type === 'Call' && r.operation === step.name);
    const [call] = calls, end = rows.find((/** @type {any} */ r) => r.root === call?.root && r.type === 'Return');
    if (calls.length !== 1 || call.namespace !== RUNS.namespace || !end || end.status === 'failed' ||
        call.cursor >= end.cursor || end.cursor >= row.cursor) throw Error('Reconcile the recorded call · ' + step.name);
    const child = await declaration(call.name,call.scenario,io,step.name);
    return {...receipt,provider:child.provider,definition:child.digest,call:call.cursor,returned:end.cursor,outcome:end.operation};
  }));
  if (prior.partial && (prior.plan !== plan.digest || prior.partial !== hash(result) || hash(prior.stages) !== hash(pins)))
    throw Error('Partial checkpoint dependencies changed · review the recorded run');
  doc.stages = pins;
  doc.partial = hash(result);
  doc.status = result.code ?? result.status;
  doc.coverage = coverage;
  doc.next = doc.status;
  io.progress?.(pins.map(s => s.operation.split('.').at(-1)),doc.next);
  io.accounting?.(coverage,pins);
  if (!prior.partial) await io.save(doc);
  return result;
}

/** Read a resumed child by run ID and check its admission before using any result.
 * @param {any} receipt @param {any} admission @param {any} io */
async function confirmed(receipt,admission,io) {
  if (!receipt.run) throw Error('Unconfirmed call · ' + receipt.provider + ' · reconcile before retry');
  const saved = await original(receipt,io);
  if (!matches(admission.input,saved.admission) || !saved.output || (receipt.trace && receipt.trace !== hash(saved.events)))
    throw Error('Unverified result · ' + receipt.provider);
  const answer = saved.output.contractId && Object.hasOwn(saved.output,'payload') ? saved.output.payload : saved.output;
  return { answer,trace:hash(saved.events) };
}

/** Walk the declared SEJ in order. Replay only pure expressions when a
 * materialized result cannot be read. Effects need an exact child receipt
 * or a fresh, explicitly authorized admission with a durable pending record.
 * @param {any} session @param {any} prior @param {any} io */
export async function continueTransform(session,prior,io) {
  const {doc,agent,at,plan,evidence,root,parent,carrier,payload} = session;
  if (evidence.output?.output?.checkpoint?.partial) {
    const output = await partialAnswer(session,prior,io);
    if (output) return io.execute ? {runId:doc.run,output} : null;
  }
  let value = root;
  const reused = [];
  for (const [index,step] of plan.steps.entries()) {
    const name = step.name, was = prior.stages?.[index];
    const stage = /** @type {any} */ ({ operation:name, rule:hash(step), input:hash(value) });
    doc.next = name;
    if (was && (was.operation !== name || was.rule !== stage.rule || was.input !== stage.input))
      throw Error('Changed dependency · ' + name);
    const row = evidence.live.trace.rows.find((/** @type {any} */ r) => r.root === parent && r.type === 'Step' && r.operation === name);
    const shape = evidence.events[row?.cursor - 1]?.payload?.outcomeShape;
    if (step.expression) {
      const material = shape?.payload;
      if (!io.execute && (!row || row.status !== 'completed' || (material == null && !shape?.payloadRef))) break;
      // The published rule must reproduce material from a prior revision.
      const result = was?.cursor === row?.cursor && was?.result && material != null && hash(material) === was.result
        ? material : compute(step,root,value);
      if (row?.status === 'completed' && (material != null ? hash(material) === hash(result) : matches(result,shape?.payloadRef?.digest))) {
        value = result;
        stage.cursor = row.cursor;
      } else if (!io.execute) break;
      else value = result;
    } else {
      const call = callOf(step,value), port = await declaration(call.provider,call.scenario,io,name);
      const admission = checkedCall(port,call.request);
      Object.assign(stage,{provider:call.provider,definition:port.digest,request:hash(admission.input)});
      if (was && (was.definition !== stage.definition || was.request !== stage.request))
        throw Error('Changed provider or input · ' + name);
      const saved = doc.calls.find((/** @type {any} */ r) => r.operation === name);
      let answer;
      if (saved || doc.pending?.operation === name) {
        const receipt = saved ?? doc.pending;
        if (receipt.provider !== stage.provider || receipt.request !== stage.request || receipt.definition !== port.digest)
          throw Error('Reconcile changed call · ' + name);
        const returned = await confirmed(receipt,admission,io);
        answer = returned.answer;
        stage.run = receipt.run;
        if (!saved) { doc.calls.push({...receipt,trace:returned.trace}); doc.pending = null; }
      } else {
        const retained = retainedCall(evidence,parent,name,call);
        if (retained) {
          answer = retained.answer;
          stage.cursor = retained.cursor;
          stage.outcome = retained.outcome;
        } else {
          if (!io.execute) break;
          if (doc.pending || row || evidence.live.trace.rows.some((/** @type {any} */ r) => r.parent === parent &&
              r.type === 'Call' && !doc.stages.some((/** @type {any} */ s) => s.operation === r.operation)))
            throw Error('Reconcile prior effects · ' + name);
          doc.pending = { ...stage, run:null };
          await io.save(doc);
          // The admission can outlive this window. Persist its identity as
          // soon as it exists, independently of the stream or output read.
          const run = await io.invoke(admission,name,async (/** @type {string} */ id) => {
            if (!validRun(id) || doc.pending.run) throw Error('Unconfirmed call · ' + name);
            doc.pending.run = id;
            await io.save(doc);
          });
          if (!doc.pending.run || run.runId !== doc.pending.run) throw Error('Unconfirmed call · ' + name);
          const returned = await confirmed(doc.pending,admission,io);
          answer = returned.answer;
          stage.run = run.runId;
          doc.calls.push({...doc.pending,trace:returned.trace});
          doc.pending = null;
        }
      }
      value = passedOf(step,value,answer);
    }
    stage.result = hash(value);
    if (was && was.result !== stage.result) throw Error('Changed result · ' + name);
    if (was || stage.cursor) reused.push(name.split('.').at(-1));
    doc.stages.push(stage);
    doc.next = plan.steps[index + 1]?.name ?? agent.steps[at+1]?.name ?? null;
    if (io.execute && !was) await io.save(doc);
    io.progress?.(reused,doc.next);
  }
  if (!io.execute) {
    if (doc.stages.length < (prior.stages?.length ?? 0)) throw Error('Recovery would lose verified progress');
    await io.save(doc);
    return null;
  }
  if (doc.pending) throw Error('Reconcile prior effects · ' + doc.pending.operation);
  let result = passedOf(agent.steps[at],carrier,value);
  for (const step of agent.steps.slice(at+1)) result = compute(step,payload,result);
  doc.next = null;
  doc.status = result?.code ?? result?.status ?? 'Check Transform response';
  if (prior.status !== doc.status || prior.next !== null) await io.save(doc);
  return {runId:doc.run,output:result};
}

export { transformScopeOf as scopeOf };
