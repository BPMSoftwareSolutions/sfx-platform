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
  entries: (x, ev) => {
    const v = ev(x.value);
    if (v === null || typeof v !== 'object') refused('OPERAND_NOT_OBJECT');
    return Object.entries(v).map(([key, value]) => ({ key, value }));
  },
  'json-text': (x, ev) => {
    const n = ev(x.indent);
    if (!Number.isInteger(n) || n < 0 || n > 10) refused('OPERAND_NOT_INDENT');
    return JSON.stringify(ev(x.value), null, n) ?? 'null';
  },
};

declare(OPERATORS);
