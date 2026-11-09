// Offline reproduction of the SQL inspection snapshot. No database/network calls.
// node prepare-trace.mjs <complete JSON cell from 02-export-native-trace.sql>
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
const dir=new URL('./',import.meta.url),input=process.argv[2];
if(!input)throw Error('Supply the full native chunk JSON export. The generated 03-call-chain.snapshot.sql is already ready to run.');
const raw=fs.readFileSync(input),exported=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''));
let chunks=exported.value?.chunks??exported.value??exported;
if(typeof chunks==='string')chunks=JSON.parse(chunks);
const run='036ff7e4-b3f0-0745-6d72-3e992b40c243';
const root='execution:graph:request-capability-from-objective-v3';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const events=[],manifest=[];
let last=0,total=0;
for(const c of chunks.toSorted((a,b)=>a.first_cursor-b.first_cursor)){
 assert.equal(c.run_id,run);assert.equal(c.first_cursor,last+1);
 const bytes=Buffer.from(c.content,'base64');assert.equal(hash(bytes),c.content_digest.toLowerCase());
 const native=JSON.parse(zlib.brotliDecompressSync(bytes).toString('utf8'));
 assert.equal(native.length,c.record_count);assert.equal(native[0].cursor,c.first_cursor);assert.equal(native.at(-1).cursor,c.last_cursor);
 manifest.push({first_cursor:c.first_cursor,last_cursor:c.last_cursor,record_count:c.record_count,content_digest:c.content_digest.toLowerCase()});
 for(const e of native){
  assert.equal(e.cursor,++total);
  const p=e.payload||{};let kind=e.kind,payload;
  if(kind==='nested-capability-invocation.v1')payload={rootExecutionId:p.rootExecutionId,capabilityId:p.capabilityId};
  else if(kind==='observation'&&p.rootExecutionId===root&&p.cellId?.startsWith('cell:mechanic:')&&!p.cellId.includes(':expression')){
   payload={rootExecutionId:p.rootExecutionId,cellId:p.cellId,durationMilliseconds:p.durationMilliseconds,disposition:p.disposition};
  }
  if(payload)events.push({cursor:e.cursor,at:e.at,kind,payload});
  const shape=p.outcomeShape?.payload;
  if(kind==='observation'&&p.cellId==='cell:mechanic:ask-system-one.answer'&&shape){
   events.push({cursor:e.cursor,at:e.at,kind:'inspection-model-receipt',payload:{rootExecutionId:p.rootExecutionId,sourceKind:'observation',sourcePath:'payload.outcomeShape.payload',receipt:{contractId:shape.contractId,status:shape.status,model:shape.model,answers:shape.answers,usage:shape.usage}}});
  }
  if(kind==='observation'&&p.rootExecutionId===root&&p.cellId==='cell:mechanic:request-capability-from-objective-v3.model'&&shape?.result){
   const m=shape.result;events.push({cursor:e.cursor,at:e.at,kind:'inspection-model-receipt',payload:{rootExecutionId:p.rootExecutionId,sourceKind:'observation',sourcePath:'payload.outcomeShape.payload.result',receipt:{contractId:m.contractId,resolvedProvider:m.resolvedProvider,resolvedModel:m.resolvedModel,role:m.role,requestId:m.requestId,usage:m.usage,response:{structuredValue:m.response?.structuredValue}}}});
  }
  if(kind==='observation'&&p.rootExecutionId===root&&shape?.executionTarget==='apply-declared-change'&&shape.result){
   events.push({cursor:e.cursor,at:e.at,kind:'inspection-write-receipt',payload:{rootExecutionId:p.rootExecutionId,sourceKind:'observation',sourcePath:'payload.outcomeShape.payload.result',receipt:shape.result}});
  }
 }
 last=c.last_cursor;
}
// A root timing and its receipt can share a native cursor: retain both projections.
const snapshot={runId:run,sourceEventCount:total,chunks:manifest,events};
const json=JSON.stringify(snapshot),parts=[];
for(let i=0;i<json.length;i+=1800)parts.push("N'"+json.slice(i,i+1800).replace(/'/g,"''")+"'");
const literal='CONVERT(nvarchar(max),'+parts.shift()+')'+parts.map(p=>'\n +'+p).join('');
const template=fs.readFileSync(new URL('03-call-chain.template.sql',dir),'utf8');
// cursor_id alone is not unique in this projected relational view.
const sql=template.replace('cursor_id bigint PRIMARY KEY','cursor_id bigint').replace('/* SNAPSHOT */',literal);
fs.writeFileSync(new URL('03-call-chain.snapshot.sql',dir),sql);
fs.writeFileSync(new URL('trace-snapshot.json',dir),JSON.stringify(snapshot,null,2)+'\n');
fs.writeFileSync(new URL('trace-provenance.json',dir),JSON.stringify({runId:run,nativeChunks:chunks.length,nativeEvents:total,digestFailures:0,contiguousCursors:true,exportDigest:'sha256:'+hash(raw),snapshotDigest:'sha256:'+hash(Buffer.from(json)),projection:'Original cursor/time and explicit field projection. inspection-* labels are inspection views, not added native events. Model answers, bounded arguments and available write receipts retained; HTTP headers, prompts and unrelated payloads omitted.'},null,2)+'\n');
console.log(JSON.stringify({runId:run,chunks:chunks.length,nativeEvents:total,projectedRows:events.length,sqlBytes:Buffer.byteLength(sql)}));
