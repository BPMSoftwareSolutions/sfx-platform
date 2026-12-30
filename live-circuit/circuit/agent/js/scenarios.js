// @ts-check
/**
 * A project's scenarios document (project-scenarios.v1, frontend/contracts/flow/project-scenarios.v1.schema.json; docs/frontend-kernel/
 * project-scenarios.md), read against a revision. The document is kept beside the draft as a project edit (scenarios/scenarios.json), like
 * a drawing, and never enters its reading or digest.
 *
 * Every bound range is found by its content alone: the run of its count of steps whose digest is its content. It holds in the circuit it
 * names; where that circuit no longer holds it, it is followed to the one other circuit that does (moved, from → to); found nowhere, or in
 * more than one circuit, it doesn't hold, and its operation is stale. No step's or function's name or position finds a range: the steps
 * found only label it. On the revision a document names, a range that doesn't hold where the document says is a claim the revision refutes,
 * and the document is refused, never drawn. Pure: it reads what the page holds and admits nothing. Its findings are the contract's own
 * words and the ids they name.
 *
 *   SCENARIOS · readScenarios(files, revision, schema) · rangeFound(sources, range) · proposalRequestOf(o) · proposalEdits(output, revision, contracts)
 *   scenarioRevision(sources) · scenarioCircuit(sc, obligations, project, X) · componentSourceOf(D, scenario, component, spans, stands)
 */
import { problems, inlined } from '../../contract-check.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { fill } from '../../sej/js/model.js';

/** Where a project keeps its scenarios, among its files. */
export const SCENARIOS = 'scenarios/scenarios.json';

/** The run of a range's count of steps in a circuit whose digest is its content, with where it starts; null where none is. @param {any} src @param {any} a */
function runIn(src, a) {
  if (!src || !Number.isInteger(a.steps) || a.steps < 1) return null;
  for (let i = 0; i + a.steps <= src.steps.length; i++) {
    const run = src.steps.slice(i, i + a.steps);
    if (sha256(canonical(run)) === a.content) return { run, index: i };
  }
  return null;
}

/**
 * A bound range ({ circuit, content, steps }) found in a revision's sources by its content: it holds where its circuit holds it, or moved
 * where exactly one other circuit does; else it doesn't hold, and where several hold it they are named. What was found is labelled by its
 * first and last steps and whether it is its circuit's whole, never found by them.
 * @param {Record<string, any>} sources @param {any} a
 */
export function rangeFound(sources, a) {
  const label = (/** @type {string} */ circuit, /** @type {{ run: any[], index: number }} */ f) => ({ circuit, index: f.index, run: f.run,
    first: f.run[0].name, last: f.run.at(-1).name, whole: f.run.length === sources[circuit].steps.length });
  const here = runIn(sources[a.circuit], a);
  if (here) return { ...a, holds: true, found: label(a.circuit, here) };
  const there = Object.keys(sources).filter((id) => id !== a.circuit).flatMap((id) => { const f = runIn(sources[id], a); return f ? [label(id, f)] : []; });
  if (there.length === 1) return { ...a, holds: true, moved: { from: a.circuit, to: there[0].circuit }, found: there[0] };
  return { ...a, holds: false, ...(there.length > 1 ? { ambiguous: there.map((x) => x.circuit) } : {}) };
}

/** Ids used twice among a list, each named with what it is. @param {string[]} ids @param {string} what */
const twice = (ids, what) => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].map((id) => `${what} ${id} is named twice`);

/** The binding digest of a document: each scenario's operations and the ranges they are bound to, by content. @param {any} doc */
const bindingOf = (doc) => sha256(canonical(doc.scenarios.map((/** @type {any} */ x) => ({ obligation: x.obligation,
  at: x.operations.map((/** @type {any} */ o) => ({ id: o.id, at: o.at })) }))));

/**
 * What a document claims against a revision's sources, read by content: each operation's ranges found, the stale ones, the steps every
 * found range claims (each once) and the coverage, and on the revision the document names, every claim the revision refutes.
 * @param {any} doc @param {Record<string, any>} sources @param {boolean} same
 */
