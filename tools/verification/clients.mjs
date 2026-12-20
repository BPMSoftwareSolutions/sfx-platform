// Exercise the shipped routes in isolation, with a retained published catalogue. No design bundle and no upstream requests.
// node --import ./tools/frontend-kernel/register.mjs tools/verification/clients.mjs [web|desktop]
import assert from 'node:assert/strict';
import { webClient, desktopClient } from '../coverage/clients.mjs';
import { retained } from '../live-circuit/catalogue-index.mjs';
import { ACTIVE } from '../../live-circuit/circuit/api-catalogue/js/publication.js';

const active = retained();
for (const name of process.argv[2] ? [process.argv[2]] : ['web', 'desktop']) {
  const C = await ({ web: webClient, desktop: desktopClient })[name]();
  const { page } = C, errors = [], writes = [], reads = [];
  const url = C.origin + '/circuit/verification?capability=arrange-agent-conversation&source=catalogue';
  const press = t => page.locator('[data-t="' + t + '"]').first().click();
  try {
    page.setDefaultTimeout(6000);
    page.on('pageerror', e => errors.push(e.message));
    await C.context.route('**/*', route => {
      const request = route.request(), { origin, pathname } = new URL(request.url());
      if (request.method() !== 'GET') writes.push(pathname);
      if (origin !== C.origin || request.method() !== 'GET') return route.abort();
      if (pathname === '/workspace/session') return route.continue();
      if (pathname.startsWith('/workspace/') || pathname === '/events') {
        reads.push(pathname);
        if (pathname === ACTIVE) return route.fulfill({ json: active });
        return route.fulfill({ status: 404, json: {} });
      }
      return route.continue();
    });
    await page.addInitScript(() => localStorage.setItem('sfx.dock', 'open'));
    await page.goto(url);
    await page.waitForSelector('#fv .fv-circuit');
    await page.getByText('Session verified', {exact:true}).first().waitFor();
    assert.equal(await page.locator('[data-t="gain"]').count(), 0);
    await press('derive');
    await press('ob:examples');
    assert.equal(await page.locator('.fv-chip[data-t^="item:"]').count(), 0);
    await press('run:fixtures');
    await page.waitForSelector('.fv-chip[data-t^="item:"]');
    assert.equal(await page.locator('.fv-chip[data-t^="item:"]').count(), 5);
    assert.equal(await page.locator('.fv-chip[data-t^="item:"].tone-green').count(), 3);
    // Examples 3 and 4 reach RETURNED with a refusal as the answer: evidence, never a counterexample (the audit of December 20, D6).
    assert.equal(await page.locator('.fv-chip[data-t^="item:"].tone-red').count(), 0);
    await press('gain');
    const evidence = page.locator('.fv-evidence');
    await evidence.waitFor();
    assert.match(await evidence.innerText(), /6 checks/);
    assert.match(await evidence.innerText(), /2 presses/);
    assert.doesNotMatch(await evidence.innerText(), /COUNTEREXAMPLE/);
    assert.doesNotMatch(await evidence.innerText(), /simulated|"(given|answers|response)"/);
    await page.locator('a[href^="/circuit/ledger"]').first().click();
    await page.waitForSelector('.fv-ledger');
    assert.doesNotMatch(await page.locator('.fv-ledger').innerText(), /COUNTEREXAMPLE/);
    assert.match(await page.locator('.fv-ledger').textContent(), /Nothing claimed · EXPECTED_REFUSAL/);
    await press('gain');
    assert.match(await evidence.innerText(), /6 checks/);
    await page.reload();
    await page.waitForSelector('.fv-ledger');
    await page.getByText('Session verified', {exact:true}).first().waitFor();
    assert.doesNotMatch(await page.locator('.fv-ledger').innerText(), /COUNTEREXAMPLE/);
    assert.equal(await page.locator('[data-t="gain"]').count(), 0);
    await press('attempts');
    const history = await page.locator('.fv-dock').innerText();
    assert.match(history, /2 attempts, 0 without a final observation/);
    assert.match(history, /checked/);
    assert.doesNotMatch(history, /different/);
    assert.doesNotMatch(history, /"(given|answers|response|principalId)"|simulated/);
    await page.goto(url + '&digest=stale');
    await page.getByText(/CIRCUIT_REVISION_MISMATCH/).first().waitFor();
    await page.goto(C.origin + '/circuit/verification?doc=playback-clock&capability=playback-clock-load');
    await page.waitForSelector('#fv .fv-circuit');
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    assert.equal(reads.filter(x => x === ACTIVE).length, 3);
    console.log(name + ' · open dock, Saves, five examples, Ledger, device history after reload, stale selection and installed file passed');
  } catch (error) {
    console.error(name, errors, writes, reads, (await page.locator('body').innerText()).slice(-650));
    throw error;
  } finally { await C.close(); }
}
