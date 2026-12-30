// @ts-check
/**
 * Which inputs a circuit's outcomes leave unreached, by rule: the coverage verifier's check, the same for every circuit, with no model and
 * no sampling, so the same circuit always gives the same answer.
 *
 * Circuit maintenance's js/coverage.js, taken as sfx-platform's own at the revision the adoption commit names (the resolution design's
 * c48a5514), and the one every IDE of the application uses (docs/scenario-driven-architecture.md, "Every IDE holds the same experience
 * contracts").
 *
 * Each value an outcome's condition reads is a step's answer field, its domain read from the bound port's answer contract, or a field of
 * the circuit's given, its domain read from its own schema. The values tried for each are the ones at its boundaries: a boolean's two, an
 * enum's every member, a constant's one, and for a number its least (and greatest) where the contract bounds it, every number the
 * conditions compare it with, and one either side of each, inside the contract. Every combination is tried on every outcome's condition
 * as the kernel selects an outcome, the first whose condition holds. An input no condition holds for is a gap, named with the value each
 * condition had there. A value whose contract gives no boundary to try is listed as unbounded, never guessed.
 *
 *   coverageOf(src)   { reads: [{ path, values }], tried, gaps: [{ input, conditions: [{ outcome, value }] }], unbounded: [path] }
 *   inputWords(gap)   the gap's input as its paths and values, in the order the conditions read them
 *
 * The research that asked for it, 2026-12-23: "The existing conditions do not cover the complete input domain admitted by their contracts.
 * A deterministic verifier should discover this automatically and present the counterexample to the engineer."
 */
import { preview } from './sej.js';

/** Every path an expression reads, in the order it reads them. @param {any} x @returns {string[]} */
function readsOf(x) {
  const out = /** @type {string[]} */ ([]);
  JSON.stringify(x ?? null, (_, v) => { if (v && v.op === 'path' && typeof v.path === 'string' && !out.includes(v.path)) out.push(v.path); return v; });
  return out;
}
/** Every number an expression compares a path with: a literal on the other side of a comparison. @param {any} x @param {string} path @returns {number[]} */
function comparedWith(x, path) {
  const out = /** @type {number[]} */ ([]);
  JSON.stringify(x ?? null, (_, v) => {
    if (v && v.left && v.right) for (const [a, b] of [[v.left, v.right], [v.right, v.left]])
      if (a?.op === 'path' && a.path === path && b?.op === 'literal' && typeof b.value === 'number' && !out.includes(b.value)) out.push(b.value);
    return v;
  });
  return out;
}
/** A path takes its bounds from the provider, the circuit's final local answer or the given. @param {any} src @param {string} path */
function schemaOf(src, path) {
  const [head, ...rest] = path.split('.');
  const step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === head);
  if (step) {
    const local = step === src.steps.at(-1) && step.expression && !step.provider && !step.runs && !step.statement
      && !step.when && !step.each && !step.carrier;
    let s = local ? src.answer : (src.providers ?? []).find((/** @type {any} */ p) => p.id === step.provider)?.answer;
    for (const k of rest) {
      if (local && (!Array.isArray(s?.required) || !s.required.includes(k))) return null;
      s = s?.properties?.[k] ?? null;
    }
    return s;
  }
  let s = (src.given ?? []).find((/** @type {any} */ g) => g.name === head)?.schema ?? null;
  for (const k of rest) s = s?.properties?.[k] ?? null;
  return s;
}
/** The values at a schema's boundaries, given the numbers the conditions compare it with, or null where the contract bounds nothing to try. @param {any} schema @param {number[]} numbers */
function boundaryOf(schema, numbers) {
  if (!schema) return null;
  if ('const' in schema) return [schema.const];
  if (Array.isArray(schema.enum)) return [...schema.enum];
  if (schema.type === 'boolean') return [false, true];
  if (schema.type === 'integer' || schema.type === 'number') {
    const step = schema.type === 'integer' ? 1 : 0.5;
    const lo = schema.minimum ?? (schema.exclusiveMinimum != null ? schema.exclusiveMinimum + step : null);
    const hi = schema.maximum ?? (schema.exclusiveMaximum != null ? schema.exclusiveMaximum - step : null);
    const tried = [...(lo != null ? [lo] : []), ...(hi != null ? [hi] : []), ...numbers.flatMap((n) => [n - step, n, n + step])];
    const kept = [...new Set(tried)].filter((v) => (lo == null || v >= lo) && (hi == null || v <= hi)).sort((a, b) => a - b);
    return kept.length ? kept : null;
  }
  return null;
}
/** Set a dotted path in a nested object. @param {Record<string, any>} into @param {string} path @param {any} value */
function put(into, path, value) {
  const parts = path.split('.');
  let at = into;
  for (const p of parts.slice(0, -1)) at = at[p] ??= {};
  at[parts.at(-1) ?? path] = value;
}

/** Which inputs the circuit's outcomes leave unreached. @param {any} src a SEJ source with its bound ports */
export function coverageOf(src) {
  const outcomes = (src.outcomes ?? []).filter((/** @type {any} */ o) => o.when);
  // Read in one order, whatever order a condition's members are written in: the same circuit by its digest gets the same answer.
  const paths = [...new Set(outcomes.flatMap((/** @type {any} */ o) => readsOf(o.when)))].sort();
  const reads = paths.map((path) => ({ path, values: boundaryOf(schemaOf(src, path), outcomes.flatMap((/** @type {any} */ o) => comparedWith(o.when, path))) }));
  const bounded = reads.filter((r) => r.values);
  /** @type {Record<string, any>[]} */
  let inputs = [{}];
  for (const r of bounded) inputs = inputs.flatMap((i) => /** @type {any[]} */ (r.values).map((v) => ({ ...i, [r.path]: v })));
  const gaps = [];
  for (const values of bounded.length ? inputs : []) {
    const input = {};
    for (const [p, v] of Object.entries(values)) put(input, p, v);
    const conditions = outcomes.map((/** @type {any} */ o) => ({ outcome: o.id, value: preview(o.when, { input }).value ?? null }));
    if (!conditions.some((c) => c.value === true)) gaps.push({ input: values, conditions });
  }
  return { reads: bounded.map((r) => ({ path: r.path, values: /** @type {any[]} */ (r.values) })), tried: bounded.length ? inputs.length : 0, gaps, unbounded: reads.filter((r) => !r.values).map((r) => r.path) };
}

/** A gap's input in words: each path and its value. @param {{ input: Record<string, any> }} gap */
export const inputWords = (gap) => Object.entries(gap.input).map(([p, v]) => `${p} ${JSON.stringify(v)}`).join(' · ');
