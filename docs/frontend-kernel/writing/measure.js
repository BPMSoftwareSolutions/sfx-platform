// The bytes of each attached file, measured before anything reads them: the
// base64 the caller sent, the SHA-256 worked out here and the UTF-8 text.
// Nothing the caller says about a file is taken without this.
globalThis.measured = function measured({ name, path, digest, content }) {
  const refuse = code => { throw Object.assign(Error(code), { refused: code }); };
  if (![name, path, digest, content].every(x => typeof x === 'string') || !/^[A-Za-z0-9+/]+={0,2}$/.test(content) || content.length % 4)
    refuse('INVALID_ATTACHMENT');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const value = new Map([...alphabet].map((c, i) => [c.charCodeAt(0), i]));
  const length = content.length / 4 * 3 - (content.endsWith('==') ? 2 : content.endsWith('=') ? 1 : 0);
  const bytes = new Uint8Array(length);
  for (let i = 0, at = 0; i < content.length; i += 4) {
    const word = [0, 1, 2, 3].reduce((w, k) => w << 6 | (value.get(content.charCodeAt(i + k)) ?? 0), 0);
    for (let k = 16; k >= 0 && at < length; k -= 8) bytes[at++] = word >> k & 255;
  }
  // SHA-256 (FIPS 180-4) over the bytes.
  const primes = [];
  for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
  const part = x => (x - Math.floor(x)) * 4294967296 | 0;
  const K = primes.map(p => part(Math.cbrt(p))), H = primes.slice(0, 8).map(p => part(Math.sqrt(p)));
  const padded = new Uint8Array(Math.ceil((length + 9) / 64) * 64);
  padded.set(bytes); padded[length] = 128;
  const view = new DataView(padded.buffer), turn = (x, n) => x >>> n | x << 32 - n, w = new Int32Array(64);
  view.setUint32(padded.length - 8, Math.floor(length / 536870912)); view.setUint32(padded.length - 4, length << 3);
  for (let at = 0; at < padded.length; at += 64) {
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? view.getInt32(at + i * 4)
      : (turn(w[i - 2], 17) ^ turn(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (turn(w[i - 15], 7) ^ turn(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16] | 0;
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const one = h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0;
      const two = (turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
      [a, b, c, d, e, f, g, h] = [one + two | 0, a, b, c, d + one | 0, e, f, g];
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => { H[i] = H[i] + x | 0; });
  }
  const actual = 'sha256:' + H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  if (actual !== digest) refuse('DIGEST_MISMATCH');
  let escaped = '';
  for (let i = 0; i < length; i++) escaped += bytes[i] < 128 && bytes[i] !== 37 ? String.fromCharCode(bytes[i]) : '%' + bytes[i].toString(16).padStart(2, '0');
  let source;
  try { source = decodeURIComponent(escaped); } catch { refuse('INVALID_ATTACHMENT'); }
  return { file: name, path, source, digest, bytes: length };
};
