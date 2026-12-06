// The ontology maintenance surface's data, sfx-platform's own source in ontology/: its checks, its words, its pages
// and its block types, one JSON document a file. ontology/registry.json lists them; the web gateway and the desktop
// serve exactly these. Each document is held at load to the contract its $schema names, the surface's own or the
// console's (registry console). A departure stops the surface and is said in full, on the page and as the error.
// Environment-neutral: the page and the Node tests load the same.
//   files: every document by the path a page reads it at
//   held(kind, doc): a projected document held to the contract the registry names for its kind; a departure throws
import { problems } from './contract-check.js';
const moduleJSON = url => import(url.href, { with: { type: 'json' } }).then(m => m.default);
async function readData(read) {
  const json = (file, folder = 'ontology') => read(new URL('./' + folder + '/' + file, import.meta.url));
  const registry = await json('registry.json');
  const [own, shared, loaded] = await Promise.all([
    Promise.all(registry.contracts.map(async file => [file, await json(file)])),
    Promise.all(registry.console.map(async file => [file, await json(file, 'console')])),
    Promise.all(registry.documents.map(async d => [d.as, await json(d.file), d.file])),
  ]);
  const contracts = new Map([...shared, ...own]);
  const departures = [['registry.json', registry], ...loaded.map(([, doc, file]) => [file, doc])].flatMap(([file, doc]) =>
    !contracts.get(doc.$schema) ? [file + ': names no registered contract (' + doc.$schema + ')']
    : problems(contracts.get(doc.$schema), doc).map(p => file + ' ' + p));
  if (departures.length) {
    const said = 'The ontology data departs from its contracts:\n' + departures.join('\n');
    globalThis.document?.body?.prepend(Object.assign(document.createElement('pre'), { role: 'alert', textContent: said }));
    throw new Error(said);
  }
  return { registry, contracts, loaded };
}
const { registry, contracts, loaded } = await readData(moduleJSON);
const all = as => loaded.filter(([kind]) => kind === as).map(([, doc]) => doc);
export const [checks] = all('checks'), [surface] = all('surface');
export const blocks = Object.fromEntries(all('block').map(b => [b.id, b]));
export const pages = Object.fromEntries(all('page').map(p => [p.id, p]));
export const sizes = registry.icons.sizes;
// The surface's own documents by the path a page reads them at (a page's reads: { file }).
export const files = Object.fromEntries(loaded.map(([, doc, file]) => ['live-circuit/circuit/ontology/' + file, doc]));
export { registry, contracts };

// A document's departures from the contract the registry names for its kind, held to that contract's own definition of
// the kind where it has one (a review is one of three things review.schema.json declares): none where it holds.
export function departures(kind, doc) {
  const file = registry.projections[kind], contract = contracts.get(file);
  if (!contract) throw new Error('No contract holds a projected ' + kind);
  return problems(contract.$defs?.[kind] ? { $ref: '#/$defs/' + kind, $defs: contract.$defs } : contract, doc);
}

export function held(kind, doc) {
  const file = registry.projections[kind], contract = contracts.get(file);
  if (!contract) throw new Error('No contract holds a projected ' + kind);
  const found = problems(contract, doc);
  if (found.length) throw new Error('The projected ' + kind + ' departs from ' + file + ':\n' + found.join('\n'));
  return doc;
}
