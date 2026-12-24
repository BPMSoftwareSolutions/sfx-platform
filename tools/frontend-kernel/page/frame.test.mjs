import test from 'node:test';
import assert from 'node:assert/strict';
import { startDesktopHost } from '../../../desktop/src/server.mjs';
import { previewScripts } from '../../../live-circuit/circuit/web-assets.mjs';
import { ROOT } from '../compose.mjs';

test('a desktop page frame can load only its platform modules without the session cookie', async t => {
  const host = await startDesktopHost({ platform: ROOT, getConnection() { throw Error('Unexpected workspace call'); } });
  t.after(() => host.close());
  const page = host.origin + '/circuit/kernel/project.html';
  assert.equal((await fetch(page)).status, 403);
  const response = await fetch(page, { headers: { cookie: host.cookie.name + '=' + host.cookie.value } });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /default-src 'none'/);
  assert.ok(!html.includes(host.cookie.value));
  const prefix = html.match(/src="([^"]+)\/circuit\/kernel\/js\/project-page.js"/)?.[1];
  assert.ok(prefix);
  assert.doesNotMatch(html, /connect-src/);
  const build = await fetch(page + '?build', { headers: { cookie: host.cookie.name + '=' + host.cookie.value } });
  assert.equal((await build.text()).match(/connect-src ([^;]+)/)?.[1], host.origin + prefix + '/circuit/kernel/data/kernel.json');
  for (const script of previewScripts) {
    const bare = await fetch(host.origin + script);
    assert.equal(bare.status, 403);
    const allowed = await fetch(host.origin + prefix + script, { headers: { origin: 'null' } });
    assert.equal(allowed.status, 200);
    assert.match(allowed.headers.get('content-type'), script === '/circuit/kernel/data/kernel.json' ? /application\/json/ : /javascript/);
    assert.equal(allowed.headers.get('access-control-allow-origin'), '*');
    assert.equal(allowed.headers.get('access-control-allow-credentials'), null);
    await allowed.body.cancel();
  }
  for (const path of ['/workspace/runs', '/circuit/agent/js/page.js', '/circuit/kernel/project.html', '/healthz']) {
    assert.equal((await fetch(host.origin + prefix + path)).status, 403);
  }
});
