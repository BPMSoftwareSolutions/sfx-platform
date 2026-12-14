// @ts-check
// A fixture request is scoped to the open board. Only the person's press
// admits a message. No response, request payload or provider value goes to
// the conversation. A kept occurrence alone is not a completed draft.
import { started, hostAdmissionOf } from '../../workbench/js/runs.js';
import { readEventStream } from '../../observe-panel.js';
import { retainedRows } from '../../estate-runs.mjs';
import commands from '../../agent/data/commands.json' with { type: 'json' };
import { agentDrafts, fixtureQuery, fixtureRequest, fromTrace, runEvidence, evidenceDraft, matches, unsuccessful, validRun } from './fixture-drafts.js';
import { canonical } from './declaration.js';
import W from '../data/inspect.json' with { type: 'json' };

const command = 'send-agent-message';
const identifier = (/** @type {any} */ value) => typeof value === 'string' && /^[\w.:/-]{1,256}$/.test(value);

/** @param {any} scope @param {string | undefined} id @param {string} messageId */
export function fixtureMessage(scope, id, messageId) {
  const request = fixtureRequest(fixtureQuery(scope, id));
  if (!request || !commands.commands.some(c => c.id === command && c.kind === 'run')) throw Error(W.agentFailed);
  const names = { capability: scope.capability, namespace: scope.namespace, input: scope.input,
    output: scope.output, outcome: scope.recorded?.outcome };
  const ids = Object.fromEntries(Object.entries(names).filter(([, value]) => identifier(value)));
  const outcomes = scope.variants.filter((/** @type {any} */ v) => v.classification === 'success')
    .map((/** @type {any} */ v) => v.id).filter(identifier);
  const text = [request, W.constraint, JSON.stringify({ ...ids, outcomes })].join('\n');
  return hostAdmissionOf(command, commands.namespace, { conversationId: null, messageId, text, attach: null, as: 'turn', about: null });
}

/** Accept a whole JSON answer or a single fenced block. Never scrape a
 * fragment of a refusal or the person's original message.
 * @param {any} value */
function proposal(value) {
  if (typeof value !== 'string') return value;
  const text = value.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1');
  try { return JSON.parse(text); } catch { return null; }
}

/** @param {any} view @param {any} scope @param {any} output @param {string} messageId @param {any} [captured] */
export function returnedDrafts(view, scope, output, messageId, captured) {
  const turn = output?.turn;
  if (output?.contractId !== 'agent-occurrence.v1' || output.command !== command || output.status !== 'KEPT' ||
      output.messageId !== messageId || output.conversationId !== messageId || turn?.turnId !== messageId ||
      turn.state !== 'done' || !Array.isArray(turn.lines)) throw Error(W.agentFailed);
  if (output.pursuit?.fulfillment && output.pursuit.fulfillment !== 'FULFILLED') throw Error(W.agentDeclined);
  const line = turn.lines.findLast((/** @type {any} */ l) => l.kind === 'done');
  const reply = turn.lines.findLast((/** @type {any} */ l) => l.kind === 'say');
  const answers = [reply?.words, line?.words, ...(Array.isArray(line?.finish?.changed) ? line.finish.changed : [])]
    .map(proposal).filter(p => p && Array.isArray(p.fixtures));
  if (answers.length !== 1) throw Error(W.agentInvalid);
  const data = answers[0];
  if (scope.definition && data.definition !== scope.definition) throw Error(W.agentInvalid);
  const drafts = agentDrafts(view, scope, data);
  // A recorded board has no executable declaration to validate another
  // request against. Its only admissible draft is the actual invocation.
  if (scope.recorded) {
    const [draft] = drafts, evidence = captured?.evidence;
    if (drafts.length !== 1 || !evidence || evidence.id !== scope.recorded.runId ||
        draft.expect.outcome !== scope.recorded.outcome || canonical(draft.expect.response) !== canonical(evidence.response) ||
        !matches(draft.given, evidence.digest)) throw Error(W.agentInvalid);
    return [evidenceDraft(view, scope, evidence, draft.expect.outcome, draft.given, draft.answers)];
  }
  if (!drafts.some((/** @type {any} */ d) => !unsuccessful(d.expect.response) &&
      scope.variants.some((/** @type {any} */ v) => v.id === d.expect.outcome && v.classification === 'success'))) throw Error(W.noSuccess);
  return drafts;
}

