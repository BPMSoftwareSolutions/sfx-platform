// @ts-check
/**
 * A page project's scenarios (docs/frontend-kernel/project-scenarios.md), read against a revision. The document is kept beside the draft
 * as a project edit (scenarios/scenarios.json), like a drawing, and never enters its reading or digest. It is held to its contract
 * (frontend/contracts/project-scenarios.schema.json), and every binding is resolved by source and step name against the revision's SEJ.
 * The Event's operations are written by rule as one SEJ source the shared engine draws, as a decomposition's composition is
 * (js/decompose.js compositionOf).
 *
 * A claimed model whose bindings don't resolve on the revision it names is refused, never drawn. One kept for another revision is
 * rechecked: what still resolves stands, and the rest is stale. Pure: it reads what the page holds and admits nothing. Its findings are
 * the contract's own words and the ids they name; the page says them in data/ide.json's words.
 *
 *   SCENARIOS · readScenarios(files, revision, schema) · eventSourceOf(sc) · proposalRequestOf(o) · proposalOf(output, run)
 */
import { problems } from '../../contract-check.js';

/** Where a project keeps its scenarios, among its files. */
export const SCENARIOS = 'scenarios/scenarios.json';

/**
 * A binding's steps in the revision: a whole source, or its steps from the first named to the last, in the order the source lists them.
 * @param {Record<string, any>} sources @param {any} at
 */
function resolve(sources, at) {
  const src = sources[at.circuit];
  if (!src) return { ...at, steps: [], resolved: false, why: `${at.circuit}: no such source in this revision` };
  const names = src.steps.map((/** @type {any} */ s) => s.name);
  if (!at.from) return { ...at, steps: names, resolved: true };
  const a = names.indexOf(at.from), b = names.indexOf(at.to);
  if (a < 0 || b < 0) return { ...at, steps: [], resolved: false, why: `${at.circuit}: no step ${a < 0 ? at.from : at.to}` };
  if (b < a) return { ...at, steps: [], resolved: false, why: `${at.circuit}: ${at.from} comes after ${at.to}` };
  return { ...at, steps: names.slice(a, b + 1), resolved: true };
}

/** Ids used twice among a list, each named with what it is. @param {string[]} ids @param {string} what */
const twice = (ids, what) => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].map((id) => `${what} ${id} is named twice`);

/**
 * The scenarios a project keeps, read against a revision ({ digest, sources }): absent where it keeps none; refused, with why, where the
 * document breaks its contract or claims what the revision it names doesn't hold; else each scenario with its operations' bindings
 * resolved, what is stale where it was kept for another revision, the unassigned ranges, and the coverage, every step counted once.
 * @param {Record<string, string>} files @param {{ digest: string, sources: Record<string, any> }} revision @param {any} schema
 */
export function readScenarios(files, revision, schema) {
  const text = files[SCENARIOS];
  if (typeof text !== 'string') return { absent: true };
  /** @type {any} */
  let doc;
  try { doc = JSON.parse(text); } catch { return { refused: [`${SCENARIOS} is not JSON`] }; }
  const broken = problems(schema, doc);
  if (broken.length) return { refused: broken };
  const refused = twice(doc.scenarios.map((/** @type {any} */ s) => s.id), 'scenario');
  for (const sc of doc.scenarios) {
    refused.push(...twice(sc.operations.map((/** @type {any} */ o) => o.id), `${sc.id}: operation`),
      ...twice(sc.outcomes.map((/** @type {any} */ o) => o.id), `${sc.id}: outcome`), ...twice(sc.fixtures.map((/** @type {any} */ f) => f.id), `${sc.id}: fixture`));
    const variants = new Set(sc.outcomes.map((/** @type {any} */ o) => o.id));
    for (const f of sc.fixtures) if (!variants.has(f.outcome)) refused.push(`${sc.id}: fixture ${f.id} proves ${f.outcome}, an outcome it doesn't declare`);
  }
  const same = doc.revision === revision.digest;
  const scenarios = doc.scenarios.map((/** @type {any} */ sc) => ({ ...sc, operations: sc.operations.map((/** @type {any} */ op) => {
    const at = op.at.map((/** @type {any} */ a) => resolve(revision.sources, a));
    return { ...op, at, resolved: at.every((/** @type {any} */ a) => a.resolved) };
  }) }));
  const unassigned = doc.unassigned.map((/** @type {any} */ u) => ({ ...u, at: resolve(revision.sources, u.at) }));
  const unresolved = scenarios.flatMap((/** @type {any} */ sc) => sc.operations.flatMap((/** @type {any} */ op) => op.at.filter((/** @type {any} */ a) => !a.resolved)
    .map((/** @type {any} */ a) => ({ scenario: sc.id, operation: op.id, circuit: a.circuit, why: a.why }))));
  // On the revision it names, a binding that doesn't resolve is a claim the revision refutes.
  if (same) refused.push(...unresolved.map((u) => `${u.scenario}: operation ${u.operation}: ${u.why}`),
    ...unassigned.filter((/** @type {any} */ u) => !u.at.resolved).map((/** @type {any} */ u) => `unassigned: ${u.at.why}`));
  if (refused.length) return { refused };
  const claimed = new Set(), left = new Set();
  for (const sc of scenarios) for (const op of sc.operations) for (const a of op.at) for (const n of a.steps) claimed.add(`${a.circuit}/${n}`);
  for (const u of unassigned) for (const n of u.at.steps) if (!claimed.has(`${u.at.circuit}/${n}`)) left.add(`${u.at.circuit}/${n}`);
  const steps = Object.values(revision.sources).reduce((n, s) => n + s.steps.length, 0);
  return { doc, same, scenarios, unassigned, stale: unresolved.map(({ scenario, operation, circuit }) => ({ scenario, operation, circuit })),
    coverage: { steps, claimed: claimed.size, unassigned: left.size } };
}

