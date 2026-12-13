// @ts-check
/**
 * The SEJ operators the node-tool profile declares: pure work whose law is the Node runtime's own, computed by that
 * runtime so a tool converted to SEJ and the tool agree on every platform. Registered with the shared engine's
 * evaluator (sej/js/sej.js declare) on import, beside the frontend kernel's. Node only: a page never evaluates them.
 * A refusal carries its code, as the kernels' do. Nothing here reads the process: a path is resolved against the
 * folder the scenario was handed (the environment provider's `cwd`), never the process's own.
 *
 *   node-path  {op, method, args, platform?}   path[method](...args), or path.posix / path.win32 when named
 *   node-url   {op, method, args}              fileURLToPath, pathToFileURL (an absolute path) and new URL(...).href
 *                                              or one of its parts
 *   node-hash  {op, algorithm, value, from?, encoding}
 *                                              createHash(algorithm).update(value, from).digest(encoding)
 *   node-text  {op, value}                     String(value): a list joined with commas, an object [object Object]
 *   node-object {op, method, args}            Object.keys, values, entries, fromEntries or hasOwn, in the order
 *                                              Node keeps an object's keys (SEJ's own object operators sort them)
 */
import path from 'node:path';
import { createHash, getHashes } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { declare } from '../../live-circuit/circuit/sej/js/sej.js';

/** A refusal, carrying its code. @param {string} code @returns {never} */
function refused(code) {
  const e = /** @type {Error & {code?: string}} */ (new Error(code));
  e.code = code;
  throw e;
}

const PATH = new Set(['join', 'resolve', 'dirname', 'basename', 'extname', 'relative', 'normalize', 'isAbsolute', 'toNamespacedPath']);
const URL_PARTS = new Set(['href', 'pathname', 'search', 'hash', 'host', 'hostname', 'origin', 'protocol', 'port']);
const HASHES = new Set(getHashes());
const OBJECT = new Set(['keys', 'values', 'entries', 'fromEntries', 'hasOwn']);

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
    return createHash(x.algorithm).update(value, x.from === 'base64' ? 'base64' : 'utf8').digest(x.encoding);
  },
  'node-text': (x, ev) => String(ev(x.value)),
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
