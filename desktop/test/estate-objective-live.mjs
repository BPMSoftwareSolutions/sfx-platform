// Explicit opt-in: one real objective through the signed-in desktop Estate.
// No route interception, IPC substitution or fixture responses are used.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { parseArgs } from 'node:util';
import { desktopRoot } from '../src/paths.mjs';
import { acceptEstateObjective } from '../../tools/live-circuit/estate-live-acceptance.mjs';

const { values } = parseArgs({ options: { live: { type: 'boolean' }, endpoint: { type: 'string' } } });
assert(values.live, 'Pass --live to submit the real MSFT objective once');
const endpoint = values.endpoint;
const directory = path.resolve(process.env.SFX_ESTATE_EVIDENCE_DIR ?? path.join(desktopRoot, '.test-output/estate-live'));
await mkdir(directory, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'sfx-estate-live-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX;
const executablePath = process.env.SFX_DESKTOP_EXECUTABLE;
const app = await electron.launch({ ...(executablePath ? { executablePath } : {}), args: [...(executablePath ? [] : [desktopRoot]), ...(endpoint ? ['--endpoint=' + endpoint] : [])], env, chromiumSandbox: true, timeout: 60000 });
const transport = []; let stderr = '';
app.process().stderr.on('data', chunk => {
  stderr += chunk; const lines = stderr.split('\n'); stderr = lines.pop();
  for (const line of lines) { try { const value = JSON.parse(line); if (value.event === 'desktop.transport') transport.push(value); } catch {} }
});
let page; const errors = [];
try {
  page = await app.firstWindow(); page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor({ timeout: 60000 });
  const origin = new URL(page.url()).origin;
  assert.equal(new URL(origin).hostname, '127.0.0.1');
  const cookie = await app.evaluate(async ({ BrowserWindow }, origin) => {
    const window = BrowserWindow.getAllWindows().find(w => new URL(w.webContents.getURL()).origin === origin);
    const [session] = await window.webContents.session.cookies.get({ url: origin, name: 'sidefx-desktop' });
    return session && 'sidefx-desktop=' + session.value;
  }, origin);
  assert(cookie, 'DESKTOP_SESSION_REQUIRED');
  const result = await acceptEstateObjective({ page, estate: page.frameLocator('#estate-frame'),
    open: () => page.locator('[data-view=estate]').click(), origin,
    cookie, directory });
  assert.deepEqual(errors, []);
  await writeFile(path.join(directory, 'desktop.json'), JSON.stringify({ result: 'PASS', checkedAt: new Date().toISOString(), runId: result.runId,
    packaged: !!executablePath, errors, basis: 'Authenticated native Electron Estate; exact objective; no synthetic routes or IPC handlers' }, null, 2) + '\n');
  console.log(JSON.stringify({ result: 'PASS', runId: result.runId, directory }));
} catch (error) {
  await page?.screenshot({ path: path.join(directory, 'failed-desktop.png') }).catch(() => {});
  throw error;
} finally { await app.close(); await writeFile(path.join(directory, 'native-transport.json'), JSON.stringify(transport, null, 2) + '\n'); }
