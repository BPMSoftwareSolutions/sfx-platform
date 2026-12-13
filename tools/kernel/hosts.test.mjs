// The node-tool providers answer real operations within their declared contracts, and never throw for a refusal.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { validate } from '../../live-circuit/circuit/sej/js/schema.js';
import { contractsOf, declaration, hostsOf, isClassified, profilesOf } from './hosts.mjs';

const contracts = contractsOf();
const hosts = hostsOf();

/** Call a provider with a request its contract admits, and hold its answer to the contract. */
async function call(provider, request, h = hosts) {
  assert.deepEqual(validate(contracts[provider].request, request), [], provider + ' request ' + JSON.stringify(request));
  const answer = await h[provider](request);
  assert.deepEqual(validate(contracts[provider].answer, answer), [], provider + ' answer ' + JSON.stringify(answer));
  return answer;
}

test('the declaration names each provider once, and every provider is implemented and profiled', () => {
  const ids = declaration.hosts.map(h => h.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(Object.keys(hosts).sort(), [...ids].sort());
  const profiles = profilesOf();
  for (const id of ids) {
    assert.equal(profiles[id].kernel, 'node-tool');
    assert.match(profiles[id].digest, /^sha256:[0-9a-f]{64}$/);
    for (const field of ['id', 'word', 'glyph', 'effect', 'says', 'request', 'answer'])
      assert.ok(declaration.hosts.find(h => h.id === id)[field], id + ' ' + field);
  }
});

test('a request outside its contract is refused before any provider runs', () => {
  assert.notDeepEqual(validate(contracts.files.request, { read: 'x' }), []);
  assert.notDeepEqual(validate(contracts.files.request, { write: 'x', text: 'a', base64: 'YQ==' }), []);
  assert.notDeepEqual(validate(contracts.process.request, { run: 'git' }), []);
  assert.notDeepEqual(validate(contracts.environment.request, { read: 'env' }), []);
  assert.notDeepEqual(validate(contracts.output.request, { stdout: 'a', stderr: 'b' }), []);
});

test('files: written, read, listed, copied and removed; a refusal answers Node\'s code and message', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'node-tool-files-'));
  try {
    const file = path.join(root, 'a.txt');
    assert.deepEqual(await call('files', { write: file, text: 'héllo\n' }), { bytes: 7 });
    assert.deepEqual(await call('files', { read: file, as: 'text' }), { text: 'héllo\n' });
    assert.deepEqual(await call('files', { read: file, as: 'bytes' }), { base64: Buffer.from('héllo\n').toString('base64') });
    assert.deepEqual(await call('files', { write: file, text: 'more', flag: 'a' }), { bytes: 4 });
    assert.equal((await call('files', { read: file, as: 'text' })).text, 'héllo\nmore');
    const exclusive = await call('files', { write: file, text: 'x', flag: 'wx' });
    assert.equal(exclusive.error.code, 'EEXIST');
    assert.throws(() => fs.writeFileSync(file, 'x', { flag: 'wx' }), { message: exclusive.error.message });
    const missing = await call('files', { read: path.join(root, 'none'), as: 'text' });
    assert.equal(missing.error.code, 'ENOENT');
    assert.throws(() => fs.readFileSync(path.join(root, 'none'), 'utf8'), { message: missing.error.message });
    assert.deepEqual(await call('files', { exists: file }), { exists: true });
    assert.deepEqual(await call('files', { make: path.join(root, 'b', 'c'), recursive: true }), { made: path.join(root, 'b') });
    assert.deepEqual(await call('files', { make: path.join(root, 'd') }), { made: null });
    assert.deepEqual(await call('files', { copy: file, to: path.join(root, 'b', 'c', 'a.txt') }), { copied: true });
    assert.equal((await call('files', { copy: file, to: path.join(root, 'b', 'c', 'a.txt'), exclusive: true })).error.code, 'EEXIST');
    assert.deepEqual((await call('files', { list: root })).names.sort(), ['a.txt', 'b', 'd']);
    assert.deepEqual((await call('files', { list: root, kinds: true })).entries.sort((x, y) => x.name.localeCompare(y.name)),
      [{ name: 'a.txt', kind: 'file' }, { name: 'b', kind: 'folder' }, { name: 'd', kind: 'folder' }]);
    assert.ok((await call('files', { list: root, recursive: true })).names.includes(path.join('b', 'c', 'a.txt')));
    const stat = await call('files', { stat: file });
    assert.equal(stat.kind, 'file');
    assert.equal(stat.size, 11);
    assert.equal((await call('files', { real: file })).path, fs.realpathSync(file));
    const temp = await call('files', { temp: path.join(root, 't-') });
    assert.ok(fs.statSync(temp.path).isDirectory());
    assert.deepEqual(await call('files', { remove: path.join(root, 'd'), via: 'rmdir' }), { removed: true });
    assert.deepEqual(await call('files', { remove: path.join(root, 'b', 'c', 'a.txt'), via: 'unlink' }), { removed: true });
    assert.equal((await call('files', { remove: path.join(root, 'b'), via: 'rm' })).error.code, 'ERR_FS_EISDIR');
    assert.deepEqual(await call('files', { remove: path.join(root, 'b'), via: 'rm', recursive: true }), { removed: true });
    assert.deepEqual(await call('files', { remove: path.join(root, 'gone'), via: 'rm', force: true }), { removed: true });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('process: a program runs without a shell; a classified environment value is resolved only by the provider', async () => {
  const script = 'process.stdout.write(JSON.stringify([process.argv.slice(1), process.env.SFX_TEST_TOKEN, process.cwd()]));' +
    'process.stderr.write("warn");process.exitCode=3';
  const cwd = os.tmpdir();
  const r = await call('process', { run: process.execPath, args: ['-e', script, 'a b', '$HOME'], cwd,
    env: { SFX_TEST_TOKEN: { env: 'SFX_TEST_SOURCE_TOKEN' } } }, hostsOf({ process: { ...process, env: { ...process.env, SFX_TEST_SOURCE_TOKEN: 'resolved' } } }));
  assert.equal(r.status, 3);
  assert.equal(r.signal, null);
  assert.deepEqual(JSON.parse(r.stdout), [['a b', '$HOME'], 'resolved', fs.realpathSync(cwd)]);
  assert.equal(r.stderr, 'warn');
  const absent = await call('process', { run: 'sfx-no-such-program', args: [] });
  assert.equal(absent.status, null);
  assert.equal(absent.error.code, 'ENOENT');
  const bytes = await call('process', { run: process.execPath, args: ['-e', 'process.stdout.write(Buffer.from([0,255]))'], as: 'bytes' });
  assert.equal(bytes.stdout, Buffer.from([0, 255]).toString('base64'));
});

test('environment: what the tool was started with; a classified name answers only its reference', async () => {
  const fake = { ...process, argv: ['node', 'tool.mjs', '--x'], env: { SFX_TOKEN: 's3cret', PLAIN: 'p' } };
  const h = hostsOf({ process: fake });
  assert.deepEqual(await call('environment', { read: 'argv' }, h), { value: ['node', 'tool.mjs', '--x'] });
  assert.deepEqual(await call('environment', { env: 'PLAIN' }, h), { value: 'p' });
  assert.deepEqual(await call('environment', { env: 'ABSENT' }, h), { value: null });
  const secret = await call('environment', { env: 'SFX_TOKEN' }, h);
  assert.deepEqual(secret, { reference: { env: 'SFX_TOKEN' }, set: true });
  assert.ok(!JSON.stringify(secret).includes('s3cret'));
  for (const name of ['GITHUB_TOKEN', 'SFX_SESSION', 'AZURE_CLIENT_SECRET', 'API_KEY', 'NPM_CONFIG_KEY']) assert.ok(isClassified(name), name);
  for (const name of ['PATH', 'HOME', 'SFX_API_URL', 'CI']) assert.ok(!isClassified(name), name);
  for (const read of ['cwd', 'platform', 'execPath', 'tmpdir', 'homedir', 'hostname', 'pid', 'sep', 'delimiter', 'eol'])
    assert.ok('value' in await call('environment', { read }), read);
});

test('output: printed text and the exit code reach the process', async () => {
  const written = { out: '', err: '' };
  const fake = { ...process, stdout: { write: s => { written.out += s; } }, stderr: { write: s => { written.err += s; } }, exitCode: undefined };
  const h = hostsOf({ process: fake });
  assert.deepEqual(await call('output', { stdout: 'é\n' }, h), { written: 3 });
  assert.deepEqual(await call('output', { stderr: 'bad' }, h), { written: 3 });
  assert.deepEqual(await call('output', { exitCode: 1 }, h), { exitCode: 1 });
  assert.deepEqual(written, { out: 'é\n', err: 'bad' });
  assert.equal(fake.exitCode, 1);
});

test('exchange: one request and its answer; a classified header is resolved here and a session header never returns', async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push(req.headers.authorization);
    res.setHeader('set-cookie', 'session=abc');
    res.setHeader('x-sfx-session', 'abc');
    res.setHeader('content-type', 'application/json');
    res.end(req.url === '/text' ? 'not json' : JSON.stringify({ ok: 1 }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const url = `http://127.0.0.1:${server.address().port}`;
    const h = hostsOf({ process: { ...process, env: { ...process.env, SFX_TEST_TOKEN: 'Bearer t' } } });
    const r = await call('exchange', { url: url + '/json', headers: { authorization: { env: 'SFX_TEST_TOKEN' } } }, h);
    assert.deepEqual([r.status, r.ok, r.body], [200, true, { ok: 1 }]);
    assert.equal(seen[0], 'Bearer t');
    assert.ok(!('set-cookie' in r.headers) && !('x-sfx-session' in r.headers));
    assert.equal(r.headers['content-type'], 'application/json');
    assert.equal((await call('exchange', { url: url + '/text' })).text, 'not json');
    assert.equal((await call('exchange', { url: url + '/text', as: 'text' })).text, 'not json');
    const refused = await call('exchange', { url: 'http://127.0.0.1:1/' });
    assert.equal(typeof refused.error.code, 'string');
  } finally { server.close(); }
});

test('browser: a real page driven one request at a time; a cookie reference is resolved here; events are drained, not called back', async () => {
  const cookies = [];
  const server = http.createServer((req, res) => {
    cookies.push(req.headers.cookie);
    res.setHeader('content-type', 'text/html');
    res.end('<title>Kernel page</title><input id="name"><button onclick="document.body.dataset.said=document.querySelector(\'#name\').value;' +
      'console.log(\'said \' + document.body.dataset.said)">Say</button><ul><li>a</li><li>b</li></ul>');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  const h = hostsOf({ process: { ...process, env: { ...process.env, SFX_TEST_SESSION: 'cookie-value' } } });
  let launched = await call('browser', { launch: 'chromium' }, h);
  if (launched.error) launched = await call('browser', { launch: 'chromium', channel: 'chrome' }, h);
  assert.match(launched.browser, /^browser-/);
  try {
    const { context } = await call('browser', { context: launched.browser, viewport: { width: 800, height: 600 },
      cookies: [{ name: 'sfx', value: { env: 'SFX_TEST_SESSION' }, url }] }, h);
    const { page } = await call('browser', { open: context }, h);
    assert.deepEqual(await call('browser', { collect: 'console', on: page }, h), { done: true });
    assert.deepEqual(await call('browser', { goto: url + '/', on: page }, h), { url: url + '/', status: 200 });
    assert.equal(cookies[0], 'sfx=cookie-value');
    assert.deepEqual(await call('browser', { read: 'title', on: page }, h), { value: 'Kernel page' });
    assert.deepEqual(await call('browser', { evaluate: '({ n }) => n * 2 + document.querySelectorAll("li").length', arg: { n: 20 }, on: page }, h), { value: 42 });
    assert.deepEqual(await call('browser', { evaluate: '() => undefined', on: page }, h), { value: null });
    assert.deepEqual(await call('browser', { locate: '#name', do: 'fill', value: 'hello', on: page }, h), { done: true });
    assert.deepEqual(await call('browser', { locate: '#name', do: 'inputValue', on: page }, h), { value: 'hello' });
    assert.deepEqual(await call('browser', { locate: 'button', do: 'click', on: page }, h), { done: true });
    assert.deepEqual(await call('browser', { wait: 'key => document.body.dataset[key]', arg: 'said', on: page }, h), { value: 'hello' });
    assert.deepEqual(await call('browser', { waitFor: 'li', on: page }, h), { done: true });
    assert.deepEqual(await call('browser', { locate: 'li', do: 'count', on: page }, h), { value: 2 });
    assert.deepEqual(await call('browser', { locate: 'li', do: 'allTextContents', on: page }, h), { value: ['a', 'b'] });
    assert.deepEqual(await call('browser', { locate: 'li', nth: 1, do: 'textContent', on: page }, h), { value: 'b' });
    assert.deepEqual(await call('browser', { collected: 'console', on: page }, h), { events: [{ type: 'log', text: 'said hello' }] });
    assert.deepEqual(await call('browser', { collected: 'console', on: page }, h), { events: [] });
    assert.deepEqual(await call('browser', { viewport: { width: 400, height: 300 }, on: page }, h), { viewport: { width: 400, height: 300 } });
    assert.deepEqual(await call('browser', { evaluate: '() => innerWidth', on: page }, h), { value: 400 });
    const shot = await call('browser', { screenshot: page }, h);
    assert.equal(Buffer.from(shot.base64, 'base64').subarray(1, 4).toString(), 'PNG');
    assert.deepEqual(await call('browser', { route: '**/routed', fulfill: { status: 201, contentType: 'text/plain', body: 'kept' }, on: page }, h), { done: true });
    assert.deepEqual(await call('browser', { evaluate: 'async () => { const r = await fetch("/routed"); return [r.status, await r.text()]; }', on: page }, h), { value: [201, 'kept'] });
    const thrown = await call('browser', { evaluate: '() => { throw new TypeError("no page value") }', on: page }, h);
    assert.match(thrown.error.message, /no page value/);
    assert.equal((await call('browser', { read: 'url', on: 'page-404' }, h)).error.code, 'NOT_HELD');
    assert.equal((await call('browser', { read: 'url', on: context }, h)).error.code, 'NOT_HELD');
    assert.deepEqual(await call('browser', { close: page }, h), { done: true });
    assert.equal((await call('browser', { read: 'url', on: page }, h)).error.code, 'NOT_HELD');
  } finally {
    await call('browser', { close: launched.browser }, h);
    server.close();
  }
});

test('clock, timer and chance answer within their contracts', async () => {
  const h = hostsOf({ now: () => 5, wall: () => 1_700_000_000_000 });
  assert.deepEqual(await call('clock', { read: 'now' }, h), { now: 5 });
  assert.deepEqual(await call('clock', { read: 'wall' }, h), { now: 1_700_000_000_000 });
  assert.deepEqual(await call('timer', { wait: 1 }), { waited: 1 });
  assert.match((await call('chance', { uuid: true })).uuid, /^[0-9a-f-]{36}$/);
  assert.equal(Buffer.from((await call('chance', { bytes: 16 })).base64, 'base64').length, 16);
});
