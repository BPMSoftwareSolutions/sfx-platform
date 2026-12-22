// @ts-check
// A fixture supplies observed external inputs. The assembly owns the calls between
// chips and the shared SEJ runner executes them, including repeated visits.
// The immutable recordings are never relabelled as new project executions.
import { sha256 } from '../../sej/js/declaration.js';

/** @param {any} D @param {string} id */
function recording(D, id) {
  return D.output.records.find((/** @type {any} */ r) => r.run === id);
}

/** @param {any} D @param {string} id */
export function inputsOf(D, id) {
  const r = recording(D, id);
  return { request: r.input[D.assembly.runs.suite.request.field], state: id,
    answer: r.file && r.file.text !== r.payload ? r.file.text : '' };
}

/**
 * Materialise the fixture in memory. The state supplies the captured application
 * input. Compare the external answer with the bytes actually sent to the writer.
 * A refused capture has no file operations. The case's expectation is independent.
 * @param {any} D @param {any} R @param {any} s @param {string} id @param {any} values
 * @param {number} version @param {(s:any,sc:any,c:string,visit:any)=>any} execute
 */
export function runCopy(D, R, s, id, values, version, execute) {
  const spec = D.assembly.runs.suite, field = spec.request;
  const original = inputsOf(D, id), base = R.trace(s, id);
  const fixture = D.obligations.cases.find((/** @type {any} */ c) => c.id === id);
  const expected = base.visits[0].variant.label;
  const copy = { id, version, values, original, expected, label: fixture.label,
    dirty: JSON.stringify(values) !== JSON.stringify(original) };
  if (!new RegExp(field.pattern).test(values.request)) return { ...copy, invalid: field.label, message: field.error };
  const state = spec.cases.find((/** @type {any} */ c) => c.id === values.state);
  const source = recording(D, state.id);
  const sent = source.payload, received = values.answer || sent;
  const branch = sent == null ? state.id : sent === received ? state.onMatch : state.onDifference;
  const path = R.trace(s, branch);
  if (!path?.holds || path.revision !== source.revision || base.revision !== source.revision ||
      path.visits[0].sc.id !== source.circuit || base.visits[0].sc.id !== source.circuit) throw Error('Unbound fixture input');
  const input = { ...source.input, [field.field]: values.request, fixture: id, values };
  const inputDigest = sha256(JSON.stringify(input));
  const run = `trial-${version}-${inputDigest.slice(7,15)}`;
  const visits = path.visits.map((/** @type {any} */ v) => ({
    ...v, id: run + '-' + v.id, parent: v.parent && run + '-' + v.parent,
    ...(v.via === spec.write ? { digest: sha256(sent) } : {}),
    ...(v.via === spec.read ? { digest: sha256(received) } : {})
  }));
  const trace = { ...path, visits, capture: R.trace(s, state.id).capture };
  const root = visits[0];
  const file = sent == null ? null : {
    path: field.path.replace('{value}', values.request.replaceAll(' ', field.separator)),
    visit: visits.find((/** @type {any} */ v) => v.via === spec.read).id, text: received, digest: sha256(received)
  };
  const record = { run, revision: source.revision, circuit: source.circuit, root: root.id, input, inputDigest,
    kind: source.kind, ui: source.ui, ...(file ? { file, payload: sent } : {}),
    ...(file && sent === received ? { reopened: source.reopened ?? source.ui } : {}) };
  // Children return into the declared operation of their parent. Keep the answer
  // of each visit separately even when two calls go to the same provider.
  const trial = { ...copy, record, trace, branch };
  const stateForRun = { ...s, trial, run: id };
  for (const visit of [...visits].reverse()) {
    const result = execute(stateForRun, visit.sc, id, visit);
    if (result.caught || !result.outcome || result.outcome !== visit.variant.outcome) throw Error('Fixture failed at ' + visit.id);
    visit.returned = result.outcome;
    visit.kernel = result.kernel;
    visit.operations = result.steps.filter((/** @type {any} */ step) => !step.skipped && step.calls?.length).map((/** @type {any} */ step) => step.name);
    for (const child of visits.filter((/** @type {any} */ v) => v.parent === visit.id)) {
      if (!visit.operations.includes(child.via)) throw Error('Unexpected call ' + child.via);
    }
  }
  const signature = (/** @type {any} */ tr) => JSON.stringify(tr.visits.map((/** @type {any} */ v) => [v.sc.id, v.via, v.result, v.digest, v.rows]));
  const matches = signature(trace) === signature(base);
  const observed = root.variant.label;
  return { ...trial, matches, observed, verdict: matches ? spec.words.match : spec.words.different,
    record: { ...record, outcome: root.result, trace: sha256(JSON.stringify(visits)) } };
}

/** A timeline of the actual application input frames, reached calls and final
 * return. Never animate a provider the fixture did not reach.
 * @param {any} D @param {any} trial */
export function eventsOf(D, trial) {
  const spec = D.assembly.runs.suite;
  const frames = recording(D, trial.values.state).motion ?? [];
  return [
    ...frames.map((/** @type {any} */ frame) => ({ frame, ms: spec.frameMs, count: 0, label: spec.words.setup })),
    ...trial.trace.visits.map((/** @type {any} */ v, /** @type {number} */ i) => ({
      frame: trial.record.ui, ms: spec.visitMs, count: i + 1, label: [v.via ?? v.sc.id, v.kernel].join(' · '),
    })),
    { frame: trial.record.reopened ?? trial.record.ui, ms: spec.visitMs * 2, count: trial.trace.visits.length, label: trial.observed, complete: true }
  ];
}
