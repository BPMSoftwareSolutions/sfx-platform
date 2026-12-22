// Every contract identity Project code's experience contract names, resolved to its schema by rule (sej/js/contract-identities.js): the
// audit of 2026-12-22's first check to add. The rules are held to their fixtures (tools/frontend-kernel/page/fixtures/contract-identities.json),
// and the kept experience is resolved against every schema a page registers. Until every identity resolves, the last test is todo.
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, unknown } from '../../contract-check.js';
import { contractIdentities, requestSchemaOf } from '../../sej/js/contract-identities.js';
import { registries } from '../../../../tools/coverage/contracts.mjs';
import { experienceServed } from './resolution-design.mjs';

const json = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, new URL('../../../../', import.meta.url)), 'utf8'));
const F = json('tools/frontend-kernel/page/fixtures/contract-identities.json'), FS = json('tools/frontend-kernel/page/contracts/contract-identity-fixtures.schema.json');
const IDS = contractIdentities(json('live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json'), [...registries().registered.keys()].map((path) => ({ path, doc: json(path) })));
/** An identity as a fixture expects it. @param {any} x */
const seen = (x) => x.rule === 'input' ? { rule: x.rule, scenes: x.scenes } : x.rule ? { rule: x.rule, at: x.path + x.pointer } : { rule: null, candidates: x.candidates };

test('the rules resolve each fixture\'s identities as it expects', () => {
  assert.deepEqual([...unknown(FS), ...problems(FS, F)], []);
  for (const f of F.fixtures) {
    const features = (f.scenes ?? []).map((/** @type {any} */ s) => ({ scene: s.scene, feature: { input: { contract: s.input, fields: s.fields }, outcomeContract: s.outcome } }));
    const got = contractIdentities({ features, consumers: [{ consumes: f.names ?? [], produces: [] }] }, f.schemas);
    assert.deepEqual(Object.fromEntries([...got].map(([id, x]) => [id, seen(x)])), f.expect, f.id);
  }
});

test('each scene\'s input contract is the request its served feature makes', () => {
  for (const { scene, feature } of experienceServed().experience.features) assert.deepEqual(IDS.get(feature.input.contract)?.schema, requestSchemaOf(feature), scene);
});

test('every schema a rule resolves is one the contract check reads in full', () => {
  for (const x of IDS.values()) if (x.rule) assert.deepEqual(unknown(x.schema), [], x.id);
});

test('every contract the experience names resolves to a schema', { todo: 'contracts no rule resolves yet: the audit of 2026-12-22 lists them, and three it counts as held name no contractId' }, () => {
  assert.deepEqual([...IDS.values()].filter((x) => !x.rule).map((x) => x.id), []);
});
