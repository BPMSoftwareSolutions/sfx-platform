import assert from 'node:assert/strict';
import { createLiveEstate, followLiveEstate, executionPhase } from './estate-live.mjs';
import { projectEstate, filterEstateActivity } from './estate-model.mjs';
import { observerRecord } from './observer-record.mjs';
import { readEstateView, writeEstateView } from './estate-session-view.mjs';
const now = Date.parse('2026-10-18T18:00:00Z');
const store = createLiveEstate({ now: () => now });
store.begin('fixture-instance'); store.connection('connected');
let sequence = 0;
const cursors = new Map();
function record(runId, rootExecutionId, kind, extra = {}) {
  const cursor = (cursors.get(runId) ?? 0) + 1; cursors.set(runId, cursor);
  const event = { kind: kind === 'admission' && !extra.parentRootExecutionId ? 'execution-ingress-capture.v1' : 'execution-fact',
    eventId: `urn:sfx-api:run-event:${runId}:${cursor}`, cursor, occurredAt: new Date(now - 1000).toISOString(),
    recordedAt: new Date(now - 500).toISOString(), rootExecutionId,
    payload: { kind, rootExecutionId, ...extra } };
  const frame = observerRecord(event, { runId }, { object: 'capability', operation: 'observe', subject: 'root-capability', namespace: 'test-estate' });
  return { ...frame, seq: ++sequence, receivedAt: new Date(now).toISOString() };
}
const args = { principalId: 'fixture-principal', namespaceId: 'test-estate', estateId: 'remote:test-estate' };
const model = () => projectEstate(store.snapshot(args));
const parent = record('a', 'parent-a', 'admission'); store.accept(parent);
assert.equal(executionPhase(model().executions[0]), 'input');
store.accept(record('a', 'parent-a', 'testimony', { testimonyType: 'cell-execution-testimony.v1' }));
assert.equal(executionPhase(model().executions[0]), 'event');
store.accept(record('b', 'parent-b', 'admission'));
store.accept(record('a', 'child-a', 'admission', { capabilityId: 'child-capability', parentRootExecutionId: 'parent-a', invokingCellId: 'mcp', invokingCellExecutionId: 'call-a' }));
assert.equal(model().executions.length, 3);
assert.equal(model().calls.length, 1);
assert.equal(model().calls[0].parent.runId, 'a');
assert.equal(filterEstateActivity(model()).capabilities.length, 2);
assert.equal(store.accept(parent), false, 'Replayed records do not create duplicate executions');
store.accept(record('a', 'parent-a', 'return'));
assert.equal(executionPhase(model().executions.find(e => e.rootExecutionId === 'parent-a')), 'outcome');
store.accept(record('a', 'parent-a', 'testimony', { testimonyType: 'cell-execution-testimony.v1' }));
assert.equal(executionPhase(model().executions.find(e => e.rootExecutionId === 'parent-a')), 'outcome', 'Late activity cannot reverse an outcome');
assert.equal(filterEstateActivity(model()).executions.length, 3, 'Completed parent remains while its actual child is active');
store.accept(record('a', 'child-a', 'return'));
assert.equal(filterEstateActivity(model()).executions.length, 1, 'Concurrent independent root stays active');
assert.equal(filterEstateActivity(model(), 'invoked').executions.length, 3, 'Completed short runs remain inspectable');
const exit = record('b', 'parent-b', 'unrelated'); exit.kind = 'run-end'; store.accept(exit);
assert.equal(filterEstateActivity(model()).executions.length, 0, 'An ended run cannot keep Running open');
assert.equal(model().counts.unconfirmed, 1, 'Process exit does not invent an execution return');
assert.equal(executionPhase(model().executions.find(e => e.runId === 'b')), 'input', 'Another run’s activity cannot illuminate this execution');
for (let i = 0; i < 6000; i++) store.accept(record('b', 'parent-b', 'testimony'));
assert.equal(model().executions.length, 3, 'Verbose model testimony cannot evict lifecycle evidence');
store.accept({ ...record('b', 'parent-b', 'return'), seq: sequence + 2 }); sequence += 2;
assert.match(store.status().gap, /sequence gap/);
assert.equal(model().counts.returned, 3);
store.begin('new-instance'); assert.equal(model().executions.length, 0); assert.equal(store.status().cursor, 0);
assert.match(store.status().gap, /restarted/);
const unbound = record('c', 'unknown', 'admission'); delete unbound.api;
store.accept(unbound); assert.equal(model().executions.length, 0); assert.equal(store.status().unsupported, true);

