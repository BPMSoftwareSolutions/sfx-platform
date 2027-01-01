// The full inventory must reach the same rule reader in both clients.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { closureOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { CIRCUIT_FILES } from '../../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT } from '../compose.mjs';
import { inventory } from './modules.mjs';
import { attachmentOf, linkedReader } from './linked.mjs';
import { sejProblems } from '../validate-sej.mjs';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { convertedOf } from '../../../live-circuit/circuit/agent/js/converted.js';

test('static namespace calls use only measured named exports and preserve the previous reader', async () => {
  const reader = await linkedReader(), previous = await linkedReader({ revision: 34 });
  assert.equal(previous.bundleDigest, 'sha256:3e54fe47d8e641fc402d366fe6e88dc66d5474f01edc0c86ed05461f700aace8');
  const file = (path, source) => attachmentOf({ name: path, path, source });
  const link = file('lib.js', 'export const twice = x => x * 2; export const unused = 9;');
  const read = (body, links = [link]) => reader.read({
    file: file('call.js', "import * as lib from './lib.js'; export function call(x) { " + body + " }"),
    links, frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } }
  }).written;
  const ok = read('return x.map(v => lib.twice(v));');
  const direct = reader.read({
    file: file('call.js', "import start from './lib.js'; export {twice as run} from './lib.js'; export function boot(x){ do { x--; } while (x > 1); return start(x); }"),
    links: [file('lib.js', 'export const twice = x => x * 2; export { twice as default };')],
    frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } }
  });
  assert.deepEqual(direct.links, []);
  assert.deepEqual(direct.written.holes, []);
  assert.deepEqual(Object.keys(direct.written.original.out), ['run', 'boot']);
  assert.deepEqual(ok.holes, []);
  assert.deepEqual(read('const { twice } = lib; return twice(x);').holes, []);
  assert.deepEqual(ok.controller.bindings.map(b => [b.name, b.digest]), [['twice', link.digest]]);
  for (const code of ['return lib[x](x);','return lib.missing(x);','return lib;', 'return lib.twice(x);']) {
    assert.ok(read(code, code === 'return lib.twice(x);' ? [] : [link]).holes.length, code);
  }
});

test('only the declared browser preferences, measured factory methods and declared constructor selections bind', async () => {
  const reader = await linkedReader(), previous = await linkedReader({ revision: 35 });
  assert.equal(previous.bundleDigest, 'sha256:69d669f214a89769617923b7ba99bbfca577af8bf19698078378db278644a1fe');
  const file = (path, source) => attachmentOf({ name: path, path, source });
  const run = (source, links = []) => reader.read({ file: file('call.js', source), links,
    frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } });
  const from = "import { make } from './lib.js'; const service = make(); export function route(x){ return service?.write(x); }";
  const good = run(from, [file('lib.js', 'export function make(){ function write(x){return x + 1} return { write }; }')]);
  assert.deepEqual(good.written.holes, []);
  assert.deepEqual(good.links, []);
  for (const untrusted of ['return document;', 'return {write: document.write};', 'return {get write(){return document.write}};']) {
    const bad = run(from, [file('lib.js', 'export function make(){' + untrusted + '}')]);
    assert.ok(bad.written.holes.length || bad.links.length, untrusted);
  }
  for (const body of ["return localStorage.getItem('sfx.theme');", "return new MouseEvent('dblclick').type;",
    "const C = window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null; return C ? new C() : null;"]) {
    assert.deepEqual(run('export function read() { ' + body + ' }').written.holes, [], body);
  }
  for (const body of ["return localStorage.getItem('other');", "localStorage.clear();", "return document.write(x);",
    "return x.write(x);", "const C = window.Function ?? null; return new C();"]) {
    assert.ok(run('export function read(x) { ' + body + ' }').written.holes.length, body);
  }
});

test('reader keeps unsupported writes, lexical self reads and browser sinks unresolved', async () => {
  const reader = await linkedReader();
  for (const body of ['for (const q = [1]; q.length;) q = [];', 'for (let x = x; x;) break;',
    'x.innerHTML = x.value;', 'x.srcdoc = x.value;', 'return x.constructor(x);', 'return localStorage.getItem(x);']) {
    const answer = reader.read({ file: attachmentOf({ name: 'a.js', path: 'a.js', source: 'export function f(x) { ' + body + ' }' }),
      links: [], frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } });
    assert.ok(answer.written.holes.length, body);
  }
});

test('private helpers carry all the named transformations they call, even when the module is incomplete', async () => {
  const reader = await linkedReader();
  for (const path of ['live-watch.js','sej/js/repair.js']) {
    const { inputOf } = await import('../parser/revision.mjs');
    const { written } = reader.read(await inputOf(path));
    assert.ok(Object.keys(written.sources).length);
    for (const src of Object.values(written.sources)) assert.deepEqual(sejProblems(src, 'source'), [], path);
  }
});

