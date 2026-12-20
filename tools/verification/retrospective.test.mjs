import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparisons, output, retrospective } from './retrospective.mjs';
import { KEPT, RULES } from './gain.mjs';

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

test('Recheck timings include every affected file and both orders, with outcomes tied to the independent full run', () => {
  const report = read(new URL('recheck.json', output));
  const before = read(KEPT['installed-conversions']), after = read(KEPT['newest-rules']);
  const findings = d => d['points-not-agreeing'].filter(p => RULES.classes[p.class].finding);
  const key = p => JSON.stringify([p.export, p.fixture, p.step]);
  const files = before.documents.filter(d => findings(d).length);
  assert.deepEqual(report.rows.map(row => row.file), files.map(d => d.file));
  assert.deepEqual(report.order, ['focused', 'full', 'full', 'focused']);
  assert.equal(report.rules, before.rules);
  assert.deepEqual(report.environment, before.environment);
  assert.equal(report.checkout, before.checkout);
  for (const [i, row] of report.rows.entries()) {
    const doc = after.documents.find(d => d.file === row.file);
    assert.equal(row.candidate, doc.candidate);
    const selected = new Set(findings(files[i]).map(key));
    const left = findings(doc).filter(p => selected.has(key(p))).length;
    assert.equal(row.additionalFindings, findings(doc).length - left);
    for (const mode of ['focused', 'full']) {
      assert.equal(row[mode].length, 2);
      for (const r of row[mode]) {
        assert.ok(Number.isSafeInteger(r.ms) && r.ms >= 0);
        assert.equal(r.inputs, mode === 'full' ? doc.inputs : row.focused[0].inputs);
        assert.equal(r.points, mode === 'full' ? doc.points : selected.size);
        assert.equal(r.findings, mode === 'full' ? findings(doc).length : left);
      }
    }
  }
  for (const mode of ['focused', 'full']) assert.equal(report[mode + 'Ms'], report.rows.flatMap(r => r[mode]).reduce((s, r) => s + r.ms, 0));
});
