// Real host transport over an explicitly synthetic identity service. Does not
// claim live identity, estate, enrollment or SDA acceptance.
import assert from 'node:assert/strict';
import { startFixtureObserver } from './fixture-observer.mjs';
import { startIdentityFixture } from './identity-fixture.mjs';
import { safeReturn } from './access-policy.mjs';
import { authorizeEnrollment } from '../../tools/sfx-api/sfx-api.mjs';

const identity = await startIdentityFixture();
const observer = await startFixtureObserver({ SFX_IDENTITY_ENDPOINT: identity.endpoint, SDA_API_TOKEN: identity.machine });
const one = identity.issue(), two = identity.issue();
const cookie = s => `__Host-sfx-session=${s.token}`;
const request = (route, { method = 'GET', body, session, headers = {} } = {}) => fetch(observer.base + route, {
  method, redirect: 'manual', headers: { ...(session ? { cookie: cookie(session) } : {}),
    ...(body !== undefined ? { origin: observer.base, 'content-type': 'application/json' } : {}), ...headers },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {})
});
const post = (route, body, session = one, headers) => request(route, { method: 'POST', body, session, headers });
const enrollment = '/api/operator/v1/enrollment', admission = '/api/operator/v1/admission';
const newUser = { identifier: 'transport-canary', password: 'private-canary-password' };
let checks = 0;
const pass = name => { checks++; console.log('PASS ' + name); };
try {
  for (const route of ['/', '/circuit/home', '/circuit/login', '/get-started', '/download', '/download/install', '/releases/desktop', '/api/desktop/releases'])
    assert.equal((await request(route)).status, 200, route);
  pass('Public home, access, login and downloads remain available');
  for (const route of ['/circuit', '/circuit/', '/circuit/explorer?capability=private&run=retained', '/circuit/page.html', '/circuit/custom-page', '/operator/enrollment']) {
    const response = await request(route); assert.equal(response.status, 303, route);
    const location = new URL(response.headers.get('location'), observer.base);
    assert.equal(location.pathname, '/circuit/login'); assert.equal(location.searchParams.get('return'), safeReturn(route));
    assert.equal((await response.text()).length, 0);
  }
  for (const route of ['/api/circuit/v1/home', '/api/circuit/v1/execution', '/api/circuit/v1/scenario', '/api/circuit/v1/catalog', '/api/circuit/v1/ui-registry',
    '/api/circuit/v1/page?path=/circuit/home', '/api/circuit/v1/region', '/api/circuit/v1/crosswalk', '/api/circuit/v1/provider-inspection',
    '/api/circuit/v1/session/runs', '/api/circuit/v1/runs/retained', '/api/circuit/v1/runs/retained/graph', '/api/circuit/v1/runs/retained/output',
    '/api/circuit/v1/runs/retained/events', '/api/circuit/v1/runs/retained/events/stream', '/events', '/events?run=current', '/events?since=0', '/circuit/decks', '/circuit/deck', '/circuit/deck-slide'])
    assert.equal((await request(route)).status, 401, route);
  pass('Anonymous deep links, estate reads, retained evidence and live streams refused');
  for (const value of ['//evil.example', '/\\evil.example', '/circuitous', '/circuit/../download', '/circuit/login', '/circuit%2f%2fevil', 'https://evil.example', '/circuit\n/explorer'])
    assert.equal(safeReturn(value), '/circuit/explorer');
  assert.equal(safeReturn('/circuit/explorer?capability=hello&run=abc&token=bad'), '/circuit/explorer?capability=hello&run=abc');
  assert.equal((await request('/circuit/explorer', { session: one })).status, 200);
  assert.equal((await request('/api/circuit/v1/home', { session: one })).status, 200);
  pass('Authenticated views work; return targets retain safe selection only');
  assert.equal((await request('/operator/enrollment', { session: one })).headers.get('location'), '/operator');
  assert.equal((await post(enrollment, newUser)).status, 403);
  assert.equal(identity.calls.length, 0);
  const challenge = await (await post(admission, {})).json();
  const authorize = body => request(admission + '/authorize', { method: 'POST', headers: { authorization: `Bearer ${identity.machine}`, 'content-type': 'application/json', origin: '' }, body });
  const wrong = await request(admission + '/authorize', { method: 'POST', body: { requestId: challenge.requestId }, headers: { authorization: `Bearer ${one.token}`, origin: '' } });
  assert.equal(wrong.status, 401);
  // The existing CLI selects machine authorization and sends no browser cookie.
  await authorizeEnrollment({ endpoint: observer.base, token: identity.machine }, challenge.requestId);
  assert.equal((await authorize({ requestId: challenge.requestId })).status, 409);
  assert.equal((await request('/operator/enrollment', { session: one })).status, 200);
  assert.equal((await post(enrollment, newUser, two)).status, 403);
  pass('Only machine authorization admits a specific browser session, once');
  for (const headers of [{ origin: 'https://evil.example' }, { origin: '' }, { origin: observer.base.replace('http:', 'https:') }, { 'content-type': 'text/plain' }])
    assert.equal((await post(enrollment, newUser, one, headers)).status, 403);
  for (const value of [{ ...newUser, confirmation: newUser.password }, { ...newUser, identifier: ' '.repeat(3) }, { ...newUser, identifier: 'a\n' }, { ...newUser, identifier: 'x'.repeat(255) }, { ...newUser, password: 'short' }, { ...newUser, password: 'x'.repeat(1025) }, { ...newUser, password: 'abcdefghijk\0lmnop' }])
    assert.equal((await post(enrollment, value)).status, 400);
  assert.equal(identity.calls.length, 0);
  pass('Same-origin, exact shape, identifier and password bounds enforced before ingress');
  const sessionsBefore = identity.sessions.size;
  const created = await post(enrollment, newUser);
  assert.equal(created.status, 201); assert.deepEqual(await created.json(), { contractId: 'ide-enrollment-result.v1', disposition: 'ENROLLED' });
  assert.equal(created.headers.get('set-cookie'), null); assert.equal(identity.sessions.size, sessionsBefore);
  assert.deepEqual(identity.calls.at(-1).input, newUser); assert.equal(identity.calls.at(-1).bearer, identity.machine);
  const duplicate = await post(enrollment, { ...newUser, password: 'different-password-canary' });
  assert.equal(duplicate.status, 409); assert.equal((await duplicate.json()).disposition, 'ALREADY_ENROLLED');
  assert.equal(identity.accounts.get(newUser.identifier), newUser.password);
  pass('Declared enrollment, exact upstream body, no session creation and duplicate password preservation');
  // A fresh admission starts no new identity and retains the fixed upstream.
  const nextChallenge = await (await post(admission, {}, two)).json();
  await authorizeEnrollment({ endpoint: observer.base, token: identity.machine }, nextChallenge.requestId);
  for (const [http, disposition] of [[422, 'ENROLLMENT_REJECTED'], [503, 'IDENTITY_UNAVAILABLE'], [400, 'ENROLLMENT_INPUT_INVALID'], [401, 'OPERATOR_AUTHORIZATION_REQUIRED'], [429, 'THROTTLED']]) {
    identity.setBehavior(({ json }) => json(http, { contractId: 'ide-enrollment-result.v1', disposition }));
    const result = await post(enrollment, newUser, two); assert.equal(result.status, http); assert.equal((await result.json()).disposition, disposition);
  }
  identity.setBehavior(({ json }) => json(201, { contractId: 'ide-enrollment-result.v1', disposition: 'ENROLLED', token: 'must-not-leak' }));
  assert.deepEqual(await (await post(enrollment, newUser, two)).json(), { disposition: 'ENROLLMENT_UNCONFIRMED' });
  identity.setBehavior(({ res }) => res.destroy());
  assert.equal((await (await post(enrollment, newUser, two)).json()).disposition, 'ENROLLMENT_UNCONFIRMED');
  pass('All declared outcomes, ingress refusals and lost/malformed responses stay distinct');
  // Explicit subscription acknowledgement, followed by logout and EOF, proves
  // existing SSE is closed rather than only refusing the next connection.
  const stream = await request('/events', { session: one }); assert.equal(stream.status, 200);
  const reader = stream.body.getReader(); await reader.read();
  const logout = await post('/api/circuit/v1/session/logout', {}, one); assert.equal(logout.status, 200);
  while (!(await reader.read()).done) { /* drain to the close barrier */ }
  assert.equal((await request('/events', { session: one })).status, 401);
  assert.equal((await request('/operator/enrollment', { session: one })).status, 303);
  const expired = identity.issue(undefined, -1000);
  assert.equal((await request('/api/circuit/v1/home', { session: expired })).status, 401);
  const short = identity.issue(undefined, 500);
  const expiringStream = await request('/events', { session: short }); assert.equal(expiringStream.status, 200);
  const expiringReader = expiringStream.body.getReader();
  while (!(await expiringReader.read()).done) { /* expiry closes this already-open stream */ }
  // Remote revocation must be rechecked before a new observation batch leaves
  // the host, even between the periodic session checks.
  const revoked = identity.issue();
  const revokedStream = await request('/events', { session: revoked }); assert.equal(revokedStream.status, 200);
  const revokedReader = revokedStream.body.getReader(); await revokedReader.read(); identity.sessions.delete(revoked.token);
  const sent = await fetch(observer.base + '/events', { method: 'POST', body: JSON.stringify({ kind: 'observation', payload: { marker: 'after-remote-revocation' } }) });
  assert.equal(sent.status, 202);
  let received = '';
  for (;;) { const next = await revokedReader.read(); if (next.done) break; received += new TextDecoder().decode(next.value); }
  assert(!received.includes('after-remote-revocation'));
  pass('Logout closes open observation and invalidates operator access; expired sessions cannot read');
  for (const secret of [newUser.identifier, newUser.password, one.token, two.token, identity.machine]) assert(!observer.output().includes(secret));
  pass('No private enrollment input or credentials in observer output');
  console.log(JSON.stringify({ basis: 'host transport and synthetic identity fixture', checks }));
} finally { observer.stop(); identity.stop(); }
