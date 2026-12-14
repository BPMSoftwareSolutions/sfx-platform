// @ts-check
/**
 * A file's conversion to SEJ, kept for the next time it opens: the document the page drew, gzip-compressed and named by the SHA-256 of
 * the kept bytes for keep-frontend-conversion, and read back from read-frontend-conversions only when its bytes are that digest and it is
 * the file's own. The bucket keeps it under the caller's principal, which the host gives each run and read; nothing here names one.
 *
 *   packOf(doc)            { content, digest }: the base64 of the gzip of the document, and its SHA-256 in hex
 *   unpackOf(kept, path)   the document, or a refusal: KEPT_DIGEST_MISMATCH, KEPT_CONVERSION_INVALID
 *   keptWhen(at)           when it was kept, said the same on every device
 */

/** @param {Uint8Array} bytes @param {CompressionFormat} format @param {boolean} pack */
async function through(bytes, format, pack) {
  const stream = new Blob([/** @type {BlobPart} */ (bytes)]).stream().pipeThrough(pack ? new CompressionStream(format) : new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
/** @param {Uint8Array} bytes */
const hexOf = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', /** @type {BufferSource} */ (bytes)))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** @param {Uint8Array} bytes */
function base64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
/** @param {string} text */
const bytesOf = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** What is kept of a conversion: all the page drew, without what only this page knows of it. @param {any} doc */
export async function packOf(doc) {
  const { kept, running, step, files, ...whole } = doc;
  const bytes = await through(new TextEncoder().encode(JSON.stringify(whole)), 'gzip', true);
  return { content: base64(bytes), digest: await hexOf(bytes) };
}

/** A kept conversion, as read-frontend-conversions answers it, read back. @param {{ content: string, digest: string }} kept @param {string} path */
export async function unpackOf(kept, path) {
  const bytes = bytesOf(kept.content);
  if (`sha256:${await hexOf(bytes)}` !== kept.digest) throw Error('KEPT_DIGEST_MISMATCH');
  let doc;
  try { doc = JSON.parse(new TextDecoder().decode(await through(bytes, 'gzip', false))); } catch { throw Error('KEPT_CONVERSION_INVALID'); }
  if (!doc || doc.path !== path || !doc.sources || typeof doc.sources !== 'object' || !Array.isArray(doc.order)) throw Error('KEPT_CONVERSION_INVALID');
  return doc;
}

/** @param {string | null | undefined} at */
export const keptWhen = (at) => (at ? `${at.slice(0, 10)} ${at.slice(11, 16)} UTC` : '');
