import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { promoteCatalog } from './catalog.mjs';
import { readPublishedDesktopCatalog } from '../../live-circuit/circuit/published-desktop-catalog.mjs';
import { createDownloadHandler } from '../../live-circuit/circuit/download-host.mjs';
const previous = JSON.parse(await readFile(new URL('../../live-circuit/circuit/desktop-releases.json', import.meta.url), 'utf8'));
const commit = 'a'.repeat(40);
function publication() {
  const release = structuredClone(previous.releases.find(r => r.version === '0.2.2'));
  release.version = '0.2.999'; release.releaseId = 'desktop-0.2.999-preview'; release.sourceCommit = commit;
  for (const a of release.artifacts) {
    a.artifactId = a.artifactId.replace('0.2.2', '0.2.999');
    a.fileName = a.fileName.replace('0.2.2', '0.2.999');
    a.immutableDownloadUrl = '/download/files/' + a.sha256 + '/' + a.fileName;
  }
  return { schema: 'sidefx.desktop-publication.v2', sourceCommit: commit, release };
}
function storage() {
  let catalog = structuredClone(previous), etag = 'v1';
  return {
    read: async () => ({ catalog: structuredClone(catalog), etag }),
    write: async (next, expected) => { assert.equal(expected, etag, 'CATALOG_CONCURRENT_UPDATE'); catalog = structuredClone(next); etag += '+'; return etag; },
  };
}
test('desktop promotes independently and a failed delivery restores only its catalogue', async () => {
  const store = storage();
  const first = await promoteCatalog(publication(), commit, { ...store, verify: async c => assert.equal(c.automaticPublication.sourceCommit, commit) });
  assert.equal(first.disposition, 'promoted');
  assert.equal((await store.read()).catalog.defaultReleases.preview, 'desktop-0.2.999-preview');
  assert.equal((await promoteCatalog(publication(), commit, { ...store, verify: async () => {} })).disposition, 'already-promoted');
  await assert.rejects(promoteCatalog(publication(), 'b'.repeat(40), { ...store, verify: async () => {} }), /SOURCE_MISMATCH/);
  const changed = publication(); changed.release.releaseNotes = ['Different metadata under the same version'];
  await assert.rejects(promoteCatalog(changed, commit, { ...store, verify: async () => {} }), /PUBLISHED_RELEASE_MISMATCH/);
  const other = storage();
  await assert.rejects(promoteCatalog(publication(), commit, { ...other, verify: async () => { throw new Error('broken download'); } }), /PROMOTION_ROLLED_BACK/);
  assert.deepEqual((await other.read()).catalog, previous);
});
test('failed desktop verification cannot overwrite a newer concurrent catalogue', async () => {
  const store = storage();
  let newer;
  await assert.rejects(promoteCatalog(publication(), commit, { ...store, verify: async () => {
    const current = await store.read();
    newer = { ...current.catalog, concurrentPublication: true };
    await store.write(newer, current.etag);
    throw new Error('verification failed after another promotion');
  } }), /CATALOG_CONCURRENT_UPDATE/);
  assert.deepEqual((await store.read()).catalog, newer);
});
test('catalogue reader validates status, schema and bounded public HTTPS source', async () => {
  const fetchImpl = async () => new Response(JSON.stringify(previous), { headers: { etag: 'version' } });
  assert.deepEqual(await readPublishedDesktopCatalog('https://catalog.invalid/current.json', fetchImpl), { catalog: previous, etag: 'version' });
  await assert.rejects(readPublishedDesktopCatalog('http://catalog.invalid', fetchImpl), /URL_INVALID/);
  await assert.rejects(readPublishedDesktopCatalog('https://catalog.invalid', async () => new Response('', { status: 503 })), /UNAVAILABLE/);
  await assert.rejects(readPublishedDesktopCatalog('https://catalog.invalid', async () => new Response('{}')), /CATALOG_INVALID/);
  await assert.rejects(readPublishedDesktopCatalog('https://catalog.invalid', async () => new Response('x'.repeat(2 * 1024 * 1024 + 1))), /TOO_LARGE/);
});
test('desktop catalogue failure is isolated from the core host and updates need no restart', async t => {
  let current = previous, unavailable = true, reads = 0;
  const handler = createDownloadHandler({ catalogUrl: 'https://catalog.invalid/current.json', fetchCatalog: async () => {
    reads++; if (unavailable) throw new Error('desktop service unavailable');
    return { catalog: current };
  } });
  const server = http.createServer(async (req, res) => {
    if (await handler(req, res, new URL(req.url, 'http://localhost'))) return;
    res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ready":true}');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const origin = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await fetch(origin + '/healthz')).status, 200); assert.equal(reads, 0);
  assert.equal((await fetch(origin + '/api/desktop/releases')).status, 503);
  assert.equal((await fetch(origin + '/healthz')).status, 200);
  unavailable = false;
  assert.deepEqual(await (await fetch(origin + '/api/desktop/releases')).json(), previous);
  current = { ...previous, changedIndependently: true };
  assert.deepEqual(await (await fetch(origin + '/api/desktop/releases')).json(), current);
});


test('deadline bounds even a stuck verifier and rollback does not inherit its cancellation', async () => {
  const store = storage(); let aborted = false;
  await assert.rejects(promoteCatalog(publication(), commit, { ...store, timeoutMs: 20,
    verify: async (_, { signal }) => { signal.addEventListener('abort', () => { aborted = true; }); return new Promise(() => {}); },
  }), /PROMOTION_ROLLED_BACK: DESKTOP_VERIFICATION_DEADLINE_EXCEEDED/);
  assert(aborted); assert.deepEqual((await store.read()).catalog, previous);
});

test('operator cancellation after the write restores only this promotion', async () => {
  const store = storage(), cancellation = new AbortController();
  await assert.rejects(promoteCatalog(publication(), commit, { ...store, signal: cancellation.signal,
    verify: async () => { cancellation.abort(new Error('operator cancellation')); return new Promise(() => {}); },
  }), /PROMOTION_ROLLED_BACK: operator cancellation/);
  assert.deepEqual((await store.read()).catalog, previous);
});


test('failed progress recording cannot prevent ownership-checked rollback', async () => {
  const store = storage();
  await assert.rejects(promoteCatalog(publication(), commit, { ...store,
    verify: async () => { throw new Error('bad delivery'); },
    onProgress: event => { if (event.phase.startsWith('rollback')) throw new Error('diagnostic disk unavailable'); },
  }), /PROMOTION_ROLLED_BACK: bad delivery/);
  assert.deepEqual((await store.read()).catalog, previous);
});