function readAgainst(doc, sources, same) {
  const refused = [];
  const scenarios = doc.scenarios.map((/** @type {any} */ sc) => ({ ...sc, operations: sc.operations.map((/** @type {any} */ op) => {
    const at = op.at.map((/** @type {any} */ a) => rangeFound(sources, a));
    return { ...op, at, holds: at.every((/** @type {any} */ a) => a.holds) };
  }) }));
  const stale = scenarios.flatMap((/** @type {any} */ sc) => sc.operations.flatMap((/** @type {any} */ op) => op.at.filter((/** @type {any} */ a) => !a.holds)
    .map((/** @type {any} */ a) => ({ scenario: sc.id, operation: op.id, circuit: a.circuit }))));
  const claimed = new Set();
  for (const sc of scenarios) for (const op of sc.operations) for (const a of op.at) if (a.found) a.found.run.forEach((/** @type {any} */ _, /** @type {number} */ k) => claimed.add(`${a.found.circuit}#${a.found.index + k}`));
  const steps = Object.values(sources).reduce((n, s) => n + s.steps.length, 0);
  // On another revision, what the ranges found there claim; on the one the document names, its own count, once the revision bears it out.
  const coverage = same ? doc.coverage : { steps, claimed: claimed.size, unassigned: steps - claimed.size };
  if (same) {
    // On the revision it names, every range stands where the document says, but in an operation it marks broken, and its digests and
    // counts are the revision's: every step counted once, and none its ranges claim left out of what it claims.
    for (const sc of scenarios) for (const op of sc.operations) for (const a of op.at) {
      if (!a.holds && !op.broken) refused.push(`${sc.id}: operation ${op.id}: ${a.circuit} doesn't hold its range`);
      else if (a.moved) refused.push(`${sc.id}: operation ${op.id}: ${a.circuit}'s range stands in ${a.moved.to}`);
    }
    if (bindingOf(doc) !== doc.digests.binding) refused.push('BINDING_MISMATCH');
    if (doc.coverage.steps !== steps || doc.coverage.claimed + doc.coverage.unassigned !== steps || claimed.size > doc.coverage.claimed) refused.push('STEP_COUNT_MISMATCH');
  }
  return { scenarios, stale, coverage, refused };
}

/**
 * The scenarios a project keeps, read against a revision ({ sources }): absent where it keeps none; refused, with why, where the document
 * breaks its contract (schema: project-scenarios.v1, inlined) or claims what the revision it names doesn't hold; else each scenario with
 * its operations' ranges found by content, what is stale where it was kept for another revision, and the coverage.
 * @param {Record<string, string>} files @param {{ sources: Record<string, any> }} revision @param {any} schema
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
    refused.push(...twice(sc.operations.map((/** @type {any} */ o) => o.id), `${sc.id}: operation`), ...twice(sc.outcomes.map((/** @type {any} */ o) => o.id), `${sc.id}: outcome`));
    const variants = new Set(sc.outcomes.map((/** @type {any} */ o) => o.id));
    for (const f of sc.fixtures) if (!variants.has(f.expect)) refused.push(`${sc.id}: case ${f.case} expects ${f.expect}, an outcome it doesn't declare`);
  }
  const same = doc.revision === scenarioRevision(revision.sources);
  const read = readAgainst(doc, revision.sources, same);
  refused.push(...read.refused);
  if (refused.length) return { refused };
  return { doc, same, scenarios: read.scenarios, stale: read.stale, coverage: read.coverage };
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

/** A revision's digest, as a scenarios document names the revision it was written for. @param {any} sources */
export const scenarioRevision = sources => sha256(canonical(sources));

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
  const broken = readAgainst(document, sources, true).refused;
  if (broken.length) throw Error(broken.join(', '));
  if (document.coverage.unassigned || document.unassigned.length || document.coverage.steps !== document.coverage.claimed ||
      !document.scenarios.length || !document.coverage.steps) throw Error('INCOMPLETE_TRANSFORMATION');
  return Object.entries({ 'scenarios/resolution.json': resolution, 'scenarios/inference.json': inference, [SCENARIOS]: document })
    .map(([file, data]) => ({ file, text: JSON.stringify(data, null, 1) + '\n' }));
}

/**
 * A scenario's SEJ, written by rule from its obligation's declaration and the project's binding: its input the spec's fields, one step for
 * each operation (realized over the ranges it is bound to by the page kernel's host provider, by the capability it calls, or by the adapter
 * that discharges it, under the guard the binding declares), the probe after the Event that reports what it did, and one outcome for each
 * variant, selected by the change the probe answers. Nothing reads an operation's position. Written the same way for every obligation;
 * never by hand. @param {any} sc a scenario of the document @param {any[]} obligations @param {string} project @param {any} X the ruleset's words for a scenario
 */
