// node --import ./tools/frontend-kernel/register.mjs tools/fixture-drafts/verify.mjs RUN
// Fresh client, retained evidence and published reads only. A green result
// requires a saved occurrence for every visit and a verified invocation for
// every circuit. No account data or provider responses are written to disk.
import { sessionStore } from '../../clients/api/session-store.mjs';
import { createHash } from 'node:crypto';
import { answerWire } from '../../live-circuit/circuit/sej/js/answer-chunks.js';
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
const large = process.argv.includes('--oversized'), received = [], replayed = [];
let inspected = false;
const read = async path => {
  const response = await fetch(path, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw Error('Workspace read failed (HTTP ' + response.status + ')');
  if (!path.startsWith('/workspace/retained-runs/')) return response.json();
  const row = parseEvidence(await response.text());
  if (large && !inspected && row.runId === runId) {
    const evidence = row.output?.fixtureEvidence;
    if (evidence?.contractId !== 'fixture-evidence.v3') throw Error('A chunked answer receipt is required');
    for (const item of evidence.answers) {
      if (!item.operationId.endsWith(':http') || item.status === 'excluded') continue;
      const http = JSON.parse(await answerWire(item));
      if (http.bodyBytes > 262144) received.push([http.bodyBytes, http.responseBodyHash]);
    }
    inspected = true;
  }
  return row;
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
    if (large && draft.circuit && result.state === 'success') {
      const body = result.run?.result;
      if (typeof body?.responseBodyText === 'string') {
        const bytes = Buffer.from(body.responseBodyText, 'utf8');
        if (bytes.length > 262144) {
          const hash = 'sha256:' + createHash('sha256').update(bytes).digest('hex');
          if (hash !== body.responseBodyHash || bytes.toString('base64') !== body.responseBodyBytes)
            throw Error('Replayed HTTP bytes do not match the provider response');
          replayed.push([bytes.length, hash]);
        }
      }
    }
    if (draft.circuit && result.state === 'success' && result.run?.holds) passed.add(rootExecutionId);
    states[result.state] = (states[result.state] ?? 0) + 1;
    console.log(cursor, board.pin.version.id, result.state, result.reason ?? '');
  }
}
const visits = recorded?.flatMap(r => r.visits) ?? [];
const verifiedBodies = !large || (received.length > 0 && JSON.stringify(received.sort()) === JSON.stringify(replayed.sort()));
if (large) console.log(JSON.stringify({ recordedLargeBodies: received.length, replayedBytes: replayed.map(([n]) => n), verifiedBodies }));
const complete = verifiedBodies && !!recorded?.length && visits.length > 0 && visits.every(v => seen.has(v.cursor) && !v.issue) &&
  rows.every(r => restored.has(r.id)) && passed.size === recorded.length && !recorded.some(r => r.failed) &&
  Object.keys(states).every(s => s === 'success' || s === 'scenarioMatch');
console.log(JSON.stringify({ runId, batch, loadMs, saved: rows.length, restored: restored.size, states, visits: visits.length,
  executions: recorded?.length, verifiedCircuits: passed.size, complete }));
if (!complete) process.exitCode = 1;
