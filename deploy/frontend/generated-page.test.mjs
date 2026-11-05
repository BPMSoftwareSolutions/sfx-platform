import test from 'node:test';
import assert from 'node:assert/strict';
import {PageRun,eventIdentity,readFrames,verifyPage} from '../../live-circuit/circuit/generated-page-session.mjs';
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const ev=(cursor,kind='cell.observed',extra={})=>({eventId:`urn:sfx-api:run-event:${id}:${cursor}`,cursor,kind,at:'2026-11-05T05:00:00Z',payload:{},...extra});
const json=x=>Response.json(x);
const stream=events=>new Response(events.map(e=>`event: ${e.kind}\ndata: ${JSON.stringify(e)}\n\n`).join('')+`event: end\ndata: {"runId":"${id}","cursor":${events.at(-1)?.cursor||0}}\n\n`,{headers:{'content-type':'text/event-stream'}});
test('run/event/cursor identities reject foreign explicit or embedded identities',()=>{
 assert(eventIdentity(ev(1),id));assert(eventIdentity(ev(1,'run.started',{runId:id}),id));
 assert(!eventIdentity(ev(1,'run.started',{runId:other}),id));assert(!eventIdentity({...ev(1),cursor:2},id));assert(!eventIdentity(ev(1),other));
});
test('construction and inspection have no admission effects; one invoke admits once',async()=>{
 const calls=[],messages=[];const events=[ev(1,'run.started'),ev(2,'run.exited',{payload:{exitCode:0}})];
 const request=async(path,init={})=>{calls.push({path,init});
  if(path.includes('/scenario?'))return json({capabilityId:'example',snapshotDigest:'a'.repeat(64)});
  if(init.method==='POST')return json({runId:id});if(path.includes('/events/stream'))return stream(events);
  if(path.endsWith('/output'))return json({answer:42});return json({runId:id,state:'completed',exitCode:0,output:{available:true}});};
 const r=new PageRun({request,send:m=>messages.push(m),capabilityId:'example',namespaceId:'sidefx:capabilities',snapshotDigest:'a'.repeat(64)});
 assert.equal(calls.length,0);await r.invoke({value:1});assert.equal(calls.filter(c=>c.init.method==='POST').length,1);assert.equal(r.ended,true);
 assert.deepEqual(messages.map(m=>m.type),['admitted','record','record','result']);assert.equal(messages[1].event.runId,id);
});
test('stale scene stops before admission',async()=>{let posts=0;const r=new PageRun({capabilityId:'example',snapshotDigest:'a'.repeat(64),request:async(_,i)=>{if(i.method==='POST')posts++;return json({capabilityId:'example',snapshotDigest:'b'.repeat(64)});}});await assert.rejects(r.invoke({}),/snapshot changed/);assert.equal(posts,0);});
test('ambiguous admission retries reuse the exact key and original input',async()=>{
 const posts=[];const r=new PageRun({capabilityId:'example',snapshotDigest:'a'.repeat(64),request:async(path,i)=>{
  if(i.method==='POST'){posts.push(i);throw Error('connection lost');}return json({capabilityId:'example',snapshotDigest:'a'.repeat(64)});}});
 await assert.rejects(r.invoke({original:true}));await assert.rejects(r.invoke({replacement:true}));
 assert.equal(posts[0].headers['idempotency-key'],posts[1].headers['idempotency-key']);assert.equal(posts[0].body,posts[1].body);
});
test('duplicate receipts deduplicate, conflict and gaps hold rather than invent evidence',async()=>{
 const messages=[],r=new PageRun({send:m=>messages.push(m)});r.id=id;await r.receive(ev(1));await r.receive(ev(1));assert.equal(messages.length,1);
 await assert.rejects(r.receive(ev(1,'changed')),/Conflicting/);await assert.rejects(r.receive(ev(3)),/gap/);
 await assert.rejects(r.receive(ev(2,'cell',{truncated:true})),/truncation/);assert.equal(r.cursor,1);
});
test('resume reads the same run and never resubmits; authorization denial clears private evidence',async()=>{
 const calls=[],messages=[];const r=new PageRun({send:m=>messages.push(m),request:async(p,i)=>{calls.push({p,i});return new Response('{}',{status:401});}});r.id=id;
 await assert.rejects(r.follow());assert.equal(calls.filter(c=>c.i.method==='POST').length,0);assert.equal(messages.at(-1).type,'reset');assert.equal(r.id,id);
});
test('SSE frames survive split UTF-8 and CRLF boundaries',async()=>{
 const bytes=new TextEncoder().encode('event: sample\r\ndata: {"value":"café"}\r\n\r\n');const got=[];
 const body=new ReadableStream({start(c){for(const b of bytes)c.enqueue(new Uint8Array([b]));c.close();}});
 await readFrames(new Response(body,{headers:{'content-type':'text/event-stream'}}),(k,v)=>got.push([k,v]));assert.deepEqual(got,[['sample',{value:'café'}]]);
});
test('page bytes must match their receipt',async()=>{await assert.rejects(verifyPage({contractId:'invocable-scenario-page.v1',status:'RENDERED',bridgeContract:'sidefx-page-bridge.v1',html:'altered',capabilityId:'example',rendererDigest:'sha256:'+'a'.repeat(64),contentDigest:'sha256:'+'b'.repeat(64)}),/digest mismatch/);});
test('a terminal frame cannot conceal an unobserved cursor',async()=>{
 const sent=[],r=new PageRun({send:m=>sent.push(m),request:async()=>new Response(`event: end\ndata: {"runId":"${id}","cursor":2}\n\n`,{headers:{'content-type':'text/event-stream'}})});r.id=id;
 await assert.rejects(r.follow(),/cursor mismatch/);assert.equal(r.ended,false);assert.equal(sent.at(-1).type,'held');
});
test('evidence capture is bounded and refuses before displaying excess evidence',async()=>{
 const sent=[],r=new PageRun({send:m=>sent.push(m)});r.id=id;r.evidenceBytes=32*1024*1024;
 await assert.rejects(r.receive(ev(1)),/capture bound/);assert.equal(r.cursor,0);assert.equal(sent.length,0);
});
test('graph readback must preserve the captured root',async()=>{
 const r=new PageRun({request:async()=>json({observationType:'execution-graph-captured.v1',rootExecutionId:other,cells:[],edges:[]})});r.id=id;
 await assert.rejects(r.receive(ev(1,'execution-graph-captured.v1',{payload:{observationType:'execution-graph-captured.v1',rootExecutionId:id}})),/root mismatch/);assert.equal(r.cursor,0);
});
test('a definitive admission refusal permits a corrected payload with a new key',async()=>{
 const posts=[],r=new PageRun({capabilityId:'example',snapshotDigest:'a'.repeat(64),request:async(path,i)=>{
  if(i.method==='POST'){posts.push(i);return Response.json({error:'INPUT_INVALID'},{status:422});}return json({capabilityId:'example',snapshotDigest:'a'.repeat(64)});}});
 await assert.rejects(r.invoke({bad:true}),/INPUT_INVALID/);assert.equal(r.pending,null);
 await assert.rejects(r.invoke({corrected:true}));assert.notEqual(posts[0].headers['idempotency-key'],posts[1].headers['idempotency-key']);assert.match(posts[1].body,/corrected/);
});
