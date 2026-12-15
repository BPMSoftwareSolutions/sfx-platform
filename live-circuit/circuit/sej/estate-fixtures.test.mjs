// The retained objective → report run includes two calls to the finance
// module. Only its first call carries the result. Never combine their cells.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RUNS, keptReads } from '../experience-kept.mjs';
import { runExecutions } from '../nested-execution.js';
import { runOf, recordsOf } from '../experience-timeline.js';
import { scenarioConsole } from '../console-scene.js';
import { executionsOf, runsDocument } from '../console-documents.js';
import { fixtureContext } from '../console-view.js';
import { sha256 } from './js/declaration.js';
import { publishedSourceOf } from './js/published.js';
import { estateFixtures, runEvents } from './js/estate-fixtures.js';
import { applyEstateFixtures, boardDrafts, boardSelection } from './js/fixture-controls.js';
import { inspectionOf, verifyFixture } from './js/inspection.js';
import { evidenceDraft, scopeOf } from './js/fixture-drafts.js';
import W from './data/inspect.json' with { type: 'json' };

const kept = RUNS[0], read = await keptReads(kept), runId = kept.id, base = '/workspace/runs/' + runId;
const run = await read(base), output = await read(base + '/output'), { events } = await read(base + '/events?after=0');
const records = runOf(recordsOf(events)), executions = runExecutions(records);
const cap = run.capability.subject, namespaceId = run.capability.namespace;
const path = '/workspace/circuits/' + cap + '/scenario', deck = await read(path);
const more = await Promise.all(['-turn', '-finish'].map(end => read(path + '?scenarioId=' + cap + end)));
const children = await Promise.all(['ask-system-one', 'generate-executive-financial-report', 'fetch-finance15-module']
  .map(c => read('/workspace/circuits/' + c + '/scenario?namespaceId=' + encodeURIComponent(namespaceId) + '&scenarioId=' + c)));
const chips = [scenarioConsole(deck, more), ...children.map(d => scenarioConsole(d))];
const boards = chips.flatMap(chip => chip.boards.map(fixtureContext));
const [entry, turn, finish, ask, report, moduleBoard] = boards;
const estate = { boards, executions, runId };

// The older archive predates the retained-run wrapper and its admission
// digest. Compute that field from the original opening request.
const opening = events.find(e => e.payload?.cellAltitude === 'mechanic').payload;
const digest = sha256(JSON.stringify(opening.inputShape.payload));
run.capability.inputDigest = events[0].payload.capability.inputDigest = digest;
const row = { status: 'READ', runId, run, output, namespaceId, capabilityId: cap,
  traceComplete: true, captureStatus: 'complete', latestCursor: events.length };

// The archive has the scenario reads. Use their actual operation identities,
// ports and declared fields in place of a second online operations read.
async function resolve(board) {
  const { doc } = board, d = [deck, ...more, ...children].find(s => s.scenarioId === doc.id);
  return { ...board, source: publishedSourceOf(doc, o => o.binding), examples: [], world: {},
    inputSchema: { type: 'object', properties: Object.fromEntries(doc.given.fields.map(f => [f.name, {}])) },
    operationIds: d.nodes.filter(n => n.kind === 'operation').map(n => n.semanticId), continues: board === entry };
}

function review({ target = estate, keptRow = row, stream = events, signal = new AbortController().signal, lookup = resolve } = {}) {
  return estateFixtures(target, async path => {
    if (path === '/workspace/retained-runs/' + runId) return keptRow;
    assert.equal(path, base + '/events?after=0');
    return { runId, events: stream, latestCursor: events.length };
  }, signal, lookup);
}

test('a joined chip keeps each pinned scenario, and Apply selects separate parent and child drafts once', async () => {
  assert.deepEqual(chips[0].boards.map(b => b.scenario.id), [cap, cap + '-turn', cap + '-finish']);
  const { rows } = await review();
  const on = board => rows.find(x => x.board === board);
  assert.deepEqual(rows.filter(x => x.draft).map(x => x.board.doc.id), [entry, finish, ask, report, moduleBoard].map(b => b.doc.id));
  assert.ok(boards.every(b => !boardDrafts(b).length));
  assert.equal(on(turn).reason, W.noResponse);
  assert.equal(on(finish).draft.expect.response, output);
  assert.equal(on(finish).draft.reason, W.noInput);
  assert.equal(on(ask).draft.reason, W.pending);
  assert.equal(on(report).draft.expect.response, output.invocationResult.result);
  const { context, draft } = on(entry), view = inspectionOf(context);
  assert.equal(draft.given, opening.inputShape.payload);
  assert.notEqual(draft.given.contractId, context.doc.given.contract);
  assert.equal(draft.answers['prepare-catalogue'], opening.outcomeShape.payload);
  assert.equal(verifyFixture(view, draft).state, 'scenarioMatch');
  assert.equal(verifyFixture(view, { ...draft, intermediate: false }).state, 'scenarioMatch');
  assert.throws(() => evidenceDraft(view, scopeOf(view, context),
    { ...draft.evidence, inputContract: undefined }, draft.expect.outcome), { message: W.invalidDraft });
  const calls = rows.filter(x => x.board === moduleBoard);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].reason, W.noResponse);
  assert.equal(calls[0].draft.expect.outcome, 'FETCHED');
  assert.equal(applyEstateFixtures(rows).size, 5);
  assert.equal(applyEstateFixtures(rows).size, 0);
  for (const item of rows.filter(x => x.draft)) {
    const selected = boardSelection(item.board);
    assert.equal(boardDrafts(item.board).length, 1);
    assert.equal(selected.evidence.cursor, item.cursor);
    assert.ok(selected.label.includes(String(item.cursor)));
    if (item.board !== entry) assert.equal(verifyFixture(inspectionOf(item.context), selected).state, 'notRun');
  }
  assert.equal(boardDrafts(fixtureContext(chips[0].boards[0]))[0], boardSelection(entry));
  assert.equal(boardDrafts({ ...entry, pin: { ...entry.pin, version: finish.pin.version } })[0], boardSelection(finish));
});

