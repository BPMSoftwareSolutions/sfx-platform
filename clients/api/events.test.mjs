import test from 'node:test';
import assert from 'node:assert/strict';
import { execute, parseCommand } from './sfx-api.mjs';
import { createHash } from 'node:crypto';
import { brotliCompressSync } from 'node:zlib';
import { declaredRunBody, followDeclaredRun } from './run-response.mjs';

test('declared stream closure distinguishes a completed run, an interrupted stream and revoked access', async () => {
  const runId = 'example';
  const event = { kind: 'run.exited', cursor: 1, eventId: 'urn:sfx-api:run-event:example:1' };
  const stream = tail => new Response(`event: run.exited\ndata: ${JSON.stringify(event)}\n\n${tail}`, {
    headers: { 'content-type': 'text/event-stream' }
  });
  const records = [], end = { runId, state: 'completed', cursor: 1 };
  assert.deepEqual(await followDeclaredRun(stream('event: end\ndata: ' + JSON.stringify(end) + '\n\n'), runId, e => records.push(e)), end);
  assert.deepEqual(records, [event]);
  await assert.rejects(followDeclaredRun(stream('event: session-ended\ndata: {"runId":"example","cursor":1}\n\n'), runId, () => {}), /SESSION_EXPIRED/);
  await assert.rejects(followDeclaredRun(stream(''), runId, () => {}), /INTERRUPTED/);
});

test('declared stored evidence verifies the bytes and the run before applying the cursor', () => {
  const runId = 'sample';
  const events = ['run.started', 'run.exited'].map((kind, i) => ({
    kind, cursor: i + 1, eventId: `urn:sfx-api:run-event:sample:${i + 1}`
  }));
  const compressed = brotliCompressSync(Buffer.from(JSON.stringify(events)));
  const chunk = { firstCursor: 1, lastCursor: 2, recordCount: 2, content: compressed.toString('base64'),
    sha256: createHash('sha256').update(compressed).digest('hex') };
  const url = new URL('https://example.invalid/sfx/v1/runs/sample/events?after=1');
  const stored = { status: 'READ', runId, chunks: [chunk], lastCursor: 2 };
  assert.deepEqual(declaredRunBody(url, stored).events, events.slice(1));
  assert.throws(() => declaredRunBody(url, { ...stored, runId: 'another' }), /IDENTITY/);
  assert.throws(() => declaredRunBody(url, { ...stored, chunks: [{ ...chunk, sha256: 'wrong' }] }), /DIGEST/);
  assert.throws(() => declaredRunBody(url, { ...stored, lastCursor: 3 }), /CURSOR/);
  const first = new URL('https://example.invalid/sfx/v1/runs/sample/events?after=0');
  const empty = { status: 'READ', runId, chunkCount: 0, chunks: [] };
  assert.deepEqual(declaredRunBody(first, empty), {runId,events:[],nextCursor:0,latestCursor:0,hasMore:false});
  for (const corrupt of [{ chunkCount:1 }, { chunkCount:undefined }, {lastCursor:3}, {chunks:[chunk]}])
    assert.throws(() => declaredRunBody(first,{...empty,...corrupt}),/CURSOR/);
  const run = new URL('https://example.invalid/sfx/v1/runs/sample');
  assert.deepEqual(declaredRunBody(run, { status: 'READ', runId, run: null }), { runId });
});

test('events exposes retained failure even when the run has no scenario output', async () => {
  const originalFetch = globalThis.fetch, stdout = [];
  const state = { runId: 'missing-output', state: 'failed', exitCode: 1, output: { available: false }, failure: { message: 'No terminal output' } };
  globalThis.fetch = async url => new Response(JSON.stringify({ runId: 'missing-output', status: 'READ', ...(url.endsWith('/events') ? { chunks: [], lastCursor: 0 } : { run: state }) }));
  try {
    await assert.rejects(execute(parseCommand(['run', 'missing-output', '--events']), { endpoint: 'https://example.invalid', token: 'test-only', traceDirectory: null }, { out: value => stdout.push(value), err: () => {} }), /No terminal output/);
    const evidence = JSON.parse(stdout.join(''));
    assert.deepEqual(evidence.state, state);
    assert.equal(evidence.output, null);
    assert.deepEqual(evidence.events, []);
  } finally { globalThis.fetch = originalFetch; }
});

test('default output remains the unchanged scenario result', async () => {
  const originalFetch = globalThis.fetch, stdout = [];
  const output = { disposition: 'DOMAIN_FAILURE', unchanged: [1, 2] };
  globalThis.fetch = async url => {
    assert.ok(!url.includes('/events?'));
    return new Response(JSON.stringify({ status: 'READ', runId: 'run-2', ...(url.endsWith('/output') ? { output } : { run: { runId: 'run-2', state: 'completed', exitCode: 0, output: { available: true } } }) }));
  };
  try {
    await execute(parseCommand(['run', 'run-2', '--json']), { endpoint: 'https://example.invalid', token: 'test-only' }, { out: value => stdout.push(value), err: () => {} });
    assert.deepEqual(JSON.parse(stdout.join('')), output);
  } finally { globalThis.fetch = originalFetch; }
});
