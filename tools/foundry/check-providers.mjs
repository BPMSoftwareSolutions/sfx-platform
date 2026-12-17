// Qualify the page bindings separately. The supplied Foundry map and its verifier stay unchanged.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapOf, digestOf } from '../coverage/coverage.mjs';
import { bundle } from '../../live-circuit/circuit/estate-foundry/design.mjs';
import engines from '../../live-circuit/circuit/sej/data/kernels.json' with { type: 'json' };

const map = mapOf('foundry');
assert.ok(map.plan.dependsOn.includes('frontend-kernel'));
const ledger = JSON.parse(readFileSync(new URL('../../docs/coverage/foundry.evidence.json', import.meta.url), 'utf8'));
assert.equal(ledger.map, digestOf(map));
const D = bundle(), profiles = D.cm.kernels.profiles;
const page = D.workspace.transform.doc.kernels.dom;
const declared = engines.kernels.find(k => k.id === page);
assert.ok(declared);
const prerequisite = mapOf('frontend-kernel').kernels.kernels.find(k => k.id === page);
assert.deepEqual(prerequisite, {id:page, word:declared.word, runtime:declared.runtime});
const expected = Object.keys(profiles).filter(p => profiles[p].kernel === page);
assert.ok(expected.length);
const seen = new Set();
let count = 0, drawings = 0;
for (const {id} of map.captures) {
  const capture = ledger.captures[id];
  assert.ok(capture?.kernels, id);
  const wires = capture.kernels.providers.filter(p => p.kernel === page || expected.includes(p.id));
  if (!wires.length) continue;
  drawings++;
  for (const p of wires) {
    assert.ok(expected.includes(p.id), id + ' ' + p.id);
    assert.equal(p.through, 'profile', id);
    assert.equal(p.kernel, page, id);
    assert.equal(p.wires, 1, id);
    seen.add(p.id);
    count++;
  }
}
assert.deepEqual(seen, new Set(expected));
console.log(page + ' · ' + count + ' bindings on ' + drawings + ' captures · ' + expected.join(', '));
