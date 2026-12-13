// Explicit catalogue qualification downloads and checks the declared Acorn archive.
// Run with node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/writing/qualify.mjs from a full checkout.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { createKernel } from '../../../live-circuit/circuit/kernel/js/kernel.js';
import { ROOT, CIRCUIT } from '../compose.mjs';
import { hash } from '../mapping.mjs';
import { fixturesOf } from '../catalogue.mjs';
import { verifyOutcomes } from '../migration.mjs';
import { resolveInputs } from '../retained.mjs';
import { validateSEJ } from '../validate-sej.mjs';
import { fromCalls } from './generate.mjs';
import { modelFromCalls } from './model.mjs';
import { inventory, latest, measure, qualifyModules } from './modules.mjs';

import { standIn } from '../../../live-circuit/circuit/kernel/js/stand-in.js';
import { graphOf } from './graph.mjs';

// Share the pinned download within this test process. Every revision still
// verifies the archive and the parser member before building its own reader.
const downloads = new Map();
async function archive(url, options) {
  if (!downloads.has(url)) downloads.set(url, fetch(url, options));
  return (await downloads.get(url)).clone();
}
const reader = await qualifyModules(latest, archive);
const { read, authority } = reader;
const files = inventory();
const text = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const json = file => JSON.parse(text(path.join(ROOT, file)));

test('prior observations retain their detections, sources and credits', () => {
  for (const { input, expected } of fixturesOf()) {
    const { name, content } = input.file;
    const answer = read(name, Buffer.from(content, 'base64').toString('utf8'), input.frontend);
    const prior = structuredClone(expected);
    prior.authority = authority;
    if (prior.written && !input.frontend.revision) prior.written.n = latest;
    assert.equal(hash(answer), hash(prior), name);
  }
});

test('operator equivalence requires the entire implementation, including constants and binding scopes', () => {
  const original = text(inventory({ includeRetired: true }).get('api-catalogue/sha256.js'));
  const renamed = original.replace('function sha256(', 'function fingerprint(').replace(/\bmsg\b/g, 'octets');
  const write = source => read('other/digests.js', source).written;
  const w = write(renamed);
  assert.deepEqual(w.holes, []);
  const id = w.app.ports.fingerprint.source;
  assert.equal(w.sources[id].steps[0].expression.fields.value.op, 'sha256');
  assert(w.trace[id].some(t => t.by === 'rule' && t.form === 'op:sha256'));
  const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true }));
  for (const value of ['', 'é🎵', original])
    assert.equal(api.fingerprint(value), createHash('sha256').update(value).digest('hex'));
  for (const changed of [
    renamed.replace('0x428a2f98', '0x428a2f99'),
    renamed.replace('>>> 3', '>>> 2'),
    renamed.replace('.getUint32(', '.getInt32('),
    renamed.replace('new TextEncoder()', 'new OtherEncoder()'),
    renamed.replace('rot(w[i - 15], 7)', 'rot(w[i - 2], 7)'),
    renamed.replace(/\bbits\b/g, 'Math'),
    renamed + '\nnotify();',
  ]) {
    assert.notEqual(changed, renamed);
    const refused = write(changed);
    assert(refused.holes.length && !refused.app.ports.fingerprint);
  }
});

test('ordinary bindings, aliases and defaults survive renaming, destructuring and multiple arguments', () => {
  const source = 'const pick = ({id}, label) => ({id, label}); export {pick as get}; export default pick; export const flag = true;';
  const a = read('one/library.js', source), b = read('two/library.js', source);
  assert.equal(measure(a.file, a).complete, true);
  assert.deepEqual(Object.keys(a.written.original.out), ['get', 'default', 'flag']);
  assert.equal(Object.keys(a.written.sources).some(id => b.written.sources[id]), false);
  for (const w of [a.written, b.written]) {
    const k = createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true });
    for (const name of ['get', 'default']) {
      const r = k.raiseSync(w.original.out[name], { arg0: { id: 42 }, label: 'label' });
      assert.deepEqual(r.run.result.value, { id: 42, label: 'label' });
    }
    assert.equal(k.raiseSync('flag').run.result.value, true);
  }
});

test('untranslated operations never create callable substitutes or qualify a partial file', () => {
  const snippets = [
    'export async function fetchIt() { await read(); }',
    'export function noAnswer() {}',
    'export const custom = (String, v) => String(v);',
    'export function* rows() { yield 1; }',
    'export const build = x => new Map(x);',
    'export const text = x => x.replace(/(ab)/g, "$1");',
    'export { run } from "./dep.js";',
    'import { load } from "./other.js"; export function show() { return load(); }',
    'globalThis.sideEffect();',
  ];
  for (const code of snippets) {
    const a = read('one/functions.js', 'export const ok = x => x;\n' + code);
    const w = a.written;
    assert.equal(measure(a.file, a).complete, false);
    assert.deepEqual(Object.keys(w.app.ports), ['ok']);
    assert(w.holes.length && w.holes.every(h => h.source && h.line === 2 && h.node));
  }
});

