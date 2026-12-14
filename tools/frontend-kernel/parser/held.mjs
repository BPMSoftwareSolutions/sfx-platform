// The reader's program held apart from the provider that runs it.
//
// A provider's entry stands in the binding every run carries, so what it holds is read by every run. The program is therefore held by the
// step that runs it (its configuration's `program`), and the entry keeps a guard: the program's SHA-256, worked out in the same context the
// program would run in, and compared before anything of it is compiled. Any other text runs nothing, and is answered as a refusal.
//
// A release moves the command from one program to the next, and only an active generation's fixtures move the pointer. So the provider a
// release declares admits both: the program the active generation serves and the one the release publishes. The provider changes first,
// then the command is published and activated, and a rollback to the generation before still reads.
import { createHash } from 'node:crypto';

const literal = (value) => ({ op: 'literal', value }), scope = (path) => ({ op: 'path', from: 'scope', path });
const REFUSED = "({ contractId: 'agent-occurrence.v1', command: 'read-code-into-circuit', status: 'REFUSED', code: 'PROGRAM_NOT_ADMITTED' })";

/** The guard: the program where its digest is one admitted, else a refusal in its place. Only the language's own functions.
 * @param {string | string[]} digests sha256:<hex> @param {string} [refused] the program that stands in its place */
export const guardOf = (digests, refused = REFUSED) => `(() => {
  const text = unescape(encodeURIComponent(String(program))), size = text.length, K = [], H = [];
  for (let n = 2; K.length < 64; n++) { let prime = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; } if (!prime) continue; if (H.length < 8) H.push((Math.sqrt(n) * 4294967296) | 0); K.push((Math.cbrt(n) * 4294967296) | 0); }
  const words = new Uint32Array((((size + 8) >> 6) + 1) * 16), w = new Uint32Array(64);
  for (let i = 0; i < size; i++) words[i >> 2] |= text.charCodeAt(i) << (24 - (i % 4) * 8);
  words[size >> 2] |= 0x80 << (24 - (size % 4) * 8);
  words[words.length - 2] = Math.floor(size / 536870912); words[words.length - 1] = size << 3;
  const turn = (x, n) => (x >>> n) | (x << (32 - n));
  for (let at = 0; at < words.length; at += 16) {
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? words[at + i] : (w[i - 16] + (turn(w[i - 15], 7) ^ turn(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (turn(w[i - 2], 17) ^ turn(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
  }
  return ${JSON.stringify([digests].flat())}.includes('sha256:' + H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('')) ? program : ${JSON.stringify(refused)};
})()`;

/**
 * The provider's declarations with its program taken out of them: the entry and the dependency each with the guard, and the program as it was.
 * The guard admits this program, and each digest in `admit`: the program the active generation serves while a release moves from it.
 * @param {{ entry: any, dependency: any }} built @param {string[]} [admit] @returns {{ entry: any, dependency: any, program: string }}
 */
export function slim({ entry, dependency }, admit = []) {
  const [operation] = entry.operations, [compile, run] = operation.program, program = compile.arguments[0].value;
  const digest = `sha256:${createHash('sha256').update(program).digest('hex')}`;
  const steps = [
    { bind: 'guard', invocation: 'new Script', arguments: [literal(guardOf([...new Set([digest, ...admit])]))] },
    { bind: 'admitted', invocation: 'guard.runInNewContext', arguments: [scope('step'), literal({ timeout: 10000, contextCodeGeneration: { strings: false, wasm: false } })] },
    { ...compile, arguments: [scope('admitted')] },
    run,
  ];
  const parameters = [...operation.parameters, { name: 'step', source: 'configuration', path: '' }];
  return {
    program,
    entry: { ...entry, operations: [{ ...operation, parameters, program: steps }] },
    dependency: { ...dependency, operations: dependency.operations.map((/** @type {any} */ o) => ({ ...o, parameters, programs: { ...o.programs, node: steps } })) },
  };
}
