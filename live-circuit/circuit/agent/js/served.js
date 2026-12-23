// @ts-check
/**
 * What Project code is served, and what a served press sends and takes back. Pure: the page hands it what it read, and nothing here reads,
 * admits or draws anything.
 *
 *   - Served: a need of data/resolution/needs.json is served when every consumer in its `by` is. The experience contract kinds each consumer:
 *     a capability or the agent is served while the active host catalogue lists its id; a module is the page's own code, which serves it; the
 *     platform's own runtime only where the page really runs it. Anything else (a model, reached only through the agent's turn, or an id no
 *     consumer contract names, a command still to be declared) is served only while the active catalogue lists it. An unread catalogue lists
 *     nothing. Verified is a separate claim, drawn from evidence, never from this.
 *   - Sent: a served press of a catalogue consumer sends what its provider row in the scene's feature takes: the scene's request where the row
 *     takes it, else the one document it takes, each held to its flow contract (frontend/contracts/flow/) before it is sent.
 *   - Taken back: the answer is held to a contract the consumer produces; a refusal names its code and is never a pass.
 *   - Folded: the capability's answer is the outcome and the page's own rule its prediction. Where they agree the prediction stands as the
 *     outcome; where they differ, nothing the page predicted is taken, and both are shown apart.
 *
 *   servedOf({ needs, experience, active, runs }) → { served, missing } · catalogued(experience, need, active) → ids
 *   rowOf(experience, scene, id) · requestOf(experience, scene, id, docs) · producedOf(experience, id, docs) · answerHeld(experience, id, run)
 *   foldAnswer(s, x, record) · mismatchOf(words, glyphs, record)
 */
import { contracts } from './data.js';
import { problems, inlined } from '../../contract-check.js';
import { sha256, canonical } from '../../sej/js/declaration.js';

/** Each consumer's kind, by its id, as the experience contract declares it. @param {any} experience @returns {Map<string, string>} */
const kindsOf = (experience) => new Map(experience.consumers.map((/** @type {any} */ c) => [c.id, c.kind]));

/**
 * Whether one consumer is served. @param {string | undefined} kind @param {string} id @param {Set<string> | null} active the ids the active
 * catalogue lists, or null while it is unread @param {Set<string>} runs the platform's consumers the page really runs
 */
function servedBy(kind, id, active, runs) {
  if (kind === 'module') return true;
  if (kind === 'platform') return runs.has(id);
  return !!active?.has(id);
}

/**
 * Every need, served or not, and for each one not served the ids of its consumers still missing. A need nothing meets is never served.
 * @param {{ needs: any[], experience: any, active: Set<string> | null, runs?: Set<string> }} o
 * @returns {{ served: string[], missing: Record<string, string[]> }}
 */
export function servedOf({ needs, experience, active, runs = new Set() }) {
  const kinds = kindsOf(experience), served = /** @type {string[]} */ ([]), missing = /** @type {Record<string, string[]>} */ ({});
  for (const n of needs) {
    const lacks = n.by.filter((/** @type {string} */ id) => !servedBy(kinds.get(id), id, active, runs));
    if (n.by.length && !lacks.length) served.push(n.id); else missing[n.id] = lacks;
  }
  return { served, missing };
}

/**
 * The consumers of a need whose run the page admits through the catalogue: each capability or agent, and each id no consumer contract kinds,
 * where the active catalogue lists it. A module or the platform the page serves itself; a model is reached only through the agent's turn.
 * @param {any} experience @param {any} need @param {Set<string> | null} active
 */
export function catalogued(experience, need, active) {
  const kinds = kindsOf(experience);
  return need.by.filter((/** @type {string} */ id) => { const k = kinds.get(id); return k === 'capability' || k === 'agent' || (k === undefined && !!active?.has(id)); });
}

/** A flow contract, with the contracts it names drawn in. @param {string} id */
const flowOf = (id) => { const c = contracts.get(`frontend/contracts/flow/${id}.schema.json`); return c ? inlined(c, contracts.values()) : null; };
/** Whether a value holds to a flow contract. @param {any} schema @param {any} v */
const holds = (schema, v) => !!schema && v != null && !problems(schema, v).length;

/**
 * The provider row that names a consumer: in the scene's own feature where it has one, else in the first feature that does.
 * @param {any} experience @param {string | null} scene @param {string} id @returns {{ feature: any, row: any } | null}
 */
export function rowOf(experience, scene, id) {
  const all = experience.features.map((/** @type {any} */ f) => ({ scene: f.scene, feature: f.feature, row: f.feature.providers.find((/** @type {any} */ p) => p.id === id) })).filter((/** @type {any} */ x) => x.row);
  const x = all.find((/** @type {any} */ y) => y.scene === scene) ?? all[0];
  return x ? { feature: x.feature, row: x.row } : null;
}

