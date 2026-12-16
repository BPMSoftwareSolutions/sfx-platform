// @ts-check
// Only the explicit conversion calls this loop. No read, navigation, or
// drawing can ask for an interpretation. The writer alone owns the SEJ.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { questionFor, classifiedIn, holdsCredential } from '../../sej/js/ask-model.js';
import { problems } from '../../contract-check.js';
import { W, contracts } from './data.js';
import { conversationRounds, originalsOf, privateQuestion } from './frontend-loop.js';
import { inspectionBasis } from './review.js';
import { coherentInterpretation } from './inspect.js';

/** Give the model the writer's evidence, never example inputs, observations,
 * run payloads, literal operands, or code outside the writer's credited lines.
 * @param {any} doc @param {string} id */
function evidenceOf(doc, id) {
  const src = doc.sources[id], trace = doc.trace[id] ?? [];
  if (!src.steps.length || classifiedIn(src) || classifiedIn(trace)) return null;
  const original = originalsOf(doc.code, [], { [id]: trace })[id];
  if (!original.lines.length) return null;
  const names = new Set(src.steps.map((/** @type {any} */ st) => st.name));
  const steps = src.steps.map((/** @type {any} */ st) => {
    const reads = new Set();
    const walk = (/** @type {any} */ value) => {
      if (!value || typeof value !== 'object') return;
      if (value.op === 'path' && !value.from && typeof value.path === 'string') {
        const name = value.path.split('.')[0];
        if (names.has(name)) reads.add(name);
      }
      Object.values(value).forEach(walk);
    };
    walk(st);
    const forms = trace.filter((/** @type {any} */ t) => t.at === st.name)
      .map((/** @type {any} */ t) => ({ form: t.form, line: t.line, ...(t.span ? { span: t.span } : {}) }));
    return { name: st.name, forms, reads: [...reads], guarded: !!st.when, ...(st.runs ? { calls: st.runs } : {}) };
  });
  const callers = doc.order.filter((/** @type {string} */ other) => doc.sources[other].steps.some((/** @type {any} */ st) => st.runs === id));
  const given = { id, original: original.text, callers, steps };
  return privateQuestion(given, {}, { [id]: original }) || holdsCredential(JSON.stringify(given)) ? null : given;
}

/** The only output slots are text and boundaries between existing steps.
 * The harness supplies the digest, origin and keys for the kept document.
 * @param {any} D @param {any} doc @param {string} id @param {any} proposal */
function check(D, doc, id, proposal) {
  const source = doc.sources[id];
  if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal) ||
      Object.keys(proposal).some(k => !['title', 'purpose', 'steps', 'groups', 'requests'].includes(k)) ||
      classifiedIn(proposal) || holdsCredential(JSON.stringify(proposal))) return null;
  const entry = { ...proposal, basis: sha256(canonical(source)), origin: 'inferred' };
  const { $defs } = contracts.get('frontend/contracts/meaning.schema.json');
  if (problems({ ...$defs.interpretation, $defs }, entry).length) return null;
  const names = source.steps.map((/** @type {any} */ st) => st.name);
  const labels = Object.values(/** @type {Record<string, string[]>} */ (entry.steps)).map(([name]) => name.trim().toLowerCase());
  if (labels.length !== names.length || new Set(labels).size !== labels.length ||
      names.some((/** @type {string} */ n) => !Object.hasOwn(entry.steps, n)) ||
      Object.keys(entry.requests ?? {}).some(k => !source.steps.some((/** @type {any} */ st) => st.name === k && st.provider))) return null;
  return coherentInterpretation(D, doc, id, entry) ? entry : null;
}

/** A partial answer never becomes a file interpretation. Preserve the writing
 * and record the first missing result so a refusal cannot look like success.
 * @param {any} D @param {string} listing @param {any} doc @param {string} conversation
 * @param {Function} invoke @param {()=>boolean} current */
export async function inferMeaning(D, listing, doc, conversation, invoke, current) {
  const basis = inspectionBasis(doc), C = D.coherence;
  const runs = /** @type {any[]} */ ([]);
  const pending = (/** @type {string} */ reason, /** @type {string} */ circuit) =>
    ({ basis, id: listing, pending: { reason, circuit }, runs });
  if (sha256(doc.code) !== doc.digest || !doc.order.length || !conversation) return pending('unavailable', doc.order[0]);
  const circuits = /** @type {Record<string,any>} */ (Object.create(null));
  const ask = conversationRounds({ conversation, basis }, admission => invoke(admission, runs.length),
    record => runs.push(record), (given, selection, lineage) => questionFor(W.frontend.dock.round.capability, lineage, [
      { role: 'system', content: C.instruction },
      { role: 'user', content: JSON.stringify(given) },
    ], sha256(canonical(selection))));
  for (const id of doc.order) {
    const evidence = evidenceOf(doc, id);
    if (!evidence) return pending('withheld', id);
    for (let attempt = 0; attempt < C.attempts; attempt++) {
      if (!current()) return pending('cancelled', id);
      const failed = attempt ? C.retry : null;
      const reply = await ask({ evidence, operations: C.operations, decisions: C.decisions, failed });
      if (reply === undefined) return pending('unavailable', id);
      const checked = check(D, doc, id, reply);
      if (checked) { circuits[id] = checked; break; }
    }
    if (!circuits[id]) return pending('incomplete', id);
  }
  const meaning = { $schema: 'frontend/contracts/meaning.schema.json', words: W.frontendInspect.meaning,
    inspections: { [listing]: { circuits } }, captions: {} };
  if (problems(contracts.get(meaning.$schema), meaning).length) return pending('invalid', doc.order[0]);
  return { basis, id: listing, meaning, runs };
}
