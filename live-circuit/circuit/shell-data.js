// The one shell's data, sfx-platform's own source in shell/: the navigation both apps draw, each app's frame and carriers,
// and the shell's block types, one JSON document a file. shell/registry.json lists them; the web gateway and the desktop
// serve exactly these. Each document is held at load to the contract its $schema names, the shell's own or the
// console's (registry console). A departure stops the shell and is said in full, on the page and as the error.
// Environment-neutral: the page and the Node tests load the same.
//   navigation: the one navigation (shell/data/navigation.json)
//   shells: each app's shell document by client (web, desktop)
//   blocks: the shell's block types by id
//   panels: the shell's own panels under the shared splitter's contract (shell/data/panels.json): the rail, the list, the dock
import { problems } from './contract-check.js';
const moduleJSON = url => import(url.href, { with: { type: 'json' } }).then(m => m.default);
async function readData(read) {
  const json = (file, folder = 'shell') => read(new URL('./' + folder + '/' + file, import.meta.url));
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
    const said = 'The shell data departs from its contracts:\n' + departures.join('\n');
    globalThis.document?.body?.prepend(Object.assign(document.createElement('pre'), { role: 'alert', textContent: said }));
    throw new Error(said);
  }
  return { registry, contracts, loaded };
}
const { registry, contracts, loaded } = await readData(moduleJSON);
const all = as => loaded.filter(([kind]) => kind === as).map(([, doc]) => doc);
export const [navigation] = all('navigation');
export const shells = Object.fromEntries(all('shell').map(s => [s.client, s]));
export const blocks = Object.fromEntries(all('block').map(b => [b.id, b]));
export const [panels] = all('panels');
export const sizes = registry.icons.sizes;
export { registry, contracts };
