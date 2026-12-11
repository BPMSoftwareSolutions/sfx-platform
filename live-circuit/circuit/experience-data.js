// The capability experience's data, sfx-platform's own source in experience/: its vocabulary, words, the export's
// rules, its pages and blocks, and its authored UI/UX contracts, one JSON document a file. experience/registry.json
// lists them; the web gateway and the desktop serve exactly these. Each document is held at load to the contract its
// $schema names, the experience's own or the console's (registry console). A departure stops the page and is said in
// full, on the page and as the error. Environment-neutral: the page, the Node tests and the verifier load the same.
import { problems } from './contract-check.js';
import { iconNames, marks } from './console-data.js';
const moduleJSON = url => import(url.href, { with: { type: 'json' } }).then(m => m.default);
const freshJSON = async url => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(url.pathname + ' (HTTP ' + response.status + ')');
  return response.json();
};
// The shared engine's panels contract (sej/contracts), every page's panels are held to.
const PANELS = 'contracts/panels.schema.json';
async function readData(read) {
  const json = (file, folder = 'experience') => read(new URL('./' + folder + '/' + file, import.meta.url));
  const registry = await json('registry.json');
  const [own, shared, loaded, panels] = await Promise.all([
    Promise.all(registry.contracts.map(async file => [file, await json(file)])),
    Promise.all(registry.console.map(async file => [file, await json(file, 'console')])),
    Promise.all(registry.documents.map(async d => [d.as, await json(d.file), d.file])),
    // Each page's panels are held to the shared engine's own panels contract, not a copy of it.
    json(PANELS, 'sej'),
  ]);
  const contracts = new Map([...shared, ...own]);
  const departures = [['registry.json', registry], ...loaded.map(([, doc, file]) => [file, doc])].flatMap(([file, doc]) =>
    !contracts.get(doc.$schema) ? [file + ': names no registered contract (' + doc.$schema + ')']
    : problems(contracts.get(doc.$schema), doc).map(p => file + ' ' + p));
  for (const [as, doc, file] of loaded) if (as === 'panels')
    for (const [page, list] of Object.entries(doc.pages)) departures.push(...problems(panels, list).map(p => file + ' /pages/' + page + ' ' + p));
  if (departures.length) throw new Error('The experience data departs from its contracts:\n' + departures.join('\n'));
  return { registry, contracts, loaded };
}
// Explorer may have imported layout data before a deployment. Even no-store
// responses stay in the document's module map. On failure, read the registry,
// documents and schemas together once without that map and validate again.
const { registry, contracts, loaded } = await readData(moduleJSON).catch(error => {
  if (!globalThis.document) throw error;
  return readData(freshJSON);
});
const all = as => loaded.filter(([kind]) => kind === as).map(([, doc]) => doc);
export const [K] = all('kinds'), [W] = all('words'), [T] = all('tie-out');
export const [streamBindings] = all('stream-bindings');
// The repair agent's walk (data/repair/walk.json), and every page's resizable panels by its id (data/panels.json).
export const [walk] = all('walk'), [panels] = all('panels');
export const blocks = Object.fromEntries(all('block').map(b => [b.id, b]));
export const pages = Object.fromEntries(all('page').map(p => [p.id, p]));
// Every authored UI/UX contract, by its capability.
export const authored = new Map(all('experience').map(e => [e.capability, e]));
// Each document as it was loaded, by its file: the export names the digests of those it used.
export const documents = new Map(loaded.map(([, doc, file]) => [file, doc]));
export const sizes = registry.icons.sizes;
export { registry, contracts };

// A template's {names} filled; a [segment] is said only where every name in it has a value.
export { fill } from './experience-fill.js';

// An operation's name within its capability: its id without the capability's own prefix (<capability>.).
export const localName = (id, capability) => String(id).startsWith(capability + '.') ? String(id).slice(capability.length + 1) : String(id);
// A capability's operations as its document declares them, each by its name within the capability.
export const declared = cap => (cap?.authority?.operations ?? []).map(o => ({ ...o, name: localName(o.id, cap.id) }));
// An operation's name made words, for a derived contract: the estate's name, spaced and capitalized.
export const spoken = name => (String(name).charAt(0).toUpperCase() + String(name).slice(1)).replace(/-/g, ' ');
// A capability's artwork: its document's emblem, else none.
export const emblemOf = (M, cap) => cap?.emblem && M.emblems.has(cap.emblem) ? cap.emblem : null;
// A capability's name, as its document says it, else its id spoken.
// A capability's name: the one its document gives, or, where it gives none or only its id (the estate names many
// capabilities by their id), its id said in words.
export const named = cap => cap?.name && cap.name !== cap.id ? cap.name : spoken(cap?.id ?? '');
export const nameOf = (M, id) => named(M.capabilities.get(id) ?? { id });

// What the engine lays out from: the vocabulary, the app's glyphs and emblems, each capability's document and UI/UX
// contract (authored or derived), and the timelines of the runs held, by their short ids.
export function model({ capabilities = new Map(), experiences = new Map(), timelines = new Map() } = {}) {
  return { kinds: K, words: W, capabilities, experiences, timelines, icons: new Set(iconNames), emblems: new Set(Object.keys(marks)) };
}
// Every execution of a capability across the runs held, with its run.
export const executionsOf = (M, id) => [...M.timelines.values()].flatMap(t => t.executions.filter(x => x.capability === id).map(x => ({ run: t, x })));
