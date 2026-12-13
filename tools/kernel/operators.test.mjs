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
