// Project code's consumers held to their fixtures (fixtures/consumers/<consumer>.json, contract: contracts/consumer-fixtures.schema.json): each a change to
// a real starting state (consumer-bases.mjs), the clause it proves and what it ends on. A fixture whose guard is missing runs todo, as does the last test.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/consumer-fixtures.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, unknown } from '../../../live-circuit/circuit/contract-check.js';
import { outcomeOf, baseOf } from './consumer-bases.mjs';

const json = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const FS = json('contracts/consumer-fixtures.schema.json'), E = json('../../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json');
const files = readdirSync(new URL('fixtures/consumers/', import.meta.url)).map((n) => ({ name: n, ...json('fixtures/consumers/' + n) }));
const at = (/** @type {any} */ doc, /** @type {string} */ p) => p.split('/').slice(1).reduce((x, k) => x?.[k.replaceAll('~1', '/').replaceAll('~0', '~')], doc);
const outcomes = (/** @type {string} */ scene) => E.features.find((/** @type {any} */ x) => x.scene === scene)?.feature.outcomes.map((/** @type {any} */ o) => o.id);
/** The outcomes of every scene a consumer serves: a provider's own answer may share its word with a scene it has no part in. */
const served = (/** @type {any} */ c) => E.features.filter((/** @type {any} */ x) => x.feature.scenarios.some((/** @type {any} */ y) => c.serves.includes(y.id))).flatMap((/** @type {any} */ x) => outcomes(x.scene));

test('each fixture holds to its contract, and names a clause, scene and outcome its consumer and the experience declare', () => {
  assert.deepEqual(unknown(FS), []);
  const ids = files.flatMap((F) => F.fixtures.map((/** @type {any} */ f) => f.id));
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  for (const F of files) {
    const { name, ...doc } = F;
    assert.deepEqual([name, ...problems(FS, doc)], [F.consumer + '.json'], name);
    const consumer = E.consumers.find((/** @type {any} */ c) => c.id === F.consumer);
    for (const f of F.fixtures) {
      assert.ok(consumer && at(consumer, f.clause) !== undefined && outcomes(f.scene), f.id);
      // The scene's own outcome, or a refusal code: never the outcome of another scene it serves.
      assert.ok(outcomes(f.scene).includes(f.expect) || (/^[A-Z][A-Z_]*$/.test(f.expect) && !served(consumer).includes(f.expect)), f.id);
    }
  }
});

for (const F of files) for (const f of F.fixtures) {
  test(`${F.consumer}${f.clause} ${f.id}: ${f.label}`, { todo: f.todo }, async () => {
    const got = await outcomeOf(f);
    assert.deepEqual([got.ended, got.reason], [f.expect, f.reason ?? null], got.error?.stack);
    const asked = got.questions.join('\n');
    if (f.asked?.questions !== undefined) assert.equal(got.questions.length, f.asked.questions);
    for (const text of f.asked?.holds ?? []) assert.ok(asked.includes(text), 'asked: ' + text);
    for (const text of f.asked?.lacks ?? []) assert.ok(!asked.includes(text), 'never asked: ' + text);
    if (f.same) assert.deepEqual([at(got.answer, f.same) !== undefined, at(got.answer, f.same)], [true, at((await baseOf(f)).answer, f.same)]);
  });
}

const proven = new Set(files.flatMap((F) => F.fixtures.filter((/** @type {any} */ f) => !f.todo).map((/** @type {any} */ f) => F.consumer + f.clause)));
const open = E.consumers.filter((/** @type {any} */ c) => ['fixtures', 'loop'].includes(c.proven?.by))
  .flatMap((/** @type {any} */ c) => c.never.map((/** @type {string} */ _, /** @type {number} */ i) => `${c.id}/never/${i}`)).filter((/** @type {string} */ k) => !proven.has(k));
test('every never clause of a consumer proven by fixtures or loop has a fixture that proves it', { todo: open.length ? open.join(', ') : false }, () => {
  assert.deepEqual(open, []);
});
