// The desktop's frame around the one shell (sfx-website design sfx-platform-web-desktop-application-parity at
// 566d6a7f): its application menu is the desktop shell document's, each command with the navigation's words and keys;
// an sfx:// link names a page at its address and nothing else; a window opens only the host's own pages; the desktop's
// server serves every page at the address the web serves it; the app keeps a person's theme across launches; and a
// session verified for another principal is another person's, so every window reads again under it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { accelerator, menuTemplate } from '../src/menu.mjs';
import { addressOfLink, linkOf, ofTheHost, pageAllowed, walkAllowed, walkedMayAsk } from '../src/addresses.mjs';
import { createPreferences } from '../src/preferences.mjs';
import { principalWatch } from '../src/principal-watch.mjs';
import { startDesktopHost } from '../src/server.mjs';
import { platformRoot } from '../src/paths.mjs';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import navigation from '../../live-circuit/circuit/shell/data/navigation.json' with { type: 'json' };

const read = async rel => JSON.parse(await readFile(new URL('../../live-circuit/circuit/shell/data/' + rel, import.meta.url), 'utf8'));
const nav = await read('navigation.json'), shell = await read('shells/desktop.json');

test("the application menu is the desktop shell document's, each command with the navigation's words and keys", () => {
  const sent = [], template = menuTemplate(nav, shell, { mac: false, command: id => sent.push(id) });
  assert.deepEqual(template.map(m => m.label), ['File', 'Edit', 'View', 'Go', 'Window', 'Help']);
  const items = template.flatMap(m => m.submenu);
  for (const m of shell.menu) for (const it of m.items.filter(i => i.command)) {
    const c = nav.commands.find(x => x.id === it.command), item = items.find(i => i.id === 'command-' + c.id);
    assert.equal(item?.label, c.label, c.id);
    assert.equal(item.accelerator ?? null, accelerator(c.keys?.pc), c.id);
    item.click();
    assert.equal(sent.at(-1), c.id);
  }
  // A key the page answers itself (the palette, the rail, the shortcuts) is shown beside its item, not answered twice.
  for (const id of ['palette', 'rail']) assert.equal(items.find(i => i.id === 'command-' + id).registerAccelerator, false, id);
  // Go opens each place.
  const go = template.find(m => m.label === 'Go').submenu;
  for (const p of nav.places) {
    const item = go.find(i => i.id === 'place-' + p.id);
    assert.equal(item?.label, p.label, p.id);
    item.click();
    assert.equal(sent.at(-1), p.id);
  }
  // The operating system's roles, in the words the shell document gives them.
  for (const r of shell.roles.filter(r => r.keys)) assert(items.some(i => i.label === r.label && i.role), r.id);
  for (const role of ['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll', 'zoomIn', 'zoomOut', 'resetZoom', 'minimize'])
    assert(items.some(i => i.role === role), role);
  assert.equal(menuTemplate(nav, shell, { mac: true, command: () => {} })[0].role, 'appMenu');
});

test("a command's keys become the menu's accelerator, and a key the menu cannot hold none", () => {
  assert.equal(accelerator('Ctrl K'), 'CmdOrCtrl+K');
  assert.equal(accelerator('Ctrl R'), 'CmdOrCtrl+R');
  assert.equal(accelerator('Ctrl \\'), 'CmdOrCtrl+\\');
  assert.equal(accelerator('Alt ←'), 'Alt+Left');
  assert.equal(accelerator('Alt →'), 'Alt+Right');
  for (const none of ['?', 'Ctrl Click', '', undefined]) assert.equal(accelerator(none), null, String(none));
});

test('an sfx:// link names a page at its address, and nothing else', () => {
  assert.equal(addressOfLink('sfx://circuit/explorer?capability=generate-executive-financial-report'), '/circuit/explorer?capability=generate-executive-financial-report');
  assert.equal(addressOfLink('sfx://circuit/ontology?check=template-text'), '/circuit/ontology?check=template-text');
  assert.equal(addressOfLink('sfx://circuit/api-catalogue?sel=command%3Aread-runs'), '/circuit/api-catalogue?sel=command%3Aread-runs');
  assert.equal(addressOfLink('sfx://circuit/projects/portfolio/'), '/circuit/projects/portfolio');
  for (const bad of ['sfx://example.com/circuit/explorer', 'https://sidefx.io/circuit/explorer', 'sfx://circuit/../workspace/runs',
    'sfx://circuit/%2e%2e/workspace', 'sfx://circuit/explorer#x', 'sfx://user@circuit/explorer', '', null]) assert.equal(addressOfLink(bad), null, String(bad));
  assert.equal(linkOf('/circuit/experience?run=8de5b103'), 'sfx://circuit/experience?run=8de5b103');
  assert.equal(addressOfLink(linkOf('/circuit/workspace')), '/circuit/workspace');
});

