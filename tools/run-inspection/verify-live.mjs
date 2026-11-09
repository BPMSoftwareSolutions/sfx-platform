// Compare the installed one-parameter reader with independently decoded retained traces.
// Read-only: this verifier never creates or repairs call-chain index rows.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {brotliDecompressSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';

const args=process.argv.slice(2),runIds=[],outIndex=args.indexOf('--out');
for(let i=0;i<args.length;i++)if(args[i]==='--run-id')runIds.push(args[++i]);
if(!runIds.length)throw Error('Usage: verify-live.mjs --run-id <id> [--run-id <id> ...] [--out <receipt.json>]');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'sfx-call-chain-verify-'));
const file=path.join(temp,'request.json');
const statement=`SET NOCOUNT ON;
DECLARE @run varchar(128)=JSON_VALUE(@input,'$.runId');
DECLARE @rows TABLE(source_snapshot_matches bit,cursor_id bigint,event_at datetimeoffset(7),capability_id nvarchar(1024),position nvarchar(80),enclosing_ov3_stage nvarchar(max),root_execution_id nvarchar(max));
INSERT @rows EXEC evidence.inspect_run_call_chain @run_id=@run;
SELECT (SELECT @run runId,(SELECT capability_id FROM evidence.run WHERE run_id=@run) capabilityId,
 JSON_QUERY((SELECT run_id,first_cursor,last_cursor,record_count,LOWER(CONVERT(varchar(64),content_digest,2)) digest,content FROM evidence.run_trace_chunk WHERE run_id=@run ORDER BY first_cursor FOR JSON PATH)) chunks,
 JSON_QUERY((SELECT * FROM @rows ORDER BY cursor_id FOR JSON PATH,INCLUDE_NULL_VALUES)) calls
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;`;
const stamp=s=>{
 const fraction=(s.match(/\.(\d+)(?:Z|[+-]\d\d:\d\d)$/)?.[1]??'').padEnd(7,'0');
 return new Date(s).toISOString().slice(0,19)+'.'+fraction+'Z';
};
const proofs=[];
try{
 for(const runId of runIds){
  fs.writeFileSync(file,JSON.stringify({dataSource:'sfx-identity-database',statement,resultColumn:'value',input:{runId}}));
  const windows=process.platform==='win32';
  const r=spawnSync(windows?'powershell.exe':'sfx-api',windows?['-NoLogo','-NoProfile','-NonInteractive','-Command',"& sfx-api capability observe sql-database-reader --input ('@'+$env:SFX_CALL_CHAIN_INPUT) --json --timeout 45; exit $LASTEXITCODE"]:['capability','observe','sql-database-reader','--input','@'+file,'--json','--timeout','45'],{encoding:'utf8',maxBuffer:128*1024*1024,timeout:55000,windowsHide:true,env:{...process.env,SFX_CALL_CHAIN_INPUT:file}});
  const verificationRunId=r.stderr?.match(/Run ([\w-]+)/)?.[1];
  if(r.error||r.status!==0)throw Error(`Live inspection failed for ${runId}; verification run ${verificationRunId??'not admitted'}.`);
  const body=JSON.parse(r.stdout.replace(/^\uFEFF/,''));
  assert.equal(body.status,'READ');
  const value=typeof body.value==='string'?JSON.parse(body.value):body.value;
  const events=[];
  for(const chunk of value.chunks){
   const bytes=Buffer.from(chunk.content,'base64');
   assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),chunk.digest);
   const native=JSON.parse(brotliDecompressSync(bytes).toString('utf8'));
   assert.equal(native.length,chunk.record_count);
   assert.equal(native[0].cursor,chunk.first_cursor);
   assert.equal(native.at(-1).cursor,chunk.last_cursor);
   events.push(...native);
  }
  const ancestry=new Map(),prefix=`cell:mechanic:${value.capabilityId}.`;
  const expected=events.filter(e=>e.kind==='nested-capability-invocation.v1').map(e=>{
   const p=e.payload,topCell=ancestry.get(p.parentRootExecutionId)??p.invokingCellId??null;
   ancestry.set(p.rootExecutionId,topCell);
   return {source_snapshot_matches:true,cursor_id:e.cursor,event_at:stamp(e.at),capability_id:p.capabilityId,
    position:null,enclosing_ov3_stage:topCell?.startsWith(prefix)?topCell.slice(prefix.length):topCell,root_execution_id:p.rootExecutionId};
  });
  const focus=expected.find(e=>e.enclosing_ov3_stage==='act');
  if(focus){
   const label=focus.capability_id==='resolve-equity-market-price-evidence-v2'?'EV2':'DISPATCH';
   for(const row of expected)row.position=row.cursor_id<focus.cursor_id?'BEFORE_'+label:row.cursor_id===focus.cursor_id?label+'_START':'AFTER_'+label+'_START';
  }
  const actual=(value.calls??[]).map(row=>({...row,event_at:stamp(row.event_at)}));
  assert.deepEqual(actual,expected,`Native call chain differs for ${runId}`);
  const proof={runId,capabilityId:value.capabilityId,verificationRunId,status:'PASS',chunks:value.chunks.length,
   sourceEvents:events.length,rows:actual.length,sourceDigestsMatch:true,columns:actual.length?Object.keys(actual[0]):7,
   comparison:'All seven columns of every invocation compared with independently decoded native events.',calls:actual};
  proofs.push(proof);
  console.log(JSON.stringify({runId,status:proof.status,chunks:proof.chunks,rows:proof.rows,verificationRunId}));
 }
 if(outIndex>=0)fs.writeFileSync(args[outIndex+1],JSON.stringify({verifiedAt:new Date().toISOString(),readOnly:true,proofs},null,2)+'\n');
}finally{
 if(fs.existsSync(file))fs.unlinkSync(file);
 fs.rmdirSync(temp);
}
