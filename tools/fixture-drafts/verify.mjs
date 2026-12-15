// node --import ./tools/frontend-kernel/register.mjs tools/fixture-drafts/verify.mjs RUN
// Fresh client, retained evidence and published reads only. A green result
// requires a saved occurrence for every visit and a verified invocation for
// every circuit. No account data or provider responses are written to disk.
import { sessionStore } from '../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { scenarioConsole } from '../../live-circuit/circuit/console-scene.js';
import { capabilityDocument } from '../../live-circuit/circuit/console-documents.js';
import { selectionPath, projectedDecks } from '../../live-circuit/circuit/sej/js/fixture-circuits.js';
import { fixtureContext } from '../../live-circuit/circuit/console-view.js';
import { fixtureStore } from '../../live-circuit/circuit/sej/js/fixture-store.js';
import { parseEvidence, validRun } from '../../live-circuit/circuit/sej/js/fixture-drafts.js';
import { fixtureReader, revisionOf } from '../../live-circuit/circuit/sej/js/fixture-records.js';
import { boardDrafts, restoreFixtures } from '../../live-circuit/circuit/sej/js/fixture-controls.js';
import { inspectionOf, readExamples, verifyFixture } from '../../live-circuit/circuit/sej/js/inspection.js';

const runId = process.argv[2];
if (!validRun(runId)) throw Error('Supply one retained run ID');
const sessions = sessionStore(), { endpoint } = sessions.selected(), token = sessions.read(endpoint)?.token;
if (!token) throw Error('A signed-in CLI session is required');
const request = globalThis.fetch;
globalThis.fetch = (path, options) => {
  if (!String(path).startsWith('/workspace/') || (options?.method ?? 'GET') !== 'GET') throw Error('Expected a workspace read');
  return declaredWorkspaceResponse(new URL(path, 'http://client'), 'GET',
    route => request(endpoint + route, { redirect: 'error', headers: { authorization: 'Bearer ' + token }, signal: options?.signal }));
};
const read = async path => {
  const response = await fetch(path, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw Error('Workspace read failed (HTTP ' + response.status + ')');
  return path.startsWith('/workspace/retained-runs/') ? parseEvidence(await response.text()) : response.json();
};

const start = performance.now();
const stored = await fixtureStore().load();
const rows = stored.filter(r => r.evidence?.id === runId && r.evidence.cursor);
if (!rows.length) throw Error('No saved estate fixtures for this run');
const addresses = new Map(rows.flatMap(r => r.origin.boards.map(a => [a.revision, a])));
// --batch requires the published projection. A missing route must not
// silently turn a performance check into a run against individual reads.
const selection = [...addresses.values()];
const batch = process.argv.includes('--batch');
const decks = batch ? projectedDecks(selection, await read(selectionPath(selection))) : null;
const boards = await Promise.all(selection.map(async (a, index) => {
  const path = '/workspace/circuits/' + encodeURIComponent(a.capability) + '/scenario?' +
    new URLSearchParams({ namespaceId: a.namespace, scenarioId: a.scenario });
  const board = fixtureContext(decks ? capabilityDocument([decks[index]]).document : scenarioConsole(await read(path)).boards[0]);
  if (revisionOf(board) !== a.revision) throw Error('The saved scenario revision is no longer selected');
  return board;
}));
const signal = new AbortController().signal;
await restoreFixtures({ ...boards[0], estate: { runId, boards } }, signal, { load: async () => rows }, fixtureReader(read));
const loadMs = Math.round(performance.now() - start);
const restored = new Set(), passed = new Set(), seen = new Set(), states = {};
let recorded;
for (const board of boards) {
  const drafts = boardDrafts(board).filter(d => d.evidence?.id === runId);
  if (!drafts.length) continue;
  const view = inspectionOf(await readExamples(board, board.pin, signal));
  for (const draft of drafts) {
    const { cursor, rootExecutionId, admission } = draft.evidence;
    if (admission) recorded = draft.circuit?.recorded;
    restored.add(draft.recordId);
    seen.add(cursor);
    const result = verifyFixture(view, draft);
    if (draft.circuit && result.state === 'success' && result.run?.holds) passed.add(rootExecutionId);
    states[result.state] = (states[result.state] ?? 0) + 1;
    console.log(cursor, board.pin.version.id, result.state, result.reason ?? '');
  }
}
const visits = recorded?.flatMap(r => r.visits) ?? [];
const complete = !!recorded?.length && visits.length > 0 && visits.every(v => seen.has(v.cursor) && !v.issue) &&
  rows.every(r => restored.has(r.id)) && passed.size === recorded.length && !recorded.some(r => r.failed) &&
  Object.keys(states).every(s => s === 'success' || s === 'scenarioMatch');
console.log(JSON.stringify({ runId, batch, loadMs, saved: rows.length, restored: restored.size, states, visits: visits.length,
  executions: recorded?.length, verifiedCircuits: passed.size, complete }));
if (!complete) process.exitCode = 1;
