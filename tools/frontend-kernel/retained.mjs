// Keep large recorded inputs in their existing offline evidence. The browser
// receives only references. The proof tools reproduce the exact JSON values.
import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const digest = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
const mark = '$retainedInput';
/** Resolve retained references against the committed evidence, one archive read per file.
 * A producer needs this too, to check that what it recorded is the evidence it names. */
export function selection() {
  const archives = new Map();
  return ({ file, keys, slice }) => {
    assert.ok(typeof file === 'string' && /^docs\/[a-z0-9-]+\/(?:evidence\/(?:[a-zA-Z0-9_-]+\/)*)?[a-zA-Z0-9_.-]+\.json(?:\.gz)?$/.test(file));
    assert.ok(Array.isArray(keys) && keys.every(k => typeof k === 'string' || Number.isSafeInteger(k)));
    if (!archives.has(file)) {
      const full = path.join(root, file);
      assert.equal(realpathSync(full), full, 'Unexpected evidence location');
      const bytes = readFileSync(full);
      archives.set(file, JSON.parse(file.endsWith('.gz') ? gunzipSync(bytes, { maxOutputLength: 64 << 20 }) : bytes));
    }
    let value = keys.reduce((v, key) => {
      assert.ok(v && typeof v === 'object' && Object.hasOwn(v, key), 'Missing retained input');
      return v[key];
    }, archives.get(file));
    if (slice !== undefined) {
      assert.ok(typeof value === 'string' && Array.isArray(slice) && slice.length === 2 &&
        slice.every(Number.isSafeInteger) && slice[0] >= 0 && slice[0] < slice[1] && slice[1] <= value.length,
        'Invalid retained text range');
      value = value.slice(...slice);
    }
    assert.ok(value && ['string', 'object'].includes(typeof value), 'Expected retained text, record or list');
    return { value, hash: digest(JSON.stringify(value)) };
  };
}

function project(evidence, transform) {
  function walk(value) {
    if (!value || (typeof value !== 'object' && typeof value !== 'string')) return value;
    const target = transform(value);
    if (target !== undefined) return target;
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.map(walk);
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)]));
  }
  return { ...evidence,
    scenario: { ...evidence.scenario, calls: evidence.scenario.calls.map(c => ({ ...c, args: walk(c.args) })) },
    fixtures: evidence.fixtures.map(f => ({ ...f, given: walk(f.given) })),
  };
}

export function bindInputs(evidence, references) {
  if (!references.length) return evidence;
  const select = selection(), byValue = new Map();
  for (const ref of references) {
    const { value, hash } = select(ref);
    byValue.set(JSON.stringify(value), { file: ref.file, keys: ref.keys, ...(ref.slice ? { slice: ref.slice } : {}), hash });
  }
  const used = new Set();
  const bound = project(evidence, value => {
    assert.ok(!Object.hasOwn(value, mark), 'Ambiguous recorded input');
    const ref = byValue.get(JSON.stringify(value));
    if (ref) { used.add(ref.hash); return { [mark]: ref.hash }; }
  });
  assert.equal(used.size, byValue.size, 'Unmatched retained input');
  bound.retained = [...byValue.values()];
  assert.deepEqual(resolveInputs(bound), evidence);
  return bound;
}

export function resolveInputs(evidence) {
  if (!Object.hasOwn(evidence, 'retained')) return evidence;
  const { retained, ...body } = evidence;
  const select = selection(), values = new Map(), used = new Set();
  for (const ref of retained) {
    const { value, hash } = select(ref);
    assert.equal(hash, ref.hash, 'Retained input changed');
    assert.ok(!values.has(hash));
    values.set(hash, value);
  }
  const result = project(body, value => {
    if (!Object.hasOwn(value, mark)) return;
    const key = value[mark];
    assert.ok(Object.keys(value).length === 1 && values.has(key), 'Unknown retained input');
    used.add(key);
    return values.get(key);
  });
  assert.equal(used.size, values.size, 'Unused retained input');
  return result;
}
