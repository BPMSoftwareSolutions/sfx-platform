import { createHash } from 'node:crypto';
import { basename } from 'node:path';

// The renderer supplies an immutable selection, never document bytes or a URL.
// Read through the normal session transport again before opening a native save.
export async function saveContentOriginal(selection, { connection, request, choose, write }) {
  const valid = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
  const ref = selection?.sourceReference ?? { kind: 'owned-artifact', artifactId: selection?.artifactId };
  if (!selection || !valid.test(selection.contentRevision ?? '') || !/^sha256:[a-f0-9]{64}$/.test(selection.contentDigest ?? '') ||
      !['owned-artifact', 'retained-digest'].includes(ref.kind) ||
      ref.kind === 'owned-artifact' && !valid.test(ref.artifactId ?? '') ||
      ref.kind === 'retained-digest' && ref.contentDigest !== selection.contentDigest)
    throw new Error('CONTENT_SELECTION_INVALID');
  const initial = connection();
  const route = '/workspace/content/' + (ref.kind === 'retained-digest' ? 'retained/' + encodeURIComponent(ref.contentDigest) : 'artifacts/' + encodeURIComponent(ref.artifactId)) + '/revisions/' + encodeURIComponent(selection.contentRevision) + '/download';
  const response = await request(initial.endpoint + route, { method: 'GET', redirect: 'error', desktopEpoch: initial.epoch,
    headers: { authorization: 'Bearer ' + initial.token, cookie: '__Host-sfx-session=' + initial.token } });
  if (!response.ok) { await response.body?.cancel(); throw new Error('CONTENT_DOWNLOAD_UNAVAILABLE'); }
  const value = await response.json();
  if (value.contractId !== 'content-download.v1' || value.contentDigest !== selection.contentDigest || value.contentRevision !== selection.contentRevision ||
      typeof value.base64 !== 'string' || value.base64.length > 12 * 1024 * 1024 || typeof value.filename !== 'string') throw new Error('CONTENT_REFERENCE_MISMATCH');
  const bytes = Buffer.from(value.base64, 'base64');
  if (bytes.toString('base64') !== value.base64) throw new Error('CONTENT_ENCODING_INVALID');
  if (bytes.length !== value.byteLength || 'sha256:' + createHash('sha256').update(bytes).digest('hex') !== selection.contentDigest) throw new Error('CONTENT_INTEGRITY_FAILURE');
  const sameSession = () => { const current = connection(); if (current.epoch !== initial.epoch || current.endpoint !== initial.endpoint || current.token !== initial.token) throw new Error('SESSION_SCOPE_INVALID'); };
  sameSession();
  const filename = basename(value.filename).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');
  const result = await choose(filename || 'page.html');
  if (result.canceled) return { saved: false, canceled: true };
  sameSession();
  await write(result.filePath, bytes, { mode: 0o600 });
  return { saved: true, contentRevision: value.contentRevision, contentDigest: value.contentDigest };
}
