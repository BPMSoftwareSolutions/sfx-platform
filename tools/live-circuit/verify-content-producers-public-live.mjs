// Publish only the operational outputs created for Content qualification.
// Every qualification publication is withdrawn, including on failure.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { configuration } from '../../clients/api/sfx-api.mjs';
const { chromium } = createRequire(new URL('../../desktop/package.json', import.meta.url))('playwright');
const connection = configuration({ auth: 'user' });
const api = async (path, input) => {
  const response = await fetch(connection.endpoint + '/sfx/v1/content/' + path, { method: input ? 'POST' : 'GET', signal: AbortSignal.timeout(195000),
    headers: { authorization: 'Bearer ' + connection.token, ...(input && { 'content-type': 'application/json' }) }, ...(input && { body: JSON.stringify(input) }) });
  const body = await response.json(); assert.equal(response.status, 200, JSON.stringify(body)); return body;
};
const browser = await chromium.launch({ channel: 'msedge', headless: true }), results = [];
try {
  for (const [kind, digest] of [
    ['converted', 'sha256:6af7f9cfcc6eb43e0ba0211eaaa881dbedd7613676ff39fb793612408363e55a'],
    ['topology', 'sha256:91d1825a29c410cc6b8fee13e4a892877918d2f03b6e924c02f1ecb5e092bed6']
  ]) {
    const descriptor = await api('resolve?' + new URLSearchParams({ contentDigest: digest }));
    let publication;
    try {
      publication = await api('publications', { idempotencyKey: randomUUID(), audience: 'public', siteId: 'provider-registry',
        normalizedPath: 'producer-qualification-' + randomUUID(), sourceReference: descriptor.sourceReference,
        contentRevision: descriptor.contentRevision, contentDigest: digest, manifestDigest: descriptor.dependencyManifest.manifestDigest });
      const context = await browser.newContext(), page = await context.newPage(); page.setDefaultTimeout(120000);
      const response = await page.goto(publication.canonicalUrl); assert.equal(response.status(), 200);
      assert.equal('sha256:' + createHash('sha256').update(await response.body()).digest('hex'), digest);
      assert.deepEqual(await page.evaluate(() => ({ origin: self.origin, native: typeof window.sidefx, node: typeof require })), { origin: 'null', native: 'undefined', node: 'undefined' });
      if (kind === 'topology') {
        await page.locator('#zoom-in').click(); assert.equal(await page.locator('#zoom-label').innerText(), '110%');
        await page.locator('#zoom-fit').click(); assert.equal(await page.locator('#zoom-label').innerText(), '100%');
        await page.locator('#components a').first().click(); await page.locator('#inspector dl').waitFor();
        assert.equal(await page.locator('img.circuit').evaluate(x => x.naturalWidth > 0), true);
      } else await page.getByRole('heading', { name: 'OV3 Conversion Delivery', exact: true }).waitFor();
      results.push({ kind, contentDigest: digest, publicationId: publication.publicationId, exactBytes: true, anonymousReading: true, isolatedInteractions: true });
      await context.close();
    } finally {
      if (publication) {
        const removed = await api('publications/' + publication.publicationId + '/withdraw', { idempotencyKey: randomUUID(), expectedPublicationRevision: publication.publicationRevision });
        assert.equal((await fetch(publication.canonicalUrl)).status, 404);
        console.log(JSON.stringify({ kind, withdrawn: true, receiptId: removed.receiptId }));
      }
    }
  }
  const result = { result: 'PASS', observedAt: new Date().toISOString(), scope: 'actual operational producer outputs, live anonymous content host', results };
  const output = new URL('../../artifacts/ov3-content/producers-public-live/', import.meta.url); await mkdir(output, { recursive: true });
  await writeFile(new URL('result.json', output), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result));
} finally { await browser.close(); }
