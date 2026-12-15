// @ts-check
// Persist references to retained inputs and answers, plus the person's edits.
// Reconstruct the execution tree from evidence and pinned published reads.
// Never deserialize an executable circuit, an agent conversation or a verdict.
import { canonical, sha256 } from './declaration.js';
import { scopeOf, agentDrafts, evidenceDraft, validRun } from './fixture-drafts.js';
import { readEvidence } from './fixture-agent.js';
import { fixtureFromRun } from './from-run.js';
import { estateFixtures, runEvents } from './estate-fixtures.js';
import { inspectionOf } from './inspection.js';
import { fixtureCircuits } from './fixture-circuits.js';

/** @param {any} context */
export function revisionOf(context) {
  const { pin, doc, recorded } = context;
  const identity = recorded ? [recorded.scenarioId, 'run', recorded.runId] : pin?.version?.definitionDigest ?
    [pin.identity?.namespaceId, pin.identity?.estateModelId, pin.identity?.capabilityId, pin.identity?.definitionDigest,
      pin.version.id, pin.version.definitionDigest] :
    [doc?.namespace, doc?.id, doc?.source?.definition ?? context.source ?? doc?.source ?? doc];
  return sha256(canonical(identity));
}

/** @param {any} board */
function address(board) {
  const { identity, version } = board.pin;
  return { revision: revisionOf(board), capability: identity.capabilityId, namespace: identity.namespaceId, scenario: version.id };
}

/** @param {string} board @param {any} draft @param {any} [estate] */
export function recordOf(board, draft, estate) {
  const { evidence, given, answers, expect, label, fromRun, fromStructure, supplied } = draft;
  const id = draft.recordId ??= evidence ? sha256(canonical([board, evidence.id, evidence.rootExecutionId, evidence.cellExecutionId, evidence.cursor])) :
    crypto.randomUUID();
  if (evidence) {
    const { rootExecutionId, cellExecutionId, cursor, digest } = evidence;
    if (cursor && !draft.origin) draft.origin = { boards: estate.boards.map(address), child: estate.child };
    return { board, id, evidence: { id: evidence.id, rootExecutionId, cellExecutionId, cursor, digest,
      outcome: draft.circuit ? evidence.variants[0].id : expect.outcome }, origin: draft.origin, supplied };
  }
  return fromRun ? { board, id, label, fromRun } : { board, id, label, fixture: { given, answers, expect, fromStructure } };
}

/** Read a missing sibling when opening the saved fixture outside its original estate drawing.
 * @param {any} a @param {(path:string)=>Promise<any>} read @param {any} deck */
async function resolveBoard(a, read, deck) {
  if (!a.capability || !a.namespace || !a.scenario || /^(?:\.|\.\.)$/.test(a.capability)) throw Error();
  const path = '/workspace/circuits/' + encodeURIComponent(a.capability) + '/scenario?' +
    new URLSearchParams({ namespaceId: a.namespace, scenarioId: a.scenario });
  const [{ capabilityDocument }, { fixtureContext }, data] = await Promise.all([
    import('../../console-documents.js'), import('../../console-view.js'), deck ?? read(path),
  ]);
  const board = fixtureContext(capabilityDocument([data]).document);
  if (revisionOf(board) !== a.revision) throw Error();
  return board;
}

// Keep the published drawings with the reconstructed circuit in memory. The
// saved record contains only their addresses, never markup or playback state.
const drawings = new WeakMap();
/** @param {any} circuit @returns {any[]} */
export const fixtureBoardsOf = circuit => drawings.get(circuit) ?? [];

/** Share the same pinned trace across repeated invocations and board redraws.
 * @param {(path:string)=>Promise<any>} read @param {typeof estateFixtures} [review] @param {ReturnType<typeof fixtureCircuits>} [project] */
export function fixtureReader(read, review = estateFixtures, project = fixtureCircuits(read)) {
  /** @type {Map<string,Promise<any>>} */ const captures = new Map();
  /** @type {Map<string,Promise<any>>} */ const siblings = new Map();
  /** @param {any} address @param {any[]} mounted @param {any} deck */
  function sibling(address, mounted, deck) {
    const found = mounted.find(b => revisionOf(b) === address.revision);
    if (found) return found;
    const key = canonical(address);
    if (!siblings.has(key)) siblings.set(key, resolveBoard(address, read, deck)
      .catch(error => { siblings.delete(key); throw error; }));
    return siblings.get(key);
  }
  /** @param {any} row @param {any[]} mounted */
  async function recover(row, mounted) {
    const { origin, evidence: e } = row;
    const key = canonical([origin, e.id]);
    if (!captures.has(key)) captures.set(key, (async () => {
      const missing = origin.boards.some((/** @type {any} */ a) => !mounted.some(b => revisionOf(b) === a.revision));
      const decks = missing ? await project(origin.boards) : null;
      const boards = await Promise.all(origin.boards.map((/** @type {any} */ a, /** @type {number} */ i) => sibling(a, mounted, decks?.[i])));
      const result = await review({ boards, runId: e.id, child: origin.child }, read, new AbortController().signal);
      for (const row of result.rows) if (row.circuit) drawings.set(row.circuit, boards);
      return result;
    })().catch(error => { captures.delete(key); throw error; }));
    const result = await captures.get(key);
    const item = result.rows.find((/** @type {any} */ r) => r.cursor === e.cursor && r.draft &&
      r.draft.evidence.rootExecutionId === e.rootExecutionId && r.draft.evidence.cellExecutionId === e.cellExecutionId &&
      revisionOf(r.board) === row.board);
    if (!item) { captures.delete(key); throw Error(); }
    return item;
  }
  /** @param {any} row @param {any} board @param {any[]} mounted @param {(draft:any,context:any,circuit:any)=>any} complete */
  return async (row, board, mounted, complete) => {
    const { id, evidence: e, supplied, origin, fromRun, fixture, label } = row;
    const item = e?.cursor ? await recover(row, mounted) : null;
    const context = item?.context ?? board, view = inspectionOf(context), scope = scopeOf(view, context);
    let draft;
    if (e) {
      const evidence = item?.draft.evidence ?? await readEvidence(view, scope, e.id, read);
      if (evidence.digest !== e.digest) throw Error();
      draft = evidenceDraft(view, scope, evidence, e.outcome, supplied?.input, supplied?.answers);
      if (item) draft = complete(draft, context, item.circuit);
    } else if (validRun(fromRun)) {
      const events = await runEvents(fromRun, read);
      draft = fixtureFromRun(view.source, view.world ?? {}, events, fromRun).fixture;
      if (!draft) throw Error();
    } else {
      [draft] = agentDrafts(view, scope, { scenario: scope.scenario, fixtures: [fixture] });
      draft.fromStructure = fixture.fromStructure;
    }
    return { ...draft, label: draft.label ?? label, recordId: id, origin, supplied };
  };
}
