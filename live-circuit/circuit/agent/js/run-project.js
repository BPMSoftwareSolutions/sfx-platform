// @ts-check
// run-project.v1. The saved reference is estate-project.v2.origin. Only the signed-in
// session holds the fixture bodies. Never add them to a project document or an admission.
import { problems } from '../../contract-check.js';
import { estateFixtures } from '../../sej/js/estate-fixtures.js';
import { estateDraft } from '../../sej/js/fixture-controls.js';
import { verificationSteps } from '../../sej/js/inspection.js';
import { contracts } from './data.js';

/** @param {any} project @param {string} action */
function request(project, action) {
  const input = { runId: project.origin?.runId, action };
  if (problems(contracts.get('frontend/contracts/run-project.schema.json'), input).length)
    throw Error('Invalid source run request');
  return input;
}

/** @param {any} project @param {any} [selected] */
export function liveEntry(project, selected) {
  request(project, 'live');
  const root = (/** @type {any} */ f) => f?.program && f.scenario === f.estate.rootScenarioId;
  if (selected?.program) return root(selected) ? selected : null;
  const { capabilityId, namespaceId } = project.origin;
  const entries = Object.values(project.files).filter(f => root(f) && f.estate.capabilityId === capabilityId &&
    (!namespaceId || f.estate.namespaceId === namespaceId));
  return entries.length === 1 ? entries[0] : null;
}

/** Open and reopen use the very same saved boards and retained reads. No global
 * fixture selection, new estate revision, write or execution is involved.
 * @param {any} project @param {(path:string)=>Promise<any>} read @param {()=>boolean} current */
export async function loadRunFixtures(project, read, current) {
  const { runId } = request(project, 'open');
  const files = Object.values(project.files).filter(f => f.program);
  const boards = files.map(f => f.program);
  const controller = new AbortController();
  const checkedRead = async (/** @type {string} */ path) => {
    if (!current()) controller.abort();
    controller.signal.throwIfAborted();
    return read(path);
  };
  try {
    const capture = await estateFixtures({ runId, boards, follow:true }, checkedRead, controller.signal, async board => board);
    if (!current()) return;
    if (capture.input.capability !== project.origin.capabilityId ||
        (project.origin.namespaceId && capture.input.namespace !== project.origin.namespaceId))
      throw Error('Source run and project entry differ');
    const byBoard = new Map(files.map(f => [f.program, f]));
    const rows = new Map();
    for (const row of capture.rows) {
      if (rows.has(row.cursor)) throw Error('Ambiguous scenario at cursor ' + row.cursor);
      rows.set(row.cursor, row);
    }
    const visits = /** @type {any[]} */ ([]), missing = [];
    for (const invocation of capture.recorded) {
      if (!invocation.visits.length) missing.push(invocation.capability);
      for (const [i, visit] of invocation.visits.entries()) {
        const row = rows.get(visit.cursor), file = byBoard.get(row?.board);
        const example = row?.draft && estateDraft(row.draft, row.context, row.circuit);
        const issue = visit.issue || (!file ? 'SEJ unavailable' :
          !file.canonical?.featurePath || file.canonical.issue ? 'Canonical feature unavailable' :
          !example || (!i && !example.circuit) ? 'Fixture unavailable' : example.reason);
        visits.push({ ...visit, capability: invocation.capability, path: file?.path, issue,
          entry: i === 0, invocation: invocation.visits[0].cursor, example });
      }
    }
    visits.push(...capture.unmatched);
    visits.sort((a,b) => a.cursor - b.cursor);
    for (const f of files) {
      const cases = visits.filter(v => v.path === f.path && v.example).map(v => ({
        id: 'run-' + v.cursor, label: 'Source run · ' + v.cursor + ' · ' + v.example.expect.outcome,
        given: v.example.given, example: v.example }));
      f.cases = [...cases, ...f.cases.filter((/** @type {any} */ c) => !c.id.startsWith('run-'))];
    }
    project.suite = { runId, visits, events:capture.events, total: capture.recorded.length,
      issue: missing.length ? 'No scenario visits · ' + missing.join(', ') : '' };
  } catch (error) {
    if (current()) project.suite = { runId, visits: [], total: 0,
      issue: error instanceof Error ? error.message : 'Source run unavailable' };
  }
}

/** Count whole invocations only. A later visit belongs to its opening fixture.
 * @param {any} project @param {any} ide @param {'fixtures'|'assemble'} action
 * @param {()=>boolean} [current] */
export async function replayRunFixtures(project, ide, action, current = () => true) {
  const { runId } = request(project, action);
  const suite = project.suite, total = suite?.total ?? 0;
  const results = new Map();
  let passed = 0;
  let issue = !suite ? 'Reading source run…' : suite.runId !== runId ? 'Source run changed' :
    Object.keys(ide.edits).length ? 'Revert the estate drafts before replaying the saved SEJ.' : suite.issue;
  if (!issue) {
    let slice = performance.now();
    for (const visit of suite.visits) {
      const file = project.files[visit.path];
      let why = visit.issue;
      if (!why && visit.entry) {
        const execution = verificationSteps(file.program, visit.example);
        let step = execution.next();
        while (!step.done) {
          if (performance.now() - slice > 24) {
            await new Promise(resolve => setTimeout(resolve, 0));
            if (!current() || suite !== project.suite) throw Error('Project changed during replay');
            slice = performance.now();
          }
          step = execution.next();
        }
        const check = step.value;
        if (check.state === 'success') {
          passed++;
          results.set(visit.cursor, check.run.outcome);
        } else why = check.reason || check.cause || check.state;
      }
      if (why) {
        results.set(visit.cursor, why);
        issue ||= visit.scenario + ' · ' + visit.cursor + ' · ' + why;
      }
    }
  }
  if (!total || passed !== total) issue ||= 'Incomplete source run';
  const summary = passed + ' of ' + total + ' invocations passed';
  return { outcome: issue ? 'BLOCKED' : 'READY', passed, total, results, issue, summary };
}
