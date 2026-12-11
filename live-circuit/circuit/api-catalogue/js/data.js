// @ts-check
// The API catalogue's own data, sfx-platform's own source in api-catalogue/: every document its registry lists, each held at load to the
// contract its $schema names, read as the workbench reads its own (workbench/js/data.js registryData). A departure stops the page and is
// said in full. The engine that draws a command's circuit is the workbench's, and its documents are W.
//   A: the API catalogue's documents by what each is (catalogue, kinds, checks, surface, look, commands, scale, art, flow); consumers, each
//      consumer document the registry lists by its id, each declaration and each authored make that keeps its SEJ in a source (data/sej)
//      with that source in place (source); languages, the profiles code is drawn in (kinds.json languages), each by its id; operators,
//      every operator the kernels evaluate, by name (sej/data/operators.json)
//   SEJ: what the one SEJ engine reads (sej/data): how a circuit is drawn from SEJ (sej) and the kernels' operators (kernel), the parts of
//      D.engine the page and its tests add to the workbench's
import { registryData } from '../../workbench/js/data.js';
import { profilesOf } from '../../agent/js/profiles.js';
import { J } from '../../sej/js/data.js';

const data = await registryData(new URL('../', import.meta.url));
export const { registry, contracts } = data;

// The profiles code is drawn in, read where kinds.json `languages` says they are kept (agent/js/profiles.js), the ones these screens use.
const languages = await profilesOf(data.docs.kinds.languages);

/** A capability's SEJ source, kept once in data/sej and read where a declaration names it; the source is what it holds, not its document. @param {string} file */
const sourceOf = (file) => {
  const doc = data.files[file];
  if (!doc) throw new Error(`${file}: named as a SEJ source, and not one the registry lists`);
  const { $schema, ...source } = doc;
  return source;
};
/** A consumer with each SEJ source in place. @param {any} c */
const resolved = (c) => ({
  ...c,
  declarations: c.declarations.map((/** @type {any} */ d) => ({ ...d, source: sourceOf(d.declaration.sej.source) })),
  makes: c.makes.map((/** @type {any} */ m) => (m.declaration?.sej?.source ? { ...m, source: sourceOf(m.declaration.sej.source) } : m)),
});

const { consumer, sej, ...docs } = data.docs;
const consumers = Object.fromEntries(registry.documents.filter((/** @type {any} */ d) => d.as === 'consumer').map((/** @type {any} */ d) => [data.files[d.file].id, resolved(data.files[d.file])]));
export const A = { ...docs, consumers, languages, operators: J.operators.sej.operators.map((/** @type {any} */ o) => o.op) };
export const SEJ = { sej: J.sej, kernel: { sej: J.operators.sej } };
