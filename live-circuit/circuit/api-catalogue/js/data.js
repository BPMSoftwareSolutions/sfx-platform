// @ts-check
// The API catalogue's own data, sfx-platform's own source in api-catalogue/: every document its registry lists, each held at load to the
// contract its $schema names, read as the workbench reads its own (workbench/js/data.js registryData). A departure stops the page and is
// said in full. The engine that draws a command's circuit is the workbench's, and its documents are W.
//   A: the API catalogue's documents by what each is (catalogue, kinds, checks, surface, look, commands, scale, art, flow, security);
//      consumers, each consumer document the registry lists by its id, each declaration and each authored make that keeps its SEJ in a
//      source (data/sej) with that source in place (source); features, every feature spec the registry lists (data/features), read from
//      its Gherkin, by its id; languages, the profiles code is drawn in (kinds.json languages), each by its id; operators, every operator
//      the kernels evaluate, by name (sej/data/operators.json)
//   SEJ: what the one SEJ engine reads (sej/data): how a circuit is drawn from SEJ (sej), the kernels' operators (kernel), the kernels that
//      resolve a fixture's run (kernels) and the repair agent's recipes (repairs), the parts of
//      D.engine the page and its tests add to the workbench's
import { registryData, resourceOf } from '../../workbench/js/registry.js';
import { problems } from '../../contract-check.js';
import { profilesOf } from '../../agent/js/profiles.js';
import { J } from '../../sej/js/data.js';
import { featureOfGherkin } from '../../sej/js/feature.js';

const base = new URL('../', import.meta.url);
const data = await registryData(base);
export const { registry, contracts } = data;

/** A file's text: read from disk where the page's own files are (Node), fetched where they are served (the browser, the desktop). @param {URL} url */
const textOf = async (url) => {
  if (url.protocol === 'file:') return (await import('node:fs/promises')).readFile(url, 'utf8');
  const text = await resourceOf(url);
  if (typeof text === 'string') return text;
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${url.pathname} (HTTP ${r.status})`);
  return r.text();
};
// Every feature spec the registry lists, read from its Gherkin by the one SEJ engine and held to its feature-spec contract. A file that
// can't be read, or a spec that departs, stops the page and is said in full, as a document does.
const specContract = '../sej/contracts/feature-spec.schema.json';
const features = await Promise.all((registry.features ?? []).map(async (/** @type {string} */ file) => {
  const read = featureOfGherkin(await textOf(new URL(file, base)));
  if (!read.spec) return { file, departures: [`${file}: line ${read.line} can't be read: ${read.refused}`] };
  return { file, spec: read.spec, departures: problems(contracts.get(specContract), read.spec).map((p) => `${file} ${p}`) };
}));
const departures = features.flatMap((f) => f.departures);
if (departures.length) throw new Error('The feature specs depart from their contract:\n' + departures.join('\n'));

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

const { consumer, sej, lifecycle, 'lifecycle-uses': uses, 'lifecycle-needs': needs, 'lifecycle-kinds': lkinds, 'lifecycle-surface': lsurface, 'lifecycle-look': llook, 'lifecycle-sources': lsources, 'lifecycle-circuit': _circuit, ...docs } = data.docs;
const consumers = Object.fromEntries(registry.documents.filter((/** @type {any} */ d) => d.as === 'consumer').map((/** @type {any} */ d) => [data.files[d.file].id, resolved(data.files[d.file])]));
// The Lifecycle's own specs are its view's (data/lifecycle/features), never a command's: they are kept apart from the catalogue's.
const LC = 'data/lifecycle/';
const specs = Object.fromEntries(features.filter((f) => !f.file.startsWith(LC)).map((f) => [f.spec.id, f.spec]));
const lcSpecs = Object.fromEntries(features.filter((f) => f.file.startsWith(LC)).map((f) => [f.spec.id, f.spec]));

/**
 * The Lifecycle view's data (js/lifecycle.js), as the capability foundation design's data() assembles it: its documents; every circuit it
 * draws by id; its SEJ world (each data/sej source it names, and every other whole, held to the one engine's source contract); each spec
 * it reads, where it is kept (a data/sej source's own, data/lifecycle/features, data/features). Runs are read, never kept: none is here.
 */
function lifecycleOf() {
  const circuits = Object.fromEntries(registry.documents.filter((/** @type {any} */ d) => d.as === 'lifecycle-circuit').map((/** @type {any} */ d) => [d.file.split('/').pop().slice(0, -5), data.files[d.file]]));
  const sejOf = (/** @type {string} */ id) => sourceOf(`data/sej/${id}.json`);
  const sources = { ...Object.fromEntries(lsources.sej.map((/** @type {string} */ id) => { const { feature: _f, ...s } = sejOf(id); return [id, s]; })), ...lsources.sources };
  const sc = contracts.get('../sej/contracts/sej-source.schema.json');
  const off = Object.entries(lsources.sources).flatMap(([id, s]) => problems(sc, s).map((p) => `data/lifecycle/sources.json ${id} ${p}`));
  if (off.length) throw new Error('The Lifecycle’s SEJ world departs from its contract:\n' + off.join('\n'));
  const spec = Object.fromEntries(lsources.specs.map((/** @type {string} */ id) => [id, (lsources.sej.includes(id) ? sejOf(id).feature : null) ?? lcSpecs[id] ?? specs[id] ?? null]));
  const unkept = Object.keys(spec).filter((id) => !spec[id]);
  if (unkept.length) throw new Error('The Lifecycle names specs kept nowhere: ' + unkept.join(', '));
  const lc = (/** @type {string} */ n) => contracts.get(`contracts/lifecycle-${n}.schema.json`);
  return { lifecycle, uses, needs, kinds: lkinds, surface: lsurface, look: llook, circuits, paths: Object.fromEntries(Object.keys(circuits).map((id) => [id, `${LC}circuits/${id}.json`])), sources, specs: spec, places: lsources.places, contracts: { circuit: lc('circuit'), run: lc('run') }, runs: {}, capOf: {}, answers: {} };
}
export const A = { ...docs, consumers, features: specs, languages, operators: J.operators.sej.operators.map((/** @type {any} */ o) => o.op), lifecycle: lifecycleOf() };
export const SEJ = { sej: J.sej, kernel: { sej: J.operators.sej }, kernels: J.kernels, repairs: J.repairs };
