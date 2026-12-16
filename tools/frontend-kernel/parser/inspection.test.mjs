import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { brotliCompressSync } from 'node:zlib';
import { selectedDefinition, parserTestimony } from './inspection.mjs';

const id = 'frontend-parser-v1', kind = 'PROVIDER', namespace = 'sidefx:providers';
const address = { kind, namespace, id };

test('positive selection needs the exact key, current bytes and matching inspection in one model', async () => {
  const declaration = { address }, text = JSON.stringify(declaration);
  const digest = 'sha256:' + createHash('sha256').update(text).digest('hex');
  const hit = { ...address, digest };
  const def = { ...hit, contractId: 'agent-declaration.v1', current: true, revision: 1, revisions: 1,
    declaration, bytes: Buffer.byteLength(text) };
  const row = { object_kind: kind, namespace_id: namespace, provider_id: id,
    provider_state: 'DECLARED', definition_digest: digest.slice(7) };
  const first = Array.from({ length: 50 }, (_, i) => ({ ...hit, namespace: 'other' + i }));
  const last = { contractId: 'catalogue-search.v1', model: 34, offset: 50, matches: [hit] };
  const check = (page = {}, identity = {}, definition = {}) => selectedDefinition(async path => {
    if (path === 'catalogue/search?text=' + id + '&kinds=provider&offset=0') return { ...last, offset: 0, matches: first };
    if (path === 'catalogue/search?text=' + id + '&kinds=provider&offset=50') return { ...last, ...page };
    if (path === 'declarations/' + digest) return { ...def, ...definition };
    assert.equal(path, 'providers/' + id + '/inspection');
    return { status: 'READ', providerId: id, identityResultSet: 'provider_identity',
      resultSets: [{ name: 'provider_identity', rows: [{ ...row, ...identity }] }] };
  }, kind, namespace, id);
  assert.deepEqual(await check(), { model: 34, def });
  await assert.rejects(check({ matches: [] }), /unverified/);
  await assert.rejects(check({ matches: [hit, hit] }), /Duplicate/);
  await assert.rejects(check({ model: 35 }), /Incomparable/);
  await assert.rejects(check({}, { provider_state: 'ABSENT' }), /conflicts/);
  await assert.rejects(check({}, { namespace_id: 'other' }), /conflicts/);
  await assert.rejects(check({}, { definition_digest: '0'.repeat(64) }), /conflicts/);
  await assert.rejects(check({}, {}, { current: false }), /mismatch/);
  await assert.rejects(check({}, {}, { declaration: { address: { ...address, id: 'frontend-parser-v2' } } }), /bytes/);
});

test('a completed parser run needs its own successful read testimony', () => {
  const runId = 'sample';
  const run = { runId, state: 'completed', exitCode: 0, partial: false, capability: { subject: 'parse-frontend-syntax' } };
  const fact = { testimonyType: 'cell-execution-testimony.v1', cellId: 'cell:mechanic:parse-frontend-syntax.read',
    providerProfileId: id, disposition: 'completed', outcomeVariant: 'WRITTEN' };
  function check(change = {}, state = {}) {
    const event = { kind: 'observation', cursor: 1, eventId: 'urn:sfx-api:run-event:sample:1', payload: { ...fact, ...change } };
    const bytes = brotliCompressSync(Buffer.from(JSON.stringify([event])));
    const chunk = { firstCursor: 1, lastCursor: 1, recordCount: 1, content: bytes.toString('base64'),
      sha256: createHash('sha256').update(bytes).digest('hex') };
    return parserTestimony(runId, { status: 'READ', runId, run: { ...run, ...state } },
      { status: 'READ', runId, lastCursor: 1, chunks: [chunk] });
  }
  assert.deepEqual(check(), { runId, cursor: 1, profile: id, outcome: 'WRITTEN' });
  assert.throws(() => check({ providerProfileId: 'other' }), /testimony/);
  assert.throws(() => check({ outcomeVariant: 'NOT_FOUND' }), /testimony/);
  assert.throws(() => check({ cellId: 'other' }), /testimony/);
  assert.throws(() => check({}, { partial: true }), /testimony/);
});
