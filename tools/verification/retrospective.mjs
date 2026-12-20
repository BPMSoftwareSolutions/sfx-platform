// node --import ./tools/frontend-kernel/register.mjs tools/verification/retrospective.mjs [--keep]
// Compare only the same documents, inputs and evidence. No discovery or execution on the API host.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { activeRead, activationEvidence } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { commandScene } from '../../live-circuit/circuit/console-documents.js';
import { inspectionOf } from '../../live-circuit/circuit/sej/js/inspection.js';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { obligationStandingOf, verificationOf } from '../../live-circuit/circuit/sej/js/verify-circuit.js';
import { KEPT, RULES } from './gain.mjs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const evidence = path => JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/evidence/' + path, import.meta.url))));
export const output = new URL('../../docs/verification/gain/retrospective.json', import.meta.url);
const count = states => Object.fromEntries([...new Set(states)].sort().map(s => [s, states.filter(x => s === x).length]));

export function comparisons(before, after) {
  assert.equal(before.measure, 'installed-conversions');
  assert.equal(after.measure, 'newest-rules');
  assert.equal(before.rules, sha256(canonical(RULES)));
  assert.equal(before.rules, after.rules);
  assert.equal(before.checkout, after.checkout);
  assert.deepEqual(before.environment, after.environment);
  assert.deepEqual(before.documents.map(d => d.file), after.documents.map(d => d.file));
  const changes = [], untested = [];
  let compared = 0;
  const key = p => JSON.stringify([p.export, p.fixture, p.step]);
  const index = d => {
    const map = new Map(d['points-not-agreeing'].map(p => [key(p), p.class]));
    assert.equal(map.size, d['points-not-agreeing'].length, d.file);
    return map;
  };
  for (const [i, a] of before.documents.entries()) {
    const b = after.documents[i];
    assert.equal(a.digest, b.digest);
    assert.equal(a.original, b.original);
    if (b.holes) { untested.push({ file: a.file, holes: b.holes.length, points: a.points }); continue; }
    assert.ok(b.candidate && a.inputs && a.points === b.points && a.inputs === b.inputs, a.file);
    compared += a.points;
    const left = index(a), right = index(b);
    for (const id of new Set([...left.keys(), ...right.keys()])) {
      const from = left.get(id) ?? 'sameJSON', to = right.get(id) ?? 'sameJSON';
      if (from === to && !RULES.classes[from]?.finding) continue;
      changes.push({ file: a.file, point: JSON.parse(id), from, to });
    }
  }
  return { checkout: before.checkout, environment: before.environment, rules: before.rules, compared, untested,
    transitions: count(changes.map(p => p.from + ' -> ' + p.to)), changes };
}

export function catalogueReplay() {
  const paths = ['2026-12-10/api-catalogue-fixtures/active-39.json.gz', '2026-12-11/fixture-twins/active-55.json.gz'];
  const receipt = '2026-12-11/fixture-twins/activate-receipt-f761c6aa.json.gz';
  const [before, after] = paths.map(path => activeRead(evidence(path), path.slice(0, 10)));
  const activation = activationEvidence(after, [evidence(receipt)]);
  assert.ok(activation && !activation.mismatched.length, 'Activation evidence must match generation 55');
  const changed = [], added = [], removed = [];
  const members = active => new Map(active.manifest.capabilities.map(c => [c.capabilityId, c]));
  const a = members(before), b = members(after);
  let ordinal = 0;
  for (const [id, current] of b) {
    const prior = a.get(id), first = ordinal + 1;
    ordinal += current.fixtures.length;
    if (!prior) { added.push(id); continue; }
    const documentChanged = prior.documentDigest !== current.documentDigest;
    const fixturesChanged = canonical(prior.fixtures) !== canonical(current.fixtures);
    if (!documentChanged && !fixturesChanged) continue;
    const inspect = active => commandScene(active, { capabilityId: id }).inspect();
    const examples = inspectionOf(inspect(after)).examples;
    assert.equal(examples.length, current.fixtures.length);
    // Use the later expectations on both revisions, and never feed one in as a provider answer.
    const replay = active => {
      const view = inspectionOf({ ...inspect(active), examples: structuredClone(examples) });
      const v = verificationOf(view);
      assert.ok(v, id);
      const row = obligationStandingOf(v, new Set(['examples'])).find(x => x.method === 'fixtures');
      const states = row?.result.checks.map(c => c.state) ?? [];
      assert.equal(states.length, examples.length);
      return states;
    };
    const left = replay(before), right = replay(after);
    const points = current.fixtures.map((fixture, i) => {
      const matched = activation.passed.some(p => p.command === id && p.ordinal === first + i &&
        canonical(p.input) === canonical(fixture.input) && canonical(p.outcome) === canonical(fixture.expected));
      return { ordinal: first + i, existed: prior.fixtures.some(f => canonical(f) === canonical(fixture)),
        before: left[i], after: right[i], activationMatched: matched };
    });
    changed.push({ id, documentChanged, fixturesChanged, points });
  }
  for (const id of a.keys()) if (!b.has(id)) removed.push(id);
  const points = changed.flatMap(c => c.points);
  return { source: 'staging', paths, receipt, activation: activation.runId, revisions: [before, after].map(x => x.catalogDigest),
    activationMatched: points.filter(p => p.activationMatched).length, before: count(points.map(p => p.before)),
    after: count(points.map(p => p.after)), added, removed, changed };
}

export function retrospective() {
  return {
    scope: 'Retained conversion comparisons and changed catalogue entries. No inference of working time or runs saved.',
    conversions: comparisons(read(KEPT['installed-conversions']), read(KEPT['newest-rules'])),
    catalogue: catalogueReplay(),
  };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const report = retrospective();
  console.log(report.conversions.compared, report.conversions.transitions, report.conversions.untested);
  console.log(report.catalogue.changed.length, report.catalogue.before, report.catalogue.after, report.catalogue.activationMatched);
  if (process.argv.includes('--keep')) writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
}