test('each current file can be assessed independently and only written exports receive sources', () => {
  for (const [file, location] of files) {
    const answer = read(file, text(location));
    const { gaps, complete } = measure(file, answer);
    const { original, app, sources, trace } = answer.written;
    assert(gaps > 0 || complete, file);
    assert.equal(Object.keys(sources).length, Object.keys(app.ports).length);
    for (const [name, port] of Object.entries(original.out)) {
      if (!app.ports[port]) { assert(gaps, name); continue; }
      const { source } = app.ports[port];
      assert(sources[source] && trace[source]?.length);
      assert(trace[source].every(t => ['rule', 'plain', 'model'].includes(t.by)));
    }
  }
});

test('the same declaration answers actual callers through the frontend kernel and both fixture paths', async () => {
  const originals = inventory({ includeRetired: true });
  const { kinds } = json('live-circuit/circuit/workbench/data/kinds.json');
  const objective = 'Generate a financial performance report for AVGO';
  const box = { x: -40, y: 10, w: 4000, h: 2250 };
  const cases = [
    ['sej/draw.js', 'esc', [
      ...text(path.join(CIRCUIT, 'explorer.html')).split('\n').filter(s => s.includes('<')).slice(0, 14),
      '&<>"', '&amp;', null, 0, false, '', ['<', null, ['&', 2], false], { text: 'name' },
    ]],
    ['circuit/nested-execution.js', 'supportsNestedExecution',
      [json('docs/replay-timing-fidelity/scene.json'), json('docs/ui-landing-acceptance/scene.json')]],
    ['circuit/console-camera.js', 'zoomOf', [{ ...box, base: box }]],
    ['workbench/model.js', 'outside', [kinds.model, kinds.operation]],
    ['circuit/objective-run.js', 'objectiveInput', [objective, ' ' + objective + ' ']],
    ['circuit/objective-run.js', 'admissionBody', [objective, ' ' + objective + ' ']],
  ];
  for (const [file, name, inputs] of cases) {
    const location = originals.get(file);
    const api = await import(pathToFileURL(location).href);
    const { app, sources, original } = read(file, text(location)).written;
    const port = original.out[name], { source } = app.ports[port], src = sources[source];
    const k = createKernel({ app, sources, profiles: {}, hosts: {}, synchronous: true });
    const success = src.outcomes.find(o => o.classification === 'success').id;
    for (const input of inputs) {
      const given = { [src.given[0].name]: input };
      const { run } = k.raiseSync(port, given);
      assert.equal(run.caught, null);
      assert.equal(run.outcome, success);
      assert.deepEqual(run.result.value, api[name](input), name);
      const fixture = { source, given, answers: {}, label: name, expect: { outcome: success } };
      assert.equal(await verifyOutcomes({ [source]: src }, [fixture], []), 1);
    }
  }
});

// Conversion must work unchanged on unrelated names and reuse the machine
// between calls. These are language-level cases, never migration evidence.
test('local mutation and collection methods become pure values and folds', () => {
  const table = [
    ['let sum = 0; for (const a of x) { if (a < 0) continue; sum += a; } return sum;', [1, -4, 5], 6],
    ['const out = []; for (const a of x) { if (!a) continue; out.push(a); } return out;', [1, 0, 5], [1, 5]],
    ['let sum = 0; for (let i = 0; i < x.length; i++) sum += x[i]; return sum;', [2, 3], 5],
    ['return {...x, a:2};', { b: 4 }, { b: 4, a: 2 }],
    ['return [0, ...x, 5];', [2, 4], [0, 2, 4, 5]],
    ['const q = new URLSearchParams(x); return q.get("a");', '?a=b+c', 'b c'],
    ['const q = new URLSearchParams(x); q.set("a","c"); return q.toString();', '?a=b&d=4&a=8', 'a=c&d=4'],
    ['const m = new Map(); for (const a of x) m.set(a.id, a.v); return m.get("x");',
      [{ id: 'x', v: 3 }, { id: 'x', v: 81 }], 81],
    ['const seen = new Set(); for (const a of x) seen.add(a); return seen.size;', ['a','a','b'], 2],
    ['return x["a.b"];', { 'a.b': 1 }, 1],
    ['return String(x);', [null, ' a ', [1, 2, {}]], ', a ,1,2,[object Object]'],
    ['return String(x);', { name: 'value' }, '[object Object]'],
  ];
  for (const [body, input, expected] of table) {
    const w = read('test/library.js', 'export function transform(x) {' + body + '}').written;
    assert.deepEqual(w.holes, [], body);
    let constructions = 0;
    const api = standIn(w, () => {
      constructions++;
      return createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true, retainRuns: false });
    });
    for (let i = 0; i < 3; i++) assert.deepEqual(api.transform(input), expected, body);
    assert.equal(constructions, 1);
  }
});

