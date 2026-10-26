import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const directories = fs.readdirSync(process.env.PLAYWRIGHT_BROWSERS_PATH);
assert(directories.some(name => name.startsWith('chromium_headless_shell-')), 'HEADLESS_SHELL_REQUIRED');
assert(!directories.some(name => /^chromium-\d+$/.test(name)), 'UNUSED_FULL_CHROME_INSTALLED');
const playwright = JSON.parse(fs.readFileSync(new URL('./node_modules/playwright/package.json', import.meta.url))).version;
const server = await chromium.launchServer({ headless: true, host: '0.0.0.0', port: 3000 });
// Docker maps this port only to the runner's loopback interface. The controller
// reads the endpoint privately; it is never uploaded as acceptance evidence.
console.log(JSON.stringify({ ready: true, wsEndpoint: server.wsEndpoint(), playwright, onlyShell: true }));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, async () => { await server.close(); process.exit(0); });
server.on('close', () => process.exit(0));
