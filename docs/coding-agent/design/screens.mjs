// Inspect retained conversations in the real pages. No run admission or live evidence is needed.
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { chromium, _electron } from '../../../desktop/node_modules/playwright/index.mjs';
import { CIRCUIT_FILES } from '../../../live-circuit/circuit/web-assets.mjs';

const E = JSON.parse(gunzipSync(await readFile(new URL('scenes.json.gz', import.meta.url))));
const conversations = Object.assign({}, ...Object.values(E.scenes).map(s => s.final));
const outputs = { ...E.programs, ...E.repositories, ...E.proposals, ...E.codeRuns, ...E.inspections };
const visit = E.scenes.project.beats.flatMap(b => b.do).findLast(x => x.go?.project);
const desktop = process.argv[2] === 'desktop';
const root = new URL('../../../', import.meta.url);
const errors = [];
async function check(page, origin) {
  page.setDefaultTimeout(60000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (req.method() !== 'GET') { errors.push(req.method() + ' ' + path); return route.abort(); }
    if (path.startsWith('/circuit/')) {
      if (desktop) return route.continue();
      const asset = CIRCUIT_FILES.get(path);
      if (asset) return route.fulfill({ body: await readFile(new URL('live-circuit/circuit/' + asset[0], root)), contentType: asset[1] });
    }
    const body = path === '/workspace/session' ? { authenticated: true }
      : path === '/workspace/conversations' ? visit.list
      : path.startsWith('/workspace/conversations/') ? conversations[path.split('/').at(-1)]
      : path.startsWith('/workspace/run-claims/') ? E.claims[path.split('/').at(-1)]
      : path.endsWith('/output') ? outputs[path.split('/').at(-2)] : null;
    return route.fulfill(body ? { json: body } : { status: 404, json: { code: 'OPERATION_NOT_DECLARED' } });
  });
  const target = key => page.locator('[data-t="' + key + '"]');
  for (const [id, scene] of Object.entries(E.scenes)) {
    const c = Object.values(scene.final)[0], address = '/circuit/agent?conversation=' + c.conversationId;
    await page.goto(origin + address);
    await page.locator('.wb-turn').first().waitFor().catch(error => {
      throw new Error([id, ...errors, error.message].join('\n'));
    });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, id);
    if (!['blocked','correction','dividend','pickup','question'].includes(id)) continue;
    const draft = scene.beats.flatMap(b => b.do).find(x => x.type === 'prompt')?.text ?? c.title;
    await target('input:prompt').fill(draft);
    for (const { click } of scene.beats.flatMap(b => b.do)) {
      if (!click || !/^(open|value|go):/.test(click)) continue;
      const el = target(click);
      if (click.startsWith('go:')) {
        const url = new URL(await el.getAttribute('href'), origin);
        assert.equal(url.searchParams.get('back'), address);
        await el.click();
        await page.waitForURL(u => u.pathname === url.pathname);
        const claim = url.searchParams.get('claim');
        if (claim) {
          await target('claim:' + claim).waitFor();
          assert.equal(url.searchParams.get('run'), E.claims[claim].claim.run);
          const finding = target('finding:0');
          await finding.locator('summary').click();
          await finding.locator('pre').first().waitFor();
        } else {
          // The design does not retain Maintenance's run timeline. Its refusal must leave the return link usable.
          await page.locator('.wb-said').filter({ hasText: 'OPERATION_NOT_DECLARED' }).waitFor();
        }
        const back = page.locator('a[href="' + address + '"]').first();
        await back.waitFor({ state: 'attached' });
        assert.equal(new URL(page.url()).searchParams.get('back'), address);
        await back.click();
        await page.waitForURL(origin + address);
        await target(click).waitFor({ state: 'attached' });
      } else {
        await el.click();
        if (click.startsWith('value:')) await target('d:' + click.slice(6)).locator('> .ca-inside').waitFor();
      }
    }
    await page.reload();
    await page.locator('.wb-turn').first().waitFor();
    assert.equal(await target('input:prompt').inputValue(), draft, id);
    console.log(id, 'details and return');
  }
  // A changed local file must fail before either command is admitted. The route guard
  // above fails this walk on any POST, including one carrying stale bytes.
  await page.goto(origin + '/circuit/agent');
  const dir = await mkdtemp(join(tmpdir(), 'agent-attachment-'));
  const file = join(dir, 'reading.js');
  try {
    await writeFile(file, 'export const value = 1');
    await target('input:prompt').fill('Read the selected file');
    await target('act:plus').click();
    await target('input:file').setInputFiles(file);
    await target('act:detach').waitFor();
    await writeFile(file, 'export const value = 12345');
    await target('act:send').click();
    await page.getByText(/Choose the file again before sending/).waitFor();
    assert.equal(await target('input:prompt').inputValue(), 'Read the selected file');
    assert.ok(await target('act:send').isEnabled());
    await target('act:detach').click();
  } finally {
    await unlink(file);
    await rmdir(dir);
  }
  await page.goto(origin + '/circuit/agent?project=' + visit.go.project);
  await page.locator('.ca-proj-group .chip').first().waitFor({ state: 'attached' });
  assert.deepEqual(errors, []);
  console.log('All conversations and project opened', page.viewportSize());
}
if (desktop) {
  const profile = await mkdtemp(join(tmpdir(), 'sfx-agent-screens-'));
  const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: profile };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.ELECTRON_DISABLE_SANDBOX;
  const app = await _electron.launch({ args: [fileURLToPath(new URL('desktop', root))], executablePath: process.argv[3], env, chromiumSandbox: true, timeout: 60000 });
  try {
    const page = await app.firstWindow();
    await page.waitForURL(u => u.protocol === 'http:');
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.hide()));
    await check(page, new URL(page.url()).origin);
  } finally { await app.close(); }
} else {
  const browser = await chromium.launch({ executablePath: process.argv[3] });
  try {
    for (const width of [1360, 390]) for (const colorScheme of ['light', 'dark']) {
      const page = await browser.newPage({ viewport: { width, height: 820 }, colorScheme });
      await check(page, 'https://local.invalid');
      await page.close();
    }
  } finally { await browser.close(); }
}