// A missing child return kept an entire exited OV3 tree on the Running canvas.
let clock = now;
const running = createLiveEstate({ now: () => clock });
running.connection('connected');
const runningModel = () => projectEstate(running.snapshot(args));
running.accept(record('ov3', 'root', 'admission'));
running.accept(record('ov3', 'retain', 'admission', { capabilityId: 'apply-declared-change', parentRootExecutionId: 'root', invokingCellId: 'retain', invokingCellExecutionId: 'call' }));
running.accept(record('ov3', 'root', 'return'));
running.accept(record('concurrent', 'root', 'admission'));
assert.equal(filterEstateActivity(runningModel()).counts.distinct, 3);
const runEnd = record('ov3', null, 'run-end');
runEnd.kind = 'run-end'; runEnd.api.kind = 'run.exited'; running.accept(runEnd);
assert.deepEqual(filterEstateActivity(runningModel()).executions.map(e => e.runId), ['concurrent']);
const missingReturn = filterEstateActivity(runningModel(), 'invoked').executions.find(e => e.rootExecutionId === 'retain');
assert.equal(missingReturn.runEnd.evidenceRef, runEnd.api.eventId);
assert(!missingReturn.terminal);
clock += 20 * 60000;
assert.deepEqual(runningModel().executions.map(e => e.runId), ['concurrent'], 'An ongoing run cannot pull an old, ended tree back into the interval');
running.failed('Connection dropped');
assert.equal(filterEstateActivity(runningModel()).counts.distinct, 0);
running.connection('replaying');
assert.equal(filterEstateActivity(runningModel()).counts.distinct, 0);
running.connection('connected');
assert.equal(filterEstateActivity(runningModel()).counts.distinct, 1);
const gap = record('concurrent', 'root', 'unrelated'); gap.seq = ++sequence;
running.accept(gap);
assert.equal(filterEstateActivity(runningModel()).counts.distinct, 0, 'A gap may have hidden the end of an open execution');
running.accept(record('concurrent', 'root', 'testimony', { testimonyType: 'cell-execution-testimony.v1' }));
assert.equal(filterEstateActivity(runningModel()).counts.distinct, 1, 'Fresh evidence on the same execution reestablishes activity');

// Root identity, capability and parentage come from producer/admission fields,
// never from parsing graph names or a caller-supplied label.
const payload = { kind: 'testimony', rootExecutionId: 'child-a', input: { secret: 'payload-stays-verbatim' } };
const frame = observerRecord({ payload, eventId: 'producer-id', kind: 'testimony', at: parent.receivedAt }, { runId: 'a' },
  { object: 'capability', operation: 'observe', subject: 'read-law-registry', input: { password: 'must-not-copy' } });
assert.equal(frame.payload, payload);
assert.equal(frame.api.recordedAt, parent.receivedAt);
assert.equal(frame.api.eventId, 'producer-id'); assert(!JSON.stringify(frame.api).includes('must-not-copy'));

const bounded = createLiveEstate({ now: () => now, maximumTraceBytes: 4000 }); bounded.begin('bounded');
const startTrace = record('trace', null, 'unrelated'); startTrace.kind = 'run-start'; bounded.accept(startTrace);
bounded.accept(record('trace', 'trace-root', 'admission'));
bounded.accept(record('trace', 'trace-root', 'testimony', { testimonyType: 'cell-execution-testimony.v1' }));
assert.equal(bounded.trace('trace').gap, false);
assert.equal(bounded.trace('trace').records[2].observationKey, bounded.trace('trace').records[2].api.eventId);
const repeated = structuredClone(bounded.trace('trace').records[2]); repeated.seq = ++sequence;
bounded.accept(repeated);
assert.equal(bounded.trace('trace').records.length, 3, 'Bridge redelivery with the same API identity is deduplicated');
bounded.accept(record('trace', 'trace-root', 'testimony', { testimonyType: 'cell-execution-testimony.v1', output: 'x'.repeat(5000) }));
assert.equal(bounded.trace('trace').gap, true, 'A bounded trace never pretends to be complete');
assert.equal(projectEstate(bounded.snapshot(args)).executions.length, 1, 'Trace overflow cannot remove the live lifecycle');
bounded.accept(record('trace', 'trace-root', 'failure'));
assert.equal(executionPhase(projectEstate(bounded.snapshot(args)).executions[0]), 'failed');
bounded.begin('restarted'); assert.equal(bounded.trace('trace').records.length, 0);

// The real OV3 acceptance tree is ~15.5 MB as retained trace data. Several
// concurrent trees of that size must fit; a tiny fixture must not qualify a
// budget that discards the graph before its outcome can be displayed.
const sized = createLiveEstate({ now: () => now }); sized.begin('sized');
for (const runId of ['sized-a', 'sized-b']) {
  const start = record(runId, null, 'unrelated'); start.kind = 'run-start'; sized.accept(start);
  for (let i = 0; i < 160; i++) sized.accept(record(runId, runId, 'testimony', { testimonyType: 'cell-execution-testimony.v1', display: 'x'.repeat(50000) }));
}
assert.equal(sized.trace('sized-a').gap, false); assert.equal(sized.trace('sized-b').gap, false);
assert.equal(sized.trace('sized-a').records.length, 161);

