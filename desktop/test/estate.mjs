// Desktop forwards each Estate read to the authenticated workspace once.
import assert from 'node:assert/strict';
import path from 'node:path';
import { startDesktopHost } from '../src/server.mjs';
import { desktopRoot, platformRoot } from '../src/paths.mjs';

const endpoint = 'https://estate.invalid', token = 'native-only-estate-token';
const base = '/api/circuit/v1/estate-execution/';
const query = new URLSearchParams({ estate: 'estate:fixture', start: '2026-10-14T12:00:00Z', end: '2026-10-14T12:10:00Z' });
const scopes = { contractId: 'estate-scopes.v1', principalId: 'fixture-user', estates: [{ id: 'estate:fixture', label: 'Fixture', read: true }] };
const snapshot = { snapshotId: 'owner-cutoff', coverage: { complete: false }, cursor: 'opaque-cursor' };
const calls = [];
let verified = false, status = 200;
const getConnection = () => {
  if (!verified) throw new Error('SESSION_VERIFICATION_REQUIRED');
  return { endpoint, token, epoch: 7 };
};
const host = await startDesktopHost({ platform: platformRoot(), ui: path.join(desktopRoot, 'src/ui'), getConnection,
  request: async (url, init) => {
    calls.push([init.method, url]);
    assert.equal(init.desktopEpoch, 7);
    assert.equal(init.headers.authorization, 'Bearer ' + token);
    assert.equal(init.redirect, 'error');
    assert.equal(init.body, undefined);
    if (status !== 200) return Response.json({ error: 'OWNER_REFUSAL' }, { status });
    return Response.json(url === endpoint + base + 'scopes' ? scopes : snapshot);
  } });
const headers = { cookie: host.cookie.name + '=' + host.cookie.value };
const get = route => fetch(host.origin + base + route, { headers });
try {
  assert.equal((await fetch(host.origin + '/circuit/estate')).status, 403);
  const html = await fetch(host.origin + '/circuit/estate', { headers });
  assert.match(html.headers.get('content-security-policy'), /frame-ancestors 'self'/);
  assert.match(await html.text(), /desktop\/estate.css/);
  assert.equal((await get('scopes')).status, 401);
  assert.equal(calls.length, 0);
  verified = true;
  assert.deepEqual(await (await get('scopes')).json(), scopes);
  const response = await get('snapshot?' + query);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), snapshot);
  assert.deepEqual(calls, [['GET', endpoint + base + 'scopes'], ['GET', endpoint + base + 'snapshot?' + query]]);
  for (status of [401, 403, 404, 409, 410, 501, 503]) {
    const before = calls.length;
    const refused = await get('scopes');
    assert.equal(refused.status, status);
    assert.deepEqual(await refused.json(), { error: 'OWNER_REFUSAL' });
    assert.deepEqual(calls.slice(before), [['GET', endpoint + base + 'scopes']]);
  }
  const count = calls.length;
  assert.equal((await fetch(host.origin + base + 'scopes', { method: 'POST', headers: { ...headers, origin: host.origin, 'content-type': 'application/json' }, body: '{}' })).status, 501);
  assert.equal(calls.length, count);
  console.log('PASS desktop Estate: one authenticated GET per owner read, refusals preserved, zero reader admissions or retry traffic.');
} finally { await host.close(); }
