// The engine's language evaluation (sej/js/expression.js): an integer the language works out is kept to the profile's bits as that
// language keeps it, by two's-complement wrapping, the way Java's int and long and C#'s int and long wrap, and never through floating
// point. The design's copy (circuit-maintenance js/expression.js, unchanged from 802be68e to c1530750) wraps by adding half the span in
// floating point, so at 64 bits every small value rounds away: kept(3) is 0, and priceCents * quantity + 500 with 1250 and 3 gives 4096
// against SEJ's 4250 (docs/coding-agent/build-round-validation-2026-12-23.md, "Decision 4 The kept() defect").
//
// Each expression is read by a profile Project code serves (agent/frontend/data/resolution/languages/), its bits set where a case names
// them, and its value worked out by the language's own rules (valueOf).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { readExpression, valueOf } from './js/expression.js';
import { preview } from './js/sej.js';

const LANGS = new URL('../agent/frontend/data/resolution/languages/', import.meta.url);
const profiles = Object.fromEntries(await Promise.all((await readdir(LANGS)).filter((f) => f.endsWith('.json')).map(async (f) => {
  const { $schema: _, ...p } = JSON.parse(await readFile(new URL(f, LANGS), 'utf8'));
  return [p.id, p];
})));
/** A profile that keeps integers in a fixed number of bits, at the bits a case names. */
const fixed = Object.values(profiles).find((p) => p.numbers?.bits > 0);
/** @param {number} bits */
const at = (bits) => ({ ...fixed, numbers: { ...fixed.numbers, bits } });

/** One step that sends an integer to its port: the expression stands at the field the port's contract types as an integer. */
const src = {
  id: 'kept-integers',
  given: [{ name: 'quantity', type: 'integer' }],
  providers: [{ id: 'ledger/record', request: { type: 'object', properties: { total: { type: 'integer' } } }, answer: { type: 'object', properties: {} } }],
  steps: [{ name: 'recorded', provider: 'ledger/record', expression: { op: 'object', fields: { total: { op: 'literal', value: 0 } } } }],
  outcomes: [{ id: 'done', when: { op: 'literal', value: true } }],
};
const POINTER = '/steps/recorded/expression/fields/total';
/** The expression read by the profile and its value by the language's rules, beside SEJ's. @param {any} P @param {string} text */
function both(P, text) {
  const r = readExpression(text, P, src, POINTER);
  assert.ok(!r.refused, `${P.id} reads ${JSON.stringify(text)}: ${JSON.stringify(r.refused)}`);
  return { native: valueOf(r.tree, P, {}), sej: preview(r.sej, { input: {} }).value };
}

test('a profile Project code serves keeps integers in fixed bits', () => {
  assert.ok(fixed, 'some profile names bits');
});

test('at 64 bits, a small integer is kept as it is, and agrees with SEJ', () => {
  const P = at(64);
  for (const [text, want] of [['1 + 2', 3], ['0 - 3', -3], ['1250 * 3 + 500', 4250], ['3000 * 1', 3000], ['7 / 2', 3], ['0 - 7 / 2', -3]]) {
    const v = both(P, /** @type {string} */ (text));
    assert.equal(v.native, want, `${text} at 64 bits`);
    assert.equal(v.native, v.sej, `${text}: the language and SEJ agree`);
  }
});

test('at 64 bits, an integer at the edge of what a double holds exactly is kept exactly', () => {
  const P = at(64);
  // 2^53 - 1 is the largest integer a double holds with every lower integer: kept, not rounded.
  assert.equal(both(P, '9007199254740990 + 1').native, 9007199254740991);
  assert.equal(both(P, '0 - 9007199254740990 - 1').native, -9007199254740991);
});

test('at 32 bits, an integer past the range wraps as Java\'s int does', () => {
  const P = at(32);
  assert.equal(both(P, '1 + 2').native, 3);
  assert.equal(both(P, '0 - 3').native, -3);
  assert.equal(both(P, '1250 * 3 + 500').native, 4250);
  assert.equal(both(P, '2147483647 + 1').native, -2147483648, 'Integer.MAX_VALUE + 1');
  assert.equal(both(P, '0 - 2147483647 - 2').native, 2147483647, 'Integer.MIN_VALUE - 1');
  assert.equal(both(P, '65536 * 65536').native, 0, '2^16 * 2^16');
  assert.equal(both(P, '65536 * 32768').native, -2147483648, '2^16 * 2^15');
  assert.equal(both(P, '4294967295 + 0').native, -1, '2^32 - 1');
});

test('at 32 bits, a wrapped value parts from SEJ\'s, which never wraps', () => {
  const v = both(at(32), '2147483647 + 1');
  assert.notEqual(v.native, v.sej);
  assert.equal(v.sej, 2147483648);
});
