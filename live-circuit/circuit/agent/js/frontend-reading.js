// @ts-check
// Consume only reading lines in the conversation the person opened. Never ask
// the reader to run, or use an activation fixture as a file's reading.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { problems } from '../../contract-check.js';

const hash = (/** @type {any} */ value) => sha256(canonical(value));

/** The catalogue pins the complete answer except for the optional source text.
 * That text is already pinned byte for byte by the file digest in the answer.
 * @param {any} record @param {string} run @param {any} need @param {any} manifest */
export function readingOf(record, run, need, manifest) {
  if (record?.runId !== run || record.status !== 'READ' || !record.output) return null;
  const { source, ...answer } = record.output;
  const f = need.fixtures.find((/** @type {any} */ item) => item.input.file === answer.file && item.input.revision == null);
  if (!f || answer.command !== f.observation.command || answer.status !== f.outcome || answer.code !== null
    || typeof source !== 'string' || sha256(source) !== f.input.digest || answer.reading?.digest !== f.input.digest
    || hash(answer) !== f.observation.expectedDigest) return null;
  const pins = manifest.sources.filter((/** @type {any} */ p) => 'circuit/' + p.file === answer.file);
  const writing = answer.written;
  const parity = writing && hash(writing.sources);
  if (writing && (!pins.length || pins.length !== Object.keys(writing.sources).length)) return null;
  if (pins.length && (!writing || pins.some((/** @type {any} */ p) =>
    p.original !== f.input.digest || p.parity !== parity || !Object.hasOwn(writing.sources, p.id)))) return null;
  return { ...answer, source };
}

/** One selected definition per page, opened by the digest on its reading line.
 * @param {any} doc @param {any} pin @param {any} need @param {Map<string,any>} contracts */
export function selectedRules(doc, pin, need, contracts) {
  const { authority, basis, canonical: expected } = need.addition;
  if (!doc || problems(contracts.get('contracts/declaration.schema.json'), doc).length
      || !doc.current || doc.kind !== 'AUTHORITY' || doc.namespace !== 'sidefx:authorities'
      || doc.id !== authority || doc.id !== pin.id || doc.digest !== pin.digest || doc.digest === basis.digest
      || doc.revision !== pin.revision || doc.revision !== doc.revisions
      || doc.revision !== basis.revision + 1 || doc.follows !== basis.digest
      || hash(doc.declaration) !== expected) return null;
  const rules = doc.declaration.semantics.frontend, { id, revision, digest } = doc;
  const key = 'frontend/contracts/mechanics.schema.json';
  const mechanics = { $schema: key, ...rules, parser: { ...rules.parser, authority: { id, revision, digest } } };
  return problems(contracts.get(key), mechanics).length ? null : mechanics;
}

/** Only the newest mapping cited for this consumer is eligible. A stale line, a
 * failed read or a different conversation cannot supply a fallback reading.
 * @param {any} conversation @param {any} need @param {any} manifest @param {Map<string,any>} contracts
 * @param {(as:string, id:string)=>Promise<any>} read */
export async function fromConversation(conversation, need, manifest, contracts, read) {
  const lines = conversation.turns.flatMap((/** @type {any} */ t) => t.lines).reverse()
    .filter((/** @type {any} */ l) => l.kind === 'reading' && l.run && l.object?.kind === 'authority' && l.object.id === need.addition.authority);
  const pin = lines[0]?.object;
  if (!pin) return {};
  if (!pin.digest) return { readFailed: true };
  const doc = await read('declaration', pin.digest);
  const mechanics = selectedRules(doc, pin, need, contracts);
  if (!mechanics) return { readFailed: true };
  /** @type {Record<string, any>} */
  const readings = {}, code = {}, traces = {}, writings = {};
  const runs = new Set(/** @type {string[]} */ (lines
    .filter((/** @type {any} */ l) => l.object.digest === pin.digest && l.object.revision === pin.revision)
    .map((/** @type {any} */ l) => l.run)));
  // The page paces the reads. Fold the results in conversation order even if
  // the requests finish out of order.
  const results = await Promise.all([...runs].map(async run => readingOf(await read('run', run), run, need, manifest)));
  const ids = [...runs];
  for (const [index, answer] of results.entries()) {
    if (!answer || Object.hasOwn(readings, answer.file)) continue;
    readings[answer.file] = answer.reading;
    code[answer.file] = answer.source;
    if (answer.written) {
      traces[answer.file] = answer.written.trace;
      writings[answer.file] = { run: ids[index], written: answer.written };
    }
  }
  return { mechanics, readings, code, traces, writings, readFailed: results.some(r => !r) };
}
