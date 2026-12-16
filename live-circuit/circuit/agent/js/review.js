// @ts-check
// The inspection is a projection of the writing that readConversion opened.
// Older traces have line numbers only. Never derive columns by parsing the file.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { packOf, unpackOf } from './kept.js';
import { problems } from '../../contract-check.js';
import { contracts } from './data.js';
import { coherentInterpretation } from './inspect.js';
import { validateDecomposition } from './decompose.js';

/** @param {any} W @param {any} [evidence] */
export function reviewData(W, evidence) {
  const inspections = Object.create(null);
  for (const B of Object.values(evidence?.inspections ?? {})) {
    inspections[B.id] = { ...B, records: evidence.records, key: B.original.full + B.writing.digest, exact: true };
  }
  return {
    // Replay retains its cases and phrasing. Source controls and circuit
    // navigation always come from the installed inspection contract.
    inspect: evidence?.inspect ? { ...evidence.inspect, decompose: { ...evidence.inspect.decompose, childRow: W.frontendInspect.decompose.childRow }, source: W.frontendInspect.source,
      circuit: W.frontendInspect.circuit, known: W.frontendInspect.known } : W.frontendInspect,
    reader: W.frontendReader, coherence: W.frontendCoherence, inspections,
    decompositions: evidence?.decompositions ?? Object.create(null),
    meaning: evidence?.meaning ?? { words: W.frontendInspect.meaning, inspections: Object.create(null), captions: {} },
  };
}

/** @param {any} doc */
export function inspectionBasis(doc) {
  return sha256(canonical({ original: doc.digest, sources: doc.sources, trace: doc.trace, run: doc.run,
    reader: doc.revision, reading: doc.sourceReading ?? null, circuits: doc.circuits ?? null }));
}

/** @param {any} D @param {string} listing @param {any} doc */
export function openWriting(D, listing, doc) {
  if (!['opened','kept'].includes(doc?.kept?.state) || doc.stale || !doc.order?.length || doc.digest !== sha256(doc.code) ||
      doc.path !== D.inventory.files.find((/** @type {any} */ f) => f.id === listing)?.path)
    throw Error('INSPECTION_WRITING_UNAVAILABLE');
  const key = inspectionBasis(doc);
  if (D.inspections[listing]?.key === key && D.inspections[listing].review === doc.inspection) return D.inspections[listing];
  const lines = doc.code.replace(/\n$/, '').split('\n');
  const range = (/** @type {any} */ span) => Array.isArray(span) && span.length === 2 && span.every(Number.isInteger)
    && span[0] >= 0 && span[0] < span[1] && span[1] <= doc.code.length;
  const credits = /** @type {any} */ (Object.create(null));
  const reading = doc.sourceReading;
  const exact = reading?.digest === doc.digest && ['tokens','nodes','heads','arms','exits'].every(k =>
    Array.isArray(reading[k]) && reading[k].every((/** @type {any} */ n) => range([n.s, n.e]) ||
      (k === 'tokens' && n.k === 'template' && n.s === n.e && Number.isInteger(n.s) && n.s >= 0 && n.e <= doc.code.length))) &&
    doc.order.every((/** @type {string} */ id) => range(doc.circuits?.find((/** @type {any} */ x) => x.id === id)?.span)
      && doc.trace[id]?.every((/** @type {any} */ t) => range(t.span) && (!t.recv || range(t.recv)) && (!t.args || t.args.every(range))));
  const ports = new Map(Object.values(doc.ports ?? {}).map((/** @type {any} */ p) => [p.source, p.says]));
  const circuits = doc.order.map((/** @type {string} */ id) => {
    const source = doc.sources[id];
    if (source?.id !== id || !Array.isArray(source.steps)) throw Error('INSPECTION_SOURCE_INVALID');
    const trace = (doc.trace?.[id] ?? []).filter((/** @type {any} */ t) => Number.isInteger(t.line) &&
      t.line > 0 && t.line <= lines.length && source.steps.some((/** @type {any} */ s) => s.name === t.at));
    for (const t of trace) (credits[t.line] ??= {})[id] = (credits[t.line][id] ?? 0) + 1;
    const meta = exact ? doc.circuits.find((/** @type {any} */ x) => x.id === id) : {};
    return { ...meta, id, source, trace, port: ports.get(id), line: trace[0]?.line ?? 1, says: meta.says ?? source.intent ?? id };
  });
  const id = doc.inspection?.basis === key && doc.inspection.id || listing, writing = { digest: sha256(canonical(doc.sources)),
    reader: { run: doc.run ?? '', rules: doc.revision }, state: doc.holes?.length || doc.unresolved?.length ? 'partial' : 'converted' };
  const record = {
    code: doc.code, circuits, credits, writing,
    original: { path: doc.path, full: doc.digest, bytes: doc.bytes, lines: lines.length },
    reading: { ...(exact ? reading : { tokens: [], nodes: [], arms: [], heads: [], exits: [] }), lines: [1, lines.length] },
    inspect: { circuit: doc.order[0] }, written: { saved: {} },
  };
  const B = { id, key, review: doc.inspection, listing, file: doc.path, exact, ...record, records: { '||': record },
    pairs: [], cases: [], helpers: [], evidence: { differs: [], unobserved: [] } };
  delete D.decompositions[id];
  delete D.meaning.inspections[id];
  const review = doc.inspection;
  if (review?.basis === key) {
    if (exact && review.decomposition && review.decomposition.inspection === id &&
        !problems(contracts.get('frontend/contracts/decomposition.schema.json'), review.decomposition).length) {
      validateDecomposition(B, review.decomposition);
      D.decompositions[id] = review.decomposition;
    }
    if (review.meaning && !problems(contracts.get('frontend/contracts/meaning.schema.json'), review.meaning).length) {
      const proposed = review.meaning.inspections[id];
      if (proposed && doc.order.every((/** @type {string} */ cid) => coherentInterpretation(D, doc, cid, proposed.circuits[cid])))
        D.meaning.inspections[id] = proposed;
    }
  }
  D.inspections[id] = B;
  return B;
}

/** Keep only the review alongside the original, unmodified writing. Re-read the
 * caller's copy on both sides of the write, including the previous decisions.
 * @param {any} doc @param {any} B @param {any} X @param {Function} call
 */
export async function keepReview(doc, B, X, call) {
  const { path, kept, ...expected } = doc;
  const read = async () => {
    const { status, body } = await call('/workspace/sej-conversions?' + new URLSearchParams({ path }));
    if (status !== 200 || body?.contractId !== 'sej-conversion.v1' || body.path !== path || !body.kept)
      throw Error('REVIEW_READ_UNAVAILABLE');
    return unpackOf(body.kept, path);
  };
  const saved = await read();
  // readConversion derives this display hint from the active rules. Older
  // records lack it. Compare and preserve every field actually stored.
  if (!Object.hasOwn(saved, 'requirement')) delete expected.requirement;
  const previous = await packOf({ path, ...expected });
  if (canonical(saved) !== canonical(await unpackOf(previous, path))) throw Error('STALE_INSPECTION');
  const inspectionReview = { basis: B.key, store: X.store, decisions: X.decisions };
  const next = { ...saved, inspectionReview };
  const { content } = await packOf(next);
  const result = await call('/workspace/sej-conversions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path, content }) });
  if (result.status !== 200 || result.body?.contractId !== 'sej-conversion-kept.v1' || result.body.path !== path ||
      canonical(await read()) !== canonical(next)) throw Error('REVIEW_NOT_CONFIRMED');
  return { ...doc, inspectionReview };
}
