// The published converter's program, given the app's own request. Each function below is written by the rules and then run: what its SEJ
// answers is held to what the JavaScript answers on the same values.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { createKernel, runSource } from '../../../live-circuit/circuit/kernel/js/kernel.js';
import { standIn } from '../../../live-circuit/circuit/kernel/js/stand-in.js';
import { closureOf, convertedOf, leftOf, linksIn, linkedPath } from '../../../live-circuit/circuit/agent/js/converted.js';
import { CIRCUIT } from '../compose.mjs';
import { fixturesOf } from '../catalogue.mjs';
import { graphOf } from './graph.mjs';
import { attachmentOf, linkedReader } from './linked.mjs';
import { inventory, latest, moduleProposal, qualifyModules } from './modules.mjs';

// One download for the whole file. Every reader still checks the archive's bytes itself.
let bytes;
async function archive(url, options) {
  bytes ??= await (await fetch(url, options)).arrayBuffer();
  return new Response(bytes.slice(0));
}
const program = await linkedReader({ fetchImpl: archive });
const frontend = { includeSource: false, model: { names: {}, types: {}, failures: [] } };
const file = (name, source) => attachmentOf({ name, path: name, source });
const read = (source, links = []) => program.read({ file: file('test/values.js', source), links, frontend });

/** A file's exports as JavaScript and as its SEJ, run on the same values. */
async function both(source, links = []) {
  const { written, code } = read(source, links);
  assert.equal(code, null);
  assert.deepEqual(written.holes, []);
  const code64 = Buffer.from(source).toString('base64');
  const kernel = createKernel({ app: written.app, sources: written.sources, profiles: {}, hosts: {}, synchronous: true });
  return { original: await import('data:text/javascript;base64,' + code64), sej: standIn(written, () => kernel) };
}
async function same(source, name, calls) {
  const { original, sej } = await both(source);
  for (const args of calls) assert.deepEqual(sej[name](...args), JSON.parse(JSON.stringify(original[name](...args) ?? null)), name + JSON.stringify(args));
}

test('+ joins when either side is text and adds when neither is, whatever the code shows of them', async () => {
  await same("export const local = (id, of) => String(id).startsWith(of + '.') ? String(id).slice(of.length + 1) : String(id);", 'local', [['a.b', 'a'], ['c', 'a']]);
  await same("export function plus(a, b) { return a + b; }", 'plus', [[1, 2], ['1', 2], [1, '2'], ['a', 'b'], [0.5, 0.25]]);
  await same("export function line(o) { return o.step + '.' + o.path + ' ' + o.n; }", 'line', [[{ step: 'a', path: 'b', n: 3 }]]);
});
test('an empty list or record counts as true, and nothing, zero and empty text as false', async () => {
  const values = [[[]], [{}], [[1]], [null], [0], [1], [''], ['x'], [false], [true]];
  await same('export function held(v) { return v ? 1 : 2; }', 'held', values);
  await same('export function not(v) { return !v; }', 'not', values);
  await same('export function kept(v) { return v || "none"; }', 'kept', values);
  await same('export function both(v) { return v && "some"; }', 'both', values);
  await same('export function some(list) { return list.filter((x) => x.on).length; }', 'some', [[[{ on: [] }, { on: {} }, { on: 0 }, { on: null }]]]);
});
test('an optional chain stops at the first value that is not there', async () => {
  await same('export const last = (s) => s.conv?.turns.at(-1) ?? null;', 'last', [[{ conv: null }], [{ conv: { turns: [1, 2] } }], [{}]]);
  await same('export const count = (s) => s.list?.length ?? 0;', 'count', [[{}], [{ list: [1] }], [{ list: [] }]]);
});
test('a missing key finds nothing', async () => {
  await same('export function profile(k, id) { return k?.profiles?.[id]?.kernel ?? null; }', 'profile', [[{ profiles: { a: { kernel: 'node' } } }, 'a'], [{ profiles: { a: {} } }, null], [null, 'a'], [{}, 'a']]);
});
test('a callback that also changes a value outside it stays code', () => {
  const { written } = read('export function names(list) { const open = []; const all = list.map((x) => { if (!x.on) open.push(x.id); return x.id; }); return { all, open }; }');
  assert.ok(written.holes.length, 'the list it fills would be lost');
  assert.deepEqual(written.sources, {});
});

