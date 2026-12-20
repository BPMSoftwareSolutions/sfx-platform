// The published converter's program, given the app's own request. Each function below is written by the rules and then run: what its SEJ
// answers is held to what the JavaScript answers on the same values.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { createKernel, runSource } from '../../../live-circuit/circuit/kernel/js/kernel.js';
import { standIn } from '../../../live-circuit/circuit/kernel/js/stand-in.js';
import { pressData, uiOf } from '../../../live-circuit/circuit/kernel/js/embodied.js';
import { closureOf, convertedOf, leftOf, linksIn, linkedPath } from '../../../live-circuit/circuit/agent/js/converted.js';
import { CIRCUIT } from '../compose.mjs';
import { fixturesOf } from '../catalogue.mjs';
import { providerPlan } from '../parser/binding.mjs';
import { guardOf } from '../parser/held.mjs';
import { checkParserCases, checkParserProvider, preflightParser } from '../parser/preflight.mjs';
import { graphOf } from './graph.mjs';
import { attachmentOf, linkedReader } from './linked.mjs';
import { inventory, latest, moduleProposal, qualifyModules } from './modules.mjs';

// One download for the whole file. Every reader still checks the archive's bytes itself.
const archives = new Map();
async function archive(url, options) {
  if (!archives.has(url)) archives.set(url, await (await fetch(url, options)).arrayBuffer());
  return new Response(archives.get(url).slice(0));
}
const program = await linkedReader({ fetchImpl: archive });
const frontend = { includeSource: false, model: { names: {}, types: {}, failures: [] } };
const file = (name, source) => attachmentOf({ name, path: name, source });
const read = (source, links = []) => program.read({ file: file('test/values.js', source), links, frontend });

test('parser preflight requires a current provider admitting both programs and the complete fixture list', async () => {
  // Qualify the serving program alongside the new reader during rollout.
  const earlier = await linkedReader({ fetchImpl: archive, revision: latest - 1 });
  assert.notEqual(earlier.bundleDigest, program.bundleDigest);
  const both = await linkedReader({ fetchImpl: archive, admit: [earlier.bundleDigest] });
  const selection = (address, semantics, digit) => ({ contractId: 'agent-declaration.v1', ...address,
    revision: 1, revisions: 1, current: true, digest: 'sha256:' + digit.repeat(64), declaration: { address, semantics } });
  const selected = selection(providerPlan(both).dependency.address, both.dependency, 'a');
  const provider = selection({ kind: 'PROVIDER', namespace: 'sidefx:providers', id: both.entry.providerProfileId },
    providerPlan(both, selected).provider, 'b');
  const verify = () => checkParserProvider(program, earlier.step.program, { provider, selected });
  assert.equal(verify().activeProgram, earlier.bundleDigest);
  provider.current = false;
  assert.throws(verify, /PROVIDER selection/);
  provider.current = true;
  const guard = selected.declaration.semantics.operations[0].programs.node[0].arguments[0];
  guard.value = guardOf(earlier.bundleDigest);
  assert.throws(verify, /proposed program/);
  guard.value = guardOf(program.bundleDigest);
  assert.throws(verify, /active program/);
  guard.value += ' ';
  assert.throws(verify, /Unrecognized/);
  const originals = new Map([['parse-frontend-syntax', { fixtures: [{}] }]]);
  await assert.rejects(preflightParser({ originals }, {}, []), /drop parser cases/);
});

