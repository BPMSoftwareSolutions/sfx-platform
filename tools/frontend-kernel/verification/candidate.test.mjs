import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savedWriting } from './candidate.mjs';
import { compareCase } from './run-analysis.mjs';

test('a later input annotation does not authorize a different executable or boundary', () => {
  const sources = {s:{id:'s',given:[{name:'x'}],steps:[{name:'return'}],outcomes:[{id:'OK',classification:'success'}]}};
  const ports = {p:{source:'s'}}, entries = {p:{line:1}}, original = {out:{f:'p'}};
  const answer = {file:'f',status:'WRITTEN',authority:{revision:39},reading:{digest:'code'},
    written:{n:39,decision:{finding:null},controller:{bindings:[],entries},app:{ports},original,sources}};
  const doc = structuredClone({file:'f',authority:answer.authority,decision:answer.written.decision,run:'a',
    digest:'code',revision:39,kept:{state:'opened'},entries,original,ports,bindings:[],sources,
    order:['s'],functions:1,whole:1,holes:[],unresolved:[]});
  doc.sources.s.given[0].type = 'object';
  assert.deepEqual(savedWriting(doc,answer,'a').sources,doc.sources);
  for (const alter of [
    d=>d.run='b', d=>d.digest='different', d=>d.entries.p.line++, d=>d.authority.revision++,
    d=>d.sources.s.steps[0].name='changed', d=>d.sources.s.given[0].name='other',
    d=>d.original.out.f='changed', d=>d.bindings.push({local:'other'}), d=>d.unresolved.push('missing')
  ]) {
    const other = structuredClone(doc);
    alter(other);
    assert.throws(()=>savedWriting(other,answer,'a'));
  }
});

test('matching reads and screens do not hide an invalid time or reordered effects', () => {
  const value = {state:{from:NaN},reads:[1,2],markup:'same'};
  const test = {id:'time/invalid',run:side=>side};
  const row = compareCase(test,value,{...value,state:{from:null}});
  assert.equal(row.difference.path,'$.state.from');
  assert.ok(row.sameReads && row.sameMarkup);
  assert.equal(compareCase(test,value,{...value,reads:[2,1]}).difference.path,'$.reads.0');
});