test('the twenty-five pinned cases answer the same through this program', () => {
  for (const { input, expected } of fixturesOf()) {
    const { mapping } = program.declared;
    assert.ok(mapping.writes.revisions.some(r => r.n === latest));
    const answer = program.read({ file: { ...input.file, path: input.file.name }, links: [], frontend });
    assert.deepEqual(answer.reading, expected.reading, input.file.name);
  }
});
test('a command that still declares earlier rules is answered as before by the newest program', async () => {
  const before = moduleProposal(22).definition.semantics.frontend, earlier = await qualifyModules(22, archive);
  for (const [name, source] of [['test/a.js', 'export function held(v) { return v ? 1 : 2; }'], ['src/panel.js', PANEL], ['test/b.js', "export const line = (a) => a + '.';"]]) {
    const answer = program.read({ file: file(name, source), links: [], frontend, declared: { mapping: before, authority: { id: 'earlier', revision: 22, canonical: 'sha256:0' } } });
    assert.deepEqual(answer.written, earlier.read(name, source, { ...frontend, revision: 22 }).written, name);
  }
});
test('it measures every attached file itself', () => {
  const ask = (own, links = []) => program.read({ file: own, links, frontend }).code;
  const good = file('test/a.js', 'export const a = 1;');
  assert.equal(ask({ ...good, digest: good.digest.replace(/.$/, c => c === '0' ? '1' : '0') }), 'DIGEST_MISMATCH');
  assert.equal(ask({ ...good, content: '!' }), 'INVALID_ATTACHMENT');
  assert.equal(ask(good, [{ ...good, path: 'b.js', content: file('', 'other').content }]), 'DIGEST_MISMATCH');
  assert.equal(ask(file('test/a.js', 'export const = ;')), 'INVALID_SYNTAX');
});