test("a window opens only the host's own pages", () => {
  const origin = 'http://127.0.0.1:5000';
  for (const ok of ['/circuit/explorer', '/circuit/experience?run=1', '/circuit/ontology?open=x', '/circuit/maintenance?run=1&open=x', '/circuit/api-catalogue', '/circuit/workspace']) assert(pageAllowed(origin, origin + ok), ok);
  for (const bad of [origin + '/', origin + '/workspace/runs', origin + '/healthz', 'http://127.0.0.1:5001/circuit/explorer', 'https://sidefx.io/circuit/explorer', 'about:blank'])
    assert(!pageAllowed(origin, bad), bad);
});

test('a walked page of ours reads the app and never acts as the person', () => {
  // It draws itself as the person it is: who they are, whether the session verifies, and a preference's value.
  for (const name of ['status', 'verify']) assert(walkedMayAsk(name, undefined), name);
  assert(walkedMayAsk('preference', { key: 'theme' }), 'reading a preference');
  // It never acts as them. Naming a value makes a preference a write, so that is refused with the rest.
  assert(!walkedMayAsk('preference', { key: 'theme', value: 'dark' }), 'writing a preference');
  for (const name of ['login', 'logout', 'connect', 'browser', 'open-tab', 'import-contract', 'import-projects', 'export-draft'])
    assert(!walkedMayAsk(name, undefined), name);
});

test('a walk opens any page, and knows which of them are ours', () => {
  const origin = 'http://127.0.0.1:5000';
  // A walk is the work a person would do in a browser, so the address it is given is any address.
  for (const ok of [origin + '/circuit/explorer', 'https://www.sidefx.io/', 'https://finance.yahoo.com/', 'http://example.test/a?b=1'])
    assert(walkAllowed(origin, ok), ok);
  // Not an address at all, or one carrying a sign-in that would be read back in the walk's answer.
  for (const bad of ['', 'circuit/explorer', 'javascript:alert(1)', 'file:///c:/secrets.txt', 'ftp://example.test/', 'https://u:p@example.test/', 'https:///'])
    assert(!walkAllowed(origin, bad), String(bad));
  // Which are ours decides the window the walk happens in: ours keeps the bridge and the session; anything else is
  // walked in a session of its own that may not reach this application at all.
  for (const mine of [origin + '/circuit/explorer', origin + '/workspace/runs', origin + '/healthz']) assert(ofTheHost(origin, mine), mine);
  for (const theirs of ['https://www.sidefx.io/', 'http://127.0.0.1:5001/circuit/explorer', 'about:blank']) assert(!ofTheHost(origin, theirs), theirs);
});

