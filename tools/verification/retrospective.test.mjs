import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparisons, output, retrospective } from './retrospective.mjs';
import { KEPT } from './gain.mjs';

const read = p => JSON.parse(readFileSync(p, 'utf8'));
test('The retained comparison reproduces from both reports, both catalogue reads and the activation receipt', () => {
  const actual = retrospective();
  assert.deepEqual(actual, read(output));
  const points = actual.catalogue.changed.flatMap(c => c.points);
  assert.equal(points.length, actual.catalogue.activationMatched);
  assert.ok(points.some(p => !p.existed && p.before === 'failed' && p.after === 'success'));
  assert.ok(points.some(p => p.existed && p.before === 'failed' && p.after === 'notRun'));
  assert.equal(points.filter(p => p.existed && p.before === 'failed' && p.after === 'success').length, 0);
  assert.equal(actual.conversions.compared + actual.conversions.untested.reduce((n, d) => n + d.points, 0),
    read(KEPT['installed-conversions']).totals.points);
});

test('Different inputs, revisions or environments cannot be credited as a paired comparison', () => {
  const before = read(KEPT['installed-conversions']), after = read(KEPT['newest-rules']);
  assert.throws(() => comparisons(before, { ...after, checkout: null }));
  assert.throws(() => comparisons(before, { ...after, environment: null }));
  const row = after.documents.find(d => d.points);
  row.inputs = null;
  assert.throws(() => comparisons(before, after));
});
