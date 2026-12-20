import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { population, keyOf } from './history.mjs';
import { auditAttempts, beginLocal, observed } from './attempt-log.mjs';
import { ids, inspectRepair, revisions } from './repair.mjs';
const dir=new URL('../../docs/verification/gain/',import.meta.url);
const repair=JSON.parse(readFileSync(new URL('repair.json',dir)));
const comparison=JSON.parse(readFileSync(new URL('repair-comparison.json',dir)));
const paired=JSON.parse(readFileSync(new URL('paired.json',dir)));
const data=JSON.parse(gunzipSync(readFileSync(new URL('history/2026-12-20T14-08-24.043Z.json.gz',dir))));
const cap='author-capability';
test('The snapshot binds both authoring runs. Missing requests and attempts are explicit',()=>{
  const runs=data.populations.find(p=>p.grain==='runs' && p.capability===cap);
  assert.equal(data.scope,'mine');
  for(const p of data.populations) {
    if(p.grain!=='runs') { assert.equal(p.unavailable,'RUN_GRAIN_NOT_HELD'); continue; }
    assert.equal(p.total,p.rows.length);
    assert.equal(new Set(p.rows.map(r=>r.key)).size,p.total);
  }
  assert.deepEqual(ids.map(id=>runs.rows.find(r=>r.run===keyOf(id)).state),['failed','completed']);
  assert.deepEqual(repair.events.map(e=>e.run),ids);
  assert.doesNotMatch(JSON.stringify(data),/principalId|probeInput|authorization|sessionId/);
});
test('Every continuation, including failed runs, is required, without accepting duplicate or partial pages',async()=>{
  const page=i=>({grain:'runs',matched:2,rows:[{capability:cap,at:data.frozenAt,key:String(i),run:String(i),state:'failed',message:'private'}],
    continuation:i===1?{key:'next'}:null});
  let n=0;
  const out=await population(async path=>{
    const q=JSON.parse(new URL(path,'https://example.test').searchParams.get('query'));
    assert.equal(q.scope,'mine');
    assert.equal(q.frozenAt,data.frozenAt);
    if(n)assert.equal(q.page.after.key,'next');
    return page(++n);
  },'runs',cap,data.frozenAt);
  assert.equal(out.rows.length,2);
  assert.doesNotMatch(JSON.stringify(out),/private/);
  await assert.rejects(population(async()=>page(1),'runs',cap,data.frozenAt),/Repeated/);
  await assert.rejects(population(async()=>page(2),'runs',cap,data.frozenAt),/Partial/);
});
test('A new revision cannot borrow a check on a different input. Changed store data always reaches the answer.',()=>{
  const [before,after]=revisions(), cache=new Map();
  assert.deepEqual([before,after].map(x=>x.revision),repair.revisions.map(x=>x.commit));
  assert.equal(inspectRepair(before,repair.receipt,cache).outcome.refusal,repair.events[0].failure);
  const result=inspectRepair(after,repair.receipt,cache);
  assert.deepEqual(result.outcome,repair.receipt);
  assert.equal(result.reused,4);
  assert.equal(inspectRepair(after,repair.receipt,cache,true).outcome.refusal,'AUTHORED_READBACK_DIFFERS');
  const change=structuredClone(after);
  change.root.expectedDigest=repair.receipt.digest;
  assert.equal(inspectRepair(change,repair.receipt,cache).reused,0);
  for(const row of repair.rows) {
    const [a,b]=row.attempts;
    assert.equal(a.input,b.input);
    assert.equal(a.observation,repair.events[0].failure);
    assert.equal(b.observation,repair.receipt.status);
  }
});
test('Interrupted local checks leave a start. A failed check and the later retry both survive.',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'sfx-verification-'));
  try {
    assert.equal(auditAttempts(directory).available,false);
    beginLocal('parity','private-name',{directory});
    await assert.rejects(observed('parity','private-name',()=>{throw Error('private')},()=>'',{directory}));
    const stop=beginLocal('parity','private-name',{directory});
    stop('matched',{points:5});
    assert.throws(()=>stop('matched'),/EEXIST/);
    const rows=readdirSync(directory).map(f=>JSON.parse(readFileSync(join(directory,f))));
    assert.equal(rows.length,5);
    assert.equal(new Set(rows.map(r=>r.id)).size,3);
    assert.doesNotMatch(JSON.stringify(rows),/private/);
    assert.deepEqual(auditAttempts(directory),{available:true,invalid:0,
      counts:{parity:{started:3,open:1,failed:1,matched:1}}});
    const matched=rows.find(r=>r.state==='matched');
    writeFileSync(join(directory,matched.id+'.end.json'),JSON.stringify({...matched,subject:keyOf('other')}));
    const report=auditAttempts(directory);
    assert.equal(report.invalid,1);
    assert.equal(report.counts.parity.matched,undefined);
    assert.equal(report.counts.parity.open,1);
  } finally { rmSync(directory,{recursive:true}); }
});