export function scenarioCircuit(sc, obligations, project, X) {
  const declared = (/** @type {string} */ id) => obligations.find((/** @type {any} */ o) => o.id === id);
  const d = declared(sc.obligation), b = d?.bindings.find((/** @type {any} */ x) => x.project === project) ?? null;
  const opOf = (/** @type {string} */ id) => b?.operations.find((/** @type {any} */ o) => o.id === id) ?? {};
  const providerOf = (/** @type {any} */ o) => (o.invokes ? declared(o.invokes)?.intent.scenario ?? o.invokes : o.adapter ?? X.provider);
  const lit = (/** @type {any} */ v) => ({ op: 'literal', value: v });
  return {
    id: sc.id, intent: sc.event.responsibility,
    given: sc.input.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, schema: { type: f.type, description: f.says } })),
    steps: [
      ...sc.operations.map((/** @type {any} */ op) => {
        const o = opOf(op.id), where = o.invokes ? { invokes: lit(o.invokes) } : o.adapter ? { adapter: lit(o.adapter) } : { at: lit(op.at) };
        return { name: op.id, provider: providerOf(o), expression: { op: 'object', fields: { operation: op.label, ...where } }, ...(o.when ? { when: { op: 'equals', left: { op: 'path', path: `${o.when.op}.${X.change}` }, right: o.when.change } } : {}) };
      }),
      { name: X.observe, provider: d.evidence.probe, expression: { op: 'object', fields: { after: lit(sc.operations.map((/** @type {any} */ o) => o.id)) } } },
      { name: X.answer, expression: { op: 'object', fields: { change: { op: 'path', path: `${X.observe}.${X.change}` } } } },
    ],
    outcomes: d.contracts.variants.map((/** @type {any} */ v) => ({ id: v.outcome, classification: X.classes[v.classification], when: { op: 'equals', left: { op: 'path', path: `${X.answer}.${X.change}` }, right: v.change } })),
  };
}

/** The kinds of part component-source.v1 names, by the prefix the circuit gives a part. */
const KINDS = { given: 'input', field: 'input', operation: 'operation', provider: 'provider', then: 'outcome', variant: 'outcome' };

/**
 * The selected part's component-source.v1 (frontend/contracts/flow/component-source.v1.schema.json): the part, where it stands (its revision
 * and its SEJ, by digest), joined to each of its contributing spans, in the order the circuit runs them, each with the operation it serves,
 * the circuit it was read into (none for a file no circuit was drawn for), its repository, commit and file. A span whose bytes stand as the
 * import pinned them at its immutable commit names its exact lines, their content digest and the link the project's link template writes;
 * any other names why no verified range exists, in the source review's words, and no link is guessed. A span serving no operation, or at no
 * immutable commit, is left out. Null where the project names no commit to review at, the part no kind, or no span stands: no location is
 * invented for an unbound part.
 * @param {any} D @param {string} scenario @param {string} component the part as the circuit names it (operation:<id>, provider:<id>, …)
 * @param {any[]} spans as resolution-view.js spansOf reads them @param {{ revision: string, sej: string }} stands as resolution-view.js standsOf
 */
export function componentSourceOf(D, scenario, component, spans, stands) {
  const from = D.project.from, [prefix, ...rest] = component.split(':'), kind = KINDS[/** @type {keyof typeof KINDS} */ (prefix)];
  if (!kind || !from?.repo || !/^[a-f0-9]{40}$/.test(from.commit ?? '') || !stands) return null;
  const unavailable = D.review.words.unavailable;
  const out = spans.flatMap(x => {
    const file = from.files.find((/** @type {any} */ f) => f.path === x.path);
    const origin = file?.origin ?? { ...from, path: x.path };
    if (!x.serves || !/^[a-f0-9]{40}$/.test(origin.commit ?? '') || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(origin.repo ?? '')) return [];
    const at = { operation: x.serves, ...(x.circuit && x.circuit !== x.path ? { circuit: x.circuit } : {}), repository: origin.repo, commit: origin.commit, path: origin.path };
    const text = D.code[x.path], [a, b] = x.lines, first = origin.first ?? 1;
    if (!x.held || !file || typeof text !== 'string' || sha256(text) !== file.bytes || x.commit !== origin.commit || x.repo !== origin.repo ||
        x.file !== origin.path || a < first || a > b || b >= first + text.split('\n').length) return [{ ...at, unavailable }];
    const link = fill(from.link, { repo: origin.repo, commit: origin.commit, path: origin.path, from: a, to: b });
    if (link !== x.link) return [{ ...at, unavailable }];
    return [{ ...at, lines: [a, b], content: sha256(text.split('\n').slice(a - first, b - first + 1).join('\n')), link }];
  });
  if (!out.length) return null;
  return { contractId: 'component-source.v1', project: D.project.id, repository: from.repo, commit: from.commit, revision: stands.revision, sej: stands.sej,
    part: { scenario, kind, id: rest.join(':') || prefix }, spans: out };
}
