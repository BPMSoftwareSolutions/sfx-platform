// @ts-check
/**
 * The SEJ operators the node-tool profile declares: pure work whose law is the Node runtime's own, computed by that
 * runtime so a tool converted to SEJ and the tool agree on every platform. Registered with the shared engine's
 * evaluator (sej/js/sej.js declare) on import, beside the frontend kernel's. Node only: a page never evaluates them.
 * A refusal carries its code, as the kernels' do. Nothing here reads the process: a path is resolved against the
 * folder the scenario was handed (the environment provider's `cwd`), never the process's own.
 *
 *   node-path  {op, method, args, platform?}   path[method](...args), or path.posix / path.win32 when named
 *   node-url   {op, method, args, caught?}     fileURLToPath, pathToFileURL (an absolute path) and new URL(...).href
 *                                              or one of its parts; caught: new URL(...).href as {value, error}, the
 *                                              error Node throws ({name, message, code}) in place of a refusal
 *   node-hash  {op, algorithm, value, from?, encoding}
 *                                              createHash(algorithm).update(value, from).digest(encoding)
 *   node-format {op, args, line?}             util.format(...args), as console.log writes it (and a newline)
 *   node-bytes {op, value, from?}              Buffer.from(value, from), as base64: a text's bytes
 *   node-buffer {op, method, value, args}     a Buffer's length or toString(encoding), the Buffer given as base64
 *   node-member {op, value, key}              value[key]: an object's own property, a list's item or a text's character
 *   node-text  {op, value, absent?}            String(value): a list joined with commas, an object [object Object];
 *                                              absent, for a value JavaScript holds as undefined, in place of null
 *   node-method {op, method, value, args}     a text's or a list's own pure method (endsWith, split, includes,
 *                                              replace with text arguments, $ patterns and all) as Node answers it
 *   node-assert {op, strict, method, args}    the message node:assert (or node:assert/strict) fails with, else null
 *   node-object {op, method, args}            Object.keys, values, entries, fromEntries or hasOwn, in the order
 *                                              Node keeps an object's keys (SEJ's own object operators sort them)
 *   node-pattern {op, method, value, pattern, flags, with?}
 *                                              a pattern written in place: text.split(pattern), pattern.test(text),
 *                                              text.replace(pattern, with), pattern.exec(text) or text.match(pattern),
 *                                              with its own flags, as Node answers it; a match is its list of texts,
 *                                              a group that took part in nothing is null, and no match is null;
 *                                              pieces: the text cut where text.replace(pattern, callback) calls its
 *                                              callback, [{ matched: false, text }, { matched: true, match, groups,
 *                                              index }, ...], ending with the text after the last match
 *   node-number {op, value, method?}          Number(value), as Node converts it, or Number.isNaN, isFinite, isInteger
 *                                              or isSafeInteger of the value
 *   node-date  {op, method, value}            Date.parse(value); a date (make) held as { $date: time }; or a date's
 *                                              time or ISO text (refused where the date is invalid). A value given is a
 *                                              date the writing made or anything new Date takes
 *   node-stringify {op, value, sorted?, space?}
 *                                              JSON.stringify(value, replacer, space), the replacer (sorted) rebuilding
 *                                              each plain object from its keys sorted
 *   node-sort  {op, value, keys}              the list ordered as list.sort((a, b) => key(a) - key(b)) orders it,
 *                                              keys holding each item's key in place
 *   node-math  {op, method, args}             Math.ceil, floor, round, trunc, max, min, abs, sign, pow, sqrt, log2 or
 *                                              log10, as Node answers it
 *   node-array {op, length}                   Array.from({ length }): that many empty items, length read as Node reads
 *                                              it (whole, never below 0); a list past ten million items is refused
 *   node-zlib  {op, method, base64 | text}    one of node:zlib's synchronous functions, without options, over bytes
 *                                              (base64) or a text's bytes, answered as base64; bytes it cannot read
 *                                              are refused with the code Node gives
 *   node-json  {op, value}                    JSON.parse(value), as {value, error}: what Node parses, or the
 *                                              SyntaxError it throws ({name, message}); never refused
 *   node-map   {op, method, value, args?}     a Map held as its [key, value] entries: from (new Map(value)), get,
 *                                              has, size, keys, values, entries, and set, delete, clear or push (the
 *                                              list under a key given more items), each change answering the entries
 *                                              Node's Map then holds, in its order; a key that is not a primitive
 *                                              (it would be matched by identity) is refused
 *   node-set   {op, method, value, args?}     a Set held as its values, the same way: from, has, size, keys, values,
 *                                              entries, add, delete and clear
 */
