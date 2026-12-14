// A conversion kept for the next time its file opens: packed for keep-frontend-conversion as the page drew it, and read back from
// read-frontend-conversions whole, only when its bytes are the digest it was kept by and it is the file's own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { packOf, unpackOf, keptWhen } from './js/kept.js';

const doc = { id: 'console-data', path: 'console-data.js', file: 'circuit/console-data.js', run: 'r-1', code: 'export const a = 1;\n',
  digest: 'sha256:0', bytes: 20, kind: 'library', revision: 31, order: ['a'], sources: { a: { id: 'a', steps: [] } }, ports: {}, views: [],
  original: {}, trace: {}, holes: [], callers: {}, unresolved: [], linked: {}, members: [], functions: 1, whole: 1, fixtures: [], examples: [],
  retained: [], review: { runs: { rules: 'r-1' }, key: 'k' } };

test('a conversion is kept gzip-compressed and named by the SHA-256 of what is kept, without what only this page knows', async () => {
  const packed = await packOf({ ...doc, kept: { state: 'kept', at: '2026-12-14T19:05:00Z' }, running: false });
  const bytes = Buffer.from(packed.content, 'base64');
  assert.equal(packed.digest, createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(JSON.parse(gunzipSync(bytes).toString('utf8')), doc);
  assert.deepEqual(await packOf(doc), packed, 'the same conversion is kept by the same name');
});

test('what is read back is the conversion whole, only when its bytes are its digest and it is the file\'s own', async () => {
  const packed = await packOf(doc), kept = { content: packed.content, digest: `sha256:${packed.digest}`, kept: '2026-12-14T19:05:00Z' };
  assert.deepEqual(await unpackOf(kept, 'console-data.js'), doc);
  await assert.rejects(unpackOf({ ...kept, digest: `sha256:${'0'.repeat(64)}` }, 'console-data.js'), /KEPT_DIGEST_MISMATCH/);
  await assert.rejects(unpackOf(kept, 'console-blocks.js'), /KEPT_CONVERSION_INVALID/);
  const other = await packOf({ ...doc, sources: null });
  await assert.rejects(unpackOf({ content: other.content, digest: `sha256:${other.digest}` }, 'console-data.js'), /KEPT_CONVERSION_INVALID/);
});

test('when a conversion was kept is said the same way on every device', () => {
  assert.equal(keptWhen('2026-12-14T19:05:42.123Z'), '2026-12-14 19:05 UTC');
  assert.equal(keptWhen(null), '');
});