test('the declared reader links aliases to a runs step and never substitutes missing imports', async () => {
  const source = "import {double as twice} from './math.js'; export const answer = n => twice(n) + 1;";
  assert.deepEqual(reader.index('test/client.js', source), [
    { specifier: './math.js', bindings: [{ local: 'twice', name: 'double' }] },
  ]);
  const dep = read('test/math.js', 'export const double = n => n * 2;').written;
  const sourceId = dep.app.ports.double.source;
  const links = { './math.js': { double: { source: sourceId, type: 'function', params: ['n'] } } };
  const w = read('test/client.js', source, undefined, links).written;
  assert.deepEqual(w.holes, []);
  assert(read('test/client.js', source).written.holes.length);
  const sources = { ...w.sources, ...dep.sources }, id = w.app.ports.answer.source;
  assert.equal(sources[id].steps[0].runs, sourceId);
  const k = createKernel({ app: w.app, sources, profiles: {}, hosts: {}, synchronous: true });
  const run = k.raiseSync('answer', { n: 8 }).run;
  assert.equal(run.result.value, 17);
  const cases = [id, sourceId].map(source => ({ source, given: { n: 8 }, answers: {}, label: source,
    expect: { outcome: sources[source].outcomes[0].id } }));
  assert.equal(await verifyOutcomes(sources, cases, []), 2);
});

let graph;

test('agent generation from one exported function uses its recorded calls and no prior spec', async () => {
  const file = 'circuit/experience-fill.js', relative = 'experience-fill.js';
  const { evidence } = json('live-circuit/circuit/experience-fill.sej.json');
  const { calls } = resolveInputs(evidence).scenario;
  const focused = await graphOf(reader, [file]);
  const inputs = { reader, file, relative, graph: focused, calls };
  // Fail locally before requesting a session, much less a model run.
  const verify = { action: 'verify', runs: [], report: () => assert.fail('unexpected model receipt') };
  await assert.rejects(modelFromCalls({ ...inputs, calls: [] }, verify), /observed success/);
  await assert.rejects(modelFromCalls(inputs, verify), /ordered run IDs/);
  const result = await fromCalls(inputs, async ({ outline, failed, holes }) => {
    assert.equal(failed, null);
    assert.deepEqual(holes, []);
    const [id] = Object.keys(outline);
    assert.deepEqual(outline[id].inputs, ['template', 'values']);
    return {
      names: { [id + '#done']: 'FILLED' }, types: { [id]: { template: 'string', values: 'object' } },
      failures: [], holes: [],
      feature: { status: 'proposed-for-review', baseline: 'Observed console calls', providers: {}, specs: {
        [id]: {
          title: 'Fill a console template', purpose: 'Keep optional text when all its values are available.',
          story: { as: 'a console reader', want: 'to see the available details in a link',
            soThat: 'I can follow it without reading empty optional text' },
          input: { template: 'The console text with named fields.', values: 'The values by field name.' },
          responsibility: 'Fill named fields and decide which optional text to keep.',
          outcomes: { FILLED: 'The caller receives the filled text.' },
          scenarios: [{ id: 'fill', title: 'Fill a link from the console',
            given: ['the text and field values the console supplied'], when: ['the console requests a label'], ends: 'FILLED' }],
          levels: [],
        },
      } },
    };
  });
  const [id] = result.written.sources;
  assert.equal(result.$schema, '../../.sej.schema.json');
  assert.equal(result.evidence.examples.length, calls.length);
  assert.equal(result.evidence.fixtures[0].expect.outcome, 'FILLED');
  assert.deepEqual(result.sources[id].feature.scenarios[0].fixtures, [result.evidence.fixtures[0].label]);
  assert(!result.proof && !result.boundary.approval.original);
  assert.deepEqual(await fromCalls(inputs, async () => result.evidence.turn), result);
  const wrong = structuredClone(result);
  wrong.evidence.turn.types[id].template = 'number';
  assert.throws(() => validateSEJ(wrong, 'candidate'), /turn.types/);
  wrong.evidence.turn.holes.push({});
  assert.throws(() => validateSEJ(wrong, 'candidate'), /turn.holes/);
});

