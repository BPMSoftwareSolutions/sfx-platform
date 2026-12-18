// The workbench's own data (circuit maintenance), sfx-platform's own source in workbench/: every document its registry
// lists, each held at load to the contract its $schema names. A departure stops the page and is said in full, as the
// error. Environment-neutral: the page, the desktop and the Node tests load the same documents the same way.
//   registryData(base) → { registry, contracts: Map<file, schema>, docs: { [as]: document }, files: { [file]: document } } for any registry folder
//   holds(contracts, file, doc) → the departures of one document from the contract its $schema names (none: [])
//   W: the workbench's documents by what each is (kinds, checks, surface, look, experience, review-checks), and languages, the profiles
//      code is drawn in where kinds.json `languages` says they are kept (agent/js/profiles.js), each by its id
import { problems } from '../../contract-check.js';
import { profilesOf } from '../../agent/js/profiles.js';

const moduleJSON = url => import(url.href, { with: { type: 'json' } }).then(m => m.default);
const freshJSON = async url => {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url.pathname + ' (HTTP ' + r.status + ')');
  return r.json();
};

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

const data = await registryData(new URL('../', import.meta.url));
export const { registry, contracts } = data;
export const W = { ...data.docs, languages: await profilesOf(data.docs.kinds.languages) };
