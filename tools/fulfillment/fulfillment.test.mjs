// The fulfillment gate's rules held to their cases (cases.json, contract: contracts/cases.schema.json), and each plan's kept evidence
// held current with its rendering.   node --test tools/fulfillment/fulfillment.test.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, unknown } from '../../live-circuit/circuit/contract-check.js';
import { compute, verify, RULES, SCHEMAS } from './fulfillment.mjs';

const json = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const CASES = json('cases.json'), CS = json('contracts/cases.schema.json');
const L = RULES.levels.map((/** @type {any} */ l) => l.id);
/** A JSON merge patch (RFC 7386). @param {any} target @param {any} patch @returns {any} */
const merge = (target, patch) => patch === undefined ? target : patch === null || typeof patch !== 'object' || Array.isArray(patch) ? patch
  : Object.entries(patch).reduce((out, [k, v]) => { if (v === null) delete out[k]; else out[k] = merge(out[k], v); return out; },
    target && typeof target === 'object' && !Array.isArray(target) ? { ...target } : {});

test('the rules and the cases hold to their contracts', () => {
  for (const s of [SCHEMAS.rules, SCHEMAS.evidence, CS]) assert.deepEqual(unknown(s), []);
  assert.deepEqual(problems(SCHEMAS.rules, RULES), []);
  assert.deepEqual(problems(CS, CASES), []);
  assert.ok(L.includes(RULES.fulfilled));
  for (const s of Object.values(RULES.subjects)) for (const k of /** @type {any} */ (s).injects) assert.ok(RULES.injections[k], k);
});

for (const c of CASES.cases) test(`${c.id}: ${c.says}`, () => {
  const nodes = compute(merge(CASES.base, c.change), merge(RULES, c.rules));
  const got = Object.fromEntries(Object.keys(c.expect).map((id) => [id, !nodes.has(id) ? 'ABSENT' : L[nodes.get(id).level] ?? 'HOLDS']));
  assert.deepEqual(got, c.expect);
});

for (const plan of Object.keys(RULES.plans)) test(`${plan}: the kept evidence is current, and the rendering is the gate's`, () => {
  assert.deepEqual(verify(plan).findings, []);
});