test('installed value modules can be rewritten at their recorded rule revision', async () => {
  graph ??= await graphOf(reader);
  const writers = new Map();
  for (const [file, location] of inventory({ includeRetired: true })) {
    if (files.has(file)) continue;
    const relative = path.relative(path.join(CIRCUIT, 'retirement'), location);
    const doc = json(path.join('live-circuit/circuit', relative.slice(0, -3) + '.sej.json'));
    if (!doc.boundary.checks.includes('values')) continue;
    const n = doc.written.revision.n;
    if (!writers.has(n)) writers.set(n, new Map());
    writers.get(n).set(file, doc);
  }
  // Reverse imports describe today's callers. Only the forward dependency
  // closure and kernel startup need to be read again at each old revision.
  for (const [n, documents] of writers) {
    const prior = n === latest ? reader : await qualifyModules(n, archive);
    const historical = n === latest ? graph : await graphOf(prior, documents.keys());
    for (const [file, doc] of documents) {
      if (doc.evidence.turn) {
        const { scenario, turn } = resolveInputs(doc.evidence);
        const rebuilt = await fromCalls({ reader: prior, graph: historical, file, relative: doc.file,
          calls: scenario.calls }, async () => turn);
        assert.deepEqual(rebuilt.sources, doc.sources, file);
        assert.deepEqual(rebuilt.written, doc.written, file);
        assert.deepEqual(rebuilt.evidence.trace, doc.evidence.trace, file);
        assert.deepEqual(rebuilt.evidence.writer, doc.evidence.writer, file);
        assert.deepEqual(rebuilt.parity, doc.parity, file);
        assert.deepEqual(rebuilt.boundary.callers, doc.boundary.callers, file);
        assert.deepEqual(rebuilt.imports, doc.imports, file);
        continue;
      }
      const answer = historical.read(file);
      assert.deepEqual(graph.callers(file), doc.boundary.callers, file);
      assert.deepEqual(historical.imports(file), doc.imports, file);
      assert(!historical.bootstrap.has(file) && !historical.cycle.has(file), file);
      assert.equal(doc.evidence.writer.program, prior.bundleDigest, file);
      assert.equal(doc.evidence.writer.mapping, prior.authority.canonical, file);
      assert.equal(answer.reading.digest, doc.parity.copy.digest, file);
      assert.deepEqual(answer.written.sources, doc.sources, file);
      assert.deepEqual(answer.written.app, doc.written.app, file);
      assert.deepEqual(answer.written.original, doc.written.original, file);
      assert.deepEqual(answer.written.trace, doc.evidence.trace, file);
      assert.deepEqual(answer.written.holes, [], file);
    }
  }
});

test('the caller graph protects the kernel bootstrap and recognizes test imports', async () => {
  graph ??= await graphOf(reader);
  assert(graph.bootstrap.has('sej/sej.js'));
  assert(graph.bootstrap.has('sej/model.js'));
  assert(!graph.bootstrap.has('sej/draw.js'));
  assert.deepEqual(graph.callers('sej/draw.js')['client/sej/sej.test.mjs'], ['esc']);
});

test('a focused reading defers unrelated callers until proof and then checks their complete boundary', async () => {
  const seen = new Set();
  const focused = await graphOf({ ...reader, index(id, source) {
    assert(!seen.has(id), id);
    seen.add(id);
    return reader.index(id, source);
  } }, ['workbench/mcp-of.js', 'api-catalogue/declaration.js']);
  assert(focused.bootstrap.has('sej/sej.js'));
  assert(seen.has('api-catalogue/sha256.js'));
  assert(!seen.has('client/workbench/mcp-of.test.mjs'));
  const doc = json('live-circuit/circuit/workbench/js/mcp-of.sej.json');
  const result = focused.read('workbench/mcp-of.js');
  assert.deepEqual(result.written.holes, []);
  assert.deepEqual(focused.callers('workbench/mcp-of.js'), doc.boundary.callers);
  assert(seen.has('client/workbench/mcp-of.test.mjs'));
  assert.deepEqual(focused.callers('api-catalogue/sha256.js'), json('live-circuit/circuit/api-catalogue/js/sha256.sej.json').boundary.callers);
  assert.throws(() => focused.read('workbench/page.js'), /outside the requested dependency closure/);
});

test('a declared failure propagates through the value port without poisoning later calls', () => {
  const w = read('test/check.js', "export function check(x) { if (!x) throw new Error('Missing'); return x; }").written;
  assert.deepEqual(w.holes, []);
  const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources,
    profiles: {}, hosts: {}, synchronous: true, retainRuns: false }));
  assert.throws(() => api.check(null), /Missing/);
  assert.equal(api.check('ok'), 'ok');
});