const preferences = new Map(), storage = { getItem: key => preferences.get(key), setItem: (key, value) => preferences.set(key, value), removeItem: key => preferences.delete(key) };
const login = { principalId: 'person', sessionId: 'login-one' };
writeEstateView(storage, login, { activity: 'invoked', search: 'market', canvas: { defaultView: 'trace', camera: { fitted: false, scale: 2, x: -100, y: 20 }, choices: [['cap', { expanded: true }], ['selected', { execution: 'own-root' }]] }, token: 'must-not-store', objective: 'must-not-store' });
assert.equal(readEstateView(storage, login).canvas.camera.scale, 2);
assert.equal(readEstateView(storage, login).activity, 'invoked');
assert.equal(readEstateView(storage, login).canvas.defaultView, 'trace');
assert.equal(readEstateView(storage, login).canvas.choices[1][1].expanded, undefined, 'Selecting an execution does not override the default view');
assert(!JSON.stringify([...preferences]).includes('must-not-store'));
assert.equal(readEstateView(storage, { ...login, sessionId: 'login-two' }), null, 'Same user, new login does not inherit the old view');
assert.equal(preferences.size, 0);

// Real streaming parser: fragmented bytes, replay barrier, disconnection and
// cursor resume. The only requested route is the remote feed, never readers.
const streaming = createLiveEstate({ now: () => now }), abort = new AbortController(), routes = [];
const shortAdmission = record('short', 'short-root', 'admission'), shortReturn = record('short', 'short-root', 'return');
let calls = 0, connected = 0;
await followLiveEstate({ store: streaming, signal: abort.signal, retryMs: 0, ended: () => assert.fail('Unexpected stream end'),
  changed: () => { if (streaming.status().connection === 'connected') connected++; if (streaming.status().cursor === shortReturn.seq) abort.abort(); },
  request: async route => {
    routes.push(route); calls++;
    const text = calls === 1 ? `: replay-complete\n\ndata: ${JSON.stringify(shortAdmission)}\n\n` : `: replay-complete\n\ndata: ${JSON.stringify(shortReturn)}\n\n`;
    const encoded = new TextEncoder().encode(text);
    return new Response(new ReadableStream({ start(controller) { controller.enqueue(encoded.slice(0, 23)); controller.enqueue(encoded.slice(23)); controller.close(); } }),
      { headers: { 'content-type': 'text/event-stream', 'x-observer-instance': 'streaming-fixture' } });
  } });
assert.deepEqual(routes, ['/workspace/estate-execution/stream', '/workspace/estate-execution/stream?since=' + shortAdmission.seq]);
const nativeFrame = structuredClone(shortAdmission);
nativeFrame.seq = 1;
// An old stored receipt keeps its producer identity when read today.
const historicalFrame = structuredClone(nativeFrame);
historicalFrame.api.eventId = 'urn:sda-api:run-event:short:1';
assert(createLiveEstate().accept(historicalFrame));
assert.equal(nativeFrame.runId, 'sfx-api:short');
nativeFrame.payload.observationType = 'execution-ingress-capture.v1';
delete nativeFrame.api.kind;
const nativeStore = createLiveEstate({ now: () => now });
nativeStore.accept(nativeFrame);
assert.equal(projectEstate(nativeStore.snapshot(args)).executions.length, 1);
// Staging run 15b1031e emitted a cell failure before its root returned a failed outcome.
const failedRoot = nativeFrame.api.rootExecutionId;
function outcomeFrame(kind, observationType, disposition) {
  const frame = record('short', failedRoot, kind, { observationType, disposition });
  nativeStore.accept(frame);
  return frame.api.eventId;
}
const cellFailure = outcomeFrame('failure', 'execution-failure-testimony.v1', 'failed');
const pending = projectEstate(nativeStore.snapshot(args)).executions[0];
assert(!pending.terminal, 'Cell failure evidence cannot finish the enclosing invocation');
assert(pending.facts.some(f => f.evidenceRef === cellFailure));
const failedReturn = outcomeFrame('return', 'execution-outcome-returned.v1', 'failed');
const failedRun = projectEstate(nativeStore.snapshot(args));
assert.equal(failedRun.executions.length, 1, 'The failed invocation remains inspectable');
assert.equal(failedRun.executions[0].terminal.evidenceRef, failedReturn);
assert.equal(failedRun.counts.failed, 1);
assert.equal(executionPhase(failedRun.executions[0]), 'failed');
let endReason;
await followLiveEstate({ store: nativeStore, signal: AbortSignal.timeout(2000), changed() {}, ended: reason => { endReason = reason; },
  request: async () => new Response(': session-ended\n\n', { headers: { 'content-type': 'text/event-stream', 'x-observer-instance': 'native' } }) });
assert.equal(endReason, 'recheck');
assert(connected > 0);
assert.equal(projectEstate(streaming.snapshot(args)).counts.returned, 1);
console.log('PASS: live Estate parent/child identity, concurrent roots, short runs, deduplication, gaps, restart and streaming reconnect without database reads');
