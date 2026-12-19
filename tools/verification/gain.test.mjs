// The kept look-back measures (docs/verification/gain/) hold their contract, are fresh for every installed library document and the rules,
// add up, and the installed one is reproduced by measuring again. The newest-rules report names the rules revision it was written at; a
// later revision does not make it stale, only says what it measured.
//   node --import ./tools/frontend-kernel/register.mjs --test tools/verification/gain.test.mjs
// A red freshness test means a document or the rules changed: measure again with tools/verification/gain.mjs --keep.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { sha256, canonical } from '../../live-circuit/circuit/sej/js/declaration.js';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { RULES, REPORT_CONTRACT, KEPT, installedLibraries, stepsFrom, conventionOnly, measureDocument, reportOf } from './gain.mjs';

const CIRCUIT = fileURLToPath(new URL('../../live-circuit/circuit/', import.meta.url));
const reports = Object.fromEntries(Object.entries(KEPT).map(([m, at]) => [m, JSON.parse(fs.readFileSync(at, 'utf8'))]));
const kept = reports['installed-conversions'];
const lf = (/** @type {string} */ t) => t.replaceAll('\r\n', '\n');
const findingClasses = Object.keys(RULES.classes).filter((c) => RULES.classes[c].finding);

for (const [measure, report] of Object.entries(reports)) {
  test(`${measure}: the kept report holds its contract`, () => {
    assert.deepEqual(problems(REPORT_CONTRACT, report), []);
    assert.equal(report.measure, measure);
  });

  test(`${measure}: the kept report is fresh for the rules and every installed library document`, () => {
    assert.equal(report.rules, sha256(canonical(RULES)), 'gain/rules.json changed since the report was kept');
    assert.deepEqual(report.documents.map((/** @type {any} */ d) => d.file), installedLibraries(), 'the installed library documents changed');
    for (const d of report.documents) {
      const raw = lf(fs.readFileSync(path.join(CIRCUIT, d.file.replace(/\.js$/, '.sej.json')), 'utf8')), doc = JSON.parse(raw);
      assert.equal(d.digest, sha256(raw), `${d.file} changed since the report was kept`);
      assert.equal(d.original, doc.parity.copy.digest, `${d.file}'s retired original changed`);
      if (measure === 'installed-conversions') assert.equal(d.revision, doc.written.revision.n, `${d.file} is measured at the revision it was written at`);
    }
    if (measure === 'newest-rules') assert.equal(new Set(report.documents.map((/** @type {any} */ d) => d.revision)).size, 1, 'one rules revision');
  });

  test(`${measure}: the totals are the sum of the documents`, () => {
    const again = reportOf(report.documents, /** @type {any} */ (measure)).totals;
    assert.deepEqual({ ...report.totals, ms: 0 }, { ...again, ms: 0 });
    assert.equal(report.totals.ms, again.ms);
    for (const d of report.documents) {
      if (d.holes) assert.ok(measure === 'newest-rules' && d.points === 0 && !d['points-not-agreeing'].length, `${d.file}: a writing that leaves code is not run`);
      for (const p of d['points-not-agreeing']) {
        assert.ok(RULES.classes[p.class], p.class);
        assert.equal(Boolean(p.where), p.class === 'differs', `${d.file} ${p.step}: only a difference says where the answers part`);
      }
    }
    assert.equal(report.totals.findings, report.documents.filter((/** @type {any} */ d) => d['points-not-agreeing'].some((/** @type {any} */ p) => findingClasses.includes(p.class))).length);
  });
}

test('a step is one change from the fixture, to the rules depth', () => {
  const steps = stepsFrom({ a: [1, 2], b: 'x' });
  assert.ok(steps.some((s) => s.how === '.a missing' && !('a' in s.value)));
  assert.ok(steps.some((s) => s.how === '.b → ""' && s.value.b === '' && s.value.a.length === 2));
  assert.ok(steps.some((s) => s.how === '.a reversed' && s.value.a[0] === 2));
  assert.ok(steps.some((s) => s.how === '.a[0] plus-one' && s.value.a[0] === 2 && s.value.a[1] === 2));
  assert.equal(stepsFrom(undefined).length, 0);
});

test('only an undefined held as null is a convention', () => {
  assert.ok(conventionOnly('{"a":1}', '{"a":1,"b":null}'));
  assert.ok(conventionOnly('"open=undefined"', '"open=null"'));
  assert.ok(!conventionOnly('{"a":0}', '{"a":null}'));
  assert.ok(!conventionOnly('[1]', '[1,null]'));
});

// Documents quick to measure, with and without findings; their entries must come back point for point.
for (const file of ['api-catalogue/js/sha256.js', 'api-catalogue/js/host-of.js', 'agent/js/parts.js', 'experience-document.js', 'run-analysis/js/when.js', 'workbench/js/graph-of.js']) {
  test(`measuring ${file} again reproduces its kept entry`, async () => {
    const entry = kept.documents.find((/** @type {any} */ d) => d.file === file);
    assert.ok(entry, file);
    const again = await measureDocument(file);
    assert.deepEqual({ ...again, ms: 0 }, { ...entry, ms: 0 });
  });
}