/** @param {any} view @param {any} scope @param {string | undefined} id @param {AbortSignal} signal @param {any} [capture] */
export async function askForDrafts(view, scope, id, signal, capture) {
  const messageId = crypto.randomUUID(), request = fixtureMessage(scope, id, messageId);
  const options = /** @type {const} */ ({ credentials:'same-origin', cache:'no-store', redirect:'error' });
  const call = async (/** @type {string} */ path, init = {}) => {
    signal.throwIfAborted();
    const response = await fetch(path, { ...options, ...init, signal });
    if (!response.ok) throw Error(W.agentFailed);
    return { status: response.status, body: await response.json() };
  };
  const result = await started(call, async (path, on, stop) => {
    const response = await fetch(path, { ...options, signal: AbortSignal.any([signal, stop]) });
    await readEventStream(response, on);
  }, request, undefined, ms => {
    signal.throwIfAborted();
    return new Promise(resolve => setTimeout(resolve, ms));
  });
  signal.throwIfAborted();
  const output = result.output;
  const conversation = output?.messageId === messageId && output.conversationId === messageId ? messageId : null;
  const captured = scope.recorded && (await capture)?.draft;
  try { return { conversation, drafts: returnedDrafts(view, scope, output, messageId, captured) }; }
  catch (error) { return { conversation, error }; }
}

/** Keep the recorded result separate from provider answers. The board may
 * hold an input by digest while the matching request or declaration is absent.
 * @param {any} view @param {any} scope @param {string} id
 * @param {(path:string)=>Promise<any>} read */
export async function readEvidence(view, scope, id, read) {
  if (scope.nested || !validRun(id)) throw Error(W.rootOnly);
  const row = await read('/workspace/retained-runs/' + id);
  const input = runEvidence(scope, id, row, view.examples);
  if (!input.given && scope.recorded?.requestOf) {
    const candidate = await scope.recorded.requestOf(input.response, read).catch(() => null);
    if (matches(candidate, input.digest)) input.given = candidate;
  }
  const page = (scope.continues || !input.given) && await read('/workspace/runs/' + id + '/events?limit=32').catch(() => null);
  return fromTrace(scope, input, page);
}

/** @param {any} view @param {any} scope @param {string} id @param {(path:string)=>Promise<any>} read */
export async function recordedExpectation(view, scope, id, read) {
  const evidence = await readEvidence(view, scope, id, read);
  if (evidence.variants.length !== 1) throw Error(W.invalidSelection);
  return evidenceDraft(view, scope, evidence, evidence.variants[0].id);
}

/** A board opened from a catalogue may have no selected run. Only on Ask,
 * try the caller's latest complete capture of that exact capability. An
 * explicit selection always wins, including when its evidence is missing.
 * @param {any} view @param {any} scope @param {string | undefined} id @param {(path:string)=>Promise<any>} read */
export async function boardExpectation(view, scope, id, read) {
  if (scope.nested || scope.namespace === 'sidefx:frontend') return null;
  if (id) return recordedExpectation(view, scope, id, read);
  if (!scope.namespace || (!view.wire && !scope.inputSchema) || !scope.definition) return null;
  const query = new URLSearchParams({ capabilityId: scope.capability, limit: '30' });
  const rows = retainedRows(await read('/workspace/retained-runs?' + query));
  if (!rows) throw Error(W.listFailed);
  const row = rows.find(r => r.capabilityId === scope.capability && r.namespaceId === scope.namespace &&
    r.state === 'completed' && r.captureStatus === 'complete' && validRun(r.runId));
  if (!row) throw Error(W.empty);
  return recordedExpectation(view, scope, row.runId, read);
}
