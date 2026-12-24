// Reader revision 41 (docs/frontend-kernel/writing/engine.js, modules.json): a digest the SEJ engine takes is read onto the kernel's own
// operators. canonical(x) imported from sej/js/declaration.js writes json-canonical, sha256(t) writes "sha256:" joined to the sha256
// operator and sha256(t).slice(7) the operator alone, and Object.fromEntries over a map to [key, value] pairs writes object-from-entries.
// Held here: what revision 40 left as holes revision 41 writes; what it writes answers what the JavaScript answers; anything else stays a
// hole; and every file that uses none of them is written exactly as revision 40 writes it.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/writing/engine.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { linkedReader, attachmentOf } from './linked.mjs';
import { latest } from './modules.mjs';

const archives = new Map();
async function archive(url, options) {
  if (!archives.has(url)) archives.set(url, await (await fetch(url, options)).arrayBuffer());
  return new Response(archives.get(url).slice(0));
}
const [before, after] = await Promise.all([linkedReader({ fetchImpl: archive, revision: 40 }), linkedReader({ fetchImpl: archive, revision: 41 })]);
const frontend = { includeSource: false, model: { names: {}, types: {}, failures: [] } };
const ENGINE = "import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';\n";
/** @param {any} reader @param {string} source @param {string} [path] */
const read = (reader, source, path = 'docs/probe/form.mjs') => reader.read({ file: attachmentOf({ name: path, path, source }), links: [], frontend });
/** A pure source's answer on its given, its steps evaluated in order the way a transformation port evaluates them. @param {any} src @param {Record<string, any>} given */
function run(src, given) {
  const named = new Map((src.named ?? []).map((/** @type {any} */ n) => [n.id, n.expression])), scope = { ...given };
  /** @param {any} x @param {string | null} frame @returns {any} */
  const lower = (x, frame = null) => {
    if (!x || typeof x !== 'object' || x.op === 'literal') return x;
    if (Array.isArray(x)) return x.map((v) => lower(v, frame));
    if (x.op === 'call') return { op: 'let', bindings: { $called: lower(x.value, frame) }, value: lower(named.get(x.target), '$called') };
    if (x.op === 'path' && !x.from) return frame ? { ...x, from: frame } : { ...x, from: 'root' };
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, lower(v, frame)]));
  };
  let last = null;
  for (const step of src.steps) {
    assert.deepEqual(Object.keys(step).sort(), ['expression', 'name'], `${src.id}: ${step.name} is on a provider`);
    last = evaluate(lower(step.expression), { root: scope, input: scope });
    /** @type {any} */ (scope)[step.name] = last;
  }
  return /** @type {any} */ (last).value;
}
/** Every operator an expression uses. @param {any} x @param {Set<string>} out */
const opsOf = (x, out = new Set()) => { if (Array.isArray(x)) x.forEach((v) => opsOf(v, out)); else if (x && typeof x === 'object') { if (typeof x.op === 'string') out.add(x.op); Object.values(x).forEach((v) => opsOf(v, out)); } return out; };
const VALUES = [{ b: 2, a: [1, { d: null, c: 'é' }] }, 'text', 0, [3, 2, 1], { maxed: null, windows: { circuit: { x: 0.5 } } }, null, true];

test('revision 41 is the newest, its rules the newest the linked reader declares', () => {
  assert.equal(latest, 41);
  assert.equal(after.declared.authority.revision, 41);
  assert.notEqual(after.bundleDigest, before.bundleDigest);
});

test('a digest of canonical JSON, a hole at revision 40, is written on the kernel\'s own operators at 41 and answers what the JavaScript answers', () => {
  const source = ENGINE + 'export function digestOf(value) { return sha256(canonical(value)); }\nexport function textOf(value) { return canonical(value); }\n';
  const old = read(before, source).written;
  for (const [node, text] of [['ImportSpecifier', 'canonical'], ['ImportSpecifier', 'sha256'], ['CallExpression', 'canonical(value)']])
    assert.ok(old.holes.some((/** @type {any} */ h) => h.node === node && h.text === text), `revision 40 leaves ${text} a hole`);
  const now = read(after, source).written;
  assert.deepEqual(now.holes, []);
  const digest = now.sources[now.app.ports['digest-of'].source], text = now.sources[now.app.ports['text-of'].source];
  assert.deepEqual([...opsOf(digest.steps)].filter((op) => ['json-canonical', 'sha256', 'join'].includes(op)).sort(), ['join', 'json-canonical', 'sha256']);
  for (const value of VALUES) {
    assert.equal(run(digest, { value }), sha256(canonical(value)), JSON.stringify(value));
    assert.equal(run(text, { value }), canonical(value), JSON.stringify(value));
  }
  // The same value written in another order keeps the same digest.
  assert.equal(run(digest, { value: { a: 1, b: { d: 2, c: 3 } } }), run(digest, { value: { b: { c: 3, d: 2 }, a: 1 } }));
});

