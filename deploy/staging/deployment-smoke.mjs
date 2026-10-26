// Gateway-specific deployment checks. These do not establish capability execution.
import assert from 'node:assert/strict';
export async function verifyDeploymentSmoke(origin, write) {
  const records = [];
  for (const [route, method, status] of [['/healthz', 'GET', 200], ['/readyz', 'GET', 200], ['/robots.txt', 'GET', 200], ['/v1/runs/ready', 'GET', 401], ['/internal/deployment', 'GET', 401], ['/procedure-extract/json', 'POST', 401]]) {
    const response = await fetch(origin + route, { method, redirect: 'error', signal: AbortSignal.timeout(90000) });
    assert.equal(response.status, status, route);
    assert(!response.headers.get('www-authenticate')?.includes('Basic'), 'No Basic challenge: ' + route);
    if (route === '/robots.txt') assert.equal(await response.text(), 'User-agent: *\nDisallow: /\n');
    else await response.body?.cancel();
    records.push({ route, method, status });
  }
  write('deployment-smoke.json', { checkedAt: new Date().toISOString(), records });
}
