// The frontend kernel's own files (kernel/), held to its registry and its contracts (the frontend kernel plan's Tests, 1):
//   - every document and contract is registered once, and every one registered is there;
//   - every file the clients serve is in web-assets.mjs, at /circuit/kernel/<file>, and no kept evidence is;
//   - every document holds the contract of its role (a source the shared engine's sej-source), every contract is one the check knows, and
//     the kernels document holds its own;
//   - each module names the file it replaces, listed in the owner's inventory, and every source it names is registered;
//   - the sources are the kept scenes' last revision, form for form;
//   - every SEJ document standing in the build loads with all seven of its checks holding, through js/loads.js, as the boot and its screen
//     check it, and a document changed in any of them fails that check.
import test from 'node:test';
import { verifiedSources } from './js/boot.js';
import { contractOf as holdsTo } from './js/contract.js';
import { loadedOf } from './js/loads.js';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { problems, unknown } from '../contract-check.js';
import { CIRCUIT_FILES } from '../web-assets.mjs';
import { modules, moduleOf, serving } from '../../../tools/frontend-kernel/compose.mjs';

const json = async (/** @type {string} */ p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const registry = await json('./registry.json');
const contractOf = async (/** @type {string} */ as) => (as === 'source' ? json('../sej/contracts/sej-source.schema.json') : json(`./contracts/${as}.schema.json`));
/** Every file under a folder of kernel/, by its path from kernel/. @param {string} dir */
const filesIn = async (dir) => (existsSync(new URL(`./${dir}/`, import.meta.url)) ? (await readdir(new URL(`./${dir}/`, import.meta.url))).map((f) => `${dir}/${f}`) : []);

test('every document and contract is registered once, and every one registered is there', async () => {
  assert.deepEqual(problems(await json('./contracts/registry.schema.json'), registry), []);
  const listed = [...registry.documents.map((/** @type {any} */ d) => d.file), ...registry.contracts];
  assert.deepEqual(listed.filter((f, i) => listed.indexOf(f) !== i), [], 'registered twice');
  const kept = (await Promise.all(['data', 'modules', 'written', 'sources', 'parity', 'fixtures', 'contracts'].map(filesIn))).flat();
  if (existsSync(new URL('./manifest.json', import.meta.url))) kept.push('manifest.json');
  assert.deepEqual(kept.filter((f) => !listed.includes(f)).sort(), [], 'kept but not registered');
  assert.deepEqual(listed.filter((f) => !kept.includes(f)).sort(), [], 'registered but not kept');
});

test('every file the clients serve is in web-assets.mjs, and no kept evidence is', async () => {
  const served = new Map([...CIRCUIT_FILES].filter(([route]) => route.startsWith('/circuit/kernel/')).map(([route, [file]]) => [route, file]));
  const ours = ['registry.json', ...registry.documents.map((/** @type {any} */ d) => d.file), ...registry.contracts, ...(await filesIn('js')), ...(await readdir(new URL('./', import.meta.url))).filter((f) => f.endsWith('.html'))];
  for (const f of ours) assert.equal(served.get(`/circuit/kernel/${f}`), `kernel/${f}`, `${f} is not served at /circuit/kernel/${f}`);
  assert.deepEqual([...served.values()].filter((f) => !ours.includes(f.replace(/^kernel\//, ''))), [], 'served but not the kernel\'s');
  assert.deepEqual([...CIRCUIT_FILES.values()].map(([f]) => f).filter((f) => f.endsWith('.gz') || f.startsWith('..')), [], 'kept evidence is served');
});

test('every document holds the contract of its role, and every contract is one the check knows', async () => {
  for (const c of registry.contracts) assert.deepEqual(unknown(await json(`./${c}`)), [], c);
  for (const d of registry.documents) assert.deepEqual(problems(await contractOf(d.as), await json(`./${d.file}`)), [], d.file);
  assert.deepEqual(problems(await json('../sej/contracts/kernels.schema.json'), await json('../sej/data/kernels.json')), [], 'sej/data/kernels.json');
});

test('each module names the file it replaces, listed in the inventory, and every source it names is registered', async () => {
  const inventory = await json('./data/inventory.json');
  const listed = new Set(inventory.folders.flatMap((/** @type {any} */ f) => f.files.map((/** @type {any[]} */ x) => `${f.id}/${x[0]}`)));
  const sources = new Set(registry.documents.filter((/** @type {any} */ d) => d.as === 'source').map((/** @type {any} */ d) => d.file));
  for (const id of modules()) {
    const m = moduleOf(id);
    assert.ok(listed.has(m.file), `${id}: ${m.file} is not in the inventory`);
    assert.ok(existsSync(new URL(`../${m.copy}`, import.meta.url)), `${id}: ${m.copy} is not in the console`);
    for (const s of m.sources) assert.ok(sources.has(`sources/${s}.json`), `${id}: ${s} is not registered`);
  }
});

test("the sources are the kept scenes' last revision, form for form", async () => {
  for (const id of modules()) {
    const last = /** @type {any} */ (serving(id));
    const m = moduleOf(id);
    assert.deepEqual(m.app, last.app);
    assert.deepEqual(m.original, last.original);
    assert.deepEqual(m.sources, Object.keys(last.sources));
    assert.deepEqual(m.revision, { n: last.n, digest: last.digest });
    for (const [s, src] of Object.entries(last.sources)) assert.deepEqual(await json(`./sources/${s}.json`), src, `${s} departs from its scene: write it again (tools/frontend-kernel/sources.mjs)`);
  }
});

test('the manifest pins every registered source once and rejects changes to the source, boundary or parity', async () => {
  const manifest = await json('./manifest.json');
  const registered = registry.documents.filter((d) => d.as === 'source').map((d) => d.file);
  assert.deepEqual(manifest.sources.map((p) => `sources/${p.id}.json`).sort(), registered.sort());
  for (const id of modules()) {
    const written = await json(`./written/${id}.json`);
    const parity = await json(`./parity/${id}.json`);
    const sources = Object.fromEntries(await Promise.all(written.sources.map(async (s) => [s, await json(`./sources/${s}.json`)])));
    assert.deepEqual(verifiedSources(manifest, written, parity, sources), sources);
    for (const s of written.sources) {
      const changed = { ...sources, [s]: { ...sources[s], feature: null } };
      assert.throws(() => verifiedSources(manifest, written, parity, changed));
    }
    assert.throws(() => verifiedSources(manifest, { ...written, app: null }, parity, sources));
    assert.throws(() => verifiedSources(manifest, written, { ...parity, revisions: [] }, sources));
    assert.throws(() => verifiedSources(manifest, written, { ...parity, copy: {} }, sources));
  }
});

const documents = JSON.parse(String(CIRCUIT_FILES.get('/circuit/kernel/documents.json')?.[2]));
const schemaText = String(CIRCUIT_FILES.get('/circuit/.sej.schema.json')?.[2]);
const contract = holdsTo(JSON.parse(schemaText));
const textOf = (/** @type {string} */ p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const loaded = async (/** @type {string} */ file, change = (/** @type {any} */ _) => {}) => {
  const document = JSON.parse(await textOf(file.replace(/\.js$/, '.sej.json')));
  change(document);
  return loadedOf({ text: JSON.stringify(document), code: await textOf(`retirement/${file}`), contract, schema: 'schema' });
};
const failing = (/** @type {any} */ d) => d.loads.filter((/** @type {any} */ x) => !x.holds).map((/** @type {any} */ x) => x.id);

test('the list of documents is every converted one standing in the build, and each loads with all seven checks holding', async () => {
  assert.deepEqual(problems(await json('./contracts/documents.schema.json'), documents), []);
  const standing = [...CIRCUIT_FILES.values()].map(([f]) => f).filter((f, i, all) => f.endsWith('.sej.json') && all.indexOf(f) === i).map((f) => f.replace(/\.sej\.json$/, '.js'))
    // A page's part was never a file of its own, so it has no original to compare.
    .filter((f) => CIRCUIT_FILES.has('/circuit/retirement/' + f));
  assert.deepEqual(documents.documents.map((/** @type {any} */ d) => d.file).sort(), standing.sort());
  for (const { file, kind, revision } of documents.documents) {
    const d = await loaded(file);
    assert.equal(d.loads.length, 7);
    assert.deepEqual([failing(d), d.findings], [[], []], file);
    assert.deepEqual([d.kind, d.revision.n], [kind, revision], file);
  }
});

test('a document changed in what one check holds fails that check, and names the source and the place its schema finds', async () => {
  const file = documents.documents.find((/** @type {any} */ d) => d.kind === 'view').file, source = (/** @type {any} */ d) => Object.values(d.sources)[0];
  // A source's own words are no part of its shape: only its digest parts.
  assert.deepEqual(failing(await loaded(file, (d) => { source(d).intent += '.'; })), ['sources']);
  assert(failing(await loaded(file, (d) => { d.written.app.state.more = 1; })).includes('boundary'));
  assert(failing(await loaded(file, (d) => { d.parity.revisions[0].holds = false; })).includes('parity'));
  assert(failing(await loaded(file, (d) => { d.parity.copy.digest = d.parity.copy.digest.replace(/.$/, (/** @type {string} */ x) => (x === '0' ? '1' : '0')); })).includes('original'));
  assert(failing(await loaded(file, (d) => { d.boundary.approval.writing = d.boundary.approval.boundary; })).includes('approved'));
  const refused = await loaded(file, (d) => { source(d).steps[0].expression = { op: 'no-such-operator' }; });
  assert(failing(refused).includes('contract'));
  assert(refused.findings.some((/** @type {any} */ x) => x.source === refused.order.find((/** @type {string} */ id) => x.at.startsWith(`$.sources.${id}.steps[0]`)) && x.says));
});