test('The paired workflow retained every round, the same first difference and the entire replacement comparison',()=>{
  const old=JSON.parse(readFileSync(new URL('installed-conversions.json',dir)));
  const newest=JSON.parse(readFileSync(new URL('newest-rules.json',dir)));
  assert.equal(old.rules,paired.rules);
  assert.equal(newest.rules,paired.rules);
  const ids=new Set();
  assert.equal(paired.rows.length,3);
  for (const row of paired.rows) {
    const original=old.documents.find(d=>d.file===row.file);
    const target=newest.documents.find(d=>d.file===row.file);
    assert.deepEqual(row.results.map(r=>r.order).sort(),['ordinary','prior']);
    const witness=original['points-not-agreeing'].find(p=>['refused','differs'].includes(p.class));
    assert.equal(row.witness,JSON.stringify([witness.export,witness.fixture,witness.step]));
    for(const {diagnose,recheck,order} of row.results) {
      assert.equal(diagnose.findings,1);
      if (order==='prior') assert.equal(diagnose.points,1);
      assert.equal(diagnose.revision,original.digest);
      assert.equal(recheck.inputs,original.inputs);
      assert.equal(recheck.points,original.points);
      assert.equal(recheck.candidate,target.candidate);
      assert.equal(recheck.otherDifferences,target['points-not-agreeing'].length);
      assert.equal(recheck.findings,0);
      for (const a of [diagnose,recheck]) {
        assert.equal(a.subject,keyOf(row.file));
        assert.equal(a.original,original.original);
        assert.ok(!ids.has(a.id) && a.ms>0 && Date.parse(a.end)>=Date.parse(a.start));
        ids.add(a.id);
      }
    }
  }
  for (const mode of ['ordinary','prior']) for (const stage of ['diagnose','recheck']) {
    const sum=paired.rows.reduce((sum,r)=>sum+r.results.find(x=>x.order===mode)[stage].ms,0);
    assert.equal(sum,paired.totals[mode][stage]);
  }
});

test('Every repair mode starts cold, checks the changed step and reproduces both historical outcomes',()=>{
  assert.deepEqual(comparison.events,repair.events);
  assert.deepEqual(comparison.receipt,repair.receipt);
  const ids=new Set();
  for (const mode of ['full','selective','ordered']) {
    const sample=comparison.rows.filter(r=>r.mode===mode);
    assert.equal(sample.length,30);
    assert.equal(new Set(sample.map(r=>r.round)).size,30);
    for(const {attempts:[a,b]} of sample) {
      assert.equal(a.input,repair.rows[0].attempts[0].input);
      assert.equal(b.input,a.input);
      assert.equal(a.observation,'AUTHORED_READBACK_DIFFERS');
      assert.equal(b.observation,repair.receipt.status);
      assert.equal(a.evaluated,5);
      assert.equal(b.evaluated,mode==='full'?5:1);
      assert.equal(b.evaluated+b.reused,5);
      ids.add(a.id); ids.add(b.id);
    }
    for(const metric of ['pairMs','recheckMs']) {
      const times=sample.map(({attempts:[a,b]})=>metric==='pairMs'?a.ms+b.ms:b.ms).sort((a,b)=>a-b);
      assert.equal(comparison.medians[mode][metric],(times[14]+times[15])/2);
    }
  }
  assert.equal(ids.size,180);
});
