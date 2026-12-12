// The console's data, sfx-platform's own source in console/: its views, words, blocks, pages and
// glyphs, one JSON document a file, and its emblems by reference. console/registry.json lists them;
// the web gateway and the desktop serve exactly these. Each document is held at load to the contract
// its $schema names. A departure stops the console and is said in full, on the page and as the error.
import registry from './console/registry.json' with { type: 'json' };
import { problems } from './contract-check.js';
import { KERNEL_MARKS } from './sej/js/kernels.js';
const at = file => new URL('./console/' + file, import.meta.url);
const json = file => import(at(file).href, { with: { type: 'json' } }).then(m => m.default);
const contracts = new Map(await Promise.all(registry.contracts.map(async file => [file, await json(file)])));
const loaded = await Promise.all(registry.documents.map(async d => [d.as, await json(d.file), d.file]));
const departures = [['registry.json', registry], ...loaded.map(([, doc, file]) => [file, doc])].flatMap(([file, doc]) =>
  !contracts.has(doc.$schema) ? [file + ': names no registered contract (' + doc.$schema + ')']
  : problems(contracts.get(doc.$schema), doc).map(p => file + ' ' + p));
if (departures.length) {
  const said = 'The console data departs from its contracts:\n' + departures.join('\n');
  globalThis.document?.body?.prepend(Object.assign(document.createElement('pre'), { role: 'alert', textContent: said }));
  throw new Error(said);
}
const all = as => loaded.filter(([kind]) => kind === as).map(([, doc]) => doc);
export const [V] = all('views'), [C] = all('words');
export const blocks = Object.fromEntries(all('block').map(b => [b.id, b]));
export const pages = Object.fromEntries(all('page').map(p => [p.id, p]));
export const sprite = all('glyphs')[0].sprite;
export const iconNames = [...sprite.matchAll(/<symbol id="i-([^"]+)"/g)].map(m => m[1]);
// Its emblems, and each runtime kernel's language mark (the shared engine's, sej/data/art.json), which every view stands over its providers.
export const marks = { ...KERNEL_MARKS, ...Object.fromEntries(Object.entries(registry.emblems).map(([id, file]) => [id, at(file).pathname])) };
export { registry, contracts };
