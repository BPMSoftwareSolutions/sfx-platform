import assert from 'node:assert/strict';
import { test } from 'node:test';
import { difference, coverageOf, verdict, screen } from './comparison.mjs';

test('a JSON round trip would hide differences in values, missing fields and array holes', () => {
  for (const [a,b] of [[NaN,null],[-0,0],[Infinity,null],[{v:undefined},{}],[[undefined],Array(1)]]) {
    assert.equal(JSON.stringify(a),JSON.stringify(b));
    assert.ok(difference(a,b));
  }
  assert.deepEqual(difference({time:{from:NaN}},{time:{from:null}}),
    { path:'$.time.from', original:'NaN', candidate:'null' });
  assert.equal(difference(NaN,NaN),null);
});

test('identity, ordered requests and Map contents are observable', () => {
  const x={a:1}, y={a:1};
  assert.ok(difference([x,x],[x,y]));
  assert.ok(difference([x,y],[x,x]));
  assert.ok(difference({send:['one','two']},{send:['two','one']}));
  assert.ok(difference(new Map([[1,false]]),new Map([[1,true]])));
  assert.ok(difference(new Set([1,2]),new Set([2,1])));
  const cyclic={}; cyclic.self=cyclic;
  assert.equal(difference(cyclic,structuredClone(cyclic)),null);
  assert.throws(()=>difference(new Error('a'),new Error('b')),/unsupported/i);
});

test('exclude only the renderer serial, retain target and action', () => {
  const html='<button data-sej-fixtures="14" data-sej-target="x" data-cmd="a">';
  assert.equal(screen(html),screen(html.replace('14','21')));
  for(const change of ['target','cmd','14x']) assert.notEqual(screen(html),screen(html.replace(change==='14x'?'14':change,'changed')));
});

test('missing evidence and differences cannot be counted as a verified match', () => {
  const src={id:'x',steps:[{name:'call',when:{}}],outcomes:[{id:'RETURNED'}]};
  const audit=coverageOf({sources:{x:src},app:{ports:{p:{source:'x'}}},trace:{x:[{at:'call',line:7}]}});
  assert.equal(verdict([],[],audit.report()),'INCOMPLETE');
  audit.observe('p',{steps:[{name:'call',skipped:true}],outcome:'RETURNED'});
  assert.equal(audit.report().gaps[0].line,7);
  assert.equal(verdict(['one'],[{id:'one'}],audit.report()),'INCOMPLETE');
  audit.observe('p',{steps:[{name:'call'}],outcome:'RETURNED'});
  assert.equal(verdict(['one'],[{id:'one'}],audit.report()),'MATCHED');
  assert.equal(verdict(['one','two'],[{id:'one'}],audit.report()),'INCOMPLETE');
  assert.equal(verdict(['one'],[{id:'one'},{id:'one'}],audit.report()),'INCOMPLETE');
  assert.equal(verdict(['one'],[{id:'one',difference:{path:'$'}}],audit.report()),'DIFFERENT');
  assert.equal(verdict(['one'],[{id:'one',unavailable:true}],audit.report()),'INCOMPLETE');
  assert.throws(()=>audit.observe('p',{steps:[],outcome:'RETURNED'}));
});