test('the desktop serves every page and file at the address the web serves it', async t => {
  const host = await startDesktopHost({ platform: platformRoot(), getConnection: () => { throw new Error('SESSION_VERIFICATION_REQUIRED'); }, diagnostic: () => {} });
  t.after(() => host.close());
  const get = p => fetch(host.origin + p, { redirect: 'manual', headers: { cookie: `${host.cookie.name}=${host.cookie.value}` } });
  // The app's pages: the web's public site (its home, get started, the operator pages) is not the app's.
  const pages = [...CIRCUIT_FILES].filter(([address, [file]]) => address.startsWith('/circuit/') && file.endsWith('.html') && !/\.[a-z]+$/.test(address));
  // Every address the one navigation names is one of them: each place's, each section's and each view's.
  const named = navigation.places.flatMap(p => p.views ? p.views.items.map(v => v.address) : p.sections ? p.sections.map(s => p.address.replace('{section}', s.id)) : [p.address]);
  for (const address of named) assert(pages.some(([served]) => served === address.split('?')[0]), address);
  for (const [address, [file]] of pages) {
    const r = await get(address);
    assert.equal(r.status, 200, address);
    const body = await r.text(), source = await readFile(path.join(platformRoot(), 'live-circuit/circuit', file), 'utf8');
    // The desktop adds nothing to any page: every place draws its body from the page the web serves.
    assert.equal(body, source, address);
  }
  // Every file of the app's the web serves, at its address and as the web types it: a page that reads one (a feature spec, an image) reads
  // the same in both.
  const files = [...CIRCUIT_FILES].filter(([a]) => a.startsWith('/circuit/') && /\.[a-z0-9]+$/i.test(a)), unlike = [];
  for (const [address, [file, type]] of files) {
    const r = await get(address); await r.arrayBuffer();
    if (r.status !== 200 || r.headers.get('content-type') !== type) unlike.push(`${address} (${file}): ${r.status} ${r.headers.get('content-type')}`);
  }
  assert(files.length, 'the web serves no file');
  assert.deepEqual(unlike, []);
  assert.equal((await get('/')).headers.get('location'), '/circuit/explorer');
  assert.equal((await get('/circuit/not-a-page')).status, 404);
  assert.match(await (await get('/circuit/workspace')).text(), /src="\/circuit\/places\/places\.mjs"/);
});

test('a read that arrives before the session is verified waits for its verification, and is refused only signed out', async t => {
  // The first page a launch opens reads at once (Maintenance, the API catalogue): the session it would read through is
  // verified first, as the shell's own status would verify it, so the read is not refused for arriving early.
  const upstream = [];
  const hostWith = async verifies => {
    let verified = false, asked = 0;
    const host = await startDesktopHost({ platform: platformRoot(), diagnostic: () => {},
      getConnection: () => { if (!verified) throw new Error('SESSION_VERIFICATION_REQUIRED'); return { endpoint: 'https://api.invalid', token: 'held', epoch: 1 }; },
      ready: async () => { asked += 1; await new Promise(r => setTimeout(r, 20)); verified = verifies; },
      request: async url => { upstream.push(url); return new Response(JSON.stringify({ read: true }), { status: 200, headers: { 'content-type': 'application/json' } }); } });
    t.after(() => host.close());
    const get = p => fetch(host.origin + p, { headers: { cookie: `${host.cookie.name}=${host.cookie.value}` } });
    return { get, asked: () => asked };
  };
  const signedIn = await hostWith(true);
  const r = await signedIn.get('/workspace/runs/8de5b103');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { read: true });
  assert.deepEqual(upstream, ['https://api.invalid/workspace/runs/8de5b103']);
  assert.equal(signedIn.asked(), 1);
  const signedOut = await hostWith(false);
  const refused = await signedOut.get('/workspace/runs/8de5b103');
  assert.equal(refused.status, 401);
  assert.deepEqual(await refused.json(), { error: 'DESKTOP_SIGN_IN_REQUIRED' });
  assert.equal(upstream.length, 1);
});

test("the app keeps a person's theme across launches, and keeps nothing else", async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'sfx-preferences-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'preferences.json');
  assert.equal(await createPreferences(file).get('sfx.theme'), null);
  await createPreferences(file).set('sfx.theme', 'light');
  assert.equal(await createPreferences(file).get('sfx.theme'), 'light');
  for (const [key, value] of [['sfx.session', 'x'], ['__proto__', 'x'], ['sfx.theme', 'x'.repeat(65)], ['sfx.theme', 7]])
    await assert.rejects(createPreferences(file).set(key, value), /PREFERENCE_INVALID/, key);
});

test('a session verified for another principal is told apart from the same principal verified again', () => {
  const changed = principalWatch();
  assert.equal(changed('principal-a'), false, 'The first principal the app verifies changes nothing');
  assert.equal(changed('principal-a'), false, 'The same principal verified again changes nothing');
  assert.equal(changed(null), false, 'A session with no principal (signed out) changes nothing');
  assert.equal(changed('principal-a'), false, 'Signing back in as the same principal changes nothing');
  assert.equal(changed('principal-b'), true, 'Another principal is a change');
  assert.equal(changed('principal-b'), false, 'and is then the principal the app holds');
});
