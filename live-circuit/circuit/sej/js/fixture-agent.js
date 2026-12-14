// @ts-check
// What a board can know of a run before a fixture is drafted from it. Every read names the run, and one that belongs to another circuit is
// never evidence for this one.
import { retainedRows } from '../../estate-runs.mjs';
import { fromTrace, runEvidence, evidenceDraft, matches, validRun } from './fixture-drafts.js';
import W from '../data/inspect.json' with { type: 'json' };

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
