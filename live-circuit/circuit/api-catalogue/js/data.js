// @ts-check
// The API catalogue's own data, sfx-platform's own source in api-catalogue/: every document its registry lists, each held at load to the
// contract its $schema names, read as the workbench reads its own (workbench/js/data.js registryData). A departure stops the page and is
// said in full. The engine that draws a command's circuit is the workbench's, and its documents are W.
//   A: the API catalogue's documents by what each is (catalogue, kinds, checks, surface, look, commands, scale, art); consumers, each
//      consumer document the registry lists by its id; languages, the profiles code is drawn in (kinds.json languages), each by its id
import { registryData, holds } from '../../workbench/js/data.js';

const data = await registryData(new URL('../', import.meta.url));
export const { registry, contracts } = data;

// The profiles code is drawn in, read where kinds.json `languages` says they are kept (relative to live-circuit/circuit), held to the
// contract that document's own $schema names in its folder, and the ones these screens use.
const circuit = new URL('../../', import.meta.url);
const moduleJSON = (/** @type {URL} */ url) => import(url.href, { with: { type: 'json' } }).then(m => m.default);
const freshJSON = async (/** @type {URL} */ url) => {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url.pathname + ' (HTTP ' + r.status + ')');
  return r.json();
};
async function languagesOf(/** @type {any} */ L, /** @type {(url: URL) => Promise<any>} */ read) {
  const file = new URL(L.path, circuit), doc = await read(file);
  const schema = await read(new URL(doc.$schema, new URL(L.path.split('/')[0] + '/', circuit)));
  const departures = holds(new Map([[doc.$schema, schema]]), L.path, doc);
  if (departures.length) throw new Error('The data departs from its contracts:\n' + departures.join('\n'));
  const missing = L.uses.filter((/** @type {string} */ id) => !doc.languages[id]);
  if (missing.length) throw new Error(L.path + ' holds no profile for ' + missing.join(', '));
  return Object.fromEntries(L.uses.map((/** @type {string} */ id) => [id, doc.languages[id]]));
}
let languages;
try { languages = await languagesOf(data.docs.kinds.languages, moduleJSON); }
catch (error) { if (!globalThis.document) throw error; languages = await languagesOf(data.docs.kinds.languages, freshJSON); }

const { consumer, ...docs } = data.docs;
const consumers = Object.fromEntries(registry.documents.filter((/** @type {any} */ d) => d.as === 'consumer').map((/** @type {any} */ d) => [data.files[d.file].id, data.files[d.file]]));
export const A = { ...docs, consumers, languages };
