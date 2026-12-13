// Each node-tool operator answers as the Node runtime answers the same work.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { evaluate, preview } from '../../live-circuit/circuit/sej/js/sej.js';
import './operators.mjs';

const lit = value => ({ op: 'literal', value });
const run = expr => evaluate(expr, {});
const here = fileURLToPath(import.meta.url);
const folder = path.dirname(here);

test('node-path answers as the platform\'s path law', () => {
  const cases = [
    ['join', [folder, 'a', '..', 'b.json']], ['join', ['a/', '/b', './c']], ['dirname', [here]], ['basename', [here]],
    ['basename', [here, '.mjs']], ['extname', [here]], ['relative', [folder, here]], ['normalize', ['a//b/../c']],
    ['isAbsolute', [here]], ['isAbsolute', ['a/b']], ['resolve', [folder, '../x', 'y']], ['resolve', [folder, here]],
  ];
  for (const [method, args] of cases) assert.deepEqual(run({ op: 'node-path', method, args: lit(args) }), path[method](...args), method);
  for (const platform of ['posix', 'win32'])
    assert.equal(run({ op: 'node-path', method: 'join', platform, args: lit(['a', 'b']) }), path[platform].join('a', 'b'));
});

test('node-path never reads the process: resolve needs the folder it was handed', () => {
  assert.ok('refused' in preview({ op: 'node-path', method: 'resolve', args: lit(['relative']) }, {}));
  assert.ok('refused' in preview({ op: 'node-path', method: 'join', args: lit(['a', 1]) }, {}));
  assert.ok('refused' in preview({ op: 'node-path', method: 'parse', args: lit(['a']) }, {}));
});

test('node-url answers as Node\'s URL law', () => {
  const href = pathToFileURL(here).href;
  assert.equal(run({ op: 'node-url', method: 'fileURLToPath', args: lit([href]) }), fileURLToPath(href));
  assert.equal(run({ op: 'node-url', method: 'pathToFileURL', args: lit([here]) }), href);
  assert.equal(run({ op: 'node-url', method: 'href', args: lit(['./x.json', href]) }), new URL('./x.json', href).href);
  assert.equal(run({ op: 'node-url', method: 'pathname', args: lit(['https://h.example/a/b?q=1']) }), '/a/b');
  assert.ok('refused' in preview({ op: 'node-url', method: 'pathToFileURL', args: lit(['rel']) }, {}));
  assert.ok('refused' in preview({ op: 'node-url', method: 'fileURLToPath', args: lit(['https://h.example/']) }, {}));
});

test('node-hash answers as createHash', () => {
  for (const encoding of ['hex', 'base64', 'base64url'])
    assert.equal(run({ op: 'node-hash', algorithm: 'sha256', value: lit('héllo'), encoding }), createHash('sha256').update('héllo').digest(encoding));
  assert.equal(run({ op: 'node-hash', algorithm: 'sha256', value: lit('AP8='), from: 'base64', encoding: 'hex' }),
    createHash('sha256').update(Buffer.from([0, 255])).digest('hex'));
  assert.ok('refused' in preview({ op: 'node-hash', algorithm: 'nope', value: lit('x'), encoding: 'hex' }, {}));
});

test('node-pattern replaces, execs and matches as Node does; node-number converts as Number does', () => {
  const pattern = (method, value, re, extra = {}) => run({ op: 'node-pattern', method, value: lit(value), pattern: re.source, flags: re.flags, ...extra });
  for (const [text, re, by] of [['a.b.c', /\./, '-'], ['a.b.c', /\./g, '[$&]'], ['$.a', /^\$\.?/, ''], ['x1y22', /(\d+)/g, '<$1>']])
    assert.equal(pattern('replace', text, re, { with: lit(by) }), text.replace(re, by));
  for (const [text, re] of [['bbb', /^(a)?(b+)$/], ['abb', /^(a)?(b+)$/], ['c', /^(a)?(b+)$/]])
    assert.deepEqual(pattern('exec', text, re), (m => m && [...m].map(v => v ?? null))(re.exec(text)));
  for (const [text, re] of [['[1][23]', /\d+/g], ['x', /\d+/g], ['a1', /(\d)/]])
    assert.deepEqual(pattern('match', text, re), (m => m && [...m].map(v => v ?? null))(text.match(re)));
  assert.throws(() => pattern('replace', 'a', /a/, { with: lit(1) }), /OPERAND_NOT_TEXT/);
  for (const v of ['  12 ', '0x1f', '', 'x', null, true, [], ['5'], [1, 2], {}])
    assert.ok(Object.is(run({ op: 'node-number', value: lit(v) }), Number(v)), JSON.stringify(v));
});

