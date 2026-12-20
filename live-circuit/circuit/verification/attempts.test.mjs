import test from 'node:test';
import assert from 'node:assert/strict';
import { attemptIndex, beginAttempt, bindAttempts } from './js/attempts.js';
import { started } from '../workbench/js/runs.js';
import { sha256 } from '../sej/js/declaration.js';

const session = {workspace:'https://example.test',who:'engineer',state:'verified'};
function storage() {
  const data = new Map();
  return {get length(){return data.size;}, key:i=>[...data.keys()][i], setItem:(k,v)=>data.set(k,v), getItem:k=>data.get(k)};
}
test('Separate attempts survive replacement, interruption and concurrent writers with no body or filenames',()=>{
  const store=storage(), options={store,session};
  const first=beginAttempt('conversion','sensitive/path',options);
  const next=beginAttempt('conversion','sensitive/path',options);
  first('admitted',{run:'first-run',body:'private'});
  next('failed',{run:'next-run',message:'private'});
  next('written');
  const history=attemptIndex(options);
  assert.equal(history.rows.length,4);
  assert.equal(history.incomplete,false);
  assert.deepEqual(history.rows.map(r=>r.state).sort(),['admitted','failed','started','started']);
  assert.equal(history.rows.find(r=>r.state==='admitted').run,sha256('first-run'));
  assert.doesNotMatch(JSON.stringify(history),/engineer|sensitive|private|first-run|next-run/);
  for(const changed of [{who:'other'},{workspace:'staging'},{state:'signed-out'}])
    assert.deepEqual(attemptIndex({store,session:{...session,...changed}}).rows,[]);
  store.setItem(store.key(0),'broken');
  assert.equal(attemptIndex(options).incomplete,true);
});
test('A refusal before admission, a failed run and a retry have independent references, never a repair verdict',async()=>{
  const store=storage();
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{value:store, configurable:true});
  bindAttempts({session:()=>session});
  try {
    const admission={subject:'author-capability',input:{declaration:{id:'subject',secret:'private'}}};
    const quiet=async()=>{};
    await started(async()=>({status:400,body:null,code:'denied'}),quiet,admission);
    await assert.rejects(started(async()=>{throw Error('offline')},quiet,admission),/offline/);
    const call=async path=>path.endsWith('/runs')?{status:200,body:{runId:'real-id'}}:{status:200,body:{state:'failed'}};
    await started(call,quiet,admission,()=>{},quiet);
    const {rows}=attemptIndex({store,session});
    assert.equal(new Set(rows.map(r=>r.id)).size,3);
    assert.deepEqual(rows.filter(r=>r.step).map(r=>r.state).sort(),['admitted','failed','refused','unconfirmed']);
    assert.doesNotMatch(JSON.stringify(rows),/private|real-id|offline|denied/);
  } finally {
    if (descriptor) Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  }
});
