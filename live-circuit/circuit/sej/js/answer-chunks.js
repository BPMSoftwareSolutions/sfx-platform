// @ts-check
import { sha256 } from './declaration.js';
import W from '../data/inspect.json' with { type: 'json' };

// Each gzip member has its own bounded expansion. No total, answer count
// or answer length limit is used to decide which operations to keep.
const stride = 49152;
const invalid = () => Error(W.corruptEvidence);

/** @param {any} packet @param {AbortSignal} [signal] */
export async function answerWire(packet, signal) {
  const { byteLength, digest, chunks } = packet;
  if (!Array.isArray(chunks) || !Number.isSafeInteger(byteLength) || byteLength < 1 ||
      chunks.length !== Math.ceil(byteLength / stride) || !/^sha256:[0-9a-f]{64}$/.test(digest)) throw invalid();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const text = [];
  for (const [index, chunk] of chunks.entries()) {
    signal?.throwIfAborted();
    if (chunk?.ordinal !== index || typeof chunk.data !== 'string' || chunk.data.length > 2 * stride) throw invalid();
    const encoded = Uint8Array.from(atob(chunk.data), c => c.charCodeAt(0));
    const input = new Blob([encoded]).stream().pipeThrough(new DecompressionStream('gzip'));
    const reader = input.getReader();
    let left = Math.min(stride, byteLength - index * stride);
    try {
      for (;;) {
        signal?.throwIfAborted();
        const { value, done } = await reader.read();
        if (done) break;
        left -= value.byteLength;
        if (left < 0) throw invalid();
        text.push(decoder.decode(value, { stream: true }));
      }
    } finally { await reader.cancel().catch(() => {}); }
    if (left !== 0) throw invalid();
  }
  text.push(decoder.decode());
  const wire = text.join('');
  if (sha256(wire) !== digest) throw invalid();
  return wire;
}
