// Measure from navigation through the complete list in the real page. GET only.
// Default: deployed staging. --local web|desktop: packaged checkout, test session,
// signed-in staging list only. --retained substitutes the verified offline list.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { load } from '../slo/capability-catalogue.mjs';
import { judgeOf } from '../../live-circuit/circuit/api-catalogue/js/publishing.js';
import { activeRead, catalogueIndex, INDEX, ACTIVE } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { expectedSummary, listPath, retained, stagingRead } from './catalogue-index.mjs';

const { contract } = load();
export function checkList({ index, drawn, ms, readMs, bytes, full, blocked, errors, reads }) {
  assert.ok(index.commands.length && !full && !blocked && !errors && reads === 1, 'Expected one index query and no full read, errors or writes');
  assert.deepEqual([...drawn].sort(), index.commands.map(c => c.id).sort());
  for (const [id, values] of [
    ['CAT-SLO-DISCOVER', { ms: readMs, bytesPerCommand: bytes / drawn.length }],
    ['CAT-SLO-PAGE', { ms }],
  ]) {
    const { measure } = contract.objectives.find(o => o.id === id);
    assert.ok(Object.values(values).every(v => Number.isFinite(v) && v > 0));
    assert.equal(judgeOf({ id, ...measure }, { values }).state, 'holds', id + ' missed');
  }
}