test('a digest\'s hex, its prefix sliced off, is the sha256 operator alone, and no other slice is', () => {
  const now = read(after, ENGINE + 'export function hexOf(text) { return sha256(text).slice(7); }\nexport function partOf(text) { return sha256(text).slice(8); }\n').written;
  const hex = now.sources[now.app.ports['hex-of'].source], part = now.sources[now.app.ports['part-of'].source];
  assert.deepEqual([...opsOf(hex.steps)].filter((op) => !['let', 'path', 'object'].includes(op)), ['sha256']);
  for (const text of ['', 'text', '{"a":1}', 'é']) assert.equal(run(hex, { text }), sha256(text).slice(7), text);
  // Any other length is the slice it says, never the operator alone.
  assert.ok(opsOf(part.steps).has('slice') || now.holes.some((/** @type {any} */ h) => h.text.includes('slice(8)')));
});

test('an object whose members a list names is the kernel\'s object-from-entries, and answers what the JavaScript answers', () => {
  const source = 'export function fieldsOf(takes) { return Object.fromEntries(takes.map((f) => [f.name, { at: f.name, says: f.says }])); }\n';
  const old = read(before, source).written, now = read(after, source).written;
  const was = old.sources[old.app.ports['fields-of'].source];
  assert.ok(opsOf(was.steps).has('map-pairs') || old.holes.length > 0, 'revision 40 writes no kernel operator for it');
  assert.deepEqual(now.holes, []);
  const fields = now.sources[now.app.ports['fields-of'].source];
  assert.ok(opsOf(fields.steps).has('object-from-entries'));
  assert.ok(!opsOf(fields.steps).has('map-pairs'));
  for (const takes of [[], [{ name: 'a', says: 'x' }], [{ name: 'b' }, { name: 'a', says: 'y' }]])
    assert.deepEqual(run(fields, { takes }), Object.fromEntries(takes.map((f) => [f.name, { at: f.name, says: f.says ?? null }])), JSON.stringify(takes));
});

test('only the names it lists, from the module it names, unshadowed and with one plain argument, are read onto the operators', () => {
  const holes = (/** @type {string} */ source) => read(after, source).written.holes.map((/** @type {any} */ h) => h.text);
  // A parameter of the same name is the caller's, never the engine's.
  assert.ok(holes(ENGINE + 'export function f(sha256) { return sha256(1); }\n').length > 0);
  // Another module's canonical is no engine operator.
  assert.ok(holes("import { canonical } from './declaration.js';\nexport function f(v) { return canonical(v); }\n").includes('canonical(v)'));
  // A name the revision doesn't list stays a hole.
  assert.ok(holes("import { returnOf } from '../../live-circuit/circuit/sej/js/declaration.js';\nexport function f(v) { return returnOf(v); }\n").length > 0);
  // Two arguments, or a spread, are no call the operator takes.
  assert.ok(holes(ENGINE + 'export function f(v, w) { return sha256(v, w); }\n').length > 0);
  assert.ok(holes(ENGINE + 'export function f(v) { return canonical(...v); }\n').length > 0);
});

test('a file that uses none of them is written exactly as revision 40 writes it', () => {
  const files = ['docs/coding-agent/project-store/form.mjs', 'docs/coding-agent/cpython-written-steps-v1/rules.js', 'docs/coding-agent/read-expression-into-sej/steps.js',
    'live-circuit/circuit/sej/js/coverage.js', 'live-circuit/circuit/sej/js/model.js'];
  for (const path of files) {
    const source = readFileSync(new URL('../../../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    assert.ok(!source.includes('sej/js/declaration.js') && !source.includes('Object.fromEntries('), path + ' uses none of them');
    const [a, b] = [read(before, source, path), read(after, source, path)];
    assert.deepEqual([b.status, b.code], [a.status, a.code], path);
    assert.equal(canonical(b.written?.sources ?? null), canonical(a.written?.sources ?? null), path);
    assert.equal(canonical(b.written?.holes ?? null), canonical(a.written?.holes ?? null), path);
  }
});

test('a file that does import them loses only the holes of those calls and imports', () => {
  const path = 'live-circuit/circuit/agent/js/project-files.js', source = readFileSync(new URL('../../../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const key = (/** @type {any} */ h) => [h.source, h.line, h.node, h.text].join('|');
  const [a, b] = [read(before, source, path).written.holes.map(key), read(after, source, path).written.holes.map(key)];
  assert.deepEqual(b.filter((h) => !a.includes(h)), []);
  const gone = a.filter((h) => !b.includes(h));
  assert.ok(gone.length > 0);
  for (const h of gone) assert.match(h.split('|').slice(2).join('|'), /^(ImportSpecifier\|(canonical|sha256)|CallExpression\|(canonical|sha256)\()/, h);
});