test('record operations preserve guarded reads, list order and record keys', () => {
  for (const [source, input, expected] of [
    ['export function get(x) { let v = null; try { const p = JSON.parse(x); v = p.id; } catch {} return v; }', '{"id":42}', 42],
    ['export function get(x) { let v = null; try { const p = JSON.parse(x); v = p.id; } catch {} return v; }', '{', null],
    ['export const get = x => [...x].sort((a,b) => b.n - a.n).map(r => r.id);',
      [{ id: 'a', n: 2 }, { id: 'b', n: 3 }, { id: 'c', n: 2 }], ['b', 'a', 'c']],
    ['const keys = new Set(["ok"]); export const get = x => keys.has(x);', 'ok', true],
    ['export const get = x => Object.fromEntries(x.map(([k,v]) => [k,v+1]));', [['a.b', 1]], { 'a.b': 2 }],
    ['export const get = x => x.split(".").reduce((a,v) => a+v.length, 0);', 'a..bc.', 3],
  ]) {
    const w = read('other/records.js', source).written;
    assert.deepEqual(w.holes, [], source);
    const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true }));
    assert.deepEqual(api.get(input), expected, source);
  }
});

test('indexed iteration only updates locally constructed records', () => {
  for (const [body, input, expected] of [
    ['const byKey={}; x.forEach((a,i)=>{byKey[a]=i;}); return byKey;', ['a.b','a','a.b'], { 'a.b': 2, a: 1 }],
    ['const rows=x.map(v=>({v})); for(const r of rows){let n=0; for(let i=0;i<r.v;i++) n++; r.count=n;} return rows;',
      [0,2], [{v:0,count:0},{v:2,count:2}]],
    ['const out=[]; x.forEach((a,i)=>{for(const v of a) out.push([i,v]);}); return out;', [[2],[],[3,4]], [[0,2],[2,3],[2,4]]],
    ['return Date.parse(x);', '2026-12-07T20:00:00.123456Z', Date.parse('2026-12-07T20:00:00.123456Z')],
    ['return x.replace(/^tag:[a-z]+:/, "");', 'tag:abc:42', '42'],
  ]) {
    const w = read('other/iteration.js', 'export function get(x){' + body + '}').written;
    assert.deepEqual(w.holes, [], body);
    const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true }));
    assert.deepEqual(api.get(input), expected, body);
  }
  for (const body of ['x.value=2; return x;', 'for(const v of x) v.n=0; return x;',
    'const o={}; const p=o; o.x=1; return p;', 'x.forEach(async v=>v); return x;',
    'const rows=x.map(v=>v); for(const r of rows) r.n=2; return rows;']) {
    const w = read('other/iteration.js', 'export function get(x){' + body + '}').written;
    assert(w.holes.length && !w.app.ports.get, body);
  }
});

test('recursive maps keep captured input and state local to one invocation', () => {
  const source = `
    const bad = /fault|error/i;
    export function tree(root, prefix) {
      const descend = row => {
        let first = null;
        const labels = row.tags.map(t => { if (!first && bad.test(t)) first = t; return t; });
        return { label: prefix + row.id, labels, first, nested: row.children.map(descend) };
      };
      return descend(root);
    }
    export const rounded = x => Math.round(x);
  `;
  const w = read('other/tree.js', source).written;
  assert.deepEqual(w.holes, []);
  const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true }));
  const row = { id: 1, tags: ['ok', 'FAULT', 'error'], children: [{ id: 2, tags: [], children: [] }] };
  for (const prefix of [0, 10]) assert.deepEqual(api.tree(row, prefix), {
    label: prefix + 1, labels: row.tags, first: 'FAULT',
    nested: [{ label: prefix + 2, labels: [], first: null, nested: [] }],
  });
  for (const n of [1.5, -1.5, -1.7, 0.49, 0]) assert.equal(api.rounded(n), Math.round(n));
  for (const body of ['let n=0; const f=v=>{n++; return v.map(f);}; return f(x);',
    'const seen=new Set(); const f=v=>{seen.add(v); return v.map(f);}; return f(x);']) {
    const refused = read('other/recursive.js', 'export function get(x){' + body + '}').written;
    assert(refused.holes.length && !refused.app.ports.get);
  }
});

