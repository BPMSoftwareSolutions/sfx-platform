// @ts-check
/**
 * A file's conversion to SEJ, kept for the next time it opens: the document the page drew, gzip-compressed, sent to keep-sej-conversion,
 * and read back from read-sej-conversion only when it is a conversion and the file's own. The bucket keeps it under the caller's
 * principal and the file's path, which the host gives each request; nothing here names a principal.
 *
 *   packOf(doc)            { content }: the base64 of the gzip of the document
 *   unpackOf(kept, path)   the document, or a refusal: KEPT_CONVERSION_INVALID
 *   keptWhen(at)           when it was kept, said the same on every device
 */

/** @param {Uint8Array} bytes @param {CompressionFormat} format @param {boolean} pack */
async function through(bytes, format, pack) {
  const stream = new Blob([/** @type {BlobPart} */ (bytes)]).stream().pipeThrough(pack ? new CompressionStream(format) : new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
/** @param {Uint8Array} bytes */
function base64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** What is kept of a conversion: all the page drew, without what only this page knows of it. @param {any} doc */
export async function packOf(doc) {
  if (doc.repairOf && (doc.lesson?.transition?.beforeRun!==doc.repairOf ||
      doc.lesson.transition.afterRun!==doc.run || doc.lesson.fixtures!==doc.fixtures?.length))
    throw Error('UNVERIFIED_REPAIR');
  const { kept, running, step, files, ...whole } = doc;
  return { content: base64(await through(new TextEncoder().encode(JSON.stringify(whole)), 'gzip', true)) };
}

/** A kept conversion, as read-sej-conversion answers it, read back. @param {{ content: string }} kept @param {string} path */
export async function unpackOf(kept, path) {
  let doc;
  try { doc = JSON.parse(new TextDecoder().decode(await through(Uint8Array.from(atob(kept.content), (c) => c.charCodeAt(0)), 'gzip', false))); }
  catch { throw Error('KEPT_CONVERSION_INVALID'); }
  if (!doc || doc.path !== path || !doc.sources || typeof doc.sources !== 'object' || !Array.isArray(doc.order)) throw Error('KEPT_CONVERSION_INVALID');
  return doc;
}

/** @param {string | null | undefined} at */
export const keptWhen = (at) => (at ? `${at.slice(0, 10)} ${at.slice(11, 16)} UTC` : '');
