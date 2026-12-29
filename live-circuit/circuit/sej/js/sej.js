// @ts-check
/**
 * SEJ evaluated the way the kernels evaluate it, so the guided expression editor previews what a run would answer. A port of the kernels' own
 * evaluator (sej/data/operators.json `sej.evaluator`, scenario-driven-architecture's semantic-transformation-evaluator.mjs, named there by its digest):
 * absence is one value (null), empty collections are false, equality and order hold only for primitives, integer arithmetic is exact in the safe
 * integer range, and a refusal is a result carrying its code. sej/sej.test.mjs runs every vector in sej/data/sej-vectors.json through
 * the kernels' evaluator and this one and requires the same answer, so the two cannot drift. A `call` evaluates a named transformation of the
 * source; `document-select` needs a program's documents, which only a trial run has, so here it refuses as the kernels do without one.
 * Pure: the same in the browser and in Node.
 */
import { sha256 } from './declaration.js';

/** A refusal: an error carrying the neutral code every kernel surfaces. @param {string} code @returns {never} */
function refused(code) {
  const e = /** @type {Error & {code?: string}} */ (new Error(code));
  e.code = code;
  throw e;
}

const isPrimitive = (/** @type {any} */ v) => v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
const isObject = (/** @type {any} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Each path a source writes, split once. @type {Map<any, string[]>} */
const split = new Map();
/** @param {any} path */
const segmentsOf = (path) => { let s = split.get(path); if (!s) split.set(path, s = String(path ?? '').split('.').filter(Boolean)); return s; };
/** @param {any} source @param {string} path */
export const valueAt = (source, path = '') => { let v = source; for (const s of segmentsOf(path)) v = v?.[s]; return v ?? null; };
/** A literal's own copy, so nothing that takes it can change the source. @param {any} v @returns {any} */
const copied = (v) => (v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(copied) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copied(x)])));
/** @param {any} v */
function truthy(v) {
  if (v === null || v === undefined || v === false) return false;
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  if (v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.keys(v).length > 0;
  return true;
}
/** @param {any} v @returns {any} */
const canonicalize = (v) => (Array.isArray(v) ? v.map(canonicalize) : !v || typeof v !== 'object' ? v : Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonicalize(v[k])])));
/** @param {any} v @returns {string} */
const canonicalJson = (v) => (Array.isArray(v) ? `[${v.map(canonicalJson).join(',')}]` : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(',')}}` : JSON.stringify(v));
const MIN = BigInt(Number.MIN_SAFE_INTEGER), MAX = BigInt(Number.MAX_SAFE_INTEGER);
/** @param {any} v */
const intOf = (v) => { if (typeof v !== 'number' || !Number.isFinite(v) || !Number.isInteger(v)) refused('OPERAND_NOT_INTEGER'); if (!Number.isSafeInteger(v)) refused('OPERAND_NOT_SAFE_INTEGER'); return BigInt(v); };
/** @param {bigint} v */
const intResult = (v) => { if (v < MIN || v > MAX) refused('INTEGER_OVERFLOW'); return Number(v); };
/** @param {any} l @param {any} r @param {string} op */
function arithmetic(l, r, op) {
  const a = intOf(l), b = intOf(r);
  if (op === 'add') return intResult(a + b);
  if (op === 'subtract') return intResult(a - b);
  if (op === 'multiply') return intResult(a * b);
  if (b === 0n) refused(op === 'divide' ? 'DIVISION_BY_ZERO' : 'MODULO_BY_ZERO');
  return intResult(op === 'divide' ? a / b : a % b);
}
const PROTO = new Set(['__proto__', 'prototype', 'constructor']);
/** @param {any} carrier @param {any} path @param {any} value */
export function bindPath(carrier, path, value) {
  if (typeof path !== 'string') refused('OPERAND_NOT_TEXT');
  const segs = path.split('.');
  if (path === '' || segs.some((s) => s === '')) refused('PATH_NOT_DECLARED');
  if (segs.some((s) => PROTO.has(s))) refused('PROTOTYPE_SEGMENT_REJECTED');
  const out = structuredClone(carrier);
  let cur = out;
  for (const s of segs.slice(0, -1)) { if (!isObject(cur[s])) cur[s] = {}; cur = cur[s]; }
  cur[segs[segs.length - 1]] = structuredClone(value);
  return out;
}
/** @param {any} text */
function decodeBase64(text) {
  const bin = atob(String(text));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** The directed-graph closure, as the kernels compute it. @param {any} value */
function closure(value) {
  const valid = !!value && typeof value === 'object' && !Array.isArray(value);
  const g = valid ? value : {};
  const nodesIn = Array.isArray(g.nodeIds) ? g.nodeIds : [], edgesIn = Array.isArray(g.edges) ? g.edges : [];
  const rootsIn = Array.isArray(g.rootNodeIds) ? g.rootNodeIds : [], termsIn = Array.isArray(g.terminalNodeIds) ? g.terminalNodeIds : [];
  /** @type {{code: string, subjectId: string}[]} */
  const findings = [];
  const seen = new Set();
  const add = (/** @type {string} */ code, /** @type {string} */ subjectId) => { const k = `${code}\u0000${subjectId}`; if (!seen.has(k)) { seen.add(k); findings.push({ code, subjectId }); } };
  const lex = (/** @type {string} */ a, /** @type {string} */ b) => (a < b ? -1 : a > b ? 1 : 0);
  if (!valid) add('GRAPH_INPUT_INVALID', 'input');
  if (!Array.isArray(g.nodeIds)) add('GRAPH_NODE_IDS_REQUIRED', 'nodeIds');
  if (!Array.isArray(g.edges)) add('GRAPH_EDGES_REQUIRED', 'edges');
  if (!Array.isArray(g.rootNodeIds)) add('GRAPH_ROOT_NODE_IDS_REQUIRED', 'rootNodeIds');
  if (!Array.isArray(g.terminalNodeIds)) add('GRAPH_TERMINAL_NODE_IDS_REQUIRED', 'terminalNodeIds');
  const counts = new Map();
  for (const n of nodesIn) { if (typeof n !== 'string' || !n.length) { add('GRAPH_NODE_ID_INVALID', String(n)); continue; } counts.set(n, (counts.get(n) ?? 0) + 1); }
  for (const [n, c] of counts) if (c > 1) add('GRAPH_NODE_ID_DUPLICATE', n);
  const nodeIds = [...counts.keys()].sort(lex), nodeSet = new Set(nodeIds);
  const edgeCounts = new Map();
  /** @type {{edgeId: string, from: string, to: string}[]} */
  const edges = [];
  for (const e of edgesIn) {
    if (!e || typeof e !== 'object' || Array.isArray(e) || typeof e.edgeId !== 'string' || !e.edgeId.length || typeof e.from !== 'string' || !e.from.length || typeof e.to !== 'string' || !e.to.length) { add('GRAPH_EDGE_INVALID', String(e?.edgeId ?? '')); continue; }
    edgeCounts.set(e.edgeId, (edgeCounts.get(e.edgeId) ?? 0) + 1);
    edges.push({ edgeId: e.edgeId, from: e.from, to: e.to });
  }
  for (const [id, c] of edgeCounts) if (c > 1) add('GRAPH_EDGE_ID_DUPLICATE', id);
  edges.sort((a, b) => lex(a.edgeId, b.edgeId) || lex(a.from, b.from) || lex(a.to, b.to));
  for (const e of edges) { if (!nodeSet.has(e.from)) add('GRAPH_EDGE_SOURCE_UNRESOLVED', e.edgeId); if (!nodeSet.has(e.to)) add('GRAPH_EDGE_TARGET_UNRESOLVED', e.edgeId); }
  const norm = (/** @type {any[]} */ vs, /** @type {string} */ bad, /** @type {string} */ badId) => {
    for (const n of vs) if (typeof n !== 'string' || !n.length) add(badId, String(n));
    const out = [...new Set(vs.filter((n) => typeof n === 'string' && n.length))].sort(lex);
    for (const n of out) if (!nodeSet.has(n)) add(bad, n);
    return out.filter((n) => nodeSet.has(n));
  };
  const rootNodeIds = norm(rootsIn, 'GRAPH_ROOT_NODE_UNRESOLVED', 'GRAPH_ROOT_NODE_ID_INVALID');
  const terminalNodeIds = norm(termsIn, 'GRAPH_TERMINAL_NODE_UNRESOLVED', 'GRAPH_TERMINAL_NODE_ID_INVALID');
  const termSet = new Set(terminalNodeIds);
  findings.sort((a, b) => lex(a.code, b.code) || lex(a.subjectId, b.subjectId));
  if (findings.length) return { disposition: 'REJECTED', nodeIds, edgeIds: [...new Set(edges.map((e) => e.edgeId))].sort(lex), rootNodeIds, terminalNodeIds, reachableNodeIds: [], unreachableNodeIds: nodeIds, traversalNodeIds: [], traversalEdgeIds: [], reachablePairs: [], terminalReachability: [], cycleComponents: [], cycleEdgeIds: [], fixedPointPasses: 0, findings };
  /** @type {Map<string, {edgeId: string, from: string, to: string}[]>} */
  const adj = new Map(nodeIds.map((n) => [n, []]));
  for (const e of edges) /** @type {any[]} */ (adj.get(e.from)).push(e);
  for (const out of adj.values()) out.sort((a, b) => lex(a.to, b.to) || lex(a.edgeId, b.edgeId));
  const from = (/** @type {string} */ start) => {
    const reached = new Set([start]);
    let frontier = [start], passes = 0;
    while (frontier.length) {
      const next = new Set();
      for (const n of frontier.sort(lex)) for (const e of /** @type {any[]} */ (adj.get(n))) if (!reached.has(e.to)) { reached.add(e.to); next.add(e.to); }
      frontier = [...next];
      passes += 1;
    }
    return { reached: [...reached].sort(lex), passes };
  };
  const closures = new Map(nodeIds.map((n) => [n, from(n)]));
  const reach = (/** @type {string} */ n) => /** @type {{reached: string[], passes: number}} */ (closures.get(n));
  const reachablePairs = nodeIds.flatMap((f) => reach(f).reached.map((t) => ({ from: f, to: t })));
  const reachableSet = new Set(rootNodeIds.flatMap((r) => reach(r).reached));
  const reachableNodeIds = [...reachableSet].sort(lex);
  const unreachableNodeIds = nodeIds.filter((n) => !reachableSet.has(n));
  /** @type {string[]} */
  const traversalNodeIds = [];
  /** @type {string[]} */
  const traversalEdgeIds = [];
  const tn = new Set(), te = new Set();
  let frontier = [...rootNodeIds];
  while (frontier.length) {
    const n = /** @type {string} */ (frontier.shift());
    if (tn.has(n)) continue;
    tn.add(n); traversalNodeIds.push(n);
    for (const e of /** @type {any[]} */ (adj.get(n))) { if (!te.has(e.edgeId)) { te.add(e.edgeId); traversalEdgeIds.push(e.edgeId); } if (!tn.has(e.to)) frontier.push(e.to); }
    frontier.sort(lex);
  }
  const terminalReachability = nodeIds.map((n) => ({ nodeId: n, terminalNodeIds: reach(n).reached.filter((r) => termSet.has(r)) }));
  const assigned = new Set();
  /** @type {string[][]} */
  const cycleComponents = [];
  for (const n of nodeIds) {
    if (assigned.has(n)) continue;
    const mutual = nodeIds.filter((c) => reach(n).reached.includes(c) && reach(c).reached.includes(n));
    const self = edges.some((e) => e.from === n && e.to === n);
    if (mutual.length > 1 || self) { for (const m of mutual) assigned.add(m); cycleComponents.push(mutual); }
  }
  cycleComponents.sort((a, b) => lex(a.join('\u0000'), b.join('\u0000')));
  const byNode = new Map(cycleComponents.flatMap((c, i) => c.map((n) => [n, i])));
  const cycleEdgeIds = edges.filter((e) => byNode.has(e.from) && byNode.get(e.from) === byNode.get(e.to)).map((e) => e.edgeId).sort(lex);
  return { disposition: 'CLOSED', nodeIds, edgeIds: edges.map((e) => e.edgeId), rootNodeIds, terminalNodeIds, reachableNodeIds, unreachableNodeIds, traversalNodeIds, traversalEdgeIds, reachablePairs, terminalReachability, cycleComponents, cycleEdgeIds, fixedPointPasses: Math.max(0, ...[...closures.values()].map((c) => c.passes)), findings: [] };
}

/**
 * Operators a design declares beyond the kernels' own, each recorded by that design as a need the kernels meet: none unless a design
 * registers them (declare), so until one does this evaluator answers exactly as the kernels' does, and kernel-read.mjs --check holds it so.
 * @type {Map<string, (x: any, ev: (v: any, next?: any) => any, scope: Record<string, any>) => any>}
 */
const declared = new Map();
/** Register the operators a design declares beyond the kernels' own, by name; one the kernels have is never replaced. @param {Record<string, (x: any, ev: (v: any, next?: any) => any, scope: Record<string, any>) => any>} ops */
export function declare(ops) { for (const [op, f] of Object.entries(ops)) if (!declared.has(op)) declared.set(op, f); }

/**
 * Evaluate an expression in a scope (`input` and whatever the expression binds), with the named transformations a `call` reaches.
 * @param {any} x @param {Record<string, any>} scope @param {Record<string, any>} [named] by id, each with its expression
 * @returns {any}
 */
export function evaluate(x, scope, named = {}) {
  // What it answers is the kernels'; a refusal also names the innermost node it came from, so a harness can say where.
  try { return evaluateNode(x, scope, named); } catch (e) { if (e && typeof e === 'object' && /** @type {any} */ (e).code && !(/** @type {any} */ (e).node)) /** @type {any} */ (e).node = x; throw e; }
}

/** One node, evaluated: the operators as the kernels' evaluator answers them. @param {any} x @param {any} scope @param {Record<string, any>} named @returns {any} */
function evaluateNode(x, scope, named) {
  if (x === null || typeof x !== 'object' || Array.isArray(x)) return x;
  const ev = (/** @type {any} */ v, next = scope) => evaluate(v, next, named);
  const each = (/** @type {any} */ item, /** @type {number} */ i) => ({ ...scope, [x.as]: item, [`${x.as}Index`]: i });
  switch (x.op) {
    case 'document-select': return refused('SEJ_PROGRAM_REQUIRED');
    case 'call': { const t = named[x.target]; if (!t) return refused('SEJ_PROGRAM_REQUIRED'); return evaluate(t.expression, { input: ev(x.value) }, named); }
    case 'refuse': return refused(x.code);
    case 'type': { const v = ev(x.value); return v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v; }
    case 'lookup': {
      let v = ev(x.value);
      const p = ev(x.path);
      if (typeof p !== 'string') refused('OPERAND_NOT_TEXT');
      if (!p) return v;
      for (const part of p.split('.')) { if (!isObject(v) || !Object.hasOwn(v, part)) return null; v = v[part]; }
      return v;
    }
    case 'bind-path': { const carrier = scope[x.from ?? 'input'] ?? null; if (!isObject(carrier)) refused('OPERAND_NOT_OBJECT'); return bindPath(carrier, x.path, ev(x.value)); }
    case 'object-entries': { const v = ev(x.value); if (!isObject(v)) refused('OPERAND_NOT_OBJECT'); return Object.keys(v).sort().map((key) => ({ key, value: v[key] })); }
    case 'object-from-entries': {
      const es = ev(x.value), keys = new Set();
      if (!Array.isArray(es)) refused('OPERAND_NOT_ARRAY');
      for (const e of es) { if (!isObject(e) || typeof e.key !== 'string' || !Object.hasOwn(e, 'value')) refused('OPERAND_NOT_ENTRY'); if (keys.has(e.key)) refused('DUPLICATE_OBJECT_KEY'); keys.add(e.key); }
      return Object.fromEntries(es.map((/** @type {any} */ e) => [e.key, e.value]));
    }
    case 'structural-equals': return canonicalJson(ev(x.left)) === canonicalJson(ev(x.right));
    case 'json-canonical': return canonicalJson(ev(x.value));
    case 'matches': { const v = ev(x.value); if (typeof v !== 'string') refused('OPERAND_NOT_TEXT'); const m = new RegExp(x.pattern, 'u').exec(v); return m !== null && m.index === 0 && m[0].length === v.length; }
    case 'literal': return copied(x.value);
    case 'path': return valueAt(scope[x.from ?? 'input'], x.path);
    case 'object': return Object.fromEntries(Object.entries(x.fields).map(([k, v]) => [k, ev(v) ?? null]));
    case 'array': return x.items.map((/** @type {any} */ i) => ev(i) ?? null);
    case 'merge': { const vs = x.values.map((/** @type {any} */ v) => ev(v)); for (const v of vs) if (v !== null && !isObject(v)) refused('OPERAND_NOT_OBJECT'); return Object.assign({}, ...vs); }
    case 'map': return ev(x.from).map((/** @type {any} */ item, /** @type {number} */ i) => ev(x.value, each(item, i)));
    case 'flat-map': return ev(x.from).flatMap((/** @type {any} */ item, /** @type {number} */ i) => ev(x.value, each(item, i)));
    case 'filter': return ev(x.from).filter((/** @type {any} */ item, /** @type {number} */ i) => truthy(ev(x.where, each(item, i))));
    case 'find': return ev(x.from).find((/** @type {any} */ item) => truthy(ev(x.where, { ...scope, [x.as]: item }))) ?? null;
    case 'some': return ev(x.from).some((/** @type {any} */ item) => truthy(ev(x.where, { ...scope, [x.as]: item })));
    case 'every': return ev(x.from).every((/** @type {any} */ item) => truthy(ev(x.where, { ...scope, [x.as]: item })));
    case 'includes': return ev(x.in).includes(ev(x.value));
    case 'intersects': { const right = new Set(ev(x.right)); return ev(x.left).some((/** @type {any} */ v) => right.has(v)); }
    case 'equals': { const l = ev(x.left), r = ev(x.right); if (!isPrimitive(l) || !isPrimitive(r)) refused('OPERAND_NOT_PRIMITIVE'); return l === r; }
    case 'length': { const v = ev(x.value); if (typeof v !== 'string' && !Array.isArray(v)) refused('OPERAND_NOT_MEASURABLE'); return v.length; }
    case 'greater-than': { const l = ev(x.left), r = ev(x.right); if (!((typeof l === 'number' && typeof r === 'number') || (typeof l === 'string' && typeof r === 'string'))) refused('OPERAND_NOT_ORDERED'); return l > r; }
    case 'add': case 'subtract': case 'multiply': case 'divide': case 'modulo': return arithmetic(ev(x.left), ev(x.right), x.op);
    case 'if': return truthy(ev(x.when)) ? ev(x.then) : ev(x.else);
    case 'unique': { const v = ev(x.value); for (const m of v) if (!isPrimitive(m)) refused('OPERAND_NOT_PRIMITIVE'); return [...new Set(v)]; }
    case 'object-values': { const v = ev(x.value); if (!isObject(v)) refused('OPERAND_NOT_OBJECT'); return Object.keys(v).sort().map((k) => v[k]); }
    case 'join': { const v = ev(x.value); for (const m of v) if (m !== null && m !== undefined && typeof m === 'object') refused('OPERAND_NOT_PRIMITIVE'); return v.join(x.separator ?? ''); }
    case 'format': {
      const values = Object.entries(x.values).map(([k, v]) => { const val = ev(v); if (val === null || val === undefined) return [k, 'null']; if (typeof val === 'boolean') return [k, val ? 'true' : 'false']; if (typeof val === 'number' || typeof val === 'string') return [k, String(val)]; return refused('OPERAND_NOT_PRIMITIVE'); });
      return values.reduce((text, [k, v]) => text.replaceAll(`{${k}}`, v), x.template);
    }
    case 'trim': return String(ev(x.value)).trim();
    case 'lower-case': return String(ev(x.value)).toLowerCase();
    case 'escape-html': return String(ev(x.value)).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
    case 'sha256': return sha256(String(ev(x.value))).slice(7);
    case 'base64-decode-utf8': return decodeBase64(ev(x.value));
    case 'json-stringify': return JSON.stringify(ev(x.value));
    case 'canonicalize': return canonicalize(ev(x.value));
    case 'directed-graph-closure': return closure(ev(x.value));
    case 'parse-json': { const v = ev(x.value); if (v === null || typeof v !== 'string') refused('OPERAND_NOT_PRIMITIVE'); try { return JSON.parse(v); } catch { return refused('VALUE_NOT_PARSABLE'); } }
    case 'try-parse-json': { let v = ev(x.value); if (v === null || v === undefined) return { disposition: 'NOT_PARSED', value: null }; if (x.stripBom === true && typeof v === 'string') v = v.replace(/^﻿/, ''); try { return { disposition: 'PARSED', value: JSON.parse(v) }; } catch { return { disposition: 'NOT_PARSED', value: null }; } }
    case 'let': { let next = { ...scope }; for (const [n, v] of Object.entries(x.bindings)) next = { ...next, [n]: ev(v, next) }; return ev(x.value, next); }
    default: { const d = declared.get(x.op); return d ? d(x, ev, scope) : refused(`MISSING_SDA_PLATFORM_CAPABILITY: transformation operation '${x.op}'`); }
  }
}

/** A guarded invocation is skipped before evaluating its request or resolving a child.
 * @param {any} step @param {any} scope @param {Record<string, any>} [named] */
export function skippedInvocation(step, scope, named = {}) {
  if (step.when === undefined || (!step.provider && !step.runs) || preview(step.when, scope, named).value === true) return null;
  return step.runs ? { name: step.name, kind: 'scenario', scenario: step.runs, skipped: true }
    : { name: step.name, kind: 'call', provider: step.provider, skipped: true, calls: [] };
}

/** Evaluate, answering a value or the code it was refused with. @param {any} x @param {Record<string, any>} scope @param {Record<string, any>} [named] @returns {{value?: any, refused?: string, node?: any}} */
export function preview(x, scope, named = {}) {
  try { return { value: evaluate(x, scope, named) }; } catch (e) { return { refused: /** @type {any} */ (e).code ?? /** @type {Error} */ (e).message, node: /** @type {any} */ (e).node ?? null }; }
}
