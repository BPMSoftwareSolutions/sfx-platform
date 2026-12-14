// @ts-check
// A fixture request is scoped to the open board. Only the person's press
// admits a message. No response, request payload or provider value goes to
// the conversation. A kept occurrence alone is not a completed draft.
import { started, hostAdmissionOf } from '../../workbench/js/runs.js';
import { readEventStream } from '../../observe-panel.js';
import commands from '../../agent/data/commands.json' with { type: 'json' };
import { agentAddress, agentDrafts, fixtureRequest, fromTrace, runEvidence, evidenceDraft, unsuccessful, validRun } from './fixture-drafts.js';
import W from '../data/inspect.json' with { type: 'json' };

const command = 'send-agent-message';
const identifier = (/** @type {any} */ value) => typeof value === 'string' && /^[\w.:/-]{1,256}$/.test(value);

/** @param {any} scope @param {string | undefined} id @param {string} messageId */
export function fixtureMessage(scope, id, messageId) {
  const query = new URL(agentAddress(scope, id), 'https://client.invalid').searchParams;
  const request = fixtureRequest(query);
  if (!request || !commands.commands.some(c => c.id === command && c.kind === 'run')) throw Error(W.agentFailed);
  const names = { capability: scope.capability, namespace: scope.namespace, input: scope.input,
    output: scope.output, outcome: scope.recorded?.outcome };
  const ids = Object.fromEntries(Object.entries(names).filter(([, value]) => identifier(value)));
  const text = [request, W.constraint, JSON.stringify(ids)].join('\n');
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

/** @param {any} view @param {any} scope @param {any} output @param {string} messageId */
export function returnedDrafts(view, scope, output, messageId) {
  const turn = output?.turn;
  if (output?.contractId !== 'agent-occurrence.v1' || output.command !== command || output.status !== 'KEPT' ||
      output.messageId !== messageId || !validRun(output.conversationId) || turn?.messageId !== messageId ||
      turn.state !== 'done' || !Array.isArray(turn.lines)) throw Error(W.agentFailed);
  if (output.pursuit?.fulfillment && output.pursuit.fulfillment !== 'FULFILLED') throw Error(W.agentDeclined);
  const line = turn.lines.findLast((/** @type {any} */ l) => l.kind === 'done');
  const answers = [line?.words, ...(Array.isArray(line?.finish?.changed) ? line.finish.changed : [])]
    .map(proposal).filter(p => p && Array.isArray(p.fixtures));
  if (answers.length !== 1) throw Error(W.agentInvalid);
  const data = answers[0];
  if (scope.definition && data.definition !== scope.definition) throw Error(W.agentInvalid);
  const drafts = agentDrafts(view, scope, data);
  if (!drafts.some((/** @type {any} */ d) => !unsuccessful(d.expect.response) &&
      scope.variants.some((/** @type {any} */ v) => v.id === d.expect.outcome && v.classification === 'success'))) throw Error(W.noSuccess);
  return drafts;
}

/** @param {any} view @param {any} scope @param {string | undefined} id @param {AbortSignal} signal */
export async function askForDrafts(view, scope, id, signal) {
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
  const conversation = output?.messageId === messageId && validRun(output.conversationId) ? output.conversationId : null;
  try { return { conversation, drafts: returnedDrafts(view, scope, output, messageId) }; }
  catch (error) { return { conversation, error }; }
}

/** Keep the recorded result separate from provider answers. The board may
 * hold an input by digest while the matching request or declaration is absent.
 * @param {any} view @param {any} scope @param {string} id
 * @param {(path:string)=>Promise<any>} read */
export async function recordedExpectation(view, scope, id, read) {
  if (scope.nested || !validRun(id)) throw Error(W.rootOnly);
  const row = await read('/workspace/retained-runs/' + id);
  const input = runEvidence(scope, id, row, view.examples);
  const page = (scope.continues || !input.given) && await read('/workspace/runs/' + id + '/events?limit=32').catch(() => null);
  const evidence = fromTrace(scope, input, page);
  if (evidence.variants.length !== 1) throw Error(W.invalidSelection);
  return evidenceDraft(view, scope, evidence, evidence.variants[0].id);
}
