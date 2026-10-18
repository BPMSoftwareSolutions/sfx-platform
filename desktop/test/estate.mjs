// Native transport and projection of the installed declared reader contracts.
import assert from 'node:assert/strict';
import path from 'node:path';
import { startDesktopHost } from '../src/server.mjs';
import { createEstateService } from '../src/estate-service.mjs';
import { desktopRoot, platformRoot } from '../src/paths.mjs';
import { validateReaderSnapshot, projectReaderEstate } from '../../live-circuit/circuit/estate-readers-model.mjs';
import { readerFixture } from './estate-reader-fixture.mjs';
let verified = false, epoch = 7;
const fixture = readerFixture(), { calls, state } = fixture;
const getConnection = () => { if (!verified) throw new Error('SESSION_VERIFICATION_REQUIRED'); return { endpoint: 'https://estate.invalid', token: 'native-only-estate-token', epoch }; };
const host = await startDesktopHost({ platform: platformRoot(), ui: path.join(desktopRoot, 'src/ui'), getConnection, request: fixture.request });
const headers = { cookie: `${host.cookie.name}=${host.cookie.value}` };
const base = '/api/circuit/v1/estate-execution/';
const query = new URLSearchParams({ estate: 'estate:fixture', start: fixture.start, end: '2026-10-14T12:10:00.000Z', at: '2026-10-14T12:06:00.000Z' });
const get = route => fetch(host.origin + base + route, { headers });
try {
  assert.equal((await fetch(host.origin + '/circuit/estate')).status, 403);
  for (const route of ['/circuit/estate', '/circuit/estate.html']) {
    const response = await fetch(host.origin + route, { headers });
    assert.equal(response.status, 200); assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'self'/);
    const body = await response.text(); assert.match(body, /desktop\/estate.css/); assert.match(body, /circuit\/estate.js/); assert(!body.includes('native-only-estate-token'));
  }
  for (const asset of ['estate.js', 'estate.css', 'estate-model.mjs', 'estate-live.mjs', 'estate-session-view.mjs', 'estate-canvas.js', 'estate-readers-model.mjs', 'estate-evidence.js']) assert.equal((await fetch(host.origin + '/circuit/' + asset, { headers })).status, 200);
  assert.equal((await get('scopes')).status, 401); assert.equal(calls.length, 0);
  verified = true;
  const scopes = await (await get('scopes')).json(); assert.equal(scopes.delivery, 'declared-readers');
  assert.equal(scopes.principalId, state.principalId); assert.equal(scopes.estates[0].id, 'estate:fixture');
  const response = await get('snapshot?' + query); assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  const doc = validateReaderSnapshot(await response.json(), { principalId: state.principalId, ...Object.fromEntries(query) });
  const model = projectReaderEstate(doc);
  assert.deepEqual(model.counts, { distinct: 3, returned: 1, failed: 0, unconfirmed: 2 });
  assert.equal(model.complete, false); assert.equal(model.calls.length, 1); assert.equal(model.sessions.size, 0);
  assert(model.sources.every(s => s.state === 'not-captured')); assert(model.executions.every(e => e.facts.length === 0 && !e.terminal));
  assert.equal(model.executions[0].authorityRevision, 'sha256:captured'); assert.equal(model.capabilities[0].revision, 'sha256:current');
  assert.equal(model.executions[1].admissionRef, undefined); assert.equal(model.executions[2].ingress, null);
  assert(!JSON.stringify(model.executions).includes('untimed-current-correlation'));
  assert.throws(() => validateReaderSnapshot(doc, { principalId: 'another-user' }), /ESTATE_ACTOR_MISMATCH/);
  const pending = projectReaderEstate(doc, { at: '2026-10-14T12:00:02.000Z' });
  assert.deepEqual(pending.counts, { distinct: 1, returned: 0, failed: 0, unconfirmed: 1 });
  assert.equal(pending.executions[0].authorityRevision, undefined); assert.equal(pending.executions[0].ingress, null);
  assert(!JSON.stringify(pending.executions).includes('RETURNED'));
  query.set('at', '2026-10-14T12:00:02.000Z');
  const early = validateReaderSnapshot(await (await get('snapshot?' + query)).json());
  assert.deepEqual(projectReaderEstate(early).counts, pending.counts);
  const laterContext = structuredClone(doc); laterContext.reads.provenance.output.instances[0].observedAt = '2026-10-14T12:09:00Z';
  laterContext.reads.revision.output.instances[0].observedAt = '2026-10-14T12:09:00Z';
  assert.equal(projectReaderEstate(laterContext).executions[0].ingress, null);
  assert.equal(projectReaderEstate(laterContext).executions[0].authorityRevision, undefined);
  const admissions = calls.filter(c => c.options.method === 'POST');
  assert.deepEqual([...new Set(admissions.map(c => JSON.parse(c.options.body).subject))].sort(), ['activity', 'coverage', 'provenance', 'revision', 'topology'].map(n => 'read-estate-execution-' + n).sort());
  assert.equal(admissions.length, 9, 'One topology read and two four-reader selections; no read re-admission');
  assert.equal(new Set(admissions.map(c => c.options.headers['idempotency-key'])).size, 9);
  for (const c of calls) { assert.equal(c.options.headers.authorization, 'Bearer native-only-estate-token'); assert.equal(c.options.desktopEpoch, 7); assert.equal(c.options.redirect, 'error'); }
  assert(!JSON.stringify(doc).includes('native-only-estate-token'));
  let count = calls.length;
  for (const extra of ['&after=opaque', '&capability=execute-something', '&at=duplicate']) assert.equal((await get('snapshot?' + query + extra)).status, 400);
  assert.equal(calls.length, count);
  for (const action of ['scopes', 'snapshot']) for (const method of ['POST', 'PUT', 'DELETE']) assert.equal((await fetch(host.origin + base + action, { method, headers: { ...headers, origin: host.origin, 'content-type': 'application/json' }, body: '{}' })).status, 501);
  assert.equal(calls.length, count);
  for (const status of [401, 403, 404, 409, 410, 503]) { state.status = status; assert.equal((await get('snapshot?' + query)).status, status); }
  state.status = 0; state.malformed = true; assert.equal((await get('snapshot?' + query)).status, 502); state.malformed = false;
  count = calls.length; verified = false; assert.equal((await get('snapshot?' + query)).status, 401); assert.equal(calls.length, count);
  verified = true;
  const changed = createEstateService({ getConnection, request: async (...args) => { const r = await fixture.request(...args); epoch++; return r; } });
  await assert.rejects(changed.handle(new URL(host.origin + base + 'scopes')), /ESTATE_ACTOR_MISMATCH/);
  console.log('PASS desktop Estate: five fixed user-scoped readers, bounded playback, explicit gaps, credential custody, actor isolation, refusal statuses and no target invocation');
} finally { await host.close(); }
