import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { once } from 'node:events';
import { createRunDelivery } from './run-delivery.mjs';
import { serveRunApi } from './run-api.mjs';

test('public host selects declared language, records the manifest, pins retries, and retains machine runs after target exit', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-delivery-test-'));
  const admitted = [], runs = new Map(); let declaredLanguage = 'node', reads = 0;
  const kernels = Object.fromEntries(['csharp','node','python'].map((target,i)=>[target,{manifestDigest:'sha256:'+String(i+1).repeat(64),artifactDigest:'sha256:'+String(i+4).repeat(64)}]));
  const api = http.createServer(async (req,res) => {
    const [target,,,runId,operation] = new URL(req.url, 'http://localhost').pathname.split('/').filter(Boolean);
    const send = value => {res.writeHead(200,{'content-type':'application/json','x-sfx-kernel-target':target});res.end(JSON.stringify(value));};
    if(req.method==='POST') {
      let bytes='';for await(const part of req)bytes+=part;
      const submission=JSON.parse(bytes), key=req.headers['idempotency-key'];
      let record=admitted.find(r=>r.target===target&&r.key===key);
      if(!record){record={target,key,runId:'run-'+(admitted.length+1),submission};admitted.push(record);runs.set(record.runId,record);}
      return send({runId:record.runId});
    }
    assert(runs.has(runId));
    if(operation==='events')return send({events:[{eventId:'event-'+runId,cursor:1,payload:{disposition:'completed'}}],nextCursor:1,terminal:true,hasMore:false});
    if(operation==='graph')return send({graphs:[]});
    if(operation==='output')return send({contractId:'fixture-result',value:true});
    send({runId,state:'completed',exitCode:0,output:{available:true}});
  });
  api.listen(0,'127.0.0.1');await once(api,'listening');
  const endpoints=Object.fromEntries(Object.keys(kernels).map(t=>[t,'http://127.0.0.1:'+api.address().port+'/'+t]));
  const read=async(procedure,parameters)=>{
    reads++;
    if(procedure==='analysis.read_capability_providers')return [
      {name:'capability_provider_summary',rows:[{capability_id:parameters.capability_id}]},
      {name:'capability_providers',rows:parameters.capability_id==='native-fixture'?[{provider_id:'fixture-provider',kinds:'OVERLAY'}]:[]}];
    if(procedure==='analysis.read_definition_body')return [{name:'body_summary',rows:[{declared_id:'fixture-provider',object_kind:'PROVIDER',semantic_object_definition_pk:123}]},{name:'body_members',rows:[{member:'providerProfiles',kind:'array'}]}];
    return [{name:'provider_canonical_body',rows:[{provider_id:'fixture-provider',definition_digest:'a'.repeat(64),
      body:JSON.stringify({semantics:{providerProfiles:[{language:declaredLanguage}]}})}]}];
  };
  let delivery=createRunDelivery({directory,endpoints,kernels,release:'test-release',read});
  const token='machine-test-token';
  const host=http.createServer((req,res)=>serveRunApi(req,res,new URL(req.url,'http://localhost'),{endpoint:endpoints.csharp,targets:endpoints,token,deliveries:delivery}));
  host.listen(0,'127.0.0.1');await once(host,'listening');
  const origin='http://127.0.0.1:'+host.address().port;
  const submit=async(subject,key,target='')=>{
    const response=await fetch(origin+target+'/v1/runs',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json','idempotency-key':key},
      body:JSON.stringify({object:'capability',operation:'observe',subject,input:{}})});
    return {status:response.status,body:await response.json()};
  };
  const get=async(runId,suffix='')=>{const response=await fetch(origin+'/v1/runs/'+runId+suffix,{headers:{authorization:'Bearer '+token}});return {status:response.status,body:await response.json()};};
  try {
    const refused=await fetch(origin+'/v1/runs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({object:'capability',operation:'observe',subject:'native-fixture',input:{}})});
    assert.equal(refused.status,401);assert.equal(reads,0);
    const node=await submit('native-fixture','native-1');assert.equal(node.status,200);assert.equal(node.body.delivery.target,'node');
    assert.equal(node.body.delivery.kernelManifestDigest,kernels.node.manifestDigest);
    declaredLanguage='python';
    const retry=await submit('native-fixture','native-1');assert.equal(retry.body.runId,node.body.runId);assert.equal(admitted.length,1);
    const mismatch=await submit('control','native-1');assert.equal(mismatch.status,409);assert.equal(admitted.length,1);
    const python=await submit('native-fixture','native-2');assert.equal(python.body.delivery.target,'python');
    const control=await submit('control','control-1');assert.equal(control.body.delivery.target,'csharp');
    declaredLanguage='go';
    assert.equal((await submit('native-fixture','missing')).status,503);assert.equal(admitted.length,3);
    assert.equal((await submit('native-fixture','wrong','/targets/csharp')).status,503);assert.equal(admitted.length,3);
    await delivery.wait();
    api.closeAllConnections();await new Promise(resolve=>api.close(resolve));
    // A fresh host process uses the saved delivery and native API snapshot.
    delivery=createRunDelivery({directory,endpoints,kernels,release:'new-release',read});
    const state=await get(node.body.runId);assert.equal(state.status,200);assert.equal(state.body.state,'completed');
    assert.equal(state.body.delivery.release,'test-release');
    const provenance=await get(node.body.runId,'/delivery');assert.equal(provenance.body.target,'node');
    assert.equal(provenance.body.kernelManifestDigest,kernels.node.manifestDigest);
    const events=await get(node.body.runId,'/events?after=0&limit=1');assert.equal(events.body.events.length,1);assert.equal(events.body.terminal,true);
    assert.equal((await get(node.body.runId,'/events?after=1')).body.events.length,0);
    assert.deepEqual((await get(node.body.runId,'/output')).body,{contractId:'fixture-result',value:true});
  } finally {
    host.closeAllConnections();api.closeAllConnections();
    await Promise.all([new Promise(r=>host.close(r)),new Promise(r=>api.close(r))]);
    assert.equal(path.dirname(directory),path.resolve(os.tmpdir()));
    fs.rmSync(directory,{recursive:true,force:true});
  }
});