test('record writes respect branch evaluation and the first matching projection', () => {
  const w = read('other/branches.js', `
    const prefix = /^key:/;
    const parse = x => { try { const y=JSON.parse(x); return y; } catch { return null; } };
    function first(rows) { for (const row of rows) { const v=row.ok ? row.v : null; if(v) return v; } return null; }
    export function fields(input, rows) {
      const log={ initial:true };
      const note=k=>{log[k]=true;return null;};
      const a=parse(input) ?? note("missing");
      const b=a && prefix.test(a) ? first(rows) : note("bad");
      if(b) delete log.initial;
      return { a,b,log };
    }
  `).written;
  assert.deepEqual(w.holes, []);
  const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true }));
  const rows = [{ ok: false, v: 1 }, { ok: true, v: 2 }, { ok: true, v: 3 }];
  assert.deepEqual(api.fields('"key:a"', rows), { a: 'key:a', b: 2, log: {} });
  assert.deepEqual(api.fields('{', rows), { a: null, b: null, log: { initial: true, missing: true, bad: true } });
  assert.deepEqual(api.fields('"other"', rows), { a: 'other', b: null, log: { initial: true, bad: true } });
  const refused = read('other/unsafe.js', 'export function drop(x) {delete x.a; return x;}').written;
  assert(refused.holes.length && !refused.app.ports.drop);
});

test('text scanning keeps escaped delimiters, Unicode offsets and the first result', () => {
  const source = String.raw`
    export function scan(input) {
      let text='';
      const parts=[];
      for(let k=0; k<input.length; k++){
        const ch=input[k];
        if(ch==='!' && k+1<input.length){ text+=input[++k]; continue; }
        if(ch===':'){ parts.push(text); text=''; continue; }
        text+=ch;
      }
      parts.push(text);
      return parts;
    }
    export function pick(list) {
      for(const line of list) if(line) {
        const match = /^([a-z]+)=(.*)$/.exec(line.trimEnd());
        if(match) return match[2];
      }
      return null;
    }
  `;
  const w = read('other/scan.js', source).written;
  assert.deepEqual(w.holes, []);
  const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true }));
  assert.deepEqual(api.scan('ab🎵!:c::def!'), ['ab🎵:c', '', 'def!']);
  assert.equal(api.pick(['', 'miss', 'k=hello  ', 'k=second']), 'hello');
  assert.equal(api.pick(['', 'miss']), null);
  const bad = read('other/loop.js', 'export function loop(x){let n=0;while(x[n]===undefined)n++;return n;}').written;
  assert(bad.holes.length && !bad.app.ports.loop);
});

test('returning a positional argument preserves identity and a copy stays independent', () => {
  const w = read('other/projection.js', `
    export function project(record, clone) { if (!clone) return record; return {...record}; }
    export function order(items) {
      const rows=[];
      for(const item of items){
        const {ignored, ...rest}=item;
        if(item.id.endsWith("!")) continue;
        rows.push(rest);
      }
      rows.sort((a,b)=>a.id.localeCompare(b.id));
      return rows;
    }
  `).written;
  assert.deepEqual(w.holes, []);
  const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true }));
  const original = { nested: { ok: true } };
  assert.equal(api.project(original, false), original);
  assert.notEqual(api.project(original, true), original);
  assert.deepEqual(api.project(original, true), original);
  const ids = ['Z', 'a', 'É', 'b', 'e', 'e'];
  assert.deepEqual(api.order([...ids, 'skip!'].map((id, i) => ({ id, ignored: true, i }))),
    ids.map((id, i) => ({ id, i })).sort((a, b) => a.id.localeCompare(b.id)));
});

test('a projection keeps references outside SEJ and returns their exact positions', () => {
  const w = read('test/record.js', `
    export const pair = (open, label) => ({ label, next: open, again: open });
    export const copy = label => ({ label: label.text });
  `).written;
  assert.deepEqual(w.holes, []);
  assert.equal(w.original.construct[0].projectArguments, true);
  assert.equal(w.original.construct[1].projectArguments, undefined);
  const k = createKernel({ app:w.app, sources:w.sources, profiles:{}, hosts:{}, synchronous:true });
  const api = standIn(w, () => k);
  const open = () => assert.fail('An untouched callback cannot be invoked'), label = { text:'test' };
  const result = api.pair(open, label);
  assert.equal(result.next, open);
  assert.equal(result.again, open);
  assert.equal(result.label, label);
  assert.deepEqual(k.runs.at(-1).given, { open:0, label:1 });
  assert.deepEqual(api.copy(label), { label:'test' });
});

test('a nested import uses its pure expression inside the branch and leaves unsupported bindings open', () => {
  const dep = read('test/words.js', 'export const clean = x => String(x).trim();').written;
  const source = dep.app.ports.clean.source, { steps, named } = dep.sources[source];
  const transform = { expression:steps[0].expression, named: named ?? [] };
  const code = "import {clean as show} from './words.js'; export const labels = xs => xs.map(x => x.on ? show(x.text) : '');";
  const write = options => read('test/labels.js', code, undefined,
    { './words.js': { clean: { type:'function', params:['x'], source, ...options } } }).written;
  assert(write({}).holes.length);
  assert(write({ transform, fallible:true }).holes.length);
  const w = write({ transform });
  assert.deepEqual(w.holes, []);
  const id = w.app.ports.labels.source;
  assert(w.trace[id].some(t => t.form === 'call:' + source));
  const k = createKernel({ app:w.app, sources:w.sources, profiles:{}, hosts:{}, synchronous:true });
  assert.deepEqual(standIn(w, () => k).labels([{on:true, text:' a '}, {on:false, text:{toString:1}}]), ['a', '']);
});

