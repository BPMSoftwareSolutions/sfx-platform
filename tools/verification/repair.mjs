// Replay the published authoring defect at the read-back boundary. No run, SQL or publication.
// Both sides evaluate the actual transformation expressions. Only the store's returned data is a fixture.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { evaluate } from '../../live-circuit/circuit/sej/js/sej.js';
import { canonical } from '../../live-circuit/circuit/sej/js/declaration.js';
import { staging, keyOf } from './history.mjs';
import { beginLocal } from './attempt-log.mjs';

export const ids = ['0c3b0ea7-cf38-56fa-a16d-e83a3b531570','5a68e763-a1d0-5474-9bc2-c56779694dac'];
const file = 'live-circuit/circuit/api-catalogue/data/consumers/coding-agent.json';
const pin = value => keyOf(canonical(value));
const engine = createHash('sha256').update(readFileSync(new URL('../../live-circuit/circuit/sej/js/sej.js',import.meta.url))).digest('hex');
export function revisions() {
  return ['b3e4af1c8894d5c0e73c286da8d4516a3500317d','b95b0e56017548707fe5d81136a9505d9e5ed23c'].map(commit=>{
    const revision = execFileSync('git',['rev-parse',commit],{encoding:'utf8'}).trim();
    const makes = JSON.parse(execFileSync('git',['show',revision+':'+file],{maxBuffer:8000000})).makes;
    const {sej,...declaration} = makes.find(m=>m.id==='sql-database-writer').declaration;
    const {ports} = makes.find(m=>m.id==='author-capability').declarationForm;
    assert.deepEqual(ports.map(p=>p.name),['compile','compose','digest','complete','store','answer']);
    return {revision, ports, root:{declaration,expectedDigest:null}};
  });
}

// Only the deterministic prefix may be reused. The key covers its whole input and every declaration it reads.
// The invocation and the answer always receive a fresh check. No stored provider result enters the cache.
export function inspectRepair(subject, receipt, cache = null, corrupt = false, mode = 'ordered') {
  const {ports, root} = subject;
  const prefix = ports.slice(0,4);
  assert.ok(prefix.every(p=>p.platform==='sda-authority-transformation-port.v1'));
  // These are plain JSON from the declarations. Compare the actual serialized bytes in this process.
  // A different key order conservatively reruns the prefix. Persisted revision pins still use canonical JSON.
  const key = cache && (mode === 'selective' ? pin([engine,root,prefix]) : JSON.stringify([engine,root,prefix]));
  const reused = !!cache?.has(key);
  let input = root;
  if (reused) input = cache.get(key);
  else {
    for (const p of prefix) input = evaluate(p.configuration.expression,{input,root});
    if (cache) cache.set(key,input);
  }
  assert.equal(input.executionTarget,'sql-database-reader');
  assert.equal(ports[4].platform,'generic-capability-invocation.v1');
  const {document,digest,capabilityId} = input.dispatchRequest.input;
  assert.equal(capabilityId,receipt.capabilityId);
  assert.equal(digest,receipt.digest);
  assert.equal(keyOf(document),receipt.digest);
  const value = JSON.stringify({status:receipt.status,digest,follows:receipt.follows,stored:corrupt ? document+' ' : document});
  const envelope = {executionTarget:input.executionTarget,disposition:'SUCCESS',result:{value}};
  let outcome;
  try { outcome = evaluate(ports[5].configuration.expression,{input:envelope,root}); }
  catch (error) { if (error.code!=='AUTHORED_READBACK_DIFFERS') throw error; outcome={refusal:error.code}; }
  return {outcome, input:pin(envelope), evaluated:reused ? 1 : 5, reused:reused ? 4 : 0};
}

export async function readBack(read) {
  const events = [];
  for (const [i,id] of ids.entries()) {
    const {run} = await read('/workspace/runs/'+id);
    assert.equal(run.runId,id);
    assert.equal(run.capability.subject,'author-capability');
    assert.equal(run.state,i ? 'completed' : 'failed');
    if (!i) assert.match(run.failure.message,/AUTHORED_READBACK_DIFFERS/);
    events.push({run:id,start:run.startedAt,end:run.endedAt,state:run.state,
      failure:i ? null : 'AUTHORED_READBACK_DIFFERS'});
  }
  const {output} = await read('/workspace/runs/'+ids[1]+'/output');
  const receipt = {contractId:'author-capability-result.v1',status:'UNCHANGED',capabilityId:'sql-database-writer',
    digest:'sha256:9556e15a236e851f2fb9d7e59a23995a575c86b76831665c9495e34b9a4843e4',follows:null,missing:[]};
  assert.deepEqual(output,receipt);
  return {events,receipt};
}

const median = ns => { const a=ns.slice().sort((a,b)=>a-b); return (a[Math.floor((a.length-1)/2)] + a[Math.floor(a.length/2)])/2; };
export function benchmark(receipt, pair = revisions(), rounds = 30) {
  assert.equal(pin(pair[0].root),pin(pair[1].root));
  assert.deepEqual(pair[0].ports.slice(0,5),pair[1].ports.slice(0,5));
  assert.notDeepEqual(pair[0].ports[5],pair[1].ports[5]);
  const rows = [];
  const modes = ['full','selective','ordered'];
  for (let i=0;i<rounds;i++) for (const mode of modes.slice(i%3).concat(modes.slice(0,i%3))) {
    const cache = mode==='full' ? null : new Map();
    const attempts = pair.map((subject,j)=>{
      const finish = beginLocal('repair','author-capability',{original:pin(subject.root),revision:pin(subject.ports)});
      const start = performance.now();
      let result, ms;
      try {
        result = inspectRepair(subject,receipt,cache,false,mode);
        ms = Math.round((performance.now()-start)*1000)/1000;
        if (!j) assert.deepEqual(result.outcome,{refusal:'AUTHORED_READBACK_DIFFERS'});
        else assert.deepEqual(result.outcome,receipt);
      } catch (e) { finish('failed'); throw e; }
      const {id,start:at,end} = finish(j ? 'checked' : 'different',{inputs:result.input,points:1});
      return {id,at,end,ms,input:result.input,evaluated:result.evaluated,reused:result.reused,
        observation:result.outcome.refusal ?? result.outcome.status };
    });
    assert.equal(attempts[0].input,attempts[1].input);
    rows.push({round:i+1,mode,attempts});
  }
  const medians = Object.fromEntries(modes.map(mode=>{
    const samples = rows.filter(r=>r.mode===mode).map(r=>r.attempts);
    return [mode,{pairMs:median(samples.map(([a,b])=>a.ms+b.ms)), recheckMs:median(samples.map(([,b])=>b.ms))}];
  }));
  return {revisions:pair.map(s=>({commit:s.revision,ports:pin(s.ports)})), engine, rows, medians};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const live = await readBack(staging());
  const report = { scope:'One catalogue repair, local transformation checks with reconstructed store data. No live repair or admission saving.',
    environment:{node:process.version,platform:process.platform,arch:process.arch}, source:'api-staging.sidefx.io',
    ...live, ...benchmark(live.receipt) };
  console.log(report.medians);
  if (process.argv.includes('--keep')) writeFileSync(new URL('../../docs/verification/gain/repair-comparison.json',import.meta.url),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
