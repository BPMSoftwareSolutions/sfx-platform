// @ts-check
/**
 * The SEJ operators a capability made from code is written in beyond the kernels' own (agent/data/transform.json operators: text, instants,
 * sorting, folds, fractions, and a pinned capability run by reference), each answering as JavaScript answers the same work, so a circuit made
 * from a function and the function agree. The coding agent design's js/operators.js, taken as it stands at its pin: registered with the one
 * SEJ engine's evaluator (sej/js/sej.js declare) on import, so the page's fixture runs and reveals evaluate them as every kernel will once
 * sej-text-time-order is served (the coding agent's request records the need). A refusal carries its code, as the kernels' do. Pure.
 *
 *   import { OPERATORS, reach } from './operators.js';   // registered by importing it; OPERATORS by name, for the check
 *   reach(programs)   the programs the page has read (contracts/program.schema.json), by programId: the capability operator runs them
 *
 * The capability operator runs another capability's own circuit where the expression runs, at the revision it pins: each step's SEJ at that
 * revision, in order, on the value it is handed, and the carry it names from the result. It reaches only a capability with no provider
 * (every step a transformation), so nothing is called that the expression can't run.
 */
import { declare, evaluate } from '../../sej/js/sej.js';

/** The programs the capability operator reaches, by id. @type {Record<string, any>} */
let programs = {};
/** Hand the capability operator the programs it runs, by id. @param {Record<string, any>} all */
export function reach(all) { programs = all ?? {}; }

/** A refusal, carrying its code. @param {string} code @returns {never} */
function refused(code) {
  const e = /** @type {Error & {code?: string}} */ (new Error(code));
  e.code = code;
  throw e;
}
const text = (/** @type {any} */ v) => (typeof v === 'string' ? v : refused('OPERAND_NOT_TEXT'));
const number = (/** @type {any} */ v) => (typeof v === 'number' && Number.isFinite(v) ? v : refused('OPERAND_NOT_NUMBER'));
const primitive = (/** @type {any} */ v) => (v === null || ['string', 'number', 'boolean'].includes(typeof v) ? v : refused('OPERAND_NOT_PRIMITIVE'));
const list = (/** @type {any} */ v) => (Array.isArray(v) ? v : refused('OPERAND_NOT_LIST'));
/** Where a value is not a finite number, nothing. @param {number} v */
const finite = (v) => (Number.isFinite(v) ? v : null);
/** What a condition is, as the kernels judge it: the evaluator's own if. @param {any} when */
const holds = (when) => ({ op: 'if', when, then: { op: 'literal', value: true }, else: { op: 'literal', value: false } });
/** A key's order: nothing below every value, numbers before texts. @param {any} a @param {any} b */
const compare = (a, b) => (a === b ? 0 : a === null ? -1 : b === null ? 1 : typeof a !== typeof b ? (typeof a === 'number' ? -1 : 1) : a < b ? -1 : a > b ? 1 : 0);
/** @param {(a: number, b: number) => number} f @returns {(x: any, ev: any) => any} */
const fraction = (f) => (x, ev) => finite(f(number(ev(x.left)), number(ev(x.right))));