test('a key-guarded walk stops on a cycle, a break and a missing link', () => {
  const w = read('test/links.js', `
    export function walk(rows, start) {
      const byKey = new Map(rows.map(row => [row.key, row]));
      const visited = new Set(), path = [];
      let current = byKey.get(start);
      const original = current;
      while (current && !visited.has(current.key)) {
        visited.add(current.key);
        if (current.stop) break;
        path.push({ key:current.key, initial:original === current });
        current = byKey.get(current.next);
      }
      return path;
    }
    export const last = xs => xs.at(-1) ?? null;
    export function included(xs) {
      const out = [];
      for (const x of xs) { if (x.hide) { if (!x.show) continue; } out.push(x.key); }
      return out;
    }
  `).written;
  assert.deepEqual(w.holes, []);
  const api = standIn(w, () => createKernel({ app:w.app, sources:w.sources, profiles:{}, hosts:{}, synchronous:true }));
  const rows = [{key:1, next:'1'}, {key:'1', next:1}];
  assert.deepEqual(api.walk(rows, 1), [{key:1, initial:true}, {key:'1', initial:false}]);
  assert.deepEqual(api.walk([rows[0], {...rows[1], stop:true}], 1), [{key:1, initial:true}]);
  assert.deepEqual(api.walk(rows, 'missing'), []);
  assert.equal(api.last([]), null);
  assert.deepEqual(api.last(rows), rows[1]);
  assert.deepEqual(api.included([{key:1, hide:true}, {key:2, hide:true, show:true}, {key:3}]), [2,3]);
  assert(read('test/refuse.js', 'export function walk(x) { while(x) x = x.next; return x; }').written.holes.length);
});

test('local selectors can receive closures, use the whole list and order ties by name', () => {
  const w = read('test/ordering.js', `
    const byName = (a,b) => String(a.id).localeCompare(String(b.id));
    export function unique(rows) {
      const keep = (which) => rows.filter(x => which(x));
      return keep(x => x.ok).sort((a,b) => b.n - a.n || byName(a,b))
        .filter((x,i,all) => all.findIndex(y => y.id === x.id) === i);
    }
    export const order = items => [...items].sort();
  `).written;
  assert.deepEqual(w.holes, []);
  const api = standIn(w, () => createKernel({ app:w.app, sources:w.sources, profiles:{}, hosts:{}, synchronous:true }));
  const xs = [{id:'z',n:1,ok:true}, {id:'a',n:1,ok:true}, {id:'z',n:2,ok:true}, {id:'b',n:1,ok:true}, {id:'c',n:3}];
  assert.deepEqual(api.unique(xs), [xs[2],xs[1],xs[3]]);
  assert.deepEqual(api.order([9, 1, 11]), [1, 11, 9]);
  assert(read('test/refuse.js', 'export const apply = (x, f) => f(x);').written.holes.length);
});

test('linking a helper refuses initialization with effects or mutable state', () => {
  const safe = source => reader.declarationsOnly('test/declarations.js', source);
  assert(safe('const day = 24 * 60, minute = day / 24; export const read = x => x + minute;'));
  for (const expression of ['let count = 0;', 'const values = new Map(entries);', 'start();',
    'const t = Date.now();', 'import "./boot.js";', 'const Date = x => x;', 'globalThis.ready = true;'])
    assert.equal(safe(expression + ' export const read = x => x;'), false, expression);
});

