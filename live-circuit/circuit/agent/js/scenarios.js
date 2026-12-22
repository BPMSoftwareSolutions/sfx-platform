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
 *   SCENARIOS · readScenarios(files, revision, schema) · eventSourceOf(sc) · proposalRequestOf(o) · proposalEdits(output, revision, contracts) · componentSourceOf
 */
import { problems, inlined } from '../../contract-check.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { fill } from '../../sej/js/model.js';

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
 * @param {Record<string, string>} files @param {{ digest: string, sources: Record<string, any> }} revision @param {any} schema @param {any} [currentSchema]
 */
export function readScenarios(files, revision, schema, currentSchema) {
  const text = files[SCENARIOS];
  if (typeof text !== 'string') return { absent: true };
  /** @type {any} */
  let doc;
  try { doc = JSON.parse(text); } catch { return { refused: [`${SCENARIOS} is not JSON`] }; }
  if (doc?.digests && currentSchema) {
    const refused = problems(currentSchema, doc);
    if (refused.length) return { refused };
    const same = doc.revision === scenarioRevision(revision.sources);
    if (!same) return { doc, same, stale: [], scenarios: [], canonical: true };
    const scenarios = doc.scenarios.map((/** @type {any} */ sc) => ({ ...sc, operations: sc.operations.map((/** @type {any} */ op) => ({
      ...op, at: op.at.map((/** @type {any} */ a) => resolve(revision.sources, a)) })) }));
    const errors = checkBindings(doc, revision.sources);
    if (errors.length) return { refused: errors };
    return { doc, same, scenarios, coverage: doc.coverage, stale: [], canonical: true };
  }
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

/** @param {any} sources */
export const scenarioRevision = sources => sha256(canonical(sources));

/** Recompute the binding digest from the actual ordered steps. @param {any} doc @param {any} sources */
function checkBindings(doc, sources) {
  const errors = twice(doc.scenarios.map((/** @type {any} */ sc) => sc.id), 'scenario');
  const binding = doc.scenarios.map((/** @type {any} */ sc) => ({ obligation: sc.obligation,
    at: sc.operations.map((/** @type {any} */ op) => ({ id: op.id, at: op.at.map((/** @type {any} */ a) => {
      const r = resolve(sources, a);
      if (!r.resolved) { errors.push(r.why); return null; }
      const steps = sources[a.circuit].steps.filter((/** @type {any} */ st) => r.steps.includes(st.name));
      return { ...a, content: sha256(canonical(steps)) };
    }) })) }));
  if (sha256(canonical(binding)) !== doc.digests.binding) errors.push('BINDING_MISMATCH');
  const steps = Object.values(sources).reduce((n, s) => n + s.steps.length, 0);
  if (steps !== doc.coverage.steps) errors.push('STEP_COUNT_MISMATCH');
  return errors;
}

/** Only the exact revision on screen can keep the three documents. Write the
 * two accompanying records first. The document is the final project edit.
 * @param {any} output @param {any} revision @param {Map<string,any>} contracts */
export function proposalEdits(output, revision, contracts) {
  const { project, digest, sources } = revision;
  if (!output || scenarioRevision(sources) !== digest || output.project !== project || output.revision !== digest) return null;
  const schema = contracts.get('frontend/contracts/propose-project-scenarios-result.schema.json');
  const errors = problems(inlined(schema, contracts.values()), output);
  if (errors.length) throw Error(errors.slice(0, 3).join(', '));
  const { document, resolution, inference } = output;
  if (resolution.project !== project || inference.project !== project ||
      [document, resolution, inference].some(x => x.revision !== digest) ||
      resolution.rules !== document.proposed.rules || document.proposed.command !== output.command ||
      resolution.answers.some((/** @type {any} */ a) => a.facts.revision !== digest) ||
      inference.inferences.some((/** @type {any} */ i) => i.revision !== digest)) return null;
  const broken = checkBindings(document, sources);
  if (broken.length) throw Error(broken.join(', '));
  if (document.coverage.unassigned || document.unassigned.length || document.coverage.steps !== document.coverage.claimed ||
      !document.scenarios.length || !document.coverage.steps) throw Error('INCOMPLETE_TRANSFORMATION');
  return Object.entries({ 'scenarios/resolution.json': resolution, 'scenarios/inference.json': inference, [SCENARIOS]: document })
    .map(([file, data]) => ({ file, text: JSON.stringify(data, null, 1) + '\n' }));
}

/** Convert selected ranges to component-source.v1 only after checking the
 * imported bytes. A working edit may still show its baseline in the diff.
 * @param {any} D @param {any} world @param {string} scenario @param {string} component @param {any[]} spans */
export function componentSourceOf(D, world, scenario, component, spans) {
  const files = D.project.from.files;
  const ranges = spans.flatMap(x => {
    const file = files.find((/** @type {any} */ f) => f.path === x.path);
    const origin = file?.origin ?? { ...D.project.from, path: x.path };
    const text = D.code[x.path], [from, to] = x.lines, first = origin.first ?? 1;
    if (!x.held || !file || typeof text !== 'string' || sha256(text) !== file.bytes ||
        !/^[a-f0-9]{40}$/.test(origin.commit) || x.commit !== origin.commit || x.repo !== origin.repo ||
        x.file !== origin.path || from < first || from > to || to >= first + text.split('\n').length) return [];
    const { repo, commit, path } = origin;
    const link = fill(D.project.from.link, { repo, commit, path, from, to });
    if (link !== x.link) return [];
    return [{ operation: x.operation, repository: repo, commit, path, from, to, link }];
  });
  return { contract: 'component-source.v1', scenario, component, revision: world.id, sej: world.digest, ranges,
    ...(ranges.length ? {} : { unavailable: D.review.words.unavailable }) };
}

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
