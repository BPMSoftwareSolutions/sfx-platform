// @ts-check
/**
 * What the one SEJ engine takes a digest with and reads a step and a selection by: SHA-256 over a text's UTF-8 bytes, JSON in canonical form,
 * a step's configuration as it is declared, what selects an outcome as the expression it is, and the expression that maps the answers onto
 * the result (returnOf, the reveal of a circuit's result). The part of the circuit maintenance design's
 * js/declaration.js the engine and its dock read, at the revision the adoption commit names, and their one home in sfx-platform: anything
 * else that needs them imports them from here. Pure: the same in the browser and in Node, with no await.
 */
import { live } from './model.js';

// ------------------------------------------------------------------ digests

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** SHA-256 of a text's UTF-8 bytes, as `sha256:<hex>`: the same in the browser and in Node, with no await. @param {string} text */
export function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const n = ((bytes.length + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(n);
  m.set(bytes);
  m[bytes.length] = 0x80;
  const bits = bytes.length * 8;
  const dv = new DataView(m.buffer);
  dv.setUint32(n - 8, Math.floor(bits / 0x100000000));
  dv.setUint32(n - 4, bits >>> 0);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const r = (/** @type {number} */ x, /** @type {number} */ k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) >>> 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return `sha256:${[...h].map((x) => x.toString(16).padStart(8, '0')).join('')}`;
}

/** JSON with its keys in order at every level, the form a digest is taken over. @param {any} v @returns {string} */
export const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v ?? null));

const lit = (/** @type {any} */ value) => ({ op: 'literal', value });
const at = (/** @type {string} */ from, /** @type {string} */ path) => ({ op: 'path', from, path });

/** The role a composing step composes for, in its circuit. @param {any} E @param {string} cap @param {any} op */
const roleFor = (E, cap, op) => (E.roles ?? []).find((/** @type {any} */ r) => r.capability === cap && live(r) && r.ops.includes(op.name)) ?? null;

/**
 * A step's configuration as it is declared: a composing step's expression (its target, and each field of the request it composes, from an input
 * field, a fixed value or its role's own words), else the step's configuration as it holds it. A step read from the estate holds its opening only.
 * @param {any} E @param {any} D @param {string} cap @param {any} op @returns {any}
 */
export function configurationOf(E, D, cap, op) {
  if (op.compose) {
    const role = roleFor(E, cap, op);
    /** @param {any} v */
    const value = (v) => ('input' in v ? at('input', v.input) : 'declared' in v ? { op: 'declared', digest: v.declared } : 'value' in v ? lit(v.value) : v.role === 'instructions' ? lit(role?.instructions ?? '') : v.role === 'id' ? lit(role?.id ?? '') : at('input', ''));
    const t = op.compose.target;
    return { expression: { op: 'object', fields: { executionTarget: lit(t), executionNamespace: lit(D.authoring.namespace), executionScenario: lit(t), inputType: lit('json'), dispatchRequest: { op: 'object', fields: Object.fromEntries(Object.entries(op.compose.fields ?? {}).map(([k, v]) => [k, value(v)])) } } } };
  }
  if (op.configuration) return op.configuration;
  try { return JSON.parse(op.binding); } catch { return { statement: op.binding }; }
}

/** What selects an outcome, as an expression: one the author wrote, else the step's answer compared with the value. @param {any} w */
export function selectsOf(w) {
  if (w.expression) return w.expression;
  const a = at('input', `${w.step}.${w.path}`), b = lit(w.is);
  if (w.op === 'greater-than') return { op: 'greater-than', left: a, right: b };
  if (w.op === 'less-than') return { op: 'greater-than', left: b, right: a };
  if (w.op === 'not-equals') return { op: 'if', when: { op: 'equals', left: a, right: b }, then: lit(false), else: lit(true) };
  if (w.op === 'includes') return { op: 'includes', in: a, value: b };
  if (w.op === 'matches') return { op: 'matches', value: a, pattern: String(w.is) };
  return { op: 'equals', left: a, right: b };
}

/** The expression that maps the answers onto the result: its status by what selects each outcome, and each member from where it comes. @param {any} c */
export function returnOf(c) {
  const variants = (c.then?.variants ?? []).filter(live).filter((/** @type {any} */ v) => v.when);
  /** @type {any} */
  let status = lit(null);
  for (const v of [...variants].reverse()) status = { op: 'if', when: selectsOf(v.when), then: lit(v.id), else: status };
  const members = (c.then?.members ?? []).filter(live);
  return { op: 'object', fields: { contractId: lit(c.then.contract), status, ...Object.fromEntries(members.map((/** @type {any} */ m) => [m.name, at('input', m.from === 'input' ? m.path ?? m.name : `${m.from}${m.path ? `.${m.path}` : ''}`)])) } };
}
