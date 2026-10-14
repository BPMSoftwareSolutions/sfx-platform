import test from 'node:test';
import assert from 'node:assert/strict';
import { execute, parseCommand } from './sfx-api.mjs';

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
