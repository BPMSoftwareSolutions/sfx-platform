// Explicitly opt-in connected smoke launcher. Runs are started in the UI.
import { _electron as electron } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { desktopRoot } from '../src/paths.mjs';
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
const app = await electron.launch({ args: [desktopRoot], env, chromiumSandbox: true, timeout: 30000 });
const page = await app.firstWindow();
page.on('pageerror', error => console.log('RENDERER_ERROR', error.message));
const output = path.join(desktopRoot, '.test-output'); await mkdir(output, { recursive: true });
// Explorer at its address under the shell, the saved session verified: the console's toolbar drawn and no sign-in sheet.
await page.waitForURL(u => new URL(u).pathname === '/circuit/explorer');
await page.locator('.cm-toolbar').waitFor({ timeout: 45000 });
await page.waitForTimeout(1000);
if (await page.locator('[data-pp-form="sign-in"]').count()) throw new Error('SIGN_IN_REQUIRED');
await page.screenshot({ path: path.join(output, 'connected-desktop.png') });
console.log('CONNECTED_DESKTOP', (await page.locator('body').innerText()).slice(0,5000));
await writeFile(path.join(output, 'live-start.json'), JSON.stringify({ at: new Date().toISOString(), platform: process.platform, status: 'connected-desktop-open', freshRun: false, userAcceptance: false }, null, 2));
console.log('DESKTOP_OPEN_FOR_INSPECTION');
await app.waitForEvent('close', { timeout: 0 });