/** Each declared operator, by name: what it answers for a node, its operands evaluated in the node's scope (ev) or with a binding (ev(v, next)). @type {Record<string, (x: any, ev: (v: any, next?: any) => any, scope: Record<string, any>) => any>} */
export const OPERATORS = {
  replace: (x, ev) => {
    const v = text(ev(x.value)), w = text(ev(x.with));
    if (x.pattern !== undefined) return v.replace(new RegExp(text(x.pattern), x.all ? 'gu' : 'u'), () => w);
    const find = text(ev(x.find));
    return x.all ? v.replaceAll(find, () => w) : v.replace(find, () => w);
  },
  slice: (x, ev) => {
    const v = ev(x.value);
    if (typeof v !== 'string' && !Array.isArray(v)) refused('OPERAND_NOT_MEASURABLE');
    return v.slice(number(ev(x.from)), x.to === undefined ? undefined : number(ev(x.to)));
  },
  'to-text': (x, ev) => String(primitive(ev(x.value))),
  'to-number': (x, ev) => finite(Number(primitive(ev(x.value)))),
  'encode-uri-component': (x, ev) => encodeURIComponent(text(ev(x.value))),
  'form-encode': (x, ev) => {
    const v = ev(x.value), without = new Set(x.without === undefined ? [] : list(ev(x.without)));
    if (v === null) return '';
    if (typeof v !== 'object' || Array.isArray(v)) refused('OPERAND_NOT_OBJECT');
    return new URLSearchParams(Object.entries(v).filter(([k]) => !without.has(k)).map(([k, m]) => [k, String(primitive(m))])).toString();
  },
  'matches-all': (x, ev) => [...text(ev(x.value)).matchAll(new RegExp(text(x.pattern), 'gu'))].map((m) => ({ match: m[0], groups: m.slice(1).map((g) => g ?? null) })),
  instant: (x, ev) => {
    const v = ev(x.value);
    if (typeof v !== 'string') return null;
    if (x.digits === undefined) {
      // With a zone: the text before the fraction as Date.parse reads it, and the fraction kept to every digit.
      const m = /^(.*?)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)$/.exec(v);
      return m ? finite(Date.parse(m[1] + m[3]) + Number(`0.${m[2] ?? '0'}`) * 1000) : null;
    }
    // With digits: the fraction kept to that many, a time with no zone read as UTC; any other text as Date.parse reads it.
    if (!v) return null;
    const n = number(x.digits), [, head, part = '', zone] = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)?$/i.exec(v) ?? [];
    return finite(head ? Date.parse(`${head}.${(part + '0'.repeat(n)).slice(0, n)}${zone ?? 'Z'}`) : Date.parse(v));
  },
  sort: (x, ev, sc) => {
    const keyed = list(ev(x.from)).map((item, i) => ({ item, key: primitive(ev(x.by, { ...sc, [x.as]: item, [`${x.as}Index`]: i })) }));
    const sign = x.descending ? -1 : 1;
    return keyed.sort((a, b) => sign * compare(a.key, b.key)).map((k) => k.item);
  },
  fold: (x, ev, sc) => {
    let acc = ev(x.initial);
    list(ev(x.from)).forEach((item, i) => { acc = ev(x.value, { ...sc, [x.as]: item, [`${x.as}Index`]: i, [x.into]: acc }); });
    return acc;
  },
  iterate: (x, ev, sc) => {
    let v = ev(x.initial);
    while (ev(holds(x.while), { ...sc, [x.as]: v })) v = ev(x.value, { ...sc, [x.as]: v });
    return v;
  },
  'fraction-add': fraction((a, b) => a + b),
  'fraction-subtract': fraction((a, b) => a - b),
  'fraction-multiply': fraction((a, b) => a * b),
  'fraction-divide': (x, ev) => { const r = number(ev(x.right)); if (r === 0) refused('DIVISION_BY_ZERO'); return finite(number(ev(x.left)) / r); },
  fixed: (x, ev) => number(ev(x.value)).toFixed(number(ev(x.digits))),
  max: fraction((a, b) => Math.max(a, b)),
  capability: (x, ev) => {
    const P = programs[x.id], rev = P?.revisions.find((/** @type {any} */ r) => r.n === x.revision);
    if (!rev) refused('CAPABILITY_NOT_REACHED');
    const sc = P.specification.scenarios[0], input = ev(x.value);
    if (input === null || typeof input !== 'object' || Array.isArray(input)) refused('OPERAND_NOT_OBJECT');
    /** @type {Record<string, any>} */
    const state = { ...input };
    for (const st of sc.event.steps) {
      if (st.kind !== 'transform') refused('CAPABILITY_HAS_A_PROVIDER');
      state[st.name] = evaluate(rev.sej[st.name], { input: state });
    }
    const c = sc.then.carries.find((/** @type {any} */ y) => y.name === x.carry);
    if (!c) refused('CARRY_NOT_DECLARED');
    return String(c.path).split('.').filter(Boolean).reduce((v, k) => (v && typeof v === 'object' ? v[k] ?? null : null), state[c.from] ?? null);
  },
};

declare(OPERATORS);
