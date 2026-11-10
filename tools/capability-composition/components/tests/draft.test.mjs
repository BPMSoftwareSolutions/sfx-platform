// The draft records only a composed candidate whose source is retained and preflighted at the digest it would install.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeDraft} from '../index.mjs';
import {estateCopy, read} from './fixtures.mjs';

const candidate = read('build/candidates/compose-capability-feature.json');
const predicted = read('qualification/predicted-after-digests.json').find(p => p.capabilityId === 'compose-capability-feature');
const owner = '565de6d4-ebcd-408b-9359-04d21dc62183';
const preflight = {contractId: 'engineering-change-receipt.v1', sourceDigest: candidate.procedure.sourceDigest, mode: 'preflight',
  disposition: 'APPLIED_AND_ROLLED_BACK', ledger: {disposition: 'NOT_RECORDED_PREFLIGHT',
    objects: [{objectName: candidate.procedure.name, objectType: 'PROCEDURE', afterDigest: predicted.predictedAfterDigest}]}};
const fixed = {newId: () => '0F0E0D0C-0B0A-4908-8706-050403020100', now: () => '2026-11-10T04:00:00.0000000Z'};

test('a composed, retained and preflighted candidate is RECORDABLE with the owner retention members', async () => {
  const outcome = await composeDraft({ownerPrincipalId: owner.toUpperCase(), candidate, preflight},
    {estate: estateCopy({retained: [candidate.procedure.sourceDigest]}), ...fixed});
  assert.equal(outcome.status, 'RECORDABLE');
  assert.equal(outcome.draft.ownerPrincipalId, owner);
  assert.equal(outcome.draft.procedure.installedDigestAfterPreflight, predicted.predictedAfterDigest);
  assert.equal(outcome.draft.dslDigest, candidate.dslDigest);
  assert.equal(outcome.draft.modelProvider, 'none: deterministic composition');
  assert.deepEqual(outcome.retention, {ownerPrincipalId: owner, scope: 'principal', artifactKind: 'capability-draft',
    name: 'compose-capability-feature-draft.json', mediaType: 'application/json', collectionId: '0f0e0d0c-0b0a-4908-8706-050403020100',
    collectionKey: '01-draft', capabilityId: 'compose-capability-draft'});
});

test('the declared-change receipt that carries the preflight is unwrapped', async () => {
  const carried = {contractId: 'declared-change-receipt.v1', disposition: 'COMMITTED', result: [[{value: JSON.stringify(preflight)}]]};
  const outcome = await composeDraft({ownerPrincipalId: owner, candidate, preflight: carried},
    {estate: estateCopy({retained: [candidate.procedure.sourceDigest]}), ...fixed});
  assert.equal(outcome.status, 'RECORDABLE');
});

test('an unretained source and a missing preflight are refused by name', async () => {
  const outcome = await composeDraft({ownerPrincipalId: owner, candidate, preflight: {}}, {estate: estateCopy(), ...fixed});
  assert.deepEqual(outcome.diagnostics.map(x => x.code), ['DRAFT_PROCEDURE_SOURCE_NOT_RETAINED', 'DRAFT_PREFLIGHT_NOT_PROVEN']);
});

test('a candidate whose DSL was altered after composition is refused', async () => {
  const outcome = await composeDraft({ownerPrincipalId: owner, candidate: {...candidate, dsl: candidate.dsl + '\n'}, preflight},
    {estate: estateCopy({retained: [candidate.procedure.sourceDigest]}), ...fixed});
  assert.deepEqual(outcome.diagnostics.map(x => x.code), ['DRAFT_DSL_DIGEST_MISMATCH']);
});