test('a measured pair can import each other without recursive calls between exports', async () => {
  const reader = await linkedReader(), prior = await linkedReader({ revision: 33 });
  assert.equal(prior.bundleDigest, 'sha256:227190325b64e2d62587a2baa60c622d89d6f96a1ab4b9cf3103c711b02c23d5');
  const a = "import { twice } from './b.js'; export function show(items){ return items.map(n => twice(n)); } export const step = x => x + 1;";
  const b = "import { step } from './a.js'; export const twice = x => step(x) * 2;";
  const file = (path, source) => attachmentOf({ name: path, path, source });
  const request = { file: file('a.js', a), links: [file('b.js', b)], frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } };
  const result = reader.read(request);
  assert.deepEqual(result.written.holes, []);
  assert.deepEqual(result.links, []);
  assert.equal(result.written.controller?.bindings[0]?.digest, request.links[0].digest);
  const loop = reader.read({ ...request, links: [file('b.js', "import { show } from './a.js'; export const twice = x => show([x]);")] });
  assert.ok(loop.written.holes.length || loop.links.length);
});
import { inspectionOf, verifyFixture } from '../../../live-circuit/circuit/sej/js/inspection.js';
import { fromWritten } from '../../../live-circuit/circuit/sej/js/from-structure.js';

test('every listed file has a readable original, including those used only by the agent', () => {
  const missing = [];
  for (const [, file] of inventory({ includeRetired: true })) {
    const name = path.relative(CIRCUIT, file).split(path.sep).join('/');
    // A page kept in parts is written from its features, never converted from its file, so nothing is read beside it (kernel/contracts.test.mjs).
    const stands = CIRCUIT_FILES.get('/circuit/' + name.replace(/^retirement\//, ''))?.[0];
    if (stands?.endsWith('.sej.json') && JSON.parse(readFileSync(path.join(CIRCUIT, stands), 'utf8')).parts) continue;
    const asset = CIRCUIT_FILES.get('/circuit/' + name);
    if (!asset || asset[0] !== name || !asset[1].includes('javascript')) missing.push(name);
  }
  assert.deepEqual(missing, []);
});

test('the declared reader writes event construction and numeric built-ins with the existing provider and valid fixtures', async () => {
  const reader = await linkedReader(), prior = await linkedReader({ revision: 32 });
  const root = 'console-view.js', id = 'circuit/' + root;
  const code = `export function notify(target, name) {
    const xs = [NaN, Infinity, 2];
    const list = xs.filter(Number.isFinite);
    target.dispatchEvent(new Event(name));
    return list.map(String);
  }`;
  const ask = text => ({ file: attachmentOf({ path: root, name: id, source: text }), links: [],
    frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } });
  assert.ok(prior.read(ask(code)).written.holes.length);
  assert.equal(prior.bundleDigest, 'sha256:9ac2a7151f394f8fd20b0fd6a1e056c1c13d3db57ade0e5fb0e6cdc3cd37c92d');
  const answer = reader.read(ask(code));
  assert.deepEqual(answer.written.holes, []);
  assert.deepEqual(answer.links, []);
  assert.equal(answer.written.controller.module, true);
  const doc = convertedOf({ answer, code, path: root, run: null });
  const D = dataOfKept({ converted: { [id]: doc } }), S = F.initial(D, { screen: 'file', file: id });
  for (const src of Object.values(doc.sources)) {
    assert.deepEqual(sejProblems(src, 'source'), []);
    const context = { ...F.inspectSource(D, S, src), doc: F.circuitOf(D, src).doc };
    const view = inspectionOf(context), result = fromWritten(view, context);
    assert.ok(result.drafts?.length, src.id);
    for (const d of result.drafts) assert.equal(verifyFixture(view, d.fixture).state, 'success', src.id);
  }
  for (const blocked of ['Function','eval','UnregisteredConstructor']) {
    const rejected = reader.read(ask('export function unsafe(x) { return new ' + blocked + '(x); }'));
    assert.ok(rejected.written.holes.length, blocked);
  }
});

test('a startup module with no export retains a complete initializer and each of its callbacks', async () => {
  const reader = await linkedReader(), root = 'download.js';
  const held = await closureOf(root, async p => {
    const asset = CIRCUIT_FILES.get('/circuit/' + p);
    return asset ? (await readFile(path.join(CIRCUIT, asset[0]), 'utf8')).replaceAll('\r\n', '\n') : null;
  });
  const [file,...links] = [...held].map(([p,source]) => attachmentOf({ name: (p === root ? 'circuit/' : 'client/') + p, path: p, source }));
  const answer = reader.read({ file, links, frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } });
  const w = answer.written;
  assert.deepEqual(w.holes.map(h => h.node), []);
  assert.deepEqual(answer.links, []);
  assert.equal(w.controller.module, true);
  assert.equal(w.original.kind, 'script');
  assert.deepEqual(sejProblems(w.original, 'shape'), []);
  assert.deepEqual(sejProblems(w.app, 'app'), []);
  assert.deepEqual(sejProblems(w.trace, 'trace'), []);
  assert.equal(w.original.call, 'initialize');
  assert.deepEqual(w.original.out, {});
  assert.ok(Object.keys(w.sources).length > 1);
  for (const src of Object.values(w.sources)) assert.deepEqual(sejProblems(src, 'source'), []);
  const doc = convertedOf({ answer, code: held.get(root), path: root, run: null });
  const D = dataOfKept({ converted: { [file.name]: doc } }), S = F.initial(D, { screen: 'file', file: file.name });
  for (const source of Object.values(doc.sources)) {
    const context = { ...F.inspectSource(D, S, source), doc: F.circuitOf(D, source).doc };
    const view = inspectionOf(context), result = fromWritten(view, context);
    assert.ok(result.drafts?.length, source.id);
    for (const d of result.drafts) assert.equal(verifyFixture(view, d.fixture).state, 'success', source.id);
  }
});
