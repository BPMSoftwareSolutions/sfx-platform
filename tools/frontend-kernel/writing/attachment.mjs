// A file as the app attaches it: its name in the list, its place under /circuit/, its bytes and their digest.
import { createHash } from 'node:crypto';

/** @param {{ name: string, path: string, source: string }} file */
export function attachmentOf({ name, path, source }) {
  const bytes = Buffer.from(source, 'utf8');
  return { name, path, digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'), content: bytes.toString('base64') };
}
