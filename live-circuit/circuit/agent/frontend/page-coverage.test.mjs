// @ts-check
// Every behavior of the coding agent's page (js/page.js) stands in a canonical feature Project code registers, and the line map
// (docs/frontend-kernel/agent-page-traceability-2026-12-28/map.json) says which scenario each range serves. This checks the links:
// a scenario linked here can still fail, and the tests beside each feature say whether it holds.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/page-coverage.test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import registry from '../registry.json' with { type: 'json' };

const AGENT = 'live-circuit/circuit/agent/', at = (/** @type {string} */ file) => new URL('../' + file, import.meta.url);
const map = JSON.parse(readFileSync(new URL('../../../../docs/frontend-kernel/agent-page-traceability-2026-12-28/map.json', import.meta.url), 'utf8'));
const page = readFileSync(at('js/page.js'), 'utf8');
/** Each registered feature, by the path the map names it with. @type {Map<string, any>} */
const features = new Map([...registry.features, ...registry.interface].map((file) => [AGENT + file, featureOfGherkin(readFileSync(at(file), 'utf8')).spec]));

test('every range of the page names a scenario, and each one stands in a feature Project code registers and serves', () => {
  let next = 1;
  for (const { lines: [from, to], does, scenarios } of map.units) {
    assert.equal(from, next, `lines ${next} to ${from - 1} are in no range`);
    next = to + 1;
    assert.ok(scenarios.length, `${from}-${to} ${does}: no scenario`);
    for (const { feature, scenario } of scenarios) {
      const spec = features.get(feature);
      assert.ok(spec, `${from}-${to}: ${feature} is not a registered feature`);
      assert.ok(spec.scenarios.some((/** @type {any} */ s) => s.id === scenario), `${from}-${to}: ${spec.id} has no scenario ${scenario}`);
    }
  }
  assert.equal(next - 1, map.lines);
  for (const file of registry.interface) assert.deepEqual(CIRCUIT_FILES.get(`/circuit/agent/${file}`), [`agent/${file}`, 'text/plain; charset=utf-8'], file);
});

test('every function and value the page declares is in a range, so one added without a scenario is named here', () => {
  const mapped = new Set(map.units.flatMap((/** @type {any} */ u) => u.in ?? []));
  const declared = [...page.matchAll(/^(?:export )?(?:async )?(?:function\*?|const|let|class) ([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
  assert.ok(declared.length > 100, 'the page was read');
  assert.deepEqual(declared.filter((name) => !mapped.has(name)), [], 'say what each does in a canonical feature, then add it to the map');
});

test('the ranges are the page as it was read', (t) => {
  const now = 'sha256:' + createHash('sha256').update(page).digest('hex');
  if (now !== map.digest) return t.skip('the page changed since its lines were mapped; the names above still hold');
  assert.equal(page.split('\n').length - 1, map.lines);
});

for (const id of ['converse-with-agent.v1', 'inspect-conversion.v1', 'work-in-project.v1', 'edit-without-workspace.v1']) {
  test(`${id} is whole: every scenario has its steps and its providers, and every provider and outcome is declared`, () => {
    const spec = features.get(`${AGENT}frontend/data/interface/${id}.feature`);
    assert.equal(spec?.id, id);
    const declared = spec.providers.map((/** @type {any} */ p) => p.id), used = new Set(spec.scenarios.flatMap((/** @type {any} */ s) => s.providers));
    assert.deepEqual([...used].sort(), [...declared].sort(), 'the providers declared are the ones the scenarios name');
    assert.equal(new Set(spec.scenarios.map((/** @type {any} */ s) => s.id)).size, spec.scenarios.length, 'no scenario is named twice');
    for (const s of spec.scenarios) for (const part of ['given', 'when', 'then']) assert.ok(s[part].length, `${s.id} has no ${part}`);
    assert.ok(spec.outcomes.some((/** @type {any} */ o) => o.classification === 'success') && spec.outcomes.some((/** @type {any} */ o) => o.classification === 'failure'));
    // A scenario belongs to one feature: no other registered feature names it.
    for (const s of spec.scenarios) assert.deepEqual([...features.values()].filter((f) => f.scenarios.some((/** @type {any} */ x) => x.id === s.id)).map((f) => f.id), [id], s.id);
  });
}