test('parser preflight checks whole answers, rejects empty and refused cases and keeps the source out of the report', () => {
  const source = fs.readFileSync(path.join(CIRCUIT, 'dom.js'), 'utf8');
  const input = { file: file('circuit/dom.js', source), links: [], frontend };
  const expected = program.read(input);
  const replay = request => program.readPrepared({ ...request, ...structuredClone(program.declared) });
  const cases = [{ input, expected }];
  const [row] = checkParserCases(cases, replay);
  assert.equal(row.expectedBytes, Buffer.byteLength(JSON.stringify(expected)));
  assert.match(row.answerDigest, /^sha256:[a-f0-9]{64}$/);
  assert(!JSON.stringify(row).includes(input.file.content));
  assert.throws(() => checkParserCases([], replay), /required/);
  assert.throws(() => checkParserCases([{ input }], replay), /Invalid parser case 1/);
  assert.throws(() => checkParserCases([...cases, { input, expected: { ...expected, reading: {} } }], replay), /case 2 differs/);
  const broken = { ...input, file: { ...input.file, content: '!' } };
  assert.throws(() => checkParserCases([{ input: broken, expected: replay(broken) }], replay), /complete writing/);
});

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
test('a callback that also changes a value outside it stays code until its module is read whole', () => {
  const source = 'export function names(list) { const open = []; const all = list.map((x) => { if (!x.on) open.push(x.id); return x.id; }); return { all, open }; }';
  const before = program.read({ file: file('test/values.js', source), links: [], frontend: { ...frontend, revision: 30 } }).written;
  assert.ok(before.holes.length, 'the list it fills would be lost');
  assert.deepEqual(before.sources, {});
  // Revision 31 reads the module whole: the list is the page's, so the callback's push and the function's answer reach the same list.
  const { written } = read(source);
  assert.deepEqual(written.holes, []);
  assert.equal(written.controller.module, true);
  assert.deepEqual(Object.keys(written.original.out), ['names']);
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

test('deferred mutual calls become ports while an unconditional cycle stays unresolved', async () => {
  const a = "import { twice, round } from './b.js';\nexport const one = (n) => n + 1;\nexport const three = (n) => one(twice(n));\nexport const turn = (n) => (n > 9 ? n : round(n));\n";
  const b = "import { one, turn } from './a.js';\nexport const twice = (n) => one(n) * 2;\nexport const round = (n) => turn(n + 1);\n";
  const at = (name, source) => attachmentOf({ name, path: name, source });
  const input={file:at('a.js',a),links:[at('b.js',b)],frontend};
  const current=program.read(input);
  assert.deepEqual(current.written.holes,[]);
  assert.deepEqual(current.links,[]);
  assert.equal(current.written.controller.bindings.find(binding=>binding.name==='round').digest,input.links[0].digest);
  assert.ok(current.written.app.ports.turn.source);
  const unconditional=program.read({...input,file:at('a.js',a.replace('(n > 9 ? n : round(n))','round(n)'))});
  assert.ok(unconditional.links.length || unconditional.written.holes.length);
  // The old fixed-point answer still carries all callable partial ports.
  const prior=await linkedReader({revision:38,fetchImpl:archive});
  const answer=prior.read(input), w=answer.written;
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

// A form a class draws: a range and a select it sets the properties of, an option chosen only where it is the one kept, a list drawn
// with forEach, and listeners that read the control that heard them, one of them with the item it was drawn for.
const FORM = `export class Picker {
  constructor(items, sizes) { this.items = items; this.sizes = sizes; this.size = sizes[0]; this.count = 2; this.note = ''; }
  resize(size) { this.size = size; }
  show(count) { this.count = count; }
  write(item, note) { this.note = item + ': ' + note; }
  draw(root) {
    const shown = this.items.slice(0, this.count);
    const most = Math.max(...shown.map((x) => x.length), 1);
    const range = document.createElement('input');
    range.type = 'range';
    range.min = '1';
    range.max = String(this.items.length);
    range.value = String(this.count);
    range.setAttribute('aria-label', 'Count');
    range.addEventListener('input', (e) => this.show(Number(e.target.value)));
    const pick = document.createElement('select');
    pick.setAttribute('aria-label', 'Size');
    for (const s of this.sizes) {
      const o = document.createElement('option');
      o.value = s;
      o.textContent = s;
      if (s === this.size) o.selected = true;
      if (s === this.size) o.setAttribute('aria-current', 'true');
      pick.append(o);
    }
    pick.addEventListener('change', (e) => this.resize(e.currentTarget.value));
    const list = document.createElement('ul');
    shown.forEach((item, i) => {
      const li = document.createElement('li');
      li.textContent = \`\${i + 1}. \${item}\`;
      const note = document.createElement('input');
      note.setAttribute('aria-label', 'Note on ' + item);
      note.addEventListener('change', (e) => this.write(item, e.target.value));
      li.append(note);
      list.append(li);
    });
    const line = document.createElement('output');
    line.textContent = \`\${shown.length} of \${this.items.length}, longest \${most}, \${this.size}\`;
    const said = document.createElement('p');
    said.textContent = this.note;
    root.replaceChildren(range, pick, list, line, said);
  }
}
`;
const picker = (source = FORM) => program.read({ file: file('src/picker.js', source), links: [], frontend, project: { id: 'pick', operations: [], outcomes: [] } }).written;
const PICKED = { items: ['tea', 'coffee', 'cocoa'], sizes: ['S', 'M', 'L'] };
/** The form run by the kernel: what it draws, and a control pressed as the page presses it. */
async function drive(written) {
  const views = [], embody = { kernel: 'node', profile: 'embody', entry: 'embody', digest: 'embody' };
  const kernel = createKernel({ app: written.app, sources: written.sources, profiles: { embody }, hosts: { embody: request => { views.push(request.view); return { drawn: true }; } } });
  for (const v of written.app.views) kernel.mountSync(v.region, {});
  await kernel.raise('load', PICKED);
  const press = async (name, value) => { const ui = uiOf(views.at(-1), new Set()).get(name), data = pressData(ui, value); await kernel.raise(ui.port, data); return { ...ui, data }; };
  return { kernel, page: () => views.at(-1), press };
}
const said = n => (n == null ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(said).join(' ') : n.text != null ? String(n.text) : said(n.children)).replace(/\s+/g, ' ').trim();
const found = (nodes, tag) => nodes.find(n => n.tag === tag);

test('values spread into Math.max or Math.min are its rule for two, folded over them all', async () => {
  await same('export function top(values) { return Math.max(...values, 1); }', 'top', [[[3, 9, 2]], [[]], [[-5, -1]]]);
  await same('export const low = (values, cap) => Math.min(cap, ...values, ...values.map((v) => v * 2));', 'low', [[[4, 2, 8], 5], [[], 5], [[7], 3]]);
});
test('a view sets the properties of its controls, and an attribute set only where a condition holds is drawn only there', async () => {
  const w = picker();
  assert.deepEqual(w.holes, []);
  const { page } = await drive(w), [range, pick] = page();
  assert.deepEqual(range.attrs, { type: 'range', min: '1', max: '3', value: '2', 'aria-label': 'Count' });
  assert.deepEqual(pick.children.map(o => [o.attrs.value, 'selected' in o.attrs, o.attrs['aria-current'] ?? null]), [['S', true, 'true'], ['M', false, null], ['L', false, null]]);
});
test('a forEach where a class draws is the loop it stands for, with each item and its place', async () => {
  const w = picker(), { page } = await drive(w);
  assert.ok(Object.values(w.trace).flat().some(f => f.form.startsWith('op:') && f.line === FORM.split('\n').findIndex(l => l.includes('forEach')) + 1), 'the forEach is written by rule');
  assert.equal(said(found(page(), 'ul')), '1. tea 2. coffee');
  assert.equal(said(found(page(), 'output')), '2 of 3, longest 6, S');
});
test('a listener that reads its control is its own port: given what it read when the event fires, it raises the method with what that makes', async () => {
  const w = picker(), { kernel, page, press } = await drive(w), [range, pick] = page();
  for (const [control, method] of [[range.on.input, 'show'], [pick.on.change, 'resize']]) {
    assert.deepEqual(control.read, ['value']);
    const port = w.app.ports[control.port];
    assert.equal(port.commit, '');
    assert.ok(JSON.stringify(w.sources[port.source].steps).includes(`"port":"${method}"`), control.port);
  }
  await press('count', '3');
  assert.equal(kernel.state().picker.count, 3);
  assert.equal(said(found(page(), 'ul')), '1. tea 2. coffee 3. cocoa');
  await press('size', 'L');
  assert.equal(kernel.state().picker.size, 'L');
  assert.deepEqual(found(page(), 'select').children.map(o => 'selected' in o.attrs), [false, false, true]);
  // What the view already knew when it drew (the item) is carried with the press; what the control holds is read when it fires.
  const note = await press('note-on-coffee', 'hot');
  assert.deepEqual(note.data, { 0: 'coffee', value: 'hot' });
  assert.equal(kernel.state().picker.note, 'coffee: hot');
  assert.equal(said(found(page(), 'p')), 'coffee: hot');
  // A listener that reads its control and leaves code is left as code where it listens, never written with nothing read.
  const left = picker(FORM.replace('this.show(Number(e.target.value))', 'this.show(Number(e.target.value) + e.key)'));
  assert.ok(left.holes.some(h => h.text.startsWith("range.addEventListener('input'")), JSON.stringify(left.holes));
});

test('a pattern a component tests a value against is read, in its own file or one beside it', () => {
  const entry = `import { wrong } from './rules.js';
export class Field {
  constructor(name) { this.name = name; this.said = ''; }
  check(name) { this.name = name; this.said = wrong(name); }
  draw(root) { const p = document.createElement('p'); p.textContent = /^[a-z]+$/.test(this.name) ? this.said : 'x'; root.replaceChildren(p); }
}
`, beside = `export function wrong(name) { if (!/[0-9]/.test(name)) return 'Add a number.'; return ''; }\n`;
  const read = (/** @type {any} */ p) => p.read({ file: attachmentOf({ name: 'src/field.js', path: 'src/field.js', source: entry }), links: [attachmentOf({ name: 'src/rules.js', path: 'src/rules.js', source: beside })],
    frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } }, project: { id: 'field', operations: [], outcomes: [] } });
  const { written } = read(program);
  assert.deepEqual(written.holes, []);
  const patterns = [...JSON.stringify(written.sources).matchAll(/"op":"matches-all","pattern":"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
  assert.deepEqual([...new Set(patterns)].sort(), ['[0-9]', '^[a-z]+$']);
});
