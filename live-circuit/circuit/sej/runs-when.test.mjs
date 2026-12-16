import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { fixtureRunOf, circuitDocOfSej } from './js/from-sej.js';
import { J } from './js/data.js';
import { fixtureRun } from '../kernel/js/kernel.js';
import { opFits, opLines } from '../workbench/js/draw.js';

test('guarded calls enter only on true, and a skipped child cannot read its request', async () => {
  const literal = value => ({ op: 'literal', value });
  const path = path => ({ op: 'path', path });
  const outcomes = [{ id: 'done', when: literal(true), classification: 'success' }];
  const child = { id:'child', steps:[{ name:'read', expression: literal(42) }], outcomes };
  const run = {name:'branch', runs:child.id, when:path('enabled')};
  const source = {id:'guard', given:[{name:'enabled'}], steps:[run, {name:'result',expression:path('branch')}], outcomes};
  for (const enabled of [false,null,1,true]) {
    const shouldRun = enabled === true;
    const step = {...run};
    if (!shouldRun) Object.defineProperty(step,'expression',{get(){assert.fail('read skipped request')}});
    const s = {...source, steps:[step,source.steps[1]]};
    const world = shouldRun ? {child} : {};
    const f = {given:{enabled},expect:{outcome:'done'}};
    const options = {world,kernel:'node-page', kernels:J.kernels};
    for (const r of [await fixtureRun(s,f,options),fixtureRunOf(s,f,options)]) {
      assert.equal(r.holds,true);
      assert.equal(r.result,shouldRun ? 42 : null);
      assert.equal(Boolean(r.steps[0].skipped), !shouldRun);
      assert.equal(Boolean(r.steps[0].run), shouldRun);
    }
  }
  assert.deepEqual(circuitDocOfSej(source,{derives:J.sej.derives}).operations[0].configuration.when, run.when);
});

test('operation labels wrap at words and report truncation when two lines are insufficient', () => {
  const text = 'Read selected revisions';
  assert.equal(opLines(text,110).length,2);
  assert.equal(opFits(text,110),true);
  assert.equal(opFits(text + ' after activation',110),false);
  assert.equal(opFits('UnbrokenIdentifier',55),false);
});
