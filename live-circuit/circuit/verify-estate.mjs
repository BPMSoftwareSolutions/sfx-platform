import assert from 'node:assert/strict';
import { validateSnapshot, projectEstate, filterEstateActivity, capabilityKey, executionKey, selectionFromUrl, selectionUrl, executionTiming } from './estate-model.mjs';
import { estateFixture, startEstateFixtureService } from './estate-fixture.mjs';
import { startFixtureObserver } from './fixture-observer.mjs';
import { startIdentityFixture } from './identity-fixture.mjs';
import { evidencePrefix, readExecution, createEstatePlayback } from './estate-evidence.js';
import { nestedInvocations } from './nested-execution.js';
const fixture = await estateFixture(), doc = fixture.template;
let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS ' + name); };
const all = projectEstate(doc);
check('run timing uses own occurrence timestamps and never invents missing outcomes', () => {
  const e = { occurredAt: '2026-10-18T12:00:00.000Z', recordedAt: '2026-10-18T12:01:00.000Z',
    terminal: { occurredAt: '2026-10-18T12:00:02.345Z', recordedAt: '2026-10-18T12:02:00.000Z' } };
  assert.equal(executionTiming(e).durationMs, 2345);
  assert.equal(executionTiming({ ...e, terminal: null, ownerOutcome: true }).durationMs, null);
  assert.equal(executionTiming({ ...e, terminal: { occurredAt: '2026-10-18T11:59:59Z' } }).durationMs, null);
  assert.equal(executionTiming({}).startedAt, null);
});
check('one canonical capability and distinct concurrent instances', () => {
  assert.equal(all.capabilities.filter(c => c.capabilityId === 'fixture-evidence').length, 1);
  assert.equal(all.executions.filter(e => e.capabilityId === 'fixture-evidence').length, 13);
  assert.equal(new Set(all.executions.map(e => e.key)).size, all.executions.length);
});
check('duplicate receipts and admissions do not inflate counts', () => {
  const duplicate = structuredClone(doc); duplicate.events.push(...structuredClone(doc.events));
  assert.deepEqual(projectEstate(duplicate).counts, all.counts);
  const admitted = structuredClone(doc.events.find(e => e.kind === 'admission')); admitted.eventId = 'fixture-extra-delivery'; duplicate.events.push(admitted);
  assert.equal(projectEstate(duplicate).counts.distinct, all.counts.distinct);
});
check('conflicting immutable identities are held', () => {
  const conflict = structuredClone(doc), event = structuredClone(conflict.events[0]); event.rootExecutionId = 'forged'; conflict.events.push(event);
  assert(projectEstate(conflict).diagnostics.some(d => d.state === 'conflicting-identity'));
  assert(!projectEstate(conflict).executions.some(e => e.rootExecutionId === 'forged'));
});
check('actual nesting and same-session independent roots remain distinct', () => {
  assert.equal(all.calls.length, 3);
  assert(all.calls.every(c => c.invokingCellId && c.invokingCellExecutionId && c.child.admissionRef));
  assert(all.sessions.get('fixture-session-a').filter(e => !e.parent).length >= 3);
  assert(!all.calls.some(c => c.child.runId.startsWith('fixture-independent')));
});
check('unadmitted structural relationships never render', () => {
  const bad = structuredClone(doc); bad.relationships[0].admitted = false;
  assert.equal(projectEstate(bad).relationships.length, 0);
});
check('playback hides future admissions, outcomes, provenance and interactions', () => {
  const early = projectEstate(doc, { at: new Date(fixture.start + 30001).toISOString() });
  assert(!early.executions.some(e => e.rootExecutionId === 'fixture-independent-1'));
  const first = early.executions.find(e => e.rootExecutionId === 'fixture-independent-0');
  assert(!first.terminal); assert.notEqual(first.state, 'returned');
  assert(early.events.every(e => Date.parse(e.recordedAt) <= fixture.start + 30001));
});
check('late events wait for capture time; missing returns do not imply failure', () => {
  const late = structuredClone(doc), terminal = late.events.find(e => e.kind === 'return'); terminal.recordedAt = new Date(fixture.now + 10000).toISOString();
  const projected = projectEstate(late); assert(!projected.executions.find(e => executionKey(e) === executionKey(terminal)).terminal);
  assert(projected.diagnostics.some(d => d.state === 'missing-return')); assert.equal(projected.counts.failed, 0);
});
check('interval membership is admissions in half-open interval', () => {
  const bounded = structuredClone(doc); bounded.interval.end = new Date(fixture.start + 30000).toISOString();
  assert(!projectEstate(bounded).executions.some(e => e.rootExecutionId === 'fixture-independent-0'));
});
check('coverage includes restricted, disconnected, unresolved and revision gaps', () => {
  assert(all.sources.some(s => s.state === 'disconnected')); assert(all.sources.some(s => s.state === 'restricted'));
  assert(all.diagnostics.some(d => d.state === 'unresolved-identity')); assert(all.diagnostics.some(d => d.state === 'revision-gap')); assert.equal(all.complete, false);
});
check('source history reports the state known at the selected instant', () => {
  const history = structuredClone(doc), desktop = history.sources.find(s => s.id === 'desktop');
  history.sources.push({ ...desktop, state: 'disconnected', occurredAt: new Date(fixture.start + 60000).toISOString(), recordedAt: new Date(fixture.start + 60000).toISOString() });
  assert.equal(projectEstate(history, { at: new Date(fixture.start + 30000).toISOString() }).sources.find(s => s.id === 'desktop').state, 'connected');
  const latest = projectEstate(history).sources.filter(s => s.id === 'desktop'); assert.equal(latest.length, 1); assert.equal(latest[0].state, 'disconnected');
});
check('selection, time, execution and cell survive navigation URLs', () => {
  const state = { ...selectionFromUrl('https://local/circuit/estate'), screen: 'execution', estate: doc.estate.id, capability: capabilityKey(doc.capabilities[0]), execution: all.executions[0].key, cell: 'operation:cell', mode: 'retained', at: doc.asOf };
  assert.deepEqual(selectionFromUrl(selectionUrl(state)), state);
  assert.equal(state.activity, 'running');
  for (const activity of ['running', 'invoked', 'all']) assert.equal(selectionFromUrl(selectionUrl({ ...state, activity })).activity, activity);
  assert.equal(selectionFromUrl('/circuit/estate?activity=unknown').activity, 'running');
});
check('running keeps invocation trees without uninvoked capabilities or completed independent work', () => {
  const doc2 = structuredClone(doc), admitted = doc2.events.find(e => e.kind === 'admission' && e.parent);
  doc2.events.push({ eventId: 'finished-child', kind: 'return', runId: admitted.runId, rootExecutionId: admitted.rootExecutionId,
    occurredAt: doc2.asOf, recordedAt: doc2.asOf, evidenceRef: 'finished-child-receipt' });
  const running = filterEstateActivity(projectEstate(doc2));
  assert.equal(running.capabilities.length, 2);
  assert(running.executions.some(e => e.rootExecutionId === admitted.rootExecutionId && e.terminal), 'Completed child remains in its running tree');
  assert(!running.executions.some(e => e.rootExecutionId === 'fixture-independent-0'), 'Completed independent root stays out even with same capability and session');
  assert(!running.capabilities.some(c => c.capabilityId === 'fixture-authentication'));
  const invoked = filterEstateActivity(all, 'invoked'); assert.equal(invoked.capabilities.length, 3); assert.equal(invoked.executions.length, all.executions.length);
  assert.equal(filterEstateActivity(all, 'all').capabilities.length, 6);
  assert.equal(all.capabilities.length, 6, 'Filtering never mutates the projection');
});
check('running follows deep invocation context, excludes declaration/session links and respects source and time', () => {
  const e = (key, capabilityKey, state = 'returned') => ({ key, capabilityKey, state });
  const parent = e('parent', 'p'), child = e('child', 'c'), deep = e('deep', 'd', 'outcome-unconfirmed'), sibling = e('sibling', 's'), independent = e('independent', 'p');
  const unrelated = e('unrelated', 'u');
  const model = { ...all, executions: [parent, child, deep, sibling, independent, unrelated],
    capabilities: ['p', 'c', 'd', 's', 'u', 'uninvoked'].map(key => ({ key, executions: [] })),
    calls: [{ parent, child }, { parent: child, child: deep }, { parent, child: sibling }, { parent: independent, child: unrelated }],
    relationships: [{ from: 'd', to: 'uninvoked' }], sessions: new Map([['same-session', [deep, independent, unrelated]]]) };
  const running = filterEstateActivity(model);
  assert.deepEqual(running.executions.map(e => e.key), ['parent', 'child', 'deep', 'sibling']);
  assert.equal(running.calls.length, 3); assert.equal(running.relationships.length, 0); assert.deepEqual(running.sessions.get('same-session'), [deep]);
  assert.equal(filterEstateActivity({ ...model, executions: model.executions.map(e => ({ ...e, state: 'returned' })) }).capabilities.length, 0);
  const source = filterEstateActivity(projectEstate(doc, { source: 'mcp' })); assert(source.executions.every(e => e.sourceId === 'mcp'));
  const early = filterEstateActivity(projectEstate(doc, { at: new Date(fixture.start + 1).toISOString() }));
  assert.equal(early.capabilities.length, 1); assert.equal(early.calls.length, 0);
});
check('foreign authorization and scope cannot qualify', () => {
  assert.throws(() => validateSnapshot(doc, { principalId: 'other' }), /ACTOR_MISMATCH/);
  assert.throws(() => validateSnapshot(doc, { estate: 'other' }), /SCOPE_MISMATCH/);
  const forbidden = structuredClone(doc); forbidden.authorization.read = false; assert.throws(() => validateSnapshot(forbidden), /AUTHORIZATION/);
});
check('canonical nested evidence prefix withholds future child admission and receipts', () => {
  const first = fixture.records.find(r => r.payload?.observationType === 'nested-capability-invocation.v1');
  const at = Date.parse(first.payload.observedAt) - 1;
  const prefix = evidencePrefix({ records: fixture.records, gap: false }, at);
  assert.equal(nestedInvocations(prefix, fixture.root).length, 0);
  assert([...prefix.cells.values()].every(f => Date.parse(f.completedAt ?? f.observedAt) <= at));
  assert(!prefix.ended);
  const later = evidencePrefix({ records: fixture.records, gap: false }, fixture.now);
  assert(nestedInvocations(later, fixture.root).length >= 2);
});
check('Estate playback uses captured timing, supports seeking and keeps nested evidence behind its clock', () => {
  const execution = all.executions.find(e => e.rootExecutionId === fixture.root);
  const playback = createEstatePlayback(fixture.parent, { records: fixture.records, gap: false }, execution, fixture.now, () => {},
    { now: () => 0, set: () => 1, clear: () => {} });
  assert(playback.timeline.duration > 0); assert.equal(playback.run.cells.size, 0);
  playback.clock.next(); assert.equal(playback.clock.paused, true);
  playback.seek(playback.timeline.duration); assert.equal(playback.clock.done, true); assert(playback.run.cells.size > 0);
  playback.seek(0); assert.equal(playback.clock.done, false);
  const first = fixture.records.find(r => r.payload?.observationType === 'nested-capability-invocation.v1');
  assert.equal(nestedInvocations(evidencePrefix({ records: fixture.records }, Date.parse(first.payload.observedAt) - 1), fixture.root).length, 0);
  playback.clock.speed(2); assert.equal(playback.clock.rate, 2); playback.clock.cancel();
  assert.throws(() => createEstatePlayback(fixture.parent, { records: fixture.records, gap: true }, execution, fixture.now, () => {}), /complete, unambiguous/);
});
const realFetch = globalThis.fetch, cursors = [];
try {
  globalThis.fetch = async target => {
    const url = new URL(target, 'https://fixture.invalid');
    if (url.pathname.endsWith('/graph')) return new Response(JSON.stringify(fixture.graphs.get(url.searchParams.get('rootExecutionId'))));
    const after = Number(url.searchParams.get('after')); cursors.push(after);
    return new Response(JSON.stringify({ runId: fixture.runId, events: fixture.apiEvents.filter(e => e.cursor > after).slice(0, 128), latestCursor: fixture.apiEvents.length, gap: null }));
  };
  const capture = await readExecution({ runId: fixture.runId }); cursors.length = 0;
  const resumed = await readExecution({ runId: fixture.runId }, undefined, capture);
  assert.deepEqual(cursors, [capture.cursor]); assert.equal(resumed.records.length, capture.records.length);
  console.log('PASS selected execution reads resume at exact cursor without duplicating testimony'); checks++;
} finally { globalThis.fetch = realFetch; }
const identity = await startIdentityFixture(), session = identity.issue();
const service = await startEstateFixtureService(fixture, identity);
const observer = await startFixtureObserver({ SFX_IDENTITY_ENDPOINT: identity.endpoint, SFX_ESTATE_PROJECTION_ENDPOINT: service.endpoint });
const cookie = `__Host-sfx-session=${session.token}`;
const get = (path, init = {}) => fetch(observer.base + path, { ...init, headers: { cookie, ...init.headers }, redirect: 'manual' });
try {
  const anon = await fetch(observer.base + '/circuit/estate', { redirect: 'manual' }); assert.equal(anon.status, 303);
  assert.equal((await fetch(observer.base + '/api/circuit/v1/estate-execution/scopes')).status, 401);
  assert.equal((await get('/circuit/estate')).status, 200);
  const scopes = await get('/api/circuit/v1/estate-execution/scopes'); assert.equal(scopes.status, 200); assert.equal((await scopes.json()).principalId, session.principalId);
  const query = new URLSearchParams({ estate: doc.estate.id, ...doc.interval });
  const snapshot = await get('/api/circuit/v1/estate-execution/snapshot?' + query); assert.equal(snapshot.status, 200);
  validateSnapshot(await snapshot.json(), { principalId: session.principalId });
  query.set('estate', 'forbidden-estate'); assert.equal((await get('/api/circuit/v1/estate-execution/snapshot?' + query)).status, 403);
  assert.equal((await get('/api/circuit/v1/estate-execution/snapshot', { method: 'POST' })).status, 405);
  service.refuse(410); assert.equal((await get('/api/circuit/v1/estate-execution/scopes')).status, 410);
  service.refuse(503); assert.equal((await get('/api/circuit/v1/estate-execution/scopes')).status, 503);
  identity.sessions.delete(session.token); assert.equal((await get('/api/circuit/v1/estate-execution/scopes')).status, 401);
  console.log('PASS authenticated reads, separate estate authorization, write refusal, retention gap, unavailable service and session revocation'); checks++;
} finally { observer.stop(); service.stop(); identity.stop(); }
const unconfiguredIdentity = await startIdentityFixture(), unconfiguredSession = unconfiguredIdentity.issue();
const unconfigured = await startFixtureObserver({ SFX_IDENTITY_ENDPOINT: unconfiguredIdentity.endpoint });
try {
  const response = await fetch(unconfigured.base + '/api/circuit/v1/estate-execution/scopes', { headers: { cookie: `__Host-sfx-session=${unconfiguredSession.token}` } });
  assert.equal(response.status, 503); assert.equal((await response.json()).error, 'ESTATE_READERS_NOT_CONFIGURED');
  console.log('PASS production host has a named unavailable state and no synthetic fallback'); checks++;
} finally { unconfigured.stop(); unconfiguredIdentity.stop(); }
console.log(`${checks} estate checks passed. Synthetic contracts; live owner integration and user observation remain pending.`);