/**
 * What a served press of a catalogue consumer sends: the scene's request where its row takes it, else the one document its row takes, found
 * among the documents the page holds as the first that holds to that document's flow contract. Where no row names it, it says so; where the
 * row takes several documents and not the scene's request, or the page holds none that holds, it names what it takes.
 * @param {any} experience @param {string | null} scene @param {string} id @param {any[]} docs the documents the page holds at the press
 * @returns {{ contract: string, request: any } | { code: string, lacks: string[] }}
 */
export function requestOf(experience, scene, id, docs) {
  const at = rowOf(experience, scene, id);
  if (!at) return { code: 'REQUEST_UNDECLARED', lacks: [id] };
  const { feature, row } = at, own = feature.input.contract;
  const contract = row.takes.includes(own) ? own : row.takes.length === 1 ? row.takes[0] : null;
  if (!contract) return { code: 'REQUEST_UNWRITTEN', lacks: row.takes };
  const schema = flowOf(contract);
  if (!schema) return { code: 'REQUEST_UNDECLARED', lacks: [contract] };
  const request = docs.find((d) => holds(schema, d));
  return request === undefined ? { code: 'REQUEST_UNWRITTEN', lacks: [contract] } : { contract, request };
}

/**
 * What the page's own rule predicts a consumer answers: the first document it holds that holds to a contract the consumer produces.
 * @param {any} experience @param {string} id @param {any[]} docs the documents the page holds after its rule ran the press
 * @returns {{ contract: string, value: any } | null}
 */
export function producedOf(experience, id, docs) {
  const c = experience.consumers.find((/** @type {any} */ x) => x.id === id);
  for (const contract of c?.produces ?? []) {
    const schema = flowOf(contract), value = docs.find((d) => holds(schema, d));
    if (value !== undefined) return { contract, value };
  }
  return null;
}

/**
 * A run's answer, held to a contract its consumer produces. A refusal, a run with no output, or an output that holds to none of them throws
 * its code: never a pass. @param {any} experience @param {string} id @param {any} run what the run answered ({ runId, output, code })
 * @returns {{ contract: string, value: any }}
 */
export function answerHeld(experience, id, run) {
  const out = run?.output;
  if (!run?.runId || out == null) throw Error(run?.code ?? out?.code ?? 'NOT_ANSWERED');
  const c = experience.consumers.find((/** @type {any} */ x) => x.id === id);
  for (const contract of c?.produces ?? []) if (holds(flowOf(contract), out)) return { contract, value: out };
  throw Error(out?.code ?? 'WRONG_ANSWER');
}

/**
 * The state after a served press of a catalogue consumer, from its answer: the page's prediction where the answer is what it predicted, else
 * the state before the press, with the answer and the prediction shown apart. Every answer is kept with the need, the consumer, the
 * contract and both digests. @param {any} s the state before the press @param {any} x the page's rule's state after it
 * @param {{ need: string, by: string, answer: { contract: string, value: any }, predicted: { contract: string, value: any } | null }} r
 * @param {(r: any) => any} [said] the turn that shows a mismatch
 */
export function foldAnswer(s, x, r, said = () => null) {
  const agrees = !!r.predicted && r.predicted.contract === r.answer.contract && canonical(r.predicted.value) === canonical(r.answer.value);
  const kept = { need: r.need, by: r.by, contract: r.answer.contract, answer: sha256(canonical(r.answer.value)),
    predicted: r.predicted ? sha256(canonical(r.predicted.value)) : null, agrees };
  if (agrees) return { ...x, answers: [...(x.answers ?? []), kept] };
  const turn = said(r);
  return { ...s, dock: true, quiet: false, answers: [...(s.answers ?? []), kept], said: [...s.said, ...(turn ? [turn] : [])] };
}

/**
 * What the agent shows where a capability's answer isn't what the page predicted: the answer, as observed, beside the prediction, as
 * expected, each by its contract. @param {{ expected: string, observed: string }} words @param {{ agent: string, proposal: string }} glyphs
 * @param {{ by: string, answer: { contract: string, value: any }, predicted: { contract: string, value: any } | null }} r
 */
export const mismatchOf = (words, glyphs, r) => ({ glyph: glyphs.agent, says: `${words.observed} · ${words.expected}`, evidence: [
  { glyph: glyphs.proposal, label: words.observed, from: `${r.by} · ${r.answer.contract}`, value: r.answer.value },
  { glyph: glyphs.proposal, label: words.expected, from: r.predicted?.contract ?? r.by, value: r.predicted?.value ?? null },
] });
