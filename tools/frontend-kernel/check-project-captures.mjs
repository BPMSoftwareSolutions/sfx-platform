// Check the actual image bytes and the project-specific kernel assignments.
// Read only. The design's pinned coverage map and its gate stay independent.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { digestOf, mapOf, ROOT } from '../coverage/coverage.mjs';
import { bundle } from '../../live-circuit/circuit/agent/frontend/resolution-design.mjs';

const plan = 'scenario-resolution', map = mapOf(plan), frontend = mapOf('frontend-kernel');
const ledger = JSON.parse(readFileSync(path.join(ROOT, 'docs/coverage', plan + '.evidence.json'), 'utf8'));
assert.equal(ledger.map, digestOf(map));
assert.equal(ledger.plan, plan);
const D = bundle(), rules = D.ruleset, declarations = D.obligations.obligations;
const page = D.cm.kernels.profiles[rules.scenario.provider].kernel;
assert.equal(page, rules.scenario.kernel);
assert.equal(page, map.kernels.profiles[rules.scenario.provider]);
assert.equal(page, frontend.kernels.profiles[rules.scenario.provider]);
assert.equal(rules.kernel, map.kernels.run);

// Resolve the calling operation's callee from the obligation and project binding,
// independently of the layout, the SVG and the capture tool.
const binding = d => d.bindings.find(b => b.project === D.project.id);
const profiles = new Map(Object.entries(D.cm.kernels.profiles).map(([id, p]) => [id, p.kernel]));
for (const d of declarations) {
  for (const op of binding(d)?.operations ?? []) {
    if (!op.invokes) continue;
    const target = declarations.find(x => x.id === op.invokes);
    assert.ok(target, op.invokes);
    profiles.set(target.intent.scenario, binding(target)?.kernel ?? page);
  }
}
const counts = new Map(), seen = new Map();
assert.equal(Object.keys(ledger.captures).length, map.captures.length);
for (const shot of map.captures) {
  const e = ledger.captures[shot.id];
  assert.ok(e, shot.id);
  const png = readFileSync(path.join(ROOT, e.screenshot.path));
  assert.equal(createHash('sha256').update(png).digest('hex'), e.screenshot.sha256, shot.id);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', shot.id);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [shot.width, shot.height], shot.id);
  assert.deepEqual([e.console.errors, e.console.warnings, e.admitted], [0, 0, []], shot.id);
  const size = `${shot.client} ${shot.width}×${shot.height}`;
  counts.set(size, (counts.get(size) ?? 0) + 1);
  for (const p of e.kernels.providers) {
    const own = profiles.get(p.id), expected = own ?? e.kernels.run ?? rules.kernel;
    assert.ok(D.cm.kernels.kernels.some(k => k.id === expected), expected);
    assert.ok(map.kernels.kernels.some(k => k.id === expected), expected);
    assert.deepEqual([p.kernel, p.through, p.wires], [expected, own ? 'profile' : 'generic-capability-invocation', 1], shot.id + ' ' + p.id);
    const key = p.id + ' → ' + p.kernel;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
}
assert.ok(seen.size);
console.log(Object.fromEntries(counts));
console.log(Object.fromEntries(seen));
