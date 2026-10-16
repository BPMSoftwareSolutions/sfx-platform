import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createEstateCapture, estateFacts, ingestionRequest } from './estate-fact-capture.mjs';

const runId = '12345678-1234-4123-8123-123456789012', writer = '12345678-1234-4123-8123-123456789013';
const at = '2026-10-15T12:00:00.000Z', subject = { capabilityId: 'parent', namespaceId: 'sidefx:capabilities' };
const event = (cursor, kind, payload) => ({ cursor, eventId: `urn:sda-api:run-event:${runId}:${cursor}`, kind,
  recordedAt: at, occurredAt: at, payload });
const events = [event(1, 'run.admitted', { kind: 'admission', subject: 'parent' }),
  event(2, 'execution-ingress-capture.v1', { kind: 'admission', rootExecutionId: 'opaque-parent', surface: 'cli:process-delivery', classification: 'UNKNOWN' }),
  event(3, 'nested-capability-invocation.v1', { kind: 'admission', capabilityId: 'child', rootExecutionId: 'opaque-child',
    parentRootExecutionId: 'opaque-parent', invokingCellId: 'call', invokingCellExecutionId: 'call:1' }),
  event(4, 'run.exited', { kind: 'activity', exitCode: 0 })];
const facts = estateFacts(runId, subject, events);
assert.equal(facts.length, 2); assert.equal(facts[0].capabilityId, 'parent');
assert.equal(facts[1].parentRootExecutionId, 'opaque-parent'); assert.equal(facts[1].invokingCellExecutionId, 'call:1');
assert(facts.every(f => f.kind === 'admission'), 'Exit zero never becomes a return');
assert.equal(estateFacts(runId, subject, [event(5, 'future-record', { kind: 'future', rootExecutionId: 'opaque-parent' })]).length, 0);
assert.throws(() => estateFacts(runId, subject, [{ ...events[1], eventId: 'other' }]), /IDENTITY/);
assert.throws(() => estateFacts(runId, subject, [{ ...events[1], rootExecutionId: 'other' }]), /IDENTITY_CONFLICT/);
assert.throws(() => estateFacts(runId, subject, [{ ...events[1], occurredAt: undefined }]), /TIME_REQUIRED/);
assert.throws(() => estateFacts(runId, subject, [event(2, 'nested-capability-invocation.v1', { kind: 'admission', rootExecutionId: 'unresolved' })]), /CAPABILITY_REQUIRED/);
const ownReturn = estateFacts(runId, subject, [event(5, 'declared-result', { kind: 'return', rootExecutionId: 'opaque-child' })]);
assert.equal(ownReturn[0].kind, 'return'); assert.equal(ownReturn[0].rootExecutionId, 'opaque-child');
assert.equal(ingestionRequest(facts).input.changeKind, 'execution-fact-ingestion');
assert.equal('namespace' in ingestionRequest(facts), false, 'the SDA API applies its default namespace');

const directory = await mkdtemp(path.join(os.tmpdir(), 'estate-capture-'));
const bodies = [], keys = []; let writesUnavailable = true, completed = false, rejectReceipt = false;
const request = async (url, options) => {
  assert.equal(options.headers.authorization, 'Bearer fixture-service-key');
  if (options.method === 'POST') {
    bodies.push(options.body); keys.push(options.headers['idempotency-key']);
    if (writesUnavailable) return new Response('{}', { status: 503 });
    return Response.json({ runId: writer });
  }
  const u = new URL(url);
  if (u.pathname.endsWith('/' + writer + '/output')) return Response.json({ contractId: 'declared-change-receipt.v1',
    changeKind: 'execution-fact-ingestion', mode: 'install', disposition: rejectReceipt ? 'ROLLED_BACK' : 'COMMITTED',
    result: [[{ value: JSON.stringify({ contractId: 'execution-fact-ingestion-receipt.v1', status: 'INGESTED',
      summary: { factsReceived: 2, conflictsWithheld: 0 } }) }]] });
  if (u.pathname.endsWith('/' + writer)) return Response.json({ state: 'completed', output: { available: true } });
  if (u.pathname.endsWith('/events')) return Response.json({ events: Number(u.searchParams.get('after')) === 0 ? events : [] });
  return Response.json({ state: completed ? 'completed' : 'executing', cursor: 4 });
};
const options = { directory, api: { endpoint: 'http://fixture.invalid', token: 'fixture-service-key' }, request, pollMs: 5, retryMs: 5 };
const until = async check => {
  const end = Date.now() + 3000;
  while (!await check()) { assert(Date.now() < end, 'Capture condition timed out'); await new Promise(r => setTimeout(r, 10)); }
};
let capture = createEstateCapture(options);
try {
  await capture.start(); await capture.admit(runId, subject);
  await until(() => bodies.length >= 2); await capture.stop();
  const journal = JSON.parse(await readFile(path.join(directory, runId + '.json'), 'utf8'));
  assert.equal(journal.cursor, 4); assert.deepEqual(journal.pending, facts);
  assert(!JSON.stringify(journal).includes('fixture-service-key'));
  assert(bodies.every(body => body === bodies[0])); assert(keys.every(key => key === keys[0]));
  writesUnavailable = false; rejectReceipt = true;
  capture = createEstateCapture(options); await capture.start();
  await until(async () => JSON.parse(await readFile(path.join(directory, runId + '.json'), 'utf8')).lastError === 'ESTATE_INGESTION_OUTCOME_UNCONFIRMED');
  assert.equal(JSON.parse(await readFile(path.join(directory, runId + '.json'), 'utf8')).pending.length, 2, 'Rejected writes retain their pending facts');
  rejectReceipt = false; completed = true;
  // File removal can be visible before the worker resumes from await unlink.
  // Wait for worker completion, then verify its durable cleanup.
  await until(() => capture.active.size === 0);
  assert.equal((await readdir(directory)).filter(n => n.endsWith('.json')).length, 0);
  assert(bodies.every(body => body === bodies[0]), 'Restart preserves exactly the same fact bytes');
  assert.equal(capture.active.size, 0);
  console.log('PASS Estate capture: explicit parent/child identities, no inferred returns, immutable retries, persisted cursor, restart recovery and declared committed receipt required.');
} finally { await capture.stop(); }