test('selecting one child execution cannot borrow a sibling’s response or escape its parent', async () => {
  const [first, second] = executions.filter(x => x.capability === moduleBoard.doc.id);
  const target = { ...estate, boards: [moduleBoard], child: second.key };
  const { rows } = await review({ target });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].reason, W.noResponse);
  target.child = first.key;
  const selected = (await review({ target })).rows[0];
  assert.equal(selected.draft.evidence.rootExecutionId, first.key);
  const stream = events.map(e => e.kind === 'nested-capability-invocation.v1' && e.payload.rootExecutionId === first.key ?
    { ...e, payload: { ...e.payload, invokingCellExecutionId: second.invocation.invokingCellExecutionId } } : e);
  assert.equal((await review({ target, stream })).rows.length, 0);
  // Deduplication is per occurrence even for identical fixture data.
  const other = events[rows[0].cursor - 1].payload;
  const evidence = { ...selected.draft.evidence, cursor: rows[0].cursor, rootExecutionId: other.rootExecutionId, cellExecutionId: other.cellExecutionId };
  const board = { ...moduleBoard, held: { drafts: [], ask: null } };
  const items = [{ ...selected, board }, { ...selected, board, draft: { ...selected.draft, evidence } }];
  applyEstateFixtures([...items, ...items]);
  assert.deepEqual(boardDrafts(board).map(f => f.evidence.rootExecutionId), [first.key, second.key]);
  assert.notEqual(...boardDrafts(board).map(f => f.label));
});

test('only a complete matching capture and the exact operation sequence supply evidence', async () => {
  await assert.rejects(review({ keptRow: { ...row, namespaceId: cap } }), { message: W.foreign });
  await assert.rejects(review({ keptRow: { ...row, traceComplete: false } }), { message: W.incomplete });
  await assert.rejects(review({ stream: events.slice(1) }), { message: W.incomplete });
  await assert.rejects(review({ signal: AbortSignal.abort() }), { name: 'AbortError' });
  const target = { ...estate, boards: [entry] };
  const change = values => events.map(e => e.payload === opening ? { ...e, payload: { ...opening, ...values } } : e);
  assert.equal((await review({ target, stream: change({ inputShape: opening.outcomeShape }) })).rows[0].reason, W.digest);
  assert.equal((await review({ target, stream: change({ cellId: opening.parentCellExecutionId }) })).rows[0].reason, W.mismatch);
  const end = events.find(e => e.payload?.cellId === 'cell:scenario:' + cap);
  const stream = events.map(e => e === end ? { ...e, payload: { ...e.payload, outcomeClassification: 'failure' } } : e);
  assert.equal((await review({ target, stream })).rows[0].reason, W.noSuccess);
  const noAnswer = (await review({ target, stream: change({ parentCellExecutionId: null }) })).rows[0];
  assert.deepEqual(Object.keys(noAnswer.draft.answers), []);
  const foreign = { ...row, output: { ...output, turns: [] } };
  assert.equal((await review({ keptRow: foreign })).rows.find(x => x.board === report).reason, W.noResponse);
});

test('event pages join at the last contiguous cursor and preserve the original run identity', async () => {
  const n = 74, pages = [{ runId, events: events.slice(0, n), hasMore: true, nextCursor: n },
    { runId, events: events.slice(n), latestCursor: events.length }];
  let i = 0;
  const all = await runEvents(runId, async path => {
    assert.equal(path, base + '/events?after=' + (i ? n : 0));
    return pages[i++];
  });
  assert.equal(all.length, events.length);
  await assert.rejects(runEvents(runId, async () => ({ ...pages[0], runId: RUNS[1].id })), { message: W.foreign });
  await assert.rejects(runEvents(runId, async () => ({ ...pages[0], nextCursor: n - 1 })), { message: W.incomplete });
});

test('the report keeps deep child links intact for this objective', () => {
  const to = x => '/circuit/explorer?' + new URLSearchParams({ capability: x.capability, namespace: namespaceId, run: runId, ...(x.parent ? { child: x.key } : {}) });
  const tree = executionsOf(executions, { run: records, runId, to });
  const doc = runsDocument(cap, [{ id: runId, state: run.state, how: run.capability.operation, source: base, executions: tree }]);
  const links = doc.runs[0].executions.executions.map(x => x.to);
  assert.ok(links.some(link => link.length > 600));
  assert.deepEqual(links, executions.map(to));
});