import path from 'node:path';
import { createHash, getHashes } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert';
import { format } from 'node:util';
import * as zlib from 'node:zlib';
import { declare } from '../../live-circuit/circuit/sej/js/sej.js';

const COLLECTIONS = {
  Map: new Set(['from', 'get', 'has', 'size', 'keys', 'values', 'entries', 'set', 'delete', 'clear', 'push']),
  Set: new Set(['from', 'has', 'size', 'keys', 'values', 'entries', 'add', 'delete', 'clear']),
};
/** A Map or a Set rebuilt from what it holds, read or changed as Node does. @param {MapConstructor | SetConstructor} Kind @param {any} x @param {(e: any) => any} ev */
function collected(Kind, x, ev) {
  const value = ev(x.value), args = x.args === undefined ? [] : ev(x.args);
  if (!COLLECTIONS[Kind.name].has(x.method) || !Array.isArray(args)) refused('UNKNOWN_COLLECTION_METHOD');
  /** @type {any} */ let c;
  try { c = new Kind(value ?? undefined); } catch { refused(Kind === Map ? 'OPERAND_NOT_MAP' : 'OPERAND_NOT_SET'); }
  // A value has no identity here, as it has in Node: a key or a member must be a primitive, or the collection refuses.
  const primitive = (/** @type {any} */ v) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
  if (![...c.keys()].every(primitive) || (x.method !== 'from' && !['size', 'keys', 'values', 'entries', 'clear'].includes(x.method) && !primitive(args[0])))
    refused('OPERAND_NOT_PRIMITIVE');
  switch (x.method) {
    case 'get': return c.get(args[0]) ?? null;
    case 'has': return c.has(args[0]);
    case 'size': return c.size;
    case 'keys': case 'values': case 'entries': return [...c[x.method]()];
    case 'set': c.set(args[0], args[1]); break;
    case 'add': c.add(args[0]); break;
    case 'delete': c.delete(args[0]); break;
    case 'clear': c.clear(); break;
    case 'push': {
      const list = c.get(args[0]);
      if (!Array.isArray(list)) refused('OPERAND_NOT_LIST');
      c.set(args[0], [...list, ...args.slice(1)]);
      break;
    }
  }
  return [...c];
}

/** A refusal, carrying its code. @param {string} code @returns {never} */
function refused(code) {
  const e = /** @type {Error & {code?: string}} */ (new Error(code));
  e.code = code;
  throw e;
}

const PATH = new Set(['join', 'resolve', 'dirname', 'basename', 'extname', 'relative', 'normalize', 'isAbsolute', 'toNamespacedPath']);
const URL_PARTS = new Set(['href', 'pathname', 'search', 'hash', 'host', 'hostname', 'origin', 'protocol', 'port']);
const HASHES = new Set(getHashes());
const TEXT_METHODS = new Set(['endsWith', 'startsWith', 'includes', 'indexOf', 'lastIndexOf', 'split', 'trim', 'trimStart',
  'trimEnd', 'padStart', 'padEnd', 'toLowerCase', 'toUpperCase', 'repeat', 'at', 'charAt', 'charCodeAt', 'codePointAt', 'normalize',
  'concat', 'replace', 'replaceAll']);
const LIST_METHODS = new Set(['includes', 'indexOf', 'lastIndexOf', 'at', 'join', 'concat', 'flat']);
const ASSERTS = new Set(['equal', 'notEqual', 'strictEqual', 'notStrictEqual', 'deepEqual', 'notDeepEqual', 'deepStrictEqual',
  'notDeepStrictEqual', 'match', 'doesNotMatch', 'ok']);