test('linking a helper leaves unrelated gaps open and verifies transitive exports', async () => {
  const id = 'run-analysis-views/absence.js';
  const g = await graphOf(reader, [id]);
  const w = g.read(id).written;
  assert.deepEqual(w.holes, []);
  assert(g.read('run-analysis/ui.js').written.holes.length);
  assert.deepEqual(Object.keys(w.original.out), ['absence']);
  const k = createKernel({ app:w.app, sources:w.sources, profiles:{}, hosts:{}, synchronous:true });
  const api = standIn(w, () => k);
  const { R } = await import('../../../live-circuit/circuit/run-analysis/js/data.js');
  assert.match(api.absence(R, { state:'reading' }), /role="status".*#i-hourglass/);
  assert.match(api.absence(R, { state:'absent', id:'a&b' }), /data-t="absent:a&amp;b"/);
  assert.match(api.absence(R, { state:'absent', need:'<need>' }), /&lt;need&gt;/);
  assert.match(api.absence(R, { state:'departs', first:'<first>', key:'r&r' }), /&lt;first&gt;.*r&amp;r/);
  assert.match(api.absence(R, { state:'refused', code:'<code>', key:'"retry"' }), /&lt;code&gt;.*data-cmd=.*retry/);
  const broken = await graphOf({ ...reader, index(file, source) {
    const imports = reader.index(file, source);
    if (file === 'agent/syntax.js') imports[0].bindings[0].name = 'missingExport';
    return imports;
  } }, [id]);
  assert(broken.read(id).written.holes.length);
});

test('UTC dates carry across months, leap days and century boundaries', () => {
  const w = read('test/calendar.js', `
    const base = 60;
    export const scale = base * 60;
    export const start = Date.UTC(1970,0,1);
    export function dates(y,m,d) {
      return Array.from({length:3}, (_,i) => ({
        iso:new Date(Date.UTC(y,m,d+i)).toISOString(),
        day:new Date(Date.UTC(y,m,d+i)).getUTCDay()
      }));
    }
    export const display = n => [Math.floor(n), Math.abs(n), n % 60, n.toFixed(2), String(n).padStart(5,'0')];
    export const update = (v,k,n) => ({...v, [k]: n});
  `).written;
  assert.deepEqual(w.holes, []);
  const k = createKernel({ app:w.app, sources:w.sources, profiles:{}, hosts:{}, synchronous:true });
  const api = standIn(w, () => k);
  assert.equal(api.scale, 3600);
  assert.equal(api.start, 0);
  for (const [y,m,d] of [[1900,1,28],[2000,1,28],[2024,1,28],[2025,12,0],[1969,11,31],[2026,-15,-7],[99,11,31]]) {
    assert.deepEqual(api.dates(y,m,d), Array.from({length:3}, (_,i) => {
      const dt = new Date(Date.UTC(y,m,d+i));
      return { iso:dt.toISOString(), day:dt.getUTCDay() };
    }));
  }
  for (const n of [-121.25,-0.5,0,9,60.1,3601.125])
    assert.deepEqual(api.display(n), [Math.floor(n),Math.abs(n),n%60,n.toFixed(2),String(n).padStart(5,'0')]);
  assert.deepEqual(api.update({ a:1, b:2 }, 'a', 3), { a:3, b:2 });
  for (const source of ['export const bad = () => new Date().toISOString();',
    'export const bad = n => Array.from({length:n}, (_,i) => i);',
    'export const bad = (Date,y) => new Date(Date.UTC(y,0,1)).getUTCDay();',
    'export const bad = x => Number.isNaN(x);'])
    assert(read('test/refuse.js', source).written.holes.length, source);
});

test('pattern callbacks preserve unmatched text, nested captures and query interpolation', () => {
  const cases = [
    ['return x.replace(/ab/g, "x");', 'abbab', 'xbx'],
    ['return /foo/i.test(x);', 'FOO', true],
    ['return /^\\/[\\w-]{1,12}$/.test(x);', '/allowed', true],
    ['return /^\\/[\\w-]{1,12}$/.test(x);', '/x?z', false],
    ['return x.replace(/\\{([a-z]+)\\}/g, (m,k) => k === "a" ? "{b}" : m);', '🎵 {a}/{b}', '🎵 {b}/{b}'],
    ['const has = k => k !== "z"; return x.replace(/\\[([^\\]]*)\\]/g, (_,v) => [...v.matchAll(/\\{([a-z]+)\\}/g)].every(([,k]) => has(k)) ? v : "");',
      'yes[{a} and {b}]no[{z}]', 'yes{a} and {b}no'],
    ['const q = new URLSearchParams(x); if (x.add) q.set("a", "a&b"); return `?${q}`;',
      { add: true, a: 'a' }, '?add=true&a=a%26b'],
    ['return x !== "" ? String(x) : "empty";', ['z', 'k'], 'z,k'],
  ];
  for (const [body, input, expected] of cases) {
    const w = read('other/test.js', 'export function processValue(x){' + body + '}').written;
    assert.deepEqual(w.holes, [], body);
    const api = standIn(w, () => createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true }));
    assert.equal(api.processValue(input), expected, body);
  }
  for (const body of ['x.replace(/a*/g, m => m)', '/foo/ig.test(x)', 'x.replace(/(a)/g, (m, a, offset) => offset)',
    'x.replace(/a/g, m => { x = m; return m; })']) {
    const w = read('other/test.js', 'export const check = x => ' + body + ';').written;
    assert(w.holes.length && !w.app.ports.check, body);
  }
});