test('node-pattern pieces cut a text where Node\'s replace calls its callback', () => {
  for (const [text, re] of [['a<b>&c', /[&<>]/g], ['xaay', /(a)|(z)/], ['ab', /(?<n>b)?/g], ['', /x*/g]]) {
    const pieces = run({ op: 'node-pattern', method: 'pieces', value: lit(text), pattern: re.source, flags: re.flags });
    const calls = [];
    const replaced = text.replace(re, (...a) => { calls.push(a[0]); return '[' + a[0] + ']'; });
    assert.deepEqual(pieces.filter(p => p.matched).map(p => p.match), calls);
    assert.equal(pieces.map(p => p.matched ? '[' + p.match + ']' : p.text).join(''), replaced);
  }
});

test('node-number tests, node-date, node-sort and node-stringify answer as Node does', () => {
  for (const method of ['isNaN', 'isFinite', 'isInteger', 'isSafeInteger'])
    for (const v of [NaN, 1, 1.5, '1', null, Infinity, 2 ** 60])
      assert.equal(run({ op: 'node-number', method, value: lit(v) }), Number[method](v), method + ' ' + v);
  for (const v of ['2026-12-13T12:00:00Z', '2026-12-13', 'never', null, 'Dec 13 2026'])
    assert.ok(Object.is(run({ op: 'node-date', method: 'parse', value: lit(v) }), Date.parse(/** @type {any} */ (v))), String(v));
  for (const v of ['2026-12-13T12:00:00Z', 1765627200000, 'later']) {
    const made = run({ op: 'node-date', method: 'make', value: lit(v) });
    assert.ok(Object.is(made.$date, new Date(v).getTime()));
    assert.ok(Object.is(run({ op: 'node-date', method: 'time', value: lit(made) }), new Date(v).getTime()));
  }
  assert.equal(run({ op: 'node-date', method: 'iso', value: lit({ $date: 0 }) }), new Date(0).toISOString());
  assert.ok('refused' in preview({ op: 'node-date', method: 'iso', value: lit({ $date: null }) }, {}));
  const items = [{ n: 'c', k: 3 }, { n: 'a', k: 1 }, { n: 'b', k: 1 }, { n: 'd', k: -2 }];
  assert.deepEqual(run({ op: 'node-sort', value: lit(items), keys: lit(items.map(x => x.k)) }), items.slice().sort((a, b) => a.k - b.k));
  const value = { b: [{ z: 1, y: { d: 1, c: 2 } }], a: null, 10: 1, 9: 2 };
  const sorted = (_k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v;
  assert.equal(run({ op: 'node-stringify', value: lit(value), sorted: true }), JSON.stringify(value, sorted));
  assert.equal(run({ op: 'node-stringify', value: lit(value), space: lit(2) }), JSON.stringify(value, null, 2));
});

test('node-url caught answers new URL(...).href, or the error Node throws', () => {
  assert.deepEqual(run({ op: 'node-url', method: 'href', caught: true, args: lit(['https://a.test/x?y']) }), { value: 'https://a.test/x?y', error: null });
  for (const given of [['not a url'], [null]]) {
    let thrown;
    try { new URL(.../** @type {[any]} */ (given)); } catch (e) { thrown = e; }
    assert.deepEqual(run({ op: 'node-url', method: 'href', caught: true, args: lit(given) }),
      { value: null, error: { name: thrown.name, message: thrown.message, code: thrown.code } });
  }
});
