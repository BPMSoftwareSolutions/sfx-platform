// Independent registry reads let each surface load and validate its own data
// in parallel with Maintenance. Never export unvalidated documents.
import { problems } from '../../contract-check.js';

// Only a page preloading the shared design inputs opts into this transport.
// On a rolling deployment missing the asset, use the original file reads.
const path = '/circuit/api-catalogue/resources.json';
const resources = globalThis.document?.querySelector?.('link[rel="preload"][href="' + path + '"]')
  ? fetch(path).then(r => r.ok ? r.json() : null).catch(() => null) : null;
export async function resourceOf(url) {
  return (await resources)?.[url.pathname];
}
const moduleJSON = async url => (await resourceOf(url)) ?? import(url.href, { with: { type: 'json' } }).then(m => m.default);
const freshJSON = async url => {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url.pathname + ' (HTTP ' + r.status + ')');
  return r.json();
};

// One document a view reads when it is first opened: read as the registry's own are, and once more without the page's module map where that fails.
export const registryJSON = url => moduleJSON(url).catch(error => { if (!globalThis.document) throw error; return freshJSON(url); });

// The departures of one document from its contract: its $schema must be one of the registry's contracts.
export function holds(contracts, file, doc) {
  const schema = contracts.get(doc?.$schema);
  if (!schema) return [file + ': names no registered contract (' + doc?.$schema + ')'];
  return problems(schema, doc).map(p => file + ' ' + p);
}

async function load(base, read) {
  const json = file => read(new URL(file, base));
  const registry = await json('registry.json');
  const [schemas, loaded] = await Promise.all([
    Promise.all(registry.contracts.map(async f => [f, await json(f)])),
    Promise.all(registry.documents.map(async d => [d.as, await json(d.file), d.file])),
  ]);
  const contracts = new Map(schemas);
  const departures = [['registry.json', registry], ...loaded.map(([, doc, file]) => [file, doc])].flatMap(([file, doc]) => holds(contracts, file, doc));
  if (departures.length) throw new Error('The data departs from its contracts:\n' + departures.join('\n'));
  return { registry, contracts, docs: Object.fromEntries(loaded.map(([as, doc]) => [as, doc])), files: Object.fromEntries(loaded.map(([, doc, file]) => [file, doc])) };
}

// A registry folder's documents. A page may hold an earlier deployment's JSON in its module map: on a failure the
// documents and contracts are read once more without it, and held again.
export async function registryData(base) {
  try { return await load(base, moduleJSON); }
  catch (error) { if (!globalThis.document) throw error; return load(base, freshJSON); }
}
