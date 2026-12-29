// @ts-check
/**
 * JSON Schema the way the kernels judge it: the 44 keywords contract admission accepts, any other keyword
 * failing closed, and `$ref` resolved within a schema or across the schemas a caller passes by file name.
 * Used by the raw editors to check a member before it is saved, and by the checks to find a keyword no kernel admits. Pure; no dependency, the
 * same in the browser and in Node.
 */

const TYPES = /** @type {Record<string, (v: any) => boolean>} */ ({
  object: (v) => !!v && typeof v === 'object' && !Array.isArray(v),
  array: (v) => Array.isArray(v),
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  integer: (v) => Number.isInteger(v),
  boolean: (v) => typeof v === 'boolean',
  null: (v) => v === null,
});

/** Every keyword of a schema, at every depth, that the admitted set does not name: each with where it is. @param {any} s @param {string[]} allowed @param {string} [at] @returns {{at: string, keyword: string}[]} */
export function keywordsOutside(s, allowed, at = '') {
  /** @type {{at: string, keyword: string}[]} */
  const out = [];
  if (!s || typeof s !== 'object' || Array.isArray(s)) return out;
  const ok = new Set(allowed);
  for (const [k, v] of Object.entries(s)) {
    if (!ok.has(k)) { out.push({ at: at || '/', keyword: k }); continue; }
    if (['properties', '$defs'].includes(k) && v && typeof v === 'object') for (const [n, x] of Object.entries(v)) out.push(...keywordsOutside(x, allowed, `${at}/${k}/${n}`));
    else if (['allOf', 'anyOf', 'oneOf'].includes(k) && Array.isArray(v)) v.forEach((x, i) => out.push(...keywordsOutside(x, allowed, `${at}/${k}/${i}`)));
    else if (['items', 'contains', 'additionalProperties', 'not', 'if', 'then', 'else', 'contentSchema'].includes(k) && v && typeof v === 'object') out.push(...keywordsOutside(v, allowed, `${at}/${k}`));
  }
  return out;
}

/** The value at a JSON pointer fragment. @param {any} doc @param {string} frag */
const pointer = (doc, frag) => frag.replace(/^#?\/?/, '').split('/').filter(Boolean).reduce((a, k) => (a == null ? a : a[k.replace(/~1/g, '/').replace(/~0/g, '~')]), doc);

/**
 * Validate a value against a schema. `files` holds the schemas a `$ref` may name by file (the kernel's own, by their file name). Returns every
 * error with where it is, empty when the value holds.
 * @param {any} schema @param {any} value @param {Record<string, any>} [files] @returns {{at: string, message: string}[]}
 */
export function validate(schema, value, files = {}) {
  /** @type {{at: string, message: string}[]} */
  const errors = [];
  /** Run a subschema on its own, its errors apart, resolving local references against the same root. @param {any} s @param {any} v @param {string} at @param {any} root */
  const apart = (s, v, at, root) => { const mark = errors.length; walk(s, v, at, root); return errors.splice(mark); };
  /** @param {any} s @param {any} v @param {string} at @param {any} root */
  const walk = (s, v, at, root) => {
    if (s === true || s == null) return;
    if (s === false) { errors.push({ at, message: 'is not allowed here' }); return; }
    if (s.$ref) {
      const [file, frag] = String(s.$ref).split('#');
      const doc = file ? files[file.split('/').pop() ?? ''] : root;
      const target = doc ? (frag ? pointer(doc, frag) : doc) : undefined;
      if (target === undefined) errors.push({ at, message: `names ${s.$ref}, which no kept schema holds` });
      else walk(target, v, at, doc);
    }
    if (s.type && !(typeof s.type === 'string' ? TYPES[s.type]?.(v) : [].concat(s.type).some((/** @type {string} */ t) => TYPES[t]?.(v)))) { errors.push({ at, message: `is not ${[].concat(s.type).join(' or ')}` }); return; }
    if ('const' in s && s.const !== v && JSON.stringify(s.const) !== JSON.stringify(v)) errors.push({ at, message: `is not ${JSON.stringify(s.const)}` });
    if (s.enum && !s.enum.includes(v) && !s.enum.some((/** @type {any} */ e) => JSON.stringify(e) === JSON.stringify(v))) errors.push({ at, message: `is none of ${s.enum.join(', ')}` });
    if (typeof v === 'string') {
      if (s.minLength != null && v.length < s.minLength) errors.push({ at, message: `is shorter than ${s.minLength}` });
      if (s.maxLength != null && v.length > s.maxLength) errors.push({ at, message: `is longer than ${s.maxLength}` });
      if (s.pattern) { try { if (!new RegExp(s.pattern, 'u').test(v)) errors.push({ at, message: `doesn't match ${s.pattern}` }); } catch { /* a pattern no engine here reads is the kernels' to judge */ } }
    }
    if (typeof v === 'number') {
      if (s.minimum != null && v < s.minimum) errors.push({ at, message: `is below ${s.minimum}` });
      if (s.maximum != null && v > s.maximum) errors.push({ at, message: `is above ${s.maximum}` });
    }
    if (Array.isArray(v)) {
      if (s.minItems != null && v.length < s.minItems) errors.push({ at, message: `has fewer than ${s.minItems} items` });
      if (s.maxItems != null && v.length > s.maxItems) errors.push({ at, message: `has more than ${s.maxItems} items` });
      if (s.uniqueItems && new Set(v.map((x) => JSON.stringify(x))).size !== v.length) errors.push({ at, message: 'holds an item twice' });
      if (s.items && typeof s.items === 'object') v.forEach((x, i) => walk(s.items, x, `${at}/${i}`, root));
      if (s.contains && !v.some((x) => apart(s.contains, x, at, root).length === 0)) errors.push({ at, message: 'contains nothing its contains admits' });
    }
    if (TYPES.object(v)) {
      for (const r of s.required ?? []) if (!(r in v)) errors.push({ at, message: `lacks ${r}` });
      const props = s.properties ?? {};
      for (const [k, x] of Object.entries(v)) {
        if (k in props) walk(props[k], x, `${at}/${k}`, root);
        else if (s.additionalProperties === false) errors.push({ at: `${at}/${k}`, message: 'is not a member it admits' });
        else if (s.additionalProperties && typeof s.additionalProperties === 'object') walk(s.additionalProperties, x, `${at}/${k}`, root);
      }
      const n = s.minProperties != null || s.maxProperties != null ? Object.keys(v).length : 0;
      if (s.minProperties != null && n < s.minProperties) errors.push({ at, message: `has fewer than ${s.minProperties} members` });
      if (s.maxProperties != null && n > s.maxProperties) errors.push({ at, message: `has more than ${s.maxProperties} members` });
    }
    const sub = (/** @type {any} */ x) => apart(x, v, at, root);
    for (const x of s.allOf ?? []) walk(x, v, at, root);
    if (s.anyOf && !s.anyOf.some((/** @type {any} */ x) => sub(x).length === 0)) errors.push({ at, message: 'matches none of its anyOf' });
    if (s.oneOf && s.oneOf.filter((/** @type {any} */ x) => sub(x).length === 0).length !== 1) errors.push({ at, message: 'matches not exactly one of its oneOf' });
    if (s.not && sub(s.not).length === 0) errors.push({ at, message: 'matches what its not refuses' });
    if (s.if) { const ok = sub(s.if).length === 0; if (ok && s.then) walk(s.then, v, at, root); if (!ok && s.else) walk(s.else, v, at, root); }
  };
  walk(schema, value, '', schema);
  return errors;
}
