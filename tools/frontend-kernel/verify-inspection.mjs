// Read-only review of the saved circuit from F6, using the installed session or
// a retained response from the same read. Only workspace reads are intercepted.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { webClient, desktopClient } from '../coverage/clients.mjs';

const address = new URL('https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=inspect&file=circuit%2Fcircuit-runtime.js&pair=sha256:488e860386c69c646b16e6174bf0ad49467ad333b92a640601331b1e580229f9&positions=line');
const out = 'artifacts/frontend-kernel/f6';
mkdirSync(out, {recursive: true});
const route = '/workspace/sej-conversions';
const file = address.searchParams.get('file').slice('circuit/'.length);
async function saved() {
  if (process.env.SFX_REVIEW_RESPONSE) return JSON.parse(readFileSync(process.env.SFX_REVIEW_RESPONSE, 'utf8')).body;
  const store = sessionStore(), { endpoint } = store.selected();
  assert.equal(endpoint, 'https://api-staging.sidefx.io');
  const token = store.read(endpoint)?.token;
  assert.ok(token, 'Sign in to the staging API first');
  const response = await declaredWorkspaceResponse(new URL(route + '?path=' + file, address), 'GET',
    name => fetch(endpoint + name, { redirect: 'error', headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(45000) }));
  assert.equal(response.status, 200);
  return response.json();
}
const response = await saved();
assert.equal(response.path, file);
assert.ok(response.kept);

async function verify(client) {
  const { name, origin, context, page } = client;
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = id => page.screenshot({ path: path.join(out, name + '-' + id + '.png') });
  try {
    await context.route('**/*', async r => {
      const req = r.request(), u = new URL(req.url());
      if (req.method() !== 'GET' || u.origin !== origin) {
        errors.push(req.method() + ' ' + u.pathname);
        return r.abort();
      }
      if (u.pathname === '/workspace/session' && name === 'web') return r.continue();
      if (u.pathname.startsWith('/workspace/conversations')) return new Promise(() => {});
      if (u.pathname === route && u.searchParams.get('path') === file) return r.fulfill({ json: response });
      if (u.pathname.startsWith('/workspace/') || ['/events', '/healthz'].includes(u.pathname))
        return r.fulfill({ contentType: 'application/json', body: 'null' });
      return r.continue();
    });
    await client.size(1600, 960);
    if (name === 'web') await page.goto(origin + '/circuit/agent', {waitUntil:'domcontentloaded'});
    await client.theme('dark');
    await page.goto(origin + address.pathname + address.search, {waitUntil: 'domcontentloaded'});
    const board = page.locator('.fk-inboard .fk-cam');
    const wait = async () => {
      await board.waitFor({timeout: 20000});
      await page.waitForFunction(() => document.querySelector('.fk-cam > svg')?.viewBox.baseVal.width > 0);
      await page.evaluate(() => document.fonts.ready);
    };
    const action = t => page.locator('[data-t="' + t + '"]');
    const part = n => page.locator('.fk-cam [data-part="operation:' + n + '"]');
    const picker = page.locator('[data-step-picker]');
    const measure = async step => part(step).evaluate(el => {
      const pane = el.closest('.fk-cam').getBoundingClientRect();
      const rect = el.querySelector('.box').getBoundingClientRect();
      const label = el.querySelector('text.name');
      const size = parseFloat(getComputedStyle(label).fontSize) * label.getScreenCTM().a;
      const visible = rect.left >= pane.left && rect.right <= pane.right && rect.top >= pane.top && rect.bottom <= pane.bottom;
      return { visible, size, width: rect.width, height: rect.height };
    });
    const check = async (step, line) => {
      await page.waitForFunction(s => document.querySelector('.fk-cam').dataset.focus === s, step, {timeout: 5000});
      await page.waitForTimeout(700);
      const m = await measure(step);
      assert.ok(m.visible && m.size >= 12 && m.width >= 44 && m.height >= 44, JSON.stringify({step, m}));
      assert.equal(await picker.inputValue(), step);
      assert.equal(await page.locator('.fk-ined').getAttribute('data-hit'), String(line));
      console.log(name, step, line, m.size.toFixed(1) + 'px');
    };
    await wait();
    assert.equal(new URL(page.url()).search, address.search);
    await check('import-22', 83);
    assert.match(await part('import-22-request').getAttribute('aria-label'), /43 Call createRunContext/);
    assert.match(await part('import-39-request').getAttribute('aria-label'), /77 Call createObservePanel/);
    await shot('open');
    await action('zoom:in').click();
    await page.waitForTimeout(500);
    const zoomed = await measure('import-22');
    assert.ok(zoomed.size > 15);
    await client.size(1500, 960);
    await page.waitForTimeout(300);
    assert.ok(Math.abs((await measure('import-22')).size - zoomed.size) < 0.15, 'retain manual scale on resize');
    await action('zoom:fit').click();
    await page.waitForTimeout(750);
    assert.ok((await measure('import-22')).size < 2, 'control: fitting the whole drawing must reproduce F6');
    await action('zoom:focus').click();
    await check('import-22',83);
    await part('import-22-request').click({timeout:3000});
    await check('import-22', 83);
    assert.match(page.url(), /at=83&step=import-22/);
    await action('spot:import-39').press('Enter');
    await check('import-39', 335);
    await shot('observed');
    assert.match(page.url(), /at=335&step=import-39/);
    await page.reload({waitUntil:'domcontentloaded'});
    await wait();
    await check('import-39',335);
    await action('browse:next').click();
    await check('keep-40',335);
    await action('browse:prev').press('Enter');
    await check('import-39',335);
    await picker.selectOption('import-22');
    await check('import-22',83);
    await action('line:83').click();
    await action('credit:circuit-circuit-runtime-create-circuit-runtime/import-22').click();
    await check('import-22',83);
    await action('wide:board').click();
    await check('import-22',83);
    await shot('expanded');
    await action('wide:board').click();
    await client.size(1000, 860);
    await check('import-22',83);
    await shot('narrow');
    await action('side:code').click();
    await page.locator('.fk-insrc .is-hit').waitFor({ timeout: 3000 });
    await action('side:circuit').click();
    await check('import-22',83);
    await client.size(1600, 960);
    await page.keyboard.press('Control+j');
    await page.locator('[data-pp-dock]').first().waitFor({ timeout: 5000 });
    await check('import-22',83);
    await shot('dock');
    await page.keyboard.press('Control+j');
    await client.theme('light');
    await page.goto(origin + address.pathname + address.search, {waitUntil:'domcontentloaded'});
    await wait();
    await check('import-22',83);
    await shot('light');
    await action('spot:import-39').click();
    await check('import-39',335);
    await client.size(1030, 860);
    await check('import-39',335);
    assert.deepEqual(errors, []);
  } catch(e) {
    console.error(errors.slice(0,4));
    await shot('failed');
    throw e;
  } finally { await client.close(); }
}
for (const make of process.argv.includes('--web') ? [webClient] : [webClient,desktopClient]) await verify(await make());
