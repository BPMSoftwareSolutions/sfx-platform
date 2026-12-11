// @ts-check
/**
 * The profiles code is drawn in, for a page that draws code with this module's syntax.js: read where the page's data says they are kept
 * ({ path, uses }, the path relative to live-circuit/circuit: the coding agent's data/languages.json), held to the contract that document's
 * own $schema names in its folder, and only the ones the page uses. A departure, or a profile the page uses that the document lacks, stops
 * the page and is said in full. Environment-neutral: the pages, the desktop and the Node tests read the same. A page may hold an earlier
 * deployment's JSON in its module map: on a failure the profiles are read once more without it.
 *
 *   profilesOf({ path, uses }) → { [id]: profile }, in the order `uses` names them
 */
import { problems } from '../../contract-check.js';

const circuit = new URL('../../', import.meta.url);
/** @param {URL} url */
const moduleJSON = (url) => import(url.href, { with: { type: 'json' } }).then((m) => m.default);
/** @param {URL} url */
const freshJSON = async (url) => {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${url.pathname} (HTTP ${r.status})`);
  return r.json();
};

/** @param {{ path: string, uses: string[] }} L @param {(url: URL) => Promise<any>} read */
async function load(L, read) {
  const doc = await read(new URL(L.path, circuit));
  const schema = await read(new URL(doc.$schema, new URL(`${L.path.split('/')[0]}/`, circuit)));
  const departures = problems(schema, doc).map((/** @type {string} */ p) => `${L.path} ${p}`);
  if (departures.length) throw new Error(`The data departs from its contracts:\n${departures.join('\n')}`);
  const missing = L.uses.filter((id) => !doc.languages[id]);
  if (missing.length) throw new Error(`${L.path} holds no profile for ${missing.join(', ')}`);
  return Object.fromEntries(L.uses.map((id) => [id, doc.languages[id]]));
}

/** The profiles a page uses, read where its data says they are kept. @param {{ path: string, uses: string[] }} L @returns {Promise<Record<string, any>>} */
export async function profilesOf(L) {
  try { return await load(L, moduleJSON); }
  catch (error) { if (!globalThis.document) throw error; return load(L, freshJSON); }
}
