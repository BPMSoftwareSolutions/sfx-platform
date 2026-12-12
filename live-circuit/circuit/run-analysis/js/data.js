// @ts-check
// Run analysis's own data, sfx-platform's own source in run-analysis/: every document its registry lists, each held at load to the
// contract its $schema names, as the coding agent's are (agent/js/data.js). A departure stops the page and is said in full, as the error.
// Environment-neutral: the page, the desktop and the Node tests load the same.
//   R: the page's documents by what each is (surface, look, commands, grains, claims), and languages, the profiles code is drawn in where
//      look.json `languages` says they are kept (agent/js/profiles.js), each by its id; cm, Maintenance's documents (workbench/js/data.js W),
//      which its circuits are drawn by and the shared engine's words are kept in
//   contracts: Map<file, schema>; answers: Map<read id, schema>, the contract each read's answer is held to (commands.json catalogue)
//   holds(contracts, file, doc) → the departures of one document from the contract its $schema names (none: [])
import { problems } from '../../contract-check.js';
import { profilesOf } from '../../agent/js/profiles.js';
import { W as CM } from '../../workbench/js/data.js';

/** @param {URL} url */
const moduleJSON = (url) => import(url.href, { with: { type: 'json' } }).then((m) => m.default);
/** @param {URL} url */
const freshJSON = async (url) => {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${url.pathname} (HTTP ${r.status})`);
  return r.json();
};

/** @param {Map<string, any>} contracts @param {string} file @param {any} doc */
export function holds(contracts, file, doc) {
  const schema = contracts.get(doc?.$schema);
  if (!schema) return [`${file}: names no registered contract (${doc?.$schema})`];
  return problems(schema, doc).map((/** @type {string} */ p) => `${file} ${p}`);
}

/** @param {URL} base @param {(url: URL) => Promise<any>} read */
async function load(base, read) {
  const json = (/** @type {string} */ file) => read(new URL(file, base));
  const registry = await json('registry.json');
  const contracts = new Map(await Promise.all(registry.contracts.map(async (/** @type {string} */ f) => [f, await json(f)])));
  const loaded = await Promise.all(registry.documents.map(async (/** @type {any} */ d) => [d.as, await json(d.file), d.file]));
  const departures = [['registry.json', registry], ...loaded.map(([, doc, file]) => [file, doc])].flatMap(([file, doc]) => holds(contracts, file, doc));
  if (departures.length) throw new Error(`The data departs from its contracts:\n${departures.join('\n')}`);
  const docs = Object.fromEntries(loaded.map(([as, doc]) => [as, doc]));
  // Each read's answer contract: the page's own, or a definition of the API catalogue's (its engineering reads), read where it lives.
  const named = docs.commands.catalogue.reads.filter((/** @type {any} */ r) => r.answers);
  const files = new Map(await Promise.all([...new Set(named.map((/** @type {any} */ r) => r.answers.split('#')[0]).filter((/** @type {string} */ f) => !contracts.has(f)))].map(async (/** @type {string} */ f) => [f, await json(f)])));
  const answers = new Map(named.map((/** @type {any} */ r) => {
    const [file, pointer] = r.answers.split('#');
    const schema = contracts.get(file) ?? files.get(file);
    return [r.id, pointer ? { $defs: schema.$defs, $ref: `#${pointer}` } : schema];
  }));
  return { registry, contracts, answers, docs };
}

// A page may hold an earlier deployment's JSON in its module map: on a failure the documents and contracts are read once more without it.
let data;
try { data = await load(new URL('../', import.meta.url), moduleJSON); }
catch (error) { if (!globalThis.document) throw error; data = await load(new URL('../', import.meta.url), freshJSON); }
export const { registry, contracts, answers } = data;
export const R = { ...data.docs, languages: await profilesOf(data.docs.look.languages), cm: CM };
