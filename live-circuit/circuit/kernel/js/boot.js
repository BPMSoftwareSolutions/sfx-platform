// @ts-check
// A pin identifies one writing and the file parity ran against. Checking a candidate on the
// bench grants no approval to change an importer.
import { canonical, sha256 } from '../../sej/js/declaration.js';

/** @param {any} manifest @param {any} written @param {any} parity @param {Record<string, any>} sources */
export function verifiedSources(manifest, written, parity, sources) {
  const { module, revision } = written;
  const boundary = sha256(canonical(written));
  const pins = manifest.sources.filter((/** @type {any} */ p) => p.module === module);
  const result = /** @type {Record<string, any>} */ ({});
  const ran = parity.revisions.find((/** @type {any} */ r) => r.n === revision.n && r.digest === revision.digest);
  if (parity.module !== module || !ran?.holds || !pins.length || pins.length !== written.sources.length) throw new Error(module);
  for (const id of written.sources) {
    const pin = pins.find((/** @type {any} */ p) => p.id === id), src = sources[id];
    if (!pin || Object.hasOwn(result, id) || pin.boundary !== boundary || pin.parity !== revision.digest ||
        pin.file !== parity.copy.path || pin.original !== parity.copy.digest ||
        src?.id !== id || sha256(canonical(src)) !== pin.digest) throw new Error(`${module}/${id}: digest`);
    result[id] = src;
  }
  return result;
}
