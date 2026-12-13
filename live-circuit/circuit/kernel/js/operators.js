// @ts-check
/**
 * The SEJ operators the frontend kernel declares beyond the kernels' own and the coding agent's (data/kernel.json `operators`), each answering
 * as JavaScript answers the same work, so a file converted to SEJ and the file agree. Registered with the shared engine's evaluator (sej/js/sej.js
 * declare) on import, beside the coding agent's (text, instants, sorting, folds, fractions), so the pages, the kernel and the
 * tools evaluate them where they evaluate every other operator. Each is held by its vectors (kernel/kernel.test.mjs). A refusal
 * carries its code, as the kernels' do. Pure: the same in the browser and in Node.
 *
 *   import { OPERATORS } from './operators.js';   // registered by importing it; OPERATORS by name, for the check
 *
 *   entries     {op, value}            a member list in the order it was written (an array's by index): Object.entries. The kernels'
 *                                      object-entries sorts its keys, which is canonical but not the order a page shows
 *   json-text   {op, value, indent}    JSON written with an indent, as JSON.stringify(value, null, indent) writes it
 *   locale-sort {op, value, key}       stable ordering of records by a text field in the client's default locale
 */
import { declare } from '../../sej/js/sej.js';
import '../../agent/js/operators.js';

/** A refusal, carrying its code. @param {string} code @returns {never} */
function refused(code) {
  const e = /** @type {Error & {code?: string}} */ (new Error(code));
  e.code = code;
  throw e;
}

/** @type {Record<string, (x: any, ev: (v: any, next?: any) => any, scope: Record<string, any>) => any>} */
export const OPERATORS = {
  // The public representation of a collection is an ordered array of
  // pairs. No mutable native object survives evaluation of an expression.
  'query-pairs': (x, ev) => {
    const value = ev(x.value);
    if (typeof value !== 'string' && (!value || typeof value !== 'object')) refused('OPERAND_NOT_QUERY');
    if (Array.isArray(value) && value.some(p => !Array.isArray(p) || p.length !== 2)) refused('OPERAND_NOT_ENTRY');
    return Array.from(new URLSearchParams(value).entries());
  },
  'query-string': (x, ev) => {
    const pairs = ev(x.value);
    if (!Array.isArray(pairs) || pairs.some(p => !Array.isArray(p) || p.length !== 2)) refused('OPERAND_NOT_ENTRY');
    return new URLSearchParams(pairs).toString();
  },
  'map-pairs': (x, ev) => {
    const pairs = ev(x.value);
    if (!Array.isArray(pairs) || pairs.some(p => !Array.isArray(p) || p.length !== 2 ||
        (p[0] !== null && typeof p[0] === 'object'))) refused('OPERAND_NOT_ENTRY');
    return Array.from(new Map(pairs).entries());
  },
  'member-at': (x, ev) => {
    const obj = ev(x.value), key = ev(x.key);
    if (typeof key !== 'string' && typeof key !== 'number') refused('OPERAND_NOT_KEY');
    return obj != null && Object.hasOwn(obj, key) ? obj[key] : null;
  },
  entries: (x, ev) => {
    const v = ev(x.value);
    if (v === null || typeof v !== 'object') refused('OPERAND_NOT_OBJECT');
    return Object.entries(v).map(([key, value]) => ({ key, value }));
  },
  'locale-sort': (x, ev) => {
    const rows = ev(x.value);
    if (!Array.isArray(rows)) refused('OPERAND_NOT_LIST');
    if (typeof x.key !== 'string' || rows.some(row => !row || !Object.hasOwn(row, x.key) || typeof row[x.key] !== 'string'))
      refused('OPERAND_NOT_TEXT');
    return rows.slice().sort((a, b) => a[x.key].localeCompare(b[x.key]));
  },
  'json-text': (x, ev) => {
    const n = ev(x.indent);
    if (!Number.isInteger(n) || n < 0 || n > 10) refused('OPERAND_NOT_INDENT');
    return JSON.stringify(ev(x.value), null, n) ?? 'null';
  },
};

declare(OPERATORS);
