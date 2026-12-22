// @ts-check
// The coding agent's own data, sfx-platform's own source in agent/: every document its registry lists, each held at load to the
// contract its $schema names, as Maintenance's are (workbench/js/data.js), without loading Maintenance's. A departure stops the page and
// is said in full, as the error. Environment-neutral: the page, the desktop and the Node tests load the same.
//   W: the page's documents by what each is (surface, commands, keys, look)
//   contracts: Map<file, schema>, those the page's reads are held to among them (conversation, list, stream, view)
//   holds(contracts, file, doc) → the departures of one document from the contract its $schema names (none: [])
import { problems, inlined } from '../../contract-check.js';

/** @param {URL} url */
const moduleJSON = (url) => import(url.href, { with: { type: 'json' } }).then((m) => m.default);
/** @param {URL} url */
const freshJSON = async (url) => {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${url.pathname} (HTTP ${r.status})`);
  return r.json();
};

/** Each contract with the registered contracts it names by $id drawn in, worked out once. @type {WeakMap<any, any>} */
const whole = new WeakMap();
/** @param {Map<string, any>} contracts @param {string} file @param {any} doc */
export function holds(contracts, file, doc) {
  const schema = contracts.get(doc?.$schema);
  if (!schema) return [`${file}: names no registered contract (${doc?.$schema})`];
  if (!whole.has(schema)) whole.set(schema, inlined(schema, contracts.values()));
  return problems(whole.get(schema), doc).map((/** @type {string} */ p) => `${file} ${p}`);
}

/** @param {URL} base @param {(url: URL) => Promise<any>} read */
async function load(base, read) {
  const json = (/** @type {string} */ file) => read(new URL(file, base));
  const registry = await json('registry.json');
  const contracts = new Map(await Promise.all(registry.contracts.map(async (/** @type {string} */ f) => [f, await json(f)])));
  const loaded = await Promise.all(registry.documents.map(async (/** @type {any} */ d) => [d.as, await json(d.file), d.file]));
  const departures = [['registry.json', registry], ...loaded.map(([, doc, file]) => [file, doc])].flatMap(([file, doc]) => holds(contracts, file, doc));
  if (departures.length) throw new Error(`The data departs from its contracts:\n${departures.join('\n')}`);
  return { registry, contracts, docs: Object.fromEntries(loaded.map(([as, doc]) => [as, doc])) };
}

// A page may hold an earlier deployment's JSON in its module map: on a failure the documents and contracts are read once more without it.
let data;
try { data = await load(new URL('../', import.meta.url), moduleJSON); }
catch (error) { if (!globalThis.document) throw error; data = await load(new URL('../', import.meta.url), freshJSON); }
export const { registry, contracts } = data;
export const W = data.docs;