const ENCODINGS = new Set(['utf8', 'utf-8', 'base64', 'base64url', 'hex', 'latin1', 'binary', 'ascii', 'ucs2', 'utf16le']);
const OBJECT = new Set(['keys', 'values', 'entries', 'fromEntries', 'hasOwn']);
const MATH = new Set(['ceil', 'floor', 'round', 'trunc', 'max', 'min', 'abs', 'sign', 'pow', 'sqrt', 'log2', 'log10']);
const ITEMS = 10_000_000;
const NUMBER_TESTS = new Set(['isNaN', 'isFinite', 'isInteger', 'isSafeInteger']);
/** A date's time: a date the writing made ({ $date: time }, NaN held as null) or any other value as new Date takes it. */
const timeOf = (/** @type {any} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 &&
  Object.hasOwn(v, '$date') ? v.$date ?? NaN : v;
const ZLIB = new Set(['brotliCompressSync', 'brotliDecompressSync', 'gzipSync', 'gunzipSync', 'deflateSync', 'inflateSync',
  'deflateRawSync', 'inflateRawSync', 'unzipSync']);

/** @param {any} list */
const texts = list => {
  if (!Array.isArray(list) || list.some(x => typeof x !== 'string')) refused('OPERAND_NOT_TEXT');
  return /** @type {string[]} */ (list);
};

/** @type {Record<string, (x: any, ev: (v: any, next?: any) => any, scope: Record<string, any>) => any>} */
export const OPERATORS = {
  'node-path': (x, ev) => {
    if (!PATH.has(x.method)) refused('UNKNOWN_PATH_METHOD');
    if (x.method === 'resolve' && (x.args.length === 0)) refused('PATH_NEEDS_FOLDER');
    const args = texts(ev(x.args));
    if (x.method === 'resolve' && !path.isAbsolute(args[0])) refused('PATH_NEEDS_FOLDER');
    const law = x.platform === 'posix' ? path.posix : x.platform === 'win32' ? path.win32 : path;
    return /** @type {any} */ (law)[x.method](...args);
  },
  'node-url': (x, ev) => {
    if (x.caught) {
      // new URL(...) where a try catches what it throws: its href, or the error Node throws, as JSON.parse's is answered.
      if (x.method !== 'href') refused('UNKNOWN_URL_METHOD');
      const given = ev(x.args);
      if (!Array.isArray(given)) refused('OPERAND_NOT_LIST');
      try { return { value: new URL(.../** @type {[any, any?]} */ (given)).href, error: null }; }
      catch (e) {
        const error = /** @type {any} */ (e);
        return { value: null, error: { name: error.name, message: error.message, code: error.code ?? null } };
      }
    }
    const args = texts(ev(x.args));
    try {
      if (x.method === 'fileURLToPath') return fileURLToPath(args[0]);
      if (x.method === 'pathToFileURL') {
        if (!path.isAbsolute(args[0])) refused('PATH_NEEDS_FOLDER');
        return pathToFileURL(args[0]).href;
      }
      if (URL_PARTS.has(x.method)) return /** @type {any} */ (new URL(args[0], args[1]))[x.method];
    } catch (e) {
      refused(/** @type {any} */ (e).code ?? 'ERR_INVALID_URL');
    }
    return refused('UNKNOWN_URL_METHOD');
  },
  'node-hash': (x, ev) => {
    const value = ev(x.value);
    if (typeof value !== 'string') refused('OPERAND_NOT_TEXT');
    if (!HASHES.has(x.algorithm)) refused('UNKNOWN_HASH');
    if (!['hex', 'base64', 'base64url'].includes(x.encoding)) refused('UNKNOWN_ENCODING');
    const from = x.from === undefined || typeof x.from === 'string' ? x.from : ev(x.from);
    if (from !== undefined && !ENCODINGS.has(from)) refused('UNKNOWN_ENCODING');
    return createHash(x.algorithm).update(value, from ?? 'utf8').digest(x.encoding);
  },
  'node-bytes': (x, ev) => {
    const value = ev(x.value);
    if (typeof value !== 'string') refused('OPERAND_NOT_TEXT');
    if (x.from !== undefined && !ENCODINGS.has(x.from)) refused('UNKNOWN_ENCODING');
    return Buffer.from(value, x.from ?? 'utf8').toString('base64');
  },
  'node-buffer': (x, ev) => {
    const value = ev(x.value), args = x.args === undefined ? [] : ev(x.args);
    if (typeof value !== 'string') refused('OPERAND_NOT_TEXT');
    const bytes = Buffer.from(value, 'base64');
    if (x.method === 'length') return bytes.length;
    if (x.method !== 'toString' || (args[0] !== undefined && !ENCODINGS.has(args[0]))) refused('UNKNOWN_BUFFER_METHOD');
    return bytes.toString(args[0] ?? 'utf8');
  },
  'node-zlib': (x, ev) => {
    if (!ZLIB.has(x.method)) refused('UNKNOWN_ZLIB_METHOD');
    const bytes = 'base64' in x, value = ev(bytes ? x.base64 : x.text);
    if (typeof value !== 'string') refused('OPERAND_NOT_TEXT');
    const input = Buffer.from(value, bytes ? 'base64' : 'utf8');
    try { return /** @type {any} */ (zlib)[x.method](input).toString('base64'); }
    catch (e) { return refused(/** @type {any} */ (e).code ?? 'ZLIB_FAILED'); }
  },
  'node-json': (x, ev) => {
    try { return { value: JSON.parse(String(ev(x.value))), error: null }; }
    catch (e) { return { value: null, error: { name: /** @type {Error} */ (e).name, message: /** @type {Error} */ (e).message } }; }
  },
  'node-map': (x, ev) => collected(Map, x, ev),
  'node-set': (x, ev) => collected(Set, x, ev),
  'node-member': (x, ev) => {
    const value = ev(x.value), key = ev(x.key);
    if (value === null || value === undefined) refused('OPERAND_NOT_OBJECT');
    if (typeof value !== 'object' && typeof value !== 'string') return null;
    const own = typeof value === 'string' || Array.isArray(value) ? key in Object(value) && !(typeof key === 'string' && isNaN(Number(key)) && key !== 'length')
      : Object.hasOwn(value, key);
    return own ? value[key] ?? null : null;
  },
  'node-pattern': (x, ev) => {
    const value = ev(x.value);
    if (typeof value !== 'string') refused('OPERAND_NOT_TEXT');
    if (typeof x.pattern !== 'string' || typeof x.flags !== 'string' || !/^[dgimsuy]*$/.test(x.flags)) refused('UNKNOWN_PATTERN');
    let pattern;
    try { pattern = new RegExp(x.pattern, x.flags); } catch { refused('UNKNOWN_PATTERN'); }
    if (x.method === 'split') return value.split(/** @type {RegExp} */ (pattern));
    if (x.method === 'test') return /** @type {RegExp} */ (pattern).test(value);
    if (x.method === 'replace') {
      const by = ev(x.with);
      if (typeof by !== 'string') refused('OPERAND_NOT_TEXT');
      return value.replace(/** @type {RegExp} */ (pattern), by);
    }
    if (x.method === 'pieces') {
      /** @type {object[]} */
      const out = [];
      let last = 0;
      // Node's own replace finds the matches, so the pieces are cut exactly where a callback would be called.
      value.replace(/** @type {RegExp} */ (pattern), (/** @type {any[]} */ ...a) => {
        if (a.at(-1) !== null && typeof a.at(-1) === 'object') a.pop();
        const match = a[0], index = a.at(-2), groups = a.slice(1, -2);
        out.push({ matched: false, text: value.slice(last, index) }, { matched: true, match, groups: groups.map(g => g ?? null), index });
        last = index + match.length;
        return match;
      });
      out.push({ matched: false, text: value.slice(last) });
      return out;
    }
    if (x.method === 'exec' || x.method === 'match') {
      const found = x.method === 'exec' ? /** @type {RegExp} */ (pattern).exec(value) : value.match(/** @type {RegExp} */ (pattern));
      return found ? [...found].map(v => v ?? null) : null;
    }
    return refused('UNKNOWN_PATTERN_METHOD');
  },
  'node-number': (x, ev) => {
    const value = ev(x.value);
    if (x.method === undefined) return Number(value);
    if (!NUMBER_TESTS.has(x.method)) refused('UNKNOWN_NUMBER_METHOD');
    return /** @type {any} */ (Number)[x.method](value);
  },
  'node-date': (x, ev) => {
    const value = ev(x.value);
    if (x.method === 'parse') return Date.parse(/** @type {any} */ (value));
    const date = new Date(timeOf(value));
    if (x.method === 'make') return { $date: date.getTime() };
    if (x.method === 'time') return date.getTime();
    if (x.method === 'iso') {
      if (Number.isNaN(date.getTime())) refused('INVALID_DATE');
      return date.toISOString();
    }
    return refused('UNKNOWN_DATE_METHOD');
  },
  'node-stringify': (x, ev) => {
    const value = ev(x.value), space = x.space === undefined ? undefined : ev(x.space);
    // The replacer a writing names, as Node calls it: each plain object rebuilt from its keys sorted.
    const sorted = (/** @type {string} */ _key, /** @type {any} */ item) => item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item;
    return JSON.stringify(value, x.sorted ? sorted : null, space) ?? null;
  },
  'node-sort': (x, ev) => {
    const value = ev(x.value), keys = ev(x.keys);
    if (!Array.isArray(value) || !Array.isArray(keys) || keys.length !== value.length) refused('OPERAND_NOT_LIST');
    // The comparator (a, b) => key(a) - key(b), each key computed once: Node's own stable sort over the same differences.
    return value.map((item, i) => ({ item, key: keys[i] })).sort((a, b) => a.key - b.key).map(p => p.item);
  },
  'node-text': (x, ev) => {
    const v = ev(x.value);
    return v === null && typeof x.absent === 'string' ? x.absent : String(v);
  },
  'node-format': (x, ev) => {
    const args = ev(x.args);
    if (!Array.isArray(args)) refused('OPERAND_NOT_LIST');
    return format(...args) + (x.line ? '\n' : '');
  },
  'node-method': (x, ev) => {
    const value = ev(x.value), args = ev(x.args);
    const known = typeof value === 'string' ? TEXT_METHODS : Array.isArray(value) ? LIST_METHODS : null;
    if (!known?.has(x.method) || !Array.isArray(args) || args.some(a => typeof a === 'function')) refused('OPERAND_NOT_METHOD');
    return value[x.method](...args);
  },
  'node-assert': (x, ev) => {
    if (!ASSERTS.has(x.method)) refused('UNKNOWN_ASSERTION');
    const args = ev(x.args);
    if (!Array.isArray(args)) refused('OPERAND_NOT_LIST');
    try {
      /** @type {any} */ (x.strict ? assert.strict : assert)[x.method](...args);
      return null;
    } catch (e) {
      if (/** @type {any} */ (e).code !== 'ERR_ASSERTION') throw e;
      return /** @type {Error} */ (e).message;
    }
  },
  'node-math': (x, ev) => {
    if (!MATH.has(x.method)) refused('UNKNOWN_MATH_METHOD');
    const args = ev(x.args);
    if (!Array.isArray(args)) refused('OPERAND_NOT_LIST');
    return /** @type {any} */ (Math)[x.method](...args);
  },
  'node-array': (x, ev) => {
    const n = Math.trunc(Number(ev(x.length))), length = Number.isNaN(n) || n < 0 ? 0 : n;
    if (length > ITEMS) refused('OPERAND_TOO_LONG');
    return Array.from({ length }, () => null);
  },
  'node-object': (x, ev) => {
    if (!OBJECT.has(x.method)) refused('UNKNOWN_OBJECT_METHOD');
    const args = ev(x.args);
    if (!Array.isArray(args) || args[0] === null || args[0] === undefined) refused('OPERAND_NOT_OBJECT');
    try {
      return /** @type {any} */ (Object)[x.method](...args);
    } catch { return refused('OPERAND_NOT_OBJECT'); }
  },
};

declare(OPERATORS);
