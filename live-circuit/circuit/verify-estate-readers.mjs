// Hosted reader integration: real identity gate + Run API; synthetic SDA results.
import assert from 'node:assert/strict';
import { startIdentityFixture } from './identity-fixture.mjs';
import { startFixtureObserver } from './fixture-observer.mjs';
import { startReaderApiFixture } from './estate-reader-fixture.mjs';
import { validateReaderSnapshot, projectReaderEstate } from './estate-readers-model.mjs';
import { filterEstateActivity } from './estate-model.mjs';
const identity = await startIdentityFixture(), first = identity.issue(), second = identity.issue();
const api = await startReaderApiFixture();
const observer = await startFixtureObserver({ SFX_IDENTITY_ENDPOINT: identity.endpoint, SDA_API_ENDPOINT: api.endpoint, SDA_API_TOKEN: api.token });
const prefix = '/api/circuit/v1/estate-execution/';
const headers = session => ({ cookie: `__Host-sfx-session=${session.token}` });
const get = (route, session = first, extra = {}) => fetch(observer.base + prefix + route, { headers: { ...headers(session), ...extra } });
const q = new URLSearchParams({ estate: 'estate:fixture', start: api.start, end: '2026-10-14T12:10:00.000Z', at: '2026-10-14T12:06:00.000Z' });
const admissions = () => api.calls.filter(c => c.options.method === 'POST');
try {
  assert.equal((await fetch(observer.base + prefix + 'scopes')).status, 401); assert.equal(api.calls.length, 0);
  const scopes = await (await get('scopes', first, { 'x-forwarded-host': 'attacker.invalid' })).json();
  assert.equal(scopes.delivery, 'declared-readers'); assert.equal(scopes.principalId, first.principalId);
  const response = await get('snapshot?' + q); assert.equal(response.status, 200);
  const text = await response.text(), doc = validateReaderSnapshot(JSON.parse(text), { principalId: first.principalId, ...Object.fromEntries(q) });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  for (const secret of [first.token, second.token, api.token]) assert(!text.includes(secret));
  const model = projectReaderEstate(doc), running = filterEstateActivity(model);
  assert.deepEqual(model.counts, { distinct: 3, returned: 1, failed: 0, unconfirmed: 2 });
  assert.equal(running.capabilities.length, 2); assert.equal(running.calls.length, 1);
  assert.equal(admissions().length, 5, 'One admission per fixed reader; scopes topology reused');
  assert.deepEqual(admissions().map(c => JSON.parse(c.options.body).subject).sort(), ['activity', 'coverage', 'provenance', 'revision', 'topology'].map(n => 'read-estate-execution-' + n).sort());
  assert(api.calls.every(c => c.options.headers.authorization === `Bearer ${api.token}`), 'Only host credential reaches SDA');
  assert(api.calls.every(c => !JSON.stringify(c.options).includes(first.token)), 'User session never reaches SDA');
  const own = await (await fetch(observer.base + '/api/circuit/v1/session/runs', { headers: headers(first) })).json();
  assert.equal(own.runs.length, 5); assert(own.runs.some(r => r.runId === doc.reads.activity.runId));
  const foreign = await fetch(observer.base + '/api/circuit/v1/runs/' + doc.reads.activity.runId, { headers: headers(second) });
  assert.equal(foreign.status, 404);
  const otherScopes = await (await get('scopes', second)).json(); assert.equal(otherScopes.principalId, second.principalId);
  assert.notEqual(otherScopes.readerRunId, scopes.readerRunId, 'Topology never reused across sessions');
  let count = admissions().length;
  for (const extra of ['&after=opaque', '&capability=execute-something', '&at=duplicate', '&endpoint=https://attacker.invalid']) assert.equal((await get('snapshot?' + q + extra)).status, 400);
  for (const at of ['invalid', '2026-10-14T11:59:59Z', '2026-10-14T12:10:01Z']) {
    const invalid = new URLSearchParams(q); invalid.set('at', at); assert.equal((await get('snapshot?' + invalid)).status, 400);
  }
  assert.equal((await fetch(observer.base + prefix + 'scopes', { method: 'POST', headers: headers(first) })).status, 405);
  assert.equal(admissions().length, count, 'Invalid selections cannot admit reads');
  const wrong = new URLSearchParams(q); wrong.set('estate', 'other'); assert.equal((await get('snapshot?' + wrong)).status, 403);
  q.set('at', '2026-10-14T12:00:02.000Z');
  const early = validateReaderSnapshot(await (await get('snapshot?' + q)).json());
  assert.deepEqual(projectReaderEstate(early).counts, { distinct: 1, returned: 0, failed: 0, unconfirmed: 1 });
  api.state.completed = true; q.set('at', '2026-10-14T12:06:00.000Z');
  const completed = projectReaderEstate(validateReaderSnapshot(await (await get('snapshot?' + q)).json()));
  assert.equal(filterEstateActivity(completed).capabilities.length, 0);
  assert.equal(filterEstateActivity(completed, 'invoked').capabilities.length, 2);
  api.state.malformed = true; assert.equal((await get('snapshot?' + q)).status, 502); api.state.malformed = false;
  api.state.status = 403; assert.equal((await get('snapshot?' + q)).status, 403); api.state.status = 0;
  count = admissions().length; identity.sessions.delete(first.token);
  assert.equal((await get('scopes')).status, 401); assert.equal(admissions().length, count);
  console.log('PASS hosted Estate declared readers: real session and Run API, fixed admissions, credential custody, user isolation, query/refusal boundaries, nested Running context, completed trees and retained cutoff.');
} finally { observer.stop(); api.stop(); identity.stop(); }
