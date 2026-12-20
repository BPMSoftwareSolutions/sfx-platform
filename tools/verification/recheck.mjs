// Time to feedback on previously found differences. Both passes run the same in-memory writing against its original.
// node --import ./tools/frontend-kernel/register.mjs tools/verification/recheck.mjs [--keep]
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { KEPT, RULES, measureDocument, newestRules } from './gain.mjs';
import { comparisons } from './retrospective.mjs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const before = read(KEPT['installed-conversions']), after = read(KEPT['newest-rules']);
const { checkout, environment, rules } = comparisons(before, after);
const id = p => JSON.stringify([p.export, p.fixture, p.step]);
const finding = p => RULES.classes[p.class].finding;
const files = before.documents.filter(d => d['points-not-agreeing'].some(finding));
const writer = await newestRules(files.map(d => d.file));
const rows = [];
for (const { file, 'points-not-agreeing': prior } of files) {
  const expected = after.documents.find(d => d.file === file);
  const selected = new Set(prior.filter(finding).map(id));
  assert.ok(!expected.holes, 'Cannot recheck a partial writing: ' + file);
  const candidate = writer.writingOf(file);
  assert.equal(candidate.digest, expected.candidate);
  const run = async only => {
    const measured = await measureDocument(file, candidate, only);
    assert.equal(measured.original, expected.original);
    assert.equal(measured.digest, expected.digest);
    assert.equal(measured.points, only ? selected.size : expected.points);
    if (!only) assert.equal(measured.inputs, expected.inputs);
    const seen = measured['points-not-agreeing'];
    assert.deepEqual(seen, expected['points-not-agreeing'].filter(p => !only || selected.has(id(p))));
    return { points: measured.points, inputs: measured.inputs, ms: measured.ms, findings: seen.filter(finding).length };
  };
  // Counterbalance first-use costs within each file. Include argument construction in both measurements.
  const focused = [], full = [];
  focused.push(await run(selected));
  full.push(await run());
  full.push(await run());
  focused.push(await run(selected));
  const row = { file, candidate: candidate.digest, revision: candidate.revision, focused, full,
    additionalFindings: full[0].findings - focused[0].findings };
  console.log(file, focused.map(x => x.ms), full.map(x => x.ms), row.additionalFindings);
  rows.push(row);
}
const sum = mode => rows.flatMap(row => row[mode]).reduce((k, r) => k + r.ms, 0);
const report = { scope: 'Local diagnostic time on prior differences and refusals only. No parity, end-to-end savings or repair claim.',
  checkout, environment, rules, order: ['focused', 'full', 'full', 'focused'], rows,
  focusedMs: sum('focused'), fullMs: sum('full') };
console.log(report.focusedMs, report.fullMs);
if (process.argv.includes('--keep')) writeFileSync(new URL('../../docs/verification/gain/recheck.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