async function deployed() {
  const origin = 'https://sidefx-web-staging.azurewebsites.net', api = 'https://api-staging.sidefx.io';
  const store = sessionStore();
  assert.equal(store.selected().endpoint, api);
  const token = store.read(api)?.token;
  if (!token) throw Error('A signed-in staging session is required.');
  const { chromium } = await import('../../desktop/node_modules/playwright/index.mjs');
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  const context = await browser.newContext({ viewport: { width: 1760, height: 1100 }, serviceWorkers: 'block' });
  await context.addCookies([{ name: '__Host-sfx-session', value: token, url: origin + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  return { origin, page: await context.newPage(), close: () => browser.close() };
}

async function measure(args) {
  const local = args.includes('--local') && args[args.indexOf('--local') + 1];
  const publishing = args.includes('--publishing'), offline = args.includes('--retained');
  assert.ok(!offline || local);
  const original = offline && retained(), saved = offline && expectedSummary(activeRead(original, ''));
  const exercise = args.includes('--exercise');
  assert.ok(!exercise || (offline && !publishing), 'Exercise the editor only with retained evidence');
  if (local) assert.ok(['web', 'desktop'].includes(local));
  const C = local ? await (await import('../coverage/clients.mjs'))[local + 'Client']() : await deployed();
  const { page, origin } = C;
  try {
    let blocked = 0, errors = 0, full = 0, reads = 0, opening = true;
    page.on('pageerror', () => errors++);
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (!['GET', 'HEAD'].includes(request.method())) { blocked++; return route.abort(); }
      if (url.pathname === ACTIVE) {
        full++;
        if (exercise && !opening) return route.fulfill({ json: original });
        return route.abort();
      }
      if (url.pathname === INDEX) {
        reads++;
        if (local) {
          assert.equal(url.origin, origin);
          try {
            const response = await declaredWorkspaceResponse(url, request.method(), async suffix => {
              assert.equal(suffix, '/sfx/v1' + listPath);
              return Response.json(saved || (await stagingRead(listPath)).body);
            });
            return await route.fulfill({ json: await response.json() });
          }
          catch { errors++; return route.abort(); }
        }
      }
      // Unrelated reads cannot be used to complete the local list.
      if (local && url.pathname.startsWith('/workspace/') && url.pathname !== '/workspace/session') return route.fulfill({ status: 503, body: '' });
      return route.continue();
    });
    const prefix = publishing ? 'pc:' : 'command:';
    await page.addInitScript(({ prefix, index }) => {
      performance.setResourceTimingBufferSize(1500);
      const marks = window.catalogueTiming = {};
      new MutationObserver(() => {
        if (!marks.controls && document.querySelector('[data-t="top:sql"]')) marks.controls = Math.ceil(performance.now());
        if (!marks.ms && performance.getEntriesByName(location.origin + index).length && document.querySelector('[data-t^="' + prefix + '"]')) {
          marks.ms = Math.ceil(performance.now());
        }
      }).observe(document, { subtree: true, childList: true });
    }, { prefix, index: INDEX });
    const start = new Date().toISOString();
    const response = page.waitForResponse(r => new URL(r.url()).pathname === INDEX, { timeout: 30000 }).catch(() => null);
    const nav = await page.goto(origin + '/circuit/api-catalogue' + (publishing ? '?view=publish' : ''), { waitUntil: 'commit' });
    assert.ok(nav?.ok(), 'Navigation failed');
    const revision = await nav.headerValue('x-sfx-frontend-revision');
    const answer = await response;
    assert.ok(answer?.ok(), 'Index unavailable ' + (answer?.status() ?? 'or not requested'));
    const raw = await answer.body(), index = catalogueIndex(JSON.parse(raw));
    await page.waitForFunction(() => window.catalogueTiming?.ms, null, { timeout: 10000 });
    const result = await page.evaluate(({ prefix, index }) => {
      const [entry] = performance.getEntriesByName(location.origin + index);
      const drawn = [...document.querySelectorAll('[data-t^="' + prefix + '"]')].map(el => el.dataset.t.slice(prefix.length));
      return { ...window.catalogueTiming, readMs: Math.ceil(entry.duration), drawn };
    }, { prefix, index: INDEX });
    const { drawn, ...timing } = result;
    const counts = { bytes: raw.length, full, blocked, errors, reads };
    console.log({ start, client: local || 'deployed', source: offline ? 'retained' : 'staging', revision, publishing,
      generation: index.manifest.generation, capabilities: drawn.length, ...timing, ...counts });
    if (args.includes('--profile')) console.table(await page.evaluate(() => {
      const timing = {};
      for (const entry of performance.getEntriesByType('resource')) {
        const path = new URL(entry.name).pathname;
        if (!path.startsWith('/circuit/')) continue;
        const key = path.split('/')[2] + ' ' + path.split('.').pop();
        const row = timing[key] ??= { files: 0, first: Infinity, last: 0, bytes: 0 };
        row.files++;
        row.first = Math.min(row.first, Math.floor(entry.startTime));
        row.last = Math.max(row.last, Math.ceil(entry.responseEnd));
        row.bytes += entry.encodedBodySize;
      }
      return Object.fromEntries(Object.entries(timing).filter(([, r]) => r.files > 1));
    }));
    checkList({ index, ...result, ...counts });
    if (exercise) {
      const id = 'read-active-host-catalog';
      const search = page.locator('[data-command-list]');
      const entries = page.locator('#catalogue-options button:visible');
      assert.equal(await entries.count(), drawn.length);
      await search.fill('no such capability');
      assert.equal(await entries.count(), 0);
      assert.ok(await page.locator('#catalogue-options [role="status"]').isVisible());
      await search.fill('GET /host-catalog/active');
      assert.equal(await entries.count(), 1);
      assert.equal(await entries.locator('b').textContent(), id);
      await search.fill(id.toUpperCase());
      await search.press('Enter');
      const revise = page.locator('[data-t="act:steps"]');
      await revise.waitFor({ timeout: 4000 });
      assert.ok(page.url().includes(id));
      assert.equal(full, 0, 'Selection must not read declarations');
      opening = false;
      await revise.click();
      const ports = page.locator('[data-form="ports"]');
      await ports.waitFor({ timeout: 12000 });
      const rawSteps = JSON.parse(await ports.inputValue());
      assert.deepEqual(rawSteps.map(p => p.name), ['settings-prepare', 'settings', 'facts', 'authorize', 'pointer',
        'plan-manifest', 'manifests', 'plan-documents', 'documents', 'answer']);
      assert.deepEqual({ full, blocked, errors }, { full: 1, blocked: 0, errors: 0 });
      console.log('Search, route selection and explicit revision loaded the verified steps.');
    }
  } finally { await C.close(); }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await measure(process.argv.slice(2));
