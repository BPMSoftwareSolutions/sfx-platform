// The desktop app around the one shell both apps draw (sfx-website design sfx-platform-web-desktop-application-parity at
// 566d6a7f), signed out, over no estate: the window opens Explorer at its address with the sign-in sheet over the
// shell, and its title follows the page; the application menu is File, Edit, View, Go, Window and Help; local drafts
// open from the sheet, and Providers and Build keep them on this device through the operating system's dialogs; Services
// maps the designed screens; Workspace states the session and the app's release; Back and Forward are the Go menu's;
// Copy link copies the page's sfx:// link, and that link opens the page in the app; a page opens another in a new window;
// and the theme a person picks is kept across launches. Renderers get no Node, and the Chromium sandbox holds.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
const output = path.join(desktopRoot, '.test-output'); await mkdir(output, { recursive: true });
// Linux singleton sockets have a short pathname limit; build paths can be deep.
const profile = await mkdtemp(path.join(os.tmpdir(), 'sidefx-test-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_SESSION_HOME: path.join(profile, 'empty-session'), SFX_API_CONFIG: path.join(profile, 'no-api-profile.json') };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_API_ENDPOINT;
const executablePath = process.env.SFX_DESKTOP_EXECUTABLE;
const launch = () => electron.launch({ ...(executablePath ? { executablePath } : {}), args: executablePath ? [] : [desktopRoot], env, chromiumSandbox: true, timeout: 30000 });
const nav = JSON.parse(await readFile(path.join(desktopRoot, '../live-circuit/circuit/shell/data/navigation.json'), 'utf8'));
const shell = JSON.parse(await readFile(path.join(desktopRoot, '../live-circuit/circuit/shell/data/shells/desktop.json'), 'utf8'));
const at = page => new URL(page.url()).pathname;
const menu = (app, id) => app.evaluate(({ Menu }, id) => Menu.getApplicationMenu().getMenuItemById(id).click(), id);
const errors = [];
let app = await launch(), screens;
try {
  const page = await app.firstWindow(); page.on('pageerror', e => errors.push(e.message));
  // Explorer at its address, the shell drawn and the sign-in sheet over it; the window's title is the page's.
  await page.waitForURL(u => new URL(u).pathname === '/circuit/explorer');
  await page.locator('[data-pp-bar="brand"]').waitFor();
  await page.locator('[data-pp-sheet]').first().waitFor();
  assert.match(await page.title(), / · Explorer · SideFX$/);
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle()), await page.title());
  assert.deepEqual(await page.evaluate(() => [typeof require, typeof process, window.sidefx?.shell]), ['undefined', 'undefined', true]);
  const preferences = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences());
  assert.equal(preferences.nodeIntegration, false); assert.equal(preferences.sandbox, true); assert.equal(preferences.contextIsolation, true);
  assert.equal(await app.evaluate(({ app }) => app.commandLine.hasSwitch('no-sandbox')), false, 'The installed launcher must preserve the Chromium sandbox');
  // The application menu, on every platform: the desktop shell document's.
  const menus = await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.map(i => i.label));
  assert.deepEqual(menus.slice(-6), shell.menu.map(m => m.label));
  await page.screenshot({ path: path.join(output, 'desktop-signed-out.png') });

  // Local drafts open from the sheet: Providers, which needs no session.
  await page.locator('a[data-pp-sheet="local"]', { hasText: nav.session.sheet.local }).click();
  await page.waitForURL(u => new URL(u).pathname === '/circuit/providers');
  await page.waitForFunction(() => /Providers · SideFX$/.test(document.title));
  assert.equal(await page.locator('#provider-form').isHidden(), true, 'Providers opens with no contract: the desktop ships none of its own');
  await page.locator('#provider-diff').filter({ hasText: 'Open a provider configuration contract' }).waitFor();
  const contractFile = path.join(output, 'novel-provider-contract.json');
  await writeFile(contractFile, JSON.stringify({ contract: 'provider-configuration-contract', version: 1, id: 'novel.extension', title: 'Novel extension', kind: 'unknown-open-kind', fields: [{ id: 'resource', label: 'Resource reference', widget: 'reference', required: true }, { id: 'instructions', label: 'Instruction segment', widget: 'multiline', required: true }] }));
  await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, contractFile);
  await page.locator('#import-contract').click();
  await page.locator('[data-field=resource]').fill('declared-resource-reference');
  await page.locator('[data-field=instructions]').fill('Use the declared response contract.');
  await page.getByRole('button', { name: 'Validate local draft', exact: true }).click();
  await page.locator('#provider-feedback').filter({ hasText: 'Local structure valid' }).waitFor();
  assert.match(await page.locator('#provider-diff').innerText(), /sha256:/);
  const providerFile = path.join(output, 'exported-provider.json');
  await app.evaluate(({ dialog }, file) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: file }); }, providerFile);
  await page.locator('#export-provider').click();
  await page.locator('#provider-feedback').filter({ hasText: 'Local draft exported' }).waitFor();
  assert.equal(JSON.parse(await readFile(providerFile, 'utf8')).authority, 'local-unadmitted');
  await page.screenshot({ path: path.join(output, 'provider-workspace.png') });

  // Back and Forward are the Go menu's, through the window's own history.
  await menu(app, 'command-back');
  await page.waitForURL(u => new URL(u).pathname === '/circuit/explorer', { waitUntil: 'commit' });
  await page.locator('[data-pp-bar="brand"]').waitFor();
  await menu(app, 'command-forward');
  await page.waitForURL(u => new URL(u).pathname === '/circuit/providers', { waitUntil: 'commit' });

  // Build, from the rail.
  await page.locator('[data-pp-place="build"]').first().click();
  await page.waitForURL(u => new URL(u).pathname === '/circuit/build');
  for (const [id, value] of Object.entries({ 'circuit-name': 'first-circuit', 'circuit-input': 'Request', 'circuit-event': 'Request received', 'circuit-outcome': 'Evidence returned' })) await page.locator('#' + id).fill(value);
  await page.locator('[data-role=operation]').fill('collect-evidence'); await page.locator('[data-role=provider]').fill('declared/evidence');
  await page.getByRole('button', { name: 'Validate draft', exact: true }).click();
  await page.locator('#circuit-feedback').filter({ hasText: 'Local circuit structure valid' }).waitFor();
  const circuitFile = path.join(output, 'exported-circuit.json');
  await app.evaluate(({ dialog }, file) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: file }); }, circuitFile);
  await page.locator('#export-circuit').click();
  await page.locator('#circuit-feedback').filter({ hasText: 'Local draft exported' }).waitFor();
  const exported = JSON.parse(await readFile(circuitFile, 'utf8'));
  assert.equal(exported.authority, 'local-unadmitted'); assert.equal(exported.fixtureSet, undefined);
  await page.screenshot({ path: path.join(output, 'circuit-builder.png') });
  // Services, from the Go menu's places: the map of the designed screens. It needs a session, so signed out the sheet
  // stands over it.
  await menu(app, 'place-services');
  await page.waitForURL(u => new URL(u).pathname === '/circuit/services');
  await page.locator('#service-map details').first().waitFor();
  screens = await page.locator('#service-map details').count(); assert.equal(screens, 43);
  await page.locator('[data-pp-sheet]').first().waitFor();

  // Workspace states the session as the app holds it, and the app's release.
  await menu(app, 'place-workspace');
  await page.waitForURL(u => new URL(u).pathname === '/circuit/workspace');
  const version = await app.evaluate(({ app }) => app.getVersion());
  await page.locator('.pp-place .pp-facts').filter({ hasText: shell.release.replace('{release}', version) }).waitFor();
  assert.match(await page.locator('.pp-place .pp-facts').innerText(), /Signed out/);
  await page.screenshot({ path: path.join(output, 'desktop-workspace.png') });

  // Copy link copies the page's sfx:// link. The clipboard is the person's: what it held is put back, and never shown.
  const held = await app.evaluate(async ({ clipboard }) => { const text = await clipboard.readText(); await clipboard.writeText(''); return text; });
  try {
    // The page writes the clipboard as a person's click in a focused window does.
    await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.show(); w.focus(); w.webContents.focus(); });
    await page.bringToFront();
    await page.locator('[data-pp-command="copy-link"]').first().click();
    const copied = await app.evaluate(async ({ clipboard }) => {
      for (let i = 0; i < 50; i++) { const text = await clipboard.readText(); if (text) return text; await new Promise(r => setTimeout(r, 100)); }
      return '';
    });
    assert(copied === 'sfx://circuit/workspace', 'Copy link copies the page\'s sfx:// link, not ' + (copied ? 'other text' : 'nothing'));
  } finally { await app.evaluate(async ({ clipboard }, text) => { await clipboard.writeText(String(text ?? '')); }, held); }

  // A page opens another of the app's pages in a new window, at its address.
  const opened = app.waitForEvent('window');
  assert.equal((await page.evaluate(() => window.sidefx.openTab('/circuit/services'))).ok, true);
  const other = await opened;
  await other.waitForURL(u => new URL(u).pathname === '/circuit/services');
  assert.equal((await page.evaluate(() => window.sidefx.openTab('https://example.com/circuit/explorer'))).ok, false, 'Only the app\'s own pages open');

  // An sfx:// link given to the app opens the page it names, in the app already running.
  const linked = app.waitForEvent('window');
  const second = spawn(executablePath ?? (await import('electron')).default, executablePath ? ['sfx://circuit/build'] : [desktopRoot, 'sfx://circuit/build'], { env, stdio: 'ignore' });
  await new Promise(resolve => second.once('exit', resolve));
  const byLink = await linked;
  await byLink.waitForURL(u => new URL(u).pathname === '/circuit/build');

  // The theme a person picks is kept across launches.
  await page.evaluate(() => document.querySelector('a[href="#theme-light"]').click());
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  await app.close();
  app = await launch();
  const again = await app.firstWindow(); again.on('pageerror', e => errors.push(e.message));
  await again.waitForURL(u => new URL(u).pathname === '/circuit/explorer');
  await again.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 15000 });
  await again.screenshot({ path: path.join(output, 'desktop-light.png') });
  assert.deepEqual(errors, []);
  const result = { result: 'PASS', version, platform: process.platform, packaged: !!executablePath, isolation: true, shell: true, menu: menus.slice(-6), addresses: true,
    providerDraft: true, circuitDraft: true, nativeImportExport: true, screens, sfxLinks: true, themeKept: true, liveAcceptance: false };
  await writeFile(path.join(output, 'desktop-verification.json'), JSON.stringify(result, null, 2) + '\n'); console.log(result);
} finally { await app.close(); }
