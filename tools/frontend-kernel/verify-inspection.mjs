// Read-only review of the saved circuit from F6, using the installed session or
// a retained response from the same read. Only workspace reads are intercepted.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { webClient, desktopClient } from '../coverage/clients.mjs';

const analysis = process.argv.includes('--analysis');
const address = new URL(analysis
  ? 'https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=inspect&file=run-analysis%2Fapp.js&pair=sha256:c55d484c09a8cd7503627f730fe3e0d7d962ad4f5d5aa5ec0184fcea983ebedd&at=605&step=global-25&in=run-analysis-app-read&positions=line'
  : 'https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=inspect&file=circuit%2Fcircuit-runtime.js&pair=sha256:488e860386c69c646b16e6174bf0ad49467ad333b92a640601331b1e580229f9&positions=line');
const out = 'artifacts/frontend-kernel/f6';
mkdirSync(out, {recursive: true});
const route = '/workspace/sej-conversions';
const file = analysis ? 'run-analysis/js/app.js' : address.searchParams.get('file').slice('circuit/'.length);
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
    const pending = page.locator('.fk-pending');
    const editor = page.locator('.fk-ined');
    const checkPending = async line => {
      await pending.waitFor({timeout: 20000});
      assert.equal(await pending.locator('h3').innerText(), 'Interpretation pending');
      assert.equal(await page.locator('.fk-inboard .fk-cam, [data-step-picker]').count(), 0);
      assert.doesNotMatch(await pending.innerText(), /Purpose unknown|on the page instance/);
      assert.equal(await editor.getAttribute('data-hit'), String(line));
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await pending.locator('h3').evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16));
    };
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') {
        await client.theme(theme);
        await page.goto(origin + address.pathname + address.search, { waitUntil: 'domcontentloaded' });
      }
      await checkPending(analysis ? 605 : 83);
      assert.equal(new URL(page.url()).search, address.search);
      await shot((analysis ? 'analysis-' : '') + 'pending-' + theme);
      if (analysis) {
        await page.locator('[data-t="credit:run-analysis-app-read/global-25"]').first().waitFor();
        continue;
      }
      assert.equal(await pending.locator('header b').first().innerText(), 'createCircuitRuntime');
      for (const [line, step, label] of [[83,'import-22','createRunContext'],[335,'import-39','createObservePanel']]) {
        const button = pending.locator('[data-t="line:' + line + '"]');
        assert.ok((await button.innerText()).includes(label));
        await button.press('Enter');
        await checkPending(line);
        await page.locator('[data-t="credit:circuit-circuit-runtime-create-circuit-runtime/' + step + '"]').click();
        await checkPending(line);
        assert.ok(page.url().includes('at=' + line + '&step=' + step));
      }
      await page.reload({waitUntil:'domcontentloaded'});
      await checkPending(335);
      await shot('source-335-' + theme);
      await client.size(1000,860);
      await checkPending(335);
      await page.locator('[data-t="side:code"]').click();
      await page.locator('.fk-insrc .is-hit').waitFor({ timeout: 3000 });
      await page.locator('[data-t="side:circuit"]').click();
      await checkPending(335);
      await client.size(1600,960);
      await page.keyboard.press('Control+j');
      await page.locator('[data-pp-dock]').first().waitFor({ timeout: 5000 });
      await checkPending(335);
      await page.keyboard.press('Control+j');
      console.log(name, theme, 'source credits 83 and 335, reload, narrow and dock passed');
    }
    assert.deepEqual(errors, []);
  } catch(e) {
    console.error(errors.slice(0,4));
    await shot('failed');
    throw e;
  } finally { await client.close(); }
}
for (const make of process.argv.includes('--web') ? [webClient] : [webClient,desktopClient]) await verify(await make());
