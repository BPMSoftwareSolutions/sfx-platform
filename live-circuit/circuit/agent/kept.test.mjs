// A conversion kept for the next time its file opens: packed for keep-sej-conversion as the page drew it, and read back from
// read-sej-conversion whole, only when it is a conversion and the file's own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gunzipSync, gzipSync } from 'node:zlib';
import { packOf, unpackOf, keptWhen } from './js/kept.js';

const doc = { id: 'console-data', path: 'console-data.js', file: 'circuit/console-data.js', run: 'r-1', code: 'export const a = 1;\n',
  digest: 'sha256:0', bytes: 20, kind: 'library', revision: 31, order: ['a'], sources: { a: { id: 'a', steps: [] } }, ports: {}, views: [],
  original: {}, trace: {}, holes: [], callers: {}, unresolved: [], linked: {}, members: [], functions: 1, whole: 1, fixtures: [], examples: [],
  retained: [], review: { runs: { rules: 'r-1' }, key: 'k' } };

test('a conversion is kept gzip-compressed, without what only this page knows', async () => {
  const packed = await packOf({ ...doc, kept: { state: 'kept', at: '2026-12-14T19:05:00Z' }, running: false });
  assert.deepEqual(Object.keys(packed), ['content']);
  assert.deepEqual(JSON.parse(gunzipSync(Buffer.from(packed.content, 'base64')).toString('utf8')), doc);
  assert.deepEqual(await packOf(doc), packed, 'the same conversion is kept as the same bytes');
});

test('what is read back is the conversion whole, only when it is a conversion and the file\'s own', async () => {
  const kept = await packOf(doc);
  assert.deepEqual(await unpackOf(kept, 'console-data.js'), doc);
  await assert.rejects(unpackOf(kept, 'console-blocks.js'), /KEPT_CONVERSION_INVALID/);
  await assert.rejects(unpackOf(await packOf({ ...doc, sources: null }), 'console-data.js'), /KEPT_CONVERSION_INVALID/);
  await assert.rejects(unpackOf({ content: gzipSync(Buffer.from('not json')).toString('base64') }, 'console-data.js'), /KEPT_CONVERSION_INVALID/);
  await assert.rejects(unpackOf({ content: Buffer.from('not gzip').toString('base64') }, 'console-data.js'), /KEPT_CONVERSION_INVALID/);
});

test('when a conversion was kept is said the same way on every device', () => {
  assert.equal(keptWhen('2026-12-14T19:05:42.123Z'), '2026-12-14 19:05 UTC');
  assert.equal(keptWhen(null), '');
});
