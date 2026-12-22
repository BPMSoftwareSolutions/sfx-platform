// A replay cannot establish which page owns a real project's address.
// Visible checkout clients with the signed-in staging reads. Abort every write.
// node tools/frontend-kernel/page/project-address.mjs web|desktop <project> [--missing-agent] [--deployed] [--inspect] [--github]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { openClient, stagingToken } from './client.mjs';
import surface from '../../../live-circuit/circuit/agent/frontend/data/resolution/surface.json' with { type: 'json' };

const [client, project] = process.argv.slice(2);
assert.ok(['web', 'desktop'].includes(client) && /^[a-zA-Z0-9-]+$/.test(project ?? ''));
// The checkout's client by default; --deployed walks the web app sidefx-web-staging serves.
const { page, origin, close } = await openClient(client, process.argv.includes('--deployed') ? undefined : 'local', stagingToken(), 'project-address');
const writes = [], errors = [];
const address = view => origin + surface.address.replace('{project}', encodeURIComponent(project)).replace('{view}', view);
page.on('response', response => {
  if (response.status() >= 400) console.error(response.status(), new URL(response.url()).pathname);
});
page.on('pageerror', error => errors.push(error.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 180)); });
await page.route('**/*', route => {
  const request = route.request();
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
  writes.push(request.method() + ' ' + new URL(request.url()).pathname);
  return route.abort();
});
try {
  // Finish the desktop launch before leaving Explorer. Otherwise its status
  // read can race the project navigation and fail after the first page left.
  if (client === 'desktop') {
    const { version } = JSON.parse(await readFile(new URL('../../../desktop/package.json', import.meta.url), 'utf8'));
    await page.locator('#status span').filter({ hasText: version }).first().waitFor({ state: 'attached', timeout: 15000 });
    const gatewayReads = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(entry => new URL(entry.name).pathname === '/healthz').length);
    assert.equal(gatewayReads, 0);
  }
  const [assembly, rules] = surface.views;
  const press = t => page.locator('#sr [data-t="' + t + '"]').first().click({ timeout: 12000 });
  const transform = page.locator('#sr [data-t="transform"]').first();
  // Each view as the design draws it: Assembly offers Transform; Rules names the resolver it waits on. Neither draws Transform disabled
  // or calls anything unavailable, and nothing of the earlier IDE is there.
  const ready = async (/** @type {string} */ view) => {
    await page.locator('#sr #project-explorer .ed-file').first().waitFor({ state: 'visible', timeout: 60000 });
    assert.equal(await page.locator('.fk-idpage,.fk-idboard,.fk-github').count(), 0);
    assert.equal(await page.locator('#sr button[disabled]').filter({ hasText: surface.verbs.transform.label }).count(), 0);
    assert.doesNotMatch(await page.locator('#sr').innerText(), /unavailable/i);
    if (view === assembly.id) {
      assert.ok(await transform.isVisible() && await transform.isEnabled());
      assert.equal((await transform.innerText()).trim(), surface.verbs.transform.label);
    } else assert.match(await page.locator('#sr .sr-rulesl').innerText(), /\bresolver\b/);
  };
  const imported = process.argv.includes('--github') && page.waitForResponse(response =>
    new URL(response.url()).pathname === '/workspace/agent-projects/' + project && response.status() === 200,
    { timeout: 60000 }).then(response => response.json());
  await page.goto(address(assembly.id).split('&view=')[0]);
  await ready(assembly.id);
  console.log('Opened the project and source', client);
  assert.equal(page.url(), address(assembly.id));
  assert.ok(await page.locator('#sr .ed-pane .ed-crumb').isVisible());
  const files = page.locator('#project-explorer .ed-file');
  const count = await files.count();
  if (count > 1) {
    const other = page.locator('#project-explorer .ed-file:not(.on)').first();
    const path = await other.getAttribute('title');
    await other.click();
    assert.equal(await page.locator('#project-explorer .ed-file.on').getAttribute('title'), path);
  }
  if (imported) {
    const record = await imported;
    assert.equal(record.projectId, project);
    const edits = record.changes.filter(e => e.file === 'project.json');
    assert.ok(edits.length && edits.at(-1).write, 'the import declaration must be a complete project edit');
    const { github } = JSON.parse(edits.at(-1).write.join('\n'));
    assert.match(github.commit, /^[a-f0-9]{40}$/);
    assert.ok(github.inventory && github.sources.length);
    const hash = text => 'sha256:' + createHash('sha256').update(text).digest('hex');
    for (const pin of github.sources) {
      const path = surface.workspace.paths.repository + '/' + pin.path;
      const item = files.filter({ hasText: pin.path });
      assert.equal(await item.getAttribute('title'), path);
      await item.click();
      const editor = page.locator('#sr .ed-code');
      assert.equal(await editor.getAttribute('data-path'), path);
      const text = await editor.locator('textarea').inputValue();
      assert.ok(hash(text) === pin.digest || (text.endsWith('\n') && hash(text.slice(0, -1)) === pin.digest),
        'the editor must show the bytes pinned by the import');
    }
    const label = (await page.locator('#sr .viewbar .hint').innerText()).split(' / ').at(-1);
    assert.equal(label, github.commit.slice(0, 8));
    console.log({ commit: label, pins: github.sources.length });
  }
  await press('explorer');
  assert.equal(await files.count(), 0);
  await press('explorer');
  await press('view:' + rules.id);
  await page.waitForURL(address(rules.id));
  await page.reload({waitUntil:'domcontentloaded'});
  await ready(rules.id);
  assert.ok(await page.locator('#sr .sr-rulesl').isVisible());
  await press('view:' + assembly.id);
  await page.waitForURL(address(assembly.id));
  await ready(assembly.id);
  assert.ok(await page.locator('#sr .sr-asml').isVisible());
  // Optional missing-agent check only while the selected catalogue lacks it.
  if (process.argv.includes('--missing-agent')) {
    await press('transform');
    await page.locator('.sr-dock .sr-turn').filter({ hasText: 'transformation-agent' }).last().waitFor({timeout: 60000});
    assert.match(await page.locator('.sr-dock .sr-turn').last().innerText(), /\bagent\b/);
  }
  assert.deepEqual(writes, []);
  assert.deepEqual(errors, []);
  console.log({ client, project, files: count, views: surface.views.map(v => v.id), writes, errors });
  if (process.argv.includes('--inspect')) await page.waitForEvent('close', { timeout: 240000 }).catch(() => {});
} finally {
  if (errors.length || writes.length) console.error({ errors, writes });
  await close();
}
