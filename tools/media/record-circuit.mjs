// Records a browser session of a live circuit page to a .webm for editing in filmcraft.
// Usage: node tools/media/record-circuit.mjs <url> [out.webm] [seconds=12] [width=1600] [height=1000]
// Uses the same browser environment as the verify-* gates:
//   SFX_BROWSER_TEST_MODULE  absolute path to a playwright(-core) module
//   SFX_BROWSER_EXECUTABLE   absolute path to a Chromium executable
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [url, out = 'artifacts/media/circuit.webm', secondsArg = '12', widthArg = '1600', heightArg = '1000'] = process.argv.slice(2);
if (!url) throw new Error('Expected <url> [out.webm] [seconds] [width] [height]');
for (const name of ['SFX_BROWSER_TEST_MODULE', 'SFX_BROWSER_EXECUTABLE'])
  if (!process.env[name]) throw new Error(`${name} is required`);
const seconds = Number(secondsArg), width = Number(widthArg), height = Number(heightArg);
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);

const dir = path.resolve(path.dirname(out));
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.SFX_BROWSER_EXECUTABLE, headless: true });
try {
  const context = await browser.newContext({ viewport: { width, height }, recordVideo: { dir, size: { width, height } } });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  const end = Date.now() + seconds * 1000;
  // Slow scroll so the footage has motion without scripting page-specific clicks.
  while (Date.now() < end) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(700);
  }
  const video = page.video();
  await context.close();
  await video.saveAs(path.resolve(out));
  await video.delete();
} finally {
  await browser.close();
}
console.log(path.resolve(out));
