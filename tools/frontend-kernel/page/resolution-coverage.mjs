// Offline comparison of the adopted screen states with Project code's scenario reader.
// Run with node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/resolution-coverage.mjs
// No project edits, catalogue calls or live acceptance evidence are produced.
import assert from 'node:assert/strict';
import { mapOf } from '../../coverage/coverage.mjs';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import { bundle, hold } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { contracts } from '../../../live-circuit/circuit/agent/js/data.js';
import { addressOf, initial } from '../../../live-circuit/circuit/agent/js/frontend.js';
import { beatsOf, ctx, fixtureRun, seek } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { readScenarios, SCENARIOS } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { inlined } from '../../../live-circuit/circuit/contract-check.js';

const D = bundle(), R = ctx(D);
const flow = contracts.get('frontend/contracts/flow/project-scenarios.v1.schema.json'), schema = flow && inlined(flow, contracts.values());
const { screens } = mapOf('scenario-resolution');
assert.ok(schema && screens.length);
// Project code owns the address. Exercise it with a kept IDE project, independent of the scene renderer.
const page = dataOfKept(), project = Object.keys(page.projects)[0];
assert.ok(project && D.surface.views.length);
for (const { id } of D.surface.views) {
  const expected = D.surface.address.replace('{project}', project).replace('{view}', id);
  const actual = addressOf(initial(page, { screen: 'ide', project, view: id }));
  const query = new URLSearchParams(actual.split('?')[1]);
  if (query.get('project') !== project || query.get('view') !== id) {
    console.log(`Project code returned ${actual} for ${expected}`);
    process.exitCode = 1;
  }
}

const seen = new Set();
let documents = 0, matched = 0, rules = 0;

for (const screen of screens) {
  const id = screen.scene.slice(screen.design.length + 1);
  const label = screen.id.slice(screen.design.length + 1);
  const beats = beatsOf(D.scenes[id]);
  const index = beats.findIndex(b => [screen.scene, b.chapter, b.id].join('/') === screen.beat);
  assert.ok(index >= 0 && !seen.has(screen.beat), screen.beat);
  seen.add(screen.beat);
  const s = seek(D, id, index + 1);
  if (!s.resolved.includes(s.rev)) {
    assert.equal(s.view, 'rules', label);
    assert.ok(s.ranFixtures && D.fixtures.fixtures.length, label);
    for (const f of D.fixtures.fixtures) {
      const run = fixtureRun(D, f);
      assert.ok(run.holds, f.id);
      if (f.twin) {
        const twin = fixtureRun(D, D.fixtures.fixtures.find(other => other.id === f.twin));
        assert.deepEqual([run.outcome, run.result?.ids], [twin.outcome, twin.result?.ids], f.id);
      }
    }
    rules++;
    console.log(`${label}  ${D.fixtures.fixtures.length} offline fixtures, no project document`);
    continue;
  }

  // Pass the exact document to the page. Keep the revision and the run provenance as written.
  const doc = R.document(s), record = R.record(s);
  hold('document', doc, label);
  hold('resolution', record, label);
  assert.equal(record.revision, doc.revision, label);
  documents++;
  const read = readScenarios({ [SCENARIOS]: JSON.stringify(doc) }, R.world(s.rev), schema);
  const context = `${label}  ${s.rev}  ${doc.scenarios.length} scenarios, ${doc.coverage.claimed}/${doc.coverage.steps} steps`;
  if (read.refused) {
    console.log(`${context}  refused (${read.refused.length} diagnostics, first: ${read.refused[0]})`);
    continue;
  }
  assert.ok(!read.absent && read.same, label);
  assert.deepEqual(read.scenarios.map(sc => sc.id), doc.scenarios.map(sc => sc.id), label);
  assert.deepEqual(read.coverage, doc.coverage, label);
  matched++;
  console.log(`${context}  reader agrees on revision, scenario IDs and step counts`);
}
assert.deepEqual(new Set(screens.map(screen => screen.scene.split('/').at(-1))), new Set(Object.keys(D.scenes)));
assert.ok(documents > 0);
console.log(`${matched}/${documents} project screens matched the reader, ${rules} Rules screens checked offline`);
if (matched !== documents) process.exitCode = 1;
