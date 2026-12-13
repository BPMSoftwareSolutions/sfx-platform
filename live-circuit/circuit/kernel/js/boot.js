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

/** @param {string} id @param {any} bundle @param {any} spec @param {any} kernels @param {string} code @param {string} hosts */
function verifiedModule(id, { manifest, written, parity, loaded }, spec, kernels, code, hosts) {
  if (written.module !== id || code !== parity.kernel || hosts !== parity.hosts) throw new Error(id);
  const sources = verifiedSources(manifest, written, parity, loaded);
  /** @type {Record<string, any>} */
  const profiles = {}, contracts = {};
  for (const host of spec.hosts) {
    const p = kernels.profiles[host.id];
    if (p?.digest !== hosts || p.kernel !== spec.kernel.id || p.host !== host.id ||
        p.profile !== `${spec.kernel.id}/${host.id}` || p.entry !== `kernel/js/hosts.js#${host.id}`) throw new Error(host.id);
    profiles[host.id] = p;
    contracts[host.id] = { request: host.request, answer: host.answer };
  }
  return { sources, profiles, contracts };
}

// A synchronous entry may be imported by a module that registers pageshow.
// Static imports keep the browser from firing it before both modules run.
// The asset resolver verifies the two code digests before exposing this route.
/** @param {any} bundle @param {string} seal @param {any} spec @param {any} kernels @param {any} runtime */
export function startDocument(bundle, seal, spec, kernels, runtime) {
  const { written, parity, sources: loaded } = bundle;
  if (sha256(JSON.stringify(bundle)) !== seal || written.original.kind !== 'script') throw Error('Changed script');
  const verified = verifiedModule(written.module, { ...bundle, loaded }, spec, kernels, parity.kernel, parity.hosts);
  return runtime.standIn(written, () => runtime.createKernel({
    ...verified, app: written.app, synchronous: true, retainRuns: false, hosts: runtime.hostsOf(globalThis.document),
  }))();
}

/** @param {URL} url */
async function readText(url) {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`${url.pathname}: ${response.status}`);
  return response.text();
}

/** Load one verified writing. Every instance has its own state, listeners and host options.
 * @param {string} id @param {(url: URL) => Promise<string>} [read] @param {any} [bundle] */
export async function bootModule(id, read = readText, bundle) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(id);
  const root = new URL('../', import.meta.url);
  const json = async (/** @type {string} */ path) => JSON.parse(await read(new URL(path, root)));
  const digest = async (/** @type {string} */ path) => sha256((await read(new URL(path, root))).replace(/\r\n/g, '\n'));
  // The bench reads historical revisions separately. A live import needs one document.
  async function benchmark() {
    const manifest = await json('manifest.json');
    const [written, parity, entries] = await Promise.all([
      json(`written/${id}.json`), json(`parity/${id}.json`),
      Promise.all(manifest.sources.filter((/** @type {any} */ p) => p.module === id)
        .map(async (/** @type {any} */ p) => [p.id, await json(`sources/${p.id}.json`)])),
    ]);
    return { manifest, written, parity, sources: Object.fromEntries(entries) };
  }
  const [{ manifest, written, parity, sources: loaded }, spec, kernels, code, hosts] = await Promise.all([
    bundle ?? benchmark(), json('data/kernel.json'), json('../sej/data/kernels.json'), digest('js/kernel.js'), digest('js/hosts.js'),
  ]);
  const { sources, profiles, contracts } = verifiedModule(id, { manifest, written, parity, loaded }, spec, kernels, code, hosts);
  const [{ standIn }, { createKernel }, { hostsOf, regionOf, regionById }] = await Promise.all([
    import('./stand-in.js'), import('./kernel.js'), import('./hosts.js'),
  ]);
  const asyncEntry = written.original.kind === 'script' && written.original.async;
  /** @type {Promise<any>[] | null} */
  let startup = asyncEntry ? [] : null;
  const main = standIn(written, (bindings, mount) => createKernel({
    app: written.app, sources, profiles, contracts, synchronous: !asyncEntry, retainRuns: false,
    hosts: hostsOf(globalThis.document, bindings, { ...mount, hold: task => startup?.push(task) }),
  }), bundle?.boundary.references);
  if (written.original.kind === 'script') {
    const api = await main();
    // Keep top-level await while letting separate browser events run.
    if (startup) for (const task of startup) await task;
    startup = null;
    return api;
  }
  if (!bundle || written.original.kind === 'library') return main;
  const { call } = written.original;
  const result = Object.create(null);
  result[call] = main;
  const mount = bundle.boundary.mount;
  if (mount) {
    const { regionId, values, defaults, absent } = mount;
    if (sha256(canonical(mount)) !== bundle.boundary.approval.mount || !main.part || !regionId || absent !== 'return' || Object.hasOwn(values, call)) throw Error(id);
    for (const [i, key] of Object.entries(/** @type {Record<string, string>} */ (defaults))) {
      if (!/^(0|[1-9][0-9]*)$/.test(i) || +i >= written.original.open.length - 1 || !Object.hasOwn(values, key)) throw Error(id);
    }
    Object.assign(result, values);
    result[call] = (/** @type {any[]} */ ...args) => {
      const root = regionById(regionId);
      if (!root) return;
      for (const [i, key] of Object.entries(/** @type {Record<string, string>} */ (defaults)))
        if (args[+i] === undefined) args[+i] = values[key];
      return main(root, ...args);
    };
  }
  for (const [name, part] of Object.entries(/** @type {Record<string, any>} */ (bundle.boundary.parts ?? {}))) {
    if (name === call || part.view !== call || !main.part) throw Error(name);
    // The part declares only positional wiring into the verified view's open port.
    result[name] = (/** @type {any[]} */ ...args) => main.part(regionOf(part.tag),
      ...part.args.map((/** @type {any} */ arg) => typeof arg === 'number' ? args[arg] :
        Object.fromEntries(Object.entries(arg).map(([key, index]) => [key, args[index]]))));
  }
  return result;
}

/** @param {string} url @param {string} digest @param {(url: URL) => Promise<string>} [read] */
export async function bootDocument(url, digest, read = readText) {
  const body = (await read(new URL(url, import.meta.url))).replace(/\r\n/g, '\n');
  if (sha256(body) !== digest) throw Error(url + ': changed SEJ');
  const bundle = JSON.parse(body);
  return bootModule(bundle.written.module, read, bundle);
}