/**
 * What one step tells the agent's proposal (propose-project-scenarios-request.v1): its name and provider; for a step the host carries out,
 * what it does and the port a raise calls or a bind hands over, as the step's own request names them; and whether it is a guard, a
 * completion that ends its circuit when its condition holds and otherwise leaves it running. Nothing else of the SEJ leaves.
 * @param {any} y a step
 */
function stepSaid(y) {
  const f = y.provider === 'embody' ? y.expression?.fields : null, x = y.expression;
  return {
    name: y.name, ...(y.provider ? { provider: y.provider } : {}),
    ...(typeof f?.action === 'string' ? { action: f.action } : {}), ...(typeof f?.port === 'string' ? { port: f.port } : {}),
    ...(x?.op === 'if' && x.else === null && typeof x.then?.fields?.kind === 'string' ? { guard: true } : {}),
  };
}

/**
 * The request the agent's proposal takes for a revision: the person's press's own id, the project, the revision's digest, the entry, the
 * project's code files, what the page showed when it opened (where the revision opened in the preview) and an index of the revision's SEJ
 * (its ports, and each source's given, steps as stepSaid tells them and outcomes).
 * @param {{ requestId: string, project: string, entry: string, revision: { digest: string, sources: Record<string, any>, page?: any, app?: any }, files: Record<string, string>, shown?: any[] | null }} o
 */
export function proposalRequestOf({ requestId, project, entry, revision: R, files, shown = null }) {
  const app = (R.page?.modules.at(-1)?.written ?? { app: R.app }).app;
  return {
    requestId, project, revision: R.digest, entry,
    files: Object.entries(files).filter(([f]) => /\.m?[jt]s$/.test(f)).map(([path, text]) => ({ path, text })),
    ...(shown ? { shown } : {}),
    sej: {
      ports: Object.entries(app?.ports ?? {}).map(([port, x]) => ({ port, source: /** @type {any} */ (x).source ?? null, says: /** @type {any} */ (x).says ?? '' })),
      sources: Object.values(R.sources).map((/** @type {any} */ s) => ({
        id: s.id, given: s.given.map((/** @type {any} */ g) => g.name), steps: s.steps.map(stepSaid), outcomes: s.outcomes.map((/** @type {any} */ o) => o.id),
      })),
    },
  };
}

/**
 * The scenarios document a proposal's answer comes to: the scenarios and unassigned ranges the command gave, for the revision it names,
 * proposed by the run that answered. Null for an answer that proposed nothing.
 * @param {any} output what the run answered @param {string} run its id
 */
export const proposalOf = (output, run) => (output?.status === 'PROPOSED' && Array.isArray(output.scenarios)
  ? { contractId: 'project-scenarios.v1', revision: output.revision, proposed: { command: 'propose-project-scenarios', run }, scenarios: output.scenarios, unassigned: output.unassigned }
  : null);

/** A variant's id as SEJ spells an outcome's. @param {string} id */
const outcomeId = (id) => id.replaceAll('-', '_');

/**
 * The Event as one circuit, written by rule from a scenario so the shared engine draws it (OA6): its input the scenario's, each operation
 * a step in the order the document gives them, the first taking the input and each later one what the one before it answered, and each
 * outcome variant an outcome selected on the last. A success is the circuit's success, a failure its failure, and a refusal neither.
 * Proposed: it has no executable authority, and nothing runs it.
 * @param {any} sc a scenario, as readScenarios gives it
 */
export function eventSourceOf(sc) {
  const path = (/** @type {string} */ p) => ({ op: 'path', path: p });
  const ops = sc.operations, last = ops.at(-1).id;
  const steps = ops.map((/** @type {any} */ op, /** @type {number} */ i) => ({
    name: op.id,
    expression: { op: 'object', fields: i === 0 ? Object.fromEntries(sc.input.map((/** @type {any} */ x) => [x.name, path(x.name)])) : { [ops[i - 1].id]: path(ops[i - 1].id) } },
  }));
  const outcomes = sc.outcomes.map((/** @type {any} */ o) => ({
    id: outcomeId(o.id), classification: o.classification === 'success' ? 'success' : o.classification === 'failure' ? 'failure' : null,
    when: { op: 'equals', left: path(`${last}.variant`), right: { op: 'literal', value: o.id } },
  }));
  return { id: `scenario-${sc.id}`, intent: sc.obligation, given: sc.input.map((/** @type {any} */ x) => ({ name: x.name })), steps, outcomes };
}
