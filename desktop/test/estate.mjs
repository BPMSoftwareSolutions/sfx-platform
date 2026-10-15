// Qualifies desktop custody and transport, not availability of an owner service.
import assert from 'node:assert/strict';
import path from 'node:path';
import { startDesktopHost } from '../src/server.mjs';
import { desktopRoot, platformRoot } from '../src/paths.mjs';
let verified = false, status = 200;
const calls = [];
const host = await startDesktopHost({ platform: platformRoot(), ui: path.join(desktopRoot, 'src/ui'),
  getConnection() { if (!verified) throw new Error('SESSION_VERIFICATION_REQUIRED'); return { endpoint: 'https://estate.invalid', token: 'native-only-estate-token', epoch: 7 }; },
  request: async (url, options) => { calls.push({ url, options }); return new Response(JSON.stringify({ error: `OWNER_${status}` }), { status }); }
});
const headers = { cookie: `${host.cookie.name}=${host.cookie.value}` };
try {
  assert.equal((await fetch(host.origin + '/circuit/estate')).status, 403);
  for (const route of ['/circuit/estate', '/circuit/estate.html']) {
    const response = await fetch(host.origin + route, { headers });
    assert.equal(response.status, 200); assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'self'/);
    const body = await response.text(); assert.match(body, /desktop\/estate.css/); assert.match(body, /circuit\/estate.js/); assert(!body.includes('native-only-estate-token'));
  }
  for (const asset of ['estate.js', 'estate.css', 'estate-model.mjs', 'estate-evidence.js']) assert.equal((await fetch(host.origin + '/circuit/' + asset, { headers })).status, 200);
  assert.equal((await fetch(host.origin + '/desktop/estate.css', { headers })).status, 200);
  assert.equal((await fetch(host.origin + '/api/circuit/v1/estate-execution/scopes', { headers })).status, 401);
  assert.equal(calls.length, 0, 'Unverified identity must not read estate resources');
  verified = true;
  const query = '?estate=estate-a&start=2026-10-14T01%3A00%3A00Z&end=2026-10-14T02%3A00%3A00Z&after=opaque%2Bcursor';
  for (status of [200, 401, 403, 404, 409, 410, 503]) {
    const response = await fetch(host.origin + '/api/circuit/v1/estate-execution/snapshot' + query, { headers });
    assert.equal(response.status, status); assert.deepEqual(await response.json(), { error: `OWNER_${status}` });
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const call = calls.at(-1); assert.equal(call.url, 'https://estate.invalid/api/circuit/v1/estate-execution/snapshot' + query);
    assert.equal(call.options.headers.authorization, 'Bearer native-only-estate-token'); assert.equal(call.options.desktopEpoch, 7); assert.equal(call.options.redirect, 'error');
  }
  for (const action of ['scopes', 'snapshot']) for (const method of ['POST', 'PUT', 'DELETE']) {
    assert.equal((await fetch(host.origin + '/api/circuit/v1/estate-execution/' + action, { method, headers: { ...headers, origin: host.origin, 'content-type': 'application/json' }, body: '{}' })).status, 501);
  }
  assert.equal(calls.length, 7, 'No retries or estate mutations');
  verified = false;
  assert.equal((await fetch(host.origin + '/api/circuit/v1/estate-execution/snapshot' + query, { headers })).status, 401);
  assert.equal(calls.length, 7, 'Locking the session stops estate reads');
  console.log('PASS desktop estate assets, verified-session gate, credential custody, cursor fidelity, seven owner statuses and read-only routes');
} finally { await host.close(); }
