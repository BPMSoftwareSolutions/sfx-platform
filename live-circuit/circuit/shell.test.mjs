// The one shell's suite, the same for the web and desktop apps (sfx-website design
// sfx-platform-web-desktop-application-parity at 566d6a7f). It reads shell/registry.json and the contracts as data: every
// file in shell/ is registered once and served at /circuit/shell/<file>; every contract is one the checker reads in full;
// every registered document holds its contract; every glyph the navigation, a shell or a block names is in the console's
// sprite; the navigation and both shells break none of the rules no schema can say; the observed pages expect 204 cells,
// 3 pages × 2 apps; and each observed page draws the shell, and none of the bars or section panels it drew of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { problems, unknown } from './contract-check.js';
import { CIRCUIT_FILES } from './web-assets.mjs';
import { iconNames } from './console-data.js';
import { OBSERVED, rulesOf, expectedOf } from './shell-parity.mjs';
import { safeReturn } from './access-policy.mjs';
import { featureOfGherkin } from './sej/js/feature.js';
import { foldOf, folding, openOf } from './shell.js';

const circuit = new URL('./', import.meta.url), home = new URL('./shell/', import.meta.url), consoleHome = new URL('./console/', import.meta.url);
const read = async (file, at = home) => JSON.parse(await readFile(new URL(file, at), 'utf8'));
const text = file => readFile(new URL(file, circuit), 'utf8');
async function shellEntry(page, moduleName, ...sourceChecks) {
  const url = '/circuit/' + moduleName;
  assert.match(await text(page), new RegExp('<script type="module" src="' + url.replaceAll('.', '\\.') + '">'));
  const asset = CIRCUIT_FILES.get(url);
  assert.ok(asset, url);
  const [file, type, generated] = asset;
  assert.match(type, /^text\/javascript\b/);
  if (!generated) assert.equal(file, moduleName);
  else {
    assert.equal(file, moduleName.replace(/\.js$/, '.sej.json'));
    assert.equal(CIRCUIT_FILES.get('/circuit/' + file)?.[0], file);
    assert.match(generated.toString(), /\b(?:bootDocument|startDocument)\(/);
    assert.ok(generated.includes(JSON.stringify('/circuit/' + file)));
    const copy = 'retirement/' + moduleName;
    assert.equal(CIRCUIT_FILES.get('/circuit/' + copy)?.[0], copy);
    const bundle = await read(file, circuit);
    assert.equal(bundle.file, moduleName);
    assert.equal(bundle.parity.copy.path, copy);
    assert.equal(bundle.evidence.scenario.entry, page);
    assert.ok(bundle.boundary.callers['circuit/' + page].includes(bundle.written.original.call));
    assert.ok(bundle.proof.passed.includes('script'));
  }
  const original = await text(generated ? 'retirement/' + moduleName : moduleName);
  for (const pattern of sourceChecks) assert.match(original, pattern, moduleName);
}
const registry = await read('registry.json'), consoleRegistry = await read('registry.json', consoleHome);
const listed = ['registry.json', ...registry.documents.map(d => d.file), ...registry.contracts, ...(registry.features ?? [])];
const filesIn = async dir => (await readdir(dir, { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => path.join(e.parentPath, e.name));
const contractOf = file => registry.contracts.includes(file) ? read(file) : read(file, consoleHome);
const loaded = await Promise.all(registry.documents.map(async d => ({ ...d, doc: await read(d.file) })));
const nav = loaded.find(d => d.as === 'navigation').doc;
const shells = Object.fromEntries(loaded.filter(d => d.as === 'shell').map(d => [d.doc.client, d.doc]));

test('the registry lists every file in the shell folder once, and the gateway serves each', async () => {
  const onDisk = (await filesIn(home)).map(f => path.relative(fileURLToPath(home), f).replaceAll('\\', '/'));
  assert.deepEqual(new Set(onDisk), new Set(listed));
  assert.equal(new Set(listed).size, listed.length);
  for (const file of listed) assert.equal(CIRCUIT_FILES.get('/circuit/shell/' + file)?.[0], 'shell/' + file, file);
});

test("the shell's interface decisions are Gherkin features, written before they were built, registered and served as text", () => {
  assert.ok(registry.features?.length, 'the shell keeps its interface decisions as features');
  for (const file of registry.features) {
    assert.deepEqual(CIRCUIT_FILES.get('/circuit/shell/' + file), ['shell/' + file, 'text/plain; charset=utf-8'], file);
  }
});

const fold = (await Promise.all((registry.features ?? []).map(async file => featureOfGherkin(await readFile(new URL(file, home), 'utf8')).spec)))
  .find(f => f?.id === 'fold-place-list.v1');

test("the Coding agent's list stands open while nothing is chosen, and folds to its tab while one is open (list-open, fold-list)", () => {
  assert.ok(fold, 'the fold feature parses');
  assert.deepEqual(fold.scenarios.map(s => s.id), ['list-open', 'fold-list', 'slide-list', 'fold-list-again', 'pin-list']);
  const nothing = { items: [], current: null, groups: { items: [{ id: 'p1', current: false }] } };
  const project = { ...nothing, groups: { items: [{ id: 'p1', current: true }] } };
  const conversation = { ...nothing, current: 'c1' };
  assert.equal(openOf(nothing), null);
  assert.equal(openOf(project), 'p1');
  assert.equal(openOf(conversation), 'c1');
  const kept = { slid: false, pinned: false };
  assert.equal(foldOf(nothing, kept), 'open', 'list-open: nothing chosen, the list stands open');
  assert.equal(foldOf(project, kept), 'folded', 'fold-list: a project open, the list folds to its tab');
  assert.equal(foldOf(conversation, kept), 'folded', 'a conversation open, the list folds to its tab');
});

test('pressing the tab slides the list out beside the page, and choosing another item or pressing in the page folds it again (slide-list, fold-list-again)', () => {
  const project = { current: null, groups: { items: [{ id: 'p1', current: true }] } }, conversation = { current: 'c1', groups: { items: [] } };
  const slid = folding({ slid: false, pinned: false }, { tab: true });
  assert.equal(foldOf(project, slid), 'slid', 'slide-list: the tab slides it out');
  assert.equal(foldOf(project, folding(slid, { open: { was: 'p1', now: 'p1' } })), 'slid', 'the same item stays open: it stays out');
  assert.equal(foldOf(conversation, folding(slid, { open: { was: 'p1', now: 'c1' } })), 'folded', 'fold-list-again: another item chosen, it folds back');
  assert.equal(foldOf(project, folding(slid, { page: true })), 'folded', 'a press in the page folds it back');
});

test('pinned, the list stays open as items are opened until it is unpinned, the pin kept on this device (pin-list)', () => {
  const project = { current: null, groups: { items: [{ id: 'p1', current: true }] } }, conversation = { current: 'c1', groups: { items: [] } };
  const pinned = folding(folding({ slid: false, pinned: false }, { tab: true }), { pin: true });
  assert.equal(foldOf(project, pinned), 'open');
  const moved = folding(pinned, { open: { was: 'p1', now: 'c1' } });
  assert.equal(foldOf(conversation, moved), 'open', 'another item opened, a pinned list stays open');
  assert.equal(foldOf(conversation, folding(moved, { pin: true })), 'folded', 'unpinned, it folds to its tab');
  const agent = nav.places.find(p => p.id === 'agent').list.fold;
  assert.match(agent.key, /^sfx\.[a-z.]+$/, 'the pin is kept on the device under its own key');
});

test("only the Coding agent's list folds: it draws its tab and its pin, each marked for the parity check, and no other place's sections fold", () => {
  assert.deepEqual(nav.places.filter(p => p.list?.fold).map(p => p.id), ['agent']);
  const list = JSON.stringify(loaded.find(d => d.doc.id === 'pp-list').doc.parts), sections = JSON.stringify(loaded.find(d => d.doc.id === 'pp-sections').doc.parts);
  assert.match(list, /"data-pp-list-fold":"@fold"/);
  assert.match(list, /"data-pp-list-tab":"@tab"/);
  assert.match(list, /"data-pp-list-pin":"@pin"/);
  assert.doesNotMatch(sections, /data-pp-list-(fold|tab|pin)/);
});

test('the gateway serves the shell, its engine and its data module', () => {
  for (const file of ['shell.css', 'shell.js', 'shell-data.js']) assert.equal(CIRCUIT_FILES.get('/circuit/' + file)?.[0], file, file);
});

test('one navigation, a shell for each app, and the block types both draw', () => {
  assert.equal(loaded.filter(d => d.as === 'navigation').length, 1);
  assert.deepEqual(Object.keys(shells).sort(), ['desktop', 'web']);
  for (const d of loaded.filter(d => d.as === 'block')) assert.equal(d.file, `data/blocks/${d.doc.id}.json`, d.file);
});

test("every console contract the registry names is one of the console's own", () => {
  for (const file of registry.console) assert(consoleRegistry.contracts.includes(file), file);
});

for (const file of registry.contracts) test(file + ' is JSON Schema 2020-12 the checker reads in full', async () => {
  const contract = await read(file);
  assert.equal(contract.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(unknown(contract), []);
});

for (const d of [{ file: 'registry.json', doc: null }, ...loaded]) test(d.file + ' holds the contract it names', async () => {
  const doc = d.doc ?? await read(d.file);
  assert(registry.contracts.includes(doc.$schema) || registry.console.includes(doc.$schema), doc.$schema);
  assert.deepEqual(problems(await contractOf(doc.$schema), doc), []);
});

test("every glyph the navigation, a shell or a block names is in the console's sprite", () => {
  const named = new Set(), walk = (v, key) => {
    if (Array.isArray(v)) v.forEach(x => walk(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k !== 'slots') walk(x, k); }
    else if (typeof v === 'string' && (key === 'glyph' || key === 'icon') && !v.startsWith('@')) named.add(v);
  };
  for (const d of loaded) walk(d.doc);
  assert(named.size > 20, 'the shell names its glyphs');
  for (const g of named) assert(iconNames.includes(g), g);
});

test('the navigation and both shells break none of the rules no schema can say', () => {
  assert.deepEqual(rulesOf(nav, shells), []);
});

test('the observed pages expect 252 cells in each app: 504, 7 pages × 2 apps', () => {
  const counts = OBSERVED.map(p => Object.values(expectedOf(nav, p)).filter(v => v !== null).length);
  assert.deepEqual(counts, [37, 37, 36, 35, 37, 35, 35]);
  assert.equal(counts.reduce((a, b) => a + b, 0) * Object.keys(shells).length, 504);
});

test("the bar marks each of its slots with the slot's name, never with what it holds now", () => {
  const bar = loaded.find(d => d.doc.id === 'pp-bar').doc, marked = [];
  const walk = n => { if (n && typeof n === 'object') { if (n.attrs?.['data-pp-bar']) marked.push([n.attrs['data-pp-bar'], n.attrs['data-pp-label']]); Object.values(n).forEach(walk); } };
  walk(bar.parts ?? bar);
  assert(marked.length >= nav.bar.length);
  // What a slot holds (the workspace's environment, who is signed in, until when) changes as the session is read; its
  // name does not.
  const held = ['@environment', '@who', '@workspace', '@expires'];
  for (const [id, label] of marked) assert(!held.includes(label), `the bar's ${id} is marked with what it holds, ${label}`);
});

test('every command the navigation gives keys has them on both platforms, and none shares them with another', () => {
  const seen = new Map();
  for (const c of nav.commands.filter(c => c.keys)) {
    assert(c.keys.pc && c.keys.mac, c.id);
    assert(!seen.has(c.keys.pc), `${c.id} and ${seen.get(c.keys.pc)} share ${c.keys.pc}`);
    seen.set(c.keys.pc, c.id);
  }
});

// Every place the rail names has a page at its address in the web app: the place's own page where the web draws it, and
// otherwise the place's head under the shell, saying where it is drawn instead.
test('the web serves every place and section the rail and sections name, at its address', () => {
  const pages = new Set(['explorer.html', 'workbench.html', 'api-catalogue.html', 'agent.html', 'estate-foundry.html', 'run-analysis.html', 'place.html']);
  for (const p of nav.places) for (const section of p.sections?.map(s => s.id) ?? [null]) {
    const address = p.address.replace('{section}', section ?? '');
    assert(pages.has(CIRCUIT_FILES.get(address)?.[0]), address);
    assert.equal(safeReturn(address), address, 'signing in returns to ' + address);
  }
  // Explorer's Verify and Ledger are the verification page's, at its addresses; its other views and Maintenance's are their place's page.
  const own = { verify: 'verification.html', ledger: 'verification.html' };
  for (const [place, page] of [['explorer', 'explorer.html'], ['maintenance', 'workbench.html']])
    for (const view of nav.places.find(p => p.id === place).views.items) {
      assert.equal(CIRCUIT_FILES.get(view.address)?.[0], own[view.id] ?? page, view.address);
      assert.equal(safeReturn(view.address), view.address, 'signing in returns to ' + view.address);
    }
});

// Projects, Providers, Build and Services draw their bodies under the place page's head in both apps, from one module:
// no app sends a person to the other to use a place.
test('both apps draw every place, the place page its head and its body from one module', async () => {
  for (const [client, shell] of Object.entries(shells)) assert(!('elsewhere' in shell), `${client} names a place it does not draw`);
  await shellEntry('place.html', 'place.js', /mountShell\(/);
  const html = await text('place.html'), body = await text('places/places.mjs');
  assert.match(html, /<script type="module" src="\/circuit\/places\/places\.mjs"><\/script>/);
  for (const css of ['places', 'projects']) assert.match(html, new RegExp(`<link rel="stylesheet" href="/circuit/places/${css}\\.css">`));
  for (const address of ['/circuit/providers', '/circuit/build', '/circuit/services']) assert.match(body, new RegExp(`at === '${address}'`), address);
  assert(body.includes(String.raw`/^\/circuit\/projects\/([a-z-]+)$/`), 'Projects draws at each of its sections');
  assert.doesNotMatch(body, /desktop app|\/download/i);
  for (const file of ['places', 'contracts', 'drafts', 'service-map', 'project-model', 'projects'].map(n => `places/${n}.mjs`).concat('places/places.css', 'places/projects.css'))
    assert(CIRCUIT_FILES.get('/circuit/' + file)?.[0] === file, file);
  assert.equal(CIRCUIT_FILES.get('/circuit/places/catalog.json')?.[1], 'application/json; charset=utf-8');
});

test("signing in on the web is the shell's sign-in sheet, over the shell, returning to the page asked for", async () => {
  const html = await text('login.html');
  assert.match(html, /<link rel="stylesheet" href="\/circuit\/shell\.css">/);
  await shellEntry('login.html', 'login.js', /mountShell\(/, /safeReturn\(/);
});

// The pages the parity check observes draw the shell, and none of the bars or section panels they drew of their own.
test('Maintenance and the API catalogue draw the shell framed: no brand, theme or view switch of their own', async () => {
  for (const [html, page, place] of [['workbench.html', 'workbench/js/page.js', 'maintenance'], ['api-catalogue.html', 'api-catalogue/js/page.js', 'api-catalogue']]) {
    const source = await text(html), js = await text(page);
    assert.match(source, /<link rel="stylesheet" href="\/circuit\/shell\.css">/, html);
    assert.doesNotMatch(source, /<header|<nav|<footer/, html);
    assert.match(js, new RegExp(`mountShell\\(\\{ place: '${place}'`), page);
    // The toolbar is framed: the shell's bar holds the brand and the theme, its trail the views.
    assert.match(js, /framed: true|initial\([^)]*framed/, page);
  }
  // The retired ontology screens are gone: one Maintenance page answers /circuit/ontology.
  for (const gone of ['ontology.html', 'ontology.js', 'ontology/registry.json']) assert(![...CIRCUIT_FILES.values()].some(([f]) => f === gone), gone);
});

// The coding agent draws the shell, its conversations in the shell's list, and only the conversation's own toolbar: no brand, theme,
// rail or list of its own.
test("the coding agent draws the shell, its conversations as the shell's list, and no brand, theme or side panel of its own", async () => {
  const html = await text('agent.html'), js = await text('retirement/agent/js/page.js'), app = await text('agent/js/app.js');
  assert.match(html, /<link rel="stylesheet" href="\/circuit\/shell\.css">/);
  assert.doesNotMatch(html, /<header|<nav|<footer|<aside/);
  // The shell is mounted by the page's opening, at the agent's place: agent/opening.test.mjs opens it and reads the place it stands at.
  assert.match(js, /openSej\('agent\/js\/opening\.sej\.json'\)\)\.open\(/);
  assert.match(js, /shell\.list\(/);
  assert.doesNotMatch(app, /wb-rail|wb-side|wb-brand|data-theme-choice|sfx\.console\.theme/);
  const agent = nav.places.find(p => p.id === 'agent');
  assert(agent.list && !agent.sections && !agent.views, 'the agent place lists conversations, and has no sections or views');
});

test('Explorer and the experience draw the shell, and no header, footer, switch or theme of their own', async () => {
  const html = await text('explorer.html'), explorer = await text('explorer.js');
  assert.match(html, /<link rel="stylesheet" href="\/circuit\/shell\.css">/);
  assert.doesNotMatch(html, /region-header|region-footer|id="experience-head"/);
  assert.match(explorer, /mountShell\(/);
  assert.doesNotMatch(explorer, /mountFooter|headerSlots/);
  // The switch between the views is the shell's trail's, and the theme the shell's bar's.
  const experience = await read('registry.json', new URL('./experience/', import.meta.url));
  assert(!experience.documents.some(d => /(experience-switch|themes)\.json$/.test(d.file)), 'the experience switch and themes blocks are retired');
  assert.doesNotMatch(await text('console/data/blocks/run-strip.json'), /"data-strip-act": "theme"/);
  for (const file of ['maintenance.js', 'experience.js', 'live-watch.js']) assert.doesNotMatch(await text(file), /sfx\.console\.theme|experience-switch|data-theme-choice/, file);
  // The run strip says what it is and each of its controls, for the parity check.
  const strip = await text('console/data/blocks/run-strip.json');
  assert.match(strip, /"data-pp-strip": "@label"/);
  assert.equal(strip.match(/"data-pp-control"/g)?.length, 8, 'run (twice), replay, pause, step (as one list, twice), seek, speed, live (twice)');
  // Speed is mounted before the run's rates are read, as every control is: it says why it cannot act, never disappears.
  const path = (n, want, up = []) => n && typeof n === 'object' ? (n.attrs?.['data-pp-control'] === want ? [...up, n]
    : Object.values(n).reduce((found, c) => found ?? path(c, want, [...up, n]), null)) : null;
  const speed = path(JSON.parse(strip), '@speed-label');
  assert(speed, 'the strip marks Speed');
  assert.deepEqual(speed.filter(n => 'when' in n || 'each' in n).map(n => n.when ?? n.each), [], 'Speed is drawn in every state');
  assert.match(JSON.stringify(speed.at(-1)), /"disabled":"@speed-why","title":"@speed-why"/);
});
