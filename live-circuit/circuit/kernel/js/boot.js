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
        (pin.retired ?? pin.file) !== parity.copy.path || pin.original !== parity.copy.digest ||
        (pin.retired && pin.retired !== 'retirement/' + pin.file) ||
        src?.id !== id || sha256(canonical(src)) !== pin.digest) throw new Error(`${module}/${id}: digest`);
    result[id] = src;
  }
  return result;
}

/** @param {URL} url */
async function readText(url) {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`${url.pathname}: ${response.status}`);
  return response.text();
}

/** Load one verified writing. Every instance has its own state, listeners and host options.
 * @param {string} id @param {(url: URL) => Promise<string>} [read] */
export async function bootModule(id, read = readText) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(id);
  const root = new URL('../', import.meta.url);
  const json = async (/** @type {string} */ path) => JSON.parse(await read(new URL(path, root)));
  const digest = async (/** @type {string} */ path) => sha256((await read(new URL(path, root))).replace(/\r\n/g, '\n'));
  const pins = json('manifest.json');
  const files = pins.then(manifest => Promise.all(manifest.sources.filter((/** @type {any} */ p) => p.module === id)
    .map(async (/** @type {any} */ p) => [p.id, await json(`sources/${p.id}.json`)])));
  const [manifest, written, parity, loaded, spec, kernels, code, hosts] = await Promise.all([
    pins, json(`written/${id}.json`), json(`parity/${id}.json`), files,
    json('data/kernel.json'), json('../sej/data/kernels.json'), digest('js/kernel.js'), digest('js/hosts.js'),
  ]);
  if (written.module !== id || code !== parity.kernel || hosts !== parity.hosts) throw new Error(id);
  const sources = verifiedSources(manifest, written, parity, Object.fromEntries(loaded));
  /** @type {Record<string, any>} */
  const profiles = {}, contracts = {};
  for (const host of spec.hosts) {
    const p = kernels.profiles[host.id];
    if (p?.digest !== hosts || p.kernel !== spec.kernel.id || p.host !== host.id ||
        p.profile !== `${spec.kernel.id}/${host.id}` || p.entry !== `kernel/js/hosts.js#${host.id}`) throw new Error(host.id);
    profiles[host.id] = p;
    contracts[host.id] = { request: host.request, answer: host.answer };
  }
  const [{ standIn }, { createKernel }, { hostsOf }] = await Promise.all([
    import('./stand-in.js'), import('./kernel.js'), import('./hosts.js'),
  ]);
  return standIn(written, (bindings, mount) => createKernel({
    app: written.app, sources, profiles, contracts, synchronous: true, retainRuns: false,
    hosts: hostsOf(globalThis.document, bindings, mount),
  }));
}
