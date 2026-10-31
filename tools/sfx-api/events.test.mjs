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
  const run = new URL('https://example.invalid/sfx/v1/runs/sample');
  assert.deepEqual(declaredRunBody(run, { status: 'READ', runId, run: null }), { runId });
});

test('events transports paged testimony, gaps and failed output without filesystem capture', async () => {
  const originalFetch = globalThis.fetch;
  const pages = [
    { events: [{ cursor: 8, kind: 'cell', testimony: { outcomeClassification: 'failure' } }], nextCursor: 8, hasMore: true, terminal: false, gap: { requestedAfter: 0, oldestCursor: 8 } },
    { events: [{ cursor: 9, kind: 'run.exited' }], nextCursor: 9, hasMore: false, terminal: true }
  ];
  const state = { state: 'failed', exitCode: 7, output: { available: true }, failure: { code: 'EXPLICIT_FAILURE' } };
  const output = { disposition: 'FAILED', payload: { preserved: true } };
  const calls = [], stdout = [], stderr = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, method: init.method });
    const body = url.includes('/events?') ? pages.shift() : url.endsWith('/output') ? output : state;
    return new Response(JSON.stringify(body));
  };
  try {
    const options = parseCommand(['run', 'run-1', '--events', '--json']);
    const result = await execute(options, { endpoint: 'https://example.invalid', token: 'test-only', traceDirectory: null }, { out: value => stdout.push(value), err: value => stderr.push(value) });
    const evidence = JSON.parse(stdout.join(''));
    assert.equal(result.exitCode, 7);
    assert.equal(result.tracePath, undefined);
    assert.equal(evidence.contractId, 'sfx-api-run-evidence.v1');
    assert.equal(evidence.runId, 'run-1');
    assert.deepEqual(evidence.state, state);
    assert.deepEqual(evidence.output, output);
    assert.equal(evidence.events.length, 2);
    assert.equal(evidence.events[0].testimony.outcomeClassification, 'failure');
    assert.deepEqual(evidence.gaps, [{ requestedAfter: 0, oldestCursor: 8 }]);
    assert.equal(evidence.nextCursor, 9);
    assert.equal(calls.length, 4);
    assert.ok(calls.every(call => call.method === undefined));
    assert.ok(calls[1].url.endsWith('after=8&limit=500'));
    assert.match(stderr.join(''), /EXPLICIT_FAILURE/);
  } finally { globalThis.fetch = originalFetch; }
});

test('events exposes retained failure even when the run has no scenario output', async () => {
  const originalFetch = globalThis.fetch, stdout = [];
  const state = { state: 'failed', exitCode: 1, output: { available: false }, failure: { message: 'No terminal output' } };
  globalThis.fetch = async url => new Response(JSON.stringify(url.includes('/events?') ? { events: [], nextCursor: 0, terminal: true, hasMore: false } : state));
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
    return new Response(JSON.stringify(url.endsWith('/output') ? output : { state: 'completed', exitCode: 0, output: { available: true } }));
  };
  try {
    await execute(parseCommand(['run', 'run-2', '--json']), { endpoint: 'https://example.invalid', token: 'test-only' }, { out: value => stdout.push(value), err: () => {} });
    assert.deepEqual(JSON.parse(stdout.join('')), output);
  } finally { globalThis.fetch = originalFetch; }
});
