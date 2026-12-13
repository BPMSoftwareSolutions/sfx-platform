import assert from 'node:assert/strict';
import test from 'node:test';
import { problems, unknown } from '../contract-check.js';
import schema from './contracts/kernel.schema.json' with { type: 'json' };
import K from './data/kernel.json' with { type: 'json' };
import { hostsOf } from './js/hosts.js';

test('the kernel requires host bindings and constrains their module paths', () => {
  assert.deepEqual(unknown(schema), []);
  assert.deepEqual(problems(schema, K), []);
  for (const id of ['embody', 'address', 'exchange']) {
    const invalid = structuredClone(K);
    delete invalid.hosts.find(host => host.id === id).bindings;
    assert.ok(problems(schema, invalid).some(line => line.includes('bindings is missing')), id);
  }
  const invalid = structuredClone(K);
  const embody = invalid.hosts.find(host => host.id === 'embody');
  for (const path of ['https://example.invalid/a.js', '../other.js']) {
    embody.bindings.modules.footer.path = path;
    assert.ok(problems(schema, invalid).some(line => line.includes('modules.footer.path')), path);
  }
});

test('embody admits the declared element effects and rejects unknown bindings', () => {
  class HTMLElement {}
  const input = Object.assign(new HTMLElement(), { localName: 'input', type: 'password', value: 'typed' });
  const { embody } = hostsOf({ defaultView: { HTMLElement }, getElementById: () => input });
  const target = { id: 'password' };
  assert.deepEqual(embody({ action: 'read', target, name: 'type' }), { value: 'password' });
  assert.deepEqual(embody({ action: 'set', target, name: 'value', value: '' }), { value: true });
  assert.equal(input.value, '');
  assert.deepEqual(embody({ action: 'set', target, name: 'type', value: 'text' }), { value: true });
  assert.equal(input.type, 'text');
  assert.throws(() => embody({ action: 'set', target, name: 'value', value: 'replacement' }), /Unsupported element operation/);
  assert.throws(() => embody({ action: 'attribute', target, name: 'href', value: 'https://example.invalid' }), /Unsupported element operation/);
  assert.throws(() => embody({ action: 'mount', target: { window: true }, name: 'constructor' }), /Missing element/);
  assert.throws(() => embody({ action: 'listen', target: { window: true }, name: 'message' }), /Unsupported event/);
});

test('address retrieves a local return and applies the registered navigation policy', async () => {
  const assignments = [];
  const defaultView = {
    location: {
      origin: 'https://app.example',
      search: '?return=%2Fcircuit%2Fworkspace',
      assign: href => assignments.push(href),
    },
  };
  const { address } = hostsOf({ defaultView });
  assert.deepEqual(await address({ returnKey: 'return' }), { href: '/circuit/workspace', pathname: '/circuit/workspace' });
  assert.deepEqual(await address({ assign: 'https://external.example' }), { href: '/circuit/explorer', pathname: '/circuit/explorer' });
  assert.deepEqual(assignments, ['/circuit/explorer']);
  assert.throws(() => address({ returnKey: 'unlisted' }), /Unsupported return key/);
});

test('exchange admits only the registered operations and query shapes', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 503 }));
  const { exchange } = hostsOf({});
  await assert.rejects(exchange({ operation: 'https://example.invalid/' }), /Unsupported public read/);
  await assert.rejects(exchange({ operation: 'constructor' }), /Unsupported public read/);
  await assert.rejects(exchange({ operation: '/workspace/pages', reply: 'result', path: { path: '//external.example' } }), /Unsupported public read/);
  await assert.rejects(exchange({ operation: '/workspace/pages', reply: 'result', path: { path: '/circuit/workspace', unlisted: 'ignored' } }), /Unsupported public read/);
  assert.equal(fetch.mock.callCount(), 0);
  assert.deepEqual(await exchange({ operation: '/api/desktop/releases' }), { ok: false, status: 503, body: null });
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(fetch.mock.calls[0].arguments, ['/api/desktop/releases', { credentials: 'omit', redirect: 'error' }]);
});