const served = async p => {
  for (const at of [p, 'retirement/' + p]) if (fs.existsSync(path.join(CIRCUIT, at))) return fs.readFileSync(path.join(CIRCUIT, at), 'utf8').replaceAll('\r\n', '\n');
  return null;
};
const listed = new Map([...inventory({ includeRetired: true })].map(([id, at]) => [path.relative(CIRCUIT, at).split(path.sep).join('/').replace(/^retirement\//, ''), id]));
async function asked(id) {
  const p = [...listed].find(([, of]) => of === id)[0], held = await closureOf(p, served);
  const attached = ([at, source]) => attachmentOf({ name: listed.get(at) ?? 'client/' + at, path: at, source });
  return { p, code: held.get(p), answer: program.read({ file: attached([p, held.get(p)]), links: [...held].filter(([at]) => at !== p).map(attached), frontend }) };
}
test('a file read with the files it links to is written as the local tool writes it', async () => {
  const reader = await qualifyModules(latest, archive), files = ['circuit/execution-cursor.js', 'sej/from-sej.js', 'circuit/console-scene.js', 'run-analysis-views/trends.js', 'sql/sql-grid.js'].filter(id => inventory().has(id));
  const graph = await graphOf(reader, files);
  assert.ok(files.length > 2);
  for (const id of files) {
    const local = graph.write(id, { ...frontend, revision: latest }).answer, { answer } = await asked(id);
    assert.deepEqual(answer.written, local.written, id);
    assert.deepEqual(answer.links.map(x => x.dependency).sort(), graph.unresolved(id).map(x => x.dependency).sort(), id);
  }
});
test('what came back is drawn as it stands: whole functions, what is left by kind, and no proof it does not have', async () => {
  const { answer, code, p } = await asked('sej/model.js'), d = convertedOf({ answer, code, path: p, run: 'r' });
  assert.deepEqual([d.whole, d.functions, d.holes.length], [5, 5, 0]);
  assert.deepEqual([...d.order].sort(), Object.keys(answer.written.sources).sort());
  assert.deepEqual([d.fixtures, d.examples], [[], []]);
  const dom = await asked('circuit/dom.js'), left = leftOf(convertedOf({ ...dom, path: dom.p, run: 'r' }));
  assert.equal(left.reduce((n, x) => n + x.count, 0), dom.answer.written.holes.length);
  assert.ok(left.every(x => x.lines.every(line => line > 0 && line <= dom.code.split('\n').length)));
});
test('links are followed as the page finds them', () => {
  assert.deepEqual(linksIn("import a, { b } from './a.js';\nimport {\n  c,\n} from '../c.js';\nexport * from '/circuit/d.js';\nimport './e.js';\nconst x = 'import y from \"./no.js\"';"), ['./a.js', '../c.js', '/circuit/d.js', './e.js']);
  assert.equal(linkedPath('agent/js/page.js', '../../sej/js/sej.js?v=1'), 'sej/js/sej.js');
  assert.equal(linkedPath('page.js', 'store-inventory'), null);
});

// Two files: a panel that keeps state and draws itself, and the lookup beside it, which asks a package for an operation.
const PANEL = `import { unitsAt } from './units.js';
export class Panel {
  constructor(part, places) { this.part = part; this.places = places; this.place = places[0].id; this.stock = null; }
  choose(place) { this.place = place; this.stock = null; }
  async check() { this.stock = await unitsAt(this.place, this.part); }
  draw(root) {
    const list = document.createElement('div');
    list.setAttribute('role', 'group');
    for (const p of this.places) {
      const pick = document.createElement('button');
      pick.textContent = p.name;
      pick.setAttribute('aria-pressed', String(p.id === this.place));
      pick.addEventListener('click', () => this.choose(p.id));
      list.append(pick);
    }
    const ask = document.createElement('button');
    ask.type = 'submit';
    ask.textContent = 'Check';
    ask.addEventListener('click', () => this.check());
    const line = document.createElement('output');
    line.textContent = this.stock ? inWords(this.stock) : 'Pick a place.';
    root.replaceChildren(list, ask, line);
  }
}
function inWords(stock) { return \`\${stock.units} available\`; }
`;
const UNITS = `import { ledger } from 'place-ledger';
export async function unitsAt(place, part) {
  const found = await ledger.read({ place, sku: part.sku });
  return { units: (found.held ?? 0) - (found.kept ?? 0) };
}
`;
const operations = [{ module: 'place-ledger', call: 'ledger.read', step: 'ledger-read', provider: 'read-place-ledger', effect: 'read' }];
const units = { op: 'path', path: 'answer.panel.stock.units' };
const outcomes = [{ source: 'parts-check', id: 'NONE', when: { op: 'equals', left: units, right: 0 } }, { source: 'parts-check', id: 'SOME', when: { op: 'greater-than', left: units, right: 0 } }];
const component = (links, more = {}) => program.read({ file: file('src/panel.js', PANEL), links, frontend, project: { id: 'parts', operations, outcomes, ...more } }).written;
function opened(written, answer) {
  const asked = [], drawn = [], profile = id => ({ kernel: 'node', profile: id, entry: id, digest: id });
  const kernel = createKernel({ app: written.app, sources: written.sources, profiles: { 'read-place-ledger': profile('read-place-ledger'), embody: profile('embody') },
    hosts: { 'read-place-ledger': request => { asked.push(request); return answer; }, embody: request => { drawn.push(request); return { drawn: true }; } } });
  return { kernel, asked, drawn };
}

test('a class is its own machine: each method a port on what it keeps, and the method that draws its view', () => {
  const w = component([file('src/units.js', UNITS)]);
  assert.deepEqual(w.holes, []);
  assert.equal(w.original.kind, 'component');
  assert.deepEqual(Object.keys(w.sources).sort(), ['parts-check', 'parts-choose', 'parts-draw', 'parts-load']);
  assert.deepEqual(w.app.state, { panel: null });
  assert.equal(w.app.views[0].source, 'parts-draw');
  const text = JSON.stringify(w.sources['parts-draw']);
  // A press raises the method's own port, with what the listener called it with.
  assert.ok(text.includes('"port":"choose"') && text.includes('"port":"check"') && text.includes('aria-pressed') && text.includes('"type":"submit"'));
});
test('an operation of a package is a step that requires its provider, credited to the file that calls it', () => {
  const w = component([file('src/units.js', UNITS)]), [step] = w.sources['parts-check'].steps;
  assert.deepEqual([step.name, step.provider], ['ledger-read-1', 'read-place-ledger']);
  assert.deepEqual(w.original.requires.map(({ call, provider, file: at, line }) => [call, provider, at, line]), [['ledger.read', 'read-place-ledger', 'src/units.js', 3]]);
  assert.ok(w.trace['parts-check'].some(f => f.by === 'binding' && f.file === 'src/units.js' && f.line === 3));
});
test('a package or a file nobody has bound stays at its call, and is named', () => {
  const unbound = component([file('src/units.js', UNITS)], { operations: [] });
  assert.ok(unbound.holes.some(h => h.file === 'src/units.js' && h.line === 3 && h.text.includes('ledger.read')));
  assert.equal(unbound.original.requires[0].provider, null);
  const missing = component([]);
  assert.deepEqual(missing.original.requires, [{ from: 'src/units.js', name: 'unitsAt', line: 1, file: 'src/panel.js', missing: true }]);
  assert.ok(missing.holes.some(h => h.text.startsWith('unitsAt')));
});
test('its circuits run on a fixture and end where the project says a run can end', async () => {
  const w = component([file('src/units.js', UNITS)]), given = { part: { sku: 'A-1' }, places: [{ id: '4', name: 'Four' }, { id: '2', name: 'Two' }] };
  for (const [answer, outcome, units] of [[{ held: 14, kept: 2 }, 'SOME', 12], [{ held: 3, kept: 3 }, 'NONE', 0], [{}, 'NONE', 0]]) {
    const { kernel, asked } = opened(w, answer);
    await kernel.raise('load', given);
    await kernel.raise('choose', { place: '2' });
    const { run } = await kernel.raise('check', {});
    assert.equal(run.caught, null);
    assert.equal(run.outcome, outcome);
    assert.deepEqual(asked, [{ place: '2', sku: 'A-1' }]);
    assert.equal(kernel.state().panel.stock.units, units);
  }
});
test('its view draws what it keeps, and says so after a run', async () => {
  const w = component([file('src/units.js', UNITS)]), { kernel } = opened(w, { held: 14, kept: 2 });
  const words = n => n == null ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(words).join(' ') : n.text != null ? String(n.text) : words(n.children);
  async function drawn() {
    let request;
    const run = await runSource(w.sources['parts-draw'], { panel: kernel.state().panel }, { resolve: (_, asked) => { request = asked; return { answer: { drawn: true } }; },
      contractsOf: () => ({ request: null, answer: null }), resolutionOf: () => ({}), world: w.sources });
    assert.equal(run.caught, null);
    return request.view;
  }
  await kernel.raise('load', { part: { sku: 'A-1' }, places: [{ id: '4', name: 'Four' }, { id: '2', name: 'Two' }] });
  const before = await drawn();
  assert.match(words(before), /Four Two Check Pick a place\./);
  assert.deepEqual(before[0].children.map(b => [b.attrs['aria-pressed'], b.on.click.with]), [['true', { place: '4' }], ['false', { place: '2' }]]);
  await kernel.raise('check', {});
  assert.match(words(await drawn()), /12 available/);
});
test('a class converted from the list is counted by its ports and its view', () => {
  const answer = program.read({ file: file('src/panel.js', PANEL), links: [file('src/units.js', UNITS)], frontend }), d = convertedOf({ answer, code: PANEL, path: 'src/panel.js', run: 'r' });
  // No project says who answers ledger.read, so the check is the one port left as code.
  assert.deepEqual([d.kind, d.functions, d.whole], ['component', 4, 3]);
});

test('files that link to each other link function by function, and one that truly goes round stays code', async () => {
  const a = "import { twice, round } from './b.js';\nexport const one = (n) => n + 1;\nexport const three = (n) => one(twice(n));\nexport const turn = (n) => (n > 9 ? n : round(n));\n";
  const b = "import { one, turn } from './a.js';\nexport const twice = (n) => one(n) * 2;\nexport const round = (n) => turn(n + 1);\n";
  const at = (name, source) => attachmentOf({ name, path: name, source });
  const answer = program.read({ file: at('a.js', a), links: [at('b.js', b)], frontend }), w = answer.written;
  assert.deepEqual(Object.keys(w.app.ports).filter(p => w.app.ports[p].source).sort(), ['one', 'three']);
  assert.ok(w.holes.every(h => h.source.endsWith('-turn') || h.node === 'ImportSpecifier'), JSON.stringify(w.holes));
  assert.deepEqual(answer.links.map(x => x.names), [['round']]);
  // What it runs in the other file comes with it, so it can be run where it stands.
  const sources = { ...w.sources, ...answer.linked.sources }, api = standIn({ app: w.app, original: { ...w.original, out: { three: w.original.out.three } } },
    () => createKernel({ app: w.app, sources, profiles: {}, hosts: {}, synchronous: true }));
  for (const n of [0, 1, 2.5]) assert.equal(api.three(n), (n + 1) * 2 + 1);
});

test('a project whose entry fills its first parameter reads as a view, with the file beside it in place and every form named by its file', () => {
  const at = (name, source) => attachmentOf({ name, path: name, source });
  const DOM = "export function el(tag, props = {}, children = []) {\n  const node = document.createElement(tag);\n  for (const [k, v] of Object.entries(props)) { if (k === 'text') node.textContent = v; else node.setAttribute(k, v); }\n  for (const c of children) node.append(c);\n  return node;\n}\n";
  const LIST = "import { el } from './dom.js';\nexport function drawList(root, items, pick) {\n  const rows = items.map((item) => { const b = el('button', { text: item.name }); b.addEventListener('click', () => pick(item.id)); return b; });\n  root.replaceChildren(el('h2', { text: 'Items' }), ...rows);\n}\n";
  const answer = program.read({ file: at('list.js', LIST), links: [at('dom.js', DOM)], frontend, project: { id: 'list', operations: [], outcomes: [] } }), w = answer.written;
  assert.equal(w.original.kind, 'view');
  assert.deepEqual(w.original.imports, [{ file: 'list.js', line: 1, from: './dom.js', names: ['el'], to: 'dom.js', missing: false }]);
  const forms = Object.values(w.trace).flat();
  assert.ok(forms.every(f => !f.line || f.file), 'every form with a line names its file');
  assert.ok(forms.some(f => f.file === 'list.js' && f.span) && forms.some(f => f.form === 'draw:listen' && f.port), 'spans, and the port a listener raises');
});
