import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import WebSocket from 'ws';
import { az, config as staging, privateFixture } from '../../deploy/staging/common.mjs';
import { config } from './dashboard.mjs';

export function subscribeLive({ token, channel='stream/sidefx-staging/readers', onFrame=()=>{}, timeoutMs=120000 }) {
  const origin='https://'+config.appName+'.azurewebsites.net';
  const socket=new WebSocket(origin.replace('https:','wss:')+'/api/live/ws', { headers:{authorization:'Bearer '+token,origin},handshakeTimeout:15000 });
  let schema, readyResolve, readyReject;
  const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  const timer=setTimeout(()=>{readyReject(new Error('LIVE_SUBSCRIPTION_TIMEOUT'));socket.terminate();},timeoutMs);
  socket.on('error',()=>readyReject(new Error('LIVE_SOCKET_FAILED')));
  socket.on('close',()=>clearTimeout(timer));
  socket.on('open',()=>socket.send(JSON.stringify({id:1,connect:{}})));
  socket.on('message',bytes=>{
    for(const line of bytes.toString().split('\n').filter(Boolean)) {
      const message=JSON.parse(line);
      if(!Object.keys(message).length) {socket.send('{}');continue;}
      if(message.error) {readyReject(new Error('LIVE_PROTOCOL_'+message.id+'_'+message.error.code));socket.close();continue;}
      if(message.id===1 && message.connect) socket.send(JSON.stringify({id:2,subscribe:{channel:'default/'+channel}}));
      if(message.id===2 && message.subscribe) {
        schema=message.subscribe.data?.schema ?? schema;
        readyResolve();
      }
      const frame=message.push?.pub?.data;
      if(!frame) continue;
      schema=frame.schema ?? schema;
      const values=frame.data?.values ?? frame.values;
      if(!schema?.fields || !values) continue;
      const rows=Array.from({length:values[0]?.length ?? 0},(_,i)=>Object.fromEntries(schema.fields.map((field,j)=>[field.name,values[j][i]])));
      onFrame(rows,Date.now());
    }
  });
  return {ready,close:()=>{clearTimeout(timer);socket.close();}};
}

export async function verifyLive() {
  const selection=JSON.parse(fs.readFileSync(new URL('../../deploy/staging/observability.json',import.meta.url)));
  const token=await az(['keyvault','secret','show','--vault-name',staging.keyVault,'--name',selection.liveTokenSecret]);
  const health=await fetch(staging.origin+'/healthz').then(r=>r.json()); assert(health.ready);
  const fixture=await privateFixture();
  const login=await fetch(staging.origin+'/api/circuit/v1/session',{method:'POST',headers:{origin:staging.origin,'content-type':'application/json'},
    body:JSON.stringify({identifier:fixture.identifier,password:fixture.password}),signal:AbortSignal.timeout(145000)});
  assert.equal(login.status,200);await login.body?.cancel();const cookie=login.headers.get('set-cookie')?.split(';')[0];assert(cookie);
  const events=[];let triggerAt=Infinity, resolveObserved, rejectObserved;
  const observed=new Promise((resolve,reject)=>{resolveObserved=resolve;rejectObserved=reject;});
  // Attach rejection handling immediately while authenticated reads are in flight.
  observed.catch(()=>{});
  const subscription=subscribeLive({token:token.value,onFrame:(rows,receivedAt)=>{
    // Only fresh publications reach this callback; the cached subscribe frame
    // is excluded. Compare local receipt time with the local request start,
    // because the staging host and verifier clocks need not be synchronized.
    for(const row of rows) if(row.release===health.release && row.reader==='circuit.capability-details' && receivedAt>=triggerAt) {
      events.push({traceId:row.trace_id,runId:row.run_id,outcome:row.outcome,completedAtServer:row.time,receivedAt,
        millisecondsSinceRequestsStarted:receivedAt-triggerAt});
    }
    if(events.some(e=>e.outcome==='success') && events.some(e=>e.outcome==='error')) resolveObserved();
  }});
  let timer;
  try {
    await subscription.ready;
    triggerAt=Date.now();timer=setTimeout(()=>rejectObserved(new Error('LIVE_STAGING_EVENTS_NOT_RECEIVED')),120000);
    const q=new URLSearchParams(staging.readFixture);
    q.delete('scenarioId');q.delete('basis');
    const success=await fetch(staging.origin+'/api/circuit/v1/capability-details?'+q,{headers:{cookie},signal:AbortSignal.timeout(120000)});
    assert.equal(success.status,200);await success.body?.cancel();
    const refusal=await fetch(staging.origin+'/api/circuit/v1/capability-details?capabilityId=no-such-capability-for-details',{headers:{cookie},signal:AbortSignal.timeout(120000)});
    assert.equal(refusal.status,404);await refusal.body?.cancel();
    await observed;
    const receipt={verifiedAt:new Date().toISOString(),release:health.release,transport:'Grafana Live WebSocket subscription',scheduledQueries:0,
      timing:'Local elapsed time includes API execution and delivery; server timestamps are not subtracted from client timestamps.',events};
    fs.mkdirSync('artifacts/grafana',{recursive:true});fs.writeFileSync('artifacts/grafana/live-verified.json',JSON.stringify(receipt,null,2)+'\n');
    console.log(JSON.stringify(receipt));
  } finally {
    clearTimeout(timer);subscription.close();
    await fetch(staging.origin+'/api/circuit/v1/session/logout',{method:'POST',headers:{cookie,origin:staging.origin,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(30000)});
  }
}
if(process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url) await verifyLive();
